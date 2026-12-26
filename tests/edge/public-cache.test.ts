// The short cache of public data (home, map, news). The main test server runs
// with it off, so this file starts its own server with it on.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import { newAdmin, newUser, prisma, skip } from "./helpers";
const freePort = () =>
  new Promise<number>((resolve) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => resolve(port));
    });
  });
test(
  "public pages are cached, and a change made in the app shows at once",
  { skip },
  async (t) => {
    const port = await freePort();
    const origin = `http://localhost:${port}`;
    const server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
      {
        env: {
          ...process.env,
          DATABASE_URL: process.env.TEST_DATABASE_URL,
          PUBLIC_CACHE_SECONDS: "300",
        },
        stdio: "ignore",
      },
    );
    t.after(() => server.kill());
    const get = async (path: string, cookie = "") =>
      (await fetch(origin + path, { headers: { cookie } })).text();
    for (let i = 0; ; i++) {
      try {
        await get("/login");
        break;
      } catch (e) {
        if (i > 100) throw e;
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    const name = "Xưởng đệm " + randomUUID().slice(0, 8);
    const w = await newUser("ARTISAN", "PENDING");
    const profile = await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: { name, latitude: 20.97, longitude: 105.91 },
    });
    const admin = await newAdmin();
    assert.ok(!(await get("/map")).includes(name), "pending: not listed");
    const review = async (to: string, version: number) => {
      const r = await fetch(origin + "/api/v1/admin/workshops/" + profile.id, {
        method: "PATCH",
        headers: {
          cookie: admin.call.cookie(),
          origin,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          approval: to,
          version,
          reviewNote: "Kiểm thử đệm",
        }),
      });
      assert.equal(r.status, 200, await r.text());
    };
    await review("APPROVED", profile.version);
    assert.ok((await get("/map")).includes(name), "approved: shows at once");
    // Written behind the app's back: proves the page really is cached.
    const renamed = "Đổi tên " + randomUUID().slice(0, 8);
    const { version } = await prisma().artisanProfile.update({
      where: { id: profile.id },
      data: { name: renamed },
    });
    assert.ok((await get("/map")).includes(name), "still the cached name");
    await review("SUSPENDED", version);
    const after = await get("/map");
    assert.ok(!after.includes(name) && !after.includes(renamed), "suspended");
    // An article edited or deleted from the news pages: / and /news follow.
    const news = async (path: string, method: string, body: object) => {
      const r = await fetch(origin + "/api/v1/admin/news" + path, {
        method,
        headers: {
          cookie: admin.call.cookie(),
          origin,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const result = await r.json();
      assert.ok(r.ok, result.message);
      return result.data as { id: string; updatedAt: string };
    };
    const shown = async (title: string, expected: boolean) => {
      for (const path of ["/", "/news"])
        assert.equal((await get(path)).includes(title), expected, path);
    };
    const [first, second] = [1, 2].map(
      (n) => `Bài đệm ${n} ${randomUUID().slice(0, 8)}`,
    );
    const article = {
      title: first,
      content: "Nội dung",
      category: "NOTICE",
      imageUrl: null,
      status: "publish",
    };
    await get("/news");
    const { id, updatedAt } = await news("", "POST", article);
    // Pinned, so that it is among the first ones whatever else is in there.
    await news("/" + id, "PATCH", { pinned: true });
    await shown(first, true);
    const edited = await news("/" + id, "PUT", {
      ...article,
      title: second,
      version: updatedAt,
    });
    await shown(first, false);
    await shown(second, true);
    await news("/" + id, "DELETE", { version: edited.updatedAt });
    await shown(second, false);
    // Nothing about the signed-in user may leak through a cached page.
    const own = "BQL biên";
    assert.ok((await get("/", admin.call.cookie())).includes(own));
    assert.ok(!(await get("/")).includes(own));
  },
);

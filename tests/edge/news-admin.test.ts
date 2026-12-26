// 7.2: admin CRUD and pinning of community news, and what the public may see.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  client,
  days,
  newAdmin,
  newUser,
  png,
  prisma,
  skip,
  uploadForm,
  type Client,
} from "./helpers";
const API = "/api/v1/admin/news";
const tag = () => "qt" + randomUUID().replace(/-/g, "").slice(0, 10);
const article = (extra: Record<string, unknown> = {}) => ({
  title: "Bài " + tag(),
  content: "Nội dung",
  category: "EVENT",
  imageUrl: null,
  status: "publish",
  ...extra,
});
const picture = async () =>
  uploadForm("news", [{ data: await png(64), type: "image/png" }]);
async function create(admin: Client, extra: Record<string, unknown> = {}) {
  const r = await admin(API, { method: "POST", json: article(extra) });
  assert.equal(r.status, 201, r.text);
  return r.json.data as {
    id: string;
    title: string;
    updatedAt: string;
    publishedAt: string | null;
  };
}
const remove = (admin: Client, ...ids: string[]) =>
  prisma().communityNews.deleteMany({ where: { id: { in: ids } } });
test("only admins manage news", { skip }, async () => {
  const admin = await newAdmin();
  const made = await create(admin.call);
  const others = [
    client(),
    (await newUser("BUYER")).call,
    (await newUser("ARTISAN", "APPROVED")).call,
  ];
  for (const [i, call] of others.entries()) {
    const expected = i === 0 ? 401 : 403;
    const attempts = [
      call(API),
      call(API, { method: "POST", json: article() }),
      call(API + "/" + made.id),
      call(API + "/" + made.id, {
        method: "PUT",
        json: article({ version: made.updatedAt }),
      }),
      call(API + "/" + made.id, { method: "PATCH", json: { pinned: true } }),
      call(API + "/" + made.id, {
        method: "DELETE",
        json: { version: made.updatedAt },
      }),
      call(API + "/images", { method: "POST", body: await picture() }),
    ];
    for (const r of await Promise.all(attempts))
      assert.equal(r.status, expected, r.text);
  }
  assert.equal(
    (
      await admin.call(API, {
        method: "POST",
        json: article(),
        origin: "https://evil.test",
      })
    ).status,
    403,
    "foreign origin",
  );
  const kept = await prisma().communityNews.findUniqueOrThrow({
    where: { id: made.id },
  });
  assert.equal(kept.pinned, false);
  await remove(admin.call, made.id);
});
test(
  "draft and scheduled stay private; publishing keeps the first date",
  { skip },
  async () => {
    const admin = await newAdmin();
    const anon = client();
    const draft = await create(admin.call, { status: "draft" });
    const later = await create(admin.call, {
      status: "schedule",
      publishAt: days(3),
    });
    for (const n of [draft, later]) {
      assert.equal((await anon("/news/" + n.id)).status, 404, n.title);
      for (const path of ["/", "/news", "/api/v1/news?q=" + n.title.slice(4)])
        assert.ok(!(await anon(path)).text.includes(n.title), path);
      const list = await admin.call(API);
      assert.ok(
        list.json.data.items.some((x: { id: string }) => x.id === n.id),
        "admin list has it",
      );
    }
    const put = (n: typeof draft, extra: Record<string, unknown>) =>
      admin.call(API + "/" + n.id, {
        method: "PUT",
        json: article({ title: n.title, version: n.updatedAt, ...extra }),
      });
    const published = (await put(draft, {})).json.data as typeof draft;
    assert.equal((await anon("/news/" + draft.id)).status, 200);
    const edited = (await put(published, { content: "Sửa lại" })).json
      .data as typeof draft;
    assert.equal(edited.publishedAt, published.publishedAt, "date kept");
    const hidden = await put(edited, { status: "draft" });
    assert.equal(hidden.json.data.publishedAt, null);
    assert.equal((await anon("/news/" + draft.id)).status, 404, "unpublished");
    await remove(admin.call, draft.id, later.id);
  },
);
test("stale edits and deletes are refused", { skip }, async () => {
  const admin = await newAdmin();
  const made = await create(admin.call);
  const url = API + "/" + made.id;
  const edit = (content: string) =>
    admin.call(url, {
      method: "PUT",
      json: article({ content, version: made.updatedAt }),
    });
  const [a, b] = await Promise.all([edit("một"), edit("hai")]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const stale = await admin.call(url, {
    method: "DELETE",
    json: { version: made.updatedAt },
  });
  assert.equal(stale.status, 409);
  // Pinning is not an edit: the version and the displayed date stay.
  const fresh = (await admin.call(url)).json.data;
  const pinned = (
    await admin.call(url, { method: "PATCH", json: { pinned: true } })
  ).json.data;
  assert.equal(pinned.updatedAt, fresh.updatedAt);
  const gone = await admin.call(url, {
    method: "DELETE",
    json: { version: fresh.updatedAt },
  });
  assert.equal(gone.status, 200, gone.text);
  assert.equal((await admin.call(url)).status, 404);
  assert.equal((await client()("/news/" + made.id)).status, 404);
});
test(
  "only an admin gets the edit and delete buttons on the public news pages",
  { skip },
  async () => {
    const admin = await newAdmin();
    const made = await create(admin.call, { status: "publish" });
    const pages = [
      "/news",
      "/news?q=" + encodeURIComponent(made.title),
      "/news/" + made.id,
    ];
    // Searched in the whole answer: the HTML and the data React gets with it.
    const traces = /Viết bài|Sửa hoặc xóa bài|Sửa bài|Xóa bài|\/admin\/news/;
    const others = [
      client(),
      (await newUser("BUYER")).call,
      (await newUser("ARTISAN", "APPROVED")).call,
    ];
    for (const path of pages) {
      assert.match((await admin.call(path)).text, traces, path);
      for (const call of others) {
        const { status, text } = await call(path);
        assert.equal(status, 200);
        assert.ok(text.includes(made.title), path);
        assert.doesNotMatch(text, traces, path);
      }
    }
    await remove(admin.call, made.id);
  },
);
test(
  "pinned news comes first; bands follow the category",
  { skip },
  async () => {
    const admin = await newAdmin();
    const anon = client();
    const word = tag();
    const old = await create(admin.call, {
      title: "Cũ " + word,
      category: "INTRO",
    });
    const recent = await create(admin.call, {
      title: "Mới " + word,
      category: "EVENT",
    });
    const order = async () =>
      (await anon("/api/v1/news?q=" + word)).json.data.map(
        (n: { id: string }) => n.id,
      );
    assert.deepEqual(await order(), [recent.id, old.id]);
    await admin.call(API + "/" + old.id, {
      method: "PATCH",
      json: { pinned: true },
    });
    assert.deepEqual(await order(), [old.id, recent.id]);
    const page = (await anon("/news")).text;
    const band = (label: string) => {
      const from = page.indexOf(`aria-label="Tin ${label}"`);
      assert.ok(from > 0, label + " band");
      const to = page.indexOf("</section>", from);
      return page.slice(from, to);
    };
    assert.ok(band("giới thiệu").includes(old.title));
    assert.ok(!band("giới thiệu").includes(recent.title));
    assert.ok(band("sự kiện").includes(recent.title));
    assert.ok(!band("sự kiện").includes(old.title));
    assert.ok(!page.includes("sẽ được bổ sung sau"));
    const buyer = await newUser("BUYER");
    const artisan = await newUser("ARTISAN", "APPROVED");
    for (const [call, path] of [
      [buyer.call, "/dashboard/buyer"],
      [artisan.call, "/dashboard/artisan"],
    ] as const)
      assert.ok((await call(path)).text.includes(old.title), path);
    await remove(admin.call, old.id, recent.id);
  },
);
test("invalid input and hostile text", { skip }, async () => {
  const admin = await newAdmin();
  const bad: Record<string, unknown>[] = [
    { title: " " },
    { title: "x".repeat(161) },
    { content: "" },
    { content: "x".repeat(10001) },
    { content: "a\u0000b" },
    { category: "OTHER" },
    { status: "now" },
    { status: "schedule" },
    { status: "schedule", publishAt: days(-1) },
    { status: "schedule", publishAt: "mai" },
    { imageUrl: "https://evil.test/a.png" },
    { imageUrl: "//evil.test/a.png" },
    { imageUrl: "/images/../secret.png" },
    { imageUrl: "/images/a.png?x=1" },
    { imageUrl: "javascript:alert(1)" },
    { imageUrl: `/media/${randomUUID()}/web` },
    { pinned: true },
    { authorId: "khac" },
  ];
  for (const extra of bad) {
    const r = await admin.call(API, { method: "POST", json: article(extra) });
    assert.equal(r.status, 400, JSON.stringify(extra).slice(0, 60));
  }
  for (const id of ["khong-co", "a%00b", "%3Cscript%3E", "x".repeat(200)]) {
    const r = await admin.call(API + "/" + id);
    assert.ok(r.status === 404 || r.status === 400, id.slice(0, 20));
    assert.ok((await admin.call("/admin/news/" + id)).status < 500);
  }
  const evil = '<script>alert(1)</script>"><img src=x onerror=alert(1)>';
  const made = await create(admin.call, {
    title: evil + " 😀 " + tag(),
    content: evil + "\nDòng hai",
    imageUrl: "/images/gom_bat_trang.jpeg",
  });
  for (const [call, path] of [
    [client(), "/news/" + made.id],
    [client(), "/news"],
    [admin.call, "/admin/news"],
    [admin.call, "/admin/news/" + made.id],
  ] as const) {
    const r = await call(path);
    assert.equal(r.status, 200, path);
    assert.doesNotMatch(r.text, /<script>alert\(1\)<\/script>/i, path);
    assert.doesNotMatch(r.text, /<img src=x onerror/i, path);
  }
  await remove(admin.call, made.id);
});
test(
  "a news picture is private until its article is out",
  { skip },
  async () => {
    const admin = await newAdmin();
    const anon = client();
    const buyer = await newUser("BUYER");
    const artisan = await newUser("ARTISAN", "APPROVED");
    const up = await admin.call(API + "/images", {
      method: "POST",
      body: await picture(),
    });
    assert.equal(up.status, 201, up.text);
    const { url, thumbnailUrl } = up.json.data[0] as {
      url: string;
      thumbnailUrl: string;
    };
    // A workshop cannot use this purpose, nor attach the admin's picture.
    assert.equal(
      (
        await artisan.call("/api/v1/uploads", {
          method: "POST",
          body: await picture(),
        })
      ).status,
      400,
    );
    const made = await create(admin.call, { status: "draft", imageUrl: url });
    for (const path of [url, thumbnailUrl]) {
      for (const call of [anon, buyer.call, artisan.call])
        assert.equal((await call(path)).status, 404, "draft " + path);
      assert.equal((await admin.call(path)).status, 200);
    }
    await admin.call(API + "/" + made.id, {
      method: "PUT",
      json: article({ imageUrl: url, version: made.updatedAt }),
    });
    assert.equal((await anon(url)).status, 200, "published");
    assert.equal((await anon(thumbnailUrl)).status, 200);
    await remove(admin.call, made.id);
    assert.equal((await anon(url)).status, 404, "article gone");
  },
);

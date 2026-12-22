// /api/v1/{villages|artisans|batches}/{key}: the public read-only catch-all.
import test from "node:test";
import assert from "node:assert/strict";
import { client, days, newUser, prisma, product, skip } from "./helpers";
test(
  "public read API: visibility, odd keys and methods",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const pid = (
      await owner.call("/api/v1/products", { method: "POST", json: product() })
    ).json.data.id;
    const code = (
      await owner.call(`/api/v1/products/${pid}/batches`, {
        method: "POST",
        json: { quantity: 3 },
      })
    ).json.data.code as string;
    await owner.call(`/api/v1/batches/${code}/logs`, {
      method: "POST",
      json: { occurredAt: days(-1), title: "Nung", images: [] },
    });
    const draftPid = (
      await owner.call("/api/v1/products", {
        method: "POST",
        json: product({ published: false }),
      })
    ).json.data.id;
    const draftCode = (
      await owner.call(`/api/v1/products/${draftPid}/batches`, {
        method: "POST",
        json: { quantity: 1 },
      })
    ).json.data.code as string;
    const slug = owner.profile!.slug;
    const anon = client();
    assert.equal((await anon("/api/v1/villages/bat-trang")).status, 200);
    assert.equal((await anon(`/api/v1/artisans/${slug}`)).status, 200);
    assert.equal((await anon(`/api/v1/batches/${code}`)).status, 200);
    assert.equal(
      (await anon(`/api/v1/batches/${draftCode}`)).status,
      404,
      "draft product's batch",
    );
    // Pending and suspended workshops disappear from the API at once.
    const pending = await newUser("ARTISAN", "PENDING");
    assert.equal(
      (await anon(`/api/v1/artisans/${pending.profile!.slug}`)).status,
      404,
      "pending workshop",
    );
    await prisma().artisanProfile.update({
      where: { id: owner.profile!.id },
      data: { approval: "SUSPENDED" },
    });
    assert.equal(
      (await anon(`/api/v1/artisans/${slug}`)).status,
      404,
      "suspended workshop",
    );
    assert.equal(
      (await anon(`/api/v1/batches/${code}`)).status,
      404,
      "batch of a suspended workshop",
    );
    // Odd keys: 400 for a malformed key, 404 for an unknown resource or path shape.
    const bad: [string, number][] = [
      ["/api/v1/villages/%00", 400],
      ["/api/v1/villages/UPPER", 400],
      ["/api/v1/villages/" + "a".repeat(101), 400],
      ["/api/v1/villages/a--b", 400],
      ["/api/v1/artisans/" + encodeURIComponent("' OR 1=1 --"), 400],
      ["/api/v1/artisans/" + encodeURIComponent("<script>"), 400],
      ["/api/v1/batches/" + encodeURIComponent("a b"), 400],
      ["/api/v1/batches/..%2F..", 400],
      ["/api/v1/villages/khong-ton-tai", 404],
      ["/api/v1/batches/KHONG_TON_TAI", 404],
      ["/api/v1/unknown/x", 404],
      ["/api/v1/villages", 404],
      ["/api/v1/villages/a/b", 404],
      ["/api/v1/villages/bat-trang?x=1", 400],
    ];
    for (const [path, expected] of bad)
      assert.equal((await anon(path)).status, expected, path);
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const r = await anon("/api/v1/villages/bat-trang", { method, json: {} });
      assert.equal(r.status, 405, method);
    }
    const options = await anon("/api/v1/villages/bat-trang", {
      method: "OPTIONS",
    });
    assert.equal(options.status, 204);
  },
);

// 2.2: type-ahead. Same visibility as the public pages.
test(
  "suggestions list only public products and approved workshops",
  { skip },
  async () => {
    const word = "goiy" + Date.now().toString(36);
    const owner = await newUser("ARTISAN", "APPROVED", "Xưởng " + word);
    const hidden = await newUser("ARTISAN", "PENDING", "Chờ " + word);
    const add = (name: string, published: boolean) =>
      owner.call("/api/v1/products", {
        method: "POST",
        json: product({ name, published }),
      });
    const shown = (await add("Ấm " + word, true)).json.data.id as string;
    await add("Nháp " + word, false);
    const anon = client();
    const get = (q: string) =>
      anon("/api/v1/suggestions?q=" + encodeURIComponent(q));
    const items = (await get(word.toUpperCase())).json.data as {
      href: string;
      label: string;
    }[];
    assert.deepEqual(
      items.map((i) => i.href),
      ["/products/" + shown, "/artisan/" + owner.profile!.slug],
    );
    assert.ok(!items.some((i) => i.label.includes(hidden.profile!.name)));
    for (const q of ["", "  ", "%", "_", "' OR 1=1 --"])
      assert.deepEqual((await get(q)).json.data, [], q);
    assert.equal((await get("a".repeat(121))).status, 400);
    assert.equal((await anon("/api/v1/suggestions?q=%00")).status, 400);
    assert.equal(
      (await anon("/api/v1/suggestions", { method: "POST", json: {} })).status,
      405,
    );
  },
);

test("suggestions are rate limited per address", { skip }, async () => {
  const anon = client();
  const from = (address: string) =>
    anon("/api/v1/suggestions?q=gom", {
      headers: { "x-forwarded-for": address },
    });
  const address = "203.0.113." + (Date.now() % 250);
  for (let i = 0; i < 300; i++) assert.equal((await from(address)).status, 200);
  assert.equal((await from(address)).status, 429);
  assert.equal((await from("198.51.100.7")).status, 200);
});

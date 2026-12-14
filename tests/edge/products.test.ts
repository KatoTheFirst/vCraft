// /products/{id}: a missing or hidden product must answer a real 404 (not a
// streamed 200 under a loading boundary), and odd ids never reach PostgreSQL.
import test from "node:test";
import assert from "node:assert/strict";
import { client, newUser, prisma, product, skip } from "./helpers";
test(
  "product detail answers real 404 for missing, draft, suspended and odd ids",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const created = (extra: Record<string, unknown>) =>
      owner
        .call("/api/v1/products", { method: "POST", json: product(extra) })
        .then((r) => r.json.data.id as string);
    const publicId = await created({ published: true });
    const draftId = await created({ published: false });
    const anon = client();
    assert.equal(
      (await anon("/products/" + publicId)).status,
      200,
      "published product",
    );
    assert.equal(
      (await anon("/products/" + draftId)).status,
      404,
      "draft product",
    );
    for (const id of [
      "khong-ton-tai",
      "cmxxxxxxxxxxxxxxxxxxxxxxx",
      "%00",
      "a%00b",
      encodeURIComponent("<script>alert(1)</script>"),
      "x".repeat(500),
      "..%2F..%2Fetc",
      "😀",
    ])
      assert.equal(
        (await anon("/products/" + id)).status,
        404,
        "id " + id.slice(0, 30),
      );
    // Suspending the workshop hides its products immediately.
    await prisma().artisanProfile.update({
      where: { id: owner.profile!.id },
      data: { approval: "SUSPENDED" },
    });
    assert.equal(
      (await anon("/products/" + publicId)).status,
      404,
      "suspended workshop",
    );
    await prisma().artisanProfile.update({
      where: { id: owner.profile!.id },
      data: { approval: "APPROVED" },
    });
    assert.equal(
      (await anon("/products/" + publicId)).status,
      200,
      "reinstated workshop",
    );
  },
);
test(
  "returnTo cannot smuggle a link into the back button",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const id = (
      await owner.call("/api/v1/products", { method: "POST", json: product() })
    ).json.data.id as string;
    const anon = client();
    for (const returnTo of [
      "javascript:alert(1)",
      "//evil.example/x",
      "https://evil.example",
      "/products?category=XYZ&min=9&max=1",
      "/products?" + "a".repeat(5000),
      "/admin/workshops",
    ]) {
      const r = await anon(
        `/products/${id}?returnTo=${encodeURIComponent(returnTo)}`,
      );
      assert.equal(r.status, 200, returnTo.slice(0, 40));
      assert.doesNotMatch(
        r.text,
        /href="(javascript:|\/\/evil|https:\/\/evil|\/admin)/,
        returnTo.slice(0, 40),
      );
      assert.match(r.text, /href="\/products"/, "falls back to the list");
    }
    // A valid filter is kept, rebuilt from validated fields only.
    const ok = await anon(
      `/products/${id}?returnTo=${encodeURIComponent("/products?sort=price-asc&page=2")}`,
    );
    assert.match(ok.text, /href="\/products\?[^"]*sort=price-asc/);
  },
);
test(
  "the timeline lists steps by date on the product page and the signed trace page",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const id = (
      await owner.call("/api/v1/products", { method: "POST", json: product() })
    ).json.data.id as string;
    const code = (
      await owner.call(`/api/v1/products/${id}/batches`, {
        method: "POST",
        json: { quantity: 9 },
      })
    ).json.data.code as string;
    // Entered out of order on purpose.
    const steps: [string, number][] = [
      ["Nung lò xếp thứ ba", -2],
      ["Luyện đất xếp thứ nhất", -9],
      ["Vẽ men xếp thứ hai", -5],
    ];
    for (const [title, d] of steps)
      await owner.call(`/api/v1/batches/${code}/logs`, {
        method: "POST",
        json: {
          occurredAt: new Date(Date.now() + d * 864e5).toISOString(),
          title,
          images: [],
        },
      });
    const signed = new URL(
      (
        await owner.call(`/api/v1/batches/${code}/qr`, {
          method: "POST",
          json: {},
        })
      ).json.data.traceUrl,
    ).pathname;
    const order = [
      "Luyện đất xếp thứ nhất",
      "Vẽ men xếp thứ hai",
      "Nung lò xếp thứ ba",
    ];
    for (const path of [`/products/${id}`, signed, `/trace/${code}`]) {
      const html = (await client()(path)).text;
      const at = order.map((t) => html.indexOf(t));
      assert.ok(
        at.every((i) => i >= 0),
        `${path}: all steps shown`,
      );
      assert.deepEqual(
        at,
        [...at].sort((a, b) => a - b),
        `${path}: oldest step first`,
      );
    }
  },
);

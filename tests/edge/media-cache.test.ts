// B29: an image any visitor may see is cacheable for a limited time; everything
// else (drafts, unapproved workshops) is never stored by a browser or a proxy.
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {
  base,
  client,
  newAdmin,
  newUser,
  png,
  prisma,
  product,
  skip,
  uploadForm,
  type Client,
} from "./helpers";
const cacheOf = async (c: Client, url: string) => {
  const r = await fetch(base + url, { headers: { cookie: c.cookie() } });
  await r.arrayBuffer();
  return [r.status, r.headers.get("cache-control")] as const;
};
const PUBLIC = [200, "public, max-age=3600"];
const PRIVATE = [200, "private, no-store"];
const HIDDEN = [404, "private, no-store"];
test(
  "only images a visitor may see are cacheable, and only for a while",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const upload = async (purpose: string) =>
      (
        await owner.call("/api/v1/uploads", {
          method: "POST",
          body: uploadForm(purpose, [
            { data: await png(1500, 900), type: "image/png" },
          ]),
        })
      ).json.data[0].url as string;
    const photo = await upload("product");
    const certificate = await upload("certificate");
    const anon = client();
    const admin = await newAdmin();
    const save = async (published: boolean, id?: string) => {
      const r = await owner.call("/api/v1/products" + (id ? "/" + id : ""), {
        method: id ? "PUT" : "POST",
        json: product({ images: [photo], published: false }),
      });
      const saved = id ?? (r.json.data.id as string);
      await prisma().product.update({
        where: { id: saved },
        data: { published },
      });
      return saved;
    };
    const id = await save(false);
    assert.deepEqual(await cacheOf(anon, photo), HIDDEN, "draft, visitor");
    assert.deepEqual(await cacheOf(owner.call, photo), PRIVATE, "draft, owner");
    await save(true, id);
    assert.deepEqual(await cacheOf(anon, photo), PUBLIC, "published, visitor");
    assert.deepEqual(await cacheOf(owner.call, photo), PUBLIC);

    const profile = { id: owner.profile!.id };
    await prisma().artisanProfile.update({
      where: profile,
      data: { certificates: [certificate], approval: "PENDING" },
    });
    for (const url of [photo, certificate])
      assert.deepEqual(await cacheOf(anon, url), HIDDEN, "pending " + url);
    assert.deepEqual(await cacheOf(admin.call, certificate), PRIVATE);
    assert.deepEqual(await cacheOf(owner.call, certificate), PRIVATE);
    await prisma().artisanProfile.update({
      where: profile,
      data: { approval: "APPROVED" },
    });
    assert.deepEqual(await cacheOf(anon, certificate), PUBLIC);
    // The three sizes; "card" is derived, so older uploads have it as well.
    for (const [variant, width] of [
      ["thumb", 320],
      ["card", 640],
      ["web", 1500],
    ] as const) {
      const r = await anon(photo.replace("web", variant));
      assert.equal((await sharp(r.bytes).metadata()).width, width, variant);
    }
    assert.equal((await anon(photo.replace("web", "raw"))).status, 404);
  },
);
test("catalogue cards ask for small images", { skip }, async () => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const url = (
    await owner.call("/api/v1/uploads", {
      method: "POST",
      body: uploadForm("product", [{ data: await png(), type: "image/png" }]),
    })
  ).json.data[0].url as string;
  const p = await owner.call("/api/v1/products", {
    method: "POST",
    json: product({ images: [url], published: false }),
  });
  const row = await prisma().product.update({
    where: { id: p.json.data.id },
    data: { published: true },
  });
  const page = await client()("/products?q=" + encodeURIComponent(row.name));
  assert.ok(page.text.includes(url.replace("web", "thumb") + " 320w"));
  assert.ok(page.text.includes(url.replace("web", "card") + " 640w"));
});

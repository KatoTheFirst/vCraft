import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { products } from "../prisma/demo-content";
import { productTypes } from "../prisma/sample-images";
import credits from "../src/shared/config/photo-credits.json";
// CC BY-SA needs author, source, licence and a note on changes for each photo
// shown; a missing file or field would break the /credits page promise.
test("every demo photo has a complete credit and a file", () => {
  assert.ok(credits.length >= 20);
  for (const c of credits) {
    for (const field of [
      "author",
      "title",
      "url",
      "license",
      "licenseUrl",
      "note",
    ] as const)
      assert.ok(c[field], c.file + " " + field);
    assert.match(c.url, /^https:\/\/commons\.wikimedia\.org\//);
    assert.match(c.licenseUrl, /^https:\/\//);
    // A photo used only by the website has no original in prisma/demo-assets.
    assert.ok(
      existsSync(
        c.file.startsWith("public/")
          ? c.file
          : path.join("prisma", "demo-assets", c.file),
      ),
      c.file,
    );
  }
});
// The reverse direction: a photo the seed can upload must be credited, or the
// licence (CC BY-SA attribution) would be broken on /credits.
test("every file in prisma/demo-assets has exactly one credit entry", () => {
  const listed = credits.map((c) => c.file);
  assert.equal(new Set(listed).size, listed.length, "duplicate entries");
  const files = readdirSync(path.join("prisma", "demo-assets"));
  const missing = files.filter((f) => !listed.includes(f));
  assert.deepEqual(missing, [], "photos without a credit: " + missing);
});

// Cropped copies of the photos above are listed under their source entry
// (field copies). Drawn certificates are our own work and need no credit.
test("every photo in public/images is credited", () => {
  const listed = credits.flatMap((c) => [
    ...(c.file.startsWith("public/") ? [c.file] : []),
    ...("copies" in c ? (c.copies ?? []) : []),
  ]);
  assert.equal(new Set(listed).size, listed.length, "listed twice");
  const files = readdirSync("public/images", { recursive: true })
    .map((f) => "public/images/" + String(f).replaceAll("\\", "/"))
    .filter((f) => /\.(jpe?g|png|webp)$/.test(f))
    .filter((f) => !f.startsWith("public/images/chung-nhan/"));
  assert.deepEqual(
    files.filter((f) => !listed.includes(f)),
    [],
    "photos without a credit",
  );
  for (const f of listed) assert.ok(existsSync(f), f);
});

test("the sample products have a small square photo for each type and glaze", async () => {
  const dir = "public/images/san-pham";
  const files = readdirSync(dir);
  for (const type of Object.values(productTypes))
    for (const tone of ["xanh", "trang", "nau"])
      assert.ok(files.includes(`${type}-${tone}.jpg`), type + " " + tone);
  for (const f of files) {
    const { width, height } = await sharp(path.join(dir, f)).metadata();
    assert.deepEqual([width, height], [800, 800], f);
    assert.ok(statSync(path.join(dir, f)).size < 100 * 1024, f);
  }
});

test("every demo product has photos that exist, none shared with another", () => {
  const uploads = readdirSync(path.join("prisma", "demo-assets"));
  const used = products.flatMap((p) => p.photos);
  assert.equal(new Set(used).size, used.length, "one photo for two products");
  for (const p of products) {
    assert.ok(p.photos.length > 0, p.key);
    for (const photo of p.photos)
      assert.ok(
        photo.startsWith("/images/")
          ? existsSync("public" + photo)
          : uploads.some((f) => f.startsWith(photo + "-")),
        p.key + " " + photo,
      );
  }
});

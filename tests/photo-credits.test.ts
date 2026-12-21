import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import credits from "../src/config/photo-credits.json";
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
    assert.ok(existsSync(path.join("prisma", "demo-assets", c.file)), c.file);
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

// Resized copies shown on news cards come from credited photos; each one must
// be listed under its source entry (field newsCopy).
test("every file in public/images/news is credited via newsCopy", () => {
  const copies = credits.flatMap((c) =>
    "newsCopy" in c ? [String(c.newsCopy)] : [],
  );
  const dir = path.join("public", "images", "news");
  const files = readdirSync(dir).map((f) => "public/images/news/" + f);
  assert.deepEqual(
    files.filter((f) => !copies.includes(f)),
    [],
    "news images without a credit",
  );
  for (const f of copies) assert.ok(existsSync(f), f);
});

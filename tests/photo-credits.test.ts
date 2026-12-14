import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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

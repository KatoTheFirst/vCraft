import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { supabaseStorage, storage } from "../src/backend/lib/storage";
import { dbReachable } from "./db-reachable";
import { FAKE_KEY, fakeStorage } from "./fake-storage";

const run = promisify(execFile);

test("Supabase storage writes, reads, lists by page and removes", async () => {
  const fake = await fakeStorage();
  try {
    const store = supabaseStorage({
      url: fake.url,
      key: FAKE_KEY,
      bucket: "media",
    });
    await store.put("a-web.webp", Buffer.from("A"));
    assert.equal((await store.get("a-web.webp")).toString(), "A");
    // Never silently replaces a stored picture.
    await assert.rejects(store.put("a-web.webp", Buffer.from("B")));
    for (let i = 0; i < 1000; i++)
      fake.objects.set(`media/x${i}`, {
        bytes: Buffer.alloc(0),
        at: "2026-01-01T00:00:00Z",
      });
    assert.equal((await store.list()).length, 1001);
    await store.remove(["a-web.webp"]);
    await assert.rejects(store.get("a-web.webp"), /HTTP 400/);
  } finally {
    fake.close();
  }
});

test("a wrong key fails without echoing it", async () => {
  const fake = await fakeStorage();
  try {
    const store = supabaseStorage({
      url: fake.url,
      key: "sb_secret_wrong",
      bucket: "media",
    });
    await assert.rejects(store.list(), (e: Error) => {
      assert.match(e.message, /HTTP 401/);
      assert.doesNotMatch(e.message, /sb_secret/);
      return true;
    });
  } finally {
    fake.close();
  }
});

test("disk stays the default and an unknown kind is refused", (t) => {
  const before = process.env.MEDIA_STORAGE;
  t.after(() => {
    if (before === undefined) delete process.env.MEDIA_STORAGE;
    else process.env.MEDIA_STORAGE = before;
  });
  delete process.env.MEDIA_STORAGE;
  assert.doesNotMatch(storage().where, /Supabase/);
  process.env.MEDIA_STORAGE = "s3";
  assert.throws(() => storage(), /MEDIA_STORAGE/);
});

test(
  "an upload that fails midway leaves no object and no row",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    if (!(await dbReachable())) return t.skip("database not reachable");
    const fake = await fakeStorage();
    const upload = async () => {
      const { stdout } = await run(
        process.execPath,
        [
          "--conditions=react-server",
          "--import",
          "tsx",
          path.join("tests", "storage-upload-child.ts"),
        ],
        {
          env: {
            ...process.env,
            DATABASE_URL: process.env.TEST_DATABASE_URL,
            MEDIA_STORAGE: "supabase",
            SUPABASE_URL: fake.url,
            SUPABASE_SECRET_KEY: FAKE_KEY,
          },
        },
      );
      return JSON.parse(stdout);
    };
    try {
      assert.deepEqual(await upload(), { added: 2, uploaded: 2 });
      assert.equal(fake.objects.size, 4);
      fake.objects.clear();
      // The fourth write (second picture, thumbnail) fails.
      fake.limit.puts = 3;
      assert.deepEqual(await upload(), { added: 0, uploaded: 0 });
      assert.equal(fake.objects.size, 0);
    } finally {
      fake.close();
    }
  },
);

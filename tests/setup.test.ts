import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";
import {
  createEnv,
  isLocalDatabase,
  newEnv,
  nodeOk,
} from "../scripts/lib/env.mjs";
import { registration } from "../src/shared/validations/auth";

test("setup only touches a database on this machine", () => {
  for (const ok of [
    "postgresql://a:b@localhost:5434/vcraft",
    "postgres://a@127.0.0.1/vcraft",
    "postgresql://a@[::1]:5432/x",
  ])
    assert.equal(isLocalDatabase(ok), true, ok);
  for (const no of [
    "postgresql://a:b@db.example.supabase.co:5432/postgres",
    "postgresql://a@localhost.evil.test/x",
    "postgresql://a@localhost/x?host=db.example.test",
    "mysql://a@localhost/x",
    "",
    undefined,
  ])
    assert.equal(isLocalDatabase(no), false, String(no));
});
test("generated .env is valid and an existing one is never overwritten", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "vcraft-env-"));
  const file = path.join(dir, ".env");
  try {
    const values = newEnv({ port: 5999 });
    assert.equal(createEnv(values, file), true);
    const read = parseEnv(await readFile(file, "utf8"));
    assert.deepEqual({ ...read }, values);
    assert.ok(isLocalDatabase(read.DATABASE_URL));
    assert.ok(read.DATABASE_URL!.includes(":5999/"));
    assert.ok(read.SESSION_SECRET!.length >= 32);
    registration.shape.password.parse(read.DEMO_PASSWORD);
    assert.notEqual(newEnv().SESSION_SECRET, values.SESSION_SECRET);
    assert.equal(createEnv(newEnv(), file), false);
    assert.deepEqual({ ...parseEnv(await readFile(file, "utf8")) }, values);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Node version gate matches package.json engines", () => {
  assert.equal(nodeOk("22.12.0"), true);
  assert.equal(nodeOk("24.0.0"), true);
  assert.equal(nodeOk("22.11.9"), false);
  assert.equal(nodeOk("20.19.0"), false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { dbUrl, parseDbUrl, pastedEnv } from "../scripts/deploy/lib";

const HOST = "aws-0-us-east-2.pooler.supabase.com";

test("a pasted password keeps every character, quoted or not", () => {
  const password = "a#b@c/d?e%f g";
  const url = `postgresql://postgres.ref:${password}@${HOST}:6543/postgres`;
  for (const line of [`SUPABASE_DB_URL=${url}`, `SUPABASE_DB_URL='${url}'`]) {
    const db = parseDbUrl(pastedEnv("# note\n" + line).SUPABASE_DB_URL);
    assert.equal(db.password, password);
    assert.equal(db.host, HOST);
    // What Prisma receives decodes back to the same password.
    assert.equal(decodeURIComponent(new URL(dbUrl(db)).password), password);
  }
});

test("the unfilled placeholder and the direct host are refused", () => {
  assert.throws(
    () => parseDbUrl(`postgresql://u:[YOUR-PASSWORD]@${HOST}:6543/postgres`),
    /YOUR-PASSWORD/,
  );
  assert.throws(
    () => parseDbUrl("postgresql://u:p@db.abc.supabase.co:5432/postgres"),
    /Direct connection/,
  );
});

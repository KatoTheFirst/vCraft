import test from "node:test";
import assert from "node:assert/strict";
import { endpoint, input, Problem } from "../src/lib/endpoint";
import { json } from "../src/lib/http";
const post = (url: string, body: string) =>
  new Request("http://app.test" + url, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://app.test" },
    body,
  });
const bad = (code: number) => (e: unknown) =>
  e instanceof Problem && e.code === code;
test("JSON strings with NUL are rejected before they reach PostgreSQL", async () => {
  await assert.rejects(
    input(post("/x", JSON.stringify({ name: "a\u0000b" }))),
    bad(400),
  );
  await assert.rejects(
    input(post("/x", JSON.stringify({ deep: [{ v: "\u0000" }] }))),
    bad(400),
  );
  await assert.rejects(
    input(post("/x", JSON.stringify({ ["k\u0000"]: 1 }))),
    bad(400),
  );
  // The six characters "\u0000" typed as text are fine; only a real NUL is not.
  const typed = String.raw`Gốm \u0000 😀`;
  assert.deepEqual(await input(post("/x", JSON.stringify({ name: typed }))), {
    name: typed,
  });
});
test("%00 in the path or query answers 400, not a database error", async () => {
  let ran = false;
  for (const url of [
    "/api/v1/products/%00",
    "/api/v1/admin/workshops?q=a%00b",
  ]) {
    const res = await endpoint(
      new Request("http://app.test" + url),
      async () => ((ran = true), json(200, "ok")),
    );
    assert.equal(res.status, 400, url);
    assert.equal(
      (await res.json()).message,
      "Dữ liệu chứa ký tự không hợp lệ.",
    );
  }
  assert.equal(ran, false);
});
test("validation errors reach the user in Vietnamese", async () => {
  const { z } = await import("zod");
  const schema = z
    .object({ code: z.string().max(3), quantity: z.number().int().min(1) })
    .strict();
  for (const raw of [
    { code: "abcdef", quantity: 1 },
    { code: "a", quantity: -1 },
    { code: "a", quantity: 1, extra: true },
    [],
  ]) {
    const res = await endpoint(new Request("http://app.test/api/x"), async () =>
      json(200, "ok", schema.parse(raw)),
    );
    assert.equal(res.status, 400);
    const { message } = await res.json();
    assert.doesNotMatch(
      message,
      /expected|Invalid input|Too (small|big)|Unrecognized key/,
      message,
    );
  }
});

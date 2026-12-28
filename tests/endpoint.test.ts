import test from "node:test";
import assert from "node:assert/strict";
import { endpoint, input, Problem } from "../src/backend/lib/endpoint";
import { json } from "../src/backend/lib/http";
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

// Behind a tunnel the Host header is rewritten to localhost, so the browser's
// Origin no longer matches req.url; PUBLIC_APP_URL names the one extra origin.
test("writes accept exactly the PUBLIC_APP_URL origin besides the request's own", async () => {
  const previous = process.env.PUBLIC_APP_URL;
  const tunnel = "https://abc-3100.asse.devtunnels.ms";
  const status = async (origin: string, headers: Record<string, string> = {}) =>
    (
      await endpoint(
        new Request("http://localhost:3100/api/v1/x", {
          method: "POST",
          headers: { origin, ...headers },
        }),
        async () => json(200, "ok"),
      )
    ).status;
  try {
    process.env.PUBLIC_APP_URL = tunnel + "/";
    assert.equal(await status(tunnel), 200);
    assert.equal(await status("http://localhost:3100"), 200, "own origin");
    for (const bad of [
      "https://evil.test",
      "http://abc-3100.asse.devtunnels.ms", // other scheme
      "https://abc-3101.asse.devtunnels.ms", // other host
      "https://abc-3100.asse.devtunnels.ms.evil.test",
      "https://abc-3100.asse.devtunnels.ms:8443",
      "null",
    ])
      assert.equal(await status(bad), 403, bad);
    // Client-supplied forwarding headers are never trusted.
    assert.equal(
      await status("https://evil.test", {
        "x-forwarded-host": "evil.test",
        "x-forwarded-proto": "https",
      }),
      403,
    );
    delete process.env.PUBLIC_APP_URL;
    assert.equal(await status(tunnel), 403, "unset: unchanged behaviour");
    // An unusable value must not turn into the opaque origin "null".
    process.env.PUBLIC_APP_URL = "file:///tmp/x";
    assert.equal(await status("null"), 403);
    process.env.PUBLIC_APP_URL = "not a url";
    assert.equal(await status(tunnel), 403);
  } finally {
    if (previous === undefined) delete process.env.PUBLIC_APP_URL;
    else process.env.PUBLIC_APP_URL = previous;
  }
});

// VS Code dev tunnels turn their own Origin into http://localhost:<port> while
// the app sees https://localhost:<port>. Foreign origins pass through unchanged.
test("a rewritten Origin passes only when the browser says same-origin", async () => {
  const status = async (headers: Record<string, string>) =>
    (
      await endpoint(
        new Request("https://localhost:3100/api/v1/x", {
          method: "POST",
          headers,
        }),
        async () => json(200, "ok"),
      )
    ).status;
  const rewritten = { origin: "http://localhost:3100" };
  assert.equal(
    await status({ ...rewritten, "sec-fetch-site": "same-origin" }),
    200,
  );
  assert.equal(await status(rewritten), 403);
  for (const site of ["cross-site", "same-site", "none"])
    assert.equal(
      await status({ origin: "https://evil.test", "sec-fetch-site": site }),
      403,
      site,
    );
  assert.equal(await status({ origin: "https://evil.test" }), 403);
});

// 8.2 group 5: SQL injection strings, odd input and odd URLs. Every case
// must answer 2xx/3xx/4xx with a clear Vietnamese message, never 500.
import test from "node:test";
import assert from "node:assert/strict";
import {
  client,
  days,
  newAdmin,
  newUser,
  product,
  skip,
  type Res,
} from "./helpers";
const english =
  /expected|Invalid input|Too (small|big)|Unrecognized key|Required/;
function clear4xx(res: Res, label: string, codes = [400]) {
  assert.ok(
    codes.includes(res.status),
    `${label}: expected ${codes}, got ${res.status} ${res.text.slice(0, 160)}`,
  );
  assert.equal(res.json?.status, "error", label);
  assert.ok(res.json.message.length > 3, `${label}: has a message`);
  assert.doesNotMatch(
    res.json.message,
    english,
    `${label}: message is not Vietnamese: ${res.json.message}`,
  );
}
const NUL = "ab\u0000cd";
test(
  "SQL injection strings and LIKE wildcards in admin search",
  { skip },
  async () => {
    const { call: admin } = await newAdmin();
    const total = (await admin("/api/v1/admin/workshops?status=APPROVED")).json
      .data.items.length;
    assert.ok(total > 0);
    for (const q of [
      "' OR 1=1 --",
      '\'; DROP TABLE "User"; --',
      '" OR ""="',
      "%",
      "_",
      "%%",
      "\\",
      "\\%",
      '\' UNION SELECT * FROM "User" --',
    ]) {
      const r = await admin(
        "/api/v1/admin/workshops?status=APPROVED&q=" + encodeURIComponent(q),
      );
      assert.equal(r.status, 200, q);
      // No workshop name or email contains these characters: wildcards must be literal.
      assert.equal(
        r.json.data.items.length,
        0,
        `q=${q} returned ${r.json.data.items.length}/${total} rows`,
      );
      assert.equal(
        (
          await admin(
            "/admin/workshops?status=APPROVED&q=" + encodeURIComponent(q),
          )
        ).status,
        200,
      );
    }
    assert.ok(
      (await admin("/api/v1/admin/workshops?status=APPROVED")).json.data.items
        .length >= total,
      "table still there",
    );
  },
);
test(
  "NUL characters are rejected with 400 instead of crashing PostgreSQL",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const buyer = await newUser("BUYER");
    const { call: admin } = await newAdmin();
    const anon = client();
    clear4xx(
      await anon("/api/v1/auth/register", {
        method: "POST",
        json: {
          name: NUL,
          email: "nul@example.test",
          phone: "0912345678",
          password: "matkhau12345",
          role: "BUYER",
        },
      }),
      "register name",
    );
    clear4xx(
      await owner.call("/api/v1/products", {
        method: "POST",
        json: product({ name: NUL }),
      }),
      "product name",
    );
    clear4xx(
      await owner.call("/api/v1/products", {
        method: "POST",
        json: product({ story: NUL }),
      }),
      "product story",
    );
    clear4xx(
      await buyer.call("/api/v1/quotes", {
        method: "POST",
        json: {
          category: "Cốc và tách",
          description: NUL,
          quantity: 1,
          budget: null,
          deadline: days(5),
        },
      }),
      "quote description",
    );
    clear4xx(
      await admin(`/api/v1/admin/workshops/${owner.profile!.id}`, {
        method: "PATCH",
        json: {
          approval: "SUSPENDED",
          version: owner.profile!.version,
          reviewNote: "Lý do " + NUL,
        },
      }),
      "review note",
    );
    // %00 in a path segment or query string.
    clear4xx(
      await owner.call("/api/v1/products/%00", {
        method: "PUT",
        json: product(),
      }),
      "product id %00",
      [400, 404],
    );
    clear4xx(
      await owner.call("/api/v1/products/%00/batches", {
        method: "POST",
        json: { quantity: 1 },
      }),
      "batch on %00",
      [400, 404],
    );
    clear4xx(
      await admin("/api/v1/admin/workshops/%00"),
      "admin id %00",
      [400, 404],
    );
    clear4xx(
      await admin("/api/v1/admin/workshops?q=%00"),
      "admin q %00",
      [400],
    );
    clear4xx(
      await buyer.call("/api/v1/quotes/%00", {
        method: "PATCH",
        json: { action: "send", version: 0 },
      }),
      "quote id %00",
      [400, 404],
    );
    for (const path of ["/admin/workshops/%00", "/admin/workshops?q=%00"]) {
      const page = await admin(path);
      assert.ok([200, 400, 404].includes(page.status), path);
    }
    for (const path of ["/products/%00", "/artisan/%00", "/trace/%00"])
      assert.equal((await anon(path)).status, 404, path);
  },
);
test(
  "odd ids, pages, numbers, dates, JSON and methods give clear 4xx",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const buyer = await newUser("BUYER");
    const { call: admin } = await newAdmin();
    const anon = client();
    const pid = (
      await owner.call("/api/v1/products", { method: "POST", json: product() })
    ).json.data.id;
    const code = (
      await owner.call(`/api/v1/products/${pid}/batches`, {
        method: "POST",
        json: { quantity: 2 },
      })
    ).json.data.code;
    for (const id of [
      "' OR 1=1--",
      "1;DROP",
      "x".repeat(500),
      "../../etc/passwd",
      "😀",
    ])
      clear4xx(
        await owner.call("/api/v1/products/" + encodeURIComponent(id), {
          method: "PUT",
          json: product(),
        }),
        "product id " + id.slice(0, 20),
        [404],
      );
    for (const c of ["' OR 1=1--", "a b", "x".repeat(200)])
      clear4xx(
        await owner.call(`/api/v1/batches/${encodeURIComponent(c)}/logs`, {
          method: "POST",
          json: { occurredAt: days(-1), title: "Nung", images: [] },
        }),
        "batch code " + c.slice(0, 20),
        [400],
      );
    for (const page of [
      "-1",
      "0",
      "1e9",
      "abc",
      "1.5",
      "99999999999999999999",
    ]) {
      assert.equal(
        (await admin("/api/v1/admin/workshops?page=" + page)).status,
        200,
        "admin page " + page,
      );
      assert.equal(
        (await admin("/admin/workshops?page=" + page)).status,
        200,
        "admin page html " + page,
      );
      assert.equal(
        (await buyer.call("/dashboard/buyer/quotes?page=" + page)).status,
        200,
        "quotes page html " + page,
      );
      clear4xx(
        await buyer.call("/api/v1/quotes?page=" + page),
        "quotes page " + page,
      );
    }
    const bad = (
      json: unknown,
      label: string,
      path = "/api/v1/products",
      call = owner.call,
      method = "POST",
    ) => call(path, { method, json }).then((r) => clear4xx(r, label));
    await bad("{not json", "broken JSON");
    await bad("", "empty body");
    await bad("[]", "array body");
    await bad("null", "null body");
    await bad(product({ price: "abc" }), "price as text");
    await bad(product({ price: -1 }), "negative price");
    await bad(product({ price: 1e20 }), "huge price");
    await bad(product({ price: 1.5 }), "fractional price");
    await bad(product({ name: "x".repeat(10_000) }), "very long name");
    await bad(product({ published: "true" }), "boolean as text");
    await bad(
      { quantity: -5 },
      "negative quantity",
      `/api/v1/products/${pid}/batches`,
    );
    await bad(
      { quantity: 1e10 },
      "huge quantity",
      `/api/v1/products/${pid}/batches`,
    );
    for (const occurredAt of [
      "2026-02-30T08:00:00+07:00",
      "2026-13-45T00:00:00Z",
      "not a date",
      "",
      12345,
      days(5),
    ])
      await bad(
        { occurredAt, title: "Nung", images: [] },
        "log date " + occurredAt,
        `/api/v1/batches/${code}/logs`,
      );
    for (const deadline of ["2026-02-30T00:00:00Z", "hôm nay", null])
      await bad(
        {
          category: "Cốc và tách",
          description: "x",
          quantity: 1,
          budget: null,
          deadline,
        },
        "quote deadline " + deadline,
        "/api/v1/quotes",
        buyer.call,
      );
    await bad(
      {
        category: "Cốc và tách",
        description: "x",
        quantity: 3e9,
        budget: null,
        deadline: days(5),
      },
      "quote quantity overflow",
      "/api/v1/quotes",
      buyer.call,
    );
    await bad(
      {
        category: "Cốc và tách",
        description: "x",
        quantity: 1,
        budget: -100,
        deadline: days(5),
      },
      "negative budget",
      "/api/v1/quotes",
      buyer.call,
    );
    await bad(
      { email: "a@b.co", password: "x".repeat(5000) },
      "very long password",
      "/api/v1/auth/login",
      anon,
    );
    await bad(
      { email: "khong-phai-email", password: "x" },
      "invalid email",
      "/api/v1/auth/login",
      anon,
    );
    // Wrong content type on a JSON API.
    clear4xx(
      await owner.call("/api/v1/products", {
        method: "POST",
        body: "name=x",
        headers: { "content-type": "application/x-www-form-urlencoded" },
      }),
      "form-encoded body",
      [415],
    );
    // Methods that do not exist answer 405, not 500.
    for (const [method, path] of [
      ["DELETE", "/api/v1/products"],
      ["PATCH", `/api/v1/products/${pid}`],
      ["DELETE", "/api/v1/workshop"],
      ["PUT", "/api/v1/quotes"],
      ["POST", "/api/v1/batches/" + code],
    ] as const)
      assert.equal(
        (await owner.call(path, { method })).status,
        405,
        `${method} ${path}`,
      );
  },
);

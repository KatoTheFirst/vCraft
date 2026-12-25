// /api/v1/account and /api/v1/account/password (Hùng): buyers only, strict
// input, throttled, and a password change revokes every session.
import test from "node:test";
import assert from "node:assert/strict";
import { freshWindow } from "../fresh-window";
import {
  client,
  login,
  newAdmin,
  newUser,
  password,
  prisma,
  skip,
} from "./helpers";
const NEW = "MatKhauMoi2026x";
const english =
  /expected|Invalid input|Too (small|big)|Unrecognized key|Required/;
const pw = (current: string, next: string, confirm = next) => ({
  currentPassword: current,
  newPassword: next,
  confirmPassword: confirm,
});
test(
  "account details: buyers only, strict fields, valid names and phones",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const patch = (json: unknown, c = buyer.call) =>
      c("/api/v1/account", { method: "PATCH", json });
    const ok = await patch({ name: "Khách Hàng Mới", phone: "0912000111" });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.json.data, {
      name: "Khách Hàng Mới",
      email: buyer.email,
      phone: "0912000111",
    });
    assert.equal(
      (await patch({ name: "Khách", phone: "+84912000111" })).status,
      200,
      "+84 form",
    );
    // Mass assignment: nothing but name and phone may be written.
    for (const extra of [
      { role: "ADMIN" },
      { email: "khac@example.test" },
      { id: "x" },
      { passwordHash: "x" },
      { approval: "APPROVED" },
    ])
      assert.equal(
        (await patch({ name: "Khách Hàng", phone: "0912000111", ...extra }))
          .status,
        400,
        JSON.stringify(extra),
      );
    const row = await prisma().user.findUniqueOrThrow({
      where: { email: buyer.email },
    });
    assert.equal(row.role, "BUYER");
    assert.equal(row.email, buyer.email);
    for (const bad of [
      { name: "A", phone: "0912000111" },
      { name: "x".repeat(101), phone: "0912000111" },
      { name: "Khách", phone: "123" },
      { name: "Khách", phone: " 0912000111" },
      { name: "Khách", phone: "0912000111 " },
      { name: "Khách", phone: "09120001111" },
      { name: "Khách", phone: 912000111 },
      { name: "Khách" },
      { phone: "0912000111" },
      {},
    ]) {
      const r = await patch(bad);
      assert.equal(r.status, 400, JSON.stringify(bad).slice(0, 60));
      assert.doesNotMatch(r.json.message, english, r.json.message);
    }
    const nul = await patch({
      name: "Kh" + String.fromCharCode(0) + "ách",
      phone: "0912000111",
    });
    assert.equal(nul.status, 400);
    assert.equal(
      (
        await buyer.call("/api/v1/account", {
          method: "PATCH",
          body: "name=x",
          headers: { "content-type": "application/x-www-form-urlencoded" },
        })
      ).status,
      415,
    );
    assert.equal((await patch("{broken")).status, 400);
    assert.equal(
      (
        await buyer.call("/api/v1/account", {
          method: "PATCH",
          json: { name: "x".repeat(40_000), phone: "0912000111" },
        })
      ).status,
      413,
    );
    assert.equal(
      (await patch({ name: "Khách", phone: "0912000111" }, client())).status,
      401,
      "anonymous",
    );
    for (const other of [
      await newUser("ARTISAN", "APPROVED"),
      await newUser("ARTISAN", "PENDING"),
      await newAdmin(),
    ])
      assert.equal(
        (await patch({ name: "Khách", phone: "0912000111" }, other.call))
          .status,
        403,
        "non-buyer",
      );
    assert.equal(
      (
        await buyer.call("/api/v1/account", {
          method: "PATCH",
          json: { name: "Khách", phone: "0912000111" },
          origin: "https://evil.example",
        })
      ).status,
      403,
    );
    assert.equal(
      (await buyer.call("/api/v1/account")).status,
      405,
      "GET is not offered",
    );
  },
);
test("a buyer name is escaped everywhere it is shown", { skip }, async () => {
  const evil = '<img src=x onerror=alert(1)>"><script>alert(1)</script>';
  const buyer = await newUser("BUYER");
  assert.equal(
    (
      await buyer.call("/api/v1/account", {
        method: "PATCH",
        json: { name: evil.slice(0, 60), phone: "0912000111" },
      })
    ).status,
    200,
  );
  for (const path of [
    "/dashboard/buyer",
    "/dashboard/buyer/quotes",
    "/products",
    "/news",
    "/",
  ]) {
    const r = await buyer.call(path);
    assert.equal(r.status, 200, path);
    assert.doesNotMatch(
      r.text,
      /<img src=x onerror|<script>alert\(1\)/i,
      path + ": raw markup",
    );
  }
});
test(
  "password change validates input and says why in Vietnamese",
  { skip },
  async () => {
    // The throttle (5 per 15 minutes) counts invalid requests too, so every case
    // gets its own buyer.
    const cases: [string, unknown][] = [
      ["wrong current password", pw("sai-mat-khau-1", NEW)],
      ["too short", pw(password, "Ab1")],
      ["no digit", pw(password, "KhongCoChuSoNao")],
      ["no letter", pw(password, "1234567890123")],
      ["over 72 bytes", pw(password, "Ab1" + "é".repeat(40))],
      ["confirmation differs", pw(password, NEW, NEW + "x")],
      ["missing confirmation", { currentPassword: password, newPassword: NEW }],
      ["extra field", { ...pw(password, NEW), role: "ADMIN" }],
    ];
    for (const [label, body] of cases) {
      const buyer = await newUser("BUYER");
      const r = await buyer.call("/api/v1/account/password", {
        method: "POST",
        json: body,
      });
      assert.equal(r.status, 400, label);
      assert.doesNotMatch(
        r.json.message,
        english,
        label + ": " + r.json.message,
      );
      // The failed attempt neither changed the password nor ended the session.
      assert.equal(
        (await buyer.call("/api/v1/quotes")).status,
        200,
        label + ": session kept",
      );
      assert.equal(
        (await login(buyer.email)).cookie() !== "",
        true,
        label + ": old password kept",
      );
    }
  },
);
test(
  "password change allows 5 attempts per 15 minutes, then 429",
  { skip },
  async () => {
    await freshWindow();
    const buyer = await newUser("BUYER");
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++)
      statuses.push(
        (
          await buyer.call("/api/v1/account/password", {
            method: "POST",
            json: pw("sai-mat-khau-" + i, NEW),
          })
        ).status,
      );
    assert.deepEqual(statuses, [400, 400, 400, 400, 400, 429]);
    // Even the right password is refused for the rest of the window.
    assert.equal(
      (
        await buyer.call("/api/v1/account/password", {
          method: "POST",
          json: pw(password, NEW),
        })
      ).status,
      429,
    );
  },
);
test(
  "a password change ends every session and only the new password works",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const phone = await login(buyer.email);
    const done = await buyer.call("/api/v1/account/password", {
      method: "POST",
      json: pw(password, NEW),
    });
    assert.equal(done.status, 200);
    assert.equal(
      (await buyer.call("/api/v1/quotes")).status,
      401,
      "this session",
    );
    assert.equal((await phone("/api/v1/quotes")).status, 401, "another device");
    const anon = client();
    assert.equal(
      (
        await anon("/api/v1/auth/login", {
          method: "POST",
          json: { email: buyer.email, password },
        })
      ).status,
      401,
      "old password",
    );
    assert.equal(
      (
        await anon("/api/v1/auth/login", {
          method: "POST",
          json: { email: buyer.email, password: NEW },
        })
      ).status,
      200,
      "new password",
    );
    assert.equal(
      await prisma().loginSession.count({
        where: { user: { email: buyer.email } },
      }),
      1,
      "only the fresh login remains",
    );
  },
);
test(
  "two password changes at once: one wins, none crashes",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const [a, b] = ["PrimaryPass2026a", "SecondPass2026bb"];
    const rs = await Promise.all([
      buyer.call("/api/v1/account/password", {
        method: "POST",
        json: pw(password, a),
      }),
      buyer.call("/api/v1/account/password", {
        method: "POST",
        json: pw(password, b),
      }),
    ]);
    const wins = rs.filter((r) => r.status === 200).length;
    assert.equal(wins, 1, rs.map((r) => r.status).join());
    for (const r of rs.filter((x) => x.status !== 200))
      assert.ok([400, 409].includes(r.status), "loser: " + r.status);
    const anon = client();
    const works = async (p: string) =>
      (
        await anon("/api/v1/auth/login", {
          method: "POST",
          json: { email: buyer.email, password: p },
        })
      ).status === 200;
    const results = [await works(a), await works(b)];
    assert.equal(
      results.filter(Boolean).length,
      1,
      "exactly one new password is valid: " + results.join(),
    );
  },
);
test(
  "password routes are closed to artisans, admins and visitors",
  { skip },
  async () => {
    for (const who of [await newUser("ARTISAN", "APPROVED"), await newAdmin()])
      assert.equal(
        (
          await who.call("/api/v1/account/password", {
            method: "POST",
            json: pw(password, NEW),
          })
        ).status,
        403,
      );
    assert.equal(
      (
        await client()("/api/v1/account/password", {
          method: "POST",
          json: pw(password, NEW),
        })
      ).status,
      401,
    );
    const buyer = await newUser("BUYER");
    assert.equal(
      (
        await buyer.call("/api/v1/account/password", {
          method: "POST",
          json: pw(password, NEW),
          origin: "https://evil.example",
        })
      ).status,
      403,
    );
  },
);
test(
  "a password form sent before the script runs does not put the password in the address",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    for (const [call, path] of [
      [client(), "/login"],
      [client(), "/register"],
      [buyer.call, "/dashboard/buyer"],
    ] as const) {
      const { text } = await call(path);
      const forms = text.match(/<form[^>]*>(?:(?!<\/form>).)*/gs) ?? [];
      const secret = forms.filter((f) => f.includes('type="password"'));
      assert.ok(secret.length > 0, path);
      for (const form of secret)
        assert.match(form, /^<form[^>]* method="post"/, path);
    }
  },
);

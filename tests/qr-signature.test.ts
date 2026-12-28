import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { Problem } from "../src/backend/lib/endpoint";
import {
  SIGNATURE_LENGTH,
  signTrace,
  tracePath,
  verifyTrace,
} from "../src/backend/services/qr";
const KEY_A = "khoa-cu-A-0123456789abcdefghijklmnopqrstuv";
const KEY_B = "khoa-moi-B-0123456789abcdefghijklmnopqrstu";
function keys(current?: string, previous?: string) {
  for (const [name, value] of [
    ["QR_SIGNING_SECRET", current],
    ["QR_SIGNING_SECRET_PREVIOUS", previous],
  ] as const)
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
}
const base64url = /^[A-Za-z0-9_-]+$/;
test("signs HMAC-SHA256 over a versioned message, 128 bits in base64url", () => {
  keys(KEY_A);
  const sig = signTrace("BT-0A1B2C3D4E");
  assert.equal(sig.length, SIGNATURE_LENGTH);
  assert.equal(SIGNATURE_LENGTH, 22);
  assert.match(sig, base64url);
  const expected = createHmac("sha256", KEY_A)
    .update("vcraft-trace:v1:BT-0A1B2C3D4E")
    .digest("base64url")
    .slice(0, 22);
  assert.equal(sig, expected);
  assert.equal(signTrace("BT-0A1B2C3D4E"), sig, "stable");
  assert.notEqual(signTrace("BT-0A1B2C3D4F"), sig, "per batch");
  assert.ok(verifyTrace("BT-0A1B2C3D4E", sig));
});
test("any change to the code or signature fails", () => {
  keys(KEY_A);
  const code = "BT-0A1B2C3D4E";
  const sig = signTrace(code);
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  // Every single-character change, including the last character whose
  // spare bits could decode to the same bytes.
  for (let i = 0; i < sig.length; i++)
    for (const c of alphabet)
      if (c !== sig[i])
        assert.equal(
          verifyTrace(code, sig.slice(0, i) + c + sig.slice(i + 1)),
          false,
          `pos ${i} → ${c}`,
        );
  const flipped = sig.replace(/[a-z]/, (c) => c.toUpperCase());
  if (flipped !== sig)
    assert.equal(verifyTrace(code, flipped), false, "case change");
  for (const bad of [
    sig.slice(0, -1),
    sig + "A",
    "",
    sig.slice(0, 11),
    "x".repeat(10_000),
    "é".repeat(22),
    sig.slice(0, 21) + "é",
  ])
    assert.equal(verifyTrace(code, bad), false, "length " + bad.length);
  for (const other of [
    "BT-0A1B2C3D4F",
    "bt-0a1b2c3d4e",
    code + " ",
    "",
    "BT-0A1B2C3D4E/../x",
  ])
    assert.equal(verifyTrace(other, sig), false, "code " + other);
});
test("key rotation: the previous key still verifies, only the current key signs", () => {
  keys(KEY_A);
  const oldSig = signTrace("BT-ROTATE");
  keys(KEY_B, KEY_A);
  const newSig = signTrace("BT-ROTATE");
  assert.notEqual(newSig, oldSig);
  assert.ok(verifyTrace("BT-ROTATE", oldSig), "old stamps keep working");
  assert.ok(verifyTrace("BT-ROTATE", newSig));
  // Once the old key is retired, its stamps stop verifying.
  keys(KEY_B);
  assert.equal(verifyTrace("BT-ROTATE", oldSig), false);
  // A previous key that is too short is ignored, never used.
  keys(KEY_B, "ngan");
  assert.equal(
    verifyTrace(
      "BT-ROTATE",
      createHmac("sha256", "ngan")
        .update("vcraft-trace:v1:BT-ROTATE")
        .digest("base64url")
        .slice(0, 22),
    ),
    false,
  );
});
test("a missing or short key refuses to sign and verifies nothing", () => {
  for (const bad of [undefined, "", "qua-ngan", "x".repeat(31)]) {
    keys(bad);
    assert.throws(
      () => signTrace("BT-1"),
      (e) =>
        e instanceof Problem && e.code === 500 && /khóa ký/.test(e.message),
    );
    assert.equal(verifyTrace("BT-1", "A".repeat(22)), false);
  }
  // 32 bytes is enough, counted in bytes not characters.
  keys("x".repeat(32));
  assert.equal(signTrace("BT-1").length, 22);
  keys("đ".repeat(16));
  assert.equal(signTrace("BT-1").length, 22);
});
test("dashboard trace link is signed when the key is set, unsigned otherwise", () => {
  keys(KEY_A);
  const path = tracePath("BT-DASH01");
  assert.equal(path, "/trace/BT-DASH01/" + signTrace("BT-DASH01"));
  assert.ok(verifyTrace("BT-DASH01", path.split("/")[3]));
  for (const missing of [undefined, "qua-ngan"]) {
    keys(missing);
    assert.equal(
      tracePath("BT-DASH01"),
      "/trace/BT-DASH01",
      "falls back, never throws",
    );
  }
});

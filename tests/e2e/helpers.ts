// Shared by tests/e2e/*.test.ts (not a test file). Reuses the HTTP harness of
// tests/edge; every response still goes through assertNo500.
import assert from "node:assert/strict";
import jsQR from "jsqr";
import sharp from "sharp";
export {
  base,
  client,
  days,
  newAdmin,
  newUser,
  listProduct,
  password,
  png,
  prisma,
  product,
  skip,
  uploadForm,
  type Client,
  type Res,
} from "../edge/helpers";
// Reads the text a QR code carries from PNG bytes, as a phone camera would.
export async function decodeQr(bytes: Buffer): Promise<string> {
  const { data, info } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const code = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  assert.ok(code, "the QR image decodes");
  return code.data;
}
// Asserts the given strings appear in this order in the page text.
export function inOrder(text: string, parts: string[], label: string) {
  let at = -1;
  for (const part of parts) {
    const next = text.indexOf(part, at + 1);
    assert.ok(next > at, `${label}: "${part}" appears after the previous step`);
    at = next;
  }
}
export const BADGE = "Đã xác thực bởi BQL Làng nghề";
export const INVALID = "Tem không hợp lệ hoặc đã bị chỉnh sửa";

import { createHmac, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { Problem } from "@/backend/lib/endpoint";
// B.3: the QR URL carries an HMAC of the batch code, so a forged stamp for a
// made-up or altered code is detected. It cannot stop someone copying a whole
// genuine stamp onto another item.
// Versioned, purpose-bound message: a later scheme uses "v2" without clashes.
const message = (code: string) => "vcraft-trace:v1:" + code;
// 128 bits is far beyond guessing (2^128 tries) and keeps the URL short
// enough for a QR that prints small: 22 base64url characters.
export const SIGNATURE_LENGTH = 22;
const MIN_SECRET_BYTES = 32;
const usable = (secret: string | undefined): secret is string =>
  !!secret && Buffer.byteLength(secret) >= MIN_SECRET_BYTES;
const sign = (secret: string, code: string) =>
  createHmac("sha256", secret)
    .update(message(code))
    .digest("base64url")
    .slice(0, SIGNATURE_LENGTH);
// Only the current key signs. Never fall back to a built-in key.
export function signTrace(code: string) {
  const secret = process.env.QR_SIGNING_SECRET;
  if (!usable(secret))
    throw new Problem(
      500,
      "Máy chủ chưa cấu hình khóa ký mã QR. Liên hệ quản trị kỹ thuật.",
    );
  return sign(secret, code);
}
// The previous key (during a key change) is accepted for checking only.
// Compare the encoded strings: the last base64url character carries spare
// bits, so two different strings can decode to the same bytes.
export function verifyTrace(code: string, signature: string) {
  if (signature.length !== SIGNATURE_LENGTH) return false;
  const given = Buffer.from(signature);
  return [process.env.QR_SIGNING_SECRET, process.env.QR_SIGNING_SECRET_PREVIOUS]
    .filter(usable)
    .some((secret) => {
      const expected = Buffer.from(sign(secret, code));
      return (
        expected.length === given.length && timingSafeEqual(expected, given)
      );
    });
}
// Server-side link for the artisan dashboard: signed when the key is set,
// otherwise the unsigned page, so a missing key never breaks the dashboard.
export function tracePath(code: string) {
  const path = "/trace/" + encodeURIComponent(code);
  try {
    return path + "/" + signTrace(code);
  } catch (e) {
    if (e instanceof Problem) return path;
    throw e;
  }
}
// Every product in a batch shares this one URL, so the batch has one QR code.
export function traceUrl(code: string) {
  const base = process.env.PUBLIC_APP_URL;
  const url = URL.canParse(base ?? "") ? new URL(base!) : null;
  if (!url || !["http:", "https:"].includes(url.protocol))
    throw new Error("PUBLIC_APP_URL");
  return (
    url.origin +
    url.pathname.replace(/\/+$/, "") +
    "/trace/" +
    encodeURIComponent(code) +
    "/" +
    signTrace(code)
  );
}
// The QR shown to visitors on a public product page, as an inline image. The
// print files stay with the owner. Null when this server cannot sign: the page
// then shows the code alone.
export async function qrDataUrl(code: string) {
  try {
    const svg = await QRCode.toString(traceUrl(code), {
      errorCorrectionLevel: "M",
      margin: 2,
      type: "svg",
    });
    return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  } catch (e) {
    console.error("QR image", e instanceof Error ? e.message : e);
    return null;
  }
}
export const qrFormats = ["png", "svg"] as const;
export function qrImage(code: string, format: (typeof qrFormats)[number]) {
  const options = { errorCorrectionLevel: "M", margin: 2 } as const;
  return format === "svg"
    ? QRCode.toString(traceUrl(code), { ...options, type: "svg" })
    : QRCode.toBuffer(traceUrl(code), { ...options, type: "png", width: 1024 });
}

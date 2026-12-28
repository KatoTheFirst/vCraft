import { ZodError } from "zod";
// Default validation messages reach users through the API.
import "@/shared/lib/zod-vi";
import { json } from "./http";
export class Problem extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}
// PostgreSQL text cannot store this character (error 22021).
const NUL = String.fromCharCode(0);
const nulMessage = "Dữ liệu chứa ký tự không hợp lệ.";
// The request's own origin, or the one public address of this deployment: a
// tunnel or reverse proxy rewrites Host, so req.url no longer matches what the
// browser sends. No forwarding header from the client is ever trusted.
function sameSite(origin: string, url: string) {
  if (origin === new URL(url).origin) return true;
  const base = process.env.PUBLIC_APP_URL;
  if (!base || !URL.canParse(base)) return false;
  const known = new URL(base);
  return /^https?:$/.test(known.protocol) && origin === known.origin;
}
export async function endpoint(req: Request, action: () => Promise<Response>) {
  try {
    // PostgreSQL text cannot hold NUL; reject it here instead of a 500 later.
    if (/%00/.test(new URL(req.url).pathname + new URL(req.url).search))
      throw new Problem(400, nulMessage);
    const origin = req.headers.get("origin");
    // Browsers set Sec-Fetch-Site and page scripts cannot forge it. It survives a
    // proxy that rewrites Origin, which VS Code dev tunnels do.
    const sameOrigin = req.headers.get("sec-fetch-site") === "same-origin";
    if (
      req.method !== "GET" &&
      origin &&
      !sameOrigin &&
      !sameSite(origin, req.url)
    )
      throw new Problem(403, "Nguồn yêu cầu không hợp lệ.");
    return await action();
  } catch (e) {
    if (e instanceof Problem) return json(e.code, e.message);
    if (e instanceof ZodError)
      return json(400, e.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    return json(500, "Không thể hoàn tất yêu cầu.");
  }
}
export async function boundedBody(req: Request, max: number) {
  if (Number(req.headers.get("content-length")) > max)
    throw new Problem(413, "Dữ liệu quá lớn.");
  const reader = req.body?.getReader();
  if (!reader) throw new Problem(400, "Thiếu dữ liệu.");
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      throw new Problem(413, "Dữ liệu quá lớn.");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
export async function input(req: Request) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw new Problem(415, "Yêu cầu JSON.");
  const bytes = await boundedBody(req, 32768);
  let nul = false;
  let data: unknown;
  try {
    data = JSON.parse(bytes.toString("utf8"), (k, v) => {
      // Nor half of a surrogate pair.
      if (
        k.includes(NUL) ||
        (typeof v === "string" && (v.includes(NUL) || /\p{Cs}/u.test(v)))
      )
        nul = true;
      return v;
    });
  } catch {
    throw new Problem(400, "JSON không hợp lệ.");
  }
  if (nul) throw new Problem(400, nulMessage);
  return data;
}

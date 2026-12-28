import { z } from "zod";
import { db } from "@/backend/lib/db";
import { endpoint } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { suggest } from "@/backend/services/catalog";
import { throttle } from "@/backend/services/rate-limit";
// Per 15 minutes. Without a proxy in front the address header can be forged, so
// the shared ceiling bounds what any mix of addresses can cost the database.
const PER_ADDRESS = 300;
const ALL_ADDRESSES = 5000;
const query = z
  .string()
  .trim()
  .max(120)
  .refine((v) => !v.includes("\u0000"))
  .default("");
export function GET(req: Request) {
  return endpoint(req, async () => {
    const q = query.parse(new URL(req.url).searchParams.get("q") ?? "");
    if (!q) return json(200, "Thành công", []);
    const address =
      req.headers
        // Netlify names the visitor in its own header (CLIENT_IP_HEADER).
        .get(process.env.CLIENT_IP_HEADER || "x-forwarded-for")
        ?.split(",")
        .at(-1)
        ?.trim() ?? "";
    // Address first: a blocked one does not use up the shared ceiling.
    await throttle(db, "suggest", address, PER_ADDRESS);
    await throttle(db, "suggest-all", "", ALL_ADDRESSES);
    return json(200, "Thành công", await suggest(q));
  });
}

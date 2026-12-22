import { z } from "zod";
import { endpoint } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { suggest } from "@/services/catalog";
const query = z
  .string()
  .trim()
  .max(120)
  .refine((v) => !v.includes("\u0000"))
  .default("");
export function GET(req: Request) {
  return endpoint(req, async () => {
    const q = query.parse(new URL(req.url).searchParams.get("q") ?? "");
    return json(200, "Thành công", q ? await suggest(q) : []);
  });
}

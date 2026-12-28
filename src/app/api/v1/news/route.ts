import { z } from "zod";
import { endpoint } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { publicNews } from "@/backend/services/news";
const query = z
  .string()
  .trim()
  .max(120)
  .refine((v) => !v.includes("\u0000"))
  .default("");
export function GET(req: Request) {
  return endpoint(req, async () => {
    const q = query.parse(new URL(req.url).searchParams.get("q") ?? "");
    const items = q ? await publicNews(q) : [];
    return json(
      200,
      "Thành công",
      items.map(({ id, title }) => ({ id, title })),
    );
  });
}

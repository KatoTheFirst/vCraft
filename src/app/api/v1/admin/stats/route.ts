import { db } from "@/lib/db";
import { endpoint } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { currentUser } from "@/services/auth";
import { adminStats } from "@/services/stats";
export function GET(req: Request) {
  return endpoint(req, async () =>
    json(200, "Thành công", await adminStats(db, await currentUser()), {
      "Cache-Control": "private, no-store",
    }),
  );
}

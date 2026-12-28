import { db } from "@/backend/lib/db";
import { endpoint } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { currentUser } from "@/backend/services/auth";
import { adminStats } from "@/backend/services/stats";
export function GET(req: Request) {
  return endpoint(req, async () =>
    json(200, "Thành công", await adminStats(db, await currentUser()), {
      "Cache-Control": "private, no-store",
    }),
  );
}

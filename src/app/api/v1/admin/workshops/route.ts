import { db } from "@/backend/lib/db";
import { endpoint } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { currentUser } from "@/backend/services/auth";
import { listWorkshops } from "@/backend/services/moderation";
export function GET(req: Request) {
  return endpoint(req, async () =>
    json(
      200,
      "Thành công",
      await listWorkshops(
        db,
        await currentUser(),
        Object.fromEntries(new URL(req.url).searchParams),
      ),
    ),
  );
}

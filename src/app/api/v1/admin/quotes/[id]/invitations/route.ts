import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { authorize } from "@/backend/lib/policy";
import { currentUser } from "@/backend/services/auth";
import { inviteWorkshops } from "@/backend/services/admin-orders";

export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(req, async () => {
    const admin = authorize(await currentUser(), "ADMIN");
    return json(
      201,
      "Đã mời thêm xưởng.",
      await inviteWorkshops(db, admin, (await params).id, await input(req)),
    );
  });
}

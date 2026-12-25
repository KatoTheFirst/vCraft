import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { db } from "@/lib/db";
import { authorize } from "@/lib/policy";
import { currentUser } from "@/services/auth";
import { inviteWorkshops } from "@/services/admin-orders";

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

import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { authorize } from "@/backend/lib/policy";
import { currentUser } from "@/backend/services/auth";
import { adminSettle } from "@/backend/services/escrow";

export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(req, async () => {
    const admin = authorize(await currentUser(), "ADMIN");
    return json(
      200,
      "Đã xử lý khoản tiền.",
      await adminSettle(db, admin, (await params).id, await input(req)),
    );
  });
}

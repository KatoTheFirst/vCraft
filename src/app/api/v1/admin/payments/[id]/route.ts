import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { db } from "@/lib/db";
import { authorize } from "@/lib/policy";
import { currentUser } from "@/services/auth";
import { adminSettle } from "@/services/escrow";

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

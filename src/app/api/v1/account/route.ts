import { db } from "@/backend/lib/db";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { currentUser } from "@/backend/services/auth";
import { updateAccount } from "@/backend/services/account";
export function PATCH(req: Request) {
  return endpoint(req, async () =>
    json(
      200,
      "Đã lưu thông tin tài khoản.",
      await updateAccount(db, await currentUser(), await input(req)),
    ),
  );
}

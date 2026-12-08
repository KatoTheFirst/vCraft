import { db } from "@/lib/db";
import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { currentUser } from "@/services/auth";
import { updateAccount } from "@/services/account";
export function PATCH(req: Request) {
  return endpoint(req, async () =>
    json(
      200,
      "Đã lưu thông tin tài khoản.",
      await updateAccount(db, await currentUser(), await input(req)),
    ),
  );
}

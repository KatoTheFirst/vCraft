import { db } from "@/backend/lib/db";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { currentUser, logout } from "@/backend/services/auth";
import { updatePassword } from "@/backend/services/account";
export function POST(req: Request) {
  return endpoint(req, async () => {
    await updatePassword(db, await currentUser(), await input(req));
    await logout();
    return json(200, "Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
  });
}

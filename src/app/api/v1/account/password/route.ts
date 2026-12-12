import { db } from "@/lib/db";
import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { currentUser, logout } from "@/services/auth";
import { updatePassword } from "@/services/account";
export function POST(req: Request) {
  return endpoint(req, async () => {
    await updatePassword(db, await currentUser(), await input(req));
    await logout();
    return json(200, "Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
  });
}

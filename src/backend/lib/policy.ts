import type { Approval, Role } from "@prisma/client";
import { Problem } from "./endpoint";
import { canManage, canTakeOrders } from "@/shared/lib/workshop-access";
export const destinations = {
  ADMIN: "/dashboard/admin",
  ARTISAN: "/dashboard/artisan",
  BUYER: "/dashboard/buyer",
} satisfies Record<Role, string>;
// After signing in: a customer goes on reading, or to the home page; the
// others go to their management pages.
export const afterLogin = (role: Role, next: string): string =>
  role !== "BUYER" ? destinations[role] : next === "/dashboard" ? "/" : next;
export function authorize<
  T extends { role: Role; profile: { approval: Approval } | null },
>(
  user: T | null,
  role: Role,
  // What an artisan's workshop must be able to do; `true` means take new orders.
  needs: boolean | ((approval: Approval) => boolean) = false,
): T {
  const can = typeof needs === "function" ? needs : needs && canTakeOrders;
  if (!user) throw new Problem(401, "Vui lòng đăng nhập.");
  if (
    user.role !== role ||
    (role === "ARTISAN" &&
      (!user.profile ||
        !canManage(user.profile.approval) ||
        (can && !can(user.profile.approval))))
  )
    throw new Problem(403, "Tài khoản chưa được phép thực hiện thao tác này.");
  return user;
}

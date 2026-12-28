import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { authorize } from "@/backend/lib/policy";
import { Problem } from "@/backend/lib/endpoint";
import { accountInfo, accountPassword } from "@/shared/validations/account";
import { throttle } from "./rate-limit";
import type { currentUser } from "./auth";
type User = Awaited<ReturnType<typeof currentUser>>;
type Client = Pick<PrismaClient, "user" | "authAttempt" | "$transaction">;
export function readAccount(db: Client, user: User) {
  const owner = authorize(user, "BUYER");
  return db.user.findUniqueOrThrow({
    where: { id: owner.id },
    select: { name: true, email: true, phone: true },
  });
}
export async function updateAccount(db: Client, user: User, raw: unknown) {
  const owner = authorize(user, "BUYER");
  const data = accountInfo.parse(raw);
  return db.user.update({
    where: { id: owner.id },
    data,
    select: { name: true, email: true, phone: true },
  });
}
export async function updatePassword(db: Client, user: User, raw: unknown) {
  const owner = authorize(user, "BUYER");
  await throttle(db, "change-password", owner.id, 5);
  const data = accountPassword.parse(raw);
  const account = await db.user.findUniqueOrThrow({
    where: { id: owner.id },
    select: { passwordHash: true },
  });
  if (
    !account.passwordHash ||
    bcrypt.truncates(data.currentPassword) ||
    !(await bcrypt.compare(data.currentPassword, account.passwordHash))
  )
    throw new Problem(400, "Mật khẩu hiện tại không đúng.");
  const passwordHash = await bcrypt.hash(data.newPassword, 12);
  await db.$transaction(async (tx) => {
    const result = await tx.user.updateMany({
      where: { id: owner.id, passwordHash: account.passwordHash },
      data: { passwordHash },
    });
    if (!result.count)
      throw new Problem(409, "Mật khẩu đã thay đổi. Vui lòng đăng nhập lại.");
    await tx.loginSession.deleteMany({ where: { userId: owner.id } });
  });
}

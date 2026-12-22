import { redirect } from "next/navigation";
import { currentUser } from "@/services/auth";
import { destinations } from "@/lib/policy";
import { canManage } from "@/lib/workshop-access";
import type { Approval } from "@prisma/client";
export async function requireArtisan() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "ARTISAN") redirect(destinations[user.role]);
  return user;
}
export function canManageWorkshop(profile: { approval: Approval } | null) {
  return !!profile && canManage(profile.approval);
}

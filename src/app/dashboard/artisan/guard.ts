import { redirect } from "next/navigation";
import { currentUser } from "@/services/auth";
import { destinations } from "@/lib/policy";
export async function requireArtisan() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "ARTISAN") redirect(destinations[user.role]);
  return user;
}
export function canManageWorkshop(profile: { approval: string } | null) {
  return !!profile && !["SUSPENDED", "REJECTED"].includes(profile.approval);
}

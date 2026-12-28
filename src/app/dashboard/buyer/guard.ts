import { redirect } from "next/navigation";
import { currentUser } from "@/backend/services/auth";
import { destinations } from "@/backend/lib/policy";
export async function requireBuyer() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "BUYER") redirect(destinations[user.role]);
  return user;
}

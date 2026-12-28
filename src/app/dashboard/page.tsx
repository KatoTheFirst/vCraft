import { redirect } from "next/navigation";
import { currentUser } from "@/backend/services/auth";
import { destinations } from "@/backend/lib/policy";
export default async function Dashboard() {
  const user = await currentUser();
  redirect(user ? destinations[user.role] : "/login");
}

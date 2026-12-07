import { AdminOverview } from "@/components/dashboard/overview";
import { dashboardCounts } from "@/services/dashboard";
import { requireAdmin } from "./guard";
export default async function AdminHome() {
  const user = await requireAdmin();
  const counts = await dashboardCounts(user);
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  return <AdminOverview counts={counts} today={today} />;
}

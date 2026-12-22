import { AdminOverview } from "@/components/dashboard/overview";
import { db } from "@/lib/db";
import { adminStats } from "@/services/stats";
import { requireAdmin } from "./guard";
export default async function AdminHome() {
  return <AdminOverview initial={await adminStats(db, await requireAdmin())} />;
}

import { AdminOverview } from "@/components/dashboard/overview";
import { db } from "@/lib/db";
import { afterReleases } from "@/services/escrow";
import { adminStats } from "@/services/stats";
import { requireAdmin } from "./guard";
export default async function AdminHome() {
  const admin = await requireAdmin();
  return (
    <AdminOverview
      initial={await afterReleases(db, admin, () => adminStats(db, admin))}
    />
  );
}

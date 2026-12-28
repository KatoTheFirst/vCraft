import { AdminOverview } from "@/frontend/components/dashboard/overview";
import { db } from "@/backend/lib/db";
import { afterReleases } from "@/backend/services/escrow";
import { adminStats } from "@/backend/services/stats";
import { requireAdmin } from "./guard";
export const metadata = { title: "Tổng quan quản trị" };
export default async function AdminHome() {
  const admin = await requireAdmin();
  return (
    <AdminOverview
      initial={await afterReleases(db, admin, () => adminStats(db, admin))}
    />
  );
}

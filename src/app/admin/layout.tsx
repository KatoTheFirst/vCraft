import type { ReactNode } from "react";
import { DashboardShell } from "@/frontend/components/dashboard/shell";
import { requireAdmin } from "./guard";
// Shared admin navigation. 7.2 (tin tức) and B.4 (thống kê) add their links here.
// The check here runs before loading.tsx streams, so outsiders get a real 307.
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdmin();
  return <DashboardShell role="admin">{children}</DashboardShell>;
}

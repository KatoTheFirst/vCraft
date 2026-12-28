import type { ReactNode } from "react";
import { DashboardShell } from "@/frontend/components/dashboard/shell";
import { requireBuyer } from "./guard";
export default async function BuyerLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireBuyer();
  return <DashboardShell role="buyer">{children}</DashboardShell>;
}

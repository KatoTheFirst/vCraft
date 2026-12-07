import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireArtisan } from "./guard";
export default async function ArtisanLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireArtisan();
  return <DashboardShell role="artisan">{children}</DashboardShell>;
}

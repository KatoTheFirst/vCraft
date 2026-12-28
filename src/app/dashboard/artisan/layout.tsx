import type { ReactNode } from "react";
import { DashboardShell } from "@/frontend/components/dashboard/shell";
import { requireArtisan } from "./guard";
import { ModerationNotice } from "./moderation-notice";
export default async function ArtisanLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireArtisan();
  return (
    <DashboardShell role="artisan">
      {user.profile && <ModerationNotice id={user.profile.id} />}
      {children}
    </DashboardShell>
  );
}

import "server-only";
import { db } from "@/backend/lib/db";
import { authorize } from "@/backend/lib/policy";
import type { currentUser } from "./auth";
type Viewer = Awaited<ReturnType<typeof currentUser>>;
export async function dashboardCounts(user: Viewer) {
  authorize(user, "ADMIN");
  const pending = await db.artisanProfile.count({
    where: { approval: "PENDING", user: { role: "ARTISAN" } },
  });
  return { pending };
}

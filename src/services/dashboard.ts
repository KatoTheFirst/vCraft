import "server-only";
import { db } from "@/lib/db";
import { authorize } from "@/lib/policy";
import type { currentUser } from "./auth";
type Viewer = Awaited<ReturnType<typeof currentUser>>;
export async function dashboardCounts(user: Viewer) {
  authorize(user, "ADMIN");
  const [artisans, buyers, pending] = await Promise.all([
    db.user.count({ where: { role: "ARTISAN" } }),
    db.user.count({ where: { role: "BUYER" } }),
    db.artisanProfile.count({
      where: { approval: "PENDING", user: { role: "ARTISAN" } },
    }),
  ]);
  return { artisans, buyers, pending };
}

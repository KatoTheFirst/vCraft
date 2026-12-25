import "server-only";
import { db } from "@/lib/db";
import { publicCache } from "@/lib/public-cache";
import { visible } from "./visibility";
import { canTakeOrders } from "@/lib/workshop-access";
import type { MapArtisan } from "@/components/maps/types";
export const publicMapArtisans = publicCache("map", async () => {
  const result: MapArtisan[] = [];
  let cursor: string | undefined;
  for (;;) {
    const batch = await db.artisanProfile.findMany({
      where: visible,
      select: {
        id: true,
        slug: true,
        name: true,
        latitude: true,
        longitude: true,
        village: { select: { name: true } },
        isOpen: true,
        approval: true,
        products: {
          where: { published: true },
          select: { category: true, extraCategories: true },
        },
      },
      orderBy: { id: "asc" },
      take: 200,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    result.push(
      ...batch.map(({ products, approval, ...a }) => ({
        ...a,
        acceptingOrders: canTakeOrders(approval),
        categories: [
          ...new Set(
            products.flatMap((p) => [p.category, ...p.extraCategories]),
          ),
        ],
      })),
    );
    if (batch.length < 200) break;
    cursor = batch[batch.length - 1].id;
  }
  return result;
});

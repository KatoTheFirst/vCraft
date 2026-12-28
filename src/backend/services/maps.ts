import "server-only";
import { db } from "@/backend/lib/db";
import { publicCache } from "@/backend/lib/public-cache";
import { visible } from "./visibility";
import { canTakeOrders } from "@/shared/lib/workshop-access";
import type { MapArtisan } from "@/shared/lib/map-types";
// Up to three names when several are equally common.
function mostFrequent(names: string[]) {
  const count = (name: string) => names.filter((n) => n === name).length;
  const most = Math.max(...names.map(count));
  const top = [...new Set(names)].filter((n) => count(n) === most);
  return top.slice(0, 3).join(", ") || undefined;
}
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
        images: true,
        products: {
          where: { published: true },
          select: { category: true, extraCategories: true, images: true },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        },
      },
      orderBy: { id: "asc" },
      take: 200,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    result.push(
      ...batch.map(({ products, approval, images, ...a }) => ({
        ...a,
        acceptingOrders: canTakeOrders(approval),
        image: images[0] ?? products.find((p) => p.images.length)?.images[0],
        mainCategory: mostFrequent(products.map((p) => p.category)),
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

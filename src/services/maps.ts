import "server-only";
import { db } from "@/lib/db";
import { visible } from "./visibility";
import type { MapArtisan } from "@/components/maps/types";
export async function publicMapArtisans(slug?: string): Promise<MapArtisan[]> {
  const result: MapArtisan[] = [];
  let cursor: string | undefined;
  for (;;) {
    const batch: MapArtisan[] = await db.artisanProfile.findMany({
      where: { ...visible, ...(slug ? { slug } : {}) },
      select: {
        id: true,
        slug: true,
        name: true,
        latitude: true,
        longitude: true,
        village: { select: { name: true } },
      },
      orderBy: { id: "asc" },
      take: 200,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    result.push(...batch);
    if (batch.length < 200) break;
    cursor = batch[batch.length - 1].id;
  }
  return result;
}

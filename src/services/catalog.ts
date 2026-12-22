import { db } from "@/lib/db";
import { VillageRepository } from "@/repositories/villages";
import { publicProductWhere, traceBatch, visible } from "./visibility";
import {
  searchProducts,
  relatedProducts,
  artisanProducts,
} from "@/repositories/products";
import type { CatalogQuery } from "@/validations/catalog";

export const publicProducts = (query: CatalogQuery) =>
  searchProducts(db, query);

// Type-ahead for the search boxes: products, and workshops by their own name or
// their craft village. Same visibility rule as the pages they link to.
export async function suggest(q: string) {
  const contains = q.replace(/[\\%_]/g, (c) => "\\" + c);
  const match = { contains, mode: "insensitive" as const };
  const [products, workshops] = await Promise.all([
    db.product.findMany({
      where: { ...publicProductWhere, name: match },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 5,
      select: { id: true, name: true },
    }),
    db.artisanProfile.findMany({
      where: {
        ...visible,
        OR: [{ name: match }, { village: { name: match } }],
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 5,
      select: { slug: true, name: true, village: { select: { name: true } } },
    }),
  ]);
  return [
    ...products.map((p) => ({ href: "/products/" + p.id, label: p.name })),
    ...workshops.map((w) => ({
      href: "/artisan/" + w.slug,
      label: `${w.name} · ${w.village.name}`,
    })),
  ];
}

export const publicArtisanProducts = (
  slug: string,
  category: string,
  page: number,
) => artisanProducts(db, slug, category, page);

export const publicRelatedProducts = (
  id: string,
  artisanSlug: string,
  category: string,
) => relatedProducts(db, id, artisanSlug, category);

export const villages = new VillageRepository(db);
export function publicArtisan(slug: string) {
  return db.artisanProfile.findFirst({
    where: { slug, ...visible },
    select: {
      slug: true,
      name: true,
      story: true,
      familyHistory: true,
      latitude: true,
      longitude: true,
      images: true,
      certificates: true,
      isOpen: true,
      village: { select: { name: true } },
    },
  });
}
export const publicBatch = (code: string) => traceBatch(db, code);

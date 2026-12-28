import { db } from "@/backend/lib/db";
import { matches } from "@/shared/lib/plain";
import { VillageRepository } from "@/backend/repositories/villages";
import {
  publicProductWhere,
  traceBatch,
  visible,
  publicWorkshop,
} from "./visibility";
import {
  searchProducts,
  workshopsWithProducts,
  relatedProducts,
  artisanProducts,
} from "@/backend/repositories/products";
import type { CatalogQuery } from "@/shared/validations/catalog";
import { takingApprovals } from "@/shared/lib/workshop-access";

export const publicProducts = (query: CatalogQuery) =>
  searchProducts(db, query);
export const publicWorkshops = (query: CatalogQuery) =>
  workshopsWithProducts(db, query);
// The name behind the ?workshop= filter; null when there is no such workshop.
export const workshopName = (slug: string) =>
  db.artisanProfile.findFirst({
    where: { slug, ...visible },
    select: { name: true },
  });

// Type-ahead for the search boxes: products, and workshops by their own name or
// their craft village. Same visibility rule as the pages they link to.
export async function suggest(q: string) {
  const match = matches(q);
  const [products, workshops] = await Promise.all([
    db.product.findMany({
      where: { ...publicProductWhere, ...match },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 5,
      select: { id: true, name: true },
    }),
    db.artisanProfile.findMany({
      where: {
        ...visible,
        OR: [match, { village: match }],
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

// Not a slug: not found, and PostgreSQL never sees a NUL character.
const artisanSlug = /^[A-Za-z0-9-]{1,100}$/;
export const publicArtisanProducts = (
  slug: string,
  category: string,
  page: number,
) => artisanProducts(db, artisanSlug.test(slug) ? slug : "", category, page);

export const publicRelatedProducts = (
  id: string,
  artisanSlug: string,
  category: string,
) => relatedProducts(db, id, artisanSlug, category);

export const villages = new VillageRepository(db);
export async function publicArtisan(slug: string) {
  if (!artisanSlug.test(slug)) return null;
  const found = await db.artisanProfile.findFirst({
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
      approval: true,
      village: { select: { name: true } },
    },
  });
  return found && publicWorkshop(found);
}
// Same product line from workshops that do take orders.
export function alternativeProducts(category: string, artisanSlug: string) {
  return db.product.findMany({
    where: {
      published: true,
      category,
      artisan: {
        ...visible,
        approval: { in: takingApprovals },
        slug: { not: artisanSlug },
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 4,
    select: { id: true, name: true, artisan: { select: { name: true } } },
  });
}
export const publicBatch = (code: string) => traceBatch(db, code);

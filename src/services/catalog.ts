import { db } from "@/lib/db";
import { VillageRepository } from "@/repositories/villages";
import { traceBatch, visible } from "./visibility";
import {
  searchProducts,
  relatedProducts,
  artisanProducts,
} from "@/repositories/products";
import type { CatalogQuery } from "@/validations/catalog";

export const publicProducts = (query: CatalogQuery) =>
  searchProducts(db, query);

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

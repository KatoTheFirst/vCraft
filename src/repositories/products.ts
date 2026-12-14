import type { Prisma, PrismaClient } from "@prisma/client";
import { publicProductWhere } from "@/services/visibility";
import { PAGE_SIZE, type CatalogQuery } from "@/validations/catalog";

const cardFields = {
  id: true,
  name: true,
  price: true,
  images: true,
} satisfies Prisma.ProductSelect;
// A product belongs to its primary category and to each extra one (Đạt's
// multi-category products), so every category filter must match both.
export const inCategory = (category: string): Prisma.ProductWhereInput => ({
  OR: [{ category }, { extraCategories: { has: category } }],
});
export function catalogWhere(query: CatalogQuery): Prisma.ProductWhereInput {
  const literal = query.q.replace(/[\\%_]/g, (character) => "\\" + character);
  return {
    ...publicProductWhere,
    ...(query.category && { AND: [inCategory(query.category)] }),
    price: { gte: query.min, lte: query.max },
    ...(query.q && {
      OR: [
        { name: { contains: literal, mode: "insensitive" } },
        { artisan: { name: { contains: literal, mode: "insensitive" } } },
      ],
    }),
  };
}
const sorting: Record<
  CatalogQuery["sort"],
  Prisma.ProductOrderByWithRelationInput
> = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  "name-asc": { name: "asc" },
  "name-desc": { name: "desc" },
  "price-asc": { price: "asc" },
  "price-desc": { price: "desc" },
};
export async function searchProducts(
  db: Pick<PrismaClient, "$transaction">,
  query: CatalogQuery,
) {
  const where = catalogWhere(query);
  return db.$transaction(
    async (tx) => {
      const total = await tx.product.count({ where });
      const page = Math.min(
        query.page,
        Math.max(1, Math.ceil(total / PAGE_SIZE)),
      );
      const items = await tx.product.findMany({
        where,
        select: cardFields,
        orderBy: [sorting[query.sort], { id: "asc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      });
      return {
        total,
        page,
        items: items.map((p) => ({ ...p, price: p.price.toString() })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
export async function relatedProducts(
  db: Pick<PrismaClient, "product">,
  id: string,
  artisanSlug: string,
  category: string,
) {
  const query = (filter: Prisma.ProductWhereInput) =>
    db.product
      .findMany({
        where: { ...publicProductWhere, id: { not: id }, AND: [filter] },
        select: cardFields,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: 10,
      })
      .then((items) => items.map((p) => ({ ...p, price: p.price.toString() })));
  const [manufacturer, similar] = await Promise.all([
    query({ artisan: { slug: artisanSlug } }),
    query(inCategory(category)),
  ]);
  return { manufacturer, similar };
}

// Bounded public storefront reads; keep workshop ownership and visibility together.
export async function artisanProducts(
  db: Pick<PrismaClient, "$transaction">,
  slug: string,
  category: string,
  requestedPage: number,
) {
  return db.$transaction(
    async (tx) => {
      const base = { ...publicProductWhere, AND: [{ artisan: { slug } }] };
      const where = category
        ? { ...base, AND: [...base.AND, inCategory(category)] }
        : base;
      const total = await tx.product.count({ where });
      const page = Math.min(
        requestedPage,
        Math.max(1, Math.ceil(total / PAGE_SIZE)),
      );
      const select = { ...cardFields, story: true };
      const orderBy = [{ createdAt: "desc" as const }, { id: "asc" as const }];
      const latest = await tx.product.findMany({
        where: base,
        select,
        orderBy,
        take: 10,
      });
      const items = await tx.product.findMany({
        where,
        select,
        orderBy,
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      });
      return {
        total,
        page,
        latest: latest.map((p) => ({ ...p, price: p.price.toString() })),
        items: items.map((p) => ({ ...p, price: p.price.toString() })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

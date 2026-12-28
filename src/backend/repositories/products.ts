import type { Prisma, PrismaClient } from "@prisma/client";
import { matches } from "@/shared/lib/plain";
import { publicProductWhere } from "@/backend/services/visibility";
import { PAGE_SIZE, type CatalogQuery } from "@/shared/validations/catalog";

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
  return {
    ...publicProductWhere,
    ...(query.category && { AND: [inCategory(query.category)] }),
    price: { gte: query.min, lte: query.max },
    ...(query.workshop && {
      artisan: { ...publicProductWhere.artisan, slug: query.workshop },
    }),
    ...(query.q && {
      OR: [matches(query.q), { artisan: matches(query.q) }],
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
type ReadProducts = Pick<PrismaClient, "product">;
const textPrice = <T extends { price: { toString(): string } }>(p: T) => ({
  ...p,
  price: p.price.toString(),
});
// Count and page are read side by side; only a page number past the end costs a
// second read. Two statements may see different moments, which a list tolerates.
async function pageOf<T>(
  requested: number,
  count: Promise<number>,
  read: (page: number) => Promise<T[]>,
) {
  const [total, rows] = await Promise.all([count, read(requested)]);
  const page = Math.min(requested, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  return { total, page, rows: page === requested ? rows : await read(page) };
}
export async function searchProducts(db: ReadProducts, query: CatalogQuery) {
  const where = catalogWhere(query);
  const { total, page, rows } = await pageOf(
    query.page,
    db.product.count({ where }),
    (page) =>
      db.product.findMany({
        where,
        select: cardFields,
        orderBy: [sorting[query.sort], { id: "asc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
  );
  return { total, page, items: rows.map(textPrice) };
}
// A27: the workshops behind a search, with how many of their products match it.
// shortcut: all of them on one page; a village has dozens, not thousands.
export async function workshopsWithProducts(
  db: Pick<PrismaClient, "product" | "artisanProfile">,
  query: CatalogQuery,
) {
  const where = catalogWhere(query);
  const counts = await db.product.groupBy({
    by: ["artisanId"],
    where,
    _count: { _all: true },
  });
  const workshops = await db.artisanProfile.findMany({
    where: { id: { in: counts.map((c) => c.artisanId) } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      images: true,
      // Stands in for a workshop that has no photo of its own.
      products: {
        where: { ...where, images: { isEmpty: false } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: 1,
        select: { images: true },
      },
    },
  });
  return workshops.map(({ id, images, products, ...w }) => ({
    ...w,
    image: images[0] ?? products[0]?.images[0],
    products: counts.find((c) => c.artisanId === id)!._count._all,
  }));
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
      .then((items) => items.map(textPrice));
  const [manufacturer, similar] = await Promise.all([
    query({ artisan: { slug: artisanSlug } }),
    query(inCategory(category)),
  ]);
  return { manufacturer, similar };
}

// Bounded public storefront reads; keep workshop ownership and visibility together.
export async function artisanProducts(
  db: ReadProducts,
  slug: string,
  category: string,
  requestedPage: number,
) {
  const base = { ...publicProductWhere, AND: [{ artisan: { slug } }] };
  const where = category
    ? { ...base, AND: [...base.AND, inCategory(category)] }
    : base;
  const select = { ...cardFields, story: true };
  const orderBy = [{ createdAt: "desc" as const }, { id: "asc" as const }];
  // The unfiltered first page already starts with the ten newest.
  const firstPage = !category && requestedPage === 1;
  const [latest, { total, page, rows }] = await Promise.all([
    firstPage
      ? null
      : db.product.findMany({ where: base, select, orderBy, take: 10 }),
    pageOf(requestedPage, db.product.count({ where }), (page) =>
      db.product.findMany({
        where,
        select,
        orderBy,
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
    ),
  ]);
  return {
    total,
    page,
    latest: (latest ?? rows.slice(0, 10)).map(textPrice),
    items: rows.map(textPrice),
  };
}

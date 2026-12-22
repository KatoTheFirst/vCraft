import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import {
  catalogQuery,
  catalogUrl,
  PAGE_SIZE,
} from "../src/validations/catalog";
import {
  catalogWhere,
  inCategory,
  searchProducts,
  relatedProducts,
} from "../src/repositories/products";

test("catalog accepts optional bounds and rejects invalid filters", () => {
  assert.equal(PAGE_SIZE, 40);
  assert.equal(catalogQuery.parse({ min: "", max: "" }).min, undefined);
  assert.equal(catalogQuery.parse({ min: "0", max: "0" }).max, 0);
  for (const invalid of [
    { min: "200", max: "100" },
    { min: "-1" },
    { max: "NaN" },
    { page: "0" },
    { page: "1.5" },
    { category: "unknown" },
    { sort: "unsafe" },
    { q: ["a", "b"] },
  ]) {
    assert.equal(catalogQuery.safeParse(invalid).success, false);
  }
});
test("catalog links preserve filters and Vietnamese search terms", () => {
  const query = catalogQuery.parse({
    q: "  Hoa Sen  ",
    category: "Bình hoa",
    min: "0",
    max: "200000",
    sort: "price-asc",
  });
  const url = new URL(catalogUrl(query, 3), "https://example.test");
  assert.deepEqual(catalogQuery.parse(Object.fromEntries(url.searchParams)), {
    ...query,
    page: 3,
  });
});
test("search constraints never bypass published and approved visibility", () => {
  const where = catalogWhere(
    catalogQuery.parse({
      q: "Sen",
      category: "Bình hoa",
      min: "10",
      max: "100",
    }),
  );
  assert.equal(where.published, true);
  assert.deepEqual(where.artisan, {
    approval: { in: ["APPROVED", "RESTRICTED"] },
    user: { role: "ARTISAN" },
  });
  assert.deepEqual(where.price, { gte: 10, lte: 100 });
  // Category matches the primary or an extra category; q keeps its own OR.
  assert.deepEqual(where.AND, [inCategory("Bình hoa")]);
  assert.equal(where.OR?.length, 2);
});
test("search clamps pages, uses stable sorting and returns exact prices", async () => {
  const calls: Prisma.ProductFindManyArgs[] = [];
  let total = 81;
  const tx = {
    product: {
      count: async () => total,
      findMany: async (args: Prisma.ProductFindManyArgs) => {
        calls.push(args);
        return [
          {
            id: "p",
            name: "Bình",
            images: [],
            price: new Prisma.Decimal("100000"),
          },
        ];
      },
    },
  };
  const client = {
    $transaction: async (run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
  } as unknown as Parameters<typeof searchProducts>[0];
  for (const [sort, field, direction] of [
    ["newest", "createdAt", "desc"],
    ["oldest", "createdAt", "asc"],
    ["name-asc", "name", "asc"],
    ["name-desc", "name", "desc"],
    ["price-asc", "price", "asc"],
    ["price-desc", "price", "desc"],
  ]) {
    const result = await searchProducts(
      client,
      catalogQuery.parse({ page: "999", sort }),
    );
    assert.equal(result.page, 3);
    assert.equal(result.items[0].price, "100000");
    assert.equal(calls.at(-1)?.skip, 80);
    assert.equal(calls.at(-1)?.take, 40);
    assert.deepEqual(calls.at(-1)?.orderBy, [
      { [field]: direction },
      { id: "asc" },
    ]);
  }
  total = 0;
  assert.equal(
    (await searchProducts(client, catalogQuery.parse({ page: "999" }))).page,
    1,
  );
  assert.equal(calls.at(-1)?.skip, 0);
});
test("related sections exclude current product and enforce visibility and limits", async () => {
  const calls: Prisma.ProductFindManyArgs[] = [];
  const client = {
    product: {
      findMany: async (args: Prisma.ProductFindManyArgs) => {
        calls.push(args);
        return [];
      },
    },
  } as unknown as Parameters<typeof relatedProducts>[0];
  await relatedProducts(client, "current", "workshop", "Bình hoa");
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.take, 10);
    assert.deepEqual(call.where?.id, { not: "current" });
    assert.equal(call.where?.published, true);
    assert.deepEqual(call.where?.artisan, {
      approval: { in: ["APPROVED", "RESTRICTED"] },
      user: { role: "ARTISAN" },
    });
  }
  assert.deepEqual(calls[0].where?.AND, [{ artisan: { slug: "workshop" } }]);
  assert.deepEqual(calls[1].where?.AND, [inCategory("Bình hoa")]);
});

test("artisan storefront scopes both lists and paginates only the filtered catalog", async () => {
  const { artisanProducts } = await import("../src/repositories/products");
  const calls: Prisma.ProductFindManyArgs[] = [];
  const tx = {
    product: {
      count: async () => 41,
      findMany: async (args: Prisma.ProductFindManyArgs) => {
        calls.push(args);
        return [];
      },
    },
  };
  const client = {
    $transaction: async (run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
  } as unknown as Parameters<typeof artisanProducts>[0];
  const result = await artisanProducts(client, "hoa-sen", "Bình hoa", 99);
  assert.equal(result.page, 2);
  for (const call of calls) {
    assert.equal(call.where?.published, true);
    assert.deepEqual(call.where?.artisan, {
      approval: { in: ["APPROVED", "RESTRICTED"] },
      user: { role: "ARTISAN" },
    });
    assert.deepEqual((call.where?.AND as Prisma.ProductWhereInput[])[0], {
      artisan: { slug: "hoa-sen" },
    });
    assert.deepEqual(call.orderBy, [{ createdAt: "desc" }, { id: "asc" }]);
  }
  assert.equal(calls[0].take, 10);
  assert.equal(
    (calls[0].where?.AND as Prisma.ProductWhereInput[]).length,
    1,
    "the latest list is not filtered",
  );
  assert.equal(calls[1].take, 40);
  assert.equal(calls[1].skip, 40);
  assert.deepEqual(
    (calls[1].where?.AND as Prisma.ProductWhereInput[])[1],
    inCategory("Bình hoa"),
  );
});

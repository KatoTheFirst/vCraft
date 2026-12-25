// Each SQL statement costs a network round trip on a hosted database, so the
// number of statements behind the busiest pages is part of the contract.
import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  artisanProducts,
  searchProducts,
} from "../../src/repositories/products";
import { publicProduct } from "../../src/services/visibility";
import { listQuotes } from "../../src/services/quotations";
import { catalogQuery } from "../../src/validations/catalog";
import { product, quoteWorld, skip } from "./helpers";
test("busy pages need few SQL statements", { skip }, async (t) => {
  const db = new PrismaClient({
    datasourceUrl: process.env.TEST_DATABASE_URL,
    log: [{ emit: "event", level: "query" }],
  });
  t.after(() => db.$disconnect());
  let count = 0;
  db.$on("query", () => count++);
  const statements = async (run: () => Promise<unknown>) => {
    count = 0;
    await run();
    await new Promise((r) => setTimeout(r, 50));
    return count;
  };
  const w = await quoteWorld("Trà cụ");
  const { id } = (
    await w.artisan.call("/api/v1/products", {
      method: "POST",
      json: product({ category: "Trà cụ" }),
    })
  ).json.data;
  const buyer = await db.user.findUniqueOrThrow({
    where: { email: w.buyer.email },
    include: { profile: true },
  });
  await db.$queryRaw`SELECT 1`;
  const query = catalogQuery.parse({});
  assert.equal(await statements(() => searchProducts(db, query)), 2);
  assert.equal(
    await statements(() => artisanProducts(db, w.artisan.profile!.slug, "", 1)),
    2,
  );
  assert.equal(await statements(() => publicProduct(db, id)), 1);
  // The orders, then the shares nobody has paid for yet.
  assert.equal(await statements(() => listQuotes(db, buyer, 1)), 2);
});

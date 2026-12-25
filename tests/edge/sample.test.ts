// deploy:sample: old sample rows get the new content, edited rows do not.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { glazes, productTypes, stepImages } from "../../prisma/sample-images";
import { updateSample } from "../../prisma/sample-update";
import { prisma } from "./helpers";

const skip = !process.env.TEST_DATABASE_URL;
const ids = ["bt-product-1-1-0", "bt-product-1-1-1"];
const clean = async () => {
  const db = prisma();
  await db.product.deleteMany({ where: { id: { in: ids } } });
  await db.artisanProfile.deleteMany({ where: { id: "bt-shop-1" } });
  await db.user.deleteMany({ where: { id: "bt-artisan-1" } });
};
after(async () => {
  if (skip) return;
  await clean();
  await prisma().$disconnect();
});

test("the SQL sample file uses the same pictures as deploy:sample", () => {
  const sql = readFileSync("supabase/02-bat-trang-data.sql", "utf8");
  for (const [name, file] of Object.entries(productTypes))
    assert.match(sql, new RegExp(`'${name}','[^']*',\\d+,'${file}'`), name);
  const order = /ARRAY\['men lam'.*?\]/.exec(sql)![0].match(/men [^']+/g)!;
  const tones = order.map((g) => `'${glazes[g]}'`).join(",");
  assert.ok(sql.includes(`ARRAY[${tones}]`));
  for (const [title, image] of Object.entries(stepImages))
    assert.ok(
      sql.includes(`'${title}','${image.replace(/^.*\/|\.jpg$/g, "")}'`),
      title,
    );
});

test(
  "sample rows are updated once and edited rows are kept",
  { skip },
  async () => {
    // Arrange: one row as the old sample wrote it, one with an owner's photo.
    const db = prisma();
    await clean();
    const village = await db.craftVillage.upsert({
      where: { slug: "bat-trang" },
      update: {},
      create: { slug: "bat-trang", name: "Làng gốm Bát Tràng" },
    });
    await db.user.create({
      data: {
        id: "bt-artisan-1",
        email: "xuong.1@bat-trang.example.test",
        name: "Nguyễn Văn An",
        role: "ARTISAN",
      },
    });
    await db.artisanProfile.create({
      data: {
        id: "bt-shop-1",
        slug: "sample-test-bat-trang-01",
        name: "Xưởng Lam Giang",
        userId: "bt-artisan-1",
        villageId: village.id,
        approval: "APPROVED",
        version: 1, // edited by its owner: no certificate is added
      },
    });
    const row = (id: string, images: string[]) => ({
      id,
      images,
      artisanId: "bt-shop-1",
      name: "Ấm trà quai mây · men tro",
      category: "Trà cụ",
      price: 1000,
      story: "450 ml. Hoàn thiện theo từng mẻ nhỏ tại Lam Giang.",
      published: false,
      updatedAt: new Date("2025-01-02"),
    });
    await db.product.createMany({
      data: [row(ids[0], []), row(ids[1], ["/images/cua-xuong.jpg"])],
    });
    const products = () =>
      db.product.findMany({
        where: { id: { in: ids } },
        orderBy: { id: "asc" },
      });

    // A dry run counts and keeps nothing.
    const planned = await updateSample(db);
    assert.equal(planned[0].rows, 1);
    assert.deepEqual((await products())[0].images, []);
    // Another count than the confirmed one keeps nothing either.
    await assert.rejects(
      updateSample(
        db,
        planned.map((p, i) => (i ? p : { ...p, rows: 2 })),
      ),
    );
    assert.deepEqual((await products())[0].images, []);

    await updateSample(db, planned);

    const [old, edited] = await products();
    assert.deepEqual(old.images, ["/images/san-pham/am-tra-quai-may-nau.jpg"]);
    assert.ok(old.story?.endsWith("tại Lam Khê."));
    assert.deepEqual(old.updatedAt, new Date("2025-01-02"));
    assert.deepEqual(edited.images, ["/images/cua-xuong.jpg"]);
    const shop = await db.artisanProfile.findUniqueOrThrow({
      where: { id: "bt-shop-1" },
    });
    assert.equal(shop.name, "Xưởng Lam Khê");
    assert.deepEqual(shop.certificates, []);
    assert.ok((await updateSample(db)).every((r) => r.rows === 0));
  },
);

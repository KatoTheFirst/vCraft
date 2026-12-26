// deploy:sample: old sample rows get the new content, edited rows do not.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { productImage, stepImages } from "../../prisma/sample-images";
import { updateSample } from "../../prisma/sample-update";
import { newUser, prisma } from "./helpers";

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

// The two installs from supabase/ share ids but not glazes, so a picture is
// right only when it matches the name that is stored.
const sets = [
  { key: "full", files: ["vcraft-full.sql"], products: 792, published: 632 },
  {
    key: "two_files",
    files: ["01-schema.sql", "02-bat-trang-data.sql"],
    products: 576,
    published: 456,
  },
];
// Content hash and row count of every table.
async function tables(db: PrismaClient) {
  const names = await db.$queryRaw<{ name: string }[]>`
    SELECT table_name AS name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`;
  const found: Record<string, { rows: number; hash: string }> = {};
  for (const { name } of names)
    [found[name]] = await db.$queryRawUnsafe<{ rows: number; hash: string }[]>(
      `SELECT count(*)::int AS rows,
        coalesce(md5(string_agg(t::text, '|' ORDER BY t::text)), '') AS hash
        FROM "${name}" t`,
    );
  return found;
}
async function assertPictures(db: PrismaClient, set: (typeof sets)[number]) {
  const rows = await db.product.findMany({
    where: { id: { startsWith: "bt-product-" } },
    select: { name: true, images: true, published: true },
  });
  assert.equal(rows.length, set.products);
  assert.equal(rows.filter((p) => p.published).length, set.published);
  assert.deepEqual(
    rows.filter((p) => {
      const [type, glaze] = p.name.split(" · ");
      return p.images.join() !== productImage(type, glaze);
    }),
    [],
    "pictures of another type or glaze",
  );
  const logs = await db.productionLog.findMany({
    where: { id: { startsWith: "bt-batch-" } },
    select: { title: true, images: true },
  });
  assert.ok(logs.length > 0);
  assert.ok(logs.every((l) => l.images.join() === stepImages[l.title]));
}
for (const set of sets)
  test(
    `the sample set ${set.files.join(" + ")} has the right pictures, new or updated`,
    { skip },
    async () => {
      // Arrange: a database of its own, installed from the SQL files.
      const url = new URL(process.env.TEST_DATABASE_URL!);
      const name = `${url.pathname.slice(1)}_${set.key}`;
      url.pathname = "/" + name;
      url.searchParams.set("connection_limit", "2");
      const drop = `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`;
      await prisma().$executeRawUnsafe(drop);
      await prisma().$executeRawUnsafe(`CREATE DATABASE "${name}"`);
      const db = new PrismaClient({ datasourceUrl: url.href });
      try {
        for (const file of set.files)
          await promisify(execFile)(process.execPath, [
            "node_modules/prisma/build/index.js",
            "db",
            "execute",
            "--file",
            "supabase/" + file,
            "--url",
            url.href,
          ]);

        // A new install needs no update.
        await assertPictures(db, set);
        assert.ok((await updateSample(db)).every((r) => r.rows === 0));
        // Auto-release only acts on held money, and sample orders hold none.
        assert.equal(await db.paymentHold.count(), 0);
        assert.equal(
          await db.quoteRequest.count({ where: { mockPaidAt: { not: null } } }),
          0,
        );

        // The rows as the older versions of these files wrote them.
        await db.$transaction([
          db.$executeRaw`UPDATE "Product" SET images = '{}',
            story = replace(story, 'tại Lam Khê.', 'tại Lam Giang.')`,
          db.$executeRaw`UPDATE "ProductionLog" SET images = '{}'`,
          db.$executeRaw`UPDATE "ArtisanProfile" SET certificates = '{}',
            name = replace(name, 'Lam Khê', 'Lam Giang')`,
          db.$executeRaw`UPDATE "CommunityNews" SET pinned = true WHERE id = 'bt-news-48'`,
        ]);
        const before = await tables(db);

        await updateSample(db, await updateSample(db));

        await assertPictures(db, set);
        const updated = await tables(db);
        const changed = Object.keys(before).filter(
          (t) => before[t].hash !== updated[t].hash,
        );
        assert.deepEqual(changed, [
          "ArtisanProfile",
          "CommunityNews",
          "Product",
          "ProductionLog",
        ]);
        for (const t of changed)
          assert.equal(updated[t].rows, before[t].rows, t);

        const again = await updateSample(db);
        assert.ok(again.every((r) => r.rows === 0));
        await updateSample(db, again);
        assert.deepEqual(await tables(db), updated);
      } finally {
        await db.$disconnect();
        await prisma().$executeRawUnsafe(drop);
      }
    },
  );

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

test(
  "demo products get the right photo; a product with the owner's photos is kept",
  { skip },
  async () => {
    // Arrange: two demo products as the old seed left them, one of them with a
    // photo its owner added.
    const db = prisma();
    const owner = await newUser("ARTISAN", "APPROVED");
    const artisanId = owner.profile!.id;
    const shop = { artisanId, category: "Trà cụ", price: 1000 };
    const media = async (width: number, height: number, bytes: number) => {
      const id = randomUUID();
      await db.mediaAsset.create({
        data: { id, artisanId, purpose: "product", width, height, bytes },
      });
      return `/media/${id}/web`;
    };
    const seeded = [
      await media(1200, 900, 72878),
      await media(1200, 900, 69020),
    ];
    const edited = [await media(1200, 900, 174564), await media(800, 600, 5)];
    const ids = ["demo-sp-am-men-lam", "demo-sp-dia-ran"];
    const photos = async () =>
      (
        await db.product.findMany({
          where: { id: { in: ids } },
          orderBy: { id: "asc" },
        })
      ).map((p) => p.images);
    const log = "demo-log-am-men-lam-5";
    try {
      await db.product.create({
        data: { ...shop, id: ids[0], name: "Ấm", images: seeded },
      });
      await db.product.create({
        data: { ...shop, id: ids[1], name: "Đĩa", images: edited },
      });
      await db.productionBatch.create({
        data: {
          code: "BT-" + randomUUID().slice(0, 10).toUpperCase(),
          productId: ids[0],
          quantity: 1,
          logs: {
            create: {
              id: log,
              title: "Thành phẩm sau nung",
              occurredAt: new Date(),
              images: [seeded[0]],
            },
          },
        },
      });

      await updateSample(db, await updateSample(db));

      const right = ["/images/san-pham/demo-am-men-lam.jpg"];
      assert.deepEqual(await photos(), [right, edited]);
      const { images } = await db.productionLog.findUniqueOrThrow({
        where: { id: log },
      });
      assert.deepEqual(images, right);
      assert.ok((await updateSample(db)).every((r) => r.rows === 0));
    } finally {
      await db.productionLog.deleteMany({ where: { id: log } });
      await db.productionBatch.deleteMany({
        where: { productId: { in: ids } },
      });
      await db.product.deleteMany({ where: { id: { in: ids } } });
    }
  },
);

test(
  "a demo offer never ends after the order's deadline, unless its workshop chose so",
  { skip },
  async () => {
    // Arrange: one order, four offers; the last one is of an ordinary order.
    const db = prisma();
    const { email } = await newUser("BUYER");
    const buyer = await db.user.findUniqueOrThrow({ where: { email } });
    const deadline = new Date("2027-01-04T17:00:00Z");
    const late = new Date("2027-01-24T17:00:00Z");
    const early = new Date("2026-12-30T17:00:00Z");
    const seeded = new Date("2026-12-22T05:49:10.566Z");
    const demo = "demo-bg-" + randomUUID();
    const plain = randomUUID();
    const bids: string[] = [];
    const add = async (
      requestId: string,
      completionDate: Date,
      updatedAt = seeded,
    ) => {
      const artisanId = (await newUser("ARTISAN", "APPROVED")).profile!.id;
      await db.quoteRecipient.create({ data: { requestId, artisanId } });
      const { id } = await db.quoteBid.create({
        data: {
          requestId,
          artisanId,
          unitPrice: 1000,
          quantity: 5,
          completionDate,
          createdAt: seeded,
          updatedAt,
        },
      });
      bids.push(id);
    };
    try {
      for (const id of [demo, plain])
        await db.quoteRequest.create({
          data: {
            id,
            buyerId: buyer.id,
            description: "Đơn mẫu",
            quantity: 5,
            deadline,
            state: "ARTISANS_BIDDING",
          },
        });
      await add(demo, late);
      await add(demo, late, new Date("2026-12-23T00:00:00Z")); // changed
      await add(demo, early);
      await add(plain, late);

      const planned = await updateSample(db);
      assert.equal(planned.at(-1)!.rows, 1);
      await updateSample(db, planned);

      const dates = async () =>
        Promise.all(
          bids.map(async (id) => {
            const b = await db.quoteBid.findUniqueOrThrow({ where: { id } });
            return [b.completionDate, b.updatedAt];
          }),
        );
      const after = await dates();
      assert.deepEqual(after, [
        [deadline, seeded],
        [late, new Date("2026-12-23T00:00:00Z")],
        [early, seeded],
        [late, seeded],
      ]);
      // The second run changes nothing.
      const again = await updateSample(db);
      assert.ok(again.every((r) => r.rows === 0));
      await updateSample(db, again);
      assert.deepEqual(await dates(), after);
    } finally {
      await db.quoteBid.deleteMany({ where: { id: { in: bids } } });
      const own = { requestId: { in: [demo, plain] } };
      await db.quoteRecipient.deleteMany({ where: own });
      await db.quoteRequest.deleteMany({
        where: { id: { in: own.requestId.in } },
      });
    }
  },
);

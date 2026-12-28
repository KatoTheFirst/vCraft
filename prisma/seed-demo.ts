// Demo data for the oral defence: `npm run db:seed:demo`.
// Separate from prisma/seed.ts. Idempotent: every row has a fixed key (email,
// slug, id or batch code) and is created only when missing, so a second run
// changes nothing (no new rows, no new image files).
// All people and workshops are fictional. Photos: prisma/demo-assets (credits in
// docs/demo-photo-credits.md). Images go through the same ImageUploadService as
// the real upload API, so they are re-encoded and counted against the quota.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, type QuoteState } from "@prisma/client";
import { storage } from "../src/backend/lib/storage";
import {
  ImageUploadService,
  type Purpose,
} from "../src/backend/services/media";
import {
  news,
  products,
  stepSets,
  unpublished,
  workshops,
} from "./demo-content";
import { certificateImage } from "./sample-images";

const db = new PrismaClient();
const uploads = new ImageUploadService();
const assets = path.join(__dirname, "demo-assets");
const files = readdirSync(assets);

// --- safety: print the target, refuse production / unconfirmed remote hosts ---
function target() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Seed demo không chạy với NODE_ENV=production.");
  const url = new URL(process.env.DATABASE_URL ?? "");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  console.log(
    `Đích ghi: ${url.hostname}:${url.port || "5432"}${url.pathname} (người dùng và mật khẩu không in ra)`,
  );
  console.log("Nơi lưu ảnh:", storage().where);
  if (!local && !process.argv.includes("--confirm-remote"))
    throw new Error(
      "Đích không phải localhost. Nếu đúng là DB muốn ghi, thêm --confirm-remote.",
    );
}

// --- photos ---
const jpeg = (n: string) => {
  const name = files.find((f) => f.startsWith(n + "-"));
  if (!name) throw new Error("Thiếu ảnh demo " + n);
  return new File([readFileSync(path.join(assets, name))], name, {
    type: "image/jpeg",
  });
};
// One upload per (workshop, purpose, photo) in a run, reused by later records.
const uploaded = new Map<string, string>();
async function urls(
  artisanId: string,
  purpose: Purpose,
  names: string[],
): Promise<string[]> {
  const out: string[] = [];
  for (const n of names) {
    if (n.startsWith("/images/")) {
      out.push(n);
      continue;
    }
    const key = [artisanId, purpose, n].join("|");
    if (!uploaded.has(key)) {
      const [r] = await uploads.upload(artisanId, purpose, [jpeg(n)]);
      uploaded.set(key, r.url);
    }
    out.push(uploaded.get(key)!);
  }
  return out;
}

type Bid = [
  shop: string,
  qty: number,
  unit: number,
  acc?: number,
  prod?: number,
  del?: number,
];
// Every date is counted from the moment of seeding, so a database rebuilt on
// any day still has a fresh delivery, a silent buyer and a late share.
const DAY = 86400000;
const days = (n: number) => new Date(Date.now() + n * DAY);

const quotes: {
  id: string;
  buyer: string;
  description: string;
  quantity: number;
  budget: number;
  category: string;
  state: QuoteState;
  deadline: number; // days from now
  invited: string[];
  bids: Bid[];
  paid?: boolean;
  // C: the held money was already released, or the buyer says nothing arrived.
  released?: boolean;
  complaint?: string;
  deliveredAt?: number; // days from now, negative = past
  due?: number; // the workshops' promised date, days from now
  paidAt?: number; // days from now, default -18
}[] = [
  {
    id: "demo-bg-1-dang-chao",
    buyer: "tuan",
    description:
      "300 bộ tách trà men trắng làm quà tặng khách hàng, in logo nhỏ ở đáy.",
    quantity: 300,
    budget: 45000000,
    category: "Cốc và tách",
    state: "ARTISANS_BIDDING",
    deadline: 83,
    invited: ["lam-giang", "men-ngoc-song-hong"],
    bids: [
      ["lam-giang", 300, 128000],
      ["men-ngoc-song-hong", 200, 119000],
    ],
  },
  {
    id: "demo-bg-2-da-chot",
    buyer: "ha",
    description: "120 ấm trà men lam cho chuỗi quán trà, giao một đợt.",
    quantity: 120,
    budget: 70000000,
    category: "Trà cụ",
    state: "BUYER_ACCEPTED",
    deadline: 60,
    invited: ["lam-giang", "cuc-vang"],
    bids: [
      ["lam-giang", 120, 540000, 120],
      ["cuc-vang", 120, 560000, 0],
    ],
  },
  {
    id: "demo-bg-3-dang-lam",
    buyer: "tuan",
    description: "200 chậu cây men ngọc cho khu vườn nhà hàng, giao hai đợt.",
    quantity: 200,
    budget: 40000000,
    category: "Chậu cây",
    state: "IN_PRODUCTION",
    deadline: 50,
    invited: ["men-ngoc-song-hong", "cuc-vang"],
    bids: [
      ["men-ngoc-song-hong", 120, 175000, 120, 60, 0],
      ["cuc-vang", 80, 160000, 80, 80, 40],
    ],
    paid: true,
  },
  {
    // Neither workshop can take all 150: the buyer demonstrates splitting.
    id: "demo-bg-5-can-chia",
    buyer: "tuan",
    description: "150 lọ gốm trang trí cho chuỗi cửa hàng lưu niệm.",
    quantity: 150,
    budget: 45000000,
    category: "Gốm trang trí",
    state: "ARTISANS_BIDDING",
    deadline: 69,
    invited: ["lam-giang", "men-ngoc-song-hong"],
    bids: [
      ["lam-giang", 100, 260000],
      ["men-ngoc-song-hong", 80, 245000],
    ],
  },
  {
    id: "demo-bg-4-da-giao",
    buyer: "ha",
    description: "80 bình hoa men lam cho sảnh khách sạn.",
    quantity: 80,
    budget: 60000000,
    category: "Bình hoa",
    state: "DELIVERED",
    deadline: -2,
    invited: ["lam-giang"],
    bids: [["lam-giang", 80, 700000, 80, 80, 80]],
    paid: true,
    released: true,
    deliveredAt: -10,
  },
  {
    id: "demo-bg-6-xuong-ngung-nhan",
    buyer: "ha",
    description: "60 chậu men nâu cho sân quán trà.",
    quantity: 60,
    budget: 8000000,
    category: "Chậu cây",
    state: "IN_PRODUCTION",
    deadline: 45,
    invited: ["gio-nom"],
    bids: [["gio-nom", 60, 90000, 60]],
    paid: true,
  },
  {
    id: "demo-bg-7-cho-xac-nhan",
    buyer: "tuan",
    description: "40 ấm trà men lam làm quà hội nghị.",
    quantity: 40,
    budget: 25000000,
    category: "Trà cụ",
    state: "DELIVERED",
    deadline: 19,
    invited: ["lam-giang"],
    bids: [["lam-giang", 40, 520000, 40, 40, 40]],
    paid: true,
    paidAt: -27,
    deliveredAt: -17,
  },
  {
    id: "demo-bg-8-khieu-nai",
    buyer: "ha",
    description: "50 bình hoa men vàng nâu cho phòng khách sạn.",
    quantity: 50,
    budget: 20000000,
    category: "Bình hoa",
    state: "DELIVERED",
    deadline: 14,
    invited: ["cuc-vang"],
    bids: [["cuc-vang", 50, 350000, 50, 50, 50]],
    paid: true,
    deliveredAt: -6,
    complaint: "Xưởng báo đã giao nhưng tôi chưa nhận được hàng.",
  },
  {
    id: "demo-bg-9-chia-dang-giu",
    buyer: "tuan",
    description: "100 bộ bát đĩa men ngọc cho nhà hàng, chia hai xưởng.",
    quantity: 100,
    budget: 30000000,
    category: "Đồ bàn ăn",
    state: "IN_PRODUCTION",
    deadline: 65,
    invited: ["lam-giang", "men-ngoc-song-hong"],
    bids: [
      ["lam-giang", 60, 240000, 60],
      ["men-ngoc-song-hong", 60, 230000, 40],
    ],
    paid: true,
  },
  {
    id: "demo-bg-10-qua-hen",
    buyer: "ha",
    description: "30 chậu men rạn cho hiên nhà, hẹn giao đầu tuần.",
    quantity: 30,
    budget: 9000000,
    category: "Chậu cây",
    state: "IN_PRODUCTION",
    deadline: 10,
    invited: ["lam-giang"],
    bids: [["lam-giang", 30, 210000, 30]],
    paid: true,
    due: -3,
  },
  {
    id: "demo-bg-11-moi-giao",
    buyer: "ha",
    description: "24 bộ tách men lam làm quà tân gia.",
    quantity: 24,
    budget: 4000000,
    category: "Cốc và tách",
    state: "DELIVERED",
    deadline: 12,
    invited: ["lam-giang"],
    bids: [["lam-giang", 24, 130000, 24, 24, 24]],
    paid: true,
    deliveredAt: -1,
  },
  {
    // Two days before the money is released on its own.
    id: "demo-bg-12-sap-tu-giai-ngan",
    buyer: "ha",
    description: "36 cốc men ngọc cho quán cà phê sách.",
    quantity: 36,
    budget: 5000000,
    category: "Cốc và tách",
    state: "DELIVERED",
    deadline: 8,
    invited: ["men-ngoc-song-hong"],
    bids: [["men-ngoc-song-hong", 36, 115000, 36, 36, 36]],
    paid: true,
    paidAt: -15,
    deliveredAt: -5,
  },
];

async function main() {
  target();
  const password = process.env.DEMO_PASSWORD;
  if (
    !password ||
    password.length < 10 ||
    !/\p{L}/u.test(password) ||
    !/\d/.test(password) ||
    bcrypt.truncates(password)
  )
    throw new Error(
      "Cần DEMO_PASSWORD hợp lệ (ít nhất 10 ký tự, có chữ và số) trong .env.",
    );
  const hash = await bcrypt.hash(password, 12);

  // Create the user; rewrite the hash only when DEMO_PASSWORD changed.
  const person = async (
    email: string,
    name: string,
    role: "ADMIN" | "ARTISAN" | "BUYER",
  ) => {
    const u = await db.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role, passwordHash: hash },
    });
    if (!u.passwordHash || !(await bcrypt.compare(password, u.passwordHash)))
      await db.user.update({
        where: { id: u.id },
        data: { passwordHash: hash },
      });
    return u;
  };
  const admin = await person(
    "admin.demo@example.test",
    "BQL làng nghề",
    "ADMIN",
  );
  const buyers = {
    tuan: await person(
      "tuan.quaviet.demo@example.test",
      "Hoàng Minh Tuấn",
      "BUYER",
    ),
    ha: await person("ha.traquan.demo@example.test", "Nguyễn Thu Hà", "BUYER"),
  };
  const village = await db.craftVillage.upsert({
    where: { slug: "bat-trang" },
    update: {},
    create: { slug: "bat-trang", name: "Làng gốm Bát Tràng" },
  });

  const shopId: Record<string, string> = {};
  for (const w of workshops) {
    const owner = await person(w.email, w.owner, "ARTISAN");
    const reviewed =
      w.approval === "PENDING"
        ? {}
        : {
            reviewedById: admin.id,
            reviewedAt: days(-21),
            reviewNote: w.note ?? null,
          };
    let p = await db.artisanProfile.upsert({
      where: { slug: w.key },
      update: {},
      create: {
        slug: w.key,
        name: w.name,
        userId: owner.id,
        villageId: village.id,
        approval: w.approval,
        isOpen: w.isOpen,
        latitude: w.lat,
        longitude: w.lng,
        story: w.story,
        familyHistory: w.familyHistory,
        certificates: w.cert ? [certificateImage(w.key)] : [],
        ...reviewed,
      },
    });
    shopId[w.key] = p.id;
    // Photos only when the record has none, so a rerun uploads nothing.
    if (!p.images.length)
      p = await db.artisanProfile.update({
        where: { id: p.id },
        data: { images: await urls(p.id, "workshop", w.images) },
      });
  }

  let n = 0;
  for (const pr of products) {
    const artisanId = shopId[pr.shop];
    let row = await db.product.upsert({
      where: { id: "demo-sp-" + pr.key },
      update: {},
      create: {
        id: "demo-sp-" + pr.key,
        artisanId,
        name: pr.name,
        category: pr.category,
        extraCategories: pr.extra ?? [],
        price: pr.price,
        story: pr.story,
        published: pr.published,
      },
    });
    if (!row.images.length)
      row = await db.product.update({
        where: { id: row.id },
        data: { images: await urls(artisanId, "product", pr.photos) },
      });
    if (!pr.published || pr.shop === "nha-tre") continue;
    const code = "BT-DE" + String(++n).padStart(8, "0");
    const when = days(n * 3 - 78);
    const batch = await db.productionBatch.upsert({
      where: { code },
      update: {},
      create: {
        code,
        productId: row.id,
        quantity: 20 + n * 10,
        qrIssuedAt: new Date(when.getTime() + 20 * 86400000),
      },
    });
    const set = stepSets[n % stepSets.length];
    for (const [i, [title, photos]] of set.entries()) {
      const id = `demo-log-${pr.key}-${i + 1}`;
      const at = new Date(when.getTime() + i * 3 * 86400000);
      const log = await db.productionLog.upsert({
        where: { id },
        update: {},
        create: { id, batchId: batch.id, occurredAt: at, title },
      });
      if (log.images.length) continue;
      // Finished goods reuse the product photo.
      const shown = title.startsWith("Thành phẩm") ? [pr.photos[0]] : photos;
      await db.productionLog.update({
        where: { id },
        data: { images: await urls(artisanId, "production-log", shown) },
      });
    }
  }

  for (const [i, nw] of news.entries())
    await db.communityNews.upsert({
      where: { id: nw.id },
      update: { imageUrl: nw.image, category: nw.category },
      create: {
        id: nw.id,
        authorId: admin.id,
        title: nw.title,
        content: nw.content,
        pinned: nw.pinned,
        category: nw.category,
        imageUrl: nw.image,
        publishedAt: new Date(Date.now() - nw.days * 86400000 + i),
      },
    });

  for (const nw of unpublished)
    await db.communityNews.upsert({
      where: { id: nw.id },
      update: {},
      create: {
        id: nw.id,
        authorId: admin.id,
        title: nw.title,
        content: nw.content,
        category: nw.category,
        publishedAt: nw.inDays
          ? new Date(Date.now() + nw.inDays * 86400000)
          : null,
      },
    });

  // Fictional numbers, so the account form can be saved during the demo.
  const demoUsers = await db.user.findMany({
    where: { email: { endsWith: ".demo@example.test" }, phone: null },
    orderBy: { email: "asc" },
    select: { id: true },
  });
  for (const [i, u] of demoUsers.entries())
    await db.user.update({
      where: { id: u.id },
      data: { phone: "09000000" + String(i + 1).padStart(2, "0") },
    });

  for (const q of quotes) {
    const deadline = days(q.deadline);
    await db.quoteRequest.upsert({
      where: { id: q.id },
      update: {},
      create: {
        id: q.id,
        buyerId: buyers[q.buyer as "tuan" | "ha"].id,
        description: q.description,
        quantity: q.quantity,
        budget: q.budget,
        category: q.category,
        state: q.state,
        deadline,
      },
    });
    for (const s of q.invited) {
      const key = { requestId: q.id, artisanId: shopId[s] };
      await db.quoteRecipient.upsert({
        where: { requestId_artisanId: key },
        update: {},
        create: key,
      });
    }
    for (const [s, qty, unit, acc = 0, prod = 0, del = 0] of q.bids) {
      const key = { requestId: q.id, artisanId: shopId[s] };
      await db.quoteBid.upsert({
        where: { requestId_artisanId: key },
        update: {},
        create: {
          ...key,
          quantity: qty,
          unitPrice: unit,
          // Never after the order deadline.
          completionDate: new Date(Math.min(+days(q.due ?? 34), +deadline)),
          acceptedQuantity: acc,
          producedQuantity: prod,
          deliveredQuantity: del,
          deliveredAt:
            acc > 0 && del === acc ? days(q.deliveredAt ?? -10) : null,
        },
      });
    }
    if (q.paid) {
      const paidAt = days(q.paidAt ?? -18);
      const total = q.bids.reduce(
        (sum, [, , unit, acc = 0]) => sum + unit * acc,
        0,
      );
      await db.$transaction(async (tx) => {
        // updateMany + null guard: a rerun never overwrites a real payment.
        const { count } = await tx.quoteRequest.updateMany({
          where: { id: q.id, mockPaidAt: null },
          data: { mockPaidAt: paidAt, mockPaidAmount: total },
        });
        if (!count) return;
        const shares = await tx.quoteBid.findMany({
          where: { requestId: q.id, acceptedQuantity: { gt: 0 } },
        });
        await tx.paymentHold.createMany({
          data: shares.map((b) => ({
            bidId: b.id,
            amount: Number(b.unitPrice) * b.acceptedQuantity,
            heldAt: paidAt,
            ...(q.released && {
              status: "RELEASED" as const,
              settledAt: new Date(b.deliveredAt!.getTime() + DAY),
              settledById: buyers[q.buyer as "tuan" | "ha"].id,
              settleReason: "Người mua xác nhận đã nhận hàng",
            }),
            ...(q.complaint && {
              disputedAt: days(-4),
              disputeNote: q.complaint,
            }),
          })),
        });
      });
    }
  }

  const count = async () => ({
    users: await db.user.count(),
    workshops: await db.artisanProfile.count(),
    products: await db.product.count(),
    batches: await db.productionBatch.count(),
    logs: await db.productionLog.count(),
    media: await db.mediaAsset.count(),
    news: await db.communityNews.count(),
    quotes: await db.quoteRequest.count(),
    bids: await db.quoteBid.count(),
  });
  console.log("Xong. Số bản ghi:", await count());
}
main()
  .catch((e) => {
    console.error("Seed demo thất bại:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

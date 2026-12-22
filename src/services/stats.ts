// Real figures for the admin overview (B.4) and the workshop dashboard.
import type { PrismaClient, QuoteState } from "@prisma/client";
import { authorize } from "@/lib/policy";
import {
  monthOf,
  orderStates,
  quoteStateLabels,
  recentMonths,
} from "@/lib/quote-states";
import type { currentUser } from "./auth";
type Viewer = Awaited<ReturnType<typeof currentUser>>;
const approvals = {
  APPROVED: "Đang hoạt động",
  PENDING: "Chờ duyệt",
  RESTRICTED: "Hiện không nhận đơn",
  SUSPENDED: "Đã khóa",
  BANNED: "Đã cấm",
  REJECTED: "Đã từ chối",
} as const;
const states = Object.keys(quoteStateLabels) as QuoteState[];
export async function adminStats(
  db: PrismaClient,
  viewer: Viewer,
  now = new Date(),
) {
  authorize(viewer, "ADMIN");
  const months = recentMonths(now, 6);
  const [workshops, buyers, artisans, qrBatches, issued, quotes] =
    await Promise.all([
      db.artisanProfile.groupBy({
        by: ["approval"],
        where: { user: { role: "ARTISAN" } },
        _count: { _all: true },
      }),
      db.user.count({ where: { role: "BUYER" } }),
      db.user.count({ where: { role: "ARTISAN" } }),
      db.productionBatch.count({ where: { qrIssuedAt: { not: null } } }),
      // shortcut: one row per batch of the last six months; group in SQL if
      // a village ever issues hundreds of thousands.
      db.productionBatch.findMany({
        where: { qrIssuedAt: { gte: new Date(months[0] + "-01T00:00+07:00") } },
        select: { qrIssuedAt: true },
      }),
      db.quoteRequest.groupBy({ by: ["state"], _count: { _all: true } }),
    ]);
  const approvalCount = (a: string) =>
    workshops.find((w) => w.approval === a)?._count._all ?? 0;
  const perMonth = issued.map((b) => monthOf(b.qrIssuedAt!));
  return {
    activeWorkshops: approvalCount("APPROVED"),
    pending: approvalCount("PENDING"),
    artisans,
    buyers,
    qrBatches,
    workshops: Object.entries(approvals).map(([key, label]) => ({
      key,
      label,
      value: approvalCount(key),
    })),
    qrByMonth: months.map((key) => ({
      key,
      label: key.slice(5) + "/" + key.slice(0, 4),
      value: perMonth.filter((m) => m === key).length,
    })),
    quotes: states.map((key) => ({
      key,
      label: quoteStateLabels[key],
      value: quotes.find((q) => q.state === key)?._count._all ?? 0,
    })),
    generatedAt: now.toISOString(),
  };
}
export type AdminStats = Awaited<ReturnType<typeof adminStats>>;

export async function workshopStats(db: PrismaClient, artisanId: string) {
  const chosen = {
    some: { artisanId, bid: { is: { acceptedQuantity: { gt: 0 } } } },
  };
  const [asked, orders, bids, products, batches] = await Promise.all([
    db.quoteRequest.count({
      where: {
        state: { in: ["SENT_TO_ARTISANS", "ARTISANS_BIDDING"] },
        recipients: { some: { artisanId } },
      },
    }),
    db.quoteRequest.groupBy({
      by: ["state"],
      where: { state: { in: [...orderStates] }, recipients: chosen },
      _count: { _all: true },
    }),
    // shortcut: a workshop has few accepted bids; sum in SQL if that changes.
    db.quoteBid.findMany({
      where: {
        artisanId,
        acceptedQuantity: { gt: 0 },
        recipient: { request: { state: { in: [...orderStates] } } },
      },
      select: {
        unitPrice: true,
        acceptedQuantity: true,
        deliveredQuantity: true,
      },
    }),
    db.product.count({ where: { artisanId } }),
    db.productionBatch.count({ where: { product: { artisanId } } }),
  ]);
  const value = (quantity: "acceptedQuantity" | "deliveredQuantity") =>
    bids
      .reduce(
        (sum, b) => sum + BigInt(b.unitPrice.toFixed(0)) * BigInt(b[quantity]),
        BigInt(0),
      )
      .toString();
  return {
    asked,
    orders: orderStates.map((key) => ({
      key,
      label: quoteStateLabels[key],
      value: orders.find((o) => o.state === key)?._count._all ?? 0,
    })),
    acceptedValue: value("acceptedQuantity"),
    deliveredValue: value("deliveredQuantity"),
    products,
    batches,
  };
}

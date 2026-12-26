// Real figures for the admin overview (B.4) and the workshop dashboard.
import type { PrismaClient, QuoteState } from "@prisma/client";
import { authorize } from "@/lib/policy";
import { activeShare } from "./escrow";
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
const total = (
  groups: {
    status: string;
    _sum: { amount: { toFixed(d: number): string } | null };
  }[],
  status: string,
) => groups.find((g) => g.status === status)?._sum.amount?.toFixed(0) ?? "0";
export async function adminStats(
  db: PrismaClient,
  viewer: Viewer,
  now = new Date(),
) {
  authorize(viewer, "ADMIN");
  const months = recentMonths(now, 6);
  const [workshops, users, qrBatches, issued, quotes, money] =
    await Promise.all([
      db.artisanProfile.groupBy({
        by: ["approval"],
        where: { user: { role: "ARTISAN" } },
        _count: { _all: true },
      }),
      db.user.groupBy({ by: ["role"], _count: { _all: true } }),
      db.productionBatch.count({ where: { qrIssuedAt: { not: null } } }),
      // shortcut: one row per batch of the last six months; group in SQL if
      // a village ever issues hundreds of thousands.
      db.productionBatch.findMany({
        where: { qrIssuedAt: { gte: new Date(months[0] + "-01T00:00+07:00") } },
        select: { qrIssuedAt: true },
      }),
      db.quoteRequest.groupBy({ by: ["state"], _count: { _all: true } }),
      db.paymentHold.groupBy({ by: ["status"], _sum: { amount: true } }),
    ]);
  const approvalCount = (a: string) =>
    workshops.find((w) => w.approval === a)?._count._all ?? 0;
  const people = (role: string) =>
    users.find((u) => u.role === role)?._count._all ?? 0;
  const perMonth = issued.map((b) => monthOf(b.qrIssuedAt!));
  return {
    activeWorkshops: approvalCount("APPROVED"),
    pending: approvalCount("PENDING"),
    artisans: people("ARTISAN"),
    buyers: people("BUYER"),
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
    // Simulated money. Only released money counts as revenue.
    money: {
      held: total(money, "HELD"),
      released: total(money, "RELEASED"),
      refunded: total(money, "REFUNDED"),
    },
    generatedAt: now.toISOString(),
  };
}
export type AdminStats = Awaited<ReturnType<typeof adminStats>>;

export async function workshopStats(db: PrismaClient, artisanId: string) {
  const chosen = {
    some: { artisanId, bid: { is: { acceptedQuantity: { gt: 0 } } } },
  };
  const [asked, orders, bids, products, batches, money] = await Promise.all([
    db.quoteRequest.count({
      where: {
        state: { in: ["SENT_TO_ARTISANS", "ARTISANS_BIDDING"] },
        recipients: { some: { artisanId } },
      },
    }),
    db.quoteRequest.groupBy({
      by: ["state"],
      where: {
        OR: [
          {
            state: { in: orderStates.filter((s) => s !== "DELIVERED") },
            recipients: chosen,
          },
          // A cancelled share was never delivered by this workshop.
          {
            state: "DELIVERED",
            recipients: { some: { artisanId, bid: { is: activeShare } } },
          },
        ],
      },
      _count: { _all: true },
    }),
    // shortcut: a workshop has few accepted bids; sum in SQL if that changes.
    db.quoteBid.findMany({
      where: {
        artisanId,
        ...activeShare,
        recipient: { request: { state: { in: [...orderStates] } } },
      },
      select: { unitPrice: true, acceptedQuantity: true },
    }),
    db.product.count({ where: { artisanId } }),
    db.productionBatch.count({ where: { product: { artisanId } } }),
    db.paymentHold.groupBy({
      by: ["status"],
      where: { bid: { artisanId } },
      _sum: { amount: true },
    }),
  ]);
  const acceptedValue = bids
    .reduce(
      (sum, b) =>
        sum + BigInt(b.unitPrice.toFixed(0)) * BigInt(b.acceptedQuantity),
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
    acceptedValue,
    // Sales are what was released to the workshop; held money is shown apart.
    released: total(money, "RELEASED"),
    held: total(money, "HELD"),
    products,
    batches,
  };
}

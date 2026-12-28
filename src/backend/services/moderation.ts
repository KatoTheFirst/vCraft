import type { Approval, Prisma, PrismaClient, Role } from "@prisma/client";
import { Problem } from "@/backend/lib/endpoint";
import { matches } from "@/shared/lib/plain";
import { authorize } from "@/backend/lib/policy";
import {
  listQuery,
  review,
  transitions,
} from "@/shared/validations/moderation";
import { statusLabel } from "@/shared/lib/review-format";
import { refundBanned } from "./escrow";
type Client = Pick<PrismaClient, "artisanProfile" | "quoteBid" | "retailOrder">;
type ReviewClient = Client &
  Pick<PrismaClient, "workshopStatusChange" | "$transaction">;
type Viewer = {
  id: string;
  role: Role;
  profile: { approval: Approval } | null;
} | null;
export const PAGE_SIZE = 20;
// Profile ids are cuids; anything else (NUL, markup, paths) is simply unknown,
// and checking first keeps such strings away from PostgreSQL.
const profileId = /^[A-Za-z0-9_-]{1,64}$/;
// Only workshops owned by artisan accounts are moderated; admin accounts never.
const artisans = {
  user: { role: "ARTISAN" },
} satisfies Prisma.ArtisanProfileWhereInput;
const row = {
  id: true,
  slug: true,
  name: true,
  approval: true,
  version: true,
  createdAt: true,
  reviewedAt: true,
  reviewNote: true,
  certificates: true,
  user: { select: { name: true, email: true, phone: true } },
  reviewedBy: { select: { name: true } },
} satisfies Prisma.ArtisanProfileSelect;
// Wholesale orders this workshop was chosen for and has not finished (Đ-3).
// Suspending such a workshop stalls the order; banning it cancels what is left.
export const OPEN_ORDER_STATES = ["BUYER_ACCEPTED", "IN_PRODUCTION"] as const;
async function withOpenOrders<T extends { id: string }>(
  client: Client,
  rows: T[],
) {
  if (!rows.length) return [];
  const counts = await client.quoteBid.groupBy({
    by: ["artisanId"],
    where: {
      artisanId: { in: rows.map((r) => r.id) },
      acceptedQuantity: { gt: 0 },
      cancelledAt: null,
      // Only a share still to deliver: a split order stays open for the others.
      deliveredQuantity: { lt: client.quoteBid.fields.acceptedQuantity },
      recipient: { request: { state: { in: [...OPEN_ORDER_STATES] } } },
    },
    _count: { _all: true },
  });
  const byId = new Map(counts.map((c) => [c.artisanId, c._count._all]));
  const retail = await client.retailOrder.groupBy({
    by: ["artisanId", "state"],
    where: {
      artisanId: { in: rows.map((r) => r.id) },
      state: { in: ["PLACED", "SHIPPING"] },
    },
    _count: { _all: true },
  });
  const retailOf = (id: string, state: "PLACED" | "SHIPPING") =>
    retail.find((c) => c.artisanId === id && c.state === state)?._count._all ??
    0;
  return rows.map((r) => ({
    ...r,
    openOrders: byId.get(r.id) ?? 0,
    retailPlaced: retailOf(r.id, "PLACED"),
    retailShipping: retailOf(r.id, "SHIPPING"),
  }));
}
export async function listWorkshops(
  client: Client,
  viewer: Viewer,
  raw: Record<string, unknown>,
  registeredView = false,
) {
  authorize(viewer, "ADMIN");
  const { status, q, page } = listQuery.parse(raw);
  // The dashboard's registered view includes every non-pending status.
  // The public API keeps its original single-status behavior by default.
  const allRegistered = registeredView && raw.status === "ALL";
  const search = q
    ? {
        OR: [
          matches(q),
          {
            user: {
              email: {
                contains: q.replace(/[\\%_]/g, (c) => "\\" + c),
                mode: "insensitive" as const,
              },
            },
          },
        ],
      }
    : {};
  const rows = await client.artisanProfile.findMany({
    where: {
      ...artisans,
      approval: allRegistered ? { not: "PENDING" } : status,
      ...search,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    select: row,
  });
  return {
    status: allRegistered ? ("ALL" as const) : status,
    q,
    page,
    hasNext: rows.length > PAGE_SIZE,
    items: await withOpenOrders(client, rows.slice(0, PAGE_SIZE)),
  };
}
export async function workshopForReview(
  client: Client,
  viewer: Viewer,
  id: string,
) {
  authorize(viewer, "ADMIN");
  if (!profileId.test(id))
    throw new Problem(404, "Không tìm thấy hồ sơ xưởng.");
  const found = await client.artisanProfile.findFirst({
    where: { id, ...artisans },
    select: {
      ...row,
      story: true,
      familyHistory: true,
      latitude: true,
      longitude: true,
      isOpen: true,
      images: true,
      village: { select: { name: true } },
      statusChanges: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 50,
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          reason: true,
          createdAt: true,
          admin: { select: { name: true } },
        },
      },
    },
  });
  if (!found) throw new Problem(404, "Không tìm thấy hồ sơ xưởng.");
  return (await withOpenOrders(client, [found]))[0];
}
// Conditional update: the row must still have the status and version the
// admin was looking at, so a concurrent artisan edit or admin decision wins
// and this one answers 409 instead of overwriting it.
export async function reviewWorkshop(
  client: ReviewClient,
  viewer: Viewer,
  id: string,
  raw: unknown,
) {
  const admin = authorize(viewer, "ADMIN");
  const cmd = review.parse(raw);
  if (!profileId.test(id))
    throw new Problem(404, "Không tìm thấy hồ sơ xưởng.");
  const current = await client.artisanProfile.findFirst({
    where: { id, ...artisans },
    select: { approval: true, version: true, name: true },
  });
  if (!current) throw new Problem(404, "Không tìm thấy hồ sơ xưởng.");
  if (!transitions[current.approval].includes(cmd.approval))
    throw new Problem(
      409,
      `Không thể chuyển hồ sơ từ "${statusLabel[current.approval]}" sang "${statusLabel[cmd.approval]}".`,
    );
  if (cmd.approval === "BANNED" && cmd.confirmName?.trim() !== current.name)
    throw new Problem(400, "Gõ lại đúng tên xưởng để xác nhận cấm.");
  await client.$transaction(async (tx) => {
    const { count } = await tx.artisanProfile.updateMany({
      where: {
        id,
        ...artisans,
        approval: current.approval,
        version: cmd.version,
      },
      data: {
        approval: cmd.approval,
        reviewNote: cmd.reviewNote || null,
        reviewedById: admin.id,
        reviewedAt: new Date(),
        version: { increment: 1 },
      },
    });
    if (!count)
      throw new Problem(
        409,
        "Hồ sơ vừa được cập nhật. Vui lòng tải lại để xem bản mới trước khi duyệt.",
      );
    await tx.workshopStatusChange.create({
      data: {
        artisanId: id,
        fromStatus: current.approval,
        toStatus: cmd.approval,
        reason: cmd.reviewNote || null,
        adminId: admin.id,
      },
    });
    // Undelivered shares are cancelled and refunded with the ban, or not at all.
    if (cmd.approval === "BANNED") {
      await refundBanned(tx, id, admin.id, new Date());
      // Retail orders not sent yet are cancelled; those on the way stay.
      await tx.retailOrder.updateMany({
        where: { artisanId: id, state: "PLACED" },
        data: {
          state: "CANCELLED",
          cancelReason: "Xưởng không còn hoạt động trên vCraft",
        },
      });
    }
  });
  const updated = await client.artisanProfile.findUniqueOrThrow({
    where: { id },
    select: row,
  });
  return (await withOpenOrders(client, [updated]))[0];
}

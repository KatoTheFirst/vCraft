// C: simulated escrow. The buyer pays, the money of each workshop's share is held,
// and it ends exactly once: released to the workshop or refunded to the buyer.
import { Prisma, type PrismaClient, type Role } from "@prisma/client";
import { z } from "zod";
import { Problem } from "../lib/endpoint";
import { authorize } from "../lib/policy";

export const ADMIN_RELEASE_AFTER_DAYS = 7;
const STALE = "Đơn vừa thay đổi. Tải lại để xem trạng thái mới.";
// Shown to the buyer, so it never says why the workshop was stopped.
export const STOPPED_REFUND_REASON = "Xưởng không còn hoạt động";

// A share that still counts: chosen and not cancelled.
export const activeShare = {
  acceptedQuantity: { gt: 0 },
  cancelledAt: null,
} satisfies Prisma.QuoteBidWhereInput;

// Delivered before this moment and still held: the admin may release it.
export const overdueBefore = (now = new Date()) =>
  new Date(now.getTime() - ADMIN_RELEASE_AFTER_DAYS * 864e5);

// Lock order, everywhere: workshop rows first (by id), then order rows (by id).
// A moderation change locks its workshop row, so it cannot slip in between the
// approval check and the commit, and the two can never deadlock.
export async function lockWorkshops(
  tx: Prisma.TransactionClient,
  ids: string[],
) {
  if (ids.length)
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM "ArtisanProfile" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE`,
    );
}

// After shares were cancelled: nothing left means CANCELLED, everything left
// delivered means DELIVERED. The version moves so stale buyer actions fail.
async function recompute(tx: Prisma.TransactionClient, requestIds: string[]) {
  if (!requestIds.length) return;
  await tx.$executeRaw(Prisma.sql`
    UPDATE "QuoteRequest" q SET "version" = q."version" + 1,
      "updatedAt" = CURRENT_TIMESTAMP, "state" = (CASE
        WHEN NOT EXISTS (SELECT FROM "QuoteBid" b WHERE b."requestId" = q."id"
          AND b."acceptedQuantity" > 0 AND b."cancelledAt" IS NULL) THEN 'CANCELLED'
        WHEN NOT EXISTS (SELECT FROM "QuoteBid" b WHERE b."requestId" = q."id"
          AND b."cancelledAt" IS NULL AND b."deliveredQuantity" < b."acceptedQuantity")
          THEN 'DELIVERED'
        ELSE q."state"::text END)::"QuoteState"
    WHERE q."id" IN (${Prisma.join(requestIds)})
      AND q."state" IN ('BUYER_ACCEPTED', 'IN_PRODUCTION', 'DELIVERED')`);
}

// Inside the transaction that bans a workshop: cancel what it has not delivered
// and give that money back. Delivered shares stay held for the buyer or admin.
export async function refundBanned(
  tx: Prisma.TransactionClient,
  artisanId: string,
  adminId: string,
  now: Date,
) {
  await tx.$queryRaw(Prisma.sql`
    SELECT "id" FROM "QuoteRequest" WHERE "id" IN
      (SELECT "requestId" FROM "QuoteBid"
       WHERE "artisanId" = ${artisanId} AND "acceptedQuantity" > 0)
    ORDER BY "id" FOR UPDATE`);
  // Read after the locks: a delivery that just committed keeps its money held.
  const shares = await tx.quoteBid.findMany({
    where: {
      artisanId,
      ...activeShare,
      deliveredQuantity: { lt: tx.quoteBid.fields.acceptedQuantity },
      recipient: {
        request: { state: { in: ["BUYER_ACCEPTED", "IN_PRODUCTION"] } },
      },
    },
    select: { id: true, requestId: true },
  });
  if (!shares.length) return;
  const ids = shares.map((s) => s.id);
  await tx.quoteBid.updateMany({
    where: { id: { in: ids } },
    data: { cancelledAt: now },
  });
  await tx.paymentHold.updateMany({
    where: { bidId: { in: ids }, status: "HELD" },
    data: {
      status: "REFUNDED",
      settledAt: now,
      settledById: adminId,
      settleReason: STOPPED_REFUND_REASON,
    },
  });
  await recompute(tx, [...new Set(shares.map((s) => s.requestId))]);
}

export const decision = z
  .object({
    action: z.enum(["release", "refund"]),
    reason: z
      .string()
      .trim()
      .min(5, "Ghi lý do ít nhất 5 ký tự.")
      .max(1000, "Lý do tối đa 1000 ký tự.")
      // PostgreSQL text cannot hold NUL.
      .refine((v) => !v.includes("\u0000"), "Lý do không hợp lệ."),
    // The share as the admin's page showed it.
    seen: z
      .object({
        deliveredQuantity: z.number().int().min(0),
        disputed: z.boolean(),
      })
      .strict(),
  })
  .strict();

type Admin = Parameters<typeof authorize>[0];

export async function adminSettle(
  client: PrismaClient,
  user: Admin & { id: string; role: Role },
  holdId: string,
  raw: unknown,
  now = new Date(),
) {
  const admin = authorize(user, "ADMIN");
  const cmd = decision.parse(raw);
  const bid = { select: { id: true, artisanId: true, requestId: true } };
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(holdId))
    throw new Problem(404, "Không tìm thấy khoản tiền.");
  const found = await client.paymentHold.findUnique({
    where: { id: holdId },
    select: { bid },
  });
  if (!found) throw new Problem(404, "Không tìm thấy khoản tiền.");
  const { artisanId, requestId } = found.bid;
  return client.$transaction(async (tx) => {
    await lockWorkshops(tx, [artisanId]);
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM "QuoteRequest" WHERE id=${requestId} FOR UPDATE`,
    );
    const hold = await tx.paymentHold.findUniqueOrThrow({
      where: { id: holdId },
      include: { bid: { include: { artisan: true } } },
    });
    const { approval } = hold.bid.artisan;
    const banned = approval === "BANNED";
    const delivered =
      hold.bid.deliveredQuantity === hold.bid.acceptedQuantity &&
      hold.bid.acceptedQuantity > 0;
    // Under the locks above: delivery, complaint or money changed since the
    // admin loaded the page, so this decision was made on something else.
    if (
      hold.status !== "HELD" ||
      hold.bid.deliveredQuantity !== cmd.seen.deliveredQuantity ||
      !!hold.disputedAt !== cmd.seen.disputed
    )
      throw new Problem(409, STALE);
    if (approval === "SUSPENDED")
      throw new Problem(409, "Xưởng đang tạm khóa nên tiền được giữ nguyên.");
    if (cmd.action === "release") {
      // The later of the two: a late payment of an old delivery still gets its days.
      const before = overdueBefore(now);
      const overdue =
        !!hold.bid.deliveredAt &&
        hold.bid.deliveredAt < before &&
        hold.heldAt < before;
      if (!delivered || !(banned || hold.disputedAt || overdue))
        throw new Problem(
          409,
          `Chỉ giải ngân khi xưởng đã giao và quá ${ADMIN_RELEASE_AFTER_DAYS} ngày người mua chưa xác nhận, có khiếu nại, hoặc xưởng đã bị cấm.`,
        );
    } else if (!(banned || hold.disputedAt))
      throw new Problem(
        409,
        "Chỉ hoàn tiền khi có khiếu nại hoặc xưởng đã bị cấm.",
      );
    const status = cmd.action === "release" ? "RELEASED" : "REFUNDED";
    const { count } = await tx.paymentHold.updateMany({
      where: { id: holdId, status: "HELD" },
      data: {
        status,
        settledAt: now,
        settledById: admin.id,
        settleReason: cmd.reason,
      },
    });
    if (!count) throw new Problem(409, STALE);
    if (status === "REFUNDED") {
      // A refunded share is off the order; the buyer can request it again.
      await tx.quoteBid.update({
        where: { id: hold.bidId },
        data: { cancelledAt: now },
      });
      await recompute(tx, [requestId]);
    } else
      await tx.quoteRequest.update({
        where: { id: requestId },
        data: { version: { increment: 1 } },
      });
    return { id: holdId, status };
  });
}

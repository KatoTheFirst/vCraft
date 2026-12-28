import {
  Prisma,
  type PrismaClient,
  type Role,
  type Approval,
} from "@prisma/client";
import { z } from "zod";
import { Problem } from "@/backend/lib/endpoint";
import { orderCode } from "@/shared/lib/format";
import { authorize } from "@/backend/lib/policy";
import {
  canFulfil,
  canTakeOrders,
  fulfilApprovals,
  takingApprovals,
} from "@/shared/lib/workshop-access";
import { category } from "@/shared/validations/production";
import { command, draft } from "@/shared/validations/quotation";
import { openStates, orderStates } from "@/shared/lib/quote-states";
import { activeShare, autoReleaseAt, lockWorkshops } from "./escrow";
type Actor = {
  id: string;
  role: Role;
  profile: { id: string; approval: Approval } | null;
} | null;
const conflict = (message: string) => new Problem(409, message);
// A replacement request gets at least this long, however late the order is.
const REPLACE_DAYS = 30;
function participant(user: Actor) {
  return authorize(
    user,
    user?.role === "ARTISAN" ? "ARTISAN" : "BUYER",
    canFulfil,
  );
}
// The workshops whose moderation level this action depends on.
async function workshopsOf(
  tx: Prisma.TransactionClient,
  id: string,
  cmd: ReturnType<typeof command.parse>,
  own: string | undefined,
) {
  const bidIds =
    cmd.action === "accept" ||
    cmd.action === "confirm" ||
    cmd.action === "complain"
      ? [cmd.bidId]
      : cmd.action === "split"
        ? cmd.allocations.map((a) => a.bidId)
        : [];
  const chosen =
    bidIds.length || ["start", "pay", "reselect"].includes(cmd.action)
      ? await tx.quoteBid.findMany({
          where: {
            requestId: id,
            ...(bidIds.length ? { id: { in: bidIds } } : activeShare),
          },
          select: { artisanId: true },
        })
      : [];
  return [
    ...new Set([...chosen.map((b) => b.artisanId), ...(own ? [own] : [])]),
  ];
}
export async function listQuotes(
  client: PrismaClient,
  user: Actor,
  page: number,
  only: { id?: string; orders?: boolean } = {},
) {
  const actor = participant(user);
  const scope =
    actor.role === "ARTISAN" ? { artisanId: actor.profile!.id } : undefined;
  const rows = await client.quoteRequest.findMany({
    where: {
      ...(scope ? { recipients: { some: scope } } : { buyerId: actor.id }),
      // Narrows the caller's own list only; it cannot widen it.
      ...(only.id && { id: only.id }),
      // A request cancelled before any workshop was chosen never became an order.
      ...(only.orders && {
        state: { in: [...orderStates] },
        recipients: {
          some: { ...scope, bid: { is: { acceptedQuantity: { gt: 0 } } } },
        },
      }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 10,
    take: 11,
    select: {
      id: true,
      number: true,
      createdAt: true,
      onlyArtisan: { select: { slug: true, name: true } },
      replacement: { select: { id: true, number: true } },
      mockPaidAt: true,
      mockPaidAmount: true,
      description: true,
      category: true,
      quantity: true,
      orderType: true,
      replacesId: true,
      budget: true,
      deadline: true,
      state: true,
      version: true,
      recipients: {
        where: scope,
        orderBy: { artisanId: "asc" },
        select: {
          artisan: { select: { slug: true, name: true, approval: true } },
          bid: {
            select: {
              id: true,
              createdAt: true,
              quantity: true,
              unitPrice: true,
              completionDate: true,
              updatedAt: true,
              acceptedQuantity: true,
              deliveredQuantity: true,
              deliveredAt: true,
              cancelledAt: true,
              holds: {
                orderBy: { heldAt: "asc" },
                select: {
                  id: true,
                  amount: true,
                  status: true,
                  heldAt: true,
                  disputedAt: true,
                  disputeNote: true,
                  settledAt: true,
                  settleReason: true,
                },
              },
            },
          },
        },
      },
    },
  });
  // Shares nobody has paid for yet, over the whole order: a workshop sees only
  // its own bid, but it cannot start before every share is paid.
  const unpaid = rows.length
    ? await client.quoteBid.findMany({
        where: {
          ...activeShare,
          holds: { none: { status: { not: "REFUNDED" } } },
          recipient: { requestId: { in: rows.slice(0, 10).map((r) => r.id) } },
        },
        select: { requestId: true, unitPrice: true, acceptedQuantity: true },
      })
    : [];
  return {
    hasNext: rows.length > 10,
    items: rows.slice(0, 10).map(({ replacesId, ...r }) => ({
      ...r,
      // Asks for the cancelled part of another order: no wholesale minimum.
      isReplacement: !!replacesId,
      code: orderCode(r.number),
      createdAt: r.createdAt.toISOString(),
      replacement:
        actor.role === "BUYER" && r.replacement
          ? { id: r.replacement.id, code: orderCode(r.replacement.number) }
          : null,
      mockPaidAt: r.mockPaidAt?.toISOString() ?? null,
      // Everything ever paid, refunds included.
      mockPaidAmount:
        actor.role === "BUYER" ? (r.mockPaidAmount?.toFixed(0) ?? null) : null,
      paid:
        (orderStates as readonly string[]).includes(r.state) &&
        r.state !== "CANCELLED" &&
        !unpaid.some((b) => b.requestId === r.id),
      due:
        actor.role === "BUYER"
          ? unpaid
              .filter((b) => b.requestId === r.id)
              .reduce(
                (sum, b) =>
                  sum +
                  BigInt(b.unitPrice.toFixed(0)) * BigInt(b.acceptedQuantity),
                BigInt(0),
              )
              .toString()
          : "0",
      budget: r.budget?.toString() ?? null,
      // The buyer may choose again only while the chosen workshop is not active.
      canReselect:
        actor.role === "BUYER" &&
        r.state === "BUYER_ACCEPTED" &&
        r.recipients.some(
          ({ artisan, bid }) =>
            !!bid &&
            bid.acceptedQuantity > 0 &&
            !bid.cancelledAt &&
            !canFulfil(artisan.approval),
        ),
      deadline: r.deadline.toISOString(),
      recipients: r.recipients.map(({ artisan, bid }) => ({
        name: artisan.name,
        slug: artisan.slug,
        // Never the level or the reason: only whether it can still be chosen and,
        // for a share already given to it, whether work is on hold (B47).
        acceptingOrders: canTakeOrders(artisan.approval),
        paused:
          actor.role === "BUYER" &&
          artisan.approval === "SUSPENDED" &&
          !!bid &&
          bid.acceptedQuantity > 0 &&
          !bid.cancelledAt,
        bid: bid && {
          ...bid,
          createdAt: bid.createdAt.toISOString(),
          unitPrice: bid.unitPrice.toString(),
          completionDate: bid.completionDate.toISOString(),
          updatedAt: bid.updatedAt.toISOString(),
          deliveredAt: bid.deliveredAt?.toISOString() ?? null,
          cancelledAt: bid.cancelledAt?.toISOString() ?? null,
          holds: bid.holds.map((h) => ({
            ...h,
            amount: h.amount.toFixed(0),
            heldAt: h.heldAt.toISOString(),
            // When the money goes to the workshop by itself (A13).
            autoReleaseAt:
              h.status === "HELD" &&
              !h.disputedAt &&
              bid.deliveredAt &&
              canFulfil(artisan.approval)
                ? autoReleaseAt(h.heldAt, bid.deliveredAt).toISOString()
                : null,
            disputedAt: h.disputedAt?.toISOString() ?? null,
            settledAt: h.settledAt?.toISOString() ?? null,
          })),
        },
      })),
    })),
  };
}
// What a product or workshop page passes on to the new-request form (A25).
// Anything unknown, hidden or not taking orders is simply not filled in.
export async function draftPrefill(
  client: Pick<PrismaClient, "product" | "artisanProfile">,
  raw: { product?: unknown; workshop?: unknown; category?: unknown },
) {
  const key = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
  const product = key.safeParse(raw.product);
  const workshop = key.safeParse(raw.workshop);
  const taking = {
    approval: { in: takingApprovals },
    user: { role: "ARTISAN" as const },
  };
  if (product.success) {
    const found = await client.product.findFirst({
      where: { id: product.data, published: true, artisan: taking },
      select: {
        name: true,
        category: true,
        artisan: { select: { slug: true, name: true } },
      },
    });
    return (
      found && {
        category: found.category,
        description: `Sản phẩm: ${found.name}\n`,
        workshop: found.artisan,
      }
    );
  }
  if (workshop.success) {
    const found = await client.artisanProfile.findFirst({
      where: { slug: workshop.data, ...taking },
      select: { slug: true, name: true },
    });
    return found && { workshop: found };
  }
  const chosen = category.safeParse(raw.category);
  return chosen.success ? { category: chosen.data } : null;
}
export async function createQuote(
  client: PrismaClient,
  user: Actor,
  raw: unknown,
) {
  const buyer = authorize(user, "BUYER");
  const { workshop, ...data } = draft.parse(raw);
  return client.quoteRequest.create({
    data: {
      ...data,
      onlyArtisanId: await directWorkshop(client, workshop ?? null),
      buyerId: buyer.id,
    },
    select: { id: true, state: true, version: true },
  });
}
// A25: the workshop a request is meant for. Checked again when it is sent.
async function directWorkshop(
  client: Pick<PrismaClient, "artisanProfile">,
  slug: string | null,
) {
  if (!slug) return null;
  const found = await client.artisanProfile.findFirst({
    where: {
      slug,
      approval: { in: takingApprovals },
      user: { role: "ARTISAN" },
    },
    select: { id: true },
  });
  if (!found) throw conflict("Xưởng này hiện không nhận yêu cầu.");
  return found.id;
}
// B39: only a draft can be deleted; anything sent is cancelled instead.
export async function deleteDraft(
  client: PrismaClient,
  user: Actor,
  id: string,
) {
  const buyer = authorize(user, "BUYER");
  const { count } = await client.quoteRequest.deleteMany({
    where: { id, buyerId: buyer.id, state: "DRAFT_REQUEST" },
  });
  if (count) return;
  const other = await client.quoteRequest.count({
    where: { id, buyerId: buyer.id },
  });
  throw other
    ? conflict("Chỉ xóa được bản nháp chưa gửi.")
    : new Problem(404, "Không tìm thấy yêu cầu.");
}
export async function changeQuote(
  client: PrismaClient,
  user: Actor,
  id: string,
  raw: unknown,
) {
  const actor = participant(user);
  const cmd = command.parse(raw);
  const buyerAction = [
    "edit",
    "send",
    "accept",
    "split",
    "pay",
    "reselect",
    "cancel",
    "replace",
    "confirm",
    "complain",
  ].includes(cmd.action);
  authorize(
    actor,
    buyerAction ? "BUYER" : "ARTISAN",
    cmd.action === "bid" ? canTakeOrders : canFulfil,
  );
  return client.$transaction(async (tx) => {
    await lockWorkshops(
      tx,
      await workshopsOf(
        tx,
        id,
        cmd,
        buyerAction ? undefined : actor.profile?.id,
      ),
    );
    // All writers acquire the same order lock before inspecting bids or state.
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM "QuoteRequest" WHERE id=${id} FOR UPDATE`,
    );
    const q = await tx.quoteRequest.findUnique({ where: { id } });
    if (!q || (buyerAction && q.buyerId !== actor.id))
      throw new Problem(404, "Không tìm thấy yêu cầu.");
    const artisanId = actor.profile?.id;
    if (!buyerAction) {
      const invite = await tx.quoteRecipient.findFirst({
        where: {
          requestId: id,
          artisanId,
          artisan: {
            approval: {
              in: cmd.action === "bid" ? takingApprovals : fulfilApprovals,
            },
            userId: actor.id,
          },
        },
      });
      if (!invite)
        throw new Problem(403, "Xưởng chưa được mời hoặc chưa được duyệt.");
    }
    // A bid does not depend on the order version (other workshops' bids bump it);
    // it is checked against the workshop's own bid below.
    // Bids and deliveries of different workshops touch different rows.
    if (
      !["bid", "deliver", "confirm", "complain"].includes(cmd.action) &&
      q.version !== cmd.version
    )
      throw conflict("Yêu cầu đã thay đổi. Hãy tải lại để xem báo giá mới.");
    let state = q.state;
    // What is still to be chosen: a cancelled share is not handed to anyone else.
    const cancelledQuantity = async () =>
      (
        await tx.quoteBid.aggregate({
          where: { requestId: id, cancelledAt: { not: null } },
          _sum: { acceptedQuantity: true },
        })
      )._sum.acceptedQuantity ?? 0;
    const openQuantity = async () => q.quantity - (await cancelledQuantity());
    switch (cmd.action) {
      case "edit": {
        if (state !== "DRAFT_REQUEST")
          throw conflict("Chỉ có thể sửa bản nháp.");
        await tx.quoteRequest.update({
          where: { id },
          data: {
            description: cmd.description,
            category: cmd.category,
            quantity: cmd.quantity,
            orderType: cmd.orderType,
            budget: cmd.budget,
            deadline: cmd.deadline,
            // Left out: keep whom the draft is meant for.
            ...(cmd.workshop !== undefined && {
              onlyArtisanId: await directWorkshop(tx, cmd.workshop),
            }),
          },
        });
        break;
      }
      case "send": {
        if (
          state !== "DRAFT_REQUEST" ||
          q.deadline <= new Date() ||
          !q.category
        )
          throw conflict("Bản nháp cần phân loại và hạn giao còn hiệu lực.");
        // FOR SHARE: a workshop being restricted right now is not invited.
        // A request for one workshop goes there whatever its product lines are.
        const matches = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
          SELECT a.id FROM "ArtisanProfile" a
          JOIN "User" u ON u.id = a."userId"
          WHERE a.approval = 'APPROVED' AND u.role = 'ARTISAN'
            AND CASE WHEN ${q.onlyArtisanId}::text IS NOT NULL
              THEN a.id = ${q.onlyArtisanId} ELSE EXISTS (SELECT FROM "Product" p,
                               unnest(array_prepend(p.category, p."extraCategories")) AS c(name)
                        WHERE p."artisanId" = a.id AND p.published
                          AND lower(c.name COLLATE "und-x-icu") = lower(${q.category}::text COLLATE "und-x-icu")) END
          ORDER BY a.id
          FOR SHARE OF a
        `);
        if (!matches.length)
          throw conflict(
            q.onlyArtisanId
              ? "Xưởng này hiện không nhận yêu cầu."
              : "Chưa có xưởng phù hợp với phân loại này.",
          );
        await tx.quoteRecipient.createMany({
          data: matches.map((a) => ({ requestId: id, artisanId: a.id })),
        });
        state = "SENT_TO_ARTISANS";
        break;
      }
      case "bid": {
        if (state !== "SENT_TO_ARTISANS" && state !== "ARTISANS_BIDDING")
          throw conflict("Yêu cầu đã đóng chào giá.");
        if (
          cmd.quantity > q.quantity ||
          cmd.completionDate <= new Date() ||
          cmd.completionDate > q.deadline
        )
          throw new Problem(
            400,
            "Kiểm tra năng lực và ngày hoàn thành so với yêu cầu.",
          );
        const key = { requestId: id, artisanId: artisanId! };
        const own = await tx.quoteBid.findUnique({
          where: { requestId_artisanId: key },
          select: { updatedAt: true },
        });
        // Revising an own bid must start from the latest copy of that bid.
        // Clients that do not send bidUpdatedAt fall back to the order version.
        if (
          own &&
          (cmd.bidUpdatedAt
            ? new Date(cmd.bidUpdatedAt).getTime() !== own.updatedAt.getTime()
            : q.version !== cmd.version)
        )
          throw conflict("Báo giá của xưởng đã thay đổi. Hãy tải lại.");
        const terms = {
          quantity: cmd.quantity,
          unitPrice: cmd.unitPrice,
          completionDate: cmd.completionDate,
        };
        await tx.quoteBid.upsert({
          where: { requestId_artisanId: key },
          create: { ...key, ...terms },
          update: terms,
        });
        state = "ARTISANS_BIDDING";
        break;
      }
      case "pay": {
        if (!["BUYER_ACCEPTED", "IN_PRODUCTION", "DELIVERED"].includes(state))
          throw conflict("Đơn chưa thể thanh toán.");
        const due = await tx.quoteBid.findMany({
          where: {
            requestId: id,
            ...activeShare,
            holds: { none: { status: { not: "REFUNDED" } } },
          },
          include: { artisan: { select: { approval: true } } },
        });
        if (!due.length) throw conflict("Đơn đã thanh toán.");
        if (due.some((b) => b.artisan.approval === "SUSPENDED"))
          throw conflict(
            "Một xưởng trong đơn đang tạm khóa, chưa thể thanh toán.",
          );
        // BigInt, not Decimal arithmetic: decimal.js keeps only 20 significant
        // digits, and price (14 digits) x quantity (10 digits) can have 24.
        const shares = due.map((b) => ({
          bidId: b.id,
          total: BigInt(b.unitPrice.toFixed(0)) * BigInt(b.acceptedQuantity),
        }));
        const total = shares.reduce((sum, s) => sum + s.total, BigInt(0));
        if (total <= BigInt(0))
          throw conflict("Đơn chưa có giá trị thanh toán.");
        await tx.paymentHold.createMany({
          data: shares.map((s) => ({
            bidId: s.bidId,
            amount: new Prisma.Decimal(s.total.toString()),
          })),
        });
        const before = BigInt(q.mockPaidAmount?.toFixed(0) ?? 0);
        await tx.quoteRequest.update({
          where: { id },
          data: {
            mockPaidAt: new Date(),
            mockPaidAmount: new Prisma.Decimal((before + total).toString()),
          },
        });
        break;
      }
      case "accept": {
        if (state !== "ARTISANS_BIDDING")
          throw conflict("Yêu cầu chưa mở hoặc đã chốt.");
        const bid = await tx.quoteBid.findFirst({
          where: {
            id: cmd.bidId,
            requestId: id,
            artisan: { approval: { in: takingApprovals } },
          },
        });
        const open = await openQuantity();
        if (
          !bid ||
          bid.cancelledAt ||
          bid.quantity < open ||
          bid.completionDate <= new Date()
        )
          throw conflict("Báo giá phải còn hiệu lực và đủ số lượng.");
        await tx.quoteBid.update({
          where: { id: bid.id },
          data: { acceptedQuantity: open },
        });
        state = "BUYER_ACCEPTED";
        break;
      }
      // B.1: split the order among several workshops; quantities add up to the order.
      case "split": {
        if (state !== "ARTISANS_BIDDING")
          throw conflict("Yêu cầu chưa mở hoặc đã chốt.");
        const total = cmd.allocations.reduce((s, a) => s + a.quantity, 0);
        const open = await openQuantity();
        if (total !== open)
          throw new Problem(
            400,
            `Tổng số lượng phân bổ (${total}) phải bằng số lượng đơn (${open}).`,
          );
        const bids = await tx.quoteBid.findMany({
          where: {
            id: { in: cmd.allocations.map((a) => a.bidId) },
            requestId: id,
            cancelledAt: null,
            artisan: { approval: { in: takingApprovals } },
          },
        });
        if (bids.length !== cmd.allocations.length)
          throw conflict("Có báo giá không còn hiệu lực.");
        for (const a of cmd.allocations) {
          const bid = bids.find((b) => b.id === a.bidId)!;
          if (a.quantity > bid.quantity || bid.completionDate <= new Date())
            throw conflict(
              "Phần phân bổ vượt năng lực hoặc báo giá hết hiệu lực.",
            );
          await tx.quoteBid.update({
            where: { id: bid.id },
            data: { acceptedQuantity: a.quantity },
          });
        }
        state = "BUYER_ACCEPTED";
        break;
      }
      // Đ-3: the chosen workshop was suspended before production started, so the
      // buyer may open the order to bids again. Other bids stay as they were.
      case "reselect": {
        if (state !== "BUYER_ACCEPTED")
          throw conflict(
            "Chỉ chọn lại xưởng khi đơn đã chốt nhưng chưa sản xuất.",
          );
        const chosen = await tx.quoteBid.findMany({
          where: { requestId: id, ...activeShare },
          select: { id: true, artisan: { select: { approval: true } } },
        });
        if (
          !chosen.length ||
          chosen.every((b) => canFulfil(b.artisan.approval))
        )
          throw conflict("Xưởng đã chốt vẫn đang hoạt động.");
        const ids = chosen.map((b) => b.id);
        // Money already held goes back in full before the order reopens.
        await tx.paymentHold.updateMany({
          where: { bidId: { in: ids }, status: "HELD" },
          data: {
            status: "REFUNDED",
            settledAt: new Date(),
            settledById: actor.id,
            settleReason: "Người mua chọn lại xưởng",
          },
        });
        await tx.quoteBid.updateMany({
          where: { id: { in: ids } },
          data: { acceptedQuantity: 0 },
        });
        state = "ARTISANS_BIDDING";
        break;
      }
      // B39: with no money held or paid out, nothing is owed to anyone. A choice
      // made by mistake is undone this way. "pay" takes the same order lock.
      case "cancel": {
        if (state === "BUYER_ACCEPTED") {
          const money = await tx.paymentHold.count({
            where: { bid: { requestId: id }, status: { not: "REFUNDED" } },
          });
          if (money)
            throw conflict("Đơn đã thanh toán nên không hủy được nữa.");
          await tx.quoteBid.updateMany({
            where: { requestId: id, ...activeShare },
            data: { acceptedQuantity: 0 },
          });
        } else if (!(openStates as readonly string[]).includes(state))
          throw conflict(
            "Không hủy được đơn đã sản xuất, đã giao hoặc đã hủy.",
          );
        state = "CANCELLED";
        break;
      }
      // B40: ask again, once, for what was cancelled and refunded.
      case "replace": {
        const quantity = await cancelledQuantity();
        if (!quantity || (openStates as readonly string[]).includes(state))
          throw conflict("Đơn này không có phần nào bị thiếu.");
        if (await tx.quoteRequest.count({ where: { replacesId: id } }))
          throw conflict("Đã tạo yêu cầu cho phần thiếu của đơn này.");
        const soon = new Date(Date.now() + REPLACE_DAYS * 864e5);
        await tx.quoteRequest.create({
          data: {
            buyerId: q.buyerId,
            replacesId: id,
            category: q.category,
            description: q.description,
            orderType: q.orderType,
            quantity,
            deadline: q.deadline > soon ? q.deadline : soon,
          },
        });
        break;
      }
      case "start":
      case "deliver": {
        const bid = await tx.quoteBid.findFirst({
          where: { requestId: id, artisanId, ...activeShare },
        });
        if (!bid)
          throw new Problem(
            403,
            "Chỉ xưởng được chọn có thể cập nhật tiến độ.",
          );
        if (cmd.action === "start") {
          if (state !== "BUYER_ACCEPTED")
            throw conflict("Đơn chưa sẵn sàng sản xuất.");
          const unpaid = await tx.quoteBid.count({
            where: {
              requestId: id,
              ...activeShare,
              holds: { none: { status: { not: "REFUNDED" } } },
            },
          });
          if (unpaid)
            throw conflict("Người mua chưa thanh toán nên chưa thể sản xuất.");
          // A shared order with a suspended workshop must stay reselectable.
          const locked = await tx.quoteBid.count({
            where: {
              requestId: id,
              ...activeShare,
              artisan: { approval: { notIn: fulfilApprovals } },
            },
          });
          if (locked)
            throw conflict(
              "Một xưởng cùng nhận đơn đang bị khóa. Chờ người mua chọn lại xưởng.",
            );
          state = "IN_PRODUCTION";
        } else {
          if (
            state !== "IN_PRODUCTION" ||
            bid.deliveredQuantity === bid.acceptedQuantity
          )
            throw conflict("Đơn chưa sẵn sàng giao.");
          await tx.quoteBid.update({
            where: { id: bid.id },
            data: {
              producedQuantity: bid.acceptedQuantity,
              deliveredQuantity: bid.acceptedQuantity,
              deliveredAt: new Date(),
            },
          });
          const remaining = await tx.quoteBid.count({
            where: {
              requestId: id,
              ...activeShare,
              deliveredQuantity: { lt: tx.quoteBid.fields.acceptedQuantity },
            },
          });
          if (!remaining) state = "DELIVERED";
        }
        break;
      }
      // The buyer ends a delivered share's payment, or says the goods never came:
      // after the workshop reports delivery, or once its own promised date has passed.
      case "confirm":
      case "complain": {
        const bid = await tx.quoteBid.findFirst({
          where: { id: cmd.bidId, requestId: id, acceptedQuantity: { gt: 0 } },
          include: {
            artisan: { select: { approval: true } },
            holds: { where: { status: "HELD" } },
          },
        });
        if (!bid) throw new Problem(404, "Không tìm thấy phần đơn này.");
        const [hold] = bid.holds;
        const delivered = bid.deliveredQuantity === bid.acceptedQuantity;
        const late =
          cmd.action === "complain" && bid.completionDate < new Date();
        if (!hold || !(delivered || late))
          throw conflict(
            cmd.action === "complain"
              ? "Chỉ báo chưa nhận hàng khi xưởng đã báo giao hoặc đã quá ngày hoàn thành đã hẹn."
              : "Phần này không có khoản tiền đang chờ xác nhận.",
          );
        if (cmd.action === "complain") {
          if (hold.disputedAt) throw conflict("Đã gửi khiếu nại cho phần này.");
          await tx.paymentHold.update({
            where: { id: hold.id },
            data: { disputedAt: new Date(), disputeNote: cmd.note },
          });
          break;
        }
        if (bid.artisan.approval === "SUSPENDED")
          throw conflict("Xưởng đang tạm khóa nên tiền được giữ nguyên.");
        await tx.paymentHold.update({
          where: { id: hold.id, status: "HELD" },
          data: {
            status: "RELEASED",
            settledAt: new Date(),
            settledById: actor.id,
            settleReason: "Người mua xác nhận đã nhận hàng",
          },
        });
        break;
      }
    }
    return tx.quoteRequest.update({
      where: { id },
      data: { state, version: { increment: 1 } },
      select: { id: true, state: true, version: true },
    });
  });
}

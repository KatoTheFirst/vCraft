import {
  Prisma,
  type PrismaClient,
  type Role,
  type Approval,
  type QuoteState,
} from "@prisma/client";
import { Problem } from "../lib/endpoint";
import { authorize } from "../lib/policy";
import {
  canFulfil,
  canTakeOrders,
  fulfilApprovals,
  takingApprovals,
} from "../lib/workshop-access";
import { command, draft } from "../validations/quotation";
import { orderStates } from "../lib/quote-states";
type Actor = {
  id: string;
  role: Role;
  profile: { id: string; approval: Approval } | null;
} | null;
const conflict = (message: string) => new Problem(409, message);
function participant(user: Actor) {
  return authorize(
    user,
    user?.role === "ARTISAN" ? "ARTISAN" : "BUYER",
    canFulfil,
  );
}
// Lock order, everywhere: workshop rows first (by id), then the order row. A
// moderation change locks its workshop row, so it cannot slip in between the
// approval check below and the commit, and the two can never deadlock.
async function lockWorkshops(tx: Prisma.TransactionClient, ids: string[]) {
  if (ids.length)
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM "ArtisanProfile" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE`,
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
    cmd.action === "accept"
      ? [cmd.bidId]
      : cmd.action === "split"
        ? cmd.allocations.map((a) => a.bidId)
        : [];
  const chosen =
    bidIds.length || cmd.action === "start"
      ? await tx.quoteBid.findMany({
          where: {
            requestId: id,
            ...(bidIds.length
              ? { id: { in: bidIds } }
              : { acceptedQuantity: { gt: 0 } }),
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
  only: { id?: string; states?: readonly QuoteState[] } = {},
) {
  const actor = participant(user);
  const scope =
    actor.role === "ARTISAN" ? { artisanId: actor.profile!.id } : undefined;
  const rows = await client.quoteRequest.findMany({
    where: {
      ...(scope ? { recipients: { some: scope } } : { buyerId: actor.id }),
      // Narrows the caller's own list only; it cannot widen it.
      ...(only.id && { id: only.id }),
      ...(only.states && { state: { in: [...only.states] } }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 10,
    take: 11,
    select: {
      id: true,
      mockPaidAt: true,
      mockPaidAmount: true,
      description: true,
      category: true,
      quantity: true,
      budget: true,
      deadline: true,
      state: true,
      version: true,
      recipients: {
        where: scope,
        orderBy: { artisanId: "asc" },
        select: {
          artisan: { select: { name: true, approval: true } },
          bid: {
            select: {
              id: true,
              quantity: true,
              unitPrice: true,
              completionDate: true,
              updatedAt: true,
              acceptedQuantity: true,
              deliveredQuantity: true,
            },
          },
        },
      },
    },
  });
  return {
    hasNext: rows.length > 10,
    items: rows.slice(0, 10).map((r) => ({
      ...r,
      mockPaidAt: r.mockPaidAt?.toISOString() ?? null,
      mockPaidAmount:
        actor.role === "BUYER" ? (r.mockPaidAmount?.toFixed(0) ?? null) : null,
      budget: r.budget?.toString() ?? null,
      // The buyer may choose again only while the chosen workshop is not active.
      canReselect:
        actor.role === "BUYER" &&
        r.state === "BUYER_ACCEPTED" &&
        !r.mockPaidAt &&
        r.recipients.some(
          ({ artisan, bid }) =>
            (bid?.acceptedQuantity ?? 0) > 0 && !canFulfil(artisan.approval),
        ),
      deadline: r.deadline.toISOString(),
      recipients: r.recipients.map(({ artisan, bid }) => ({
        name: artisan.name,
        // Never the level or the reason: only whether it can still be chosen.
        acceptingOrders: canTakeOrders(artisan.approval),
        bid: bid && {
          ...bid,
          unitPrice: bid.unitPrice.toString(),
          completionDate: bid.completionDate.toISOString(),
          updatedAt: bid.updatedAt.toISOString(),
        },
      })),
    })),
  };
}
export const ADMIN_ORDERS_PAGE = 20;
// B.1: the admin follows chosen orders and each workshop's share, read only.
export async function adminOrders(
  client: Pick<PrismaClient, "quoteRequest">,
  user: Actor,
  page: number,
) {
  authorize(user, "ADMIN");
  const rows = await client.quoteRequest.findMany({
    where: { state: { in: [...orderStates] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * ADMIN_ORDERS_PAGE,
    take: ADMIN_ORDERS_PAGE + 1,
    select: {
      id: true,
      description: true,
      category: true,
      quantity: true,
      deadline: true,
      state: true,
      mockPaidAt: true,
      buyer: { select: { name: true } },
      recipients: {
        where: { bid: { is: { acceptedQuantity: { gt: 0 } } } },
        orderBy: { artisanId: "asc" },
        select: {
          artisan: { select: { name: true, approval: true } },
          bid: {
            select: { acceptedQuantity: true, deliveredQuantity: true },
          },
        },
      },
    },
  });
  return {
    hasNext: rows.length > ADMIN_ORDERS_PAGE,
    items: rows.slice(0, ADMIN_ORDERS_PAGE),
  };
}
export async function createQuote(
  client: PrismaClient,
  user: Actor,
  raw: unknown,
) {
  const buyer = authorize(user, "BUYER");
  const data = draft.parse(raw);
  return client.quoteRequest.create({
    data: { ...data, buyerId: buyer.id },
    select: { id: true, state: true, version: true },
  });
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
            approval:
              {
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
      cmd.action !== "bid" &&
      cmd.action !== "deliver" &&
      q.version !== cmd.version
    )
      throw conflict("Yêu cầu đã thay đổi. Hãy tải lại để xem báo giá mới.");
    let state = q.state;
    switch (cmd.action) {
      case "edit": {
        if (state !== "DRAFT_REQUEST")
          throw conflict("Chỉ có thể sửa bản nháp.");
        await tx.quoteRequest.update({
          where: { id },
          data: draft.parse({
            description: cmd.description,
            category: cmd.category,
            quantity: cmd.quantity,
            budget: cmd.budget,
            deadline: cmd.deadline.toISOString(),
          }),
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
        const matches = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
          SELECT a.id FROM "ArtisanProfile" a
          JOIN "User" u ON u.id = a."userId"
          WHERE a.approval = 'APPROVED' AND u.role = 'ARTISAN'
            AND EXISTS (SELECT FROM "Product" p,
                               unnest(array_prepend(p.category, p."extraCategories")) AS c(name)
                        WHERE p."artisanId" = a.id AND p.published
                          AND lower(c.name COLLATE "und-x-icu") = lower(${q.category}::text COLLATE "und-x-icu"))
          ORDER BY a.id
          FOR SHARE OF a
        `);
        if (!matches.length)
          throw conflict("Chưa có xưởng phù hợp với phân loại này.");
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
        if (
          !["BUYER_ACCEPTED", "IN_PRODUCTION", "DELIVERED"].includes(state) ||
          q.mockPaidAt
        )
          throw conflict("Đơn chưa thể thanh toán hoặc đã thanh toán.");
        const bids = await tx.quoteBid.findMany({
          where: { requestId: id, acceptedQuantity: { gt: 0 } },
        });
        // BigInt, not Decimal arithmetic: decimal.js keeps only 20 significant
        // digits, and price (14 digits) x quantity (10 digits) can have 24.
        const total = bids.reduce(
          (sum, b) =>
            sum + BigInt(b.unitPrice.toFixed(0)) * BigInt(b.acceptedQuantity),
          BigInt(0),
        );
        if (total <= BigInt(0))
          throw conflict("Đơn chưa có giá trị thanh toán.");
        const amount = new Prisma.Decimal(total.toString());
        await tx.quoteRequest.update({
          where: { id },
          data: { mockPaidAt: new Date(), mockPaidAmount: amount },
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
        if (
          !bid ||
          bid.quantity < q.quantity ||
          bid.completionDate <= new Date()
        )
          throw conflict("Báo giá phải còn hiệu lực và đủ số lượng.");
        await tx.quoteBid.update({
          where: { id: bid.id },
          data: { acceptedQuantity: q.quantity },
        });
        state = "BUYER_ACCEPTED";
        break;
      }
      // B.1: split the order among several workshops; quantities add up to the order.
      case "split": {
        if (state !== "ARTISANS_BIDDING")
          throw conflict("Yêu cầu chưa mở hoặc đã chốt.");
        const total = cmd.allocations.reduce((s, a) => s + a.quantity, 0);
        if (total !== q.quantity)
          throw new Problem(
            400,
            `Tổng số lượng phân bổ (${total}) phải bằng số lượng đơn (${q.quantity}).`,
          );
        const bids = await tx.quoteBid.findMany({
          where: {
            id: { in: cmd.allocations.map((a) => a.bidId) },
            requestId: id,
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
        if (q.mockPaidAt)
          throw conflict(
            "Đơn đã thanh toán mô phỏng nên không thể chọn lại xưởng.",
          );
        const chosen = await tx.quoteBid.findMany({
          where: { requestId: id, acceptedQuantity: { gt: 0 } },
          select: { artisan: { select: { approval: true } } },
        });
        if (
          !chosen.length ||
          chosen.every((b) => canFulfil(b.artisan.approval))
        )
          throw conflict("Xưởng đã chốt vẫn đang hoạt động.");
        await tx.quoteBid.updateMany({
          where: { requestId: id, acceptedQuantity: { gt: 0 } },
          data: { acceptedQuantity: 0 },
        });
        state = "ARTISANS_BIDDING";
        break;
      }
      case "start":
      case "deliver": {
        const bid = await tx.quoteBid.findFirst({
          where: { requestId: id, artisanId, acceptedQuantity: { gt: 0 } },
        });
        if (!bid)
          throw new Problem(
            403,
            "Chỉ xưởng được chọn có thể cập nhật tiến độ.",
          );
        if (cmd.action === "start") {
          if (state !== "BUYER_ACCEPTED")
            throw conflict("Đơn chưa sẵn sàng sản xuất.");
          // A shared order with a suspended workshop must stay reselectable.
          // A paid one cannot be reselected, so the others keep producing.
          const locked =
            !q.mockPaidAt &&
            (await tx.quoteBid.count({
              where: {
                requestId: id,
                acceptedQuantity: { gt: 0 },
                artisan: { approval: { notIn: fulfilApprovals } },
              },
            }));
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
            },
          });
          const remaining = await tx.quoteBid.count({
            where: {
              requestId: id,
              acceptedQuantity: { gt: 0 },
              deliveredQuantity: { lt: tx.quoteBid.fields.acceptedQuantity },
            },
          });
          if (!remaining) state = "DELIVERED";
        }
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

// What the admin sees and may do with wholesale requests: search, follow, and
// invite more workshops. Choosing workshops stays with the buyer.
import { Prisma, type PrismaClient } from "@prisma/client";
import { Problem } from "@/backend/lib/endpoint";
import { orderCode, parseOrderCode } from "@/shared/lib/format";
import { matches } from "@/shared/lib/plain";
import { authorize } from "@/backend/lib/policy";
import { openStates, sentStates } from "@/shared/lib/quote-states";
import { takingApprovals } from "@/shared/lib/workshop-access";
import {
  invitation,
  type AdminOrderQuery,
} from "@/shared/validations/quotation";
import { activeShare, lockWorkshops } from "./escrow";
type Actor = Parameters<typeof authorize>[0];
export const ADMIN_ORDERS_PAGE = 20;

// Open to every workshop, not expired, and the valid offers together are still
// too few (A31). A request for one workshop is that buyer's own choice.
// shortcut: ids of all short requests at once; page in SQL if there are thousands.
async function shortRequests(
  client: Pick<PrismaClient, "$queryRaw">,
  now: Date,
) {
  const rows = await client.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT q."id" FROM "QuoteRequest" q
    LEFT JOIN "QuoteBid" b ON b."requestId" = q."id"
    LEFT JOIN "ArtisanProfile" a ON a."id" = b."artisanId"
    WHERE q."state" IN ('SENT_TO_ARTISANS', 'ARTISANS_BIDDING')
      AND q."onlyArtisanId" IS NULL AND q."deadline" > ${now}
    GROUP BY q."id"
    HAVING q."quantity"
      - COALESCE(SUM(b."acceptedQuantity") FILTER (WHERE b."cancelledAt" IS NOT NULL), 0)
      > COALESCE(SUM(b."quantity") FILTER (WHERE b."cancelledAt" IS NULL
          AND b."completionDate" > ${now} AND a."approval" = 'APPROVED'), 0)`);
  return rows.map((r) => r.id);
}

export async function adminOrders(
  client: Pick<PrismaClient, "quoteRequest" | "quoteBid" | "$queryRaw">,
  user: Actor,
  { q, filter, state, min, max, page }: AdminOrderQuery,
  now = new Date(),
) {
  authorize(user, "ADMIN");
  const held: Prisma.QuoteBidWhereInput | undefined =
    filter === "disputed"
      ? { holds: { some: { status: "HELD", disputedAt: { not: null } } } }
      : filter === "waiting"
        ? {
            ...activeShare,
            deliveredQuantity: {
              equals: client.quoteBid.fields.acceptedQuantity,
            },
            holds: { some: { status: "HELD", disputedAt: null } },
          }
        : undefined;
  const number = parseOrderCode(q);
  const rows = await client.quoteRequest.findMany({
    where: {
      state: state ?? { in: [...sentStates] },
      quantity: { gte: min, lte: max },
      ...(held && { recipients: { some: { bid: { is: held } } } }),
      ...(filter === "short" && {
        id: { in: await shortRequests(client, now) },
      }),
      ...(q && {
        OR: [
          ...(number ? [{ number }] : []),
          { buyer: matches(q) },
          { recipients: { some: { artisan: matches(q) } } },
        ],
      }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * ADMIN_ORDERS_PAGE,
    take: ADMIN_ORDERS_PAGE + 1,
    select: {
      id: true,
      number: true,
      description: true,
      category: true,
      orderType: true,
      quantity: true,
      deadline: true,
      state: true,
      onlyArtisan: { select: { name: true } },
      buyer: { select: { name: true } },
      recipients: {
        orderBy: { artisanId: "asc" },
        select: {
          artisan: { select: { id: true, name: true, approval: true } },
          bid: {
            select: {
              quantity: true,
              acceptedQuantity: true,
              completionDate: true,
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
                  settleReason: true,
                },
              },
            },
          },
        },
      },
    },
  });
  return {
    hasNext: rows.length > ADMIN_ORDERS_PAGE,
    items: rows
      .slice(0, ADMIN_ORDERS_PAGE)
      .map(({ recipients, number, ...r }) => ({
        ...r,
        code: orderCode(number),
        invited: recipients.map((x) => x.artisan.id),
        // How many pieces the valid offers cover together.
        offered: recipients.reduce(
          (sum, { artisan, bid }) =>
            bid &&
            !bid.cancelledAt &&
            bid.completionDate > now &&
            takingApprovals.includes(artisan.approval)
              ? sum + bid.quantity
              : sum,
          0,
        ),
        missing: recipients.reduce(
          (sum, { bid }) => sum + (bid?.cancelledAt ? bid.acceptedQuantity : 0),
          0,
        ),
        // Also a share taken back by reselect: its refund must stay on screen.
        recipients: recipients.flatMap(({ artisan, bid }) =>
          bid && (bid.acceptedQuantity > 0 || bid.holds.length)
            ? [{ artisan, bid }]
            : [],
        ),
      })),
  };
}

// Workshops an admin may still invite, for the picker.
export function invitableWorkshops(
  client: Pick<PrismaClient, "artisanProfile">,
  user: Actor,
) {
  authorize(user, "ADMIN");
  return client.artisanProfile.findMany({
    where: {
      approval: { in: takingApprovals },
      user: { role: "ARTISAN" },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  });
}

// A31: ask more approved workshops, of any category, to bid on an open request.
export async function inviteWorkshops(
  client: PrismaClient,
  user: Actor,
  id: string,
  raw: unknown,
) {
  authorize(user, "ADMIN");
  const { artisanIds } = invitation.parse(raw);
  const ids = [...new Set(artisanIds)];
  return client.$transaction(async (tx) => {
    await lockWorkshops(tx, ids);
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM "QuoteRequest" WHERE id=${id} FOR UPDATE`,
    );
    const q = await tx.quoteRequest.findUnique({ where: { id } });
    if (!q || q.state === "DRAFT_REQUEST")
      throw new Problem(404, "Không tìm thấy yêu cầu.");
    if (!(openStates as readonly string[]).includes(q.state))
      throw new Problem(409, "Yêu cầu đã đóng chào giá.");
    if (q.onlyArtisanId)
      throw new Problem(409, "Khách chỉ gửi yêu cầu này cho một xưởng.");
    const allowed = await tx.artisanProfile.count({
      where: {
        id: { in: ids },
        approval: { in: takingApprovals },
        user: { role: "ARTISAN" },
      },
    });
    if (allowed !== ids.length)
      throw new Problem(409, "Có xưởng hiện không nhận đơn. Hãy tải lại.");
    const { count } = await tx.quoteRecipient.createMany({
      data: ids.map((artisanId) => ({ requestId: id, artisanId })),
      skipDuplicates: true,
    });
    if (!count) throw new Problem(409, "Các xưởng này đã được mời.");
    return { invited: count };
  });
}

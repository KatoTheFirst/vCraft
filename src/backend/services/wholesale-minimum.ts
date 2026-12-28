import type { PrismaClient, Role } from "@prisma/client";
import { Problem } from "@/backend/lib/endpoint";
import {
  belowMinimum,
  orderTypes,
  type OrderType,
} from "@/shared/lib/order-limits";

// The minimum of a wholesale request, checked where requests come in from
// outside (the routes), for a buyer creating one or editing their own draft.
// Anything else wrong with the body is left to the service, which answers it.
export async function checkWholesaleMinimum(
  client: Pick<PrismaClient, "quoteRequest">,
  user: { id: string; role: Role } | null,
  raw: unknown,
  draftId?: string,
) {
  if (user?.role !== "BUYER" || !raw || typeof raw !== "object") return;
  const { quantity, orderType, action, version } = raw as Record<
    string,
    unknown
  >;
  if (draftId !== undefined && action !== "edit") return;
  if (!Number.isInteger(quantity) || (quantity as number) < 1) return;
  let type = orderTypes.find((t) => t === orderType);
  if (draftId !== undefined) {
    const current = await client.quoteRequest.findFirst({
      where: { id: draftId, buyerId: user.id, state: "DRAFT_REQUEST" },
      select: { replacesId: true, orderType: true, version: true },
    });
    // Not theirs or no longer a draft: the service says so. A request for the
    // cancelled part of an order asks for exactly what is missing.
    if (!current || current.replacesId) return;
    // The kind was read from this version; an edit of another one could slip
    // under the minimum of a change made in between.
    if (version !== current.version)
      throw new Problem(
        409,
        "Yêu cầu đã thay đổi. Hãy tải lại để xem báo giá mới.",
      );
    type ??= (current.orderType as OrderType | null) ?? undefined;
  }
  const message = belowMinimum(quantity as number, type);
  if (message) throw new Problem(400, message);
}

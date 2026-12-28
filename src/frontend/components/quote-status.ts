// What an order is called and how far it is, for the buyer and for a workshop.
import type { listQuotes } from "@/backend/services/quotations";
import { orderLabel, orderStates } from "@/shared/lib/quote-states";
export type Quote = Awaited<ReturnType<typeof listQuotes>>["items"][number];
export type Bid = NonNullable<Quote["recipients"][number]["bid"]>;
const isOrder = (q: Pick<Quote, "state">) =>
  (orderStates as readonly string[]).includes(q.state);
export const isOpen = (q: Pick<Quote, "state">) =>
  q.state === "SENT_TO_ARTISANS" || q.state === "ARTISANS_BIDDING";
// Shares cancelled with a refund; the buyer may ask for them again elsewhere.
export const missingQuantity = (q: Pick<Quote, "recipients">) =>
  q.recipients.reduce(
    (sum, r) => sum + (r.bid?.cancelledAt ? r.bid.acceptedQuantity : 0),
    0,
  );
// A workshop that was not chosen must not read "Đã chốt xưởng" as if it won.
export function statusLabel(
  q: Pick<Quote, "state" | "recipients" | "paid">,
  buyer: boolean,
) {
  const bids = q.recipients.flatMap((r) => (r.bid ? [r.bid] : []));
  if (!buyer && isOrder(q) && !bids.some((b) => b.acceptedQuantity > 0))
    return q.state === "CANCELLED" ? "Yêu cầu đã hủy" : "Đã chốt xưởng khác";
  if (!buyer && isOrder(q) && bids.every((b) => b.cancelledAt))
    return "Phần của xưởng đã hủy";
  if (
    q.state === "DELIVERED" &&
    bids.some((b) => b.holds.some((h) => h.status === "HELD" && h.disputedAt))
  )
    return "Có khiếu nại, chờ BQL xử lý";
  return orderLabel(
    q.state,
    q.paid,
    bids.some((b) => b.holds.some((h) => h.status === "HELD")),
    bids.some((b) => b.cancelledAt),
  );
}
export const steps = [
  "Đã gửi",
  "Đang chào giá",
  "Đã chốt",
  "Đang sản xuất",
  "Đã giao",
  "Hoàn tất",
] as const;
// Index in `steps`; undefined when the order is not on that path.
export function currentStep(
  q: Pick<Quote, "state" | "recipients" | "paid">,
): number | undefined {
  switch (q.state) {
    case "SENT_TO_ARTISANS":
      return 0;
    case "ARTISANS_BIDDING":
      return 1;
    case "BUYER_ACCEPTED":
      return 2;
    case "IN_PRODUCTION":
      return 3;
    case "DELIVERED":
      return statusLabel(q, true).startsWith("Hoàn tất") ? 5 : 4;
    default:
      return undefined;
  }
}

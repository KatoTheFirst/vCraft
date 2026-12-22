export const quoteStateLabels = {
  DRAFT_REQUEST: "Bản nháp",
  SENT_TO_ARTISANS: "Đã gửi tới xưởng",
  ARTISANS_BIDDING: "Đang chào giá",
  BUYER_ACCEPTED: "Đã chốt xưởng",
  IN_PRODUCTION: "Đang sản xuất",
  DELIVERED: "Đã giao hàng",
  CANCELLED: "Đã hủy",
} as const;
export const orderStates = [
  "BUYER_ACCEPTED",
  "IN_PRODUCTION",
  "DELIVERED",
  "CANCELLED",
] as const;
// DELIVERED splits into what the buyer still has to do.
export function orderLabel(
  state: keyof typeof quoteStateLabels,
  paid: boolean,
  holding: boolean,
) {
  if (state !== "DELIVERED") return quoteStateLabels[state];
  if (!paid) return "Đã giao, chờ thanh toán";
  return holding ? "Đã giao, chờ xác nhận" : "Hoàn tất";
}
// Month keys "YYYY-MM" in Vietnam time, oldest first, ending with `now`'s month.
export function recentMonths(now: Date, count: number) {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - count + 1 + i, 1))
      .toISOString()
      .slice(0, 7),
  );
}
export const monthOf = (d: Date) =>
  new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 7);

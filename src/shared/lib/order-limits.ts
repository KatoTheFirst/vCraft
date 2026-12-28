// How many pieces go to retail, and the fewest a wholesale request may ask for.
export const RETAIL_MAX = 9;
export const WHOLESALE_MIN = { READY: 10, CUSTOM: 30 } as const;
export type OrderType = keyof typeof WHOLESALE_MIN;
export const orderTypes = Object.keys(WHOLESALE_MIN) as OrderType[];
export const orderTypeLabels: Record<OrderType, string> = {
  READY: "Hàng có sẵn hoặc trộn mẫu",
  CUSTOM: "Làm theo yêu cầu hoặc in logo",
};
export const minimumHint = (type: OrderType) =>
  `${orderTypeLabels[type]}: đặt từ ${WHOLESALE_MIN[type]} chiếc.`;
// Empty when the quantity is enough. No type given counts as ready goods.
export const belowMinimum = (quantity: number, type?: OrderType | null) =>
  quantity < WHOLESALE_MIN[type ?? "READY"] ? minimumHint(type ?? "READY") : "";

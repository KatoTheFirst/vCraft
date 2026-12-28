// Shared by the retail pages and forms. Pure, so it runs on both sides.
export const retailStateLabels = {
  PLACED: "Đã đặt",
  SHIPPING: "Đang giao",
  RECEIVED: "Đã nhận",
  CANCELLED: "Đã hủy",
} as const;
export const retailCode = (number: number) =>
  "ML-" + String(number).padStart(6, "0");
// The most different products one cart holds.
export const CART_MAX = 50;
export type CartProduct =
  | { id: string; available: false; name?: undefined }
  | {
      id: string;
      available: boolean;
      name: string;
      // Whole VND as a string.
      price: string;
      image: string | null;
      workshop: { slug: string; name: string };
    };

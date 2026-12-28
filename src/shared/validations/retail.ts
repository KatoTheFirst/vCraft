import { z } from "zod";
import { registration } from "./auth";
import { RETAIL_MAX } from "@/shared/lib/order-limits";
import { CART_MAX, retailStateLabels } from "@/shared/lib/retail";
import { pageNumber } from "./quotation";

export const productId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
export const delivery = z.object({
  recipientName: z
    .string()
    .trim()
    .min(2, "Ghi tên người nhận.")
    .max(100)
    // Not only invisible characters.
    .regex(/\p{L}/u, "Ghi tên người nhận."),
  phone: registration.shape.phone,
  address: z
    .string()
    .trim()
    .min(10, "Ghi địa chỉ đầy đủ: số nhà, đường, xã, tỉnh.")
    .max(300, "Địa chỉ tối đa 300 ký tự.")
    .regex(/\p{L}/u, "Ghi địa chỉ đầy đủ: số nhà, đường, xã, tỉnh."),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự."),
});
export const checkout = delivery
  .extend({
    key: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
    buyerId: productId.optional(),
    items: z
      .array(
        z
          .object({
            productId,
            quantity: z.number().int().min(1).max(RETAIL_MAX),
            // The price the buyer saw; a different one now is refused.
            price: z.string().regex(/^\d{1,14}$/),
          })
          .strict(),
      )
      .min(1)
      .max(CART_MAX)
      .refine((a) => new Set(a.map((i) => i.productId)).size === a.length, {
        message: "Mỗi sản phẩm chỉ ghi một dòng.",
      }),
  })
  .strict();
export const adminRetailQuery = z.object({
  page: pageNumber.catch(1),
  state: z
    .enum(Object.keys(retailStateLabels) as (keyof typeof retailStateLabels)[])
    .optional()
    .catch(undefined),
});
export const retailCommand = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["cancel", "receive", "ship"]) }).strict(),
  z
    .object({
      action: z.literal("reject"),
      reason: z
        .string()
        .trim()
        .min(5, "Ghi lý do từ chối ít nhất 5 ký tự.")
        .max(500, "Lý do tối đa 500 ký tự."),
    })
    .strict(),
]);

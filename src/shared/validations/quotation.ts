import { z } from "zod";
import { category } from "./production";
import { sentStates } from "@/shared/lib/quote-states";
import { orderTypes } from "@/shared/lib/order-limits";
const count = z.number().int().positive().max(2147483647);
const date = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
const vnDay = (d: Date) => Math.floor((d.getTime() + 7 * 36e5) / 864e5);
export const DEADLINE_MESSAGE = "Hạn giao phải sau hôm nay.";
export const draft = z
  .object({
    category,
    description: z.string().trim().min(1).max(5000),
    quantity: count,
    budget: z.number().int().positive().safe().nullable(),
    // Counted in Vietnam days, whatever the server's timezone.
    deadline: date.refine(
      (d) => vnDay(d) > vnDay(new Date()),
      DEADLINE_MESSAGE,
    ),
    // A25: the slug of the only workshop to ask; null asks every matching one.
    workshop: z.string().max(100).nullable().optional(),
    // Its minimum quantity is checked by the routes (services/wholesale-minimum).
    orderType: z.enum(orderTypes).nullable().optional(),
  })
  .strict();
const version = z.number().int().nonnegative();
export const command = z.discriminatedUnion("action", [
  draft.extend({ action: z.literal("edit"), version }),
  z
    .object({
      action: z.enum(["send", "pay", "reselect", "cancel", "replace"]),
      version,
    })
    .strict(),
  z
    .object({
      action: z.literal("bid"),
      unitPrice: z.number().int().positive().max(99999999999999),
      quantity: count,
      completionDate: date,
      version,
      // updatedAt of the workshop's own earlier bid, when it is revising it.
      bidUpdatedAt: z.iso.datetime({ offset: true }).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("accept"),
      bidId: z.string().min(1).max(160),
      version,
    })
    .strict(),
  z
    .object({
      action: z.literal("split"),
      // B.1: share one large order among several bidding workshops.
      allocations: z
        .array(
          z
            .object({ bidId: z.string().min(1).max(160), quantity: count })
            .strict(),
        )
        .min(2)
        .max(20)
        .refine((a) => new Set(a.map((x) => x.bidId)).size === a.length, {
          message: "Mỗi chào giá chỉ được phân bổ một lần.",
        }),
      version,
    })
    .strict(),
  z.object({ action: z.enum(["start", "deliver"]), version }).strict(),
  z
    .object({
      action: z.literal("confirm"),
      bidId: z.string().min(1).max(160),
      version,
    })
    .strict(),
  z
    .object({
      action: z.literal("complain"),
      bidId: z.string().min(1).max(160),
      note: z
        .string()
        .trim()
        .min(5, "Ghi rõ vấn đề ít nhất 5 ký tự.")
        .max(1000, "Ghi chú tối đa 1000 ký tự.")
        .refine((v) => !v.includes("\u0000"), "Ghi chú không hợp lệ."),
      version,
    })
    .strict(),
]);
export const invitation = z
  .object({ artisanIds: z.array(z.string().min(1).max(100)).min(1).max(50) })
  .strict();
const wholeNumber = z.coerce.number().int().min(1).max(2147483647);
// Filters of the admin order list. Anything unreadable is simply no filter.
export const adminOrderQuery = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .refine((v) => !v.includes("\u0000"))
    .catch(""),
  filter: z.enum(["waiting", "disputed", "short"]).optional().catch(undefined),
  state: z.enum(sentStates).optional().catch(undefined),
  min: wholeNumber.optional().catch(undefined),
  max: wholeNumber.optional().catch(undefined),
  page: wholeNumber.max(1000000).catch(1),
});
export type AdminOrderQuery = z.infer<typeof adminOrderQuery>;
export const pageNumber = z.coerce.number().int().min(1).max(1000000);

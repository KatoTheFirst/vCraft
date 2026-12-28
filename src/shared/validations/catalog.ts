import { z } from "zod";
import { categories } from "@/shared/lib/product-categories";

// "2.000.000" as the money field sends it, or plain digits from older links.
const price = z.preprocess(
  (value) =>
    value === "" || value === undefined
      ? undefined
      : typeof value === "string" && /^\d{1,3}(\.\d{3})+$/.test(value)
        ? value.replaceAll(".", "")
        : value,
  z.coerce.number().int().min(0).max(999_999_999_999).optional(),
);
// Without the from/to check: what the form shows again after that mistake.
export const catalogFields = z.object({
  q: z
    .string()
    .trim()
    .max(120)
    .refine((value) => !value.includes("\u0000"), "Từ khóa không hợp lệ.")
    .default(""),
  category: z.union([z.literal(""), z.enum(categories)]).default(""),
  min: price,
  max: price,
  // A27: one workshop's products, or the workshops instead of products.
  workshop: z
    .union([
      z.literal(""),
      z
        .string()
        .max(100)
        .regex(/^[A-Za-z0-9_-]+$/),
    ])
    .default(""),
  view: z.enum(["products", "workshops"]).default("products"),
  sort: z
    .enum([
      "newest",
      "oldest",
      "name-asc",
      "name-desc",
      "price-asc",
      "price-desc",
    ])
    .default("newest"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const PRICE_ORDER_MESSAGE = "Giá từ phải nhỏ hơn hoặc bằng giá đến.";
export const catalogQuery = catalogFields.refine(
  (v) => v.min === undefined || v.max === undefined || v.min <= v.max,
  {
    message: PRICE_ORDER_MESSAGE,
    path: ["min"],
  },
);
export type CatalogQuery = z.infer<typeof catalogQuery>;
export const PAGE_SIZE = 40;
export function catalogUrl(query: CatalogQuery, page = query.page) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, page })) {
    const unset = value === undefined || value === "";
    // The products view is the default and stays out of the address.
    if (!unset && !(key === "view" && value === "products"))
      params.set(key, String(value));
  }
  return `/products?${params}`;
}

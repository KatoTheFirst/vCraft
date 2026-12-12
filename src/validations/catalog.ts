import { z } from "zod";
import { categories } from "@/lib/product-categories";

const price = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.coerce.number().int().min(0).max(999_999_999_999).optional(),
);
export const catalogQuery = z
  .object({
    q: z
      .string()
      .trim()
      .max(120)
      .refine((value) => !value.includes("\u0000"), "Từ khóa không hợp lệ.")
      .default(""),
    category: z.union([z.literal(""), z.enum(categories)]).default(""),
    min: price,
    max: price,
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
  })
  .refine((v) => v.min === undefined || v.max === undefined || v.min <= v.max, {
    message: "Giá từ phải nhỏ hơn hoặc bằng giá đến.",
    path: ["min"],
  });
export type CatalogQuery = z.infer<typeof catalogQuery>;
export const PAGE_SIZE = 40;
export function catalogUrl(query: CatalogQuery, page = query.page) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, page })) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return `/products?${params}`;
}

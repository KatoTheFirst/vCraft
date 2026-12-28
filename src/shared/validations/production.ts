import { z } from "zod";
import { categories } from "@/shared/lib/product-categories";
const mediaUrl = z.string().max(512);
// Store each image once, keeping the artisan's order.
const gallery = (max: number) =>
  z
    .array(mediaUrl)
    .max(max)
    .transform((urls) => [...new Set(urls)]);
export const batchCode = z
  .string()
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/);
// One fixed list for products and quote requests (src/shared/lib/product-categories.ts):
// free text made quotes answer "Chưa có xưởng phù hợp" over a different spelling.
export const category = z.enum(categories, {
  error: "Phân loại không nằm trong danh sách.",
});
const unique = (names: string[], primary: string) => [
  ...new Set(names.filter((c) => c !== primary)),
];
export const product = z
  .object({
    name: z.string().trim().min(2).max(120),
    category,
    extraCategories: z
      .array(category)
      .max(categories.length - 1)
      .optional(),
    price: z.number().int().min(0).max(999_999_999_999),
    story: z.string().trim().max(5000),
    images: gallery(24),
    published: z.boolean(),
  })
  .strict()
  // Omitted stays omitted (the stored extras are kept); otherwise store each
  // extra once and never repeat the primary.
  .transform((p) => ({
    ...p,
    extraCategories: p.extraCategories && unique(p.extraCategories, p.category),
  }));
export const batch = z
  .object({ quantity: z.number().int().min(1).max(1_000_000) })
  .strict();
// Logs are ordered by when the step happened, so a future time is a mistake.
const skew = 10 * 60 * 1000;
export const productionLog = z
  .object({
    occurredAt: z.iso
      .datetime({ offset: true })
      .transform((v) => new Date(v))
      .refine(
        (d) => d.getTime() <= Date.now() + skew,
        "Thời điểm công đoạn không được ở tương lai.",
      ),
    title: z.string().trim().min(2).max(120),
    images: gallery(12),
  })
  .strict();

import { z } from "zod";
// An upload by an admin, or a picture shipped in public/images (H-1). Segments
// hold no dots, so "..", "//", query strings and other hosts cannot match.
export const newsImage =
  /^(\/media\/[a-f0-9-]{36}\/web|\/images(\/[A-Za-z0-9_-]+)+\.(jpe?g|png|webp))$/;
const fields = z.strictObject({
  title: z.string().trim().min(2).max(160),
  // input() accepts 32 KiB of JSON; 10 000 Vietnamese characters fit in it.
  content: z.string().trim().min(1).max(10000),
  category: z.enum(["NOTICE", "EVENT", "INTRO"]),
  imageUrl: z
    .string()
    .max(300)
    .regex(newsImage, "Ảnh phải được tải lên từ trang quản trị tin tức.")
    .nullable(),
  // The server decides what "now" is; only scheduling carries a time.
  status: z.enum(["draft", "publish", "schedule"]),
  publishAt: z.iso.datetime({ offset: true }).optional(),
});
export const newsCreate = fields;
export const newsUpdate = fields.extend({ version: z.iso.datetime() });
export const newsPin = z.strictObject({ pinned: z.boolean() });
export const newsVersion = z.strictObject({ version: z.iso.datetime() });
export const newsPage = z.coerce.number().int().min(1).max(10000).catch(1);
export type NewsFields = z.infer<typeof fields>;

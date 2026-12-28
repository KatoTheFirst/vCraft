import "server-only";
import { isPublic } from "@/shared/lib/workshop-access";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import type { Approval, Prisma, Role } from "@prisma/client";
import { db } from "@/backend/lib/db";
import { storage } from "@/backend/lib/storage";
import { Problem } from "@/backend/lib/endpoint";
import { publishedNewsWhere } from "@/backend/repositories/news";
import { throttle } from "./rate-limit";
export const purposes = [
  "workshop",
  "certificate",
  "product",
  "production-log",
] as const;
export type Purpose = (typeof purposes)[number];
// "news" images belong to no workshop and are only uploaded by admins, so it is
// deliberately not in the list the workshop upload route accepts.
export type StoredPurpose = Purpose | "news";
const formats: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
// Per-workshop limits (Đ-1). Pending workshops still get room for workshop
// photos and certificates, which they need in order to be approved.
export const UPLOAD_REQUESTS_PER_15_MIN = 20; // admin news: one image each
// Workshops are counted per image: the browser now sends one per request.
export const UPLOAD_IMAGES_PER_15_MIN = 20 * 6;
export const MEDIA_QUOTA_PENDING = 30;
export const MEDIA_QUOTA_APPROVED = 600;
export const MEDIA_QUOTA_NEWS = 600;
const quota = (approval: Approval) =>
  isPublic(approval) ? MEDIA_QUOTA_APPROVED : MEDIA_QUOTA_PENDING;
// 409: the request is valid, but conflicts with what the workshop already stores.
function overQuota(approval: Approval, used: number, adding: number) {
  const max = quota(approval);
  if (used + adding <= max) return;
  const left = Math.max(0, max - used);
  throw new Problem(
    409,
    `Xưởng đã lưu ${used}/${max} ảnh, ` +
      (left
        ? `chỉ còn tải thêm được ${left} ảnh. Hãy chọn ít ảnh hơn.`
        : "đã hết hạn mức ảnh.") +
      (isPublic(approval)
        ? " Liên hệ Ban quản lý nếu cần thêm."
        : ` Sau khi xưởng được duyệt, hạn mức tăng lên ${MEDIA_QUOTA_APPROVED} ảnh.`),
  );
}
// Cheap checks before the request body (up to 30 MiB) is read.
export function countUploads(artisanId: string, images = 1) {
  return throttle(
    db,
    "upload",
    artisanId,
    UPLOAD_IMAGES_PER_15_MIN,
    "Bạn tải ảnh quá nhiều lần. Vui lòng thử lại sau 15 phút.",
    images,
  );
}
export async function admitUpload(artisanId: string) {
  await countUploads(artisanId);
  const p = await db.artisanProfile.findUniqueOrThrow({
    where: { id: artisanId },
    select: { approval: true, _count: { select: { assets: true } } },
  });
  overQuota(p.approval, p._count.assets, 1);
}
// The binding check: lock the workshop row so concurrent uploads count in turn.
async function saveWithinQuota(rows: Prisma.MediaAssetCreateManyInput[]) {
  const artisanId = rows[0].artisanId;
  await db.$transaction(async (tx) => {
    if (!artisanId) {
      // No workshop row to lock: serialize admin uploads on an advisory lock.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('news-media'))`;
      const used = await tx.mediaAsset.count({ where: { artisanId: null } });
      if (used + rows.length > MEDIA_QUOTA_NEWS)
        throw new Problem(409, `Kho ảnh tin tức đã đầy (${used} ảnh).`);
      await tx.mediaAsset.createMany({ data: rows });
      return;
    }
    const [p] = await tx.$queryRaw<{ approval: Approval }[]>`
      SELECT approval FROM "ArtisanProfile" WHERE id = ${artisanId} FOR UPDATE`;
    overQuota(
      p.approval,
      await tx.mediaAsset.count({ where: { artisanId } }),
      rows.length,
    );
    await tx.mediaAsset.createMany({ data: rows });
  });
}
const filename = (id: string, variant: string) => id + "-" + variant + ".webp";
export class ImageUploadService {
  async upload(
    artisanId: string | null,
    purpose: StoredPurpose,
    files: File[],
  ) {
    if (!files.length || files.length > 6)
      throw new Problem(400, "Chọn từ 1 đến 6 ảnh.");
    const store = storage();
    const written: string[] = [];
    const rows = [];
    try {
      for (const file of files) {
        if (!file.size || file.size > 5 * 1024 * 1024)
          throw new Problem(413, "Mỗi ảnh phải từ 1 byte đến 5 MiB.");
        const source = sharp(Buffer.from(await file.arrayBuffer()), {
          limitInputPixels: 24000000,
          failOn: "warning",
        });
        let web, thumb;
        try {
          const meta = await source.metadata();
          if (
            !meta.format ||
            formats[meta.format] !== file.type ||
            !formats[meta.format] ||
            (meta.pages ?? 1) > 1
          )
            throw new Error();
          web = await source
            .clone()
            .rotate()
            .resize({
              width: 1600,
              height: 1600,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 80 })
            .toBuffer({ resolveWithObject: true });
          thumb = await source
            .rotate()
            .resize({
              width: 320,
              height: 320,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 72 })
            .toBuffer();
        } catch {
          throw new Problem(
            415,
            "Chỉ nhận ảnh JPEG, PNG hoặc WebP tĩnh hợp lệ, tối đa 24 megapixel.",
          );
        }
        const id = randomUUID();
        for (const [variant, bytes] of [
          ["web", web.data],
          ["thumb", thumb],
        ] as const) {
          const target = filename(id, variant);
          // Recorded first: a write whose answer is lost is still removed.
          written.push(target);
          await store.put(target, bytes);
        }
        rows.push({
          id,
          artisanId,
          purpose,
          width: web.info.width,
          height: web.info.height,
          bytes: web.data.length,
        });
      }
      // Rejected here: the catch below removes the files already written.
      await saveWithinQuota(rows);
      return rows.map(({ id, width, height, bytes }) => ({
        id,
        width,
        height,
        bytes,
        url: "/media/" + id + "/web",
        thumbnailUrl: "/media/" + id + "/thumb",
      }));
    } catch (e) {
      await store.remove(written).catch(() => {});
      throw e;
    }
  }
}
// "card" is made from the stored "web" file when asked for, so it also exists
// for images uploaded before it was added.
// shortcut: resized on every request that no cache answers; store it if that shows.
const CARD_SIZE = 640;
async function variantBytes(id: string, variant: string) {
  if (variant !== "card") return storage().get(filename(id, variant));
  return sharp(await storage().get(filename(id, "web")))
    .resize({
      width: CARD_SIZE,
      height: CARD_SIZE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 75 })
    .toBuffer();
}
type MediaViewer = () => Promise<{ id: string; role: Role } | null>;
// `anyone` is true only when a visitor who is not signed in may see the image:
// that is what may be cached. The viewer is looked up only when that fails.
export async function mediaBytes(
  id: string,
  variant: string,
  viewer: MediaViewer,
) {
  if (
    !/^[a-f0-9-]{36}$/.test(id) ||
    !["thumb", "card", "web"].includes(variant)
  )
    return null;
  const url = "/media/" + id + "/web";
  const shown = { images: { has: url } };
  const asset = await db.mediaAsset.findUnique({
    where: { id },
    select: {
      purpose: true,
      artisan: {
        select: {
          userId: true,
          approval: true,
          images: true,
          certificates: true,
          products: {
            where: {
              published: true,
              OR: [shown, { batches: { some: { logs: { some: shown } } } }],
            },
            select: { images: true },
          },
        },
      },
    },
  });
  if (!asset) return null;
  const a = asset.artisan;
  const onProfile =
    !!a && (a.images.includes(url) || a.certificates.includes(url));
  let anyone: boolean;
  if (asset.purpose === "news")
    anyone = !!(await db.communityNews.findFirst({
      where: { imageUrl: url, ...publishedNewsWhere() },
      select: { id: true },
    }));
  else
    anyone =
      !!a &&
      isPublic(a.approval) &&
      (onProfile ||
        (asset.purpose === "product"
          ? a.products.some((p) => p.images.includes(url))
          : asset.purpose === "production-log" && a.products.length > 0));
  if (!anyone) {
    const user = await viewer();
    if (!user) return null;
    const isAdmin = user.role === "ADMIN";
    // A news image has no owner; "no owner" must never equal "not signed in".
    const allowed =
      asset.purpose === "news"
        ? isAdmin
        : // Admins review photos and certificates attached to a profile (7.1).
          !!a && (a.userId === user.id || (isAdmin && onProfile));
    if (!allowed) return null;
  }
  return { bytes: await variantBytes(id, variant), anyone };
}

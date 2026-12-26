// Brings sample and demo rows that are already in a database up to the content
// of this version. The seeds only add missing rows, so they never do this.
// Every statement names the old value it replaces: a row someone has edited is
// left alone, and a second run changes nothing. "updatedAt" is not touched, so
// articles and products do not look freshly edited.
import { Prisma, type PrismaClient } from "@prisma/client";
import { products, workshops } from "./demo-content";
import {
  certificateImage,
  glazes,
  productTypes,
  SAMPLE_CERTIFICATE,
  stepImages,
} from "./sample-images";

// md5 of each demo product story before this version.
const oldStories: Record<string, string> = {
  "am-men-lam": "39252fad7606cbf3d83ac93c323d1a5c",
  "tach-tra-trang": "ce3dcff4fb6d5666ca893221ce67a9bb",
  "binh-thuon-lam": "c6fe2cb8dc67e33292a59a982909d403",
  "chum-truc": "570fa7abdf6ba5e5cef456997fbfec0b",
  "dia-ran": "be146a8cea20444123b9fe3fdcc59c49",
  "am-moc": "0e89ae07394ac14605f4d44a00b7df8f",
  "chau-ngoc": "5176c9df73a91dda80cfcf36a48f02b7",
  "binh-ngoc-cao": "c97f9898b1eec16b9b1e0d019f9ed748",
  "coc-ngoc": "9c7cab477cc2dada787f5c0304c9a1d0",
  "hu-gia-vi": "395e51d6e76a5cd37094728e6ad1d811",
  "tuong-lon": "9d69c97ea90463afe0c40e47c631bd7f",
  "binh-tra-nung": "770a87a5c1b641f77931a60836e7dc7c",
  "lo-vang-nau": "140b35c023c50e9ea522cfec19055d1f",
  "bat-to-ran": "d2a1f84bacb73f92b2f743ec12268a23",
  "chau-lan": "82adb7fa4215db43f14b14d8818ece0f",
  "binh-nha-tre": "3d936f54e96103ee5f6bc470fd632750",
};
// What an older seed uploaded for each product whose photo showed something
// else (a worker, a store room, statues): size and bytes of each stored file.
// The addresses are random, but the same photo always gives the same file.
const oldPhotos: Record<string, string> = {
  "am-men-lam": "1200x900:72878 1200x900:69020",
  "tach-tra-trang": "1200x900:119586",
  "dia-ran": "1200x900:174564",
  "chau-ngoc": "1200x900:196442 1200x900:106594",
  "binh-ngoc-cao": "1200x851:46672",
  "coc-ngoc": "1200x900:49516 1200x900:119586",
  "hu-gia-vi": "1200x900:141506",
  "binh-tra-nung": "1200x900:69020",
  "bat-to-ran": "1200x900:96916",
  "chau-lan": "1200x900:106594",
  "binh-nha-tre": "1023x1600:91146",
};
// An address that is not an upload stays as it is, so it never matches.
const storedPhotos = (images: Prisma.Sql) => Prisma.sql`(
  SELECT string_agg(coalesce(m.width || 'x' || m.height || ':' || m.bytes, i.url),
    ' ' ORDER BY i.n)
  FROM unnest(${images}) WITH ORDINALITY i(url, n)
  LEFT JOIN "MediaAsset" m ON i.url = '/media/' || m.id || '/web')`;
const newPhotos = Prisma.sql`(VALUES ${Prisma.join(
  products
    .filter((p) => oldPhotos[p.key])
    .map((p) => Prisma.sql`(${p.key}, ${oldPhotos[p.key]}, ${p.photos[0]})`),
)}) s(key, old, image)`;
const pairs = (map: Record<string, string>) =>
  Prisma.sql`(VALUES ${Prisma.join(
    Object.entries(map).map(([a, b]) => Prisma.sql`(${a}, ${b})`),
  )})`;

const updates: [label: string, sql: Prisma.Sql][] = [
  [
    "Sản phẩm mẫu: thêm ảnh minh họa",
    Prisma.sql`UPDATE "Product" p
      SET images = ARRAY['/images/san-pham/' || t.file || '-' || g.tone || '.jpg']
      FROM ${pairs(productTypes)} t(name, file), ${pairs(glazes)} g(name, tone)
      WHERE p.id LIKE 'bt-product-%' AND p.images = '{}'
        AND p.name = t.name || ' · ' || g.name AND p."updatedAt" < '2025-02-01'`,
  ],
  [
    "Nhật ký mẫu: thêm ảnh công đoạn",
    Prisma.sql`UPDATE "ProductionLog" l SET images = ARRAY[s.image]
      FROM ${pairs(stepImages)} s(title, image)
      WHERE l.id LIKE 'bt-batch-%' AND l.images = '{}' AND l.title = s.title`,
  ],
  [
    "Xưởng mẫu đã duyệt: thêm chứng nhận minh họa",
    Prisma.sql`UPDATE "ArtisanProfile" SET certificates = ARRAY[${SAMPLE_CERTIFICATE}]
      WHERE id LIKE 'bt-shop-%' AND approval = 'APPROVED'
        AND certificates = '{}' AND version = 0`,
  ],
  [
    "Đổi tên Xưởng Lam Giang (dữ liệu mẫu) thành Xưởng Lam Khê",
    Prisma.sql`UPDATE "ArtisanProfile" SET name = 'Xưởng Lam Khê'
      WHERE id = 'bt-shop-1' AND name = 'Xưởng Lam Giang'`,
  ],
  [
    "Mô tả sản phẩm của Xưởng Lam Khê: đổi tên xưởng",
    Prisma.sql`UPDATE "Product"
      SET story = replace(story, 'mẻ nhỏ tại Lam Giang.', 'mẻ nhỏ tại Lam Khê.')
      WHERE id LIKE 'bt-product-1-%' AND story LIKE '%mẻ nhỏ tại Lam Giang.'`,
  ],
  [
    "Bỏ ghim tin tháng 12/2025",
    Prisma.sql`UPDATE "CommunityNews" SET pinned = false
      WHERE id = 'bt-news-48' AND pinned AND "updatedAt" = "createdAt"`,
  ],
  [
    "Xưởng demo: thêm lịch sử gia đình",
    Prisma.sql`UPDATE "ArtisanProfile" a SET "familyHistory" = w.history
      FROM ${pairs(
        Object.fromEntries(workshops.map((w) => [w.key, w.familyHistory])),
      )} w(slug, history)
      WHERE a.slug = w.slug AND a."familyHistory" IS NULL AND a.version = 0`,
  ],
  [
    "Xưởng demo: chứng nhận minh họa có dấu tiếng Việt",
    // Dong Xanh had an uploaded drawing without Vietnamese accents.
    Prisma.sql`UPDATE "ArtisanProfile" a SET certificates = ARRAY[w.image]
      FROM ${pairs(
        Object.fromEntries(
          workshops
            .filter((w) => w.cert)
            .map((w) => [w.key, certificateImage(w.key)]),
        ),
      )} w(slug, image)
      WHERE a.slug = w.slug AND a.version = 0 AND (a.certificates = '{}'
        OR (a.slug = 'dong-xanh' AND cardinality(a.certificates) = 1
          AND a.certificates[1] LIKE '/media/%'))`,
  ],
  [
    "Sản phẩm demo: câu chuyện dài hơn",
    Prisma.sql`UPDATE "Product" p SET story = s.story
      FROM (VALUES ${Prisma.join(
        products.map(
          (p) =>
            Prisma.sql`(${"demo-sp-" + p.key}, ${oldStories[p.key]}, ${p.story})`,
        ),
      )}) s(id, old, story)
      WHERE p.id = s.id AND md5(p.story) = s.old`,
  ],
  [
    "Sản phẩm demo: ảnh chụp đúng món",
    Prisma.sql`UPDATE "Product" p SET images = ARRAY[s.image]
      FROM ${newPhotos}
      WHERE p.id = 'demo-sp-' || s.key
        AND ${storedPhotos(Prisma.sql`p.images`)} = s.old`,
  ],
  [
    "Nhật ký demo: ảnh thành phẩm theo ảnh sản phẩm",
    // The seed gave this step the first photo of the product.
    Prisma.sql`UPDATE "ProductionLog" l SET images = ARRAY[s.image]
      FROM ${newPhotos}
      WHERE l.id ~ ('^demo-log-' || s.key || '-[0-9]+$')
        AND l.title = 'Thành phẩm sau nung'
        AND ${storedPhotos(Prisma.sql`l.images`)} = split_part(s.old, ' ', 1)`,
  ],
  [
    "Đơn demo 50 bình hoa: lời khiếu nại",
    Prisma.sql`UPDATE "PaymentHold" h
      SET "disputeNote" = 'Xưởng báo đã giao nhưng tôi chưa nhận được hàng.'
      FROM "QuoteBid" b
      WHERE b.id = h."bidId" AND b."requestId" = 'demo-bg-8-khieu-nai'
        AND h.status = 'HELD'
        AND h."disputeNote" = 'Đã quá ngày hẹn nhưng kiện hàng chưa tới.'`,
  ],
  [
    // The order first: its date is derived from the hold that changes next.
    "Đơn demo 40 ấm trà: ngày thanh toán trên đơn",
    Prisma.sql`UPDATE "QuoteRequest" q
      SET "mockPaidAt" = b."deliveredAt" - interval '10 days'
      FROM "QuoteBid" b JOIN "PaymentHold" h ON h."bidId" = b.id
      WHERE q.id = 'demo-bg-7-cho-xac-nhan' AND b."requestId" = q.id
        AND h.status = 'HELD' AND h."disputedAt" IS NULL
        AND b."deliveredAt" - h."heldAt" < interval '5 days'`,
  ],
  [
    "Đơn demo 40 ấm trà: ngày giữ tiền",
    Prisma.sql`UPDATE "PaymentHold" h
      SET "heldAt" = b."deliveredAt" - interval '10 days'
      FROM "QuoteBid" b
      WHERE b.id = h."bidId" AND b."requestId" = 'demo-bg-7-cho-xac-nhan'
        AND h.status = 'HELD' AND h."disputedAt" IS NULL
        AND b."deliveredAt" - h."heldAt" < interval '5 days'`,
  ],
  [
    // Equal times: the row is as the seed created it, so the workshop has not
    // changed its offer.
    "Đơn demo: ngày xưởng hẹn xong không muộn hơn hạn giao của đơn",
    Prisma.sql`UPDATE "QuoteBid" b SET "completionDate" = q.deadline
      FROM "QuoteRequest" q
      WHERE q.id = b."requestId" AND q.id LIKE 'demo-bg-%'
        AND b."completionDate" > q.deadline AND b."updatedAt" = b."createdAt"`,
  ],
];

class Rollback extends Error {}
export type SampleReport = { label: string; rows: number }[];
// expected: what a dry run counted. Different counts mean that someone wrote in
// between, so nothing is kept.
export async function updateSample(
  db: PrismaClient,
  expected?: SampleReport,
): Promise<SampleReport> {
  let report: SampleReport = [];
  try {
    await db.$transaction(
      async (tx) => {
        for (const [label, sql] of updates)
          report = [...report, { label, rows: await tx.$executeRaw(sql) }];
        if (!expected || JSON.stringify(report) !== JSON.stringify(expected))
          throw new Rollback();
      },
      { timeout: 120_000 },
    );
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
    if (expected)
      throw new Error("Số dòng đã khác lúc kiểm tra, chưa thay đổi gì.");
  }
  return report;
}

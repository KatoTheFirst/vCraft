// Usage: npm run media:cleanup -- [--days 7] [--apply]
// Without --apply it only lists unused images (dry run).
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { storage } from "../src/backend/lib/storage";
import { cleanupMedia } from "../src/backend/services/media-cleanup";
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const daysArg = args.indexOf("--days");
const days = daysArg >= 0 ? Number(args[daysArg + 1]) : 7;
if (!Number.isFinite(days) || days < 0)
  throw new Error("--days phải là số ≥ 0");
async function main() {
  const store = storage();
  const client = new PrismaClient();
  try {
    const { unused, deleted } = await cleanupMedia({
      client,
      storage: store,
      days,
      apply,
    });
    for (const u of unused)
      console.log(
        `${deleted.includes(u.id) ? "ĐÃ XÓA" : "không dùng"}  ${u.id}  sửa lần cuối ${u.modified.toISOString()}`,
      );
    console.log(
      apply
        ? `Đã xóa ${deleted.length}/${unused.length} ảnh không dùng quá ${days} ngày trong ${store.where}.`
        : `Chạy thử: ${unused.length} ảnh không dùng quá ${days} ngày trong ${store.where}. Thêm --apply để xóa.`,
    );
  } finally {
    await client.$disconnect();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

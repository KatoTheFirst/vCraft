// npm run deploy:sample -- https://<web> : updates the sample rows on Supabase.
// npm run deploy:sample -- --local       : the same for DATABASE_URL on this
// machine. Only rows that still hold the old sample values change.
import { PrismaClient } from "@prisma/client";
import { updateSample } from "../../prisma/sample-update";
import {
  confirm,
  dbUrl,
  envFile,
  isLocal,
  parseDbUrl,
  readTarget,
  run,
  Stop,
} from "./lib";

// The rows will point at these files, so the site must serve them first.
const NEW_IMAGES = [
  "/images/san-pham/am-tra-quai-may-xanh.jpg",
  "/images/san-pham/demo-am-men-lam.jpg",
  "/images/cong-doan/tao-hinh.jpg",
  "/images/chung-nhan/mau.jpg",
];
async function siteHasImages(site: string) {
  if (!URL.canParse(site) || !/^https?:$/.test(new URL(site).protocol))
    throw new Stop(
      "Cách dùng: npm run deploy:sample -- https://<địa chỉ web> (hoặc --local cho database trên máy).",
    );
  for (const image of NEW_IMAGES) {
    const res = await fetch(new URL(image, site), {
      signal: AbortSignal.timeout(30_000),
    }).catch(() => null);
    if (!res?.ok || !res.headers.get("content-type")?.startsWith("image/"))
      throw new Stop(
        `Web chưa có ảnh ${image}. Đưa bản web mới lên trước rồi chạy lại.`,
      );
  }
}

run(async () => {
  const arg = process.argv[2] ?? "";
  const local = arg === "--local";
  const target = local
    ? parseDbUrl(
        process.env.DATABASE_URL ?? envFile(".env")?.DATABASE_URL ?? "",
      )
    : readTarget().session;
  if (local && !isLocal(target))
    throw new Stop("--local chỉ dùng cho database trên máy này.");
  if (!local) await siteHasImages(arg);
  const db = new PrismaClient({ datasourceUrl: dbUrl(target) });
  try {
    console.log(`Đích: ${target.host}:${target.port}/${target.database}`);
    const planned = await updateSample(db);
    for (const { label, rows } of planned)
      console.log(`${String(rows).padStart(6)}  ${label}`);
    if (planned.every((p) => !p.rows)) {
      console.log("Không còn dòng nào cần cập nhật.");
      return;
    }
    await confirm("Cập nhật các dòng trên?");
    await updateSample(db, planned);
    console.log("Xong.");
  } finally {
    await db.$disconnect();
  }
});

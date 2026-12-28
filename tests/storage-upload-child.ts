// Run by tests/storage.test.ts with --conditions=react-server, because
// services/media is server-only. Uploads two pictures and reports the outcome.
import sharp from "sharp";
import { ImageUploadService } from "../src/backend/services/media";
import { db } from "../src/backend/lib/db";

async function main() {
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  const file = () =>
    new File([new Uint8Array(png)], "a.png", { type: "image/png" });
  const before = await db.mediaAsset.count({ where: { purpose: "news" } });
  let ids: string[] = [];
  try {
    const done = await new ImageUploadService().upload(null, "news", [
      file(),
      file(),
    ]);
    ids = done.map((d) => d.id);
  } catch {
    // The parent looks at what was left behind.
  }
  const added =
    (await db.mediaAsset.count({ where: { purpose: "news" } })) - before;
  await db.mediaAsset.deleteMany({ where: { id: { in: ids } } });
  console.log(JSON.stringify({ added, uploaded: ids.length }));
  await db.$disconnect();
}
main();

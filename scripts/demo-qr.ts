// Usage: npm run demo:qr
// Writes signed (B.3) QR codes of every demo batch to demo-output/: one PNG and
// SVG per batch plus qr-sheet.html, an A4 page to print (Ctrl+P) with the product
// name and batch code under each QR. Needs PUBLIC_APP_URL and QR_SIGNING_SECRET.
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { qrImage, traceUrl } from "../src/backend/services/qr";

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const out = path.resolve("demo-output");

async function main() {
  const db = new PrismaClient();
  try {
    const batches = await db.productionBatch.findMany({
      where: {
        code: { startsWith: "BT-DE" },
        qrIssuedAt: { not: null },
        product: { published: true },
      },
      orderBy: { code: "asc" },
      include: { product: { select: { name: true } } },
    });
    if (!batches.length)
      throw new Error("Chưa có lô demo. Chạy npm run db:seed:demo trước.");
    await mkdir(out, { recursive: true });
    const cells: string[] = [];
    for (const b of batches) {
      const png = await qrImage(b.code, "png");
      await writeFile(path.join(out, b.code + ".png"), png);
      await writeFile(
        path.join(out, b.code + ".svg"),
        await qrImage(b.code, "svg"),
      );
      cells.push(
        `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="QR ${escape(b.code)}"><figcaption><b>${escape(b.product.name)}</b><br>${escape(b.code)}</figcaption></figure>`,
      );
    }
    const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Tem QR demo</title>
<style>@page{size:A4;margin:10mm}body{font:12px sans-serif;margin:0}
main{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm}
figure{margin:0;text-align:center;break-inside:avoid}img{width:100%;max-width:55mm}</style>
<main>${cells.join("")}</main></html>`;
    await writeFile(path.join(out, "qr-sheet.html"), html);
    console.log(`Đã tạo ${batches.length} mã QR trong ${out}`);
    console.log("Mẫu URL trong QR:", traceUrl(batches[0].code));
    console.log("Mở demo-output/qr-sheet.html bằng trình duyệt rồi in (A4).");
  } finally {
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error("Không tạo được QR:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

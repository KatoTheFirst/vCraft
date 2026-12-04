import Image from "next/image";
import Link from "next/link";
import type { traceBatch } from "@/services/visibility";
import { Timeline, vnDate } from "./timeline";
type Batch = NonNullable<Awaited<ReturnType<typeof traceBatch>>>;
// Shared by /trace/{code} and the signed route that B.3 will add.
export function TraceView({ batch }: { batch: Batch }) {
  const { product, logs } = batch;
  const cover = product.images[0];
  return (
    <article className="">
      <header className="grid items-center gap-6 border-b border-line pb-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] [&_h1]:mt-1 [&_h1]:mb-2 [&_h1]:text-[clamp(1.75rem,5vw,2.75rem)] [&_h1]:leading-[1.15] [&_img]:block [&_img]:aspect-4/3 [&_img]:h-auto [&_img]:w-full [&_img]:rounded-lg [&_img]:object-cover">
        <div>
          <p className="m-0 text-[0.85rem] font-bold tracking-[0.04em] text-link uppercase">
            Truy xuất nguồn gốc · Lô {batch.code}
          </p>
          <h1>{product.name}</h1>
          <p>
            {product.category} · {batch.quantity} sản phẩm cùng lô dùng chung mã
            này
          </p>
          <p>
            Làm tại{" "}
            <Link href={"/artisan/" + product.artisan.slug}>
              {product.artisan.name}
            </Link>
            , {product.artisan.village.name}
          </p>
          {logs.length > 0 && (
            <p>
              Hành trình {logs.length} bước, từ {vnDate(logs[0].occurredAt)} đến{" "}
              {vnDate(logs[logs.length - 1].occurredAt)}
            </p>
          )}
          {batch.qrIssuedAt && (
            <p>Mã QR phát hành ngày {vnDate(batch.qrIssuedAt)}</p>
          )}
          <Link href={"/products/" + product.id}>Xem chi tiết sản phẩm</Link>
        </div>
        {cover && (
          <Image
            unoptimized
            priority
            width={640}
            height={480}
            src={cover}
            alt={product.name}
          />
        )}
      </header>
      {product.story && (
        <section>
          <h2>Câu chuyện sản phẩm</h2>
          <p>{product.story}</p>
        </section>
      )}
      <section>
        <h2>Hành trình chế tác</h2>
        <Timeline logs={logs} />
      </section>
    </article>
  );
}

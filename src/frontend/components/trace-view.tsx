import Image from "next/image";
import Link from "next/link";
import type { traceBatch } from "@/backend/services/visibility";
import { Timeline, vnDate } from "./timeline";
type Batch = NonNullable<Awaited<ReturnType<typeof traceBatch>>>;
// Shared by /trace/{code} (stamps printed before B.3) and the signed
// /trace/{code}/{signature}.
export function TraceView({
  batch,
  verification,
}: {
  batch: Batch;
  verification: "verified" | "unsigned";
}) {
  const { product, logs } = batch;
  const cover = product.images[0];
  return (
    <article className="">
      <header className="grid items-center gap-6 border-b border-line pb-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] [&_h1]:mt-1 [&_h1]:mb-2 [&_h1]:text-[clamp(1.75rem,5vw,2.75rem)] [&_h1]:leading-[1.15] [&_img]:block [&_img]:aspect-4/3 [&_img]:h-auto [&_img]:w-full [&_img]:rounded-lg [&_img]:object-cover">
        <div>
          <p className="eyebrow">Truy xuất nguồn gốc · Lô {batch.code}</p>
          <StampStatus verification={verification} />
          <h1 className="text-balance">{product.name}</h1>
          <p className="text-pretty">
            {[product.category, ...(product.extraCategories ?? [])].join(", ")}
            <br className="sm:hidden" />
            <span className="max-sm:hidden"> · </span>
            <span className="whitespace-nowrap">
              {batch.quantity} sản phẩm
            </span>{" "}
            cùng lô dùng chung <span className="whitespace-nowrap">mã này</span>
          </p>
          <p className="text-pretty">
            Làm tại{" "}
            <Link href={"/artisan/" + product.artisan.slug}>
              {product.artisan.name}
            </Link>
            ,{" "}
            <span className="whitespace-nowrap">
              {product.artisan.village.name}
            </span>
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
          {!product.artisan.acceptingOrders && (
            <p>
              <strong>Xưởng hiện không nhận đơn</strong>
            </p>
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

function StampStatus({
  verification,
}: {
  verification: "verified" | "unsigned";
}) {
  if (verification === "unsigned")
    return (
      <p className="stamp neutral">
        Tem chưa có chữ ký xác thực. Đây là tem in trước khi có chữ ký số; nội
        dung lấy từ hệ thống nhưng không xác nhận được tem.
      </p>
    );
  return (
    <div className="stamp verified">
      <p>
        <span aria-hidden="true">✓</span> Đã xác thực bởi BQL Làng nghề
      </p>
      <small>
        Chữ ký xác nhận mã lô này do Ban quản lý cấp. Chữ ký không chứng minh
        món hàng trên tay là hàng thật nếu tem bị sao chép nguyên bản; hãy mua
        tại xưởng hoặc điểm bán được giới thiệu.
      </small>
    </div>
  );
}
// A genuine stamp whose batch is no longer public. It names no workshop and
// gives no reason.
export function HiddenBatch() {
  return (
    <article className="trace">
      <div className="stamp neutral">
        <h1>
          Tem hợp lệ, nhưng thông tin này không còn được công khai trên vCraft
        </h1>
        <p>
          <Link href="/">Về trang chủ</Link> ·{" "}
          <Link href="/products">Xem sản phẩm của các xưởng</Link>
        </p>
      </div>
    </article>
  );
}
// Shown instead of the batch when the signature does not match. No timeline
// and no link to the unsigned page: a tampered stamp must not borrow the
// look of a genuine one.
export function InvalidStamp() {
  return (
    <article className="trace">
      <div className="stamp invalid" role="alert">
        <h1>Tem không hợp lệ hoặc đã bị chỉnh sửa</h1>
        <p>
          Mã trên tem không khớp với chữ ký của Ban quản lý Làng nghề Bát Tràng.
          Tem có thể bị làm giả, sửa mã lô hoặc quét thiếu.
        </p>
        <p>
          Hãy quét lại mã QR gốc trên sản phẩm. Nếu vẫn báo lỗi, đừng dựa vào
          tem này. Nếu bạn mua sản phẩm này, hãy liên hệ Ban quản lý làng nghề
          để xác minh.
        </p>
        <p>
          <Link href="/">Về trang chủ</Link> ·{" "}
          <Link href="/products">Xem sản phẩm của các xưởng</Link>
        </p>
      </div>
    </article>
  );
}

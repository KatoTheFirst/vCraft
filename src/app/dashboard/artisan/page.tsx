import Link from "next/link";
import { LatestNews } from "@/components/latest-news";
import { db } from "@/lib/db";
import { formatVnd } from "@/lib/format";
import { workshopStats } from "@/services/stats";
import { requireArtisan } from "./guard";
export default async function SalesPage() {
  const user = await requireArtisan();
  const s = user.profile && (await workshopStats(db, user.profile.id));
  return (
    <section>
      <h1>Doanh số</h1>
      {s && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Giá trị đơn được chọn", formatVnd(s.acceptedValue)],
              ["Giá trị đã giao", formatVnd(s.deliveredValue)],
              ["Yêu cầu đang chờ chốt", s.asked],
              ["Sản phẩm", s.products],
              ["Lô sản xuất", s.batches],
            ].map(([label, value]) => (
              <section
                key={label}
                aria-label={String(label)}
                className="rounded-xl border border-clay/30 bg-peach/20 p-4"
              >
                <h2 className="mt-0 text-base!">{label}</h2>
                <p className="my-1 text-2xl font-bold break-words text-brand">
                  {value}
                </p>
              </section>
            ))}
          </div>
          <h2>Đơn hàng theo trạng thái</h2>
          <ul>
            {s.orders.map((o) => (
              <li key={o.key}>
                {o.label}: <strong>{o.value}</strong>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            Giá trị tính từ đơn giá đã chào và số lượng xưởng được chọn; chưa
            phải tiền đã thu.
          </p>
          <Link href="/dashboard/artisan/quotes">Xem yêu cầu báo giá →</Link>
        </>
      )}
      <LatestNews />
    </section>
  );
}

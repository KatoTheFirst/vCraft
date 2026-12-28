import Link from "next/link";
import { LatestNews } from "@/frontend/components/latest-news";
import { db } from "@/backend/lib/db";
import { Money } from "@/frontend/components/money";
import { afterReleases } from "@/backend/services/escrow";
import { workshopStats } from "@/backend/services/stats";
import { requireArtisan } from "./guard";
export const metadata = { title: "Doanh số" };
export default async function SalesPage() {
  const user = await requireArtisan();
  const { profile } = user;
  const s =
    profile &&
    (await afterReleases(db, user, () => workshopStats(db, profile.id)));
  return (
    <section>
      <h1>Doanh số</h1>
      {s && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [
                "Doanh số đã giải ngân (mô phỏng)",
                <Money key="released" value={s.released} />,
              ],
              ["Tiền đang giữ (mô phỏng)", <Money key="held" value={s.held} />],
              [
                "Giá trị đơn được chọn (mô phỏng)",
                <Money key="accepted" value={s.acceptedValue} />,
              ],
              ["Yêu cầu đang chờ chốt", s.asked],
              ["Sản phẩm", s.products],
              ["Lô sản xuất", s.batches],
            ].map(([label, value]) => (
              <section
                key={String(label)}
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
            Doanh số chỉ tính tiền đã giải ngân sau khi người mua xác nhận nhận
            hàng. Mọi khoản tiền đều là mô phỏng.
          </p>
          <Link href="/dashboard/artisan/quotes">Xem yêu cầu báo giá →</Link>
        </>
      )}
      <LatestNews />
    </section>
  );
}

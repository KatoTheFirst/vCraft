import Link from "next/link";
import { LatestNews } from "@/components/latest-news";
import { requireArtisan } from "./guard";
export default async function SalesPage() {
  await requireArtisan();
  return (
    <section>
      <h1>Doanh số</h1>
      <div className="my-6 rounded-xl border border-dashed border-clay bg-peach/40 px-5 py-12 text-center">
        <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-brand">
          Đang phát triển
        </span>
        <h2>Thống kê doanh số đang được phát triển</h2>
        <p>Dữ liệu doanh số sẽ xuất hiện tại đây khi tính năng được kết nối.</p>
        <Link
          href="/dashboard/artisan/profile"
          className="inline-block rounded-lg bg-brand px-4 py-3 text-white no-underline"
        >
          Quản lý hồ sơ xưởng
        </Link>
      </div>
      <LatestNews />
    </section>
  );
}

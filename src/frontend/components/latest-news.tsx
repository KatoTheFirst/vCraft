import Link from "next/link";
import { newsFrontPage } from "@/backend/services/news";
// Community announcements inside the buyer and artisan dashboards.
export async function LatestNews() {
  const items = (await newsFrontPage()).latest.slice(0, 3);
  if (!items.length) return null;
  return (
    <section aria-labelledby="latest-news" className="card">
      <h2 id="latest-news" className="mt-0">
        Thông báo mới nhất
      </h2>
      <ul>
        {items.map((n) => (
          <li key={n.id} className="break-words">
            {n.pinned && "📌 "}
            <Link href={"/news/" + n.id}>{n.title}</Link>
          </li>
        ))}
      </ul>
      <Link href="/news">Xem tất cả tin tức</Link>
    </section>
  );
}

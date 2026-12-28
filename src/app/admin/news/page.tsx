import Link from "next/link";
import { NewsAdminList } from "@/frontend/components/dashboard/news-list";
import { db } from "@/backend/lib/db";
import { categoryLabel } from "@/shared/lib/news";
import { listAllNews } from "@/backend/services/news-admin";
import { requireAdmin } from "../guard";
export const metadata = { title: "Quản lý tin tức" };
export default async function AdminNewsPage({
  searchParams,
}: PageProps<"/admin/news">) {
  const admin = await requireAdmin();
  const { page, hasNext, items } = await listAllNews(
    db,
    admin,
    (await searchParams).page,
  );
  const now = new Date();
  return (
    <section>
      <h1>Tin tức</h1>
      <p>
        <Link href="/admin/news/new">+ Viết bài mới</Link>
      </p>
      {!items.length && <p role="status">Chưa có bài viết nào.</p>}
      <NewsAdminList
        items={items.map((n) => ({
          id: n.id,
          title: n.title,
          category: categoryLabel[n.category],
          state: !n.publishedAt
            ? "Bản nháp"
            : n.publishedAt > now
              ? "Hẹn giờ"
              : "Đã đăng",
          when:
            n.publishedAt?.toLocaleString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
            }) ?? "",
          pinned: n.pinned,
          version: n.updatedAt.toISOString(),
        }))}
      />
      <nav aria-label="Phân trang" className="flex gap-4">
        {page > 1 && <Link href={`/admin/news?page=${page - 1}`}>← Trước</Link>}
        {hasNext && <Link href={`/admin/news?page=${page + 1}`}>Sau →</Link>}
      </nav>
    </section>
  );
}

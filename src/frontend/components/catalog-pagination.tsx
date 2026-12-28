import Link from "next/link";
import {
  catalogUrl,
  PAGE_SIZE,
  type CatalogQuery,
} from "@/shared/validations/catalog";
export function CatalogPagination({
  total,
  query,
}: {
  total: number;
  query: CatalogQuery;
}) {
  const start = total ? (query.page - 1) * PAGE_SIZE + 1 : 0;
  return (
    <nav
      aria-label="Phân trang sản phẩm"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm text-brand"
    >
      <span>
        Hiển thị {start} - {Math.min(query.page * PAGE_SIZE, total)} trong{" "}
        {total} kết quả
      </span>
      <div className="flex gap-2">
        {query.page > 1 ? (
          <Link
            aria-label="Trang trước"
            className="rounded-lg border border-clay px-4 py-2 no-underline"
            href={catalogUrl(query, query.page - 1)}
          >
            ←
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="rounded-lg border border-line px-4 py-2 opacity-40"
          >
            ←
          </span>
        )}
        {query.page * PAGE_SIZE < total ? (
          <Link
            aria-label="Trang sau"
            className="rounded-lg bg-brand px-4 py-2 text-white no-underline"
            href={catalogUrl(query, query.page + 1)}
          >
            →
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="rounded-lg bg-brand px-4 py-2 text-white opacity-40"
          >
            →
          </span>
        )}
      </div>
    </nav>
  );
}

import Link from "next/link";
import { z } from "zod";
import { newsCard, newsFrontPage, publicNewsSearch } from "@/services/news";
import { NEWS_PAGE_SIZE } from "@/repositories/news";
import { newsCategories } from "@/lib/news";
import { NewsCard } from "@/components/news-card";
import { NewsSearch } from "@/components/news-search";
// Anything unreadable in the address counts as not given.
const newsQuery = z.object({
  q: z
    .string()
    .trim()
    .max(120)
    .refine((v) => !v.includes("\u0000"))
    .catch(""),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
});
async function Results({ q, page }: { q: string; page: number }) {
  const { total, items } = await publicNewsSearch(q, page);
  const href = (to: number) =>
    "/news?" + new URLSearchParams({ q, page: String(to) });
  return (
    <section aria-label="Kết quả tìm kiếm">
      <p role="status">
        {total
          ? `${total} tin có “${q}”.`
          : `Không có tin nào có “${q}”. Hãy thử từ khóa ngắn hơn.`}{" "}
        <Link href="/news">Xem tất cả tin tức</Link>
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((article) => (
          <NewsCard key={article.id} article={newsCard(article)} />
        ))}
      </div>
      <nav aria-label="Trang tin tức" className="mt-5 flex gap-4">
        {page > 1 && <Link href={href(page - 1)}>Trang trước</Link>}
        {page * NEWS_PAGE_SIZE < total && (
          <Link href={href(page + 1)}>Trang sau</Link>
        )}
      </nav>
    </section>
  );
}
export const metadata = { title: "Tin tức cộng đồng" };
export default async function NewsPage({ searchParams }: PageProps<"/news">) {
  const { q, page } = newsQuery.parse(await searchParams);
  if (q)
    return (
      <div className="rounded-xl bg-peach p-4 md:p-8">
        <h1 className="text-3xl text-brand">Tin tức cộng đồng</h1>
        <NewsSearch key={q} initial={q} />
        <Results q={q} page={page} />
      </div>
    );
  const { latest: articles, bands } = await newsFrontPage();
  return (
    <div className="rounded-xl bg-peach p-4 md:p-8">
      <h1 className="text-3xl text-brand">Tin tức cộng đồng</h1>
      <NewsSearch />
      {!articles.length ? (
        <p role="status" className="rounded-xl bg-white p-6">
          Chưa có tin tức được xuất bản.
        </p>
      ) : (
        <>
          <section
            aria-label="Tin mới nhất"
            className={`grid gap-5 ${articles.length > 1 ? "lg:grid-cols-[2fr_1fr]" : ""}`}
          >
            <NewsCard article={articles[0]} featured />
            {articles.length > 1 && (
              <aside aria-label="Các tin gần đây" className="space-y-3">
                {articles.slice(1, 5).map((article) => (
                  <NewsCard key={article.id} article={article} row />
                ))}
              </aside>
            )}
          </section>
          {newsCategories.map(([key, category], i) =>
            bands[i].length ? (
              <section key={key} className="mt-8">
                <h2 className="border-t border-clay pt-5 text-2xl text-brand">
                  {category}
                </h2>
                <div
                  className="flex gap-4 overflow-x-auto pb-4"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tin ${category.toLowerCase()}`}
                >
                  {bands[i].map((article) => (
                    <div key={article.id} className="w-64 shrink-0">
                      <NewsCard article={article} />
                    </div>
                  ))}
                </div>
              </section>
            ) : null,
          )}
        </>
      )}
    </div>
  );
}

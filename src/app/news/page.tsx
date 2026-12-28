import Link from "next/link";
import { z } from "zod";
import {
  newsCard,
  newsFrontPage,
  publicNewsSearch,
} from "@/backend/services/news";
import { NEWS_PAGE_SIZE } from "@/backend/repositories/news";
import { newsCategories } from "@/shared/lib/news";
import { NewsCard } from "@/frontend/components/news-card";
import { NewsSearch } from "@/frontend/components/news-search";
import { NewsCardMenu } from "@/frontend/components/dashboard/news-actions";
import type { DeletableNews } from "@/frontend/components/dashboard/news-delete-dialog";
import { currentUser } from "@/backend/services/auth";
// Asked here and not in newsFrontPage(): its result is cached for everyone.
const isAdmin = async () => (await currentUser())?.role === "ADMIN";
async function Heading() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <h1 className="text-3xl text-brand">Tin tức cộng đồng</h1>
      {(await isAdmin()) && (
        <Link
          href="/admin/news/new"
          className="mb-4 flex min-h-11 items-center rounded bg-brand px-4 text-white no-underline sm:mb-0"
        >
          + Viết bài
        </Link>
      )}
    </div>
  );
}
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
// Only what the menu needs goes to the browser.
const toDelete = ({ id, title, version }: DeletableNews) => ({
  id,
  title,
  version,
});
async function Results({ q, page }: { q: string; page: number }) {
  const [{ total, items }, admin] = await Promise.all([
    publicNewsSearch(q, page),
    isAdmin(),
  ]);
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
        {items.map(newsCard).map((article) => (
          <NewsCard
            key={article.id}
            article={article}
            menu={admin && <NewsCardMenu article={toDelete(article)} />}
          />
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
        <Heading />
        <NewsSearch key={q} initial={q} />
        <Results q={q} page={page} />
      </div>
    );
  const [{ latest: articles, bands }, admin] = await Promise.all([
    newsFrontPage(),
    isAdmin(),
  ]);
  const menu = (article: (typeof articles)[number]) =>
    admin && <NewsCardMenu article={toDelete(article)} />;
  return (
    <div className="rounded-xl bg-peach p-4 md:p-8">
      <Heading />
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
            <NewsCard article={articles[0]} featured menu={menu(articles[0])} />
            {articles.length > 1 && (
              <aside aria-label="Các tin gần đây" className="space-y-3">
                {articles.slice(1, 5).map((article) => (
                  <NewsCard
                    key={article.id}
                    article={article}
                    row
                    menu={menu(article)}
                  />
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
                      <NewsCard article={article} menu={menu(article)} />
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

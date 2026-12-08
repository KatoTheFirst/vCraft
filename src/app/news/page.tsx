import { publicNews } from "@/services/news";
import { NewsCard } from "@/components/news-card";
import { NewsSearch } from "@/components/news-search";
export default async function NewsPage() {
  const articles = await publicNews();
  return (
    <div className="rounded-xl bg-peach p-4 md:p-8">
      <h1 className="font-sans text-3xl text-brand">Tin tức cộng đồng</h1>
      <NewsSearch />
      {!articles.length ? (
        <p role="status" className="rounded-xl bg-white p-6">
          Chưa có tin tức được xuất bản.
        </p>
      ) : (
        <>
          <section
            aria-label="Tin mới nhất"
            className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]"
          >
            <NewsCard article={articles[0]} featured />
            <aside aria-label="Các tin gần đây" className="space-y-3">
              {articles.slice(1, 5).map((article) => (
                <NewsCard key={article.id} article={article} />
              ))}
            </aside>
          </section>
          <p className="mt-8 text-sm text-brand">
            Phân loại tin tức sẽ được bổ sung sau. Các mục bên dưới hiện hiển
            thị những bài viết mới nhất.
          </p>
          {["Thông báo", "Sự kiện", "Giới thiệu"].map((category) => (
            <section key={category} className="mt-8">
              <h2 className="border-t border-clay pt-5 font-sans text-2xl text-brand">
                {category}
              </h2>
              <div
                className="flex gap-4 overflow-x-auto pb-4"
                tabIndex={0}
                role="region"
                aria-label={`Tin ${category.toLowerCase()}`}
              >
                {articles.map((article) => (
                  <div key={article.id} className="w-64 shrink-0">
                    <NewsCard article={article} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

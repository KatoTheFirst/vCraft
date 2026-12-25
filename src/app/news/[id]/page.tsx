import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NewsArticle } from "@/components/news-article";
import { NewsCard } from "@/components/news-card";
import { newsCategories, newsDisplayDate, newsExcerpt } from "@/lib/news";
import { newsFrontPage, publicNewsDetail } from "@/services/news";
const articleOf = cache(publicNewsDetail);
export async function generateMetadata({
  params,
}: PageProps<"/news/[id]">): Promise<Metadata> {
  const article = await articleOf((await params).id);
  if (!article) return {};
  return { title: article.title, description: newsExcerpt(article.content) };
}
export default async function NewsArticlePage({
  params,
}: PageProps<"/news/[id]">) {
  const article = await articleOf((await params).id);
  if (!article) notFound();
  // A scheduled article first appears at publishedAt, not when it was typed.
  const shown = {
    createdAt: article.publishedAt ?? article.createdAt,
    updatedAt: article.updatedAt,
  };
  const date = newsDisplayDate(shown);
  const { bands } = await newsFrontPage();
  const related = bands[
    newsCategories.findIndex(([key]) => key === article.category)
  ]
    .filter((n) => n.id !== article.id)
    .slice(0, 3);
  return (
    <div className="rounded-xl bg-peach p-4 md:p-8">
      <Link href="/news" className="text-brand">
        ← Tin tức cộng đồng
      </Link>
      <NewsArticle
        article={article}
        byline={
          <>
            <span>{article.author.name}</span>
            <span>
              {shown.updatedAt > shown.createdAt ? "Cập nhật" : "Đăng"}{" "}
              <time dateTime={date.toISOString()}>
                {date.toLocaleDateString("vi-VN", {
                  dateStyle: "long",
                  timeZone: "Asia/Ho_Chi_Minh",
                })}
              </time>
            </span>
          </>
        }
      />
      {related.length > 0 && (
        <section aria-labelledby="tin-lien-quan" className="mt-8">
          <h2 id="tin-lien-quan" className="text-2xl text-brand">
            Tin liên quan
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((n) => (
              <NewsCard key={n.id} article={n} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

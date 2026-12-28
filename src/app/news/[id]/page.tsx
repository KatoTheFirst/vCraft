import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NewsArticleActions } from "@/frontend/components/dashboard/news-actions";
import { NewsArticle } from "@/frontend/components/news-article";
import { NewsCard } from "@/frontend/components/news-card";
import {
  newsCategories,
  newsDisplayDate,
  newsExcerpt,
} from "@/shared/lib/news";
import { currentUser } from "@/backend/services/auth";
import { newsFrontPage, publicNewsDetail } from "@/backend/services/news";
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
  const [{ bands }, user] = await Promise.all([newsFrontPage(), currentUser()]);
  const related = bands[
    newsCategories.findIndex(([key]) => key === article.category)
  ]
    .filter((n) => n.id !== article.id)
    .slice(0, 3);
  return (
    <div className="rounded-xl bg-peach p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/news" className="text-brand">
          ← Tin tức cộng đồng
        </Link>
        {user?.role === "ADMIN" && (
          <NewsArticleActions
            article={{
              id: article.id,
              title: article.title,
              version: article.updatedAt.toISOString(),
            }}
          />
        )}
      </div>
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

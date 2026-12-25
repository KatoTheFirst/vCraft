import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NewsCard } from "@/components/news-card";
import { Photo } from "@/components/photo";
import {
  categoryLabel,
  newsBlocks,
  newsCategories,
  newsDisplayDate,
  newsExcerpt,
  readingMinutes,
} from "@/lib/news";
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
      <article className="mt-5 rounded-xl bg-white p-5 md:p-10">
        <div className="mx-auto max-w-[44rem]">
          <p className="m-0 text-sm font-bold uppercase tracking-wide text-clay-ink">
            {categoryLabel[article.category]}
          </p>
          <h1 className="mt-2 mb-3 text-balance break-words text-3xl leading-tight text-brand md:text-5xl">
            {article.title}
          </h1>
          <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-sm">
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
            <span>{readingMinutes(article.content)} phút đọc</span>
          </p>
        </div>
        {article.imageUrl && (
          <Photo
            src={article.imageUrl}
            alt={"Ảnh minh họa cho bài: " + article.title}
            width={960}
            height={540}
            sizes="(min-width: 1120px) 960px, 95vw"
            priority
            className="mx-auto mt-6 aspect-video h-auto w-full max-w-[60rem] rounded-lg object-cover"
          />
        )}
        <div className="mx-auto mt-6 max-w-[44rem] break-words text-lg leading-8 text-ink [&>p:first-child]:text-xl [&>p:first-child]:font-semibold">
          {newsBlocks(article.content).map((b, i) =>
            b.type === "heading" ? (
              <h2 key={i} className="mt-8 mb-2 text-2xl text-brand">
                {b.text}
              </h2>
            ) : b.type === "list" ? (
              <ul key={i} className="my-4 list-disc space-y-1 pl-6">
                {b.items.map((item, k) => (
                  <li key={k}>{item}</li>
                ))}
              </ul>
            ) : (
              <p key={i} className="my-4 whitespace-pre-line">
                {b.text}
              </p>
            ),
          )}
        </div>
      </article>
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

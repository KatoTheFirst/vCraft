import { Photo } from "@/components/photo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicNewsDetail } from "@/services/news";
import { newsDisplayDate } from "@/lib/news";
export default async function NewsArticlePage({
  params,
}: PageProps<"/news/[id]">) {
  const article = await publicNewsDetail((await params).id);
  if (!article) notFound();
  // A scheduled article first appears at publishedAt, not when it was typed.
  const shown = {
    createdAt: article.publishedAt ?? article.createdAt,
    updatedAt: article.updatedAt,
  };
  const date = newsDisplayDate(shown);
  return (
    <div className="bg-peach p-4 md:p-8">
      <Link href="/news" className="text-brand">
        ← Tin tức cộng đồng
      </Link>
      <article className="mx-auto mt-5 w-full rounded-xl bg-white p-5 md:p-10">
        <h1 className="break-words font-sans text-3xl leading-tight text-brand md:text-4xl">
          {article.title}
        </h1>
        <div className="mb-8 border-b border-clay/40 pb-5 text-sm text-brand">
          <p>Tác giả: {article.author.name}</p>
          <p>
            {shown.updatedAt > shown.createdAt ? "Cập nhật" : "Ngày đăng"}:{" "}
            <time dateTime={date.toISOString()}>
              {date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
            </time>
          </p>
        </div>
        {article.imageUrl && (
          <Photo
            src={article.imageUrl}
            alt={article.title}
            width={900}
            height={500}
            sizes="(min-width: 1120px) 900px, 95vw"
            className="mb-8 h-auto max-h-[28rem] w-full rounded-lg object-cover"
          />
        )}
        <div className="whitespace-pre-wrap break-words leading-8 text-ink">
          {article.content}
        </div>
      </article>
    </div>
  );
}

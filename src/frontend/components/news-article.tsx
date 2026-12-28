// One news article as readers see it: the page /news/[id] and the preview in
// the editor both use this, so they cannot drift apart.
import type { ReactNode } from "react";
import { Photo } from "@/frontend/components/photo";
import {
  categoryLabel,
  newsBlocks,
  readingMinutes,
  type NewsCategory,
} from "@/shared/lib/news";

type Props = {
  article: {
    title: string;
    content: string;
    category: NewsCategory;
    imageUrl: string | null;
  };
  // Author and date, which a draft does not have yet.
  byline?: ReactNode;
};
export function NewsArticle({ article, byline }: Props) {
  return (
    <article className="mt-5 rounded-xl bg-white p-5 md:p-10">
      <div className="mx-auto max-w-[44rem]">
        <p className="m-0 text-sm font-bold uppercase tracking-wide text-clay-ink">
          {categoryLabel[article.category]}
        </p>
        <h1 className="mt-2 mb-3 text-balance break-words text-3xl leading-tight text-brand md:text-5xl">
          {article.title}
        </h1>
        <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          {byline}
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
  );
}

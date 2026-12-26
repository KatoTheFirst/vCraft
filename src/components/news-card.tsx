import Link from "next/link";
import type { ReactNode } from "react";
import { Photo } from "./photo";
export function NewsCard({
  article,
  featured = false,
  row = false,
  menu,
}: {
  article: {
    id: string;
    title: string;
    content: string;
    imageUrl?: string | null;
    pinned?: boolean;
  };
  featured?: boolean;
  // A thin card: small photo on the left.
  row?: boolean;
  // Buttons over the corner, beside the link and never inside it.
  menu?: ReactNode;
}) {
  const photo = (
    <Photo
      src={article.imageUrl || "/images/gom_lang_nghe.jpeg"}
      alt={article.imageUrl ? article.title : "Ảnh minh họa gốm Bát Tràng"}
      width={700}
      height={525}
      sizes={
        featured
          ? "(min-width: 1024px) 680px, 90vw"
          : row
            ? "128px"
            : "(min-width: 640px) 320px, 90vw"
      }
      className={`rounded-lg object-cover ${featured ? "h-64 w-full md:h-80 lg:h-auto lg:min-h-80 lg:flex-1" : row ? "h-24 w-32 shrink-0" : "aspect-[4/3] h-auto w-full"}`}
    />
  );
  const pin = article.pinned && (
    <p className={`mb-0 text-xs font-semibold ${row ? "mt-0" : "mt-2"}`}>
      📌 Tin ghim
    </p>
  );
  if (row)
    return (
      <article
        className={`relative rounded-xl bg-white p-3 ${menu ? "pr-16" : ""}`}
      >
        <Link
          href={`/news/${article.id}`}
          className="flex gap-3 text-brand no-underline"
        >
          {photo}
          <span className="min-w-0">
            {pin}
            <h2 className="mt-0 mb-1 line-clamp-2 text-base leading-snug">
              {article.title}
            </h2>
            <span className="text-sm font-semibold">Đọc tiếp →</span>
          </span>
        </Link>
        {menu}
      </article>
    );
  return (
    <article className="relative h-full overflow-hidden rounded-xl bg-white p-3">
      <Link
        href={`/news/${article.id}`}
        className="flex h-full flex-col text-brand no-underline"
      >
        {photo}
        {pin}
        <h2
          className={
            featured
              ? "text-2xl"
              : "mt-3 mb-0 line-clamp-2 text-lg leading-snug"
          }
        >
          {article.title}
        </h2>
        <p className="line-clamp-3 text-sm font-normal text-ink">
          {article.content}
        </p>
        <span className="mt-auto text-sm font-semibold">Đọc tiếp →</span>
      </Link>
      {menu}
    </article>
  );
}

import Link from "next/link";
import { Photo } from "./photo";
export function NewsCard({
  article,
  featured = false,
}: {
  article: {
    id: string;
    title: string;
    content: string;
    imageUrl?: string | null;
    pinned?: boolean;
  };
  featured?: boolean;
}) {
  return (
    <article className="h-full overflow-hidden rounded-xl bg-white p-3">
      <Link
        href={`/news/${article.id}`}
        className="block text-brand no-underline"
      >
        <Photo
          src={article.imageUrl || "/images/gom_bat_trang.jpeg"}
          alt={article.imageUrl ? article.title : "Ảnh minh họa gốm Bát Tràng"}
          width={700}
          height={420}
          sizes={
            featured
              ? "(min-width: 1024px) 680px, 90vw"
              : "(min-width: 1024px) 320px, 90vw"
          }
          className={`w-full rounded-lg object-cover ${featured ? "h-64 md:h-80" : "h-36"}`}
        />
        {article.pinned && (
          <p className="mt-2 mb-0 text-xs font-semibold">📌 Tin ghim</p>
        )}
        <h2 className={`font-sans ${featured ? "text-2xl" : "text-lg"}`}>
          {article.title}
        </h2>
        <p className="line-clamp-3 text-sm font-normal text-ink">
          {article.content.slice(0, 240)}
        </p>
        <span className="text-sm font-semibold">Đọc tiếp →</span>
      </Link>
    </article>
  );
}

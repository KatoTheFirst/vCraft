"use client";
// What an admin can do with an article straight from the public news pages.
// Those pages render this for admins only; the API checks the role again.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { EllipsisVertical } from "lucide-react";
import { useMenu } from "@/frontend/hooks/use-menu";
import { NewsDeleteDialog, type DeletableNews } from "./news-delete-dialog";
// The ⋮ button in the corner of a card.
export function NewsCardMenu({ article }: { article: DeletableNews }) {
  const id = useId();
  const router = useRouter();
  const { root, button, open, toggle, close } = useMenu();
  const [asking, setAsking] = useState(false);
  return (
    <div
      ref={root}
      // The open menu has to paint over the next card's button.
      className={"absolute top-4 right-4 " + (open ? "z-20" : "z-10")}
    >
      <button
        ref={button}
        type="button"
        aria-label={"Sửa hoặc xóa bài: " + article.title}
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className="ml-auto grid size-10 place-items-center rounded-full! border border-clay! bg-white! p-0! text-brand! shadow"
      >
        <EllipsisVertical size={20} aria-hidden="true" />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute right-0 mt-1 w-36 rounded-lg border border-line bg-white p-1 text-ink shadow-lg"
      >
        <Link
          href={"/admin/news/" + article.id}
          className="flex min-h-11 items-center rounded px-3 no-underline hover:bg-peach"
        >
          Sửa
        </Link>
        <button
          type="button"
          className="block min-h-11 w-full bg-transparent! px-3! text-left text-[#9b2c1f]! hover:bg-peach!"
          onClick={() => {
            close();
            // The dialog gives the focus back to where it was opened from.
            button.current?.focus();
            setAsking(true);
          }}
        >
          Xóa
        </button>
      </div>
      {asking && (
        <NewsDeleteDialog
          article={article}
          onClose={() => setAsking(false)}
          // The refreshed page no longer has this card, nor its dialog.
          onDeleted={() => router.refresh()}
        />
      )}
    </div>
  );
}
// The two buttons above an open article.
export function NewsArticleActions({ article }: { article: DeletableNews }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex gap-3">
      <Link
        href={"/admin/news/" + article.id}
        className="flex min-h-11 items-center rounded bg-brand px-4 text-white no-underline"
      >
        Sửa bài
      </Link>
      <button
        type="button"
        className="danger min-h-11 px-4!"
        onClick={() => setAsking(true)}
      >
        Xóa bài
      </button>
      {asking && (
        <NewsDeleteDialog
          article={article}
          onClose={() => setAsking(false)}
          onDeleted={() => {
            // replace: Back must not lead to an article that is gone.
            router.replace("/news");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

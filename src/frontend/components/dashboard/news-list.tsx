"use client";
import { errorText } from "@/frontend/lib/form-errors";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NewsDeleteDialog } from "./news-delete-dialog";

export type NewsRow = {
  id: string;
  title: string;
  category: string;
  state: "Bản nháp" | "Đã đăng" | "Hẹn giờ";
  when: string;
  pinned: boolean;
  version: string;
};
export function NewsAdminList({ items }: { items: NewsRow[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<NewsRow>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function pin(id: string, pinned: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/admin/news/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      setMessage(pinned ? "Đã ghim." : "Đã bỏ ghim.");
      router.refresh();
    } catch (err) {
      setMessage(errorText(err, "Không thể kết nối."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p role="status" aria-live="polite">
        {message}
      </p>
      <ul className="m-0 list-none p-0">
        {items.map((n) => (
          <li key={n.id} className="card">
            <h2 className="mt-0 break-words">{n.title}</h2>
            <p className="text-sm">
              {n.state}
              {n.when && ` · ${n.when}`} · {n.category}
              {n.pinned && " · Đang ghim"}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href={"/admin/news/" + n.id}>Sửa / xem trước</Link>
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => pin(n.id, !n.pinned)}
              >
                {n.pinned ? "Bỏ ghim" : "Ghim"}
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => {
                  setPending(n);
                  setMessage("");
                }}
              >
                Xóa
              </button>
            </div>
          </li>
        ))}
      </ul>
      {pending && (
        <NewsDeleteDialog
          article={pending}
          onClose={() => setPending(undefined)}
          onDeleted={() => {
            setPending(undefined);
            setMessage("Đã xóa bài viết.");
            router.refresh();
          }}
        />
      )}
    </>
  );
}

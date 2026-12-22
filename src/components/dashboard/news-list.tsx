"use client";
import { errorText } from "@/lib/form-errors";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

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
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<NewsRow>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send(id: string, method: string, body: object, done: string) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/admin/news/" + id, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      dialog.current?.close();
      setMessage(done);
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
                onClick={() =>
                  send(
                    n.id,
                    "PATCH",
                    { pinned: !n.pinned },
                    n.pinned ? "Đã bỏ ghim." : "Đã ghim.",
                  )
                }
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
                  dialog.current?.showModal();
                }}
              >
                Xóa
              </button>
            </div>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-labelledby="delete-news-title"
        onClose={() => setPending(undefined)}
      >
        <h2 id="delete-news-title">Xóa bài “{pending?.title}”?</h2>
        <p>Bài viết sẽ bị xóa hẳn, không khôi phục được.</p>
        <p role="status">{message}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() =>
              pending &&
              send(
                pending.id,
                "DELETE",
                { version: pending.version },
                "Đã xóa bài viết.",
              )
            }
          >
            Xác nhận xóa
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => dialog.current?.close()}
          >
            Hủy
          </button>
        </div>
      </dialog>
    </>
  );
}

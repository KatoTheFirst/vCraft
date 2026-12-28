"use client";
import { errorText } from "@/frontend/lib/form-errors";
import { useEffect, useId, useRef, useState } from "react";
export type DeletableNews = { id: string; title: string; version: string };
// Asks, then deletes. Mounted only while a deletion is being asked about. The
// version stops it from deleting an article someone else has just edited.
export function NewsDeleteDialog({
  article,
  onClose,
  onDeleted,
}: {
  article: DeletableNews;
  onClose: () => void;
  // Runs with the dialog still open: the caller closes it or leaves the page.
  onDeleted: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  async function remove() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/v1/admin/news/" + article.id, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: article.version }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      onDeleted();
    } catch (err) {
      setError(errorText(err, "Không thể kết nối."));
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onClose={onClose}
      className="m-auto p-5 text-left text-base font-normal text-ink"
    >
      <h2 id={id} className="text-xl break-words text-brand">
        Xóa bài “{article.title}”?
      </h2>
      <p>Bài viết sẽ bị xóa hẳn, không khôi phục được.</p>
      <p role="alert">{error}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="danger min-h-11"
          disabled={busy}
          onClick={remove}
        >
          {busy ? "Đang xóa…" : "Xác nhận xóa"}
        </button>
        <button
          type="button"
          className="secondary min-h-11"
          onClick={() => dialog.current?.close()}
        >
          Hủy
        </button>
      </div>
    </dialog>
  );
}

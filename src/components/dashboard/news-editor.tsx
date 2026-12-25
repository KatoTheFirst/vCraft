"use client";
import { errorText } from "@/lib/form-errors";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { DateInput } from "@/components/date-input";
import { ImagePicker } from "@/components/image-picker";
import { FieldError, ValidForm } from "@/components/valid-form";
import { newsCategories, type NewsCategory } from "@/lib/news";

export type EditableNews = {
  id: string;
  title: string;
  content: string;
  category: NewsCategory;
  imageUrl: string | null;
  status: "draft" | "publish" | "schedule";
  // "YYYY-MM-DDTHH:mm" in Vietnam time, only for scheduled articles.
  publishAt: string;
  version: string;
};
const blank = {
  title: "",
  content: "",
  category: "NOTICE" as NewsCategory,
  imageUrl: null as string | null,
  status: "draft" as EditableNews["status"],
  publishAt: "",
};
export function NewsEditor({ article }: { article?: EditableNews }) {
  const router = useRouter();
  const [form, setForm] = useState(article ?? blank);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        link.hasAttribute("download")
      )
        return;
      if (
        link.href === location.href ||
        link.getAttribute("href")?.startsWith("#")
      )
        return;
      if (!window.confirm("Thay đổi chưa được lưu. Rời trang?")) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    // Guard browser history too; cancelled Back/Forward restores this entry.
    const currentUrl = location.href;
    const currentState = history.state;
    const pop = (event: PopStateEvent) => {
      if (!window.confirm("Thay đổi chưa được lưu. Rời trang?")) {
        event.stopImmediatePropagation();
        history.pushState(currentState, "", currentUrl);
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop, true);
    };
  }, [dirty]);
  function set(patch: Partial<typeof blank>) {
    setForm((previous) => ({ ...previous, ...patch }));
    setDirty(true);
    setError("");
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch(
        "/api/v1/admin/news" + (article ? "/" + article.id : ""),
        {
          method: article ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: form.title,
            content: form.content,
            category: form.category,
            imageUrl: form.imageUrl,
            status: form.status,
            ...(form.status === "schedule" &&
              form.publishAt && { publishAt: form.publishAt + ":00+07:00" }),
            ...(article && { version: article.version }),
          }),
        },
      );
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      setDirty(false);
      router.push("/admin/news");
      router.refresh();
    } catch (err) {
      setError(errorText(err, "Không thể kết nối."));
      setBusy(false);
    }
  }
  return (
    <section>
      <h1>{article ? "Sửa bài viết" : "Viết tin tức"}</h1>
      <p>
        <Link href="/admin/news">← Danh sách tin tức</Link>
      </p>
      <p role="status" className="text-sm text-brand">
        {dirty ? "Có thay đổi chưa lưu." : "Chưa có thay đổi."}
      </p>
      <button
        type="button"
        className="secondary"
        onClick={() => setPreview(!preview)}
      >
        {preview ? "Tiếp tục chỉnh sửa" : "Xem trước"}
      </button>
      {preview && (
        <article
          aria-label="Bản xem trước"
          className="mt-4 overflow-hidden rounded-xl border border-clay bg-peach p-5"
        >
          <p className="text-sm font-semibold text-brand">
            {newsCategories.find(([key]) => key === form.category)?.[1]}
          </p>
          <h2 className="break-words">{form.title || "Chưa có tiêu đề"}</h2>
          {form.imageUrl && (
            <Image
              src={form.imageUrl}
              alt={form.title}
              width={900}
              height={500}
              unoptimized
              className="h-auto max-h-[28rem] w-full rounded-lg object-cover"
            />
          )}
          <p className="break-words leading-8 whitespace-pre-wrap">
            {form.content || "Chưa có nội dung."}
          </p>
        </article>
      )}
      <ValidForm
        check={(): Record<string, string> =>
          form.status === "schedule" &&
          form.publishAt &&
          new Date(form.publishAt + "+07:00") <= new Date()
            ? { publishAt: "Thời điểm hẹn đăng phải ở tương lai." }
            : {}
        }
        onSubmit={save}
        hidden={preview}
        className="mt-4 space-y-4"
      >
        <label>
          Tiêu đề bài viết
          <input
            name="title"
            required
            minLength={2}
            maxLength={160}
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
          />
          <FieldError name="title" />
        </label>
        <label>
          Phân loại
          <select
            value={form.category}
            onChange={(e) => set({ category: e.target.value as NewsCategory })}
          >
            {newsCategories.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <ImagePicker
          label="Ảnh bìa"
          purpose="news"
          max={1}
          urls={form.imageUrl ? [form.imageUrl] : []}
          onChange={(urls) => set({ imageUrl: urls[0] ?? null })}
          onBusyChange={setUploading}
        />
        <label>
          Nội dung bài viết
          <textarea
            name="content"
            required
            className="min-h-80"
            maxLength={10000}
            value={form.content}
            onChange={(e) => set({ content: e.target.value })}
          />
          <small className="block font-normal">
            Cách một dòng trống để xuống đoạn. Đầu dòng gõ “## ” là đề mục nhỏ,
            “- ” là gạch đầu dòng.
          </small>
          <FieldError name="content" />
        </label>
        <label>
          Trạng thái
          <select
            value={form.status}
            onChange={(e) =>
              set({ status: e.target.value as EditableNews["status"] })
            }
          >
            <option value="draft">Bản nháp</option>
            <option value="publish">Đăng ngay</option>
            <option value="schedule">Hẹn giờ đăng</option>
          </select>
        </label>
        {form.status === "schedule" && (
          <label>
            Thời điểm đăng (giờ Việt Nam)
            <DateInput
              name="publishAt"
              type="datetime-local"
              required
              value={form.publishAt}
              onChange={(e) => set({ publishAt: e.target.value })}
            />
            <FieldError name="publishAt" />
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-peach p-3">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || uploading}>
          {busy ? "Đang lưu…" : "Lưu bài viết"}
        </button>
      </ValidForm>
    </section>
  );
}

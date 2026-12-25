"use client";
import { useEffect, useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
// Typing shows quick matches; Enter or the button lists every one (?q=).
export function NewsSearch({ initial = "" }: { initial?: string }) {
  const [query, setQuery] = useState(initial);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<{ id: string; title: string }[]>([]);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!query.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/v1/news?q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal },
        );
        const result = await response.json();
        if (!response.ok)
          throw new Error("Không thể tìm kiếm tin tức. Vui lòng thử lại.");
        if (controller.signal.aborted) return;
        setItems(result.data);
        setStatus(result.data.length ? "" : "Không tìm thấy tin tức phù hợp.");
      } catch {
        if (!controller.signal.aborted)
          setStatus("Không thể tìm kiếm tin tức. Vui lòng thử lại.");
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  return (
    <div
      className="relative mb-8"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Form
        action="/news"
        role="search"
        className="relative flex max-w-none items-stretch gap-2"
        onSubmit={() => setOpen(false)}
      >
        {/* The field itself fills the box, icon included: a click anywhere in it
            puts the caret where it belongs (A7). */}
        <Search
          size={20}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          id="news-search"
          name="q"
          aria-label="Tìm tin tức"
          type="search"
          maxLength={120}
          value={query}
          aria-controls="news-search-results"
          placeholder="Nhập từ khóa trong tiêu đề hoặc nội dung…"
          className="m-0! min-w-0 flex-1 rounded-xl! pl-10!"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setItems([]);
            setStatus(e.target.value.trim() ? "Đang tìm kiếm…" : "");
            setOpen(true);
          }}
        />
        <button className="shrink-0">Tìm</button>
      </Form>
      {open && !!query.trim() && (
        <div
          id="news-search-results"
          className="absolute inset-x-0 top-full z-20 mt-2 max-h-96 overflow-y-auto rounded-xl border border-clay bg-white p-3 shadow-lg"
        >
          <p role="status" className="text-sm">
            {status || `${items.length} kết quả`}
          </p>
          <ul className="m-0 list-none p-0">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/news/${item.id}`}
                  className="block rounded-lg p-3 text-brand hover:bg-peach focus:bg-peach"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
          {items.length > 0 && (
            <Link
              href={"/news?q=" + encodeURIComponent(query.trim())}
              className="block p-3 font-bold"
            >
              Xem mọi tin có “{query.trim()}”
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
export function NewsSearch() {
  const [query, setQuery] = useState("");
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
      <div className="flex items-center gap-2 rounded-xl border border-clay bg-white px-3 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#b5651d]">
        <Search size={20} className="shrink-0" aria-hidden="true" />
        <input
          id="news-search"
          aria-label="Tìm tin tức"
          type="search"
          maxLength={120}
          value={query}
          aria-controls="news-search-results"
          placeholder="Nhập từ khóa trong tiêu đề hoặc nội dung…"
          className="min-w-0 flex-1 border-0! bg-transparent! focus:outline-none!"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setItems([]);
            setStatus(e.target.value.trim() ? "Đang tìm kiếm…" : "");
            setOpen(true);
          }}
        />
      </div>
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
        </div>
      )}
    </div>
  );
}

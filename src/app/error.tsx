"use client";
import Link from "next/link";

// Fallback for any page without its own error boundary; never shows the error text.
export default function RootError({ reset }: { reset: () => void }) {
  return (
    <section className="mx-auto max-w-xl py-16 text-center" role="alert">
      <h1 className="text-balance">Có lỗi xảy ra</h1>
      <p className="text-pretty">
        Trang chưa tải được. Hãy thử lại; nếu vẫn lỗi, quay về trang chủ.
      </p>
      <p className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-brand px-4 py-2 text-white"
        >
          Thử lại
        </button>
        <Link
          href="/"
          className="rounded-lg border border-brand px-4 py-2 no-underline"
        >
          Về trang chủ
        </Link>
      </p>
    </section>
  );
}

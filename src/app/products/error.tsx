"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="rounded-xl bg-peach p-8">
      <h1>Không thể tải sản phẩm</h1>
      <p>Vui lòng thử lại sau.</p>
      <button onClick={reset}>Thử lại</button>{" "}
      <Link href="/">Về trang chủ</Link>
    </section>
  );
}

"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="rounded-xl bg-peach p-8">
      <h1>Không thể tải sản phẩm</h1>
      <p>Vui lòng thử lại sau.</p>
      <button onClick={reset}>Thử lại</button>
    </section>
  );
}

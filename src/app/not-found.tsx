import Link from "next/link";

export const metadata = { title: "Không tìm thấy trang · vCraft" };

// Used by every notFound() and unmatched URL; header and footer come from the root layout.
export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl py-16 text-center" role="alert">
      <p className="m-0 text-5xl font-bold text-brand">404</p>
      <h1 className="text-balance">Không tìm thấy trang</h1>
      <p className="text-pretty">
        Trang bạn mở không tồn tại hoặc không còn được công khai. Kiểm tra lại
        đường dẫn, hoặc quay về trang chính.
      </p>
      <p className="flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-lg bg-brand px-4 py-2 text-white no-underline"
        >
          Về trang chủ
        </Link>
        <Link
          href="/products"
          className="rounded-lg border border-brand px-4 py-2 no-underline"
        >
          Xem sản phẩm
        </Link>
      </p>
    </section>
  );
}

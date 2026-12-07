import Link from "next/link";
import { currentUser } from "@/services/auth";
import { Logout } from "@/components/logout";
import { destinations } from "@/lib/policy";

export async function SiteHeader() {
  const user = await currentUser();

  return (
    <header className="sticky top-0 z-50 bg-brand group-has-[[data-login-page]]/site:hidden">
      <nav
        className="mx-auto flex max-w-[70rem] flex-wrap items-center gap-4 px-[clamp(1rem,4vw,3rem)] py-3 text-white [&_a]:font-bold [&_a]:text-white [&_a]:no-underline"
        aria-label="Điều hướng chính"
      >
        <Link href="/" className="mr-auto text-2xl">
          vCraft
        </Link>
        <form
          action="/products"
          method="get"
          role="search"
          className="order-3 flex w-full items-center rounded-full bg-[#eee6ef] px-3 md:order-none md:w-auto md:flex-1"
        >
          <input
            className="min-w-0 flex-1 rounded-full! border-0! bg-transparent! text-ink!"
            type="search"
            name="q"
            maxLength={120}
            placeholder="Tìm kiếm sản phẩm"
            aria-label="Tìm kiếm"
          />
          <button
            type="submit"
            aria-label="Tìm kiếm sản phẩm"
            className="bg-transparent p-2 text-brand"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="6" />
              <path d="m15 15 6 6" />
            </svg>
          </button>
        </form>
        <div className="order-4 flex w-full justify-between gap-4 text-sm md:order-none md:w-auto">
          <Link href="/">Trang chủ</Link>
          <Link href="/products">Sản phẩm</Link>
          <Link href="/#news">Tin tức</Link>
        </div>
        {user ? (
          <>
            <Link href={destinations[user.role]}>
              {user.role === "ARTISAN"
                ? "Hồ sơ xưởng"
                : user.role === "ADMIN"
                  ? "Ban quản lý"
                  : "Tài khoản"}
            </Link>
            <Logout />
          </>
        ) : (
          <>
            <Link href="/login">Đăng nhập</Link>
          </>
        )}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="flex justify-between bg-brand px-[max(1.25rem,calc((100%-58rem)/2))] py-6 text-white uppercase [&_span]:normal-case group-has-[[data-login-page]]/site:hidden">
      <strong>VCRAFT</strong>
      <span>footer đơn giản</span>
    </footer>
  );
}

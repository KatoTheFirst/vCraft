import Link from "next/link";
import { currentUser } from "@/services/auth";
import { Logout } from "@/components/logout";
import { destinations } from "@/lib/policy";

export async function SiteHeader() {
  const user = await currentUser();

  return (
    <header className="sticky top-0 z-50 bg-brand group-has-[[data-login-page]]/site:hidden">
      <nav
        className="mx-auto flex max-w-[70rem] flex-wrap items-center gap-[0.6rem] border-b border-line bg-brand px-[clamp(1rem,4vw,3rem)] py-[0.6rem] text-white md:gap-4 [&_a]:text-[0.8rem] [&_a]:font-bold [&_a]:text-white [&_a]:no-underline [&>a:first-child]:mr-auto [&>a:first-child]:text-xl max-md:[&_a:not(:first-child)]:hidden"
        aria-label="Điều hướng chính"
      >
        <Link href="/">vCraft</Link>
        <input
          className="block min-h-[1.7rem] w-[min(13rem,58vw)]! ml-auto mr-0 rounded-full! border-0! bg-[#fff8f5]! px-[0.65rem]! py-1! text-[1rem]! text-ink! md:w-[min(16rem,28vw)]! md:mr-auto"
          type="search"
          placeholder="Hinted search text"
          aria-label="Tìm kiếm"
        />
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
            <Link href="/">Trang chủ</Link>
            <Link href="/#products">Sản phẩm</Link>
            <Link href="/#news">Tin tức</Link>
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

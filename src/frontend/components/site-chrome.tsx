import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { currentUser } from "@/backend/services/auth";
import { AccountMenu } from "@/frontend/components/account-menu";
import { LoginLink } from "@/frontend/components/login-link";
import { CartLink } from "@/frontend/components/retail/cart-link";
import { SuggestInput } from "@/frontend/components/suggest-input";
import { destinations } from "@/backend/lib/policy";

const roleNames = {
  BUYER: "Khách hàng",
  ARTISAN: "Nghệ nhân",
  ADMIN: "Quản trị viên",
};
export async function SiteHeader() {
  const user = await currentUser();

  return (
    <header className="sticky top-0 z-50 bg-brand group-has-[[data-login-page]]/site:hidden max-lg:group-has-[[data-dashboard]]/site:static">
      <nav
        className="mx-auto flex max-w-page flex-wrap items-center gap-4 max-[360px]:gap-x-2 px-[clamp(1rem,4vw,3rem)] py-3 text-white [&_a]:font-bold [&_a]:text-white [&_a]:no-underline [&>a]:-my-2 [&>a]:py-2"
        aria-label="Điều hướng chính"
      >
        <Link href="/" className="mr-auto text-2xl">
          vCraft
        </Link>
        <Form
          action="/products"
          role="search"
          className="order-3 flex w-full items-center rounded-full bg-[#eee6ef] px-3 lg:order-none lg:w-auto lg:flex-1 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#ffd2ac]"
        >
          <SuggestInput
            className="min-w-0 flex-1 rounded-full! border-0! bg-transparent! text-ink! placeholder:text-[#6b5d52] focus:outline-none!"
            type="search"
            name="q"
            maxLength={120}
            placeholder="Tìm sản phẩm, xưởng…"
            aria-label="Tìm kiếm"
          />
          <button
            type="submit"
            aria-label="Tìm kiếm sản phẩm"
            className="-my-0.5 bg-transparent p-2.5 text-brand"
          >
            <Search size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </Form>
        <div className="order-4 flex w-full justify-between gap-4 text-sm md:order-none md:w-auto [&>a]:-my-2.5 [&>a]:py-2.5">
          <Link href="/">Trang chủ</Link>
          <Link href="/products">Sản phẩm</Link>
          <Link href="/news">Tin tức</Link>
        </div>
        {(!user || user.role === "BUYER") && (
          <CartLink userId={user?.id ?? null} />
        )}
        {user ? (
          <AccountMenu
            name={user.name}
            role={roleNames[user.role]}
            home={{
              href: destinations[user.role],
              label:
                user.role === "BUYER"
                  ? "Tài khoản và đơn hàng"
                  : "Vào trang quản lý",
            }}
          />
        ) : (
          <Suspense fallback={<Link href="/login">Đăng nhập</Link>}>
            <LoginLink />
          </Suspense>
        )}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-brand text-white group-has-[[data-login-page]]/site:hidden [&_a]:text-white">
      <div className="mx-auto grid max-w-page gap-6 px-[clamp(1rem,4vw,3rem)] py-8 text-sm sm:grid-cols-[1.4fr_1fr_1fr] group-has-[[data-dashboard]]/site:py-4">
        <div>
          <strong className="text-lg">vCraft</strong>
          <p className="my-2 text-pretty">
            Làng gốm trực tuyến: giới thiệu xưởng, sản phẩm và hành trình chế
            tác của làng nghề Bát Tràng.
          </p>
        </div>
        <nav aria-label="Liên kết chính">
          <strong>Khám phá</strong>
          <ul className="m-0 list-none p-0 [&_a]:inline-block [&_a]:py-[0.7rem]">
            <li>
              <Link href="/products">Sản phẩm</Link>
            </li>
            <li>
              <Link href="/map">Bản đồ xưởng</Link>
            </li>
            <li>
              <Link href="/news">Tin tức</Link>
            </li>
            <li>
              <Link href="/credits">Nguồn ảnh</Link>
            </li>
          </ul>
        </nav>
        <div>
          <strong>Đồ án môn học – Nhóm 9</strong>
          <p className="m-0 [&_a]:inline-block [&_a]:py-[0.7rem]">
            <a
              href="https://github.com/KatoTheFirst/vCraft"
              target="_blank"
              rel="noopener noreferrer"
            >
              Mã nguồn trên GitHub
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

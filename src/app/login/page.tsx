import { AccountForm } from "@/frontend/components/account-form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { afterLogin } from "@/backend/lib/policy";
import { returnPath } from "@/shared/lib/return-path";
import { currentUser } from "@/backend/services/auth";
export const metadata = { title: "Đăng nhập" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; next?: string }>;
}) {
  const { registered, next: wanted } = await searchParams;
  const next = returnPath(wanted);
  // Also the step after a successful sign-in: the form reloads this page.
  const user = await currentUser();
  if (user) redirect(afterLogin(user.role, next));
  return (
    <div
      data-login-page
      className="relative grid min-h-svh place-items-center bg-brand px-6 pt-16 pb-28 text-white md:min-h-screen md:place-items-stretch md:p-0"
    >
      <div
        className="absolute inset-0 bg-[linear-gradient(90deg,#0000001f,#0000004d),url('/images/gom_lang_nghe.jpeg')] bg-cover bg-left-top md:right-[42%] md:bg-center"
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 bottom-[1.4rem] z-2 flex justify-center md:right-auto md:bottom-6 md:left-10 md:justify-start">
        {/* Dark panel under the contact text: it sits on a photo of any brightness. */}
        <p className="m-0 rounded-lg bg-[#24130f]/75 px-3 py-2 text-center text-[0.75rem] text-white md:text-left md:text-[0.8rem]">
          vCraft - Làng gốm trực tuyến
          <br />
          Đồ án môn học – Nhóm 9
          <br />
          <a
            href="https://github.com/KatoTheFirst/vCraft"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white!"
          >
            Mã nguồn trên GitHub
          </a>
        </p>
      </div>
      <div className="relative z-1 m-0 flex min-h-0 w-full max-w-[21.5rem] flex-col justify-start bg-brand px-6 pt-10 pb-7 md:ml-auto md:min-h-screen md:w-[min(36rem,58%)] md:max-w-none md:px-[clamp(2rem,7vw,7rem)] md:py-[clamp(2rem,7vw,6rem)]">
        <Link
          href="/"
          className="mx-auto mt-0 mb-8 text-[2rem] font-extrabold text-white no-underline md:mb-[clamp(4rem,13vh,8rem)] md:text-[clamp(2rem,4vw,3rem)]"
        >
          vCraft
        </Link>
        {registered === "1" && (
          <p
            className="mt-0 mb-4 text-center text-[0.85rem] text-[#ffe8de]"
            role="status"
          >
            Đã tạo tài khoản. Bạn có thể đăng nhập.
          </p>
        )}
        <AccountForm next={next} />
      </div>
    </div>
  );
}

import { Suspense, type ReactNode } from "react";
import { NavProgress } from "@/frontend/components/nav-progress";
import { SiteFooter, SiteHeader } from "@/frontend/components/site-chrome";
import "./fonts.css";
import "./base.css";
export const metadata = {
  title: { default: "vCraft · Làng gốm Bát Tràng", template: "%s · vCraft" },
};
export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="group/site flex min-h-screen flex-col has-[[data-login-page]]:bg-brand">
        <Suspense>
          <NavProgress />
        </Suspense>
        <SiteHeader />
        <main className="mx-auto w-full max-w-page flex-1 px-[clamp(1rem,4vw,3rem)] py-4 has-[[data-home-page]]:max-w-none has-[[data-home-page]]:p-0 has-[[data-login-page]]:max-w-none has-[[data-login-page]]:p-0 has-[[data-artisan-page]]:max-w-none has-[[data-artisan-page]]:p-0">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}

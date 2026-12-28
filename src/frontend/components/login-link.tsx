"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
// Signing in brings a customer back to the page they were reading.
export function LoginLink() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const next = pathname + (query ? "?" + query : "");
  return (
    <Link
      href={next === "/" ? "/login" : "/login?" + new URLSearchParams({ next })}
    >
      Đăng nhập
    </Link>
  );
}

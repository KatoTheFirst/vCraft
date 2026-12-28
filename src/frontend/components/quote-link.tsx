// The way from a product or a workshop to a request for that workshop (A25).
import Link from "next/link";
import type { Role } from "@prisma/client";
type Query = { product: string } | { workshop: string };
// A guest signs in first and then comes back to the filled-in form.
export function quoteHref(role: Role | undefined, query: Query) {
  const form = "/dashboard/buyer/quotes?" + new URLSearchParams(query);
  return role ? form : "/login?next=" + encodeURIComponent(form);
}
export function QuoteLink({
  role,
  query,
}: {
  // Undefined for a guest, who signs in first and then comes back to the form.
  role: Role | undefined;
  query: Query;
}) {
  if (role && role !== "BUYER")
    return (
      <p className="m-0 rounded-lg border border-clay bg-peach p-3 text-center text-sm">
        Tài khoản khách hàng mới gửi được yêu cầu báo giá.
      </p>
    );
  return (
    <Link
      href={quoteHref(role, query)}
      className="block rounded-lg bg-brand px-4 py-3 text-center font-bold text-white! no-underline"
    >
      Yêu cầu báo giá từ xưởng này
    </Link>
  );
}

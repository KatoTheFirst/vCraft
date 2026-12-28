"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  House,
  Package,
  FileText,
  Users,
  ShoppingBag,
} from "lucide-react";
import {
  dashboardNavigation,
  isDashboardItemActive,
} from "@/frontend/lib/dashboard-navigation";

const icons = {
  chart: ChartColumn,
  home: House,
  box: Package,
  document: FileText,
  people: Users,
  bag: ShoppingBag,
};
export function DashboardNavigation({
  role,
}: {
  role: keyof typeof dashboardNavigation;
}) {
  const pathname = usePathname();
  const items = dashboardNavigation[role];
  return (
    <nav
      aria-label={
        role === "admin"
          ? "Quản trị hệ thống"
          : role === "buyer"
            ? "Tài khoản khách hàng"
            : "Quản lý xưởng"
      }
      className="grid grid-cols-2 gap-2 lg:grid-cols-1"
    >
      {items.map((item) => {
        const Icon = icons[item.icon];
        const active = isDashboardItemActive(
          pathname,
          item.href,
          items[0].href,
        );
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 py-3 text-sm no-underline ${active ? "border-clay bg-peach font-bold text-brand" : "border-transparent text-ink hover:bg-peach/50"}`}
          >
            <Icon
              className="size-5 shrink-0"
              strokeWidth={1.7}
              aria-hidden="true"
            />
            <span className="text-balance">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

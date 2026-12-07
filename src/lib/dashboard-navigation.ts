export const dashboardNavigation = {
  artisan: [
    { href: "/dashboard/artisan", label: "Doanh số", icon: "chart" },
    { href: "/dashboard/artisan/profile", label: "Hồ sơ xưởng", icon: "home" },
    {
      href: "/dashboard/artisan/products",
      label: "Sản phẩm & nhật ký",
      icon: "box",
    },
    {
      href: "/dashboard/artisan/quotes",
      label: "Yêu cầu báo giá",
      icon: "document",
    },
  ],
  admin: [
    { href: "/admin", label: "Tổng quan", icon: "chart" },
    { href: "/admin/workshops", label: "Quản lý nghệ nhân", icon: "people" },
    { href: "/admin/homepage", label: "Nội dung trang chủ", icon: "home" },
    { href: "/admin/news", label: "Tin tức", icon: "document" },
  ],
} as const;
export function isDashboardItemActive(
  pathname: string,
  href: string,
  root: string,
) {
  return (
    pathname === href || (href !== root && pathname.startsWith(href + "/"))
  );
}

export const dashboardNavigation = {
  buyer: [
    { href: "/dashboard/buyer", label: "Quản lý tài khoản", icon: "people" },
    { href: "/dashboard/buyer/orders", label: "Đơn hàng", icon: "box" },
    {
      href: "/dashboard/buyer/retail-orders",
      label: "Đơn mua lẻ",
      icon: "bag",
    },
    {
      href: "/dashboard/buyer/quotes",
      label: "Yêu cầu báo giá",
      icon: "document",
    },
  ],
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
    {
      href: "/dashboard/artisan/retail-orders",
      label: "Đơn mua lẻ",
      icon: "bag",
    },
  ],
  admin: [
    { href: "/admin", label: "Tổng quan", icon: "chart" },
    { href: "/admin/workshops", label: "Quản lý nghệ nhân", icon: "people" },
    { href: "/admin/orders", label: "Đơn hàng", icon: "box" },
    { href: "/admin/retail-orders", label: "Đơn mua lẻ", icon: "bag" },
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

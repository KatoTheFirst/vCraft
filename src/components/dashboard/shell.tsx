import type { ReactNode } from "react";
import { DashboardNavigation } from "./navigation";
export function DashboardShell({
  role,
  children,
}: {
  role: "artisan" | "admin" | "buyer";
  children: ReactNode;
}) {
  return (
    <div
      data-dashboard
      className="grid items-start gap-5 rounded-2xl bg-peach p-3 max-sm:has-[[data-quotes]]:p-1.5 md:p-5 lg:grid-cols-[230px_minmax(0,1fr)]"
    >
      <aside className="rounded-xl border border-clay/20 bg-white p-3">
        <p className="mx-3 mt-2 mb-4 text-sm font-bold text-brand">
          {role === "admin"
            ? "Quản trị hệ thống"
            : role === "buyer"
              ? "Tài khoản khách hàng"
              : "Quản lý xưởng"}
        </p>
        <DashboardNavigation role={role} />
      </aside>
      <div className="dashboard-content min-w-0 rounded-xl bg-white p-4 max-sm:has-[[data-quotes]]:p-3 md:p-6 [&_h1]:mt-0 [&_h1]:font-sans [&_h1]:text-2xl [&_h1]:text-brand [&_h2]:font-sans [&_h2]:text-xl [&_h2]:text-brand [&_h3]:text-brand [&_form]:max-w-[44rem] [&_fieldset]:rounded-xl [&_fieldset]:border-clay/40 [&_legend]:px-2 [&_legend]:font-semibold [&_legend]:text-brand [&_button]:min-h-11 [&_button]:rounded-lg [&_summary]:py-3 [&_.card]:my-5 [&_.card]:rounded-xl [&_.card]:border [&_.card]:border-clay/30 [&_.card]:p-4 [&_.gallery]:flex [&_.gallery]:flex-wrap [&_.gallery]:gap-3 [&_.gallery_img]:rounded-lg [&_.warning]:rounded-lg [&_.warning]:bg-peach [&_.warning]:p-3 [&_dialog]:m-auto [&_dialog]:p-5">
        {children}
      </div>
    </div>
  );
}

import Form from "next/form";
import Link from "next/link";
import { approvals } from "@/shared/validations/moderation";
import { db } from "@/backend/lib/db";
import { listWorkshops } from "@/backend/services/moderation";
import { dashboardCounts } from "@/backend/services/dashboard";
import { WorkshopReviewList } from "@/frontend/components/workshop-review";
import { statusLabel } from "@/shared/lib/review-format";
import { requireAdmin } from "../../guard";
const registeredStatuses: string[] = approvals.filter((a) => a !== "PENDING");
export const metadata = { title: "Quản lý nghệ nhân" };
export default async function Workshops({
  searchParams,
}: PageProps<"/admin/workshops">) {
  const user = await requireAdmin();
  const raw = await searchParams;
  const registered =
    raw.view === "registered" ||
    [...registeredStatuses, "ALL"].includes(String(raw.status ?? ""));
  const status = registered
    ? registeredStatuses.includes(String(raw.status))
      ? raw.status
      : "ALL"
    : "PENDING";
  const [result, counts] = await Promise.all([
    listWorkshops(db, user, { ...raw, status }, registered),
    dashboardCounts(user),
  ]);
  const link = (page: number) =>
    "?" +
    new URLSearchParams({
      view: registered ? "registered" : "pending",
      status: result.status,
      q: result.q,
      page: String(page),
    });
  const tabStyle =
    "inline-block min-h-11 rounded-lg border px-4 py-3 text-sm font-semibold no-underline ";
  return (
    <section>
      <h1>Quản lý nghệ nhân</h1>
      <p className="text-sm text-brand">
        Tra cứu hồ sơ và xem đầy đủ thông tin trước khi đưa ra quyết định.
      </p>
      <nav aria-label="Nhóm hồ sơ" className="mb-5 flex flex-wrap gap-2">
        <Link
          href={`?view=pending&q=${encodeURIComponent(result.q)}`}
          aria-current={!registered ? "page" : undefined}
          className={
            tabStyle + (!registered ? "border-clay bg-peach" : "border-line")
          }
        >
          Chờ duyệt ({counts.pending})
        </Link>
        <Link
          href={`?view=registered&q=${encodeURIComponent(result.q)}`}
          aria-current={registered ? "page" : undefined}
          className={
            tabStyle + (registered ? "border-clay bg-peach" : "border-line")
          }
        >
          Đã đăng ký
        </Link>
      </nav>
      <Form
        action="/admin/workshops"
        key={"filters:" + link(result.page)}
        className="filters rounded-xl bg-peach/40 p-4"
        role="search"
      >
        <input
          type="hidden"
          name="view"
          value={registered ? "registered" : "pending"}
        />
        {registered && (
          <label>
            Trạng thái
            <select name="status" defaultValue={result.status}>
              <option value="ALL">Tất cả đã đăng ký</option>
              {approvals
                .filter((a) => a !== "PENDING")
                .map((a) => (
                  <option key={a} value={a}>
                    {statusLabel[a]}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Tên xưởng hoặc email
          <input
            name="q"
            type="search"
            defaultValue={result.q}
            maxLength={100}
          />
        </label>
        <button>Tìm kiếm</button>
      </Form>
      <WorkshopReviewList key={link(result.page)} items={result.items} />
      <nav aria-label="Phân trang" className="mt-5 flex flex-wrap gap-4">
        {result.page > 1 && (
          <Link href={link(result.page - 1)}>← Trang trước</Link>
        )}
        <span>Trang {result.page}</span>
        {result.hasNext && (
          <Link href={link(result.page + 1)}>Trang sau →</Link>
        )}
      </nav>
    </section>
  );
}

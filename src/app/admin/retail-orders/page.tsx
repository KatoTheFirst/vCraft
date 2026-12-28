// The board reads retail orders; nothing here changes one.
import Link from "next/link";
import { Row, Rows } from "@/frontend/components/facts";
import { Money, MoneyNote } from "@/frontend/components/money";
import { db } from "@/backend/lib/db";
import { formatDateTime } from "@/shared/lib/format";
import { retailStateLabels } from "@/shared/lib/retail";
import { adminRetailOrders } from "@/backend/services/retail";
import { adminRetailQuery } from "@/shared/validations/retail";
import { requireAdmin } from "../guard";
export const metadata = { title: "Đơn mua lẻ" };
export default async function AdminRetailOrders({
  searchParams,
}: PageProps<"/admin/retail-orders">) {
  const admin = await requireAdmin();
  const { page, state } = adminRetailQuery.parse(await searchParams);
  const { items, hasNext } = await adminRetailOrders(db, admin, {
    page,
    state,
  });
  const href = (to: { page?: number; state?: string }) => {
    const params = new URLSearchParams();
    if (to.state) params.set("state", to.state);
    if (to.page && to.page > 1) params.set("page", String(to.page));
    return "?" + params;
  };
  return (
    <section>
      <h1>Đơn mua lẻ</h1>
      <p className="text-sm">Chỉ xem. Người mua và xưởng tự xử lý đơn.</p>
      <MoneyNote />
      <nav aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-4">
        {[undefined, ...Object.keys(retailStateLabels)].map((key) => (
          <Link
            key={key ?? "all"}
            href={href({ state: key })}
            aria-current={state === key ? "page" : undefined}
            className={`inline-block py-2 ${state === key ? "font-bold" : ""}`}
          >
            {key
              ? retailStateLabels[key as keyof typeof retailStateLabels]
              : "Tất cả"}
          </Link>
        ))}
      </nav>
      {!items.length && <p role="status">Không có đơn nào.</p>}
      <ul className="m-0 list-none p-0">
        {items.map((order) => (
          <li key={order.id} className="card">
            <p className="m-0 flex flex-wrap items-center gap-3">
              <strong>{order.code}</strong>
              <span className="badge">{retailStateLabels[order.state]}</span>
              <span className="text-sm">{formatDateTime(order.createdAt)}</span>
            </p>
            <Rows>
              <Row name="Xưởng">{order.artisan.name}</Row>
              <Row name="Người mua">{order.buyer.name}</Row>
              <Row name="Món">
                {order.items.map((item, i) => (
                  <span key={i} className="block break-words">
                    {item.name} × {item.quantity}
                  </span>
                ))}
              </Row>
              <Row name="Tổng tiền">
                <Money value={order.total} />
              </Row>
              {order.cancelReason && (
                <Row name="Lý do hủy">{order.cancelReason}</Row>
              )}
            </Rows>
          </li>
        ))}
      </ul>
      <nav aria-label="Trang đơn mua lẻ" className="flex gap-4">
        {page > 1 && (
          <Link href={href({ state, page: page - 1 })}>Trang trước</Link>
        )}
        {hasNext && (
          <Link href={href({ state, page: page + 1 })}>Trang sau</Link>
        )}
      </nav>
    </section>
  );
}

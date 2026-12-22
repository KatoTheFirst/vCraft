import { canFulfil } from "@/lib/workshop-access";
import { statusLabel } from "@/components/review-format";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { orderLabel } from "@/lib/quote-states";
import { formatVnd } from "@/lib/format";
import { SettleHold } from "@/components/settle-hold";
import { ADMIN_RELEASE_AFTER_DAYS, overdueBefore } from "@/services/escrow";
import { ADMIN_ORDER_FILTERS, adminOrders } from "@/services/quotations";
import { pageNumber } from "@/validations/quotation";
import { requireAdmin } from "../guard";
export default async function AdminOrders({
  searchParams,
}: PageProps<"/admin/orders">) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const page = pageNumber.catch(1).parse(query.page);
  const filter = ADMIN_ORDER_FILTERS.find((f) => f === query.filter);
  const { items, hasNext } = await adminOrders(db, admin, page, filter);
  const overdue = overdueBefore();
  const href = (to: number) =>
    "?" + (filter ? "filter=" + filter + "&" : "") + "page=" + to;
  const filters = [
    [undefined, "Tất cả"],
    ["overdue", `Chờ xác nhận quá ${ADMIN_RELEASE_AFTER_DAYS} ngày`],
    ["disputed", "Có khiếu nại"],
  ] as const;
  return (
    <section>
      <h1>Đơn hàng mua buôn</h1>
      <p className="text-sm">
        Gồm các đơn người mua đã chọn xưởng, kèm tiến độ và tiền (mô phỏng) của
        từng xưởng.
      </p>
      <nav aria-label="Lọc đơn hàng" className="flex flex-wrap gap-4">
        {filters.map(([key, label]) => (
          <Link
            key={label}
            href={key ? "?filter=" + key : "?"}
            aria-current={filter === key ? "page" : undefined}
            className={filter === key ? "font-bold" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {!items.length && <p role="status">Không có đơn nào.</p>}
      <ul className="m-0 list-none p-0">
        {items.map((o) => (
          <li key={o.id} className="card">
            <h2 className="mt-0 line-clamp-2 break-words">{o.description}</h2>
            <p>
              <strong>
                {orderLabel(
                  o.state,
                  o.recipients.every(
                    (r) =>
                      !r.bid!.acceptedQuantity ||
                      !!r.bid!.cancelledAt ||
                      r.bid!.holds.some((h) => h.status !== "REFUNDED"),
                  ),
                  o.recipients.some((r) =>
                    r.bid!.holds.some((h) => h.status === "HELD"),
                  ),
                )}
              </strong>{" "}
              · {o.category} · {o.quantity} sản phẩm · Giao trước{" "}
              {formatDate(o.deadline)} · Người mua {o.buyer.name}
            </p>
            <ul>
              {o.recipients.map((r, i) => {
                const bid = r.bid!;
                const banned = r.artisan.approval === "BANNED";
                const delivered =
                  bid.deliveredQuantity === bid.acceptedQuantity;
                return (
                  <li key={i}>
                    {r.artisan.name}: nhận {bid.acceptedQuantity}, đã giao{" "}
                    {bid.deliveredQuantity}
                    {" · hẹn hoàn thành " + formatDate(bid.completionDate)}
                    {bid.cancelledAt && " · đã hủy"}
                    {!bid.acceptedQuantity && " · người mua đã chọn lại xưởng"}
                    {!canFulfil(r.artisan.approval) &&
                      " · xưởng " +
                        statusLabel[r.artisan.approval].toLowerCase()}
                    {!bid.holds.length && " · chưa thanh toán"}
                    {bid.holds.map((h) => {
                      const open =
                        h.status === "HELD" &&
                        r.artisan.approval !== "SUSPENDED";
                      const release =
                        open &&
                        delivered &&
                        (banned ||
                          !!h.disputedAt ||
                          (!!bid.deliveredAt &&
                            bid.deliveredAt < overdue &&
                            h.heldAt < overdue));
                      const refund = open && (banned || !!h.disputedAt);
                      return (
                        <div key={h.id}>
                          {h.status === "HELD"
                            ? "Đang giữ"
                            : h.status === "RELEASED"
                              ? "Đã giải ngân"
                              : "Đã hoàn"}{" "}
                          {formatVnd(h.amount.toFixed(0))} (mô phỏng)
                          {h.settleReason && " · " + h.settleReason}
                          {h.disputedAt && <p>Khiếu nại: {h.disputeNote}</p>}
                          {(release || refund) && (
                            <SettleHold
                              id={h.id}
                              seen={{
                                deliveredQuantity: bid.deliveredQuantity,
                                disputed: !!h.disputedAt,
                              }}
                              release={release}
                              refund={refund}
                            />
                          )}
                        </div>
                      );
                    })}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      <nav aria-label="Trang đơn hàng" className="flex gap-4">
        {page > 1 && <Link href={href(page - 1)}>Trang trước</Link>}
        {hasNext && <Link href={href(page + 1)}>Trang sau</Link>}
      </nav>
    </section>
  );
}

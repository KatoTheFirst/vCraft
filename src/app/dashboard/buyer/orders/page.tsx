import Link from "next/link";
import { db } from "@/backend/lib/db";
import { formatDate } from "@/shared/lib/format";
import { Row, Rows } from "@/frontend/components/facts";
import { Money, MoneyNote } from "@/frontend/components/money";
import { statusLabel } from "@/frontend/components/quote-status";
import { afterReleases } from "@/backend/services/escrow";
import { listQuotes } from "@/backend/services/quotations";
import { pageNumber } from "@/shared/validations/quotation";
import { requireBuyer } from "../guard";
export const metadata = { title: "Đơn hàng" };
const holdName = {
  HELD: "Tiền đang giữ",
  RELEASED: "Tiền đã trả",
  REFUNDED: "Tiền đã hoàn",
};
export default async function BuyerOrders({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireBuyer();
  const page = pageNumber.catch(1).parse((await searchParams).page);
  const { items, hasNext } = await afterReleases(db, user, () =>
    listQuotes(db, user, page, { orders: true }),
  );
  return (
    <section>
      <h1>Đơn hàng</h1>
      {items.length > 0 && <MoneyNote />}
      {!items.length && (
        <p role="status">
          Chưa có đơn hàng. Đơn xuất hiện ở đây sau khi bạn chọn xưởng cho một{" "}
          <Link href="/dashboard/buyer/quotes">yêu cầu báo giá</Link>.
        </p>
      )}
      <ul className="m-0 list-none p-0">
        {items.map((o) => {
          const chosen = o.recipients.flatMap((r) =>
            r.bid && r.bid.acceptedQuantity > 0
              ? [{ name: r.name, ...r.bid }]
              : [],
          );
          const total = chosen.reduce(
            (sum, b) =>
              b.cancelledAt
                ? sum
                : sum + BigInt(b.unitPrice) * BigInt(b.acceptedQuantity),
            BigInt(0),
          );
          // Every payment of the order, including one taken back by reselect.
          const holds = o.recipients.flatMap((r) => r.bid?.holds ?? []);
          const sum = (status: string) =>
            holds.reduce(
              (s, h) => (h.status === status ? s + BigInt(h.amount) : s),
              BigInt(0),
            );
          const refunded = sum("REFUNDED");
          return (
            <li key={o.id} className="card">
              <p className="m-0 flex flex-wrap items-center gap-3">
                <strong>{o.code}</strong>
                <span className="badge">{statusLabel(o, true)}</span>
              </p>
              <h2 className="mt-2 line-clamp-2 break-words">{o.description}</h2>
              <Rows>
                <Row name="Phân loại">{o.category}</Row>
                <Row name="Số lượng">{o.quantity} sản phẩm</Row>
                <Row name="Giao trước">{formatDate(o.deadline)}</Row>
              </Rows>
              <ul className="m-0 list-none p-0">
                {chosen.map((b) => (
                  <li key={b.id} className="mt-4">
                    <strong>{b.name}</strong>
                    <Rows>
                      <Row name="Số lượng">{b.acceptedQuantity}</Row>
                      <Row name="Đã giao">
                        {b.cancelledAt ? "Đã hủy" : b.deliveredQuantity}
                      </Row>
                      {b.holds.map((h) => (
                        <Row key={h.id} name={holdName[h.status]}>
                          <Money value={h.amount} />
                        </Row>
                      ))}
                    </Rows>
                  </li>
                ))}
              </ul>
              <h3 className="mt-4 mb-0 text-base">Cả đơn</h3>
              <Rows>
                <Row name="Giá trị đơn">
                  <Money value={total} />
                </Row>
                <Row name="Thanh toán">
                  {o.paid
                    ? "Đã thanh toán"
                    : o.state === "CANCELLED"
                      ? "Đơn đã hủy"
                      : "Chưa thanh toán"}
                </Row>
                <Row name="Đang giữ">
                  <Money value={sum("HELD")} />
                </Row>
                <Row name="Đã trả cho xưởng">
                  <Money value={sum("RELEASED")} />
                </Row>
                {refunded > BigInt(0) && (
                  <Row name="Đã hoàn">
                    <Money value={refunded} />
                  </Row>
                )}
              </Rows>
              <p className="flex flex-wrap items-center gap-4">
                <Link href={"/dashboard/buyer/quotes?id=" + o.id}>
                  Xem chi tiết
                </Link>
                {o.due !== "0" && !o.canReselect && (
                  <Link href={`/dashboard/buyer/orders/${o.id}/payment`}>
                    Thanh toán <Money value={o.due} />
                  </Link>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      <nav aria-label="Trang đơn hàng" className="flex gap-4">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </section>
  );
}

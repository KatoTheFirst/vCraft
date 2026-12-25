import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { Money } from "@/components/money";
import { statusLabel } from "@/components/quote-status";
import { afterReleases } from "@/services/escrow";
import { listQuotes } from "@/services/quotations";
import { pageNumber } from "@/validations/quotation";
import { requireBuyer } from "../guard";
export const metadata = { title: "Đơn hàng" };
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
          const sum = (status: string) => (
            <Money
              value={holds.reduce(
                (s, h) => (h.status === status ? s + BigInt(h.amount) : s),
                BigInt(0),
              )}
            />
          );
          return (
            <li key={o.id} className="card">
              <p className="m-0 flex flex-wrap items-center gap-3">
                <strong>{o.code}</strong>
                <span className="badge">{statusLabel(o, true)}</span>
              </p>
              <h2 className="mt-2 line-clamp-2 break-words">{o.description}</h2>
              <p>
                {o.category} · {o.quantity} sản phẩm · Giao trước{" "}
                {formatDate(o.deadline)}
              </p>
              <ul>
                {chosen.map((b) => (
                  <li key={b.id}>
                    {b.name}:{" "}
                    {b.cancelledAt
                      ? "Đã hủy"
                      : `Xưởng nhận làm ${b.acceptedQuantity} · Đã giao ${b.deliveredQuantity}`}
                    {b.holds.map((h) => (
                      <span key={h.id}>
                        {" · "}
                        {h.status === "HELD"
                          ? "đang giữ"
                          : h.status === "RELEASED"
                            ? "đã trả cho xưởng"
                            : "đã hoàn"}{" "}
                        <Money value={h.amount} /> (mô phỏng)
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
              <p>
                Giá trị đơn <Money value={total} /> (mô phỏng) ·{" "}
                {o.paid
                  ? "Đã thanh toán mô phỏng"
                  : o.state === "CANCELLED"
                    ? "Đơn đã hủy"
                    : "Chưa thanh toán"}
                {holds.length > 0 && (
                  <span className="block">
                    Đang giữ {sum("HELD")} · Đã trả cho xưởng {sum("RELEASED")}{" "}
                    · Đã hoàn {sum("REFUNDED")} (mô phỏng)
                  </span>
                )}
              </p>
              <p className="flex flex-wrap items-center gap-4">
                <Link href={"/dashboard/buyer/quotes?id=" + o.id}>
                  Xem chi tiết
                </Link>
                {o.due !== "0" && !o.canReselect && (
                  <Link href={`/dashboard/buyer/orders/${o.id}/payment`}>
                    Thanh toán <Money value={o.due} /> (mô phỏng)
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

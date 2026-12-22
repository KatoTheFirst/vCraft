import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate, formatVnd } from "@/lib/format";
import { orderStates, quoteStateLabels } from "@/lib/quote-states";
import { listQuotes } from "@/services/quotations";
import { pageNumber } from "@/validations/quotation";
import { requireBuyer } from "../guard";
export default async function BuyerOrders({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireBuyer();
  const page = pageNumber.catch(1).parse((await searchParams).page);
  const { items, hasNext } = await listQuotes(db, user, page, {
    states: orderStates,
  });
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
            (sum, b) => sum + BigInt(b.unitPrice) * BigInt(b.acceptedQuantity),
            BigInt(0),
          );
          return (
            <li key={o.id} className="card">
              <h2 className="mt-0 line-clamp-2 break-words">{o.description}</h2>
              <p>
                <strong>{quoteStateLabels[o.state]}</strong> · {o.category} ·{" "}
                {o.quantity} sản phẩm · Giao trước {formatDate(o.deadline)}
              </p>
              <ul>
                {chosen.map((b) => (
                  <li key={b.id}>
                    {b.name}: nhận {b.acceptedQuantity}, đã giao{" "}
                    {b.deliveredQuantity}
                  </li>
                ))}
              </ul>
              <p>
                Giá trị đơn {formatVnd(total)} ·{" "}
                {o.mockPaidAmount
                  ? "Đã thanh toán mô phỏng"
                  : "Chưa thanh toán"}
              </p>
              <Link href={"/dashboard/buyer/quotes?id=" + o.id}>
                Xem chi tiết
              </Link>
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

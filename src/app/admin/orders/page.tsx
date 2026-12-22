import { canFulfil } from "@/lib/workshop-access";
import { statusLabel } from "@/components/review-format";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { quoteStateLabels } from "@/lib/quote-states";
import { adminOrders } from "@/services/quotations";
import { pageNumber } from "@/validations/quotation";
import { requireAdmin } from "../guard";
export default async function AdminOrders({
  searchParams,
}: PageProps<"/admin/orders">) {
  const admin = await requireAdmin();
  const page = pageNumber.catch(1).parse((await searchParams).page);
  const { items, hasNext } = await adminOrders(db, admin, page);
  return (
    <section>
      <h1>Đơn hàng mua buôn</h1>
      <p className="text-sm">
        Chỉ xem. Gồm các đơn người mua đã chọn xưởng, kèm tiến độ từng xưởng.
      </p>
      {!items.length && <p role="status">Chưa có đơn nào đã chọn xưởng.</p>}
      <ul className="m-0 list-none p-0">
        {items.map((o) => (
          <li key={o.id} className="card">
            <h2 className="mt-0 line-clamp-2 break-words">{o.description}</h2>
            <p>
              <strong>{quoteStateLabels[o.state]}</strong> · {o.category} ·{" "}
              {o.quantity} sản phẩm · Giao trước {formatDate(o.deadline)} ·
              Người mua {o.buyer.name} ·{" "}
              {o.mockPaidAt ? "đã thanh toán mô phỏng" : "chưa thanh toán"}
            </p>
            <ul>
              {o.recipients.map((r, i) => (
                <li key={i}>
                  {r.artisan.name}: nhận {r.bid!.acceptedQuantity}, đã giao{" "}
                  {r.bid!.deliveredQuantity}
                  {!canFulfil(r.artisan.approval) &&
                    " · xưởng " + statusLabel[r.artisan.approval].toLowerCase()}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <nav aria-label="Trang đơn hàng" className="flex gap-4">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </section>
  );
}

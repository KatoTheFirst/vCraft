import Link from "next/link";
import { db } from "@/backend/lib/db";
import { listRetailOrders } from "@/backend/services/retail";
import { pageNumber } from "@/shared/validations/quotation";
import { RetailOrderCard } from "@/frontend/components/retail/order-card";
import { requireBuyer } from "../guard";
export const metadata = { title: "Đơn mua lẻ" };
export default async function BuyerRetailOrders({
  searchParams,
}: PageProps<"/dashboard/buyer/retail-orders">) {
  const user = await requireBuyer();
  const raw = await searchParams;
  const page = pageNumber.catch(1).parse(raw.page);
  const { items, hasNext } = await listRetailOrders(db, user, page);
  // Coming back to an old ?placed= address: say it only while it is still true.
  const placed = Number(raw.placed);
  const justPlaced =
    page === 1 &&
    placed >= 1 &&
    items.slice(0, placed).every((order) => order.state === "PLACED");
  return (
    <section>
      <h1>Đơn mua lẻ</h1>
      {justPlaced && (
        <p role="status" className="warning font-semibold">
          {placed > 1
            ? `Đã đặt ${placed} đơn, mỗi xưởng một đơn.`
            : "Đã đặt hàng."}
        </p>
      )}
      {!items.length && (
        <p role="status">
          Chưa có đơn mua lẻ. <Link href="/products">Xem sản phẩm</Link>
        </p>
      )}
      <ul className="m-0 list-none p-0">
        {items.map((order) => (
          <RetailOrderCard key={order.id} order={order} buyer full={false} />
        ))}
      </ul>
      <nav aria-label="Trang đơn mua lẻ" className="flex gap-4">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </section>
  );
}

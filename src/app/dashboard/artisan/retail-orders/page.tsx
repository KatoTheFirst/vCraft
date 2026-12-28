import Link from "next/link";
import { db } from "@/backend/lib/db";
import { listRetailOrders } from "@/backend/services/retail";
import { pageNumber } from "@/shared/validations/quotation";
import { RetailOrderCard } from "@/frontend/components/retail/order-card";
import { canFulfil } from "@/shared/lib/workshop-access";
import { requireArtisan } from "../guard";
export const metadata = { title: "Đơn mua lẻ" };
export default async function ArtisanRetailOrders({
  searchParams,
}: PageProps<"/dashboard/artisan/retail-orders">) {
  const user = await requireArtisan();
  if (!user.profile || !canFulfil(user.profile.approval))
    return (
      <section>
        <h1>Đơn mua lẻ</h1>
        <p>Xưởng cần được duyệt và đang hoạt động để xử lý đơn mua lẻ.</p>
      </section>
    );
  const page = pageNumber.catch(1).parse((await searchParams).page);
  const { items, hasNext } = await listRetailOrders(db, user, page);
  return (
    <section>
      <h1>Đơn mua lẻ</h1>
      {!items.length && <p role="status">Chưa có đơn mua lẻ.</p>}
      <ul className="m-0 list-none p-0">
        {items.map((order) => (
          <RetailOrderCard key={order.id} order={order} buyer={false} full />
        ))}
      </ul>
      <nav aria-label="Trang đơn mua lẻ" className="flex gap-4">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </section>
  );
}

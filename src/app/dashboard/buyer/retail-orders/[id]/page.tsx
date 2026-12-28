import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/backend/lib/db";
import { listRetailOrders } from "@/backend/services/retail";
import { RetailOrderCard } from "@/frontend/components/retail/order-card";
import { requireBuyer } from "../../guard";
export const metadata = { title: "Chi tiết đơn mua lẻ" };
export default async function BuyerRetailOrder({
  params,
}: PageProps<"/dashboard/buyer/retail-orders/[id]">) {
  const user = await requireBuyer();
  const { id } = await params;
  // Someone else's order is simply not found.
  const order = /^[A-Za-z0-9_-]{1,64}$/.test(id)
    ? (await listRetailOrders(db, user, 1, id)).items[0]
    : undefined;
  if (!order) notFound();
  return (
    <section>
      <h1>Đơn {order.code}</h1>
      <Link href="/dashboard/buyer/retail-orders" className="inline-block py-2">
        ← Tất cả đơn mua lẻ
      </Link>
      <ul className="m-0 list-none p-0">
        <RetailOrderCard order={order} buyer full />
      </ul>
    </section>
  );
}

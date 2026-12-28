import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/backend/lib/db";
import { listQuotes } from "@/backend/services/quotations";
import { afterReleases } from "@/backend/services/escrow";
import { Money } from "@/frontend/components/money";
import { PaymentForm } from "@/frontend/components/payment-form";
import { requireBuyer } from "../../../guard";
export const metadata = { title: "Thanh toán mô phỏng" };
export default async function PaymentPage({
  params,
}: PageProps<"/dashboard/buyer/orders/[id]/payment">) {
  const user = await requireBuyer();
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) notFound();
  const { items } = await afterReleases(db, user, () =>
    listQuotes(db, user, 1, { id, orders: true }),
  );
  const order = items[0];
  if (!order) notFound();
  const detail = "/dashboard/buyer/quotes?id=" + order.id;
  const shares = order.recipients.flatMap(({ name, bid }) =>
    bid &&
    bid.acceptedQuantity > 0 &&
    !bid.cancelledAt &&
    !bid.holds.some((h) => h.status !== "REFUNDED")
      ? [{ name, bid }]
      : [],
  );
  return (
    <section className="max-w-3xl">
      <h1>Thanh toán đơn {order.code}</h1>
      <p className="warning font-bold">Mô phỏng, không chuyển tiền thật.</p>
      {!shares.length ? (
        <p role="status">
          Đơn này không còn khoản nào cần thanh toán.{" "}
          <Link href={detail}>Xem đơn {order.code}</Link>
        </p>
      ) : (
        <>
          <p className="line-clamp-2 break-words">{order.description}</p>
          <table className="w-full border-collapse text-left [&_td]:border-b [&_td]:border-line [&_td]:py-2 [&_th]:border-b [&_th]:border-line [&_th]:py-2">
            <thead>
              <tr>
                <th scope="col">Xưởng</th>
                <th scope="col" className="text-right!">
                  Thành tiền
                </th>
              </tr>
            </thead>
            <tbody>
              {shares.map(({ name, bid }) => (
                <tr key={bid.id}>
                  <td>
                    {name}
                    <span className="block text-sm">
                      {bid.acceptedQuantity} × <Money value={bid.unitPrice} />
                    </span>
                  </td>
                  <td className="text-right">
                    <Money
                      value={
                        BigInt(bid.unitPrice) * BigInt(bid.acceptedQuantity)
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Tổng cộng (mô phỏng)</th>
                <td className="text-right text-xl font-bold">
                  <Money value={order.due} />
                </td>
              </tr>
            </tfoot>
          </table>
          <PaymentForm
            id={order.id}
            version={order.version}
            code={order.code}
            amount={order.due}
            // Plain words on purpose: no banking app can read a payment in it.
            qr={await QRCode.toDataURL(
              `VCRAFT MO PHONG | ${order.code} | ${order.due}`,
              { margin: 2, width: 240 },
            )}
            detail={detail}
          />
          <p className="text-sm">
            Hệ thống giữ khoản tiền mô phỏng này và chỉ trả cho từng xưởng sau
            khi bạn xác nhận đã nhận hàng.
          </p>
          <Link href={detail}>← Quay lại đơn {order.code}</Link>
        </>
      )}
    </section>
  );
}

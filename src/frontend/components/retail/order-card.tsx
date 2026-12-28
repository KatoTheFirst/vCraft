import Link from "next/link";
import { Money } from "@/frontend/components/money";
import { formatDateTime, formatPhone } from "@/shared/lib/format";
import { retailStateLabels } from "@/shared/lib/retail";
import type { RetailOrderView } from "@/backend/services/retail";
import { RetailActions } from "./order-actions";

// One retail order, for the customer or the workshop. `full` adds delivery.
export function RetailOrderCard({
  order,
  buyer,
  full,
}: {
  order: RetailOrderView;
  buyer: boolean;
  full: boolean;
}) {
  return (
    <li className="card">
      <p className="m-0 flex flex-wrap items-center gap-3">
        <strong>{order.code}</strong>
        <span className="badge">{retailStateLabels[order.state]}</span>
        <span className="text-sm">{formatDateTime(order.createdAt)}</span>
      </p>
      {buyer && (
        <p className="mt-2 mb-0 break-words">
          <Link
            className="inline-block py-2 font-semibold"
            href={"/artisan/" + order.workshop.slug}
          >
            {order.workshop.name}
          </Link>
        </p>
      )}
      <ul className="my-2 list-none p-0">
        {order.items.map((item) => (
          <li
            key={item.productId}
            className="flex flex-wrap justify-between gap-x-4 border-b border-line py-2"
          >
            <span className="min-w-0 break-words">
              {item.name} × {item.quantity}
            </span>
            <span className="ml-auto">
              <Money value={BigInt(item.unitPrice) * BigInt(item.quantity)} />
            </span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-right">
        Tổng (trả khi nhận, mô phỏng):{" "}
        <strong>
          <Money value={order.total} />
        </strong>
      </p>
      {order.cancelReason && (
        <p className="mb-0 text-sm break-words">{order.cancelReason}</p>
      )}
      {full && (
        <dl className="facts text-sm">
          <dt>Người nhận</dt>
          <dd>{order.recipientName}</dd>
          <dt>Điện thoại</dt>
          <dd>{formatPhone(order.phone)}</dd>
          <dt>Địa chỉ</dt>
          <dd className="whitespace-pre-line">{order.address}</dd>
          {order.note && (
            <>
              <dt>Ghi chú</dt>
              <dd className="whitespace-pre-line">{order.note}</dd>
            </>
          )}
        </dl>
      )}
      {!full && (
        <p className="mb-0">
          <Link
            className="inline-block py-2"
            href={"/dashboard/buyer/retail-orders/" + order.id}
          >
            Xem chi tiết<span className="sr-only"> đơn {order.code}</span>
          </Link>
        </p>
      )}
      <div className="mt-2">
        <RetailActions
          id={order.id}
          code={order.code}
          state={order.state}
          buyer={buyer}
        />
      </div>
    </li>
  );
}

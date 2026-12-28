import Form from "next/form";
import Link from "next/link";
import { InviteWorkshops } from "@/frontend/components/invite-workshops";
import { Row, Rows } from "@/frontend/components/facts";
import { Money, MoneyNote } from "@/frontend/components/money";
import { statusLabel } from "@/shared/lib/review-format";
import { SettleHold } from "@/frontend/components/settle-hold";
import { db } from "@/backend/lib/db";
import { formatDate, formatFullDate } from "@/shared/lib/format";
import { orderTypeLabels, type OrderType } from "@/shared/lib/order-limits";
import {
  orderLabel,
  quoteStateLabels,
  sentStates,
} from "@/shared/lib/quote-states";
import { canFulfil } from "@/shared/lib/workshop-access";
import {
  adminOrders,
  invitableWorkshops,
} from "@/backend/services/admin-orders";
import {
  ADMIN_RELEASE_AFTER_DAYS,
  afterReleases,
  autoReleaseAt,
} from "@/backend/services/escrow";
import {
  adminOrderQuery,
  type AdminOrderQuery,
} from "@/shared/validations/quotation";
import { requireAdmin } from "../guard";
type Order = Awaited<ReturnType<typeof adminOrders>>["items"][number];
type Share = Order["recipients"][number];
type Workshop = { id: string; name: string };
const filters = [
  [undefined, "Tất cả"],
  ["short", "Đơn thiếu xưởng"],
  ["waiting", "Chờ khách xác nhận"],
  ["disputed", "Có khiếu nại"],
] as const;
function href(query: Partial<AdminOrderQuery>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value && !(key === "page" && value === 1))
      params.set(key, String(value));
  return "?" + params;
}
const isOpen = (o: Order) =>
  o.state === "SENT_TO_ARTISANS" || o.state === "ARTISANS_BIDDING";
function label(o: Order) {
  const bids = o.recipients.map((r) => r.bid);
  return orderLabel(
    o.state,
    bids.every(
      (b) =>
        !b.acceptedQuantity ||
        !!b.cancelledAt ||
        b.holds.some((h) => h.status !== "REFUNDED"),
    ),
    bids.some((b) => b.holds.some((h) => h.status === "HELD")),
    bids.some((b) => b.cancelledAt),
  );
}
const disputed = (o: Order) =>
  o.recipients.some(({ bid }) =>
    bid.holds.some((h) => h.status === "HELD" && h.disputedAt),
  );
const holdName = {
  HELD: "Tiền đang giữ",
  RELEASED: "Tiền đã giải ngân",
  REFUNDED: "Tiền đã hoàn",
};
function Holds({
  share: { artisan, bid },
  buyer,
}: {
  share: Share;
  buyer: string;
}) {
  const delivered = bid.deliveredQuantity === bid.acceptedQuantity;
  return bid.holds.map((h) => {
    const held = h.status === "HELD";
    const locked = artisan.approval === "SUSPENDED";
    // An undisputed delivery settles by itself; the admin decides the rest.
    const decide =
      held && !locked && (artisan.approval === "BANNED" || !!h.disputedAt);
    return (
      <div key={h.id}>
        {h.disputedAt && <p>Khiếu nại: {h.disputeNote}</p>}
        {held && locked && <p>Tạm dừng vì xưởng đang bị khóa</p>}
        {held &&
          !h.disputedAt &&
          delivered &&
          bid.deliveredAt &&
          canFulfil(artisan.approval) && (
            <p>
              Chờ khách xác nhận. Tự giải ngân ngày{" "}
              {formatFullDate(autoReleaseAt(h.heldAt, bid.deliveredAt))} nếu
              khách không phản hồi
            </p>
          )}
        {decide && (
          <SettleHold
            id={h.id}
            seen={{
              deliveredQuantity: bid.deliveredQuantity,
              disputed: !!h.disputedAt,
            }}
            amount={h.amount.toFixed(0)}
            workshop={artisan.name}
            buyer={buyer}
            release={delivered}
            refund
          />
        )}
      </div>
    );
  });
}
function OrderCard({ o, workshops }: { o: Order; workshops: Workshop[] }) {
  const need = o.quantity - o.missing;
  const short = isOpen(o) && !o.onlyArtisan && o.offered < need;
  return (
    <li className="card">
      <p className="m-0 flex flex-wrap items-center gap-3">
        <strong>{o.code}</strong>
        {disputed(o) ? (
          <span className="badge pending">Có khiếu nại, chờ BQL xử lý</span>
        ) : (
          <span className="badge">{label(o)}</span>
        )}
      </p>
      <h2 className="mt-2 line-clamp-2 break-words">{o.description}</h2>
      <Rows>
        <Row name="Phân loại">{o.category}</Row>
        {o.orderType && (
          <Row name="Loại đơn">{orderTypeLabels[o.orderType as OrderType]}</Row>
        )}
        <Row name="Số lượng">{o.quantity} sản phẩm</Row>
        <Row name="Giao trước">{formatDate(o.deadline)}</Row>
        <Row name="Khách">{o.buyer.name}</Row>
      </Rows>
      {isOpen(o) && (
        <p>
          {o.onlyArtisan
            ? `Khách chỉ gửi cho xưởng ${o.onlyArtisan.name}.`
            : `Đã mời ${o.invited.length} xưởng.`}{" "}
          Các xưởng nhận được {Math.min(o.offered, need)}/{need}
          {short && <strong> · còn thiếu {need - o.offered}</strong>}
        </p>
      )}
      <ul className="m-0 list-none p-0">
        {o.recipients.map(({ artisan, bid }) => (
          <li key={artisan.id} className="mt-4">
            <strong>{artisan.name}</strong>
            {!canFulfil(artisan.approval) && (
              <span className="block text-sm">
                Xưởng {statusLabel[artisan.approval].toLowerCase()}
              </span>
            )}
            <Rows>
              <Row name="Số lượng">
                {bid.acceptedQuantity ||
                  (o.state === "CANCELLED"
                    ? "Đơn đã hủy"
                    : "Người mua đã chọn lại xưởng")}
              </Row>
              <Row name="Đã giao">
                {bid.cancelledAt ? "Đã hủy" : bid.deliveredQuantity}
              </Row>
              <Row name="Hẹn xong">{formatDate(bid.completionDate)}</Row>
              {!bid.holds.length && <Row name="Tiền">Chưa thanh toán</Row>}
              {bid.holds.map((h) => (
                <Row key={h.id} name={holdName[h.status]}>
                  <Money value={h.amount.toFixed(0)} />
                  {h.settleReason && (
                    <span className="block text-sm font-normal">
                      {h.settleReason}
                    </span>
                  )}
                </Row>
              ))}
            </Rows>
            <Holds share={{ artisan, bid }} buyer={o.buyer.name} />
          </li>
        ))}
      </ul>
      {short && (
        <InviteWorkshops
          id={o.id}
          code={o.code}
          workshops={workshops.filter((w) => !o.invited.includes(w.id))}
        />
      )}
    </li>
  );
}
export const metadata = { title: "Quản lý đơn hàng" };
export default async function AdminOrders({
  searchParams,
}: PageProps<"/admin/orders">) {
  const admin = await requireAdmin();
  const query = adminOrderQuery.parse(await searchParams);
  const [{ items, hasNext }, workshops] = await Promise.all([
    afterReleases(db, admin, () => adminOrders(db, admin, query)),
    invitableWorkshops(db, admin),
  ]);
  const { filter, page, q, state, min, max } = query;
  return (
    <section>
      <h1>Đơn hàng mua sỉ</h1>
      <p className="text-sm">
        Khách tự chọn xưởng. Ban quản lý mời thêm xưởng khi đơn còn thiếu và xử
        lý khiếu nại; tiền của đơn không có khiếu nại tự trả cho xưởng{" "}
        {ADMIN_RELEASE_AFTER_DAYS} ngày sau khi giao.
      </p>
      <MoneyNote />
      <Form action="" key={href(query)} className="filters mt-5">
        {filter && <input type="hidden" name="filter" value={filter} />}
        <label className="basis-72!">
          Mã đơn, tên xưởng hoặc tên khách
          <input name="q" type="search" maxLength={100} defaultValue={q} />
        </label>
        <label>
          Trạng thái
          <select name="state" defaultValue={state ?? ""}>
            <option value="">Mọi trạng thái</option>
            {sentStates.map((s) => (
              <option key={s} value={s}>
                {quoteStateLabels[s]}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            Số lượng từ
            <input name="min" type="number" min={1} defaultValue={min} />
          </label>
          <label>
            đến
            <input name="max" type="number" min={1} defaultValue={max} />
          </label>
        </div>
        <button>Tìm đơn</button>
        {(q || state || min || max) && <Link href={href({ filter })}>Xóa</Link>}
      </Form>
      {min && max && min > max && (
        <p role="alert">Số lượng “từ” đang lớn hơn “đến”.</p>
      )}
      <nav aria-label="Lọc đơn hàng" className="flex flex-wrap gap-4">
        {filters.map(([key, text]) => (
          <Link
            key={text}
            href={href({ ...query, filter: key, page: 1 })}
            aria-current={filter === key ? "page" : undefined}
            className={filter === key ? "font-bold" : undefined}
          >
            {text}
          </Link>
        ))}
      </nav>
      {!items.length && <p role="status">Không có đơn nào.</p>}
      <ul className="m-0 list-none p-0">
        {items.map((o) => (
          <OrderCard key={o.id} o={o} workshops={workshops} />
        ))}
      </ul>
      <nav aria-label="Trang đơn hàng" className="flex gap-4">
        {page > 1 && (
          <Link href={href({ ...query, page: page - 1 })}>Trang trước</Link>
        )}
        {hasNext && (
          <Link href={href({ ...query, page: page + 1 })}>Trang sau</Link>
        )}
      </nav>
    </section>
  );
}

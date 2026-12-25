import Form from "next/form";
import Link from "next/link";
import { InviteWorkshops } from "@/components/invite-workshops";
import { Money } from "@/components/money";
import { statusLabel } from "@/components/review-format";
import { SettleHold } from "@/components/settle-hold";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { orderLabel, quoteStateLabels, sentStates } from "@/lib/quote-states";
import { canFulfil } from "@/lib/workshop-access";
import { adminOrders, invitableWorkshops } from "@/services/admin-orders";
import { ADMIN_RELEASE_AFTER_DAYS, afterReleases } from "@/services/escrow";
import { adminOrderQuery, type AdminOrderQuery } from "@/validations/quotation";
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
function Holds({ share: { artisan, bid } }: { share: Share }) {
  const delivered = bid.deliveredQuantity === bid.acceptedQuantity;
  return bid.holds.map((h) => {
    // An undisputed delivery settles by itself; the admin decides the rest.
    const decide =
      h.status === "HELD" &&
      artisan.approval !== "SUSPENDED" &&
      (artisan.approval === "BANNED" || !!h.disputedAt);
    return (
      <div key={h.id}>
        {h.status === "HELD"
          ? "Đang giữ"
          : h.status === "RELEASED"
            ? "Đã giải ngân"
            : "Đã hoàn"}{" "}
        <Money value={h.amount.toFixed(0)} /> (mô phỏng)
        {h.settleReason && " · " + h.settleReason}
        {h.disputedAt && <p>Khiếu nại: {h.disputeNote}</p>}
        {decide && (
          <SettleHold
            id={h.id}
            seen={{
              deliveredQuantity: bid.deliveredQuantity,
              disputed: !!h.disputedAt,
            }}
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
        <span className="badge">{label(o)}</span>
      </p>
      <h2 className="mt-2 line-clamp-2 break-words">{o.description}</h2>
      <p>
        {o.category} · {o.quantity} sản phẩm · Giao trước{" "}
        {formatDate(o.deadline)} · Khách {o.buyer.name}
      </p>
      {isOpen(o) && (
        <p>
          {o.onlyArtisan
            ? `Khách chỉ gửi cho xưởng ${o.onlyArtisan.name}.`
            : `Đã mời ${o.invited.length} xưởng.`}{" "}
          Các xưởng nhận được {Math.min(o.offered, need)}/{need}
          {short && <strong> · còn thiếu {need - o.offered}</strong>}
        </p>
      )}
      <ul>
        {o.recipients.map(({ artisan, bid }) => (
          <li key={artisan.id}>
            {artisan.name}: xưởng nhận làm {bid.acceptedQuantity} · đã giao{" "}
            {bid.deliveredQuantity} · hẹn xong {formatDate(bid.completionDate)}
            {bid.cancelledAt && " · đã hủy"}
            {!bid.acceptedQuantity && " · người mua đã chọn lại xưởng"}
            {!canFulfil(artisan.approval) &&
              " · xưởng " + statusLabel[artisan.approval].toLowerCase()}
            {!bid.holds.length && " · chưa thanh toán"}
            <Holds share={{ artisan, bid }} />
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
      <h1>Đơn hàng mua buôn</h1>
      <p className="text-sm">
        Khách tự chọn xưởng. Ban quản lý mời thêm xưởng khi đơn còn thiếu và xử
        lý khiếu nại; tiền của đơn không có khiếu nại tự trả cho xưởng{" "}
        {ADMIN_RELEASE_AFTER_DAYS} ngày sau khi giao (mô phỏng).
      </p>
      <Form
        action=""
        key={href(query)}
        className="flex max-w-none flex-wrap items-end gap-3"
      >
        {filter && <input type="hidden" name="filter" value={filter} />}
        <label className="min-w-52 grow">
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
        <label className="w-28">
          Số lượng từ
          <input name="min" type="number" min={1} defaultValue={min} />
        </label>
        <label className="w-28">
          đến
          <input name="max" type="number" min={1} defaultValue={max} />
        </label>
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

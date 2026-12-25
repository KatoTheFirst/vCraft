"use client";
// C: what happened to the money of each workshop's share, and the buyer's two
// answers to a delivery. Every amount here is simulated.
import { formatDateTime, formatVnd } from "@/lib/format";
import { useState } from "react";
import { ValidForm } from "./valid-form";
import { ConfirmButton } from "./confirm-button";
import type { Bid, Quote } from "./quote-status";

type Hold = Bid["holds"][number];

// "sau 3 ngày"; the last day counts as one, a due release as "trong hôm nay".
function inDays(time: string, now: number) {
  const days = Math.ceil((Date.parse(time) - now) / 864e5);
  return days > 0 ? `sau ${days} ngày` : "trong hôm nay";
}
function holdText(h: Hold, buyer: boolean) {
  const money = formatVnd(h.amount) + " (mô phỏng)";
  if (h.status === "RELEASED")
    return buyer ? `Đã trả cho xưởng ${money}` : `Đã nhận ${money}`;
  if (h.status === "REFUNDED") return `Đã hoàn cho người mua ${money}`;
  return buyer
    ? `Hệ thống đang giữ ${money}`
    : `Khách đã thanh toán, hệ thống đang giữ ${money}`;
}

export function ShareMoney({
  bid,
  buyer,
  name,
  paused = false,
  onConfirm,
  onComplain,
}: {
  bid: Bid;
  buyer: boolean;
  name: string;
  // The workshop is stopped for checks: its money stays where it is.
  paused?: boolean;
  onConfirm: () => unknown;
  onComplain: (note: string) => unknown;
}) {
  // Read once: a render must not depend on the clock. The server decides anyway.
  const [now] = useState(() => Date.now());
  const waiting = bid.holds.find((h) => h.status === "HELD");
  const delivered =
    bid.acceptedQuantity > 0 &&
    bid.deliveredQuantity === bid.acceptedQuantity &&
    !bid.cancelledAt;
  const late =
    !delivered && !bid.cancelledAt && Date.parse(bid.completionDate) < now;
  return (
    <>
      {bid.holds.map((h) => (
        <p key={h.id}>
          {holdText(h, buyer)}
          {h.settleReason && <> · {h.settleReason}</>}
          {h.status === "HELD" && h.disputedAt && (
            <strong className="block">
              Người mua báo chưa nhận được hàng: {h.disputeNote}
              {/[.!?…]$/.test(h.disputeNote ?? "") ? "" : "."} Chờ Ban quản lý
              xử lý.
            </strong>
          )}
        </p>
      ))}
      {delivered && waiting?.autoReleaseAt && !paused && (
        <p className="text-sm">
          {buyer
            ? `Tự hoàn tất ${inDays(waiting.autoReleaseAt, now)} nếu bạn không phản hồi.`
            : `Tự giải ngân ${inDays(waiting.autoReleaseAt, now)} nếu khách không phản hồi.`}
        </p>
      )}
      {buyer && waiting && (delivered || late) && (
        <>
          {delivered && !paused ? (
            <>
              <p>Xưởng báo đã giao. Hãy xác nhận khi đã nhận đủ hàng.</p>
              <ConfirmButton
                label="Đã nhận hàng"
                title="Xác nhận đã nhận hàng?"
                confirm="Tôi đã nhận đủ hàng"
                onConfirm={onConfirm}
              >
                <p>
                  Bạn xác nhận đã nhận đủ {bid.acceptedQuantity} sản phẩm từ{" "}
                  <strong>{name}</strong>. Hệ thống sẽ trả cho xưởng{" "}
                  <strong>{formatVnd(waiting.amount)}</strong> (mô phỏng).
                </p>
                <p>Không hoàn tác được.</p>
              </ConfirmButton>
            </>
          ) : delivered ? null : (
            <p>Đã quá ngày xưởng hẹn hoàn thành mà phần này chưa giao xong.</p>
          )}
          {!waiting.disputedAt && (
            <details>
              <summary>Báo chưa nhận hàng</summary>
              <ValidForm
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  void onComplain(String(data.get("note")));
                }}
              >
                <label>
                  Ghi chú
                  <textarea
                    name="note"
                    required
                    minLength={5}
                    maxLength={1000}
                  />
                </label>
                <button>Gửi báo chưa nhận hàng</button>
              </ValidForm>
            </details>
          )}
        </>
      )}
    </>
  );
}

// The whole order's money in one place (buyer only).
export function OrderMoney({ q }: { q: Quote }) {
  const holds = q.recipients.flatMap((r) => r.bid?.holds ?? []);
  if (!holds.length) return null;
  const sum = (...statuses: Hold["status"][]) =>
    formatVnd(
      holds.reduce(
        (s, h) => (statuses.includes(h.status) ? s + BigInt(h.amount) : s),
        BigInt(0),
      ),
    );
  return (
    <section>
      <h3>Tiền của đơn (mô phỏng)</h3>
      <dl className="my-3 grid grid-cols-2 gap-3 rounded-xl bg-white p-4 sm:grid-cols-4">
        {[
          ["Tổng đã thanh toán", sum("HELD", "RELEASED", "REFUNDED")],
          ["Đang giữ", sum("HELD")],
          ["Đã trả cho xưởng", sum("RELEASED")],
          ["Đã hoàn cho bạn", sum("REFUNDED")],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-[#6b5d52]">{label}</dt>
            <dd className="m-0 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// Steps recorded at the same moment are listed in the order they must have
// happened: paid, delivered, complaint, settled, cancelled (B52).
export function OrderTimeline({ q }: { q: Quote }) {
  const events = q.recipients.flatMap(({ name, bid }) => {
    if (!bid) return [];
    const at = (time: string | null, rank: number, text: string) =>
      time ? [{ time, rank, text: `${name}: ${text}` }] : [];
    return [
      ...bid.holds.flatMap((h) => [
        ...at(h.heldAt, 1, "đã thanh toán, hệ thống giữ tiền"),
        ...at(h.disputedAt, 3, "người mua báo chưa nhận hàng"),
        ...at(
          h.settledAt,
          4,
          h.status === "RELEASED" ? "giải ngân cho xưởng" : "hoàn tiền",
        ),
      ]),
      ...at(bid.deliveredAt, 2, "xưởng báo đã giao"),
      ...at(bid.cancelledAt, 5, "phần đơn bị hủy"),
    ];
  });
  if (!events.length) return null;
  return (
    <section>
      <h3>Dòng thời gian</h3>
      <ol className="list-none border-l-2 border-clay/50 p-0 pl-4">
        {events
          .sort((a, b) => a.time.localeCompare(b.time) || a.rank - b.rank)
          .map((e, i) => (
            <li key={i} className="my-2">
              <time dateTime={e.time} className="text-sm text-[#6b5d52]">
                {formatDateTime(e.time)}
              </time>
              <span className="block">{e.text}</span>
            </li>
          ))}
      </ol>
    </section>
  );
}

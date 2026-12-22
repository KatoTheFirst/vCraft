"use client";
// C: what happened to the money of each workshop's share, and the buyer's two
// answers to a delivery. Every amount here is simulated.
import { formatDateTime, formatVnd } from "@/lib/format";
import { useState } from "react";
import { ValidForm } from "./valid-form";
import type { listQuotes } from "@/services/quotations";

type Quote = Awaited<ReturnType<typeof listQuotes>>["items"][number];
type Bid = NonNullable<Quote["recipients"][number]["bid"]>;
type Hold = Bid["holds"][number];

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
  onConfirm,
  onComplain,
}: {
  bid: Bid;
  buyer: boolean;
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
      {bid.cancelledAt && <p>Phần này đã hủy.</p>}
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
      {buyer && waiting && (delivered || late) && (
        <>
          {delivered ? (
            <>
              <p>Xưởng báo đã giao. Hãy xác nhận khi đã nhận đủ hàng.</p>
              <button type="button" onClick={onConfirm}>
                Đã nhận hàng
              </button>
            </>
          ) : (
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

export function OrderTimeline({ q }: { q: Quote }) {
  const events = q.recipients.flatMap(({ name, bid }) => {
    if (!bid) return [];
    const at = (time: string | null, text: string) =>
      time ? [{ time, text: `${name}: ${text}` }] : [];
    return [
      ...bid.holds.flatMap((h) => [
        ...at(h.heldAt, "đã thanh toán, hệ thống giữ tiền"),
        ...at(h.disputedAt, "người mua báo chưa nhận hàng"),
        ...at(
          h.settledAt,
          h.status === "RELEASED" ? "giải ngân cho xưởng" : "hoàn tiền",
        ),
      ]),
      ...at(bid.deliveredAt, "xưởng báo đã giao"),
      ...at(bid.cancelledAt, "phần đơn bị hủy"),
    ];
  });
  if (!events.length) return null;
  return (
    <>
      <h3 className="text-base!">Dòng thời gian</h3>
      <ol>
        {events
          .sort((a, b) => a.time.localeCompare(b.time))
          .map((e, i) => (
            <li key={i}>
              {formatDateTime(e.time)} · {e.text}
            </li>
          ))}
      </ol>
    </>
  );
}

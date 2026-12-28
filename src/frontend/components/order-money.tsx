"use client";
// C: what happened to the money of each workshop's share, and the buyer's two
// answers to a delivery. Every amount here is simulated.
import { formatDateTime } from "@/shared/lib/format";
import { ADMIN_RELEASE_AFTER_DAYS } from "@/shared/lib/quote-states";
import { useState } from "react";
import { ValidForm } from "./valid-form";
import { ConfirmButton } from "./confirm-button";
import { PendingButton } from "./pending-button";
import { Fact, Facts } from "./facts";
import { Money } from "./money";
import type { Bid, Quote } from "./quote-status";

type Hold = Bid["holds"][number];

// "sau 3 ngày"; the last day counts as one, a due release as "trong hôm nay".
function inDays(time: string, now: number) {
  // `now` is from before a delivery made on this page: cap the rounding up.
  const days = Math.min(
    ADMIN_RELEASE_AFTER_DAYS,
    Math.ceil((Date.parse(time) - now) / 864e5),
  );
  return days > 0 ? `sau ${days} ngày` : "trong hôm nay";
}
function holdText(h: Hold, buyer: boolean) {
  if (h.status === "RELEASED") return buyer ? "Đã trả cho xưởng" : "Đã nhận";
  if (h.status === "REFUNDED") return "Đã hoàn cho người mua";
  return buyer ? "Hệ thống đang giữ" : "Khách đã thanh toán, hệ thống đang giữ";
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
          {holdText(h, buyer)} <Money value={h.amount} />
          {h.settleReason && <> · {h.settleReason}</>}
          {h.status === "HELD" && h.disputedAt && (
            <strong className="block">
              {buyer ? "Bạn đã báo" : "Người mua báo"} chưa nhận được hàng:{" "}
              {h.disputeNote}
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
      {!buyer && waiting && late && !paused && (
        <p className="font-semibold">
          Đã quá ngày hẹn. Người mua đang chờ xưởng giao hàng.
        </p>
      )}
      {buyer && waiting && (delivered || late) && (
        <>
          {delivered && !paused ? (
            <>
              <p>
                {waiting.disputedAt
                  ? "Nếu sau đó bạn nhận đủ hàng, hãy xác nhận."
                  : "Xưởng báo đã giao. Hãy xác nhận khi đã nhận đủ hàng."}
              </p>
              <ConfirmButton
                label="Đã nhận hàng"
                pendingLabel="Đang gửi…"
                title="Xác nhận đã nhận hàng?"
                confirm="Tôi đã nhận đủ hàng"
                onConfirm={onConfirm}
              >
                <p>
                  Bạn xác nhận đã nhận đủ {bid.acceptedQuantity} sản phẩm từ{" "}
                  <strong>{name}</strong>. Hệ thống sẽ trả cho xưởng{" "}
                  <strong>
                    <Money value={waiting.amount} />
                  </strong>{" "}
                  (mô phỏng).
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
                <PendingButton pendingLabel="Đang gửi…">
                  Gửi báo chưa nhận hàng
                </PendingButton>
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
    holds.reduce(
      (s, h) => (statuses.includes(h.status) ? s + BigInt(h.amount) : s),
      BigInt(0),
    );
  return (
    <section>
      <h3>Tiền của đơn</h3>
      <Facts className="rounded-xl bg-white p-4 max-sm:p-3">
        <Fact name="Tổng đã thanh toán">
          <Money value={sum("HELD", "RELEASED", "REFUNDED")} />
        </Fact>
        <Fact name="Đang giữ">
          <Money value={sum("HELD")} />
        </Fact>
        <Fact name="Đã trả cho xưởng">
          <Money value={sum("RELEASED")} />
        </Fact>
        <Fact name="Đã hoàn cho bạn">
          <Money value={sum("REFUNDED")} />
        </Fact>
      </Facts>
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

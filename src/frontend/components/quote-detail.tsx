"use client";
// One order, top to bottom: where it is, what was asked, who makes it, the
// money, what happened. Only the next thing to do is a filled button.
import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { formatDate } from "@/shared/lib/format";
import { orderTypeLabels, type OrderType } from "@/shared/lib/order-limits";
import { BidForm } from "./bid-form";
import { ConfirmButton } from "./confirm-button";
import { Fact, Facts } from "./facts";
import { Money, MoneyNote } from "./money";
import { PendingButton } from "./pending-button";
import { OrderMoney, OrderTimeline, ShareMoney } from "./order-money";
import { QuoteDraftForm, type DraftData } from "./quote-draft-form";
import { SplitForm, type Allocation } from "./split-form";
import {
  currentStep,
  isOpen,
  missingQuantity,
  steps,
  type Quote,
} from "./quote-status";
export type QuoteActions = {
  run: (data: Record<string, unknown>) => Promise<boolean>;
  saveDraft: (data: DraftData, send: boolean) => Promise<boolean>;
  deleteDraft: () => Promise<boolean>;
};
type Recipient = Quote["recipients"][number];

function Steps({ q }: { q: Quote }) {
  const current = currentStep(q);
  if (current === undefined) return null;
  return (
    <ol
      aria-label="Tiến độ đơn hàng"
      className="my-4 flex list-none flex-wrap gap-x-1 gap-y-2 p-0 text-xs sm:flex-nowrap"
    >
      {steps.map((name, i) => {
        const done = i < current || current === steps.length - 1;
        const here = i === current;
        return (
          <li
            key={name}
            aria-current={here ? "step" : undefined}
            className={
              "flex min-w-24 flex-1 items-center gap-1.5 border-t-4 pt-2 " +
              (done || here ? "border-brand" : "border-line") +
              (here ? " font-bold" : "")
            }
          >
            {done && (
              <Check size={14} aria-hidden="true" className="shrink-0" />
            )}
            {name}
            {done && !here && <span className="sr-only"> (đã xong)</span>}
          </li>
        );
      })}
    </ol>
  );
}
function OrderFacts({ q, buyer }: { q: Quote; buyer: boolean }) {
  return (
    <section>
      <h3>Thông tin đặt hàng</h3>
      <Facts>
        <Fact name="Phân loại">{q.category}</Fact>
        <Fact name="Số lượng">{q.quantity} sản phẩm</Fact>
        {q.orderType && (
          <Fact name="Loại đơn">
            {orderTypeLabels[q.orderType as OrderType]}
          </Fact>
        )}
        <Fact name="Giao trước">{formatDate(q.deadline)}</Fact>
        <Fact name="Ngân sách">
          {q.budget ? <Money value={q.budget} /> : "Không nêu"}
        </Fact>
      </Facts>
      {q.onlyArtisan && (
        <p className="text-sm">
          {buyer
            ? `Chỉ gửi tới xưởng ${q.onlyArtisan.name}.`
            : "Khách chỉ gửi yêu cầu này cho xưởng của bạn."}
        </p>
      )}
      <p className="whitespace-pre-wrap break-words">{q.description}</p>
    </section>
  );
}
const workshopLink = ({ name, slug }: Recipient) => (
  <Link href={"/artisan/" + slug}>
    <strong>{name}</strong>
  </Link>
);
// A share given to a workshop: numbers, progress, money and the buyer's answers.
function Share({
  q,
  recipient,
  buyer,
  run,
}: {
  q: Quote;
  recipient: Recipient;
  buyer: boolean;
  run: QuoteActions["run"];
}) {
  const bid = recipient.bid!;
  const delivered = bid.deliveredQuantity === bid.acceptedQuantity;
  const total = BigInt(bid.unitPrice) * BigInt(bid.acceptedQuantity);
  return (
    <li className="my-3 rounded-xl border border-clay/40 bg-white p-4 max-sm:p-3">
      {buyer ? workshopLink(recipient) : <strong>Phần của xưởng bạn</strong>}
      <Facts>
        <Fact name="Số lượng">{bid.acceptedQuantity}</Fact>
        <Fact name="Đơn giá">
          <Money value={bid.unitPrice} />
        </Fact>
        <Fact name="Thành tiền">
          <Money value={total} />
        </Fact>
        <Fact name="Hẹn xong">{formatDate(bid.completionDate)}</Fact>
      </Facts>
      {bid.cancelledAt ? (
        <p className="font-semibold">
          {bid.holds.some((h) => h.status === "REFUNDED")
            ? "Đã hủy, đã hoàn tiền"
            : "Đã hủy"}
        </p>
      ) : (
        <p>
          Xưởng nhận làm {bid.acceptedQuantity} · Đã giao{" "}
          {bid.deliveredQuantity}
          {delivered && " · đã giao đủ"}
        </p>
      )}
      {recipient.paused && (
        <p className="warning" role="alert">
          Xưởng đang tạm khóa để kiểm tra, phần này tạm dừng
          {bid.holds.some((h) => h.status === "HELD") && ", tiền vẫn được giữ"}.
        </p>
      )}
      <ShareMoney
        bid={bid}
        buyer={buyer}
        name={recipient.name}
        paused={recipient.paused}
        onConfirm={() => run({ action: "confirm", bidId: bid.id })}
        onComplain={(note) => run({ action: "complain", bidId: bid.id, note })}
      />
      {!buyer && !bid.cancelledAt && !delivered && (
        <WorkshopStep q={q} run={run} />
      )}
    </li>
  );
}
function WorkshopStep({ q, run }: { q: Quote; run: QuoteActions["run"] }) {
  if (q.state === "BUYER_ACCEPTED")
    return q.paid ? (
      <PendingButton
        pendingLabel="Đang lưu…"
        onClick={() => run({ action: "start" })}
      >
        Bắt đầu sản xuất
      </PendingButton>
    ) : (
      <p>Chờ người mua thanh toán rồi mới bắt đầu sản xuất.</p>
    );
  if (q.state === "IN_PRODUCTION")
    return (
      <PendingButton
        pendingLabel="Đang lưu…"
        onClick={() => run({ action: "deliver" })}
      >
        Xác nhận đã giao hàng
      </PendingButton>
    );
  return null;
}
// Why "Chọn xưởng" cannot be used for this offer (B44); empty when it can.
function whyNot(
  { acceptingOrders, bid }: Recipient,
  need: number,
  now: number,
  enough: boolean,
) {
  if (!acceptingOrders) return "Xưởng hiện không nhận đơn.";
  if (bid!.cancelledAt) return "Phần đơn của xưởng này đã bị hủy.";
  if (Date.parse(bid!.completionDate) <= now)
    return "Chào giá đã quá ngày hẹn xong.";
  if (bid!.quantity < need)
    return (
      `Chỉ nhận ${bid!.quantity}/${need}, ` +
      (enough ? "hãy dùng Chia đơn." : "đang chờ thêm chào giá.")
    );
  return "";
}
function Offers({ q, run }: { q: Quote; run: QuoteActions["run"] }) {
  // Read once: a render must not depend on the clock. The server decides anyway.
  const [now] = useState(() => Date.now());
  const need = q.quantity - missingQuantity(q);
  const answered = q.recipients.filter((r) => r.bid);
  const silent = q.recipients.filter((r) => !r.bid);
  const usable = answered.filter(
    (r) =>
      r.acceptingOrders &&
      !r.bid!.cancelledAt &&
      Date.parse(r.bid!.completionDate) > now,
  );
  const covered = usable.reduce((sum, r) => sum + r.bid!.quantity, 0);
  const place = (allocations: Allocation[]) =>
    run(
      allocations.length === 1
        ? { action: "accept", bidId: allocations[0].bidId }
        : { action: "split", allocations },
    );
  const choosing = q.state === "ARTISANS_BIDDING";
  return (
    <section>
      <h3>Chào giá của các xưởng</h3>
      {covered < need && (
        <p role="status">
          Mới nhận được {covered}/{need}, đang chờ thêm chào giá.
        </p>
      )}
      {choosing && covered >= need && (
        <p className="font-semibold">Chờ bạn chọn xưởng.</p>
      )}
      <ul className="m-0 list-none p-0">
        {answered.map((r) => {
          const bid = r.bid!;
          const reason = whyNot(r, need, now, covered >= need);
          return (
            <li
              key={bid.id}
              className="my-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-clay/30 bg-white p-3"
            >
              <div>
                {workshopLink(r)}
                <p className="my-1 text-sm">
                  <Money value={bid.unitPrice} />
                  /sản phẩm · Nhận tối đa {bid.quantity} · Xong{" "}
                  {formatDate(bid.completionDate)}
                </p>
              </div>
              {choosing && (
                <div className="text-sm">
                  <PendingButton
                    pendingLabel="Đang lưu…"
                    className="secondary"
                    disabled={!!reason}
                    aria-describedby={reason ? "why-" + bid.id : undefined}
                    onClick={() => run({ action: "accept", bidId: bid.id })}
                  >
                    Chọn xưởng
                  </PendingButton>
                  {reason && (
                    <p id={"why-" + bid.id} className="my-1">
                      {reason}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {silent.length > 0 && (
        <details>
          <summary>{silent.length} xưởng chưa chào giá</summary>
          <ul>
            {silent.map((r) => (
              <li key={r.slug}>
                <Link href={"/artisan/" + r.slug}>{r.name}</Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      {choosing && usable.length > 1 && covered >= need && (
        <SplitForm
          quantity={need}
          budget={q.budget}
          offers={usable.map((r) => ({
            id: r.bid!.id,
            name: r.name,
            slug: r.slug,
            capacity: r.bid!.quantity,
            unitPrice: r.bid!.unitPrice,
            completionDate: r.bid!.completionDate,
          }))}
          onSubmit={place}
        />
      )}
    </section>
  );
}
export function QuoteDetail({
  q,
  buyer,
  takesOrders,
  message,
  actions: { run, saveDraft, deleteDraft },
}: {
  q: Quote;
  buyer: boolean;
  takesOrders: boolean;
  message?: string;
  actions: QuoteActions;
}) {
  const shares = q.recipients.filter((r) => (r.bid?.acceptedQuantity ?? 0) > 0);
  const missing = missingQuantity(q);
  // A share still being made by a workshop that is not stopped.
  const making = shares.some(
    ({ paused, bid }) =>
      !paused &&
      !bid!.cancelledAt &&
      bid!.deliveredQuantity < bid!.acceptedQuantity,
  );
  // Paid for shares that still count; money given back is not part of it.
  const held = shares
    .flatMap((r) => r.bid!.holds)
    .filter((h) => h.status === "HELD")
    .reduce((sum, h) => sum + BigInt(h.amount), BigInt(0));
  const cancel = buyer && isOpen(q) && (
    <ConfirmButton
      label="Hủy yêu cầu"
      pendingLabel="Đang hủy…"
      title={`Hủy yêu cầu ${q.code}?`}
      confirm="Hủy yêu cầu"
      className="secondary"
      onConfirm={() => run({ action: "cancel" })}
    >
      <p>
        Các xưởng đã nhận yêu cầu sẽ thấy là đã hủy và không chào giá được nữa.
        Không hoàn tác được.
      </p>
    </ConfirmButton>
  );
  // Chosen but nothing held or paid out yet: a mistake can still be undone.
  const drop = buyer &&
    q.state === "BUYER_ACCEPTED" &&
    !shares.some((r) => r.bid!.holds.some((h) => h.status !== "REFUNDED")) && (
      <div className="mb-3">
        <ConfirmButton
          label="Hủy đơn"
          pendingLabel="Đang hủy…"
          title={`Hủy đơn ${q.code}?`}
          confirm="Hủy đơn"
          className="secondary"
          onConfirm={() => run({ action: "cancel" })}
        >
          <p>
            Chưa có khoản tiền nào bị giữ. Các xưởng đã chọn sẽ thấy là đã hủy.
            Không hoàn tác được.
          </p>
        </ConfirmButton>
      </div>
    );
  return (
    <>
      <MoneyNote />
      <p role="status" className="text-sm font-semibold">
        {message}
      </p>
      <Steps q={q} />
      {buyer && q.due !== "0" && !q.canReselect && (
        <p>
          <Link
            href={`/dashboard/buyer/orders/${q.id}/payment`}
            className="inline-block rounded bg-action px-4 py-2 font-bold text-white! no-underline"
          >
            Thanh toán <Money value={q.due} />
          </Link>
        </p>
      )}
      {drop}
      {buyer && q.state === "BUYER_ACCEPTED" && !q.paid && !q.canReselect && (
        <p className="font-semibold">Chờ bạn thanh toán để xưởng bắt đầu.</p>
      )}
      {buyer && q.state === "IN_PRODUCTION" && making && (
        <p className="font-semibold">Chờ xưởng làm và giao hàng.</p>
      )}
      {buyer && q.state === "BUYER_ACCEPTED" && q.paid && !q.canReselect && (
        <p role="status" className="font-semibold">
          Đã thanh toán <Money value={held} />. Chờ xưởng bắt đầu sản xuất.
        </p>
      )}
      {buyer && q.canReselect && (
        <>
          <p className="warning" role="alert">
            Xưởng đã chọn hiện không làm được đơn này. Bạn có thể chọn lại xưởng
            khác trong số các chào giá.
          </p>
          <PendingButton
            type="button"
            pendingLabel="Đang lưu…"
            onClick={() => run({ action: "reselect" })}
          >
            Chọn lại xưởng
          </PendingButton>
        </>
      )}
      {buyer && q.state === "DRAFT_REQUEST" ? (
        <>
          <QuoteDraftForm q={q} onSave={saveDraft} />
          <ConfirmButton
            label="Xóa bản nháp"
            pendingLabel="Đang xóa…"
            title={`Xóa bản nháp ${q.code}?`}
            confirm="Xóa bản nháp"
            className="secondary mb-3"
            onConfirm={deleteDraft}
          >
            <p>Nội dung bản nháp sẽ mất và không lấy lại được.</p>
          </ConfirmButton>
        </>
      ) : (
        <OrderFacts q={q} buyer={buyer} />
      )}
      {!buyer &&
        isOpen(q) &&
        (takesOrders ? (
          <section>
            <h3>Chào giá của xưởng</h3>
            {q.recipients[0]?.bid && (
              <p className="font-semibold">
                Đã gửi chào giá. Đang chờ người mua chọn xưởng.
              </p>
            )}
            <BidForm q={q} onBid={(data) => run(data)} />
          </section>
        ) : (
          <p>Xưởng hiện không nhận đơn nên không thể chào giá.</p>
        ))}
      {shares.length > 0 && (
        <section>
          <h3>{buyer ? "Các xưởng làm đơn này" : "Tiến độ"}</h3>
          <ul className="m-0 list-none p-0">
            {shares.map((r) => (
              <Share key={r.slug} q={q} recipient={r} buyer={buyer} run={run} />
            ))}
          </ul>
        </section>
      )}
      {buyer && isOpen(q) && <Offers q={q} run={run} />}
      {cancel}
      {missing > 0 && buyer && !isOpen(q) && (
        <p>
          Còn thiếu {missing} sản phẩm do phần đơn bị hủy.{" "}
          {q.replacement ? (
            <Link href={"/dashboard/buyer/quotes?id=" + q.replacement.id}>
              Xem yêu cầu {q.replacement.code} cho phần thiếu
            </Link>
          ) : (
            <PendingButton
              type="button"
              pendingLabel="Đang tạo…"
              className="secondary"
              onClick={() => run({ action: "replace" })}
            >
              Tạo yêu cầu mới cho phần thiếu
            </PendingButton>
          )}
        </p>
      )}
      {buyer && <OrderMoney q={q} />}
      {buyer && !isOpen(q) && q.recipients.length > shares.length && (
        <details className="my-3">
          <summary>
            {q.recipients.length - shares.length}
            {shares.length > 0 ? " xưởng khác" : " xưởng"} đã được mời
          </summary>
          <ul>
            {q.recipients
              .filter((r) => !shares.includes(r))
              .map((r) => (
                <li key={r.slug}>
                  <Link href={"/artisan/" + r.slug}>{r.name}</Link>
                  {r.bid ? (
                    <>
                      {" "}
                      · chào <Money value={r.bid.unitPrice} />
                      /sản phẩm, nhận tối đa {r.bid.quantity}
                    </>
                  ) : (
                    " · chưa chào giá"
                  )}
                </li>
              ))}
          </ul>
        </details>
      )}
      <OrderTimeline q={q} />
    </>
  );
}

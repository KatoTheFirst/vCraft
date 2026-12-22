"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { ValidForm, FieldError } from "./valid-form";
import { schemaErrors } from "@/lib/form-errors";
import { formatDate, formatVnd } from "@/lib/format";
import { MoneyHint } from "./money-hint";
import { SplitForm } from "./split-form";
import { orderLabel } from "@/lib/quote-states";
import { OrderTimeline, ShareMoney } from "./order-money";
import { command, draft } from "@/validations/quotation";
import type { listQuotes } from "@/services/quotations";
import { categories } from "@/lib/product-categories";
type Quote = Awaited<ReturnType<typeof listQuotes>>["items"][number];
// A workshop that was not chosen must not read "Đã chốt xưởng" as if it won.
export function statusLabel(
  q: Pick<Quote, "state" | "recipients" | "paid">,
  buyer: boolean,
) {
  const closed = [
    "BUYER_ACCEPTED",
    "IN_PRODUCTION",
    "DELIVERED",
    "CANCELLED",
  ].includes(q.state);
  const bids = q.recipients.flatMap((r) => (r.bid ? [r.bid] : []));
  if (!buyer && closed && !bids.some((b) => b.acceptedQuantity > 0))
    return "Đã chốt xưởng khác";
  if (!buyer && closed && bids.every((b) => b.cancelledAt))
    return "Phần của xưởng đã hủy";
  return orderLabel(
    q.state,
    q.paid,
    bids.some((b) => b.holds.some((h) => h.status === "HELD")),
  );
}
// Shares cancelled with a refund; the buyer may ask for them again elsewhere.
const missingQuantity = (q: Quote) =>
  q.recipients.reduce(
    (sum, r) => sum + (r.bid?.cancelledAt ? r.bid.acceptedQuantity : 0),
    0,
  );
function dateValue(value: string) {
  return new Date(new Date(value).getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 10);
}
function endOfDay(value: FormDataEntryValue | null) {
  const date = new Date(value + "T23:59:59+07:00");
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}
const draftData = (form: HTMLFormElement) => {
  const f = new FormData(form);
  return {
    category: f.get("category"),
    description: f.get("description"),
    quantity: Number(f.get("quantity")),
    deadline: endOfDay(f.get("deadline")),
    budget: f.get("budget") ? Number(f.get("budget")) : null,
  };
};
const draftCheck = (form: HTMLFormElement) =>
  schemaErrors(draft, draftData(form));
const bidData = (form: HTMLFormElement) => {
  const f = new FormData(form);
  return {
    action: "bid" as const,
    unitPrice: Number(f.get("price")),
    quantity: Number(f.get("capacity")),
    completionDate: endOfDay(f.get("date")),
    version: 0,
  };
};
const bidCheck = (form: HTMLFormElement) =>
  schemaErrors(command, bidData(form), {
    unitPrice: "price",
    quantity: "capacity",
    completionDate: "date",
  });
// The native date input follows the browser language (mm/dd/yyyy); lang="vi"
// helps, and the chosen day is also written as dd/mm/yyyy below it.
function DeadlineField({ initial }: { initial?: string }) {
  const [value, setValue] = useState(initial ?? "");
  const [y, m, d] = value.split("-");
  return (
    <label>
      Hạn giao
      <input
        name="deadline"
        type="date"
        lang="vi"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        required
      />
      {value && (
        <span className="block text-sm" aria-live="polite">
          Đã chọn: {d}/{m}/{y}
        </span>
      )}
      <FieldError name="deadline" />
    </label>
  );
}
function DraftFields({ q, category }: { q?: Quote; category?: string }) {
  const chosen = q?.category ?? category;
  return (
    <>
      <label>
        Phân loại sản phẩm
        <select
          name="category"
          defaultValue={
            chosen && (categories as readonly string[]).includes(chosen)
              ? chosen
              : ""
          }
          required
        >
          <option value="" disabled>
            Chọn phân loại
          </option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {q?.category &&
          !(categories as readonly string[]).includes(q.category) && (
            <small>
              Phân loại cũ “{q.category}” không còn trong danh sách. Hãy chọn
              lại.
            </small>
          )}
        <FieldError name="category" />
      </label>
      <label>
        Quy cách và yêu cầu
        <textarea
          name="description"
          defaultValue={q?.description}
          required
          maxLength={5000}
        />
        <FieldError name="description" />
      </label>
      <label>
        Số lượng cần đặt
        <input
          name="quantity"
          type="number"
          min="1"
          defaultValue={q?.quantity}
          required
        />
        <FieldError name="quantity" />
      </label>
      <label>
        Ngân sách dự kiến (₫, mô phỏng)
        <input
          name="budget"
          type="number"
          min="1"
          defaultValue={q?.budget ?? ""}
        />
        <MoneyHint name="budget" />
        <FieldError name="budget" />
      </label>
      <DeadlineField initial={q && dateValue(q.deadline)} />
    </>
  );
}
function SplitOffers({
  q,
  onSubmit,
}: {
  q: Quote;
  onSubmit: (allocations: { bidId: string; quantity: number }[]) => unknown;
}) {
  const offers = q.recipients.flatMap(({ name, bid, acceptingOrders }) =>
    // The server also refuses an expired offer, with a reason.
    bid && acceptingOrders && !bid.cancelledAt
      ? [{ id: bid.id, name, capacity: bid.quantity }]
      : [],
  );
  if (offers.length < 2) return null;
  return (
    <SplitForm
      quantity={q.quantity - missingQuantity(q)}
      offers={offers}
      onSubmit={onSubmit}
    />
  );
}
export function QuoteBoard({
  items,
  buyer,
  openId,
  newCategory,
  takesOrders = true,
}: {
  items: Quote[];
  buyer: boolean;
  openId?: string;
  // Coming from a product page: open the new-request form on this category.
  newCategory?: string;
  // The signed-in workshop's own level; a restricted one cannot bid.
  takesOrders?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [pending, refresh] = useTransition(),
    [messages, setMessages] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string | null>(openId ?? null);
  async function save(data: Record<string, unknown>, q?: Quote) {
    if (busy || pending) return false;
    const key = q?.id ?? "new";
    const setMessage = (message: string) =>
      setMessages((previous) => ({ ...previous, [key]: message }));
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(
        "/api/v1/quotes" + (q ? "/" + encodeURIComponent(q.id) : ""),
        {
          method: q ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(q ? { ...data, version: q.version } : data),
        },
      );
      const result = await r.json();
      setMessage(result.message);
      if (r.ok || r.status === 409) refresh(() => router.refresh());
      return r.ok;
    } catch {
      setMessage("Không thể kết nối. Hãy tải lại để kiểm tra trạng thái.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  // A new draft for what was refunded; the buyer still chooses when to send it.
  async function requestMissing(q: Quote) {
    const later = Date.now() + 30 * 864e5;
    const ok = await save({
      category: q.category,
      description: q.description,
      quantity: missingQuantity(q),
      budget: null,
      deadline:
        Date.parse(q.deadline) > Date.now()
          ? q.deadline
          : new Date(later).toISOString(),
    });
    if (ok)
      setMessages((previous) => ({
        ...previous,
        [q.id]: "Đã tạo bản nháp mới cho phần còn thiếu.",
      }));
  }
  async function submitDraft(e: FormEvent<HTMLFormElement>, q?: Quote) {
    e.preventDefault();
    const form = e.currentTarget;
    const ok = await save(
      { ...(q ? { action: "edit" } : {}), ...draftData(form) },
      q,
    );
    if (ok && !q) form.reset();
  }
  return (
    <>
      <fieldset disabled={busy || pending}>
        <legend>{buyer ? "Mua sỉ" : "Chào giá và tiến độ"}</legend>
        {buyer && (
          <details open={!!newCategory}>
            <summary>Tạo yêu cầu mua sỉ</summary>
            <ValidForm check={draftCheck} onSubmit={(e) => submitDraft(e)}>
              <DraftFields category={newCategory} />
              <button>Lưu bản nháp</button>
              <p role="status">{messages.new}</p>
            </ValidForm>
          </details>
        )}
        {!items.length && (
          <p>
            {buyer
              ? "Bạn chưa có yêu cầu trên trang này."
              : "Chưa có yêu cầu trên trang này."}
          </p>
        )}
        {items.map((q) => (
          <article
            key={q.id}
            className="my-2 rounded-xl border border-clay/30 bg-peach/20 px-4"
          >
            <h2 className="m-0! text-base!">
              <button
                type="button"
                aria-expanded={expanded === q.id}
                aria-controls={`quote-${q.id}`}
                onClick={() => setExpanded(expanded === q.id ? null : q.id)}
                className="flex w-full items-center gap-3 bg-transparent! p-0! text-left text-brand!"
              >
                <span
                  className="line-clamp-2 min-w-0 flex-1 break-words"
                  title={q.description}
                >
                  {q.description}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-2 py-1 text-xs">
                  {statusLabel(q, buyer)}
                </span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={`shrink-0 transition-transform ${expanded === q.id ? "rotate-180" : ""}`}
                />
              </button>
            </h2>
            <div
              id={`quote-${q.id}`}
              hidden={expanded !== q.id}
              className="mt-4 border-t border-clay/30 pt-3"
            >
              <p className="whitespace-pre-wrap break-words">{q.description}</p>
              <p role="status" className="text-sm">
                {messages[q.id]}
              </p>
              <p>
                {statusLabel(q, buyer)} · {q.category} · {q.quantity} sản phẩm ·
                Giao trước {formatDate(q.deadline)}
              </p>
              {q.paid && (
                <p>
                  Đã thanh toán mô phỏng
                  {q.mockPaidAmount &&
                    ` · tổng đã trả ${formatVnd(q.mockPaidAmount)}`}
                </p>
              )}
              {buyer &&
                q.due !== "0" &&
                ["BUYER_ACCEPTED", "IN_PRODUCTION", "DELIVERED"].includes(
                  q.state,
                ) && (
                  <button onClick={() => save({ action: "pay" }, q)}>
                    Thanh toán mô phỏng · {formatVnd(q.due)}
                  </button>
                )}
              {buyer && missingQuantity(q) > 0 && (
                <p>
                  Còn thiếu {missingQuantity(q)} sản phẩm do phần đơn bị hủy.{" "}
                  <button type="button" onClick={() => requestMissing(q)}>
                    Tạo yêu cầu mới cho phần thiếu
                  </button>
                </p>
              )}
              {q.budget && <p>Ngân sách {formatVnd(q.budget)} (mô phỏng)</p>}
              {buyer && q.state === "DRAFT_REQUEST" && (
                <>
                  <details>
                    <summary>Sửa bản nháp</summary>
                    <ValidForm
                      check={draftCheck}
                      onSubmit={(e) => submitDraft(e, q)}
                    >
                      <DraftFields q={q} />
                      <button>Lưu thay đổi</button>
                    </ValidForm>
                  </details>
                  <button onClick={() => save({ action: "send" }, q)}>
                    Gửi tới xưởng phù hợp
                  </button>
                </>
              )}
              {q.recipients.length > 0 && (
                <ul>
                  {q.recipients.map(({ name, bid, acceptingOrders }, i) => (
                    <li key={bid?.id ?? i}>
                      <strong>{name}</strong> ·{" "}
                      {bid ? (
                        <>
                          {formatVnd(bid.unitPrice)}/sản phẩm (mô phỏng) · Nhận{" "}
                          {bid.quantity} · Hoàn thành{" "}
                          {formatDate(bid.completionDate)}
                          {bid.acceptedQuantity > 0 && (
                            <p>
                              Đã nhận {bid.acceptedQuantity} · Đã giao{" "}
                              {bid.deliveredQuantity}
                              {bid.deliveredQuantity === bid.acceptedQuantity &&
                                " · đã giao đủ"}
                            </p>
                          )}
                          <ShareMoney
                            bid={bid}
                            buyer={buyer}
                            onConfirm={() =>
                              save({ action: "confirm", bidId: bid.id }, q)
                            }
                            onComplain={(note) =>
                              save(
                                { action: "complain", bidId: bid.id, note },
                                q,
                              )
                            }
                          />
                          {buyer && !acceptingOrders && (
                            <p className="text-sm">Xưởng hiện không nhận đơn</p>
                          )}
                          {buyer && q.state === "ARTISANS_BIDDING" && (
                            <button
                              disabled={
                                !acceptingOrders ||
                                !!bid.cancelledAt ||
                                bid.quantity <
                                  q.quantity - missingQuantity(q) ||
                                Date.parse(bid.completionDate) <= Date.now()
                              }
                              onClick={() =>
                                save({ action: "accept", bidId: bid.id }, q)
                              }
                            >
                              Chọn xưởng
                            </button>
                          )}
                        </>
                      ) : (
                        "Chưa chào giá"
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {buyer && q.state === "ARTISANS_BIDDING" && (
                <SplitOffers
                  q={q}
                  onSubmit={(allocations) =>
                    save({ action: "split", allocations }, q)
                  }
                />
              )}
              {buyer && q.canReselect && (
                <>
                  <p className="warning" role="alert">
                    Xưởng đã chọn hiện không làm được đơn này. Bạn có thể chọn
                    lại xưởng khác trong số các chào giá.
                  </p>
                  <button
                    type="button"
                    onClick={() => save({ action: "reselect" }, q)}
                  >
                    Chọn lại xưởng
                  </button>
                </>
              )}
              {!buyer &&
                !takesOrders &&
                ["SENT_TO_ARTISANS", "ARTISANS_BIDDING"].includes(q.state) && (
                  <p>Xưởng hiện không nhận đơn nên không thể chào giá.</p>
                )}
              {!buyer &&
                takesOrders &&
                ["SENT_TO_ARTISANS", "ARTISANS_BIDDING"].includes(q.state) && (
                  <ValidForm
                    check={bidCheck}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const data = bidData(e.currentTarget);
                      void save(
                        {
                          ...data,
                          bidUpdatedAt: q.recipients[0]?.bid?.updatedAt,
                        },
                        q,
                      );
                    }}
                  >
                    <label>
                      Đơn giá (₫, mô phỏng)
                      <input
                        name="price"
                        type="number"
                        min="1"
                        required
                        defaultValue={q.recipients[0]?.bid?.unitPrice}
                      />
                      <MoneyHint name="price" />
                      <FieldError name="price" />
                    </label>
                    <label>
                      Số lượng có thể nhận
                      <input
                        name="capacity"
                        type="number"
                        min="1"
                        max={q.quantity}
                        defaultValue={
                          q.recipients[0]?.bid?.quantity ?? q.quantity
                        }
                        required
                      />
                      <FieldError name="capacity" />
                    </label>
                    <label>
                      Ngày hoàn thành
                      <input
                        name="date"
                        type="date"
                        lang="vi"
                        required
                        max={dateValue(q.deadline)}
                        defaultValue={
                          q.recipients[0]?.bid
                            ? dateValue(q.recipients[0].bid.completionDate)
                            : undefined
                        }
                      />
                      <FieldError name="date" />
                    </label>
                    <button>Gửi chào giá</button>
                  </ValidForm>
                )}
              {!buyer &&
                q.recipients.some(
                  (r) =>
                    r.bid &&
                    !r.bid.cancelledAt &&
                    r.bid.acceptedQuantity > r.bid.deliveredQuantity,
                ) &&
                (q.state === "BUYER_ACCEPTED" ? (
                  q.paid ? (
                    <button onClick={() => save({ action: "start" }, q)}>
                      Bắt đầu sản xuất
                    </button>
                  ) : (
                    <p>Chờ người mua thanh toán rồi mới bắt đầu sản xuất.</p>
                  )
                ) : q.state === "IN_PRODUCTION" ? (
                  <button onClick={() => save({ action: "deliver" }, q)}>
                    Xác nhận đã giao hàng
                  </button>
                ) : null)}
              <OrderTimeline q={q} />
            </div>
          </article>
        ))}
      </fieldset>
    </>
  );
}

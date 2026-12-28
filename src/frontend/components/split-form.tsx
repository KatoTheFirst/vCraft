"use client";
// B.1, B35: the buyer decides how many pieces each bidding workshop makes. The
// two suggestions only fill the numbers in; the server checks everything again.
import { useState } from "react";
import Link from "next/link";
import { FieldError, ValidForm } from "./valid-form";
import { Money } from "./money";
import { PendingButton } from "./pending-button";
import { formatDate } from "@/shared/lib/format";
import {
  suggestSplit,
  type Offer,
  type SplitOrder,
} from "@/frontend/lib/split-suggestion";
export type NamedOffer = Offer & { name: string; slug: string };
export type Allocation = { bidId: string; quantity: number };
function BudgetLeft({ total, budget }: { total: bigint; budget: string }) {
  const left = BigInt(budget) - total;
  return left >= BigInt(0) ? (
    <>
      còn dư <Money value={left} /> so với ngân sách
    </>
  ) : (
    <>
      vượt ngân sách <Money value={-left} />
    </>
  );
}
export function SplitForm({
  quantity,
  budget,
  offers,
  onSubmit,
}: {
  quantity: number;
  budget: string | null;
  offers: NamedOffer[];
  onSubmit: (allocations: Allocation[]) => unknown;
}) {
  const [shares, setShares] = useState<Record<string, string>>({});
  const amountOf = (o: Offer) => Number(shares[o.id] || 0);
  const valid = (o: Offer) =>
    Number.isInteger(amountOf(o)) &&
    amountOf(o) >= 0 &&
    amountOf(o) <= o.capacity;
  const priceOf = (o: Offer) =>
    valid(o) ? BigInt(o.unitPrice) * BigInt(amountOf(o)) : BigInt(0);
  const parts = offers.filter((o) => amountOf(o) !== 0);
  const total = parts.reduce((sum, o) => sum + amountOf(o), 0);
  const money = offers.reduce((sum, o) => sum + priceOf(o), BigInt(0));
  const left = quantity - total;
  const over = !!budget && money > BigInt(budget);
  const fill = (order: SplitOrder) =>
    setShares(
      Object.fromEntries(
        Object.entries(suggestSplit(offers, quantity, order)).map(([id, n]) => [
          id,
          String(n),
        ]),
      ),
    );
  return (
    <section className="my-4 rounded-xl border border-clay/40 bg-white p-4 max-sm:p-3">
      <h3 className="mt-0">Chia đơn cho nhiều xưởng</h3>
      <p className="text-sm">
        Nhập số lượng cho từng xưởng, hoặc bấm một gợi ý rồi sửa lại.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="secondary"
          onClick={() => fill("cheapest")}
        >
          Rẻ nhất
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => fill("fastest")}
        >
          Xong sớm nhất
        </button>
      </div>
      <ValidForm
        className="max-w-none"
        onSubmit={() =>
          onSubmit(parts.map((o) => ({ bidId: o.id, quantity: amountOf(o) })))
        }
      >
        <ul className="m-0 list-none p-0">
          {offers.map((o) => (
            <li
              key={o.id}
              className="grid items-end gap-x-4 border-b border-clay/20 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_10rem]"
            >
              <div>
                <Link href={"/artisan/" + o.slug} target="_blank">
                  <strong>{o.name}</strong>
                  <span className="sr-only"> (mở trang xưởng ở tab mới)</span>
                </Link>
                <p className="my-1 text-sm">
                  <Money value={o.unitPrice} />
                  /sản phẩm · nhận tối đa {o.capacity} · xong{" "}
                  {formatDate(o.completionDate)}
                </p>
              </div>
              <label className="my-1 text-sm">
                Số lượng<span className="sr-only"> cho {o.name}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  name={o.id}
                  min={0}
                  max={o.capacity}
                  step={1}
                  value={shares[o.id] ?? ""}
                  onChange={(e) =>
                    setShares((s) => ({ ...s, [o.id]: e.target.value }))
                  }
                />
                {/* The button is off, so say why here and not only on submit. */}
                {!valid(o) && (
                  <span role="alert" className="block font-bold text-red-800">
                    Nhập số nguyên từ 0 đến {o.capacity}.
                  </span>
                )}
                <FieldError name={o.id} />
              </label>
              <p className="my-1 pb-2 text-right font-semibold">
                {valid(o) ? <Money value={priceOf(o)} /> : "—"}
              </p>
            </li>
          ))}
        </ul>
        <div role="status">
          <p>
            Đã phân bổ {total} / {quantity} ·{" "}
            {left >= 0 ? `còn lại ${left}` : `thừa ${-left}`}
          </p>
          <p>
            Tổng tiền{" "}
            <strong>
              <Money value={money} />
            </strong>
            {budget && total > 0 && (
              <span className={over ? "font-bold text-red-800" : undefined}>
                {" · "}
                <BudgetLeft total={money} budget={budget} />
              </span>
            )}
          </p>
        </div>
        <PendingButton
          pendingLabel="Đang gửi…"
          disabled={left !== 0 || !offers.every(valid)}
        >
          Đặt theo cách chia này
        </PendingButton>
      </ValidForm>
    </section>
  );
}

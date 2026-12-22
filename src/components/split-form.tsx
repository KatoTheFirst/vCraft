"use client";
// B.1: the buyer shares one order among several bidding workshops. The server
// checks the same rules again; this only keeps an unfinished split from leaving.
import { useState } from "react";
import { FieldError, ValidForm } from "./valid-form";
type Offer = { id: string; name: string; capacity: number };
export function SplitForm({
  quantity,
  offers,
  onSubmit,
}: {
  quantity: number;
  offers: Offer[];
  onSubmit: (allocations: { bidId: string; quantity: number }[]) => unknown;
}) {
  const [shares, setShares] = useState<Record<string, string>>({});
  const parts = offers
    .map((o) => ({ offer: o, quantity: Number(shares[o.id] || 0) }))
    .filter((p) => p.quantity !== 0);
  const total = parts.reduce((sum, p) => sum + p.quantity, 0);
  const fits = parts.every(
    (p) =>
      Number.isInteger(p.quantity) &&
      p.quantity > 0 &&
      p.quantity <= p.offer.capacity,
  );
  const left = quantity - total;
  return (
    <details>
      <summary>Chia đơn cho nhiều xưởng</summary>
      <ValidForm
        onSubmit={() =>
          onSubmit(
            parts.map((p) => ({ bidId: p.offer.id, quantity: p.quantity })),
          )
        }
      >
        {offers.map((o) => (
          <label key={o.id}>
            {o.name} (nhận tối đa {o.capacity})
            <input
              type="number"
              name={o.id}
              min={0}
              max={o.capacity}
              step={1}
              value={shares[o.id] ?? ""}
              onChange={(e) =>
                setShares((s) => ({ ...s, [o.id]: e.target.value }))
              }
            />
            <FieldError name={o.id} />
          </label>
        ))}
        <p role="status">
          Đã phân bổ {total} / {quantity} ·{" "}
          {left >= 0 ? `còn lại ${left}` : `thừa ${-left}`}
        </p>
        <p className="text-sm">
          Cần chia cho ít nhất 2 xưởng và tổng đúng bằng số lượng đơn.
        </p>
        <button disabled={left !== 0 || parts.length < 2 || !fits}>
          Xác nhận chia đơn
        </button>
      </ValidForm>
    </details>
  );
}

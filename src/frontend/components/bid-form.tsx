"use client";
// A workshop's offer on an open request; sending it again revises the offer.
import { useState } from "react";
import { DateInput } from "./date-input";
import { FieldError, ValidForm } from "./valid-form";
import { MoneyInput } from "./money-input";
import { PendingButton } from "./pending-button";
import { dateValue, endOfDay } from "./quote-draft-form";
import { schemaErrors } from "@/frontend/lib/form-errors";
import { moneyValue } from "@/frontend/lib/money-input";
import { command } from "@/shared/validations/quotation";
import type { Quote } from "./quote-status";
const bidData = (form: HTMLFormElement) => {
  const f = new FormData(form);
  return {
    action: "bid" as const,
    unitPrice: moneyValue(f.get("price")) ?? 0,
    quantity: Number(f.get("capacity")),
    completionDate: endOfDay(f.get("date")),
  };
};
const bidCheck = (form: HTMLFormElement) =>
  schemaErrors(
    command,
    { ...bidData(form), version: 0 },
    { unitPrice: "price", quantity: "capacity", completionDate: "date" },
  );
export function BidForm({
  q,
  onBid,
}: {
  q: Quote;
  onBid: (data: ReturnType<typeof bidData> & { bidUpdatedAt?: string }) => void;
}) {
  const own = q.recipients[0]?.bid;
  const [date, setDate] = useState(own ? dateValue(own.completionDate) : "");
  return (
    <ValidForm
      check={bidCheck}
      onSubmit={(e) =>
        onBid({ ...bidData(e.currentTarget), bidUpdatedAt: own?.updatedAt })
      }
    >
      <label>
        Đơn giá (₫)
        <MoneyInput name="price" required defaultValue={own?.unitPrice} />
        <FieldError name="price" />
      </label>
      <label>
        Số lượng có thể nhận
        <input
          name="capacity"
          type="number"
          inputMode="numeric"
          min="1"
          max={q.quantity}
          defaultValue={own?.quantity ?? q.quantity}
          required
        />
        <FieldError name="capacity" />
      </label>
      <label>
        Ngày hoàn thành
        <DateInput
          name="date"
          type="date"
          required
          max={dateValue(q.deadline)}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <FieldError name="date" />
      </label>
      <PendingButton pendingLabel="Đang gửi…">
        {own ? "Gửi lại chào giá" : "Gửi chào giá"}
      </PendingButton>
    </ValidForm>
  );
}

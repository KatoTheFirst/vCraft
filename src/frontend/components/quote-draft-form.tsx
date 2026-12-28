"use client";
// The buyer's request form: send it at once, or keep it as a draft.
import { useState } from "react";
import { DateInput } from "./date-input";
import { FieldError, useFieldError, ValidForm } from "./valid-form";
import { MoneyInput } from "./money-input";
import { PendingButton } from "./pending-button";
import { schemaErrors } from "@/frontend/lib/form-errors";
import { moneyValue } from "@/frontend/lib/money-input";
import { categories } from "@/shared/lib/product-categories";
import { draft } from "@/shared/validations/quotation";
import {
  belowMinimum,
  minimumHint,
  orderTypeLabels,
  orderTypes,
  type OrderType,
} from "@/shared/lib/order-limits";
import type { Quote } from "./quote-status";
type Workshop = { slug: string; name: string };
// Coming from a product or a workshop page.
export type DraftPrefill = {
  category?: string;
  description?: string;
  workshop?: Workshop;
};
export function dateValue(value: string) {
  return new Date(new Date(value).getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 10);
}
export function endOfDay(value: FormDataEntryValue | null) {
  const date = new Date(value + "T23:59:59+07:00");
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}
const draftData = (form: HTMLFormElement) => {
  const f = new FormData(form);
  return {
    category: f.get("category"),
    description: f.get("description"),
    orderType: f.get("orderType") as OrderType,
    quantity: Number(f.get("quantity")),
    deadline: endOfDay(f.get("deadline")),
    budget: moneyValue(f.get("budget")),
    workshop: f.get("workshop") || null,
  };
};
export type DraftData = ReturnType<typeof draftData>;
// The native date input follows the browser language (mm/dd/yyyy); lang="vi"
// helps, and the chosen day is also written as dd/mm/yyyy below it.
function DeadlineField({ initial }: { initial?: string }) {
  const [value, setValue] = useState(initial ?? "");
  const [y, m, d] = value.split("-");
  return (
    <label>
      Hạn giao
      <DateInput
        name="deadline"
        type="date"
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
function TargetField({
  workshop,
  direct,
}: {
  workshop: Workshop;
  direct: boolean;
}) {
  return (
    <fieldset className="my-3 rounded-lg">
      <legend className="px-1">Gửi yêu cầu tới</legend>
      {[
        { value: "", text: "Tất cả xưởng phù hợp" },
        { value: workshop.slug, text: `Chỉ gửi ${workshop.name}` },
      ].map((o) => (
        <label key={o.value} className="m-0 flex items-center gap-2 py-1">
          <input
            type="radio"
            name="workshop"
            value={o.value}
            defaultChecked={direct === !!o.value}
            className="w-auto!"
          />
          {o.text}
        </label>
      ))}
    </fieldset>
  );
}
// The hint steps aside when the error below already says the same thing.
function QuantityHint({ text }: { text: string }) {
  return useFieldError("quantity") === text ? null : (
    <small className="block">{text}</small>
  );
}
export function QuoteDraftForm({
  q,
  prefill,
  onSave,
}: {
  q?: Quote;
  prefill?: DraftPrefill;
  onSave: (data: DraftData, send: boolean) => unknown;
}) {
  const chosen = q?.category ?? prefill?.category;
  const known = (categories as readonly string[]).includes(chosen ?? "");
  const workshop = q ? q.onlyArtisan : prefill?.workshop;
  const [type, setType] = useState(
    (q?.orderType as OrderType | null | undefined) ?? "READY",
  );
  const replacement = !!q?.isReplacement;
  return (
    <ValidForm
      check={(form) => {
        const data = draftData(form);
        const errors = schemaErrors(draft, data);
        const low =
          !replacement && data.quantity >= 1
            ? belowMinimum(data.quantity, data.orderType)
            : "";
        if (low) errors.quantity = low;
        return errors;
      }}
      onSubmit={(e) => {
        const form = e.currentTarget;
        const { submitter } = e.nativeEvent as SubmitEvent;
        const send = (submitter as HTMLButtonElement | null)?.value !== "draft";
        void onSave(draftData(form), send);
      }}
    >
      {workshop && <TargetField workshop={workshop} direct />}
      <label>
        Phân loại sản phẩm
        <select name="category" defaultValue={known ? chosen : ""} required>
          <option value="" disabled>
            Chọn phân loại
          </option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {q?.category && !known && (
          <small>
            Phân loại cũ “{q.category}” không còn trong danh sách. Hãy chọn lại.
          </small>
        )}
        <FieldError name="category" />
      </label>
      <label>
        Quy cách và yêu cầu
        <textarea
          name="description"
          defaultValue={q?.description ?? prefill?.description}
          required
          maxLength={5000}
        />
        <FieldError name="description" />
      </label>
      <label>
        Loại đơn
        <select
          name="orderType"
          value={type}
          onChange={(e) => setType(e.target.value as OrderType)}
        >
          {orderTypes.map((t) => (
            <option key={t} value={t}>
              {orderTypeLabels[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Số lượng cần đặt
        <input
          name="quantity"
          type="number"
          inputMode="numeric"
          min="1"
          defaultValue={q?.quantity}
          required
        />
        <QuantityHint
          text={
            replacement
              ? "Đặt lại phần bị thiếu: không áp dụng mức tối thiểu."
              : minimumHint(type)
          }
        />
        <FieldError name="quantity" />
      </label>
      <label>
        Ngân sách dự kiến (₫, mô phỏng)
        <MoneyInput name="budget" defaultValue={q?.budget} />
        <FieldError name="budget" />
      </label>
      <DeadlineField initial={q && dateValue(q.deadline)} />
      <div className="flex flex-wrap gap-3">
        <PendingButton value="send" pendingLabel="Đang gửi…">
          Gửi yêu cầu
        </PendingButton>
        <PendingButton
          value="draft"
          className="secondary"
          pendingLabel="Đang lưu…"
        >
          Lưu nháp
        </PendingButton>
      </div>
    </ValidForm>
  );
}

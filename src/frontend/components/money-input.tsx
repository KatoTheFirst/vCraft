"use client";
// An amount in đồng: digits only, grouped while typing, number keys on phones.
// The field submits the grouped text; read it with moneyValue().
import type { ComponentProps, FormEvent } from "react";
import { groupDigits } from "@/frontend/lib/money-input";
function regroup(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  // Keep the caret between the same digits when dots appear or move.
  const after = input.value
    .slice(input.selectionEnd ?? input.value.length)
    .replace(/\D/g, "").length;
  input.value = groupDigits(input.value);
  let caret = input.value.length;
  for (let left = after; left > 0 && caret > 0; caret--)
    if (/\d/.test(input.value[caret - 1])) left--;
  if (document.activeElement === input) input.setSelectionRange(caret, caret);
}
export function MoneyInput({
  defaultValue,
  ...props
}: Omit<ComponentProps<"input">, "type" | "value" | "defaultValue"> & {
  defaultValue?: string | number | null;
}) {
  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      // 15 digits with their dots: more than any price the server accepts.
      maxLength={19}
      defaultValue={groupDigits(String(defaultValue ?? ""))}
      onInput={regroup}
    />
  );
}

"use client";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { RETAIL_MAX } from "@/shared/lib/order-limits";
// − 1 +, typed by hand too; always a whole number from 1 to the retail limit.
export function Stepper({
  value,
  onChange,
  label,
  disabled,
}: {
  value: number;
  onChange: (quantity: number) => void;
  label: string;
  disabled?: boolean;
}) {
  // Only while the field is emptied to type a new number.
  const [empty, setEmpty] = useState(false);
  const button =
    "grid size-10 shrink-0 place-items-center rounded-none! bg-white! p-0! text-ink! focus-visible:-outline-offset-3! aria-disabled:cursor-default aria-disabled:opacity-35";
  // At a limit the button stays focusable, so the keyboard is not thrown away.
  const least = value <= 1;
  const most = value >= RETAIL_MAX;
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-[#938678] bg-white">
      <button
        type="button"
        className={button}
        aria-label={"Bớt một: " + label}
        disabled={disabled}
        aria-disabled={least || undefined}
        onClick={() => !least && onChange(value - 1)}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <input
        className="h-10 w-12! shrink-0 rounded-none! border-y-0! p-0! text-center focus-visible:-outline-offset-3!"
        inputMode="numeric"
        aria-label={"Số lượng: " + label}
        disabled={disabled}
        value={empty ? "" : value}
        onFocus={(e) => e.target.select()}
        onBlur={() => setEmpty(false)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          setEmpty(!digits);
          if (digits)
            onChange(Math.min(Math.max(Number(digits), 1), RETAIL_MAX));
        }}
      />
      <button
        type="button"
        className={button}
        aria-label={"Thêm một: " + label}
        disabled={disabled}
        aria-disabled={most || undefined}
        onClick={() => !most && onChange(value + 1)}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

"use client";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { RETAIL_MAX } from "@/lib/order-limits";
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
    "grid size-10 place-items-center rounded-none! bg-white! p-0! text-ink! disabled:cursor-default disabled:opacity-35";
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-[#938678] bg-white">
      <button
        type="button"
        className={button}
        aria-label={"Bớt một: " + label}
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <input
        className="h-10 w-12! rounded-none! border-y-0! p-0! text-center"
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
        disabled={disabled || value >= RETAIL_MAX}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { formatVnd } from "@/lib/format";
// Shows "= 1.250.000 ₫" under the price input of the same name, as it is typed.
export function MoneyHint({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState("");
  useEffect(() => {
    const input = ref.current?.closest("label")?.querySelector("input");
    if (!input) return;
    const read = () => setValue(input.value);
    // A form reset changes the value without an input event.
    const reset = () => setTimeout(read);
    read();
    input.addEventListener("input", read);
    input.form?.addEventListener("reset", reset);
    return () => {
      input.removeEventListener("input", read);
      input.form?.removeEventListener("reset", reset);
    };
  }, [name]);
  return (
    <span ref={ref} className="block text-sm font-normal" aria-live="polite">
      {/^\d{1,15}$/.test(value) ? "= " + formatVnd(value) : ""}
    </span>
  );
}

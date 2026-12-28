"use client";
// A button that opens a small panel: Esc closes it and gives the focus back to
// the button; a click or a Tab outside and a page change close it too.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
export function useMenu() {
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Remembers the page it was opened on, so a navigation closes it.
  const [openOn, setOpenOn] = useState<string>();
  const open = openOn === pathname;
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpenOn(undefined);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenOn(undefined);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return {
    root,
    button,
    open,
    toggle: () => setOpenOn(open ? undefined : pathname),
    close: () => setOpenOn(undefined),
  };
}

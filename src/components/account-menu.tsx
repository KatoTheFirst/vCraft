"use client";
// The signed-in corner of the header: one line with the name, and a menu with
// the role, the way to the management pages and sign out.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Logout } from "./logout";
export function AccountMenu({
  name,
  role,
  home,
}: {
  name: string;
  role: string;
  home: { href: string; label: string };
}) {
  const id = useId();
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
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpenOn(open ? undefined : pathname)}
        className="flex max-w-52 items-center gap-1 border border-white/40! bg-transparent! px-3! text-sm font-bold"
      >
        <span className="sr-only">Tài khoản: </span>
        <span className="truncate">{name}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute right-0 z-50 mt-2 w-60 rounded-xl border border-line bg-white p-4 text-ink shadow-lg"
      >
        <p className="m-0 break-words font-bold">{name}</p>
        <p className="mt-0 mb-3 text-sm">{role}</p>
        <Link
          href={home.href}
          onClick={() => setOpenOn(undefined)}
          className="mb-3 block rounded-lg border border-clay px-3 py-2 text-center text-sm text-brand!"
        >
          {home.label}
        </Link>
        <Logout />
      </div>
    </div>
  );
}

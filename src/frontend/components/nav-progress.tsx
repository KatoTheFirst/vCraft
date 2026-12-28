"use client";
// A thin bar at the top, shown from the click until the next page is ready.
// Works for every internal link and every search form, wherever they are.
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
const START = "vcraft:navigate";
// For navigations started by code (router.push) instead of a link or form.
export const announceNavigation = () => window.dispatchEvent(new Event(START));
const GIVE_UP_MS = 20_000;
export function NavProgress() {
  const here = usePathname() + "?" + useSearchParams();
  const [from, setFrom] = useState<string | null>(null);
  if (from !== null && from !== here) setFrom(null);
  const busy = from === here;
  useEffect(() => {
    const start = () => setFrom(here);
    const leaves = (url: string) => {
      const to = new URL(url, location.href);
      return (
        to.origin === location.origin &&
        to.pathname + to.search !== location.pathname + location.search
      );
    };
    // Capture phase: Link and Form call preventDefault on the way up.
    const click = (e: MouseEvent) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if ((link.target && link.target !== "_self") || link.download) return;
      if (leaves(link.href)) start();
    };
    const submit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (form.method !== "get" || !form.getAttribute("action")) return;
      const to = new URL(form.action);
      to.search = String(
        new URLSearchParams([...new FormData(form)] as [string, string][]),
      );
      if (leaves(to.href)) start();
    };
    window.addEventListener(START, start);
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    return () => {
      window.removeEventListener(START, start);
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
    };
  }, [here]);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setFrom(null), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [busy]);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-60"
    >
      {busy && (
        <>
          <span className="sr-only">Đang tải trang…</span>
          <div className="nav-progress" />
        </>
      )}
    </div>
  );
}

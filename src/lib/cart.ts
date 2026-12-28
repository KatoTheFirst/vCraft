"use client";
// The cart lives in this browser only: product ids and quantities, one cart per
// account and one for guests. Names and prices always come from the server.
// Unreadable or blocked storage counts as an empty cart.
import { useMemo, useSyncExternalStore } from "react";
import { RETAIL_MAX } from "./order-limits";
import { CART_MAX } from "./retail";

export type CartLine = { id: string; quantity: number };
const CHANGED = "vcraft-cart";
const keyOf = (owner: string | null) => "vcraft-cart:" + (owner ?? "guest");

export function parseCart(raw: string | null): CartLine[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    const lines = new Map<string, number>();
    for (const line of data)
      if (
        typeof line?.id === "string" &&
        /^[A-Za-z0-9_-]{1,64}$/.test(line.id) &&
        Number.isInteger(line.quantity) &&
        line.quantity >= 1
      )
        lines.set(line.id, Math.min(line.quantity, RETAIL_MAX));
    return [...lines].slice(0, CART_MAX).map(([id, quantity]) => ({
      id,
      quantity,
    }));
  } catch {
    return [];
  }
}
function raw(owner: string | null) {
  try {
    return localStorage.getItem(keyOf(owner)) ?? "";
  } catch {
    return "";
  }
}
export const readCart = (owner: string | null) => parseCart(raw(owner) || null);
// False when the browser refuses to keep it.
export function writeCart(owner: string | null, lines: CartLine[]) {
  try {
    if (lines.length) localStorage.setItem(keyOf(owner), JSON.stringify(lines));
    else localStorage.removeItem(keyOf(owner));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}
// Adds to what is there, or with `replace` sets the quantity. Never above the
// retail limit; `capped` says part of it did not fit.
export function addToCart(
  owner: string | null,
  id: string,
  quantity: number,
  replace = false,
) {
  const lines = readCart(owner);
  const found = lines.find((l) => l.id === id);
  if (!found && lines.length >= CART_MAX)
    return { ok: false, total: 0, capped: false };
  const wanted = quantity + (replace ? 0 : (found?.quantity ?? 0));
  const total = Math.min(wanted, RETAIL_MAX);
  const next = found
    ? lines.map((l) => (l.id === id ? { id, quantity: total } : l))
    : [...lines, { id, quantity: total }];
  return { ok: writeCart(owner, next), total, capped: wanted > total };
}
// After signing in, what was picked as a guest joins the account's cart.
export function mergeGuestCart(userId: string) {
  const guest = readCart(null);
  if (!guest.length) return;
  // Emptied first, so two tabs cannot both add it.
  if (!writeCart(null, [])) return;
  for (const line of guest) addToCart(userId, line.id, line.quantity);
}
function subscribe(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  // Other tabs.
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener("storage", changed);
  };
}
// Null until the browser has been read (the server cannot know the cart).
export function useCart(owner: string | null) {
  const text = useSyncExternalStore(
    subscribe,
    () => raw(owner),
    () => null,
  );
  return useMemo(
    () => (text === null ? null : parseCart(text || null)),
    [text],
  );
}

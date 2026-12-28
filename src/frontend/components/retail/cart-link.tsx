"use client";
import Link from "next/link";
import { useEffect } from "react";
import { ShoppingCart } from "lucide-react";
import { mergeGuestCart, useCart } from "@/frontend/lib/cart";
// The header's way to the cart, for guests and customers.
export function CartLink({ userId }: { userId: string | null }) {
  const lines = useCart(userId);
  useEffect(() => {
    if (userId) mergeGuestCart(userId);
  }, [userId]);
  const count = lines?.reduce((sum, l) => sum + l.quantity, 0) ?? 0;
  return (
    <Link
      href="/cart"
      aria-label={count ? `Giỏ hàng, ${count} món` : "Giỏ hàng, đang trống"}
      className="relative grid size-10 shrink-0 place-items-center rounded-full"
    >
      <ShoppingCart size={22} aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0 -right-1 min-w-5 rounded-full bg-peach px-1 text-center text-xs leading-5 text-brand"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

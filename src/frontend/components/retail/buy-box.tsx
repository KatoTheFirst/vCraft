"use client";
// Retail purchase on a product page. Ten or more goes through a quote request.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addToCart, useCart } from "@/frontend/lib/cart";
import { RETAIL_MAX, WHOLESALE_MIN } from "@/shared/lib/order-limits";
import { Stepper } from "./stepper";

export function BuyBox({
  productId,
  name,
  userId,
  quoteHref,
}: {
  productId: string;
  name: string;
  // Null for a guest.
  userId: string | null;
  quoteHref: string;
}) {
  const router = useRouter();
  const ready = useCart(userId) !== null;
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  function add(buyNow: boolean) {
    const r = addToCart(userId, productId, quantity, buyNow);
    if (!r.ok)
      return setMessage(
        "Không thêm được vào giỏ: giỏ đã đầy hoặc trình duyệt chặn lưu trữ.",
      );
    if (buyNow) return router.push("/cart?buy=" + productId);
    setMessage(
      r.capped
        ? `Mua lẻ tối đa ${RETAIL_MAX} chiếc mỗi sản phẩm. Trong giỏ đang có ${r.total}.`
        : `Đã thêm vào giỏ. Trong giỏ đang có ${r.total} chiếc.`,
    );
  }
  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">Số lượng mua lẻ</span>
        <Stepper
          value={quantity}
          onChange={(n) => {
            setQuantity(n);
            setMessage("");
          }}
          label={name}
          disabled={!ready}
        />
      </div>
      {quantity >= RETAIL_MAX && (
        <p className="mt-2 mb-0 text-sm">
          Cần từ {WHOLESALE_MIN.READY} chiếc?{" "}
          <Link href={quoteHref} className="inline-block py-1 font-bold">
            Đặt sỉ để xưởng báo giá
          </Link>
        </p>
      )}
      <div className="mt-3 grid gap-2 min-[360px]:grid-cols-2">
        <button
          type="button"
          className="secondary min-h-12 rounded-lg! px-2! font-bold whitespace-nowrap"
          disabled={!ready}
          onClick={() => add(false)}
        >
          Thêm vào giỏ
        </button>
        <button
          type="button"
          className="min-h-12 rounded-lg! px-2! font-bold whitespace-nowrap"
          disabled={!ready}
          onClick={() => add(true)}
        >
          Mua ngay
        </button>
      </div>
      <p role="status" className="mt-2 mb-0 text-sm empty:m-0">
        {message && (
          <>
            {message}{" "}
            <Link href="/cart" className="inline-block py-1 font-bold">
              Xem giỏ hàng
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

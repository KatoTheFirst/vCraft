"use client";
// The cart, grouped by workshop, and the delivery form that orders the ticked
// lines. Names, prices and pictures are asked from the server every time.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Money } from "@/frontend/components/money";
import { NoImage } from "@/frontend/components/no-image";
import { Photo } from "@/frontend/components/photo";
import {
  PendingButton,
  PendingProvider,
} from "@/frontend/components/pending-button";
import { FieldError, ValidForm } from "@/frontend/components/valid-form";
import {
  readCart,
  useCart,
  writeCart,
  type CartLine,
} from "@/frontend/lib/cart";
import { errorText, schemaErrors } from "@/frontend/lib/form-errors";
import { CART_MAX, type CartProduct } from "@/shared/lib/retail";
import { delivery } from "@/shared/validations/retail";
import { Stepper } from "./stepper";

type Account = { name: string; phone: string | null } | null;

// One code per set of lines, kept until the order goes through, so a second
// press, a reload or a second tab sends the same one.
function checkoutCode(userId: string, lines: CartLine[]) {
  const slot = "vcraft-checkout:" + userId;
  const sig = lines
    .map((l) => l.id + "x" + l.quantity)
    .sort()
    .join();
  try {
    const saved = JSON.parse(localStorage.getItem(slot) ?? "null");
    if (saved?.sig === sig && typeof saved.key === "string") return saved.key;
  } catch {}
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  try {
    localStorage.setItem(slot, JSON.stringify({ sig, key }));
  } catch {}
  return key as string;
}

// The products of these ids, asked again on `reload`.
function useProducts(ids: string) {
  const [state, setState] = useState<{
    ids: string;
    products: Map<string, CartProduct>;
    failed: boolean;
  }>({ ids: "", products: new Map(), failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!ids) return;
    let stale = false;
    fetch("/api/v1/cart?ids=" + ids)
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const { data } = (await r.json()) as { data: CartProduct[] };
        if (!stale)
          setState({
            ids,
            products: new Map(data.map((p) => [p.id, p])),
            failed: false,
          });
      })
      .catch(() => {
        if (!stale) setState((s) => ({ ...s, ids, failed: true }));
      });
    return () => {
      stale = true;
    };
  }, [ids, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}

export function CartView({
  userId,
  account,
  buy,
}: {
  userId: string | null;
  account: Account;
  // "Mua ngay": only this product starts ticked.
  buy?: string;
}) {
  const router = useRouter();
  const lines = useCart(userId);
  const ids = (lines ?? [])
    .map((l) => l.id)
    .sort()
    .join();
  const { products, failed, reload } = useProducts(ids);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [ordering, setOrdering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const form = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const orderButton = useRef<HTMLButtonElement>(null);
  const closed = useRef(false);
  useEffect(() => {
    if (ordering) {
      form.current?.scrollIntoView({ block: "start" });
      form.current?.querySelector("input")?.focus({ preventScroll: true });
    } else if (closed.current) {
      closed.current = false;
      orderButton.current?.focus();
    }
  }, [ordering]);

  if (!lines)
    return (
      <p role="status" className="py-8">
        Đang mở giỏ hàng…
      </p>
    );
  if (!lines.length)
    return (
      <section className="py-8 text-center">
        <h1>Giỏ hàng</h1>
        <p>Giỏ hàng đang trống. Hãy chọn một món gốm bạn thích.</p>
        <Link
          href="/products"
          className="inline-block rounded-lg bg-brand px-5 py-3 font-bold text-white! no-underline"
        >
          Xem sản phẩm
        </Link>
      </section>
    );
  const loading = lines.some((l) => !products.has(l.id));
  const rows = lines.flatMap((line) => {
    const product = products.get(line.id);
    return product ? [{ line, product }] : [];
  });
  const buyable = rows.filter((r) => r.product.available);
  const ticked = (id: string) => ticks[id] ?? (buy ? id === buy : true);
  const chosen = buyable.filter((r) => ticked(r.line.id));
  const pieces = chosen.reduce((sum, r) => sum + r.line.quantity, 0);
  // One order per workshop among the ticked lines.
  const orders = new Set(
    chosen.map((r) =>
      r.product.name === undefined ? "" : r.product.workshop.slug,
    ),
  ).size;
  const lineTotal = (r: (typeof rows)[number]) =>
    r.product.name === undefined
      ? BigInt(0)
      : BigInt(r.product.price) * BigInt(r.line.quantity);
  const total = chosen.reduce((sum, r) => sum + lineTotal(r), BigInt(0));
  const groups = new Map<string, { name: string; rows: typeof rows }>();
  for (const row of rows) {
    const shop = row.product.name === undefined ? null : row.product.workshop;
    const slug = shop?.slug ?? "";
    const group = groups.get(slug) ?? {
      name: shop?.name ?? "Không còn bán",
      rows: [],
    };
    group.rows.push(row);
    groups.set(slug, group);
  }
  const tick = (some: typeof rows, on: boolean) =>
    setTicks((t) => ({
      ...t,
      ...Object.fromEntries(some.map((r) => [r.line.id, on])),
    }));
  const tickBox = (
    label: string,
    some: typeof rows,
    visible: boolean = false,
  ) => {
    const usable = some.filter((r) => r.product.available);
    return (
      <label className="m-0 flex min-h-10 min-w-10 cursor-pointer items-center justify-center gap-2">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-brand"
          aria-label={visible ? undefined : label}
          disabled={!usable.length}
          checked={!!usable.length && usable.every((r) => ticked(r.line.id))}
          onChange={(e) => tick(usable, e.target.checked)}
        />
        {visible && <span>{label}</span>}
      </label>
    );
  };
  const change = (id: string, quantity: number) => {
    setMessage("");
    writeCart(
      userId,
      readCart(userId).map((l) => (l.id === id ? { id, quantity } : l)),
    );
  };
  const remove = (gone: string[]) =>
    writeCart(
      userId,
      readCart(userId).filter((l) => !gone.includes(l.id)),
    );

  function start() {
    setMessage("");
    if (userId) return setOrdering(true);
    const back = buy ? "/cart?buy=" + buy : "/cart";
    router.push("/login?next=" + encodeURIComponent(back));
  }
  async function order(values: Record<string, FormDataEntryValue>) {
    if (busy || !userId) return;
    const picked = chosen.map((r) => r.line);
    if (!picked.length) return setMessage("Chọn ít nhất một món để đặt.");
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/retail-orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...values,
          buyerId: userId,
          key: checkoutCode(userId, picked),
          items: chosen.map((c) => ({
            productId: c.line.id,
            quantity: c.line.quantity,
            price: c.product.name === undefined ? "0" : c.product.price,
          })),
        }),
      });
      const body = await r.json();
      if (!r.ok) {
        // A price, a product, the account or an earlier order: show what it
        // is now. The next press is a new attempt.
        if (r.status === 409) {
          try {
            localStorage.removeItem("vcraft-checkout:" + userId);
          } catch {}
          reload();
          router.refresh();
        }
        setMessage(body.message);
        setBusy(false);
        return;
      }
      const made = body.data as { items: { productId: string }[] }[];
      try {
        localStorage.removeItem("vcraft-checkout:" + userId);
      } catch {}
      router.push("/dashboard/buyer/retail-orders?placed=" + made.length);
      remove(made.flatMap((o) => o.items.map((i) => i.productId)));
    } catch (error) {
      setMessage(errorText(error, "Không thể kết nối. Hãy bấm đặt lại."));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 ref={heading} tabIndex={-1}>
        Giỏ hàng
      </h1>
      <p className="text-sm">
        Mua lẻ, thanh toán khi nhận hàng (mô phỏng). Mọi giá đều là mô phỏng.
      </p>
      {failed && (
        <p role="alert">
          Không tải được thông tin sản phẩm.{" "}
          <button type="button" className="min-h-10" onClick={reload}>
            Thử lại
          </button>
        </p>
      )}
      {loading && !failed && <p role="status">Đang tải sản phẩm…</p>}
      {[...groups].map(([slug, group]) => (
        <section
          key={slug}
          className="my-3 rounded-xl border border-clay/40 bg-white"
        >
          <div className="flex items-center gap-2 border-b border-line px-2 py-1">
            {tickBox("Chọn cả xưởng " + group.name, group.rows)}
            <h2 className="m-0 min-w-0 text-base break-words">
              {slug ? (
                <Link href={"/artisan/" + slug} className="inline-block py-2">
                  {group.name}
                </Link>
              ) : (
                group.name
              )}
            </h2>
          </div>
          <ul className="m-0 list-none p-0">
            {group.rows.map((row) => {
              const { line, product } = row;
              const name = product.name ?? "Sản phẩm không còn bán";
              return (
                <li
                  key={line.id}
                  className="grid grid-cols-[auto_4rem_minmax(0,1fr)_auto] items-start gap-x-2 border-b border-line p-2 last:border-0 sm:grid-cols-[auto_5rem_minmax(0,1fr)_auto] sm:gap-x-3"
                >
                  {tickBox("Chọn " + name, [row])}
                  <div
                    className={
                      "relative aspect-square overflow-hidden rounded-lg bg-peach" +
                      (product.available ? "" : " opacity-40")
                    }
                  >
                    {product.name !== undefined && product.image ? (
                      <Photo
                        src={product.image}
                        alt=""
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : (
                      <NoImage />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className={product.available ? "" : "opacity-60"}>
                      <p className="m-0 font-semibold break-words">
                        {product.name !== undefined ? (
                          <Link
                            href={"/products/" + line.id}
                            className="inline-block py-2"
                          >
                            {name}
                          </Link>
                        ) : (
                          name
                        )}
                      </p>
                      {product.name !== undefined && (
                        <p className="m-0 text-sm">
                          <Money value={product.price} />
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="grid size-10 place-items-center rounded-lg! bg-transparent! p-0! text-ink!"
                    aria-label={`Xóa ${name} khỏi giỏ`}
                    disabled={busy}
                    onClick={() => {
                      // The button goes with its line; keep the keyboard here.
                      heading.current?.focus();
                      remove([line.id]);
                    }}
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                  {product.available ? (
                    <div className="col-span-3 col-start-2 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 sm:col-span-2 sm:col-start-3">
                      <Stepper
                        value={line.quantity}
                        onChange={(n) => change(line.id, n)}
                        label={name}
                        disabled={busy}
                      />
                      <strong className="ml-auto">
                        <Money value={lineTotal(row)} />
                      </strong>
                    </div>
                  ) : (
                    <p className="col-span-3 col-start-2 m-0 text-sm font-semibold sm:col-start-3">
                      Hiện không mua được
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {lines.length >= CART_MAX && (
        <p className="text-sm">Giỏ chứa tối đa {CART_MAX} sản phẩm.</p>
      )}
      {!ordering && (
        <p role="status" className="font-semibold">
          {message}
        </p>
      )}
      {ordering && userId && (
        <div ref={form} className="my-4 rounded-xl bg-peach p-4">
          <h2 className="mt-0 text-brand">Thông tin nhận hàng</h2>
          <PendingProvider busy={busy}>
            <ValidForm
              className="[&_button]:min-h-11"
              check={(el) =>
                schemaErrors(delivery, Object.fromEntries(new FormData(el)))
              }
              onSubmit={(e) =>
                order(Object.fromEntries(new FormData(e.currentTarget)))
              }
            >
              <label>
                Người nhận
                <input
                  name="recipientName"
                  autoComplete="name"
                  defaultValue={account?.name}
                  maxLength={100}
                  required
                />
                <FieldError name="recipientName" />
              </label>
              <label>
                Số điện thoại
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  defaultValue={account?.phone ?? ""}
                  required
                />
                <FieldError name="phone" />
              </label>
              <label>
                Địa chỉ nhận hàng
                <textarea
                  name="address"
                  autoComplete="street-address"
                  maxLength={300}
                  required
                />
                <FieldError name="address" />
              </label>
              <label>
                Ghi chú (không bắt buộc)
                <textarea name="note" maxLength={500} />
                <FieldError name="note" />
              </label>
              <p className="text-sm">
                Trả tiền khi nhận hàng (mô phỏng).
                {orders > 1 && ` Sẽ tạo ${orders} đơn, mỗi xưởng một đơn.`}
              </p>
              <p className="font-semibold">
                Đặt {pieces} món, tổng <Money value={total} />
              </p>
              <p role="alert" className="font-semibold empty:m-0">
                {message}
              </p>
              <div className="flex flex-wrap gap-3">
                <PendingButton
                  pendingLabel="Đang đặt…"
                  disabled={busy || !chosen.length}
                >
                  Xác nhận đặt hàng
                </PendingButton>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    closed.current = true;
                    setOrdering(false);
                  }}
                >
                  Đóng
                </button>
              </div>
            </ValidForm>
          </PendingProvider>
        </div>
      )}
      {!ordering && rows.length > 0 && (
        <div
          data-cart-bar
          className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t-2 border-clay bg-white px-3 py-2 shadow-[0_-4px_12px_#0000001a]"
        >
          {tickBox("Chọn tất cả", rows, true)}
          <p className="m-0 ml-auto text-right text-sm">
            Đã chọn {pieces} món
            <br />
            <strong className="text-lg">
              <Money value={total} />
            </strong>
          </p>
          <button
            ref={orderButton}
            type="button"
            className="min-h-12 rounded-lg! px-6! font-bold max-sm:w-full"
            disabled={!chosen.length || busy}
            onClick={start}
          >
            Đặt hàng
          </button>
        </div>
      )}
    </div>
  );
}

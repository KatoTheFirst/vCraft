"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import type { ownProducts } from "@/backend/services/production";
import { DateInput } from "./date-input";
import { ImagePicker } from "./image-picker";
import { ValidForm, FieldError } from "./valid-form";
import { MoneyInput } from "./money-input";
import { moneyValue } from "@/frontend/lib/money-input";
import { schemaErrors, errorText } from "@/frontend/lib/form-errors";
import {
  batch as batchRules,
  productionLog,
} from "@/shared/validations/production";
import { vnDate } from "./timeline";
import { categories } from "@/shared/lib/product-categories";
type Product = Awaited<ReturnType<typeof ownProducts>>[number];
type Batch = Product["batches"][number];
type Log = Batch["logs"][number];
// datetime-local holds Bát Tràng time (UTC+7, no DST) on server and browser alike.
const toInput = (d: Date) =>
  new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 16);
const fromInput = (v: FormDataEntryValue | null) => v + ":00+07:00";
const steps = [
  "Luyện đất",
  "Tạo hình",
  "Phơi mộc",
  "Vẽ men",
  "Nung",
  "Thành phẩm",
];
function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // Stays busy until the page shows what was saved, so the next save is not
  // taken for one from an older tab.
  const [pending, refresh] = useTransition();
  async function send(url: string, method: string, body: unknown) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      setMessage(result.message);
      refresh(() => router.refresh());
      return true;
    } catch (err) {
      setMessage(errorText(err, "Không thể lưu."));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy: busy || pending, message, send };
}
function submit(handler: (form: HTMLFormElement) => Promise<unknown>) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handler(e.currentTarget);
  };
}
const hasProof = (p: Product) =>
  p.batches.some((b) => b.logs.some((l) => l.images.length > 0));
// B33: the server refuses to publish without this; say what to do about it.
function NeedsLog({ published }: { published: boolean }) {
  return (
    <p className="border-l-4 border-[#b5651d] bg-[#fff4e5] px-3 py-2 text-sm text-[#5a3a12]">
      {published
        ? "Sản phẩm đang công khai nhưng chưa có nhật ký kèm ảnh. Hãy tạo lô và thêm ít nhất một mốc có ảnh để khách xem được cách làm."
        : "Để công khai: tạo lô ở phần “Lô sản xuất mới” bên dưới, rồi thêm ít nhất một mốc chế tác có ảnh."}
    </p>
  );
}
function ProductForm({ product }: { product?: Product }) {
  const [images, setImages] = useState(product?.images ?? []);
  const [pickError, setPickError] = useState("");
  const { busy, message, send } = useSend();
  const current = product ? [product.category, ...product.extraCategories] : [];
  // Categories saved before the fixed list may not be on it any more.
  const legacy = current.filter(
    (c) => !(categories as readonly string[]).includes(c),
  );
  return (
    <ValidForm
      onSubmit={submit(async (form) => {
        const f = new FormData(form);
        const picked = f.getAll("categories").map(String);
        if (!picked.length) return setPickError("Chọn ít nhất một phân loại.");
        setPickError("");
        // Keep the stored primary category when it is still selected.
        const primary =
          product && picked.includes(product.category)
            ? product.category
            : picked[0];
        const ok = await send(
          product ? "/api/v1/products/" + product.id : "/api/v1/products",
          product ? "PUT" : "POST",
          {
            name: f.get("name"),
            category: primary,
            extraCategories: picked.filter((c) => c !== primary),
            price: moneyValue(f.get("price")),
            story: f.get("story"),
            published: f.has("published"),
            images,
            version: product?.updatedAt,
          },
        );
        if (ok && !product) {
          form.reset();
          setImages([]);
        }
      })}
    >
      <fieldset disabled={busy}>
        <legend>{product ? "Thông tin sản phẩm" : "Sản phẩm mới"}</legend>
        <label>
          Tên sản phẩm
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            defaultValue={product?.name}
          />
          <FieldError name="name" />
        </label>
        <fieldset
          aria-describedby={pickError ? "category-error" : undefined}
          className="my-3"
        >
          <legend>Phân loại (chọn ít nhất một)</legend>
          {categories.map((c) => (
            <label key={c} className="my-1 flex items-center gap-2">
              <input
                type="checkbox"
                name="categories"
                value={c}
                defaultChecked={current.includes(c)}
              />
              {c}
            </label>
          ))}
          {legacy.length > 0 && (
            <p>
              Phân loại cũ không còn trong danh sách: {legacy.join(", ")}. Hãy
              chọn lại ở trên rồi lưu.
            </p>
          )}
          {pickError && (
            <p id="category-error" role="alert">
              {pickError}
            </p>
          )}
        </fieldset>
        <label>
          Giá tham khảo (₫, mô phỏng)
          <MoneyInput name="price" required defaultValue={product?.price} />
          <FieldError name="price" />
        </label>
        <label>
          Câu chuyện độc bản
          <textarea
            name="story"
            maxLength={5000}
            defaultValue={product?.story ?? ""}
          />
          <FieldError name="story" />
        </label>
        <ImagePicker
          label="Ảnh sản phẩm"
          purpose="product"
          max={24}
          urls={images}
          onChange={setImages}
        />
        {product ? (
          <>
            <label>
              <input
                type="checkbox"
                name="published"
                defaultChecked={product.published}
                disabled={!product.published && !hasProof(product)}
              />{" "}
              Công khai trên trang triển lãm
            </label>
            {!hasProof(product) && <NeedsLog published={product.published} />}
          </>
        ) : (
          <p className="text-sm">
            Sản phẩm mới được lưu ở chế độ Nháp. Sau đó hãy tạo lô và thêm ít
            nhất một mốc nhật ký có ảnh để công khai.
          </p>
        )}
        <button>{product ? "Lưu sản phẩm" : "Lưu bản nháp"}</button>
      </fieldset>
      <p role="status">{message}</p>
    </ValidForm>
  );
}
function BatchForm({ productId }: { productId: string }) {
  const { busy, message, send } = useSend();
  return (
    <ValidForm
      check={(form) =>
        schemaErrors(batchRules, {
          quantity: Number(new FormData(form).get("quantity")),
        })
      }
      onSubmit={submit(async (form) => {
        const quantity = Number(new FormData(form).get("quantity"));
        if (
          await send(`/api/v1/products/${productId}/batches`, "POST", {
            quantity,
          })
        )
          form.reset();
      })}
    >
      <fieldset disabled={busy}>
        <legend>Lô sản xuất mới</legend>
        <label>
          Số sản phẩm trong lô
          <input
            name="quantity"
            type="number"
            required
            min={1}
            max={1000000}
            step={1}
          />
          <FieldError name="quantity" />
        </label>
        <button>Tạo lô</button>
      </fieldset>
      <p role="status">{message}</p>
    </ValidForm>
  );
}
// The QR can be printed for a draft, but its page shows nothing until it is public.
export function DraftQrWarning({ published }: { published: boolean }) {
  if (published) return null;
  return (
    <p className="mt-2 mb-0 basis-full border-l-4 border-[#b5651d] bg-[#fff4e5] px-3 py-2 text-[#5a3a12]">
      Sản phẩm đang ở chế độ Nháp: quét mã QR chỉ thấy báo tem hợp lệ nhưng chưa
      có thông tin, cho đến khi bạn bật &quot;Công khai trên trang triển
      lãm&quot;.
    </p>
  );
}
// One QR per batch: every product in the batch carries the same label.
function BatchQr({ batch, published }: { batch: Batch; published: boolean }) {
  const { busy, message, send } = useSend();
  const code = encodeURIComponent(batch.code);
  const qr = `/api/v1/batches/${code}/qr?format=`;
  if (!batch.qrIssuedAt)
    return (
      <p>
        <button
          type="button"
          disabled={busy}
          onClick={() => send(`/api/v1/batches/${code}/qr`, "POST", {})}
        >
          Phát hành mã QR
        </button>{" "}
        <span role="status">{message}</span>
      </p>
    );
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Image
        unoptimized
        width={128}
        height={128}
        src={qr + "png"}
        alt={"Mã QR truy xuất lô " + batch.code}
      />
      <p>
        Phát hành ngày {vnDate(batch.qrIssuedAt)}
        <br />
        <a href={qr + "png"} download>
          Tải PNG
        </a>{" "}
        ·{" "}
        <a href={qr + "svg"} download>
          Tải SVG để in
        </a>{" "}
        · <Link href={batch.tracePath}>Trang truy xuất</Link>
      </p>
      <DraftQrWarning published={published} />
    </div>
  );
}
function LogForm({ code, log }: { code: string; log?: Log }) {
  const [images, setImages] = useState(log?.images ?? []);
  const [time, setTime] = useState(log ? toInput(log.occurredAt) : "");
  const { busy, message, send } = useSend();
  const base = `/api/v1/batches/${encodeURIComponent(code)}/logs`;
  return (
    <ValidForm
      check={(form) => {
        const f = new FormData(form);
        return schemaErrors(productionLog, {
          occurredAt: fromInput(f.get("occurredAt")),
          title: f.get("title"),
          images,
        });
      }}
      onSubmit={submit(async (form) => {
        const f = new FormData(form);
        const ok = await send(
          log ? base + "/" + log.id : base,
          log ? "PUT" : "POST",
          {
            occurredAt: fromInput(f.get("occurredAt")),
            title: f.get("title"),
            images,
            seen: log && {
              occurredAt: log.occurredAt,
              title: log.title,
              images: log.images,
            },
          },
        );
        if (ok && !log) {
          form.reset();
          setTime("");
          setImages([]);
        }
      })}
    >
      <fieldset disabled={busy}>
        <legend>{log ? "Sửa mốc chế tác" : "Mốc chế tác mới"}</legend>
        <label>
          Thời điểm (giờ Việt Nam)
          <DateInput
            name="occurredAt"
            type="datetime-local"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <FieldError name="occurredAt" />
        </label>
        <label>
          Công đoạn
          <input
            name="title"
            required
            minLength={2}
            maxLength={120}
            list="production-steps"
            defaultValue={log?.title}
          />
          <FieldError name="title" />
        </label>
        <ImagePicker
          label="Ảnh minh chứng"
          purpose="production-log"
          max={12}
          urls={images}
          onChange={setImages}
        />
        <button>{log ? "Lưu mốc" : "Thêm mốc"}</button>
      </fieldset>
      <p role="status">{message}</p>
    </ValidForm>
  );
}
export function ProductManager({
  products,
  canCreate = true,
}: {
  products: Product[];
  canCreate?: boolean;
}) {
  return (
    <section aria-labelledby="products-heading">
      <h1 id="products-heading">Sản phẩm &amp; nhật ký</h1>
      <p className="text-sm text-brand">
        Quản lý sản phẩm, lô sản xuất và các mốc chế tác của xưởng.
      </p>
      <datalist id="production-steps">
        {steps.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {canCreate && (
        <details className="my-5 rounded-xl border border-clay p-4">
          <summary className="rounded-lg bg-brand px-4 text-white">
            Thêm sản phẩm
          </summary>
          <ProductForm />
        </details>
      )}
      {!products.length && <p>Xưởng chưa có sản phẩm nào.</p>}
      {products.map((p) => (
        <details
          key={p.id}
          className="my-4 rounded-xl border border-clay/40 bg-white px-4 py-3"
        >
          <summary>
            {p.name} · {p.published ? "Công khai" : "Nháp"} · {p.batches.length}{" "}
            lô
          </summary>
          {p.published && (
            <Link href={"/products/" + p.id}>Xem trang sản phẩm</Link>
          )}
          <ProductForm product={p} />
          <BatchForm productId={p.id} />
          {p.batches.map((b) => (
            <section
              key={b.code}
              className="my-4 rounded-xl border border-clay/30 bg-peach/30 px-4 py-3"
            >
              <h3>
                Lô {b.code} · {b.quantity} sản phẩm
              </h3>
              <BatchQr batch={b} published={p.published} />
              <ol>
                {b.logs.map((l) => (
                  <li key={l.id}>
                    <details>
                      <summary>
                        {vnDate(l.occurredAt)} · {l.title} · {l.images.length}{" "}
                        ảnh
                      </summary>
                      <LogForm code={b.code} log={l} />
                    </details>
                  </li>
                ))}
              </ol>
              <details>
                <summary>Thêm mốc chế tác</summary>
                <LogForm code={b.code} />
              </details>
            </section>
          ))}
        </details>
      ))}
    </section>
  );
}

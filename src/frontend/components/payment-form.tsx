"use client";
// A26: a payment screen that only looks like one. Every method ends in the same
// simulated `pay` action; no real bank or wallet is named anywhere.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorText } from "@/frontend/lib/form-errors";
import { Money } from "./money";
const methods = [
  { value: "qr", label: "Quét mã QR" },
  { value: "transfer", label: "Chuyển khoản" },
  { value: "wallet", label: "Ví điện tử" },
] as const;
export function PaymentForm({
  id,
  version,
  code,
  amount,
  qr,
  detail,
}: {
  id: string;
  version: number;
  code: string;
  amount: string;
  qr: string;
  detail: string;
}) {
  const router = useRouter();
  const [method, setMethod] = useState<(typeof methods)[number]["value"]>("qr");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function pay() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/quotes/" + encodeURIComponent(id), {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "pay", version }),
      });
      if (r.ok) return router.push(detail);
      setMessage((await r.json()).message);
      if (r.status === 409) router.refresh();
    } catch (error) {
      setMessage(errorText(error, "Không thể kết nối. Hãy tải lại trang."));
    }
    setBusy(false);
  }
  return (
    <form
      className="my-5 max-w-none"
      onSubmit={(e) => {
        e.preventDefault();
        void pay();
      }}
    >
      <fieldset disabled={busy}>
        <legend>Chọn cách trả</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {methods.map((m) => (
            <label
              key={m.value}
              className={
                "m-0 flex cursor-pointer items-center gap-2 rounded-lg border-2 p-3 " +
                (method === m.value ? "border-brand bg-peach" : "border-line")
              }
            >
              <input
                type="radio"
                name="method"
                value={m.value}
                checked={method === m.value}
                onChange={() => setMethod(m.value)}
                className="w-auto!"
              />
              {m.label}
            </label>
          ))}
        </div>
        <div className="my-4 rounded-lg bg-white p-4 text-center">
          {method === "qr" ? (
            <>
              {/* A data URL made on the server: nothing for next/image to optimise. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qr}
                alt={`Mã QR mô phỏng của đơn ${code}`}
                width={240}
                height={240}
                className="mx-auto"
              />
              <p>Mã QR chỉ chứa chữ mô phỏng, mã đơn và số tiền.</p>
            </>
          ) : (
            <p>
              {method === "transfer"
                ? "Chuyển khoản tới tài khoản mô phỏng của vCraft"
                : "Thanh toán bằng ví điện tử mô phỏng của vCraft"}
              , nội dung <strong>{code}</strong>, số tiền{" "}
              <strong>
                <Money value={amount} />
              </strong>
              .
            </p>
          )}
        </div>
        <button className="w-full" aria-busy={busy || undefined}>
          {busy ? (
            "Đang ghi nhận…"
          ) : (
            <>
              Tôi đã thanh toán{" "}
              <span className="whitespace-nowrap">(mô phỏng)</span>
            </>
          )}
        </button>
      </fieldset>
      <p role="alert">{message}</p>
    </form>
  );
}

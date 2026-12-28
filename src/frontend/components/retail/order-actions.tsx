"use client";
// What a customer or a workshop may do next with a retail order.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/frontend/components/confirm-button";
import {
  PendingButton,
  PendingProvider,
} from "@/frontend/components/pending-button";
import { errorText } from "@/frontend/lib/form-errors";
import type { RetailOrderView } from "@/backend/services/retail";

export function RetailActions({
  id,
  code,
  state,
  buyer,
}: {
  id: string;
  code: string;
  state: RetailOrderView["state"];
  buyer: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, refresh] = useTransition();
  const [message, setMessage] = useState("");
  const reason = useRef<HTMLTextAreaElement>(null);
  async function run(body: Record<string, unknown>) {
    if (busy || pending) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/retail-orders/" + id, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await r.json();
      setMessage(result.message);
      if (r.ok || r.status === 409)
        refresh(() => {
          // The "just ordered" line belongs to the address; drop it from there.
          const url = new URL(location.href);
          if (url.searchParams.has("placed")) {
            url.searchParams.delete("placed");
            router.replace(url.pathname + url.search, { scroll: false });
          }
          router.refresh();
        });
    } catch (error) {
      setMessage(errorText(error, "Không thể lưu."));
    } finally {
      setBusy(false);
    }
  }
  const step = (action: string, label: string) => (
    <PendingButton
      type="button"
      className="min-h-11"
      pendingLabel="Đang lưu…"
      disabled={busy || pending}
      onClick={() => run({ action })}
    >
      {label}
    </PendingButton>
  );
  return (
    <PendingProvider busy={busy || pending}>
      <div className="flex flex-wrap gap-3 empty:hidden">
        {buyer && state === "SHIPPING" && step("receive", "Đã nhận hàng")}
        {buyer && state === "PLACED" && (
          <ConfirmButton
            label="Hủy đơn"
            pendingLabel="Đang hủy…"
            title={`Hủy đơn ${code}?`}
            confirm="Hủy đơn"
            className="secondary min-h-11"
            onConfirm={() => run({ action: "cancel" })}
          >
            <p>Xưởng sẽ thấy đơn đã hủy. Không hoàn tác được.</p>
          </ConfirmButton>
        )}
        {!buyer && state === "PLACED" && (
          <>
            {step("ship", "Đã gửi hàng")}
            <ConfirmButton
              label="Từ chối đơn"
              pendingLabel="Đang lưu…"
              title={`Từ chối đơn ${code}?`}
              confirm="Từ chối đơn"
              className="secondary min-h-11"
              onConfirm={() =>
                run({ action: "reject", reason: reason.current?.value ?? "" })
              }
            >
              <label>
                Lý do (người mua sẽ đọc được)
                <textarea ref={reason} maxLength={500} />
              </label>
            </ConfirmButton>
          </>
        )}
      </div>
      <p role="status" className="my-1 text-sm font-semibold empty:m-0">
        {message}
      </p>
    </PendingProvider>
  );
}

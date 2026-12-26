"use client";
// C: the admin releases or refunds held money, always with a reason.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ValidForm } from "./valid-form";

export function SettleHold({
  id,
  release,
  refund,
  seen,
}: {
  id: string;
  release: boolean;
  refund: boolean;
  // Sent back so a decision made on an outdated page is refused.
  seen: { deliveredQuantity: number; disputed: boolean };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [stale, setStale] = useState(false);
  async function send(action: string, reason: string) {
    setBusy(true);
    setMessage("");
    setStale(false);
    try {
      const r = await fetch("/api/v1/admin/payments/" + id, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, reason, seen }),
      });
      setMessage((await r.json()).message);
      // A refusal stays on screen until the admin reloads.
      if (r.ok) router.refresh();
      else setStale(r.status === 409);
    } catch {
      setMessage("Không thể kết nối. Hãy tải lại để kiểm tra trạng thái.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ValidForm
      onSubmit={(e) => {
        e.preventDefault();
        const button = (e.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement;
        const data = new FormData(e.currentTarget);
        void send(button.value, String(data.get("reason")));
      }}
    >
      <fieldset disabled={busy}>
        <label>
          Lý do (người mua và xưởng đều đọc được)
          <textarea name="reason" required minLength={5} maxLength={1000} />
        </label>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          {release && (
            <button name="action" value="release">
              Giải ngân cho xưởng
            </button>
          )}
          {refund && (
            <button name="action" value="refund" className="secondary">
              Hoàn tiền cho người mua
            </button>
          )}
        </div>
      </fieldset>
      <p role="status">{message}</p>
      {stale && (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setMessage("");
            setStale(false);
            router.refresh();
          }}
        >
          Tải lại
        </button>
      )}
    </ValidForm>
  );
}

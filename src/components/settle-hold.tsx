"use client";
// C: the admin releases or refunds held money, always with a reason.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ValidForm } from "./valid-form";

export function SettleHold({
  id,
  release,
  refund,
}: {
  id: string;
  release: boolean;
  refund: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send(action: string, reason: string) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/admin/payments/" + id, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      setMessage((await r.json()).message);
      if (r.ok || r.status === 409) router.refresh();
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
        {release && (
          <button name="action" value="release">
            Giải ngân cho xưởng
          </button>
        )}{" "}
        {refund && (
          <button name="action" value="refund" className="secondary">
            Hoàn tiền cho người mua
          </button>
        )}
      </fieldset>
      <p role="status">{message}</p>
    </ValidForm>
  );
}

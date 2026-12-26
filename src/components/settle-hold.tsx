"use client";
// C: the admin releases or refunds held money, always with a reason.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Money } from "./money";
import { PendingButton, PendingProvider } from "./pending-button";
import { ValidForm } from "./valid-form";

export function SettleHold({
  id,
  release,
  refund,
  seen,
  amount,
  workshop,
  buyer,
}: {
  id: string;
  release: boolean;
  refund: boolean;
  amount: string;
  workshop: string;
  buyer: string;
  // Sent back so a decision made on an outdated page is refused.
  seen: { deliveredQuantity: number; disputed: boolean };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [stale, setStale] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  // The decision waiting for the second click, with what the page showed then.
  const [asked, setAsked] = useState<{
    action: string;
    reason: string;
    seen: typeof seen;
  }>();
  const title =
    asked?.action === "refund"
      ? "Hoàn tiền cho người mua?"
      : "Giải ngân cho xưởng?";
  async function send({ action, reason, seen }: NonNullable<typeof asked>) {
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
    <PendingProvider busy={busy}>
      <ValidForm
        onSubmit={(e) => {
          e.preventDefault();
          const button = (e.nativeEvent as SubmitEvent)
            .submitter as HTMLButtonElement;
          const data = new FormData(e.currentTarget);
          setAsked({
            action: button.value,
            reason: String(data.get("reason")),
            seen,
          });
          dialog.current?.showModal();
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Lý do (người mua và xưởng đều đọc được)
            <textarea name="reason" required minLength={5} maxLength={1000} />
          </label>
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            {release && (
              <PendingButton
                name="action"
                value="release"
                pendingLabel="Đang giải ngân…"
              >
                Giải ngân cho xưởng
              </PendingButton>
            )}
            {refund && (
              <PendingButton
                name="action"
                value="refund"
                className="secondary"
                pendingLabel="Đang hoàn tiền…"
              >
                Hoàn tiền cho người mua
              </PendingButton>
            )}
          </div>
        </fieldset>
        <dialog ref={dialog} aria-label={title} className="m-auto p-5">
          <h2 className="text-xl">{title}</h2>
          <p>
            <strong>
              <Money value={amount} />
            </strong>{" "}
            (mô phỏng){" "}
            {asked?.action === "refund"
              ? `sẽ được hoàn cho người mua ${buyer}.`
              : `sẽ được giải ngân cho xưởng ${workshop}.`}{" "}
            Không hoàn tác được.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                if (asked) void send(asked);
              }}
            >
              {asked?.action === "refund"
                ? "Xác nhận hoàn tiền"
                : "Xác nhận giải ngân"}
            </button>
            <button
              type="button"
              className="secondary"
              autoFocus
              onClick={() => dialog.current?.close()}
            >
              Quay lại
            </button>
          </div>
        </dialog>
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
    </PendingProvider>
  );
}

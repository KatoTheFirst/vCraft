"use client";
// A31: the admin asks more approved workshops to bid; the buyer still chooses.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorText } from "@/frontend/lib/form-errors";
import { PendingButton, PendingProvider } from "./pending-button";
export function InviteWorkshops({
  id,
  code,
  workshops,
}: {
  id: string;
  code: string;
  workshops: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function invite(form: HTMLFormElement) {
    const artisanIds = new FormData(form).getAll("artisan");
    if (!artisanIds.length) return setMessage("Hãy chọn ít nhất một xưởng.");
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/v1/admin/quotes/${id}/invitations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ artisanIds }),
      });
      setMessage((await r.json()).message);
      if (r.ok || r.status === 409) router.refresh();
    } catch (error) {
      setMessage(errorText(error, "Không thể kết nối."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <PendingProvider busy={busy}>
      <details>
        <summary>Mời thêm xưởng chào giá</summary>
        {workshops.length ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void invite(e.currentTarget);
            }}
          >
            <fieldset disabled={busy}>
              <legend>Xưởng chưa được mời vào {code}</legend>
              <div className="max-h-60 overflow-y-auto">
                {workshops.map((w) => (
                  <label
                    key={w.id}
                    className="m-0 flex items-center gap-2 py-1"
                  >
                    <input
                      type="checkbox"
                      name="artisan"
                      value={w.id}
                      className="w-auto!"
                    />
                    {w.name}
                  </label>
                ))}
              </div>
              <PendingButton pendingLabel="Đang mời…">
                Mời vào chào giá
              </PendingButton>
            </fieldset>
          </form>
        ) : (
          <p>Mọi xưởng đang nhận đơn đều đã được mời.</p>
        )}
        <p role="status">{message}</p>
      </details>
    </PendingProvider>
  );
}

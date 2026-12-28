"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { errorText } from "@/frontend/lib/form-errors";
import { PendingProvider } from "./pending-button";
import { QuoteDetail } from "./quote-detail";
import {
  QuoteDraftForm,
  type DraftData,
  type DraftPrefill,
} from "./quote-draft-form";
import { statusLabel, type Quote } from "./quote-status";
type Saved = { id: string; version: number };
export function QuoteBoard({
  items,
  buyer,
  openId,
  prefill,
  takesOrders = true,
}: {
  items: Quote[];
  buyer: boolean;
  openId?: string;
  // Coming from a product or workshop page: open the new-request form, filled in.
  prefill?: DraftPrefill | null;
  // The signed-in workshop's own level; a restricted one cannot bid.
  takesOrders?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [pending, refresh] = useTransition(),
    [messages, setMessages] = useState<Record<string, string>>({});
  // A saved request empties the new-request form.
  const [saves, setSaves] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(openId ?? null);
  const say = (key: string, message: string) =>
    setMessages((previous) => ({ ...previous, [key]: message }));
  async function request(method: string, id?: string, body?: unknown) {
    const r = await fetch(
      "/api/v1/quotes" + (id ? "/" + encodeURIComponent(id) : ""),
      {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    const result = await r.json();
    return {
      ok: r.ok,
      status: r.status,
      message: result.message as string,
      data: result.data as Saved,
    };
  }
  // One change at a time; `key` is where its message shows.
  async function change(
    key: string,
    action: () => Promise<{ ok: boolean; status: number }>,
  ) {
    if (busy || pending) return false;
    setBusy(true);
    say(key, "");
    try {
      const r = await action();
      if (r.ok || r.status === 409) refresh(() => router.refresh());
      return r.ok;
    } catch (error) {
      say(key, errorText(error, "Không thể lưu."));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const run = (q: Quote, data: Record<string, unknown>) =>
    change(q.id, async () => {
      const r = await request("PATCH", q.id, { ...data, version: q.version });
      say(q.id, r.message);
      return r;
    });
  // Saving comes first, so a request that cannot be sent is still kept as a draft.
  const saveDraft = (data: DraftData, send: boolean, q?: Quote) =>
    change(q?.id ?? "new", async () => {
      const saved = q
        ? await request("PATCH", q.id, {
            ...data,
            action: "edit",
            version: q.version,
          })
        : await request("POST", undefined, data);
      if (saved.ok && !q) setSaves((n) => n + 1);
      if (!saved.ok || !send) {
        say(q?.id ?? "new", saved.ok ? "Đã lưu bản nháp." : saved.message);
        return saved;
      }
      const { id, version } = saved.data;
      setExpanded(id);
      const sent = await request("PATCH", id, {
        action: "send",
        version,
      }).catch(() => ({ ok: false, message: "Không thể kết nối." }));
      say(
        q?.id ?? "new",
        sent.ok
          ? "Đã gửi yêu cầu."
          : `Đã lưu bản nháp nhưng chưa gửi được: ${sent.message}`,
      );
      return saved;
    });
  const deleteDraft = (q: Quote) =>
    change("new", async () => {
      const r = await request("DELETE", q.id);
      say("new", r.message);
      return r;
    });
  return (
    <PendingProvider busy={busy || pending}>
      {/* On a phone the frame goes, so the orders get its room. */}
      <fieldset
        disabled={busy || pending}
        data-quotes
        className="max-sm:border-0! max-sm:p-0!"
      >
        <legend className="max-sm:sr-only">
          {buyer ? "Mua sỉ" : "Chào giá và tiến độ"}
        </legend>
        {buyer && !openId && (
          <>
            <details open={!!prefill}>
              <summary>Tạo yêu cầu mua sỉ</summary>
              <QuoteDraftForm
                key={saves}
                prefill={prefill ?? undefined}
                onSave={saveDraft}
              />
            </details>
          </>
        )}
        {buyer && <p role="status">{messages.new}</p>}
        {!items.length && (
          <p>
            {buyer
              ? "Bạn chưa có yêu cầu trên trang này."
              : "Chưa có yêu cầu trên trang này."}
          </p>
        )}
        {items.map((q) => (
          <article
            key={q.id}
            className="my-2 rounded-xl border border-clay/30 bg-peach/20 px-4 max-sm:px-3"
          >
            <h2 className="m-0! text-base!">
              <button
                type="button"
                aria-expanded={expanded === q.id}
                aria-controls={`quote-${q.id}`}
                onClick={() => setExpanded(expanded === q.id ? null : q.id)}
                className="flex w-full items-center gap-3 bg-transparent! px-0! py-3! text-left text-brand!"
              >
                {/* On a phone the status goes under the title (B46). */}
                <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <span className="shrink-0 font-bold">{q.code}</span>
                  <span className="min-w-0 flex-1 font-semibold break-words line-clamp-3 sm:line-clamp-2">
                    {q.description}
                  </span>
                  <span className="self-start rounded-full border border-clay/40 bg-white px-3 py-1 text-xs sm:shrink-0 sm:self-center sm:whitespace-nowrap">
                    {statusLabel(q, buyer)}
                  </span>
                </span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={`shrink-0 transition-transform ${expanded === q.id ? "rotate-180" : ""}`}
                />
              </button>
            </h2>
            <div
              id={`quote-${q.id}`}
              hidden={expanded !== q.id}
              className="border-t border-clay/30 pt-3 pb-5"
            >
              <QuoteDetail
                q={q}
                buyer={buyer}
                takesOrders={takesOrders}
                message={messages[q.id]}
                actions={{
                  run: (data) => run(q, data),
                  saveDraft: (data, send) => saveDraft(data, send, q),
                  deleteDraft: () => deleteDraft(q),
                }}
              />
            </div>
          </article>
        ))}
      </fieldset>
    </PendingProvider>
  );
}

"use client";
import { errorText } from "@/frontend/lib/form-errors";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Approval } from "@prisma/client";
import type { listWorkshops } from "@/backend/services/moderation";
import { transitions } from "@/shared/validations/moderation";
import { dateVN, statusLabel } from "@/shared/lib/review-format";
type Row = Awaited<ReturnType<typeof listWorkshops>>["items"][number];
// Rows fetched again from the API carry ISO strings instead of Dates.
type Workshop = Omit<Row, "createdAt" | "reviewedAt"> & {
  createdAt: Date | string;
  reviewedAt: Date | string | null;
};
const actions: Record<
  Approval,
  // reason: asks for a note in the dialog; destructive: red button.
  { to: Approval; label: string; reason?: boolean; destructive?: boolean }[]
> = {
  PENDING: [
    { to: "APPROVED", label: "Duyệt" },
    { to: "REJECTED", label: "Từ chối", reason: true, destructive: true },
  ],
  APPROVED: [
    { to: "RESTRICTED", label: "Ngừng nhận đơn", reason: true },
    { to: "SUSPENDED", label: "Khóa", reason: true, destructive: true },
    { to: "BANNED", label: "Cấm", reason: true, destructive: true },
  ],
  RESTRICTED: [
    { to: "APPROVED", label: "Nhận đơn lại" },
    { to: "SUSPENDED", label: "Khóa", reason: true, destructive: true },
    { to: "BANNED", label: "Cấm", reason: true, destructive: true },
  ],
  SUSPENDED: [
    { to: "APPROVED", label: "Mở khóa" },
    { to: "RESTRICTED", label: "Ngừng nhận đơn", reason: true },
    { to: "BANNED", label: "Cấm", reason: true, destructive: true },
  ],
  BANNED: [],
  REJECTED: [{ to: "PENDING", label: "Mở lại hồ sơ", reason: true }],
};
const consequence: Partial<Record<Approval, string>> = {
  RESTRICTED:
    "Xưởng không nhận đơn mới, không chào giá và không đăng sản phẩm mới. Đơn đang làm vẫn tiếp tục; trang công khai vẫn hiện kèm dòng “Xưởng hiện không nhận đơn”.",
  SUSPENDED:
    "Tạm khóa để điều tra: xưởng mất quyền đăng bán, chào giá, trang công khai bị ẩn ngay và đơn đang làm đứng yên.",
  BANNED:
    "Cấm vĩnh viễn, không mở lại được: trang công khai bị ẩn, xưởng không làm tiếp được đơn nào.",
  REJECTED: "Hồ sơ sẽ bị từ chối và nghệ nhân không thể hoạt động.",
  PENDING:
    "Hồ sơ quay lại trạng thái chờ duyệt để nghệ nhân bổ sung, rồi được duyệt lại.",
};
// One line that is always under the button; the full text is its tooltip.
const summary: Partial<Record<Approval, string>> = {
  RESTRICTED: "Không nhận đơn mới, đơn đang làm vẫn chạy tiếp.",
  SUSPENDED: "Tạm khóa để điều tra, ẩn trang công khai.",
  BANNED: "Vĩnh viễn, hoàn tiền phần hàng chưa giao.",
};
// Đ-3: suspending stalls these orders until the workshop is reinstated.
export function OpenOrdersWarning({ count }: { count: number }) {
  if (!count) return null;
  return (
    <p className="warning">
      Xưởng đang có {count} đơn sỉ dở dang (đã chốt hoặc đang sản xuất).
    </p>
  );
}
// What locking or banning does to the retail orders the workshop still has.
export function RetailOrdersWarning({
  to,
  placed,
  shipping,
}: {
  to: Approval;
  placed: number;
  shipping: number;
}) {
  if (to !== "SUSPENDED" && to !== "BANNED") return null;
  if (!placed && !shipping) return <p>Không có đơn mua lẻ dở dang.</p>;
  return (
    <p className="warning">
      {to === "BANNED"
        ? `Đơn mua lẻ: ${placed} đơn chưa gửi sẽ tự hủy; ${shipping} đơn đang giao vẫn giữ, người mua vẫn xác nhận nhận hàng được.`
        : `Đơn mua lẻ: không đơn nào tự hủy. ${placed} đơn chưa gửi đứng yên, xưởng không gửi hay từ chối được cho tới khi mở khóa (người mua vẫn hủy được); ${shipping} đơn đang giao, người mua vẫn xác nhận nhận hàng được.`}
    </p>
  );
}
export function ReviewActions({
  workshop,
  onReviewed,
}: {
  workshop: Workshop;
  onReviewed: (w: Workshop) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<(typeof actions)[Approval][number]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send(to: Approval, reviewNote?: string, confirmName?: string) {
    setBusy(true);
    setMessage("Đang lưu…");
    try {
      const r = await fetch("/api/v1/admin/workshops/" + workshop.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approval: to,
          version: workshop.version,
          reviewNote,
          confirmName,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      dialog.current?.close();
      setMessage("Đã cập nhật: " + statusLabel[to] + ".");
      onReviewed(result.data);
    } catch (err) {
      setMessage(errorText(err, "Không thể kết nối."));
    } finally {
      setBusy(false);
    }
  }
  const available = actions[workshop.approval].filter((a) =>
    transitions[workshop.approval].includes(a.to),
  );
  return (
    <div className="review-actions items-start!">
      {available.map((a) => {
        const note = `note-${a.to}-${workshop.id}`;
        return (
          <div key={a.to} className="group relative w-full sm:w-52">
            <button
              type="button"
              disabled={busy}
              className={`w-full ${a.destructive ? "danger" : ""}`}
              aria-describedby={summary[a.to] && note}
              onClick={() => {
                if (!a.reason) return send(a.to);
                setPending(a);
                setMessage("");
                dialog.current?.showModal();
              }}
            >
              {a.label}
            </button>
            {summary[a.to] && (
              <>
                <p className="mt-1 mb-0 text-sm">{summary[a.to]}</p>
                <span
                  role="tooltip"
                  id={note}
                  className="invisible absolute inset-x-0 bottom-full z-10 mb-2 rounded-lg bg-ink p-3 text-sm text-white group-focus-within:visible group-hover:visible"
                >
                  {consequence[a.to]}
                </span>
              </>
            )}
          </div>
        );
      })}
      <span role="status" aria-live="polite">
        {message}
      </span>
      <dialog
        ref={dialog}
        aria-labelledby={"review-title-" + workshop.id}
        onClose={() => setPending(undefined)}
      >
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const typed = data.get("confirmName");
            if (pending)
              send(
                pending.to,
                String(data.get("reviewNote") ?? ""),
                typed === null ? undefined : String(typed),
              );
          }}
        >
          <h2 id={"review-title-" + workshop.id}>
            {pending?.label} xưởng “{workshop.name}”?
          </h2>
          <p>{pending && consequence[pending.to]}</p>
          {pending &&
            ["RESTRICTED", "SUSPENDED", "BANNED"].includes(pending.to) && (
              <>
                <OpenOrdersWarning count={workshop.openOrders} />
                {!workshop.openOrders && <p>Không có đơn sỉ dở dang.</p>}
                <RetailOrdersWarning
                  to={pending.to}
                  placed={workshop.retailPlaced}
                  shipping={workshop.retailShipping}
                />
              </>
            )}
          <label>
            Lý do (bắt buộc, gửi kèm quyết định)
            <textarea
              name="reviewNote"
              required
              minLength={5}
              maxLength={1000}
            />
          </label>
          {pending?.to === "BANNED" && (
            <label>
              Gõ lại tên xưởng “{workshop.name}” để xác nhận
              <input name="confirmName" required autoComplete="off" />
            </label>
          )}
          <p role="status" aria-live="polite">
            {message}
          </p>
          <div className="review-actions">
            <button
              type="submit"
              className={pending?.destructive ? "danger" : undefined}
              disabled={busy}
            >
              {busy ? "Đang lưu…" : "Xác nhận " + pending?.label.toLowerCase()}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => dialog.current?.close()}
            >
              Hủy
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
export function WorkshopReviewList({ items }: { items: Workshop[] }) {
  const rows = items;
  if (!rows.length)
    return <p className="empty">Không có hồ sơ nào khớp bộ lọc.</p>;
  return (
    <div className="table-wrap">
      <table className="review-table">
        <thead>
          <tr>
            <th scope="col">Xưởng</th>
            <th scope="col">Chủ hộ</th>
            <th scope="col">Đăng ký</th>
            <th scope="col">Chứng nhận</th>
            <th scope="col">Trạng thái</th>
            <th scope="col">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id}>
              <td data-label="Xưởng">
                <Link href={"/admin/workshops/" + w.id}>{w.name}</Link>
              </td>
              <td data-label="Chủ hộ">
                {w.user.name}
                <br />
                <small>
                  {/* Break at dots and before "@", never inside a word. */}
                  {w.user.email.split(/(?=[.@])/).map((part, i) => (
                    <span key={i}>
                      {i > 0 && <wbr />}
                      {part}
                    </span>
                  ))}
                  {w.user.phone && " · " + w.user.phone}
                </small>
              </td>
              <td data-label="Đăng ký" className="md:whitespace-nowrap">
                {dateVN(w.createdAt)}
              </td>
              <td data-label="Chứng nhận" className="num">
                {w.certificates.length}
              </td>
              <td data-label="Trạng thái">
                <span className={"badge " + w.approval.toLowerCase()}>
                  {statusLabel[w.approval]}
                </span>
              </td>
              <td data-label="Thao tác">
                <Link
                  className="inline-block min-h-11 rounded-lg border border-clay px-3 py-2 text-sm whitespace-nowrap no-underline"
                  href={"/admin/workshops/" + w.id}
                >
                  Xem hồ sơ
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
// Detail page: same actions, and the shown decision follows the latest result.
export function ReviewPanel({ workshop }: { workshop: Workshop }) {
  const [current, setCurrent] = useState(workshop);
  const router = useRouter();
  return (
    <section aria-labelledby="decision-heading" className="card">
      <h2 id="decision-heading">Quyết định kiểm duyệt</h2>
      <p>
        Trạng thái:{" "}
        <span className={"badge " + current.approval.toLowerCase()}>
          {statusLabel[current.approval]}
        </span>
      </p>
      <p>
        Lần duyệt gần nhất: {dateVN(current.reviewedAt)}
        {current.reviewedBy && <> bởi {current.reviewedBy.name}</>}
        {current.reviewNote && <> · Lý do: {current.reviewNote}</>}
      </p>
      <OpenOrdersWarning count={current.openOrders} />
      {current.approval === "RESTRICTED" && !current.openOrders && (
        <p>
          <strong>Đã hết đơn dở dang.</strong> Ban quản lý quyết định mở nhận
          đơn lại hoặc chuyển mức nặng hơn.
        </p>
      )}
      <ReviewActions
        workshop={current}
        onReviewed={(w) => {
          setCurrent(w);
          // The history below is rendered on the server.
          router.refresh();
        }}
      />
    </section>
  );
}

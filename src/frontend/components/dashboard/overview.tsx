"use client";
import { errorText } from "@/frontend/lib/form-errors";
import Link from "next/link";
import { useState } from "react";
import { Money } from "@/frontend/components/money";
import { formatDateTime } from "@/shared/lib/format";
import type { AdminStats } from "@/backend/services/stats";
import { BarChart } from "./bar-chart";
export function AdminOverview({ initial }: { initial: AdminStats }) {
  const [stats, setStats] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function refresh() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/v1/admin/stats", { cache: "no-store" });
      const result = await r.json();
      if (!r.ok) throw new Error(result.message);
      setStats(result.data);
    } catch (err) {
      setError(errorText(err, "Không thể kết nối."));
    } finally {
      setBusy(false);
    }
  }
  const metrics = [
    ["Hộ nghệ nhân đang hoạt động", stats.activeWorkshops, "Xưởng đã duyệt"],
    ["Lô đã cấp mã QR", stats.qrBatches, "Tính từ trước đến nay"],
    ["Tài khoản nghệ nhân", stats.artisans, "Mọi trạng thái đăng ký"],
    ["Khách hàng đăng ký", stats.buyers, "Tài khoản vai trò khách hàng"],
  ] as const;
  return (
    <section>
      <h1>Tổng quan</h1>
      <p className="flex flex-wrap items-center gap-3 text-sm text-brand">
        Số liệu lúc {formatDateTime(stats.generatedAt)}
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={refresh}
        >
          {busy ? "Đang tải…" : "Làm mới số liệu"}
        </button>
        {error && <span role="alert">{error}</span>}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {metrics.map(([label, value, note]) => (
          <section
            key={label}
            aria-label={label}
            className="rounded-xl border border-clay/30 bg-peach/20 p-4"
          >
            <h2 className="mt-0 text-base!">{label}</h2>
            <p className="my-2 text-3xl font-bold text-brand">
              {value.toLocaleString("vi-VN")}
            </p>
            <p className="mb-0 text-xs">{note}</p>
          </section>
        ))}
      </div>
      <Link
        href="/admin/workshops"
        className="my-5 block rounded-lg bg-peach p-4 font-semibold no-underline"
      >
        {stats.pending} hồ sơ đang chờ duyệt →
      </Link>
      <section aria-label="Tiền mô phỏng">
        <h2>Tiền mô phỏng</h2>
        <p>
          Đã giải ngân (doanh thu){" "}
          <strong>
            <Money value={stats.money.released} />
          </strong>{" "}
          · Đang giữ{" "}
          <strong>
            <Money value={stats.money.held} />
          </strong>{" "}
          · Đã hoàn, không tính doanh thu{" "}
          <strong>
            <Money value={stats.money.refunded} />
          </strong>
        </p>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <BarChart
          title="Đơn báo giá mua sỉ theo tình trạng"
          unit="đơn"
          bars={stats.quotes}
        />
        <BarChart
          title="Hộ nghệ nhân theo trạng thái"
          unit="hộ"
          bars={stats.workshops}
        />
        <BarChart
          title="Lô được cấp QR trong 6 tháng"
          unit="lô"
          bars={stats.qrByMonth}
        />
      </div>
    </section>
  );
}

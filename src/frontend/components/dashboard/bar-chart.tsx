"use client";
import { useState } from "react";
export type Bar = { key: string; label: string; value: number };
const ROW = 34;
const WIDTH = 310;
// Room for a character of a label, and for the number after the longest bar.
const CHARACTER = 8;
const NUMBER = 46;
// One series, one hue: every bar is labelled with its value, hover or focus
// repeats it in words, and the same numbers are in the table.
export function BarChart({
  title,
  unit,
  bars,
}: {
  title: string;
  unit: string;
  bars: Bar[];
}) {
  const [active, setActive] = useState<Bar>();
  // The longest label decides where the bars start, so none is covered.
  const left = 20 + CHARACTER * Math.max(...bars.map((b) => b.label.length));
  const plot = WIDTH - left - NUMBER;
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <section className="min-w-0 rounded-xl border border-clay/30 p-4">
      <h2 className="mt-0">{title}</h2>
      <svg
        viewBox={`0 0 ${WIDTH} ${bars.length * ROW}`}
        role="group"
        aria-label={title}
        className="w-full"
        onMouseLeave={() => setActive(undefined)}
      >
        {bars.map((b, i) => (
          <g
            key={b.key}
            tabIndex={0}
            role="img"
            aria-label={`${b.label}: ${b.value} ${unit}`}
            onMouseEnter={() => setActive(b)}
            onFocus={() => setActive(b)}
            onBlur={() => setActive(undefined)}
          >
            {/* The whole row is the hit target, not only the bar. */}
            <rect
              y={i * ROW}
              width={WIDTH}
              height={ROW}
              fill={active?.key === b.key ? "#f6e6df" : "transparent"}
            />
            <text x="4" y={i * ROW + 22} fontSize="14" fill="#34241f">
              {b.label}
            </text>
            <rect
              x={left}
              y={i * ROW + 9}
              width={b.value ? Math.max(4, (b.value / max) * plot) : 0}
              height="16"
              rx="4"
              fill="#754d41"
            />
            <text
              x={left + 8 + (b.value ? Math.max(4, (b.value / max) * plot) : 0)}
              y={i * ROW + 22}
              fontSize="14"
              fill="#34241f"
            >
              {b.value.toLocaleString("vi-VN")}
            </text>
          </g>
        ))}
      </svg>
      <p className="m-0 min-h-6 text-sm text-brand" aria-live="polite">
        {active
          ? `${active.label}: ${active.value.toLocaleString("vi-VN")} ${unit}`
          : "Di chuột hoặc dùng phím Tab để xem từng cột."}
      </p>
      <details>
        <summary className="text-sm text-brand">Xem bảng số liệu</summary>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">Mục</th>
              <th scope="col">Số {unit}</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.key} className="border-t border-line">
                <th scope="row" className="py-2 font-normal">
                  {b.label}
                </th>
                <td>{b.value.toLocaleString("vi-VN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

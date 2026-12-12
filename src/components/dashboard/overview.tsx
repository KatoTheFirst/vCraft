import Link from "next/link";
const mockViews = [120, 185, 154, 260, 225, 318, 290, 370, 345, 420];
const mockOnlinePeaks = [12, 18, 16, 25, 22, 31, 28, 36, 33, 40];
export function MockLabel() {
  return (
    <span className="inline-block rounded-full border border-clay bg-peach px-2 py-1 text-xs font-semibold text-brand">
      Dữ liệu minh họa
    </span>
  );
}
function Chart({
  title,
  values,
  dates,
  unit,
}: {
  title: string;
  values: number[];
  dates: string[];
  unit: string;
}) {
  const max = Math.ceil(Math.max(...values) / 10) * 10;
  const points = values
    .map((v, i) => `${40 + i * 40},${170 - (v / max) * 140}`)
    .join(" ");
  return (
    <section className="min-w-0 rounded-xl border border-clay/30 p-4">
      <h2 className="mt-0">{title}</h2>
      <MockLabel />
      <p className="text-xs text-brand">
        {dates[0]} – {dates[9]} · {unit}
      </p>
      <svg
        viewBox="0 0 430 205"
        role="img"
        aria-label={`${title}. Dữ liệu minh họa; bảng số liệu đầy đủ ở bên dưới.`}
        className="w-full"
      >
        {[0, 0.5, 1].map((fraction) => (
          <g key={fraction}>
            <line
              x1="40"
              x2="400"
              y1={170 - fraction * 140}
              y2={170 - fraction * 140}
              stroke="#d9cec3"
            />
            <text x="2" y={174 - fraction * 140} fontSize="11" fill="#754d41">
              {max * fraction}
            </text>
          </g>
        ))}
        <polyline
          points={points}
          fill="none"
          stroke="#754d41"
          strokeWidth="3"
        />
        {values.map((value, i) => (
          <circle
            key={i}
            cx={40 + i * 40}
            cy={170 - (value / max) * 140}
            r="4"
            fill="#754d41"
          />
        ))}
        <text x="40" y="195" fontSize="11" fill="#754d41">
          {dates[0]}
        </text>
        <text x="400" y="195" textAnchor="end" fontSize="11" fill="#754d41">
          {dates[9]}
        </text>
      </svg>
      <p className="m-0 text-sm">
        <span
          aria-hidden="true"
          className="mr-2 inline-block h-0.5 w-5 bg-brand align-middle"
        />
        {unit} theo ngày
      </p>
      <details>
        <summary className="text-sm text-brand">Xem bảng số liệu</summary>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{title} — dữ liệu minh họa</caption>
          <thead>
            <tr>
              <th scope="col">Ngày</th>
              <th scope="col">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {values.map((v, i) => (
              <tr key={dates[i]} className="border-t border-line">
                <th scope="row" className="py-2 font-normal">
                  {dates[i]}
                </th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
export function AdminOverview({
  counts,
  today,
}: {
  counts: { artisans: number; buyers: number; pending: number };
  today: string;
}) {
  const dates = Array.from({ length: 10 }, (_, i) => {
    const date = new Date(today + "T00:00:00+07:00");
    date.setUTCDate(date.getUTCDate() - 9 + i);
    return date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  });
  const metrics = [
    {
      label: "Đang trực tuyến",
      value: 24,
      mock: true,
      note: "Hoạt động trong 5 phút gần nhất",
    },
    {
      label: "Lượt xem hôm nay",
      value: 420,
      mock: true,
      note: "Lượt tải trang, không phải khách duy nhất",
    },
    {
      label: "Tài khoản nghệ nhân",
      value: counts.artisans,
      mock: false,
      note: "Tất cả trạng thái đăng ký",
    },
    {
      label: "Khách hàng đăng ký",
      value: counts.buyers,
      mock: false,
      note: "Tài khoản có vai trò khách hàng",
    },
  ];
  return (
    <section>
      <h1>Tổng quan</h1>
      <p className="text-sm text-brand">
        10 ngày gần nhất · Giờ Việt Nam (UTC+7). Số liệu lượt xem và trực tuyến
        chưa kết nối hệ thống theo dõi.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {metrics.map((m) => (
          <section
            key={m.label}
            className="rounded-xl border border-clay/30 bg-peach/20 p-4"
          >
            <h2 className="mt-0 text-base!">{m.label}</h2>
            <p className="my-2 text-3xl font-bold text-brand">
              {m.value.toLocaleString("vi-VN")}
            </p>
            {m.mock ? (
              <MockLabel />
            ) : (
              <span className="text-xs text-brand">Dữ liệu hệ thống</span>
            )}
            <p className="mb-0 text-xs">{m.note}</p>
          </section>
        ))}
      </div>
      <Link
        href="/admin/workshops"
        className="my-5 block rounded-lg bg-peach p-4 font-semibold no-underline"
      >
        {counts.pending} hồ sơ đang chờ duyệt →
      </Link>
      <div className="grid gap-4 xl:grid-cols-2">
        <Chart
          title="Lượt xem trang"
          values={mockViews}
          dates={dates}
          unit="Lượt xem"
        />
        <Chart
          title="Trực tuyến cao nhất mỗi ngày"
          values={mockOnlinePeaks}
          dates={dates}
          unit="Người đồng thời"
        />
      </div>
    </section>
  );
}

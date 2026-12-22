// npm run deploy:check: read-only. The output carries no key, password or user
// data, so it can be sent to whoever helps.
import { psql, readTarget, run, startContainer } from "./lib";
import { inspect, verdict } from "./inspect";
import { migrations } from "./lib";

const OHIO = "us-east-2";

run(async () => {
  const target = readTarget();
  startContainer();
  const region =
    /aws-\d+-([a-z0-9-]+)\.pooler/.exec(target.pool.host)?.[1] ?? "không rõ";
  console.log(`Máy chủ: ${target.pool.host}`);
  console.log(`Vùng: ${region}`);
  const report = await inspect(target);
  console.log(`PostgreSQL: ${report.version}`);
  console.log("\nSố dòng từng bảng:");
  const tables = Object.entries(report.counts);
  if (!tables.length) console.log("  (chưa có bảng nào)");
  for (const [name, n] of tables) console.log(`  ${name.padEnd(22)} ${n}`);
  const names = migrations();
  console.log(
    `\nMigration ghi trong _prisma_migrations: ${report.recorded.length}/${names.length}`,
  );
  console.log(
    `Migration theo cấu trúc thật: ${report.level === null ? "không nhận ra" : `${report.level}/${names.length}`}`,
  );
  console.log(
    `RLS: ${report.noRls.length ? "CHƯA bật ở " + report.noRls.join(", ") : "đã bật (hoặc chưa có bảng)"}`,
  );
  console.log(`Quyền bảng của anon/authenticated: ${report.grants}`);
  console.log(`Bucket "${target.bucket}": ${report.bucket}`);
  // \timing measures the round trip itself, not the start of psql.
  const timing = (db: typeof target.pool) => {
    const times = [
      ...psql(db, "\\timing on\n" + "SELECT 1;\n".repeat(5)).matchAll(
        /(?:Time|Thời gian): ([\d.,]+) ms/g,
      ),
    ]
      .map((m) => Number(m[1].replace(",", ".")))
      .sort((a, b) => a - b);
    return times.length ? `${times[2].toFixed(0)} ms` : "không đo được";
  };
  console.log(
    `Một truy vấn từ máy này: session ${timing(target.session)}, transaction pooler ${timing(target.pool)}`,
  );
  if (region !== OHIO && region !== "không rõ")
    console.log(
      `Lưu ý: function Netlify miễn phí chạy ở Ohio (${OHIO}), database ở ${region}. Mỗi truy vấn của web sẽ đi giữa hai nơi.`,
    );
  if (report.problems.length)
    console.log("\nVấn đề:\n  - " + report.problems.join("\n  - "));
  if (report.differences.length)
    console.log(
      "Khác biệt cấu trúc (tối đa 20 dòng):\n  " +
        report.differences.slice(0, 20).join("\n  "),
    );
  console.log("\nKẾT LUẬN: " + verdict(report));
});

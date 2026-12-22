// Read-only look at the target database and bucket.
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  drop,
  migrations,
  migrationsDir,
  psql,
  recreate,
  scratchSql,
  Stop,
  type Db,
  type Target,
} from "./lib";

// Everything that defines the structure, one line per object. RLS and grants are
// left out on purpose: they are checked separately.
const FINGERPRINT = `
WITH mine AS (
  SELECT c.oid, c.relname, c.relkind FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relname <> '_prisma_migrations'
    AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e'))
SELECT coalesce(json_agg(item ORDER BY item), '[]') FROM (
  SELECT format('cột %s.%s %s notnull=%s default=%s', m.relname, a.attname,
      format_type(a.atttypid, a.atttypmod), a.attnotnull,
      coalesce(pg_get_expr(d.adbin, d.adrelid), '')) AS item
    FROM mine m JOIN pg_attribute a ON a.attrelid = m.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid = m.oid AND d.adnum = a.attnum
    WHERE m.relkind IN ('r','p','v','m')
  UNION ALL SELECT 'ràng buộc ' || m.relname || ' ' || pg_get_constraintdef(c.oid)
    FROM pg_constraint c JOIN mine m ON m.oid = c.conrelid WHERE c.contype <> 'n'
  UNION ALL SELECT 'index ' || pg_get_indexdef(i.indexrelid)
    FROM pg_index i JOIN mine m ON m.oid = i.indrelid
  UNION ALL SELECT 'trigger ' || pg_get_triggerdef(t.oid)
    FROM pg_trigger t JOIN mine m ON m.oid = t.tgrelid WHERE NOT t.tgisinternal
  UNION ALL SELECT 'enum ' || t.typname || ' ' || string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder)
    FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typnamespace = 'public'::regnamespace GROUP BY t.typname
  UNION ALL SELECT 'hàm ' || p.proname || ' ' || md5(regexp_replace(p.prosrc, '\\s+', '', 'g'))
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
      AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
) s`;

// The fingerprint after each migration, built from the repo in a scratch database.
function references() {
  const database = "vcraft_deploy_ref";
  recreate(database);
  try {
    const take = () =>
      new Set<string>(JSON.parse(scratchSql(database, FINGERPRINT)));
    const all = [take()];
    for (const name of migrations()) {
      scratchSql(
        database,
        readFileSync(path.join(migrationsDir, name, "migration.sql"), "utf8"),
      );
      all.push(take());
    }
    return all;
  } finally {
    drop(database);
  }
}
const same = (a: Set<string>, b: Set<string>) =>
  a.size === b.size && [...a].every((x) => b.has(x));

export const COUNT_SQL = `SELECT coalesce(json_object_agg(c.relname,
  (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I', c.relname), false, true, '')))[1]::text::bigint
  ORDER BY c.relname), '{}')
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p');`;
const rowCounts = (db: Db): Record<string, number> =>
  JSON.parse(psql(db, COUNT_SQL));

// Orders whose payments would not add up: the last migration refuses those.
function mismatched(db: Db, level: number) {
  const names = migrations();
  const mock =
    names.findIndex((n) => n.endsWith("categories_mock_payment")) + 1;
  const hold = names.findIndex((n) => n.endsWith("payment_hold")) + 1;
  if (level < mock) return 0;
  const expected =
    level >= hold
      ? `(SELECT coalesce(sum(h."amount"),0) FROM "PaymentHold" h JOIN "QuoteBid" b ON b.id = h."bidId" WHERE b."requestId" = q.id)`
      : `(CASE WHEN q."mockPaidAt" IS NULL THEN 0 ELSE
           (SELECT coalesce(sum(b."unitPrice" * b."acceptedQuantity"),0) FROM "QuoteBid" b
             WHERE b."requestId" = q.id AND b."acceptedQuantity" > 0) END)`;
  return Number(
    psql(
      db,
      `SELECT count(*) FROM "QuoteRequest" q WHERE coalesce(q."mockPaidAmount",0) <> ${expected};`,
    ),
  );
}

export async function bucketState(target: Target) {
  const res = await fetch(target.supabaseUrl + "/storage/v1/bucket", {
    headers: target.key.startsWith("eyJ")
      ? { apikey: target.key, authorization: "Bearer " + target.key }
      : { apikey: target.key },
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res)
    throw new Stop("Không gọi được Supabase Storage. Kiểm tra SUPABASE_URL.");
  if (!res.ok)
    throw new Stop(
      `Supabase Storage từ chối (HTTP ${res.status}). Kiểm tra SUPABASE_SECRET_KEY.`,
    );
  const list = (await res.json()) as { name: string; public: boolean }[];
  const found = list.find((b) => b.name === target.bucket);
  return !found ? "chưa có" : found.public ? "CÔNG KHAI" : "private";
}

export async function inspect(target: Target) {
  const db = target.session;
  const info = JSON.parse(
    psql(
      db,
      `SET default_transaction_read_only = on;
       SELECT json_build_object(
         'version', current_setting('server_version'),
         'history', to_regclass('public._prisma_migrations') IS NOT NULL,
         'noRls', (SELECT coalesce(json_agg(relname ORDER BY relname), '[]') FROM pg_class
            WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p') AND NOT relrowsecurity),
         'grants', (SELECT count(*) FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND grantee IN ('anon','authenticated')));`,
    ),
  ) as {
    version: string;
    history: boolean;
    noRls: string[];
    grants: number;
  };
  const history: { name: string; state: string }[] = info.history
    ? JSON.parse(
        psql(
          db,
          `SELECT coalesce(json_agg(json_build_object('name', migration_name, 'state',
             CASE WHEN rolled_back_at IS NOT NULL THEN 'rolled-back'
                  WHEN finished_at IS NULL THEN 'failed' ELSE 'applied' END)), '[]')
           FROM "_prisma_migrations";`,
        ),
      )
    : [];
  const names = migrations();
  const recorded = names.filter((n) =>
    history.some((h) => h.name === n && h.state === "applied"),
  );
  const failed = history.filter((h) => h.state === "failed").map((h) => h.name);
  const actual = new Set<string>(JSON.parse(psql(db, FINGERPRINT)));
  const refs = references();
  const matches = refs.flatMap((r, i) => (same(r, actual) ? [i] : []));
  const level = matches.includes(recorded.length)
    ? recorded.length
    : (matches[0] ?? null);
  // For "not recognised": how it differs from the closest known structure.
  let differences: string[] = [];
  if (level === null) {
    const distance = refs.map(
      (r) =>
        [...actual].filter((x) => !r.has(x)).length +
        [...r].filter((x) => !actual.has(x)).length,
    );
    const best = refs[distance.indexOf(Math.min(...distance))];
    differences = [
      ...[...actual].filter((x) => !best.has(x)).map((x) => "thừa: " + x),
      ...[...best].filter((x) => !actual.has(x)).map((x) => "thiếu: " + x),
    ];
  }
  const problems: string[] = [];
  if (failed.length)
    problems.push(
      `Có migration chạy dở trong _prisma_migrations: ${failed.join(", ")}.`,
    );
  if (history.some((h) => h.state === "applied" && !names.includes(h.name)))
    problems.push("Database có migration mà repo này không có.");
  if (recorded.some((n, i) => n !== names[i]))
    problems.push("Lịch sử migration bị đứt quãng.");
  if (level === null)
    problems.push("Cấu trúc bảng không khớp phiên bản nào của repo.");
  else if (recorded.length > level)
    problems.push("Lịch sử ghi nhiều migration hơn cấu trúc thật đang có.");
  const unpaid = level === null ? 0 : mismatched(db, level);
  if (unpaid)
    problems.push(
      `${unpaid} đơn có tổng tiền các khoản giữ không khớp số đã trả, migration payment_hold sẽ dừng.`,
    );
  return {
    ...info,
    recorded,
    level,
    differences,
    problems,
    counts: rowCounts(db),
    bucket: await bucketState(target),
  };
}
export type Report = Awaited<ReturnType<typeof inspect>>;

export function verdict(report: Report) {
  const names = migrations();
  if (report.problems.length)
    return "KHÔNG NHẬN RA hoặc không an toàn: dừng, gửi kết quả này để được xem.";
  if (report.level === 0 && !Object.keys(report.counts).length)
    return "TRỐNG: deploy:db sẽ tạo mới toàn bộ.";
  const done =
    report.level === names.length &&
    report.recorded.length === names.length &&
    !report.noRls.length &&
    !report.grants &&
    report.bucket === "private";
  if (done) return "ĐÃ MỚI NHẤT: không cần chạy deploy:db.";
  return report.level === names.length
    ? "CẦN HOÀN THIỆN: cấu trúc đã mới nhất, còn thiếu lịch sử migration, RLS hoặc bucket."
    : `CẦN NÂNG CẤP từ phiên bản "${report.level ? names[report.level - 1] : "chưa có gì"}" (${report.level}/${names.length}).`;
}

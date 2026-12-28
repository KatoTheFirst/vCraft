// npm run deploy:db: backup, record what is already there, migrate, lock down,
// create the bucket, verify. Safe to run again.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { supabaseStorage } from "../../src/backend/lib/storage";
import {
  CONTAINER,
  confirm,
  dbUrl,
  docker,
  drop,
  from,
  migrations,
  passEnv,
  psql,
  readTarget,
  recreate,
  root,
  run,
  scratchSql,
  startContainer,
  Stop,
  type Target,
} from "./lib";
import { COUNT_SQL, inspect, verdict } from "./inspect";

// pg_dump must not be older than the server.
function tool(target: Target, version: string, args: string[]) {
  const major = Number(version.split(".")[0]);
  const local = Number(
    scratchSql("postgres", "SHOW server_version").split(".")[0],
  );
  const where =
    major > local
      ? ["run", "--rm", "-i", ...passEnv, `postgres:${major}`]
      : ["exec", "-i", ...passEnv, CONTAINER];
  return docker([...where, ...args], { db: target.session });
}

function backup(
  target: Target,
  version: string,
  counts: Record<string, number>,
) {
  const dir = path.join(root, ".hoangan", "backup");
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `supabase-${stamp}.dump`);
  const dump = (extra: string[]) =>
    tool(target, version, [
      "pg_dump",
      "-Fc",
      ...extra,
      ...from(target.session),
      "-d",
      target.session.database,
    ]);
  let bytes: Buffer;
  try {
    bytes = dump([]);
    console.log("Sao lưu toàn bộ database.");
  } catch {
    try {
      bytes = dump(["--schema=public"]);
    } catch {
      throw new Stop("Sao lưu thất bại, chưa thay đổi gì.");
    }
    console.log(
      "Không đọc được mọi schema của Supabase: chỉ sao lưu schema public (toàn bộ dữ liệu của app).",
    );
  }
  writeFileSync(file, bytes);
  // A backup counts only if it restores with the same rows.
  const database = "vcraft_deploy_restore";
  recreate(database);
  try {
    try {
      docker(
        [
          "exec",
          "-i",
          CONTAINER,
          "pg_restore",
          "--no-owner",
          "--no-privileges",
          "-n",
          "public",
          "-U",
          "vcraft",
          "-d",
          database,
        ],
        { input: readFileSync(file) },
      );
    } catch {
      // Policies may name Supabase roles; the row counts below decide.
    }
    const restored = JSON.parse(scratchSql(database, COUNT_SQL));
    for (const [table, n] of Object.entries(counts))
      if (restored[table] !== n && table !== "AuthAttempt")
        throw new Stop(
          `Bản sao lưu khôi phục thử thiếu dữ liệu ở bảng ${table}. Chưa thay đổi gì.`,
        );
  } finally {
    drop(database);
  }
  console.log(
    `Đã sao lưu và khôi phục thử thành công: ${path.relative(root, file)} (${Math.ceil(bytes.length / 1024)} KB)`,
  );
}

function prisma(target: Target, ...args: string[]) {
  execFileSync(
    process.execPath,
    [path.join(root, "node_modules/prisma/build/index.js"), ...args],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      // Set explicitly: Prisma must not fall back to the local .env.
      env: { ...process.env, DATABASE_URL: dbUrl(target.session) },
    },
  );
}

// Supabase exposes "public" over its Data API: the app never uses it.
const LOCK_DOWN = `
DO $$
DECLARE t text; r text;
BEGIN
  FOR t IN SELECT relname FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p') LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', r);
    END IF;
  END LOOP;
END $$;`;

// The backup blocks this process long enough for the server to close an idle
// connection, and the next request would reuse it: try once more.
const retried = <T>(action: () => Promise<T>) => action().catch(() => action());

async function bucket(target: Target, state: string) {
  if (state === "CÔNG KHAI")
    throw new Stop(
      `Bucket "${target.bucket}" đang công khai. Chuyển nó sang private trên trang Supabase rồi chạy lại.`,
    );
  if (state === "chưa có") {
    const res = await retried(() =>
      fetch(target.supabaseUrl + "/storage/v1/bucket", {
        method: "POST",
        headers: {
          apikey: target.key,
          ...(target.key.startsWith("eyJ")
            ? { authorization: "Bearer " + target.key }
            : {}),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          id: target.bucket,
          name: target.bucket,
          public: false,
        }),
      }),
    );
    if (!res.ok) throw new Stop(`Không tạo được bucket (HTTP ${res.status}).`);
    console.log(`Đã tạo bucket private "${target.bucket}".`);
  }
  // The only way to know the key can really write, read and delete.
  const store = supabaseStorage({
    url: target.supabaseUrl,
    key: target.key,
    bucket: target.bucket,
  });
  const probe = async () => {
    const name = `deploy-probe-${Date.now()}`;
    await store.put(name, Buffer.from("ok"));
    const read = (await store.get(name)).toString();
    await store.remove([name]);
    if (read !== "ok") throw new Error("nội dung khác");
  };
  try {
    await retried(probe);
  } catch (e) {
    throw new Stop(
      `Thử ghi, đọc, xóa một file trong bucket thất bại: ${(e as Error).message}`,
    );
  }
  console.log("Bucket: ghi, đọc, xóa thử đều được.");
}

run(async () => {
  const target = readTarget();
  startContainer();
  console.log(`Đích: ${target.session.host}`);
  const before = await inspect(target);
  console.log("Hiện trạng: " + verdict(before));
  if (before.problems.length)
    throw new Stop(before.problems.join(" ") + " Chạy deploy:check để xem.");
  if (before.bucket === "CÔNG KHAI") await bucket(target, before.bucket);
  const names = migrations();
  const level = before.level!;
  const mark = names.slice(before.recorded.length, level);
  const apply = names.slice(level);
  console.log(`
Sẽ làm:
  1. Sao lưu database vào .hoangan/backup/
  2. Ghi nhận ${mark.length} migration đã có sẵn trong database: ${mark.join(", ") || "không"}
  3. Chạy ${apply.length} migration mới: ${apply.join(", ") || "không"}
  4. Bật RLS mọi bảng, thu quyền của anon/authenticated
  5. Bucket "${target.bucket}": ${before.bucket === "private" ? "đã có" : "tạo mới, private"}
Không xóa và không ghi đè dữ liệu có sẵn.`);
  await confirm(`Làm trên ${target.session.host}?`);
  backup(target, before.version, before.counts);
  try {
    for (const name of mark)
      prisma(target, "migrate", "resolve", "--applied", name);
    prisma(target, "migrate", "deploy");
  } catch (e) {
    const out = String((e as { stderr?: Buffer }).stderr ?? "");
    const line = out.split("\n").find((l) => /P\d{4}|ERROR/.test(l));
    throw new Stop(`Migration thất bại. ${line ?? ""} Bản sao lưu vẫn còn.`);
  }
  psql(target.session, LOCK_DOWN);
  await bucket(target, before.bucket);
  const after = await inspect(target);
  console.log("\nSố dòng trước → sau:");
  let lost = false;
  for (const [table, n] of Object.entries(before.counts)) {
    if (table === "_prisma_migrations") continue;
    const now = after.counts[table] ?? 0;
    console.log(`  ${table.padEnd(22)} ${n} → ${now}`);
    // Expired login counters are removed by the app itself.
    if (now < n && table !== "AuthAttempt") lost = true;
  }
  if (lost) throw new Stop("Có bảng bị giảm số dòng. Xem bản sao lưu.");
  console.log("\nKẾT QUẢ: " + verdict(after));
  if (!verdict(after).startsWith("ĐÃ MỚI NHẤT"))
    throw new Stop("Kiểm tra lại chưa đạt, chạy deploy:check để xem.");
});

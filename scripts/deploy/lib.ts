// Shared by the deploy:* commands. Every secret stays in memory or in a child
// process environment: never on a command line, never printed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";

export const root = path.resolve(__dirname, "../..");
export const CONTAINER = "vcraft-test-db";

export class Stop extends Error {}

export function envFile(name: string) {
  const file = path.resolve(root, name);
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : null;
}

// For .env.supabase: node's parseEnv cuts an unquoted value at "#", which a
// database password may hold.
export function pastedEnv(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (m) values[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return values;
}
export function targetEnv() {
  const name = process.env.DEPLOY_ENV_FILE || ".env.supabase";
  const file = path.resolve(root, name);
  return existsSync(file) ? pastedEnv(readFileSync(file, "utf8")) : null;
}

export type Db = {
  user: string;
  password: string;
  host: string;
  port: number;
  database: string;
};
const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // A bare "%" in a password that was pasted as is.
  }
};
// Not `new URL`: a pasted password may hold "@", "#", "/" or "?" unencoded.
export function parseDbUrl(text: string): Db {
  const value = text.trim();
  if (/\[YOUR[-_ ]?PASSWORD\]/i.test(value))
    throw new Stop(
      "Chuỗi kết nối còn chữ [YOUR-PASSWORD]. Thay cả cụm, kể cả hai dấu ngoặc, bằng mật khẩu database.",
    );
  const m =
    /^postgres(?:ql)?:\/\/([^:@/]+):(.*)@([A-Za-z0-9.-]+):(\d+)\/([^?/]+)(\?.*)?$/.exec(
      value,
    );
  if (!m)
    throw new Stop(
      "Chuỗi kết nối không đúng dạng postgresql://USER:MẬT_KHẨU@HOST:CỔNG/postgres. Chép lại từ nút Connect trên Supabase.",
    );
  const [, user, password, host, port, database] = m;
  if (/^db\..+\.supabase\.co$/.test(host))
    throw new Stop(
      "Đây là chuỗi Direct connection (chỉ IPv6). Hãy chép chuỗi Transaction pooler, cổng 6543.",
    );
  return {
    user: decode(user),
    password: decode(password),
    host,
    port: Number(port),
    database,
  };
}

export const isLocal = (db: Db) => ["localhost", "127.0.0.1"].includes(db.host);
export function dbUrl(db: Db, params: Record<string, string> = {}) {
  const query = new URLSearchParams({
    ...params,
    ...(isLocal(db) ? {} : { sslmode: "require" }),
  }).toString();
  return (
    `postgresql://${encodeURIComponent(db.user)}:${encodeURIComponent(db.password)}` +
    `@${db.host}:${db.port}/${db.database}` +
    (query ? "?" + query : "")
  );
}

export type Target = {
  pool: Db; // what the app uses (transaction mode)
  session: Db; // migrations, seed, backup
  supabaseUrl: string;
  key: string;
  bucket: string;
};
export function readTarget(): Target {
  const name = process.env.DEPLOY_ENV_FILE || ".env.supabase";
  const env = targetEnv();
  if (!env)
    throw new Stop(
      `Chưa có ${name}. Chép .env.supabase.example thành .env.supabase rồi điền 3 giá trị.`,
    );
  for (const k of ["SUPABASE_DB_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY"])
    if (!env[k]?.trim()) throw new Stop(`${name} còn thiếu ${k}.`);
  const pool = parseDbUrl(env.SUPABASE_DB_URL!);
  if (!isLocal(pool) && pool.port !== 6543)
    throw new Stop(
      `SUPABASE_DB_URL dùng cổng ${pool.port}. Hãy chép chuỗi "Transaction pooler", cổng 6543.`,
    );
  const supabaseUrl = env.SUPABASE_URL!.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+$/.test(supabaseUrl))
    throw new Stop("SUPABASE_URL phải có dạng https://<mã>.supabase.co");
  const key = env.SUPABASE_SECRET_KEY!.trim();
  if (key.startsWith("sb_publishable_"))
    throw new Stop("Đó là khóa công khai. Cần khóa bí mật (sb_secret_...).");
  return {
    pool,
    // Supabase serves session mode on the same pooler host, port 5432.
    session: { ...pool, port: pool.port === 6543 ? 5432 : pool.port },
    supabaseUrl,
    key,
    bucket: env.SUPABASE_BUCKET?.trim() || "media",
  };
}

export function docker(
  args: string[],
  options: { db?: Db; input?: string | Buffer },
) {
  const env: NodeJS.ProcessEnv = { ...process.env, PGCLIENTENCODING: "UTF8" };
  if (options.db) {
    env.PGPASSWORD = options.db.password;
    env.PGSSLMODE = isLocal(options.db) ? "prefer" : "require";
    env.PGCONNECT_TIMEOUT = "20";
  }
  return execFileSync("docker", args, {
    env,
    input: options.input,
    maxBuffer: 512 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });
}
const PASS = [
  "PGPASSWORD",
  "PGSSLMODE",
  "PGCONNECT_TIMEOUT",
  "PGCLIENTENCODING",
];
export const passEnv = PASS.flatMap((k) => ["-e", k]);
// A local target is only used to rehearse against this container's own
// server, which is published on 5433 and listens on 5432 inside.
export const from = (db: Db) => [
  "-h",
  isLocal(db) ? "127.0.0.1" : db.host,
  "-p",
  String(isLocal(db) && db.port === 5433 ? 5432 : db.port),
  "-U",
  db.user,
];

export function psql(db: Db, sql: string) {
  try {
    return docker(
      [
        "exec",
        "-i",
        ...passEnv,
        CONTAINER,
        "psql",
        "-X",
        "-q",
        "-tA",
        "-v",
        "ON_ERROR_STOP=1",
        ...from(db),
        "-d",
        db.database,
      ],
      { db, input: sql },
    )
      .toString("utf8")
      .trim();
  } catch (e) {
    const stderr = String((e as { stderr?: Buffer }).stderr ?? "");
    // PostgreSQL messages name hosts and users, not passwords.
    throw new Stop(
      "Lệnh database thất bại: " +
        (stderr.split("\n").find((l) => /error|fatal/i.test(l)) ??
          "xem Docker"),
    );
  }
}

// The scratch server used for reference schemas and restore tests.
export const scratch: Db = {
  user: "vcraft",
  password: "",
  host: "scratch",
  port: 0,
  database: "",
};
export function scratchSql(database: string, sql: string) {
  return docker(
    [
      "exec",
      "-i",
      CONTAINER,
      "psql",
      "-X",
      "-q",
      "-tA",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      scratch.user,
      "-d",
      database,
    ],
    { input: sql },
  )
    .toString("utf8")
    .trim();
}
export function startContainer() {
  try {
    docker(["start", CONTAINER], {});
  } catch {
    throw new Stop(
      `Không bật được container ${CONTAINER}. Mở Docker Desktop rồi chạy lại.`,
    );
  }
  for (let i = 0; i < 60; i++)
    try {
      docker(["exec", CONTAINER, "pg_isready", "-q"], {});
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    }
  throw new Stop("PostgreSQL trong container chưa sẵn sàng.");
}
export function recreate(database: string) {
  scratchSql(
    "postgres",
    `DROP DATABASE IF EXISTS ${database} WITH (FORCE);\nCREATE DATABASE ${database};`,
  );
}
export const drop = (database: string) =>
  scratchSql("postgres", `DROP DATABASE IF EXISTS ${database} WITH (FORCE);`);

export const migrationsDir = path.join(root, "prisma", "migrations");
export const migrations = () =>
  readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

export async function confirm(question: string) {
  const lines = createInterface({ input: process.stdin });
  process.stdout.write(question + " Gõ DONGY rồi Enter: ");
  const answer = await new Promise<string>((done) => {
    lines.once("line", done);
    lines.once("close", () => done(""));
  });
  lines.close();
  if (answer.trim() !== "DONGY") throw new Stop("Đã hủy, chưa thay đổi gì.");
}

export function run(main: () => Promise<void>) {
  main().catch((e) => {
    // Unknown errors may carry a connection string: print their kind only.
    console.error(
      "\nDỪNG: " +
        (e instanceof Stop ? e.message : `lỗi ${e?.name ?? "không rõ"}`),
    );
    if (process.env.DEPLOY_DEBUG) console.error(e);
    process.exitCode = 1;
  });
}

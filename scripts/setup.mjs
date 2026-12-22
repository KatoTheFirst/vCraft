// Usage: npm run setup                          (database in Docker)
//        npm run setup -- --no-docker --database-url=postgresql://...@localhost:5432/vcraft
// Safe to run again: keeps an existing .env, applies pending migrations and
// refreshes the demo data without duplicating it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import {
  createEnv,
  envPath,
  isLocalDatabase,
  newEnv,
  nodeOk,
  portInUse,
  readEnv,
  root,
} from "./lib/env.mjs";

const args = process.argv.slice(2);
const noDocker = args.includes("--no-docker");
const databaseUrl = args
  .find((a) => a.startsWith("--database-url="))
  ?.slice("--database-url=".length);
function fail(message) {
  console.error("\n✖ " + message);
  process.exit(1);
}
// Commands are fixed strings; the shell is only needed to find npm on Windows.
function run(command, env, what) {
  console.log("\n> " + command);
  const r = spawnSync(command, {
    cwd: root,
    env,
    shell: true,
    stdio: "inherit",
  });
  if (r.status !== 0) fail(what);
}
const quiet = (command) =>
  spawnSync(command, { shell: true, stdio: "ignore" }).status === 0;

if (!nodeOk())
  fail(`Cần Node.js 22.12 trở lên, máy đang có ${process.versions.node}.`);
if (!existsSync(path.join(root, "node_modules", "prisma")))
  fail("Chưa cài thư viện. Chạy `npm install` rồi chạy lại.");
if (!noDocker) {
  if (!quiet("docker compose version"))
    fail("Chưa có Docker (xem docs/SETUP.md), hoặc dùng --no-docker.");
  if (!quiet("docker info"))
    fail("Docker chưa chạy. Mở Docker Desktop, đợi nó sẵn sàng rồi chạy lại.");
}

if (!existsSync(envPath)) {
  if (noDocker && !databaseUrl)
    fail("Với --no-docker, thêm --database-url=postgresql://...@localhost/...");
  let port = 5434;
  while (!databaseUrl && port < 5460 && (await portInUse(port))) port++;
  createEnv(newEnv({ port, databaseUrl: noDocker ? databaseUrl : undefined }));
  console.log("✔ Đã tạo .env với khóa bí mật ngẫu nhiên.");
} else console.log("✔ Giữ nguyên .env đang có.");

const file = readEnv();
// The file wins over variables left in the shell, which could point elsewhere.
const env = { ...process.env, ...file };
if (!isLocalDatabase(env.DATABASE_URL))
  fail(
    "DATABASE_URL không trỏ vào localhost. Setup chỉ chạy trên database của máy này.",
  );
mkdirSync(env.MEDIA_STORAGE_DIR || path.join(root, ".vcraft-media"), {
  recursive: true,
});
if (!noDocker) {
  if (!env.POSTGRES_PASSWORD)
    fail(".env không có POSTGRES_PASSWORD. Thêm vào, hoặc dùng --no-docker.");
  run(
    "docker compose up -d --wait db",
    env,
    "Không khởi động được database. Cổng bận? Đổi DB_PORT và DATABASE_URL trong .env.",
  );
}
run(
  "npx prisma generate",
  env,
  "prisma generate thất bại. Nếu ứng dụng đang chạy (npm start/dev), tắt nó rồi chạy lại.",
);
run("npm run db:migrate", env, "Migration thất bại.");
if (env.DEMO_PASSWORD)
  run("npm run db:seed:demo", env, "Nạp dữ liệu demo thất bại.");
else console.log("\n! .env không có DEMO_PASSWORD nên không nạp dữ liệu demo.");

console.log(`
✔ Xong.
  Chạy ứng dụng:  npm run build && npm start   (hoặc: npm run dev)
  Mở:             ${env.PUBLIC_APP_URL || "http://localhost:3000"}
  Tài khoản demo (mật khẩu là giá trị DEMO_PASSWORD trong .env):
    Quản trị    admin.demo@example.test
    Nghệ nhân   quy.lamgiang.demo@example.test
    Người mua   tuan.quaviet.demo@example.test
  Kiểm tra máy:   npm run doctor`);

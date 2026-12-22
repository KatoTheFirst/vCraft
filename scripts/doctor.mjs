// Usage: npm run doctor. Reports problems and how to fix them. Changes nothing
// and never prints the value of a secret.
import { spawnSync } from "node:child_process";
import { accessSync, constants, existsSync } from "node:fs";
import path from "node:path";
import {
  isLocalDatabase,
  nodeOk,
  portInUse,
  readEnv,
  root,
} from "./lib/env.mjs";

let problems = 0;
const ok = (m) => console.log("✔ " + m);
const warn = (m) => console.log("! " + m);
const bad = (m) => {
  problems++;
  console.log("✖ " + m);
};
const run = (command, env = process.env) =>
  spawnSync(command, { cwd: root, env, shell: true, stdio: "ignore" })
    .status === 0;

if (nodeOk()) ok("Node.js " + process.versions.node);
else bad(`Node.js ${process.versions.node}: cần 22.12 trở lên.`);
const installed = existsSync(path.join(root, "node_modules", "next"));
if (installed) ok("Đã cài thư viện");
else bad("Chưa cài thư viện: chạy `npm install`.");
if (!run("docker compose version"))
  warn("Không có Docker (bỏ qua nếu dùng PostgreSQL cài sẵn).");
else if (run("docker info")) ok("Docker đang chạy");
else warn("Docker chưa chạy: mở Docker Desktop.");

const file = readEnv();
if (!file) bad("Chưa có .env: chạy `npm run setup`.");
const env = { ...process.env, ...file };
for (const name of [
  "DATABASE_URL",
  "SESSION_SECRET",
  "QR_SIGNING_SECRET",
  "PUBLIC_APP_URL",
])
  if (file && !env[name]) bad(`.env thiếu ${name}.`);
if (env.SESSION_SECRET && env.SESSION_SECRET.length < 32)
  bad("SESSION_SECRET phải dài ít nhất 32 ký tự.");
if (file && !env.DEMO_PASSWORD)
  warn("Không có DEMO_PASSWORD: không nạp được tài khoản demo.");
if (
  process.env.DATABASE_URL &&
  file?.DATABASE_URL &&
  process.env.DATABASE_URL !== file.DATABASE_URL
)
  warn(
    "Biến DATABASE_URL của terminal khác .env; ứng dụng dùng biến của terminal.",
  );
if (existsSync(path.join(root, ".env.local")))
  warn("Có .env.local: nó ghi đè .env khi chạy ứng dụng.");

if (env.DATABASE_URL && URL.canParse(env.DATABASE_URL)) {
  const url = new URL(env.DATABASE_URL);
  if (!isLocalDatabase(env.DATABASE_URL))
    warn("DATABASE_URL không phải localhost (bình thường khi triển khai).");
  else if (!(await portInUse(Number(url.port || 5432))))
    bad("Database không trả lời: `docker compose up -d` hoặc bật PostgreSQL.");
  else if (installed && run("npx prisma migrate status", env))
    ok("Database kết nối được, schema đã cập nhật");
  else bad("Database chưa đúng mật khẩu hoặc còn migration: `npm run setup`.");
}
const media = env.MEDIA_STORAGE_DIR;
if (media)
  try {
    accessSync(media, constants.W_OK);
    ok("Thư mục ảnh ghi được");
  } catch {
    bad("Không ghi được MEDIA_STORAGE_DIR (chưa tồn tại hoặc thiếu quyền).");
  }
if (await portInUse(3000))
  warn("Cổng 3000 đang có chương trình dùng (ứng dụng đang chạy?).");
else ok("Cổng 3000 trống");

console.log(
  problems ? `\n${problems} vấn đề cần sửa.` : "\nKhông thấy vấn đề.",
);
process.exitCode = problems ? 1 : 0;

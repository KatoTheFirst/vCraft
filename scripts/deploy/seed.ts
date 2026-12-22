// npm run deploy:seed: the demo data and pictures, on top of what is there.
// prisma/seed-demo.ts only adds its own rows (fixed keys).
import { execFileSync } from "node:child_process";
import path from "node:path";
import {
  confirm,
  dbUrl,
  envFile,
  readTarget,
  root,
  run,
  startContainer,
  Stop,
} from "./lib";
import { inspect, verdict } from "./inspect";

run(async () => {
  const target = readTarget();
  startContainer();
  const password = envFile(".env")?.DEMO_PASSWORD;
  if (!password) throw new Stop("Chưa có DEMO_PASSWORD trong .env.");
  const report = await inspect(target);
  if (!verdict(report).startsWith("ĐÃ MỚI NHẤT"))
    throw new Stop("Database chưa sẵn sàng. Chạy deploy:db trước.");
  console.log(`Đích: ${target.session.host}, bucket "${target.bucket}".`);
  console.log(
    "Thêm tài khoản, xưởng, sản phẩm, đơn hàng, tin tức demo và ảnh. Không sửa dữ liệu khác.",
  );
  await confirm("Nạp dữ liệu demo?");
  execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      path.join("prisma", "seed-demo.ts"),
      "--confirm-remote",
    ],
    {
      cwd: root,
      stdio: "inherit",
      // Set explicitly: the seed must not fall back to the local .env.
      env: {
        ...process.env,
        NODE_ENV: "development",
        DATABASE_URL: dbUrl(target.session),
        DEMO_PASSWORD: password,
        MEDIA_STORAGE: "supabase",
        MEDIA_STORAGE_DIR: "",
        SUPABASE_URL: target.supabaseUrl,
        SUPABASE_SECRET_KEY: target.key,
        SUPABASE_BUCKET: target.bucket,
      },
    },
  );
  console.log("Xong. Mật khẩu demo: dòng DEMO_PASSWORD trong .env.");
});

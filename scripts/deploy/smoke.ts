// npm run smoke -- <url>: checks a deployed site without changing its data
// (it signs in and out, which writes and removes session rows). Map tiles are
// never requested: fetch() reads the pages only.
import { envFile, run, Stop } from "./lib";

const SLOW_MS = 3000;
const BADGE = "Đã xác thực bởi BQL Làng nghề";
const accounts = [
  ["admin", "admin.demo@example.test", "/admin"],
  ["người mua", "ha.traquan.demo@example.test", "/dashboard/buyer"],
  ["xưởng", "quy.lamgiang.demo@example.test", "/dashboard/artisan"],
] as const;

run(async () => {
  const given = process.argv[2];
  if (!given || !URL.canParse(given))
    throw new Stop("Cách dùng: npm run smoke -- https://<tên>.netlify.app");
  const base = new URL(given).origin;
  const password = envFile(".env")?.DEMO_PASSWORD;
  let failed = 0;
  const report = (ok: boolean, what: string, ms?: number) => {
    if (!ok) failed++;
    const time =
      ms === undefined
        ? ""
        : ` ${Math.round(ms)} ms${ms > SLOW_MS ? " (CHẬM)" : ""}`;
    console.log(`${ok ? "ĐẠT " : "LỖI "} ${what}${time}`);
  };
  async function get(path: string, init: RequestInit = {}) {
    const start = performance.now();
    const res = await fetch(base + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
      ...init,
    });
    const body = Buffer.from(await res.arrayBuffer());
    return {
      res,
      body,
      text: body.toString("utf8"),
      ms: performance.now() - start,
    };
  }
  async function page(path: string, init?: RequestInit) {
    const r = await get(path, init);
    report(r.res.status === 200, `trang ${path} (${r.res.status})`, r.ms);
    return r;
  }
  const first = (html: string, pattern: RegExp) => pattern.exec(html)?.[0];

  const home = await page("/");
  for (const path of ["/map", "/news", "/login", "/register"]) await page(path);
  if (base.endsWith(".netlify.app"))
    report(
      !!home.res.headers.get("x-robots-tag")?.includes("noindex"),
      "chặn lập chỉ mục (noindex)",
    );
  const product = first(home.text, /\/products\/[A-Za-z0-9_-]+/);
  report(!!product, "trang chủ có sản phẩm");
  if (product) await page(product);
  const artisan = first(home.text, /\/artisan\/[A-Za-z0-9_-]+/);
  if (artisan) await page(artisan);
  const image = first(home.text, /\/media\/[a-f0-9-]{36}\/(web|thumb)/);
  report(!!image, "trang chủ có ảnh");
  if (image) {
    const r = await get(image);
    report(
      r.res.status === 200 &&
        r.res.headers.get("content-type") === "image/webp" &&
        r.body.length > 100,
      `ảnh ${image} (${r.res.status}, ${r.body.length} byte)`,
      r.ms,
    );
  }

  if (!password) throw new Stop("Chưa có DEMO_PASSWORD trong .env.");
  let trace: string | undefined;
  for (const [role, email, home] of accounts) {
    const login = await get("/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ email, password }),
    });
    const cookie = login.res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    report(
      login.res.status === 200 && !!cookie,
      `đăng nhập ${role} (${login.res.status})`,
      login.ms,
    );
    if (!cookie) continue;
    await page(home, { headers: { cookie } });
    if (role === "xưởng") {
      const list = await page("/dashboard/artisan/products", {
        headers: { cookie },
      });
      trace = first(
        list.text,
        // A seeded batch: its product is published. A batch of a hidden
        // product rightly answers 404.
        /\/trace\/BT-DE\d+\/[A-Za-z0-9_-]{22}(?![A-Za-z0-9_-])/,
      );
    }
    await get("/api/v1/auth/logout", {
      method: "POST",
      headers: { cookie, origin: base },
    });
  }
  report(!!trace, "có liên kết truy xuất kèm chữ ký");
  if (trace) {
    const good = await page(trace);
    report(good.text.includes(BADGE), "tem thật hiện huy hiệu xác thực");
    const forged = trace.slice(0, -1) + (trace.endsWith("A") ? "B" : "A");
    const bad = await get(forged);
    report(!bad.text.includes(BADGE), "tem sửa chữ ký không có huy hiệu");
  }
  console.log(failed ? `\n${failed} mục LỖI.` : "\nTất cả đạt.");
  if (failed) process.exitCode = 1;
});

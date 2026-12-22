// npm run deploy:env: writes netlify.env for one import into Netlify.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { dbUrl, envFile, readTarget, root, run, Stop } from "./lib";

run(async () => {
  const target = readTarget();
  const out = process.env.DEPLOY_OUT_FILE || "netlify.env";
  const old = envFile(out);
  const lines = createInterface({ input: process.stdin });
  const previous = old?.PUBLIC_APP_URL?.match(
    /^https:\/\/(.+)\.netlify\.app$/,
  )?.[1];
  process.stdout.write(
    `Tên site Netlify (phần trước .netlify.app)${previous ? ` [${previous}]` : ""}: `,
  );
  const answer = await new Promise<string>((done) => {
    lines.once("line", done);
    lines.once("close", () => done(""));
  });
  lines.close();
  const site = (answer.trim() || previous || "").toLowerCase();
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(site))
    throw new Stop("Tên site chỉ gồm chữ thường, số và dấu gạch ngang.");
  // Kept across runs: a new QR key would break every printed stamp.
  const keep = (name: string, bytes: number) =>
    old?.[name] || randomBytes(bytes).toString("base64url");
  const values = {
    DATABASE_URL: dbUrl(target.pool, {
      pgbouncer: "true",
      connection_limit: "3",
    }),
    SESSION_SECRET: keep("SESSION_SECRET", 48),
    QR_SIGNING_SECRET: keep("QR_SIGNING_SECRET", 32),
    PUBLIC_APP_URL: `https://${site}.netlify.app`,
    MEDIA_STORAGE: "supabase",
    SUPABASE_URL: target.supabaseUrl,
    SUPABASE_SECRET_KEY: target.key,
    SUPABASE_BUCKET: target.bucket,
    CLIENT_IP_HEADER: "x-nf-client-connection-ip",
    // Asked for by the team for the Netlify site; this app does not read them.
    ...Object.fromEntries(
      Object.entries(envFile(process.env.DEPLOY_ENV_FILE || ".env.supabase")!)
        .filter(([k, v]) => k.startsWith("VITE_") && v)
        .map(([k, v]) => [k, v!]),
    ),
  };
  writeFileSync(
    path.resolve(root, out),
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n") + "\n",
  );
  console.log(
    `Đã ghi ${out} (${Object.keys(values).length} biến, không in giá trị).` +
      (old ? " Giữ nguyên khóa cũ." : " Đã sinh khóa mới.") +
      "\nGửi file này cho Đạt qua kênh riêng. Không commit, không dán vào nhóm chat.",
  );
});

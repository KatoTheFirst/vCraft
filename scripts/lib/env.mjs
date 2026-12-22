// Shared by scripts/setup.mjs and scripts/doctor.mjs. No dependencies, so both
// work before `npm install`.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { parseEnv } from "node:util";

export const root = path.resolve(import.meta.dirname, "../..");
export const envPath = path.join(root, ".env");
export const readEnv = (file = envPath) =>
  existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : null;

export function nodeOk(version = process.versions.node) {
  const [major, minor] = version.split(".").map(Number);
  return major > 22 || (major === 22 && minor >= 12);
}

// Setup migrates and seeds: it must never reach a shared or cloud database.
export function isLocalDatabase(url) {
  if (!URL.canParse(url ?? "")) return false;
  const u = new URL(url);
  // ?host= would override the host in the address.
  return (
    /^postgres(ql)?:$/.test(u.protocol) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) &&
    !u.searchParams.has("host")
  );
}

const secret = (bytes = 32) => randomBytes(bytes).toString("base64url");
export function newEnv({ port = 5434, databaseUrl } = {}) {
  const password = secret(18);
  return {
    ...(!databaseUrl && { POSTGRES_PASSWORD: password, DB_PORT: String(port) }),
    DATABASE_URL:
      databaseUrl ?? `postgresql://vcraft:${password}@localhost:${port}/vcraft`,
    SESSION_SECRET: secret(),
    QR_SIGNING_SECRET: secret(),
    PUBLIC_APP_URL: "http://localhost:3000",
    MEDIA_STORAGE_DIR: path.join(root, ".vcraft-media").replaceAll("\\", "/"),
    // Always has letters and a digit, as the demo seed requires.
    DEMO_PASSWORD: "Vc1-" + secret(12),
  };
}
// Creates the file only when it is not there; an existing .env is never touched.
export function createEnv(values, file = envPath) {
  const text = Object.entries(values)
    .map(([k, v]) => `${k}="${v}"`)
    .join("\n");
  try {
    writeFileSync(file, text + "\n", { flag: "wx", mode: 0o600 });
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
}

export const portInUse = (port, host = "127.0.0.1") =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (used) => {
      socket.destroy();
      resolve(used);
    };
    socket.setTimeout(1500, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });

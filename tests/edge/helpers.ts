// Shared harness for tests/edge/*.test.ts (not a test file itself).
// Every response goes through assertNo500, so any crash fails the test.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { PrismaClient, type Approval } from "@prisma/client";
export const base = process.env.TEST_BASE_URL ?? "";
export const skip =
  !process.env.TEST_BASE_URL || !process.env.TEST_DATABASE_URL;
export const password = "Bienkiemthu1-" + randomUUID().slice(0, 8);
let shared: PrismaClient | undefined;
export const prisma = () =>
  (shared ??= new PrismaClient({
    datasourceUrl: process.env.TEST_DATABASE_URL,
  }));
export type Res = {
  status: number;
  text: string;
  // Parsed JSON response body; shape differs per endpoint.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any;
  location: string | null;
  type: string;
  bytes: Buffer;
};
type Options = {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  // null: send no Origin header at all.
  origin?: string | null;
  headers?: Record<string, string>;
};
// Admin pages render error.tsx with status 200; treat that as a crash too.
const crashMarkers = [
  "Không tải được trang quản trị",
  "Application error",
  "Internal Server Error",
];
export function assertNo500(res: Res, label: string) {
  assert.ok(
    res.status < 500,
    `${label} → ${res.status} ${res.text.slice(0, 200)}`,
  );
  for (const m of crashMarkers)
    assert.ok(!res.text.includes(m), `${label} rendered an error page`);
  if (res.json && typeof res.json.message === "string")
    assert.doesNotMatch(
      res.json.message,
      /at \w+ \(|PrismaClient|ConnectorError/,
      `${label} leaked internals`,
    );
}
export function client() {
  let cookie = "";
  const call = async (path: string, o: Options = {}): Promise<Res> => {
    const method = o.method ?? "GET";
    const headers: Record<string, string> = { ...o.headers };
    if (cookie) headers.cookie = cookie;
    const origin = o.origin === undefined ? base : o.origin;
    if (method !== "GET" && origin) headers.origin = origin;
    if (o.json !== undefined) headers["content-type"] ??= "application/json";
    const r = await fetch(base + path, {
      method,
      headers,
      redirect: "manual",
      body:
        o.json !== undefined
          ? typeof o.json === "string"
            ? o.json
            : JSON.stringify(o.json)
          : o.body,
    });
    const set = r.headers
      .getSetCookie()
      .find((c) => c.startsWith("vcraft_session="));
    if (set) cookie = set.split(";")[0];
    const type = r.headers.get("content-type") ?? "";
    const bytes = Buffer.from(await r.arrayBuffer());
    const text = type.startsWith("image/") ? "" : bytes.toString("utf8");
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    const res = {
      status: r.status,
      text,
      json,
      location: r.headers.get("location"),
      type,
      bytes,
    };
    assertNo500(res, `${method} ${path}`);
    return res;
  };
  return Object.assign(call, {
    cookie: () => cookie,
    setCookie: (value: string) => (cookie = value),
  });
}
export type Client = ReturnType<typeof client>;
export async function login(email: string) {
  const c = client();
  const r = await c("/api/v1/auth/login", {
    method: "POST",
    json: { email, password },
  });
  assert.equal(r.status, 200, "login " + email);
  return c;
}
// Self-registered user; artisans start PENDING and can be moved by SQL,
// standing in for the admin decision (covered by tests/admin.test.ts).
export async function newUser(
  role: "BUYER" | "ARTISAN",
  approval: Approval = "PENDING",
  name = "Biên " + role,
) {
  const email = `edge-${role.toLowerCase()}-${randomUUID()}@example.test`;
  const reg = await client()("/api/v1/auth/register", {
    method: "POST",
    json: { name, email, phone: "0912345678", password, role },
  });
  assert.equal(reg.status, 201, "register " + email);
  const profile =
    role === "ARTISAN"
      ? await prisma().artisanProfile.update({
          where: {
            userId: (
              await prisma().user.findUniqueOrThrow({ where: { email } })
            ).id,
          },
          data: { approval },
        })
      : null;
  return { call: await login(email), email, profile };
}
export async function newAdmin() {
  const email = `edge-admin-${randomUUID()}@example.test`;
  await prisma().user.create({
    data: {
      email,
      name: "BQL biên",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(password, 10),
    },
  });
  return { call: await login(email), email };
}
export const png = (w = 32, h = w) =>
  sharp({ create: { width: w, height: h, channels: 3, background: "#c9a27e" } })
    .png()
    .toBuffer();
export function uploadForm(
  purpose: string,
  files: { data: Uint8Array; type: string; name?: string }[],
) {
  const f = new FormData();
  f.set("purpose", purpose);
  files.forEach((x, i) =>
    f.append(
      "files",
      new Blob([new Uint8Array(x.data)], { type: x.type }),
      x.name ?? `f${i}.png`,
    ),
  );
  return f;
}
export const days = (n: number) =>
  new Date(Date.now() + n * 86_400_000).toISOString();
export const product = (extra: Record<string, unknown> = {}) => ({
  name: "Bình biên " + randomUUID().slice(0, 6),
  category: "Bình hoa",
  price: 100000,
  story: "",
  images: [],
  published: true,
  ...extra,
});

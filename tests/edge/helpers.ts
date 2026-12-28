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
// The seven fixed product categories (src/shared/lib/product-categories.ts).
export const CATEGORIES = [
  "Trà cụ",
  "Đồ bàn ăn",
  "Bình hoa",
  "Cốc và tách",
  "Gốm trang trí",
  "Chậu cây",
  "Đồ gia dụng",
] as const;
// A public product as they were before publishing needed a batch log with an
// image (B33): saved through the API, then switched on in the database. The rule
// itself is tested in tests/edge/publish.test.ts.
export async function listProduct(
  call: Client,
  json: Record<string, unknown>,
): Promise<Res> {
  const r = await call("/api/v1/products", {
    method: "POST",
    json: { ...json, published: false },
  });
  if (r.status !== 201 || json.published === false) return r;
  await prisma().product.update({
    where: { id: r.json.data.id },
    data: { published: true },
  });
  r.json.data.published = true;
  return r;
}
type Quote = { id: string; version: number };
// A draft request of any size. The API refuses one under the wholesale minimum,
// so a smaller one is made at the minimum and then set in the database.
export async function createRequest(
  call: Client,
  json: Record<string, unknown> & { quantity: number },
): Promise<Res> {
  const r = await call("/api/v1/quotes", {
    method: "POST",
    json: { ...json, quantity: Math.max(json.quantity, 10) },
  });
  if (r.status === 201 && json.quantity < 10)
    await prisma().quoteRequest.update({
      where: { id: r.json.data.id },
      data: { quantity: json.quantity },
    });
  return r;
}
// A wholesale order with one approved workshop that has bid on it. Each test
// file uses its own category: "send" invites every approved workshop that has a
// published product there, so extra invitees (who never bid) are expected.
export async function quoteWorld(
  category: string,
  opts: { quantity?: number; unitPrice?: number } = {},
) {
  const { quantity = 60, unitPrice = 420_000 } = opts;
  const artisan = await newUser("ARTISAN", "APPROVED");
  const listed = await listProduct(artisan.call, product({ category }));
  assert.equal(listed.status, 201, listed.text);
  const buyer = await newUser("BUYER");
  const patch = (c: Client, q: Quote, body: Record<string, unknown>) =>
    c(`/api/v1/quotes/${q.id}`, {
      method: "PATCH",
      json: { ...body, version: q.version },
    });
  const draft = await createRequest(buyer.call, {
    category,
    description: "Đơn sỉ kiểm thử",
    quantity,
    budget: null,
    deadline: days(30),
  });
  assert.equal(draft.status, 201, draft.text);
  const bid = (q: Quote, price = unitPrice) =>
    patch(artisan.call, q, {
      action: "bid",
      unitPrice: price,
      quantity,
      completionDate: days(10),
    });
  const bidId = async (q: Quote) =>
    (
      await prisma().quoteBid.findFirstOrThrow({
        where: { requestId: q.id, artisanId: artisan.profile!.id },
      })
    ).id;
  return {
    artisan,
    buyer,
    draft: draft.json.data as Quote,
    patch,
    bid,
    bidId,
    quantity,
    unitPrice,
  };
}

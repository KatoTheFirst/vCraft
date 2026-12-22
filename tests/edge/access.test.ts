// 8.2 group 2: every protected route × every role, plus IDOR, mass
// assignment, Origin and revoked sessions. The table below is the
// contract documented in docs/edge-testing.md.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  client,
  days,
  login,
  newAdmin,
  newUser,
  password,
  png,
  prisma,
  product,
  skip,
  uploadForm,
  type Client,
} from "./helpers";
type Role =
  | "anon"
  | "buyer"
  | "buyer2"
  | "pending"
  | "suspended"
  | "other"
  | "owner"
  | "admin";
const roles: Role[] = [
  "anon",
  "buyer",
  "buyer2",
  "pending",
  "suspended",
  "other",
  "owner",
  "admin",
];
// Expected status per role, in the order of `roles`.
type Row = [
  label: string,
  method: string,
  path: string,
  body: unknown,
  expected: number[],
];
// Expected status per role, in the order of `roles`.
type Statuses = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
const ARTISAN_PAGE: Statuses = [307, 307, 307, 200, 200, 200, 200, 307];
const BUYER_PAGE: Statuses = [307, 200, 200, 307, 307, 307, 307, 307];
const ADMIN_PAGE: Statuses = [307, 307, 307, 307, 307, 307, 307, 200];
const PUBLIC_PAGE: Statuses = [200, 200, 200, 200, 200, 200, 200, 200];
const pageRows = (...specs: [string, Statuses][]): Row[] =>
  specs.map(([path, expected]) => [
    "Trang " + path.replace(/\/[a-z0-9]{20,}$/, "/{id}"),
    "GET",
    path,
    undefined,
    expected,
  ]);
async function world() {
  const owner = await newUser("ARTISAN", "APPROVED");
  const other = await newUser("ARTISAN", "APPROVED");
  const pending = await newUser("ARTISAN", "PENDING");
  const suspended = await newUser("ARTISAN", "SUSPENDED");
  const buyer = await newUser("BUYER");
  const buyer2 = await newUser("BUYER");
  const admin = await newAdmin();
  const created = await owner.call("/api/v1/products", {
    method: "POST",
    json: product(),
  });
  const pid = created.json.data.id as string;
  const code = (
    await owner.call(`/api/v1/products/${pid}/batches`, {
      method: "POST",
      json: { quantity: 5 },
    })
  ).json.data.code as string;
  const log = { occurredAt: days(-1), title: "Luyện đất", images: [] };
  const logId = (
    await owner.call(`/api/v1/batches/${code}/logs`, {
      method: "POST",
      json: log,
    })
  ).json.data.id as string;
  const media = (
    await owner.call("/api/v1/uploads", {
      method: "POST",
      body: uploadForm("workshop", [{ data: await png(), type: "image/png" }]),
    })
  ).json.data[0].url as string;
  const quote = (
    await buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category: "Bình hoa",
        description: "Đơn của buyer",
        quantity: 5,
        budget: null,
        deadline: days(30),
      },
    })
  ).json.data;
  const calls: Record<Role, Client> = {
    anon: client(),
    buyer: buyer.call,
    buyer2: buyer2.call,
    pending: pending.call,
    suspended: suspended.call,
    other: other.call,
    owner: owner.call,
    admin: admin.call,
  };
  return {
    calls,
    pid,
    code,
    logId,
    log,
    media,
    quote,
    target: pending.profile!.id,
    slug: owner.profile!.slug,
    owner,
  };
}
test("route × role matrix", { skip }, async () => {
  const w = await world();
  const upload = () =>
    uploadForm("workshop", [{ data: Buffer.from("x"), type: "image/png" }]);
  //                                                                       anon buyer buyer2 pend susp other owner admin
  const rows: Row[] = [
    [
      "Đọc hồ sơ xưởng",
      "GET",
      "/api/v1/workshop",
      undefined,
      [401, 403, 403, 200, 403, 200, 200, 403],
    ],
    [
      "Sửa hồ sơ xưởng (body rỗng)",
      "PUT",
      "/api/v1/workshop",
      {},
      [401, 403, 403, 400, 403, 400, 400, 403],
    ],
    [
      "Tải ảnh (ảnh hỏng)",
      "POST",
      "/api/v1/uploads",
      "upload",
      [401, 403, 403, 415, 403, 415, 415, 403],
    ],
    [
      "Tạo sản phẩm (body rỗng)",
      "POST",
      "/api/v1/products",
      {},
      [401, 403, 403, 403, 403, 400, 400, 403],
    ],
    [
      "Sửa sản phẩm của chủ xưởng",
      "PUT",
      `/api/v1/products/${w.pid}`,
      product(),
      [401, 403, 403, 403, 403, 404, 200, 403],
    ],
    [
      "Tạo lô trên sản phẩm",
      "POST",
      `/api/v1/products/${w.pid}/batches`,
      { quantity: 1 },
      [401, 403, 403, 403, 403, 404, 201, 403],
    ],
    [
      "Thêm mốc vào lô",
      "POST",
      `/api/v1/batches/${w.code}/logs`,
      w.log,
      [401, 403, 403, 403, 403, 404, 201, 403],
    ],
    [
      "Sửa mốc",
      "PUT",
      `/api/v1/batches/${w.code}/logs/${w.logId}`,
      w.log,
      [401, 403, 403, 403, 403, 404, 200, 403],
    ],
    [
      "Tải QR của lô",
      "GET",
      `/api/v1/batches/${w.code}/qr?format=png`,
      undefined,
      [401, 403, 403, 403, 403, 404, 200, 403],
    ],
    [
      "Phát hành QR",
      "POST",
      `/api/v1/batches/${w.code}/qr`,
      {},
      [401, 403, 403, 403, 403, 404, 200, 403],
    ],
    [
      "Danh sách báo giá",
      "GET",
      "/api/v1/quotes",
      undefined,
      [401, 200, 200, 403, 403, 200, 200, 403],
    ],
    [
      "Tạo yêu cầu báo giá (body rỗng)",
      "POST",
      "/api/v1/quotes",
      {},
      [401, 400, 400, 403, 403, 403, 403, 403],
    ],
    [
      "Gửi yêu cầu báo giá của buyer",
      "PATCH",
      `/api/v1/quotes/${w.quote.id}`,
      { action: "send", version: 999 },
      [401, 409, 404, 403, 403, 403, 403, 403],
    ],
    [
      "Danh sách kiểm duyệt",
      "GET",
      "/api/v1/admin/workshops",
      undefined,
      [401, 403, 403, 403, 403, 403, 403, 200],
    ],
    [
      "Chi tiết kiểm duyệt",
      "GET",
      `/api/v1/admin/workshops/${w.target}`,
      undefined,
      [401, 403, 403, 403, 403, 403, 403, 200],
    ],
    [
      "Duyệt (version cũ)",
      "PATCH",
      `/api/v1/admin/workshops/${w.target}`,
      { approval: "APPROVED", version: 999 },
      [401, 403, 403, 403, 403, 403, 403, 409],
    ],
    [
      "Ảnh chưa gắn của chủ xưởng",
      "GET",
      w.media,
      undefined,
      [404, 404, 404, 404, 404, 404, 200, 404],
    ],
    [
      "Danh sách tin (admin)",
      "GET",
      "/api/v1/admin/news",
      undefined,
      [401, 403, 403, 403, 403, 403, 403, 200],
    ],
    [
      "Đăng tin (body rỗng)",
      "POST",
      "/api/v1/admin/news",
      {},
      [401, 403, 403, 403, 403, 403, 403, 400],
    ],
    [
      "Đọc bài (id lạ)",
      "GET",
      "/api/v1/admin/news/khong-co",
      undefined,
      [401, 403, 403, 403, 403, 403, 403, 404],
    ],
    [
      "Sửa bài (body rỗng)",
      "PUT",
      "/api/v1/admin/news/khong-co",
      {},
      [401, 403, 403, 403, 403, 403, 403, 400],
    ],
    [
      "Ghim bài (id lạ)",
      "PATCH",
      "/api/v1/admin/news/khong-co",
      { pinned: true },
      [401, 403, 403, 403, 403, 403, 403, 404],
    ],
    [
      "Xóa bài (body rỗng)",
      "DELETE",
      "/api/v1/admin/news/khong-co",
      {},
      [401, 403, 403, 403, 403, 403, 403, 400],
    ],
    [
      "Tải ảnh tin (không có tệp)",
      "POST",
      "/api/v1/admin/news/images",
      {},
      [401, 403, 403, 403, 403, 403, 403, 415],
    ],
    [
      "Giải ngân hoặc hoàn tiền (khoản không tồn tại)",
      "POST",
      "/api/v1/admin/payments/khong-co",
      {
        action: "release",
        reason: "Kiểm thử quyền",
        seen: { deliveredQuantity: 0, disputed: false },
      },
      [401, 403, 403, 403, 403, 403, 403, 404],
    ],
    [
      "Số liệu quản trị",
      "GET",
      "/api/v1/admin/stats",
      undefined,
      [401, 403, 403, 403, 403, 403, 403, 200],
    ],
    // Account (buyers only) and public news.
    [
      "Đổi thông tin tài khoản (body rỗng)",
      "PATCH",
      "/api/v1/account",
      {},
      [401, 400, 400, 403, 403, 403, 403, 403],
    ],
    [
      "Đổi mật khẩu (body rỗng)",
      "POST",
      "/api/v1/account/password",
      {},
      [401, 400, 400, 403, 403, 403, 403, 403],
    ],
    [
      "Tìm tin tức",
      "GET",
      "/api/v1/news?q=gom",
      undefined,
      [200, 200, 200, 200, 200, 200, 200, 200],
    ],
    // Pages. A redirect (307) is the guard: anonymous goes to /login, a wrong
    // role goes to its own dashboard. Pending and suspended artisans may open
    // the artisan pages, which show a notice instead of the forms.
    ...pageRows(
      ["/dashboard", [307, 307, 307, 307, 307, 307, 307, 307]],
      ["/dashboard/artisan", ARTISAN_PAGE],
      ["/dashboard/artisan/profile", ARTISAN_PAGE],
      ["/dashboard/artisan/products", ARTISAN_PAGE],
      ["/dashboard/artisan/quotes", ARTISAN_PAGE],
      ["/dashboard/buyer", BUYER_PAGE],
      ["/dashboard/buyer/quotes", BUYER_PAGE],
      ["/dashboard/buyer/orders", BUYER_PAGE],
      // Old URLs now only redirect.
      ["/dashboard/admin", [307, 307, 307, 307, 307, 307, 307, 307]],
      ["/dashboard/quotes", [307, 307, 307, 307, 307, 307, 307, 307]],
      ["/admin", ADMIN_PAGE],
      ["/admin/workshops", ADMIN_PAGE],
      [`/admin/workshops/${w.target}`, ADMIN_PAGE],
      ["/admin/news", ADMIN_PAGE],
      ["/admin/news/new", ADMIN_PAGE],
      ["/admin/orders", ADMIN_PAGE],
      ["/products", PUBLIC_PAGE],
      [`/products/${w.pid}`, PUBLIC_PAGE],
      ["/map", PUBLIC_PAGE],
      ["/news", PUBLIC_PAGE],
      [`/artisan/${w.slug}`, PUBLIC_PAGE],
      [`/trace/${w.code}`, PUBLIC_PAGE],
    ),
  ];
  const failures: string[] = [];
  for (const [label, method, path, body, expected] of rows)
    for (const [i, role] of roles.entries()) {
      const r = await w.calls[role](path, {
        method,
        ...(body === "upload"
          ? { body: upload() }
          : body === undefined
            ? {}
            : { json: body }),
      });
      if (r.status !== expected[i])
        failures.push(
          `${label} [${role}] ${method} ${path}: mong đợi ${expected[i]}, nhận ${r.status}`,
        );
      if (r.status === 307 && role === "anon")
        assert.match(r.location ?? "", /\/login$/, label);
    }
  assert.deepEqual(failures, []);
});
test("registration cannot pick ADMIN or smuggle fields", { skip }, async () => {
  const anon = client();
  const base = { name: "Kẻ gian", phone: "0912345678", password };
  for (const extra of [
    { role: "ADMIN" },
    { role: "BUYER", approval: "APPROVED" },
    { role: "ARTISAN", passwordHash: "x" },
    { role: "BUYER", id: "admin" },
  ]) {
    const email = `smuggle-${randomUUID()}@example.test`;
    const r = await anon("/api/v1/auth/register", {
      method: "POST",
      json: { ...base, email, ...extra },
    });
    assert.equal(r.status, 400, JSON.stringify(extra));
    assert.equal(await prisma().user.count({ where: { email } }), 0);
  }
});
test(
  "mass assignment: write APIs reject fields they do not own",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const other = await newUser("ARTISAN", "APPROVED");
    const buyer = await newUser("BUYER");
    const admin = await newAdmin();
    const mine = await owner.call("/api/v1/workshop");
    const profile = {
      name: "Xưởng",
      story: "",
      familyHistory: "",
      latitude: null,
      longitude: null,
      isOpen: false,
      images: [],
      certificates: [],
      version: mine.json.data.version,
    };
    const tries: [Client, string, string, unknown][] = [
      [
        owner.call,
        "PUT",
        "/api/v1/workshop",
        { ...profile, approval: "APPROVED" },
      ],
      [
        owner.call,
        "PUT",
        "/api/v1/workshop",
        { ...profile, slug: "chiem-slug" },
      ],
      [
        owner.call,
        "POST",
        "/api/v1/products",
        product({ artisanId: other.profile!.id }),
      ],
      [owner.call, "POST", "/api/v1/products", product({ id: "co-dinh" })],
      [
        buyer.call,
        "POST",
        "/api/v1/quotes",
        {
          category: "Cốc và tách",
          description: "x",
          quantity: 1,
          budget: null,
          deadline: days(5),
          buyerId: "khac",
          state: "DELIVERED",
        },
      ],
      [
        admin.call,
        "PATCH",
        `/api/v1/admin/workshops/${owner.profile!.id}`,
        {
          approval: "SUSPENDED",
          version: 0,
          reviewNote: "Thử thêm trường",
          role: "ADMIN",
        },
      ],
    ];
    for (const [call, method, path, json] of tries)
      assert.equal(
        (await call(path, { method, json })).status,
        400,
        `${method} ${path} ${JSON.stringify(json)}`,
      );
    const after = await prisma().artisanProfile.findUniqueOrThrow({
      where: { id: owner.profile!.id },
      include: { user: true },
    });
    assert.equal(after.approval, "APPROVED");
    assert.equal(after.user.role, "ARTISAN");
    assert.equal(
      await prisma().product.count({ where: { artisanId: other.profile!.id } }),
      0,
    );
  },
);
test(
  "write APIs check Origin; a missing Origin is not a browser cross-site request",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const writes: [string, string, unknown][] = [
      ["POST", "/api/v1/products", product()],
      ["PUT", "/api/v1/workshop", {}],
      ["POST", "/api/v1/auth/logout", undefined],
    ];
    for (const origin of [
      "https://evil.example",
      "null",
      "http://localhost:3001.evil.example",
    ])
      for (const [method, path, json] of writes) {
        const r = await owner.call(path, { method, json, origin });
        assert.equal(r.status, 403, `${origin} ${method} ${path}`);
      }
    // Without Origin the request goes through to normal validation (SameSite=Lax
    // keeps browsers from sending the cookie cross-site); documented limit.
    assert.equal(
      (
        await owner.call("/api/v1/workshop", {
          method: "PUT",
          json: {},
          origin: null,
        })
      ).status,
      400,
    );
    assert.equal(
      (await owner.call("/api/v1/workshop")).status,
      200,
      "still logged in",
    );
  },
);
test("a session cookie is useless after logout", { skip }, async () => {
  const { call, email } = await newUser("ARTISAN", "APPROVED");
  const stolen = call.cookie();
  assert.equal(
    (await call("/api/v1/auth/logout", { method: "POST" })).status,
    200,
  );
  const replay = client();
  replay.setCookie(stolen);
  assert.equal((await replay("/api/v1/workshop")).status, 401);
  assert.equal(
    (await replay("/api/v1/products", { method: "POST", json: product() }))
      .status,
    401,
  );
  // Logging in again issues a different session; the old cookie stays dead.
  const again = await login(email);
  assert.notEqual(again.cookie(), stolen);
  assert.equal((await replay("/api/v1/workshop")).status, 401);
});

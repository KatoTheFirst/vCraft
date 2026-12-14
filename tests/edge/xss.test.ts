// 8.2 group 4: stored and reflected XSS. Payloads go into every field a
// user can type, then the full HTML (including RSC flight data in <script>)
// is searched for the raw markup.
import test from "node:test";
import assert from "node:assert/strict";
import {
  client,
  days,
  newAdmin,
  newUser,
  prisma,
  product,
  skip,
  type Res,
} from "./helpers";
const MARK = "xss9";
// Fits every field limit (≤ 120 chars) and stays recognisable when escaped.
const payload = (field: string) =>
  `${MARK}${field}<script>alert(1)</script>"><img src=x onerror=alert(1)></title><svg onload=alert(1)>😀‮`;
const raw = [
  /<script>alert\(1\)<\/script>/i,
  /<img src=x onerror/i,
  /<svg onload/i,
  /<\/title><svg/i,
];
function assertEscaped(res: Res, label: string, fields: string[]) {
  assert.equal(res.status, 200, label);
  for (const r of raw)
    assert.doesNotMatch(res.text, r, `${label}: raw payload ${r} in HTML`);
  // The page must actually show the value, so the test is not vacuous.
  for (const f of fields)
    assert.ok(res.text.includes(MARK + f), `${label}: ${f} not rendered`);
}
test(
  "stored XSS: every user-entered field renders escaped",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED", payload("owner"));
    const { call } = owner;
    const mine = (await call("/api/v1/workshop")).json.data;
    const saved = await call("/api/v1/workshop", {
      method: "PUT",
      json: {
        name: payload("ws"),
        story: payload("story"),
        familyHistory: payload("history"),
        latitude: 21,
        longitude: 105.9,
        isOpen: true,
        images: [],
        certificates: [],
        version: mine.version,
      },
    });
    assert.equal(saved.status, 200);
    const created = await call("/api/v1/products", {
      method: "POST",
      json: product({
        name: payload("pname"),
        story: payload("pstory"),
      }),
    });
    assert.equal(created.status, 201);
    const pid = created.json.data.id;
    const code = (
      await call(`/api/v1/products/${pid}/batches`, {
        method: "POST",
        json: { quantity: 2 },
      })
    ).json.data.code;
    assert.equal(
      (
        await call(`/api/v1/batches/${code}/logs`, {
          method: "POST",
          json: { occurredAt: days(-1), title: payload("log"), images: [] },
        })
      ).status,
      201,
    );
    const slug = (await call("/api/v1/workshop")).json.data.slug;
    const anon = client();
    assertEscaped(await anon("/artisan/" + slug), "trang xưởng", [
      "ws",
      "story",
      "history",
    ]);
    assertEscaped(await anon("/products/" + pid), "trang sản phẩm", [
      "pname",
      "pstory",
      "log",
    ]);
    assertEscaped(await anon("/trace/" + code), "trang truy xuất", [
      "pname",
      "log",
    ]);
    // The dashboard was split: workshop text lives on /profile, products on /products.
    assertEscaped(
      await call("/dashboard/artisan/profile"),
      "dashboard hồ sơ xưởng",
      ["ws", "story", "history"],
    );
    assertEscaped(
      await call("/dashboard/artisan/products"),
      "dashboard sản phẩm",
      ["pname", "log"],
    );
    // Quotes: description and category shown to the buyer.
    const buyer = await newUser("BUYER", "PENDING", payload("buyer"));
    assert.equal(
      (
        await buyer.call("/api/v1/quotes", {
          method: "POST",
          json: {
            category: "Bình hoa",
            description: payload("qdesc"),
            quantity: 3,
            budget: null,
            deadline: days(20),
          },
        })
      ).status,
      201,
    );
    assertEscaped(
      await buyer.call("/dashboard/buyer/quotes"),
      "trang báo giá",
      ["qdesc"],
    );
    assertEscaped(await buyer.call("/dashboard/buyer"), "dashboard khách", [
      "buyer",
    ]);
    // Admin views: owner name, workshop texts and the review note.
    const { call: admin } = await newAdmin();
    const pending = await newUser("ARTISAN", "PENDING", payload("pend"));
    const r = await admin(`/api/v1/admin/workshops/${pending.profile!.id}`, {
      method: "PATCH",
      json: {
        approval: "REJECTED",
        version: pending.profile!.version,
        reviewNote: payload("note"),
      },
    });
    assert.equal(r.status, 200);
    assertEscaped(
      await admin(`/admin/workshops/${pending.profile!.id}`),
      "chi tiết kiểm duyệt",
      ["pend", "note"],
    );
    assertEscaped(
      await admin(`/admin/workshops/${owner.profile!.id}`),
      "chi tiết xưởng đã duyệt",
      ["ws", "story", "history", "owner"],
    );
    assertEscaped(
      await admin(
        "/admin/workshops?status=APPROVED&q=" + encodeURIComponent(MARK + "ws"),
      ),
      "danh sách kiểm duyệt",
      ["ws", "owner"],
    );
  },
);
test(
  "reflected XSS: URL parameters are never echoed raw",
  { skip },
  async () => {
    const { call: admin } = await newAdmin();
    const buyer = await newUser("BUYER");
    const evil = encodeURIComponent(payload("url"));
    const pages: [string, ReturnType<typeof client>][] = [
      [`/admin/workshops?q=${evil}&status=${evil}&page=${evil}`, admin],
      [`/dashboard/buyer/quotes?page=${evil}`, buyer.call],
      [`/login?registered=${evil}`, client()],
    ];
    for (const [path, call] of pages) {
      const res = await call(path);
      assert.equal(res.status, 200, path);
      for (const r of raw)
        assert.doesNotMatch(res.text, r, `${path}: raw payload`);
    }
    // The search box shows the query back, escaped.
    const search = await admin(
      `/admin/workshops?q=${encodeURIComponent('"><img src=x onerror=alert(1)>')}`,
    );
    assert.doesNotMatch(search.text, /<img src=x onerror/);
    for (const path of [
      `/products/${evil}`,
      `/trace/${evil}`,
      `/artisan/${evil}`,
      `/admin/workshops/${evil}`,
    ]) {
      const res = await (path.startsWith("/admin") ? admin : client())(path);
      assert.ok([400, 404].includes(res.status), `${path} → ${res.status}`);
      for (const r of raw)
        assert.doesNotMatch(res.text, r, `${path}: raw payload`);
    }
  },
);
test("javascript: URLs cannot be stored as image links", { skip }, async () => {
  const { call } = await newUser("ARTISAN", "APPROVED");
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.example/x.png",
    "/media/../../etc/web",
  ]) {
    assert.equal(
      (
        await call("/api/v1/products", {
          method: "POST",
          json: product({ images: [url] }),
        })
      ).status,
      400,
      url,
    );
    const mine = (await call("/api/v1/workshop")).json.data;
    assert.equal(
      (
        await call("/api/v1/workshop", {
          method: "PUT",
          json: {
            name: "Xưởng",
            story: "",
            familyHistory: "",
            latitude: null,
            longitude: null,
            isOpen: false,
            images: [url],
            certificates: [],
            version: mine.version,
          },
        })
      ).status,
      400,
      url,
    );
  }
  assert.equal(
    await prisma().product.count({
      where: { images: { has: "javascript:alert(1)" } },
    }),
    0,
  );
});
test(
  "markup in a category is rejected, never stored or shown",
  { skip },
  async () => {
    const evil = "<script>alert(1)</script>";
    const owner = await newUser("ARTISAN", "APPROVED");
    const buyer = await newUser("BUYER");
    for (const body of [
      product({ category: evil }),
      product({ extraCategories: [evil] }),
      product({ category: "Bình hoa", extraCategories: ["Trà cụ", evil] }),
    ])
      assert.equal(
        (await owner.call("/api/v1/products", { method: "POST", json: body }))
          .status,
        400,
        JSON.stringify(body).slice(0, 80),
      );
    const quote = {
      category: evil,
      description: "x",
      quantity: 1,
      budget: null,
      deadline: days(5),
    };
    assert.equal(
      (await buyer.call("/api/v1/quotes", { method: "POST", json: quote }))
        .status,
      400,
    );
    assert.equal(
      await prisma().product.count({ where: { category: evil } }),
      0,
    );
    assert.equal(
      await prisma().quoteRequest.count({ where: { category: evil } }),
      0,
    );
  },
);

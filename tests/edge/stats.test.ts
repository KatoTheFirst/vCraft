// B.4 and the former shell screens: figures on the page come from the database.
import test from "node:test";
import assert from "node:assert/strict";
import { monthOf, recentMonths } from "../../src/shared/lib/quote-states";
import { returnPath } from "../../src/shared/lib/return-path";
import {
  base,
  client,
  newAdmin,
  newUser,
  prisma,
  product,
  quoteWorld,
  skip,
  listProduct,
} from "./helpers";
test("months are counted in Vietnam time", () => {
  // 31/12 18:00 UTC is already January in Bát Tràng.
  const now = new Date("2026-12-31T18:00:00Z");
  assert.deepEqual(recentMonths(now, 3), ["2026-11", "2026-12", "2027-01"]);
  assert.equal(monthOf(now), "2027-01");
});
test("login only returns to the quote form or a public page", () => {
  for (const ok of [
    "/dashboard/buyer/quotes?category=" + encodeURIComponent("Trà cụ"),
    "/products?q=%C3%A1m+tr%C3%A0&page=2",
    "/products/demo-sp-am-men-lam",
    "/artisan/lam-giang",
    "/map",
    "/news",
  ])
    assert.equal(returnPath(ok), ok);
  for (const evil of [
    "//evil.test",
    "https://evil.test",
    "/\\evil.test",
    "/dashboard/buyer/quotes?category=x&next=//evil",
    "/dashboard/buyer/quotes/../../x",
    "javascript:alert(1)",
    "/products//evil.test",
    "/products/../login",
    "/products?next=https://evil.test",
    "/login",
    "/api/v1/auth/logout",
    ["/dashboard"],
    undefined,
  ])
    assert.equal(returnPath(evil), "/dashboard", String(evil));
});
test("admin stats equal what the database holds", { skip }, async () => {
  const admin = await newAdmin();
  const db = prisma();
  const read = async () => ({
    activeWorkshops: await db.artisanProfile.count({
      where: { approval: "APPROVED", user: { role: "ARTISAN" } },
    }),
    qrBatches: await db.productionBatch.count({
      where: { qrIssuedAt: { not: null } },
    }),
    buyers: await db.user.count({ where: { role: "BUYER" } }),
    delivered: await db.quoteRequest.count({ where: { state: "DELIVERED" } }),
  });
  // Other test files write at the same time: compare over a quiet moment.
  for (let attempt = 0; attempt < 240; attempt++) {
    const before = await read();
    const r = await admin.call("/api/v1/admin/stats");
    assert.equal(r.status, 200, r.text);
    const after = await read();
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      await new Promise((done) => setTimeout(done, 500));
      continue;
    }
    const d = r.json.data;
    assert.deepEqual(
      {
        activeWorkshops: d.activeWorkshops,
        qrBatches: d.qrBatches,
        buyers: d.buyers,
        delivered: d.quotes.find((q: { key: string }) => q.key === "DELIVERED")
          .value,
      },
      before,
    );
    return;
  }
  assert.fail("the database never stayed still long enough to compare");
});
test("admin overview has no invented figures", { skip }, async () => {
  const admin = await newAdmin();
  const page = (await admin.call("/admin")).text;
  for (const fake of ["Dữ liệu minh họa", "Đang trực tuyến", "Lượt xem"])
    assert.ok(!page.includes(fake), fake);
  assert.ok(page.includes("Lô đã cấp mã QR"));
  for (const call of [client(), (await newUser("BUYER")).call])
    assert.ok([401, 403].includes((await call("/api/v1/admin/stats")).status));
});
test(
  "buyer orders and workshop sales follow the accepted quote",
  { skip },
  async () => {
    const w = await quoteWorld("Trà cụ", { quantity: 7, unitPrice: 1000 });
    const before = (await w.buyer.call("/dashboard/buyer/orders")).text;
    assert.ok(before.includes("Chưa có đơn hàng"));
    const mine = async () =>
      (await w.buyer.call("/api/v1/quotes")).json.data.items[0];
    const draft = await mine();
    await w.patch(w.buyer.call, draft, { action: "send" });
    await w.bid(await mine());
    await w.patch(w.buyer.call, await mine(), {
      action: "accept",
      bidId: await w.bidId(await mine()),
    });
    const orders = (await w.buyer.call("/dashboard/buyer/orders")).text;
    assert.ok(orders.includes("Đã chốt xưởng"));
    assert.ok(orders.includes("7.000 ₫"), "7 × 1.000");
    assert.ok(
      orders.includes("/dashboard/buyer/quotes?id=" + draft.id),
      "link to the order",
    );
    const sales = (await w.artisan.call("/dashboard/artisan")).text;
    assert.ok(sales.includes("7.000 ₫"));
    assert.ok(!sales.includes("Đang phát triển"));
    // Another buyer's id in the link shows nothing of this order.
    const other = await newUser("BUYER");
    const peek = await other.call("/dashboard/buyer/quotes?id=" + draft.id);
    assert.ok(!peek.text.includes("Đơn sỉ kiểm thử"));
  },
);
test("product page offers one working quote button", { skip }, async () => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const pid = (await listProduct(owner.call, product({ category: "Trà cụ" })))
    .json.data.id as string;
  const anon = (await client()("/products/" + pid)).text;
  assert.ok(!anon.includes(">Đặt hàng<"));
  // Retail buttons are for guests and customers, not for workshop accounts.
  const own = (await owner.call("/products/" + pid)).text;
  for (const button of ["Thêm vào giỏ", "Mua ngay"]) {
    assert.ok(anon.includes(button), button);
    assert.ok(!own.includes(button), button);
  }
  assert.ok(!own.includes('href="/cart"'));
  assert.ok(anon.includes("Yêu cầu báo giá từ xưởng này"));
  assert.ok(anon.includes("/login?next="));
  const buyer = await newUser("BUYER");
  const form = await buyer.call(
    "/dashboard/buyer/quotes?category=" + encodeURIComponent("Trà cụ"),
  );
  assert.match(form.text, /<details open="">\s*<summary>Tạo yêu cầu mua sỉ/);
  assert.match(form.text, /<option value="Trà cụ" selected="">/);
});

test(
  "signing in leads a customer back, the others to their pages",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const artisan = await newUser("ARTISAN", "APPROVED");
    const admin = await newAdmin();
    const to = async (c: typeof buyer.call, path: string) => {
      const r = await c(path);
      assert.equal(r.status, 307, path);
      return new URL(r.location!, base).pathname;
    };
    const next = "?next=" + encodeURIComponent("/products/abc");
    for (const page of ["/login", "/register"]) {
      assert.equal(await to(buyer.call, page), "/");
      assert.equal(await to(buyer.call, page + next), "/products/abc");
      assert.equal(await to(buyer.call, page + "?next=//evil.test"), "/");
      assert.equal(await to(artisan.call, page + next), "/dashboard/artisan");
      assert.equal(await to(admin.call, page + next), "/dashboard/admin");
      assert.equal((await client()(page + next)).status, 200);
    }
  },
);
test("every page names itself in its tab", { skip }, async () => {
  const buyer = await newUser("BUYER");
  const admin = await newAdmin();
  const anon = client();
  const owner = await newUser("ARTISAN", "APPROVED");
  const item = product();
  const pid = (await listProduct(owner.call, item)).json.data.id as string;
  for (const [c, path, title] of [
    [anon, "/", "vCraft · Làng gốm Bát Tràng"],
    [anon, "/products", "Sản phẩm · vCraft"],
    [anon, "/products/" + pid, item.name + " · vCraft"],
    [anon, "/news", "Tin tức cộng đồng · vCraft"],
    [anon, "/map", "Bản đồ xưởng · vCraft"],
    [anon, "/login", "Đăng nhập · vCraft"],
    [buyer.call, "/dashboard/buyer/orders", "Đơn hàng · vCraft"],
    [admin.call, "/admin/workshops", "Quản lý nghệ nhân · vCraft"],
  ] as const)
    assert.ok((await c(path)).text.includes(`<title>${title}</title>`), path);
});

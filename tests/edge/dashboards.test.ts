// The dashboards were split per role (Hùng). The old "no rights" gate lived in
// dashboard/[role]; check that each new page still withholds the forms from
// workshops that may not use them, and that every wrong role is sent home.
import test from "node:test";
import assert from "node:assert/strict";
import { client, newAdmin, newUser, skip } from "./helpers";
const FORM = /Thêm sản phẩm|name="familyHistory"|Tạo yêu cầu/;
test(
  "pending, suspended and rejected workshops see notices instead of forms",
  { skip },
  async () => {
    const pending = await newUser("ARTISAN", "PENDING");
    const approved = await newUser("ARTISAN", "APPROVED");
    const suspended = await newUser("ARTISAN", "SUSPENDED");
    const rejected = await newUser("ARTISAN", "REJECTED");
    const get = async (
      u: { call: ReturnType<typeof client> },
      path: string,
    ) => {
      const r = await u.call(path);
      assert.equal(r.status, 200, path);
      return r.text;
    };
    // Products and quotes are for approved workshops only.
    for (const [who, u] of [
      ["pending", pending],
      ["suspended", suspended],
      ["rejected", rejected],
    ] as const) {
      const products = await get(u, "/dashboard/artisan/products");
      assert.match(
        products,
        /chỉ mở khi xưởng được duyệt/,
        who + " products notice",
      );
      assert.doesNotMatch(products, FORM, who + " products form");
      const quotes = await get(u, "/dashboard/artisan/quotes");
      assert.match(
        quotes,
        /cần được duyệt và đang hoạt động/,
        who + " quotes notice",
      );
    }
    const okProducts = await get(approved, "/dashboard/artisan/products");
    assert.match(
      okProducts,
      /Thêm sản phẩm/,
      "approved workshop has the product form",
    );
    assert.doesNotMatch(okProducts, /chỉ mở khi xưởng được duyệt/);
    // The workshop profile may be edited while pending, but not once suspended or rejected.
    assert.match(
      await get(pending, "/dashboard/artisan/profile"),
      /name="familyHistory"/,
      "pending can edit the profile",
    );
    assert.match(
      await get(approved, "/dashboard/artisan/profile"),
      /name="familyHistory"/,
    );
    for (const [who, u] of [
      ["suspended", suspended],
      ["rejected", rejected],
    ] as const) {
      const profile = await get(u, "/dashboard/artisan/profile");
      assert.match(
        profile,
        /chưa có quyền quản lý xưởng/,
        who + " profile notice",
      );
      assert.doesNotMatch(
        profile,
        /name="familyHistory"/,
        who + " profile form",
      );
    }
    // The writes behind those forms are refused too (not just hidden).
    const body = {
      name: "Xưởng",
      story: "",
      familyHistory: "",
      latitude: null,
      longitude: null,
      isOpen: false,
      images: [],
      certificates: [],
      version: 0,
    };
    for (const u of [suspended, rejected]) {
      assert.equal(
        (await u.call("/api/v1/workshop", { method: "PUT", json: body }))
          .status,
        403,
      );
      assert.equal(
        (
          await u.call("/api/v1/products", {
            method: "POST",
            json: {
              name: "SP thử",
              category: "Bình hoa",
              price: 1,
              story: "",
              images: [],
              published: true,
            },
          })
        ).status,
        403,
      );
    }
    assert.equal(
      (
        await pending.call("/api/v1/products", {
          method: "POST",
          json: {
            name: "SP thử",
            category: "Bình hoa",
            price: 1,
            story: "",
            images: [],
            published: true,
          },
        })
      ).status,
      403,
      "pending cannot sell",
    );
  },
);
test(
  "every role is redirected home from the other roles' dashboards",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const artisan = await newUser("ARTISAN", "APPROVED");
    const admin = await newAdmin();
    const to = async (c: ReturnType<typeof client>, path: string) => {
      const r = await c(path);
      assert.equal(r.status, 307, path);
      return new URL(r.location ?? "", "http://x").pathname;
    };
    for (const path of [
      "/dashboard/artisan",
      "/dashboard/artisan/profile",
      "/dashboard/artisan/products",
      "/dashboard/artisan/quotes",
    ]) {
      assert.equal(
        await to(buyer.call, path),
        "/dashboard/buyer",
        "buyer → " + path,
      );
      assert.equal(
        await to(admin.call, path),
        "/dashboard/admin",
        "admin → " + path,
      );
      assert.equal(await to(client(), path), "/login", "visitor → " + path);
    }
    for (const path of [
      "/dashboard/buyer",
      "/dashboard/buyer/quotes",
      "/dashboard/buyer/orders",
    ]) {
      assert.equal(
        await to(artisan.call, path),
        "/dashboard/artisan",
        "artisan → " + path,
      );
      assert.equal(
        await to(admin.call, path),
        "/dashboard/admin",
        "admin → " + path,
      );
      assert.equal(await to(client(), path), "/login", "visitor → " + path);
    }
    // Role aliases and the old URLs.
    assert.equal(await to(admin.call, "/dashboard/admin"), "/admin");

    assert.equal(await to(buyer.call, "/dashboard"), "/dashboard/buyer");
    assert.equal(await to(artisan.call, "/dashboard"), "/dashboard/artisan");
    assert.equal(await to(admin.call, "/dashboard"), "/dashboard/admin");
    assert.equal(await to(client(), "/dashboard"), "/login");
    for (const path of [
      "/dashboard/khong-co",
      "/dashboard/%00",
      "/dashboard/<script>",
    ])
      assert.ok([307, 404].includes((await buyer.call(path)).status), path);
  },
);

// Shared page chrome and error pages: Vietnamese 404 with a real 404 status,
// a real footer linking to the photo credits, and the admin overview count.
import test from "node:test";
import assert from "node:assert/strict";
import { client, newAdmin, prisma, skip } from "./helpers";
test(
  "unknown URLs answer a Vietnamese 404 page with navigation",
  { skip },
  async () => {
    const anon = client();
    // An unmatched URL is rendered to HTML on the server: check the full page.
    const unmatched = await anon("/khong-co-trang");
    assert.equal(unmatched.status, 404);
    assert.match(unmatched.text, /Không tìm thấy trang/);
    assert.match(unmatched.text, /Về trang chủ/);
    assert.match(unmatched.text, /href="\/products"/);
    // notFound() thrown by a page: Next streams the 404 UI inside the RSC
    // payload (same with the default page), so check status, title and text.
    for (const path of [
      "/products/khong-co",
      "/news/khong-co",
      "/artisan/khong-co",
    ]) {
      const r = await anon(path);
      assert.equal(r.status, 404, path);
      assert.match(r.text, /Không tìm thấy trang/, path);
      assert.match(r.text, /Về trang chủ/, path);
    }
    for (const path of ["/khong-co-trang", "/products/khong-co"])
      assert.doesNotMatch(
        (await anon(path)).text,
        /This page could not be found/,
        path,
      );
  },
);
test(
  "footer links to the photo credits, and the credits page names authors and licences",
  { skip },
  async () => {
    const anon = client();
    assert.match((await anon("/")).text, /href="\/credits"/);
    assert.doesNotMatch((await anon("/")).text, /footer đơn giản/);
    const page = await anon("/credits");
    assert.equal(page.status, 200);
    assert.match(page.text, /CC BY-SA/);
    assert.match(page.text, /Steven C\. Price/);
    assert.match(page.text, /Đã thu nhỏ/);
  },
);
test(
  "an invalid QR stamp offers a way out and does not reveal whether the code exists",
  { skip },
  async () => {
    const anon = client();
    const forged = await anon("/trace/BT-0000000000/" + "A".repeat(22));
    const unknown = await anon("/trace/BT-FFFFFFFFFF/" + "B".repeat(22));
    for (const r of [forged, unknown]) {
      assert.match(r.text, /Tem không hợp lệ hoặc đã bị chỉnh sửa/);
      assert.match(r.text, /liên hệ Ban quản lý làng nghề/);
      assert.match(r.text, /Về trang chủ/);
      assert.doesNotMatch(r.text, /Đã xác thực bởi/);
    }
  },
);
test(
  "admin overview shows the real number of pending workshops",
  { skip },
  async () => {
    const admin = await newAdmin();
    const count = () =>
      prisma().artisanProfile.count({
        where: { approval: "PENDING", user: { role: "ARTISAN" } },
      });
    // Other tests register workshops at the same time: accept the number read
    // just before or just after the page was rendered.
    const before = await count();
    const page = await admin.call("/admin");
    const after = await count();
    assert.equal(page.status, 200);
    const shown = /(\d+)(?:<!-- -->)? hồ sơ đang chờ duyệt/.exec(page.text);
    assert.ok(shown, "count is shown");
    assert.ok([before, after].includes(Number(shown[1])), shown[1]);
  },
);

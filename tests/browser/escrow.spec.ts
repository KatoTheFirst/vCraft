// The demo script of docs/demo.md, through the UI: a split order is paid and
// held, one workshop is restricted then banned and its share refunded, the other
// delivers and is paid when the buyer confirms.
import { expect, type Browser, type Page } from "@playwright/test";
import { fakeTiles, test } from "./tiles";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  days,
  newAdmin,
  newUser,
  password,
  prisma,
  product,
  listProduct,
} from "../edge/helpers";

// SHOTS=<folder> keeps a picture of each step for the report.
const shots = process.env.SHOTS;
async function shot(page: Page, name: string) {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
}
async function session(browser: Browser, email: string) {
  const context = await browser.newContext();
  await fakeTiles(context);
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  return page;
}

test("C: split order, payment held, ban refunds one share, the other is paid", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const category = "Trà cụ";
  const tag = "giutien" + randomUUID().slice(0, 8);
  const shops = [];
  for (const n of ["A", "B"]) {
    const w = await newUser("ARTISAN", "APPROVED");
    await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: { name: `Xưởng ${n} ${tag}` },
    });
    await listProduct(w.call, product({ category }));
    shops.push({ ...w, name: `Xưởng ${n} ${tag}` });
  }
  const [a, b] = shops;
  const buyerUser = await newUser("BUYER");
  const draft = (
    await buyerUser.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category,
        description: "Đơn " + tag,
        quantity: 120,
        budget: null,
        deadline: days(30),
      },
    })
  ).json.data;
  const sent = (
    await buyerUser.call("/api/v1/quotes/" + draft.id, {
      method: "PATCH",
      json: { action: "send", version: draft.version },
    })
  ).json.data;
  for (const w of shops)
    await w.call("/api/v1/quotes/" + draft.id, {
      method: "PATCH",
      json: {
        action: "bid",
        unitPrice: 100000,
        quantity: 80,
        completionDate: days(14),
        version: sent.version,
      },
    });

  const quoteUrl = "/dashboard/buyer/quotes?id=" + draft.id;
  const buyer = await session(browser, buyerUser.email);
  await buyer.goto(quoteUrl);
  await buyer.getByLabel(a.name).fill("60");
  await buyer.getByLabel(b.name).fill("60");
  await buyer.getByRole("button", { name: "Đặt theo cách chia này" }).click();
  await buyer.getByRole("link", { name: /^Thanh toán 12\.000\.000/ }).click();
  await expect(
    buyer.getByText("Mô phỏng, không chuyển tiền thật."),
  ).toBeVisible();
  await expect(buyer.getByAltText(/Mã QR mô phỏng/)).toBeVisible();
  await shot(buyer, "0-buyer-payment");
  await buyer
    .getByRole("button", { name: "Tôi đã thanh toán (mô phỏng)" })
    .click();
  await expect(buyer.getByText(/Hệ thống đang giữ 6\.000\.000 ₫/)).toHaveCount(
    2,
  );
  await expect(
    buyer.getByText("Mọi khoản tiền trong đơn đều là mô phỏng"),
  ).toBeVisible();
  await shot(buyer, "1-buyer-held");

  const workshopB = await session(browser, b.email);
  await workshopB.goto("/dashboard/artisan/quotes");
  await workshopB.getByRole("button", { name: new RegExp(tag) }).click();
  await expect(
    workshopB.getByText(/Khách đã thanh toán, hệ thống đang giữ 6\.000\.000/),
  ).toBeVisible();
  await shot(workshopB, "2-workshop-held");

  const adminUser = await newAdmin();
  const admin = await session(browser, adminUser.email);
  await admin.goto("/admin/workshops/" + a.profile!.id);
  const dialog = admin.getByRole("dialog");
  await admin.getByRole("button", { name: "Ngừng nhận đơn" }).click();
  await expect(dialog).toContainText("đang có 1 đơn sỉ dở dang");
  await shot(admin, "3-admin-restrict");
  await dialog.locator("textarea").fill("Đang xác minh phản ánh");
  await dialog.getByRole("button", { name: "Xác nhận ngừng nhận đơn" }).click();
  await expect(
    admin.getByRole("button", { name: "Nhận đơn lại" }),
  ).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByText("Đang xác minh phản ánh")).toHaveCount(0);

  await admin.getByRole("button", { name: "Cấm", exact: true }).click();
  await dialog.locator("textarea").fill("Kết luận vi phạm");
  await dialog.locator("input[name=confirmName]").fill(a.name);
  await shot(admin, "4-admin-ban");
  await dialog.getByRole("button", { name: "Xác nhận cấm" }).click();
  await expect(admin.getByText("Lịch sử xử lý")).toBeVisible();
  await expect(
    admin.getByText("Lý do: Kết luận vi phạm").first(),
  ).toBeVisible();
  await shot(admin, "5-admin-history");

  await workshopB.reload();
  await workshopB.getByRole("button", { name: new RegExp(tag) }).click();
  await workshopB.getByRole("button", { name: "Bắt đầu sản xuất" }).click();
  await workshopB
    .getByRole("button", { name: "Xác nhận đã giao hàng" })
    .click();
  await expect(
    workshopB.getByText("Đã giao, chờ xác nhận").first(),
  ).toBeVisible();
  // Delivered on a page opened earlier: still 7 days, not 8.
  await expect(workshopB.getByText(/Tự giải ngân sau 7 ngày/)).toBeVisible();

  await buyer.reload();
  await expect(
    buyer.getByText(/Đã hoàn cho người mua 6\.000\.000/),
  ).toBeVisible();
  await expect(buyer.getByText(/Còn thiếu 60 sản phẩm/)).toBeVisible();
  await expect(buyer.getByText("Dòng thời gian")).toBeVisible();
  await expect(buyer.getByText("Kết luận vi phạm")).toHaveCount(0);
  await shot(buyer, "6-buyer-refunded");
  // After a complaint the page no longer asks as if nothing had happened.
  await buyer.getByText("Báo chưa nhận hàng", { exact: true }).click();
  await buyer.getByLabel("Ghi chú").fill("Chưa thấy hàng tới");
  await buyer.getByRole("button", { name: "Gửi báo chưa nhận hàng" }).click();
  await expect(buyer.getByText(/Nếu sau đó bạn nhận đủ hàng/)).toBeVisible();
  await expect(buyer.getByText(/Hãy xác nhận khi đã nhận đủ/)).toHaveCount(0);

  // The admin is asked again, with the amount and who gets it, before money moves.
  const posted: unknown[] = [];
  await admin.route("**/api/v1/admin/payments/*", (route) => {
    posted.push(route.request().postDataJSON());
    return route.fulfill({ status: 409, json: { message: "Trang đã cũ." } });
  });
  await admin.goto("/admin/orders?filter=disputed&q=" + a.name);
  await admin.getByRole("textbox", { name: /^Lý do/ }).fill("Đã đối chiếu");
  const ask = admin.getByRole("dialog");
  await admin.getByRole("button", { name: "Giải ngân cho xưởng" }).click();
  await expect(ask).toContainText("sẽ được giải ngân cho xưởng " + b.name);
  await ask.getByRole("button", { name: "Quay lại" }).click();
  await admin.getByRole("button", { name: "Hoàn tiền cho người mua" }).click();
  await expect(ask).toContainText(/₫ \(mô phỏng\) sẽ được hoàn cho người mua/);
  await shot(admin, "7-admin-confirm");
  expect(posted).toEqual([]);
  await ask.getByRole("button", { name: "Xác nhận hoàn tiền" }).click();
  await expect(admin.getByText("Trang đã cũ.")).toBeVisible();
  expect(posted).toMatchObject([
    { action: "refund", reason: "Đã đối chiếu", seen: { disputed: true } },
  ]);
  await buyer.getByRole("button", { name: "Đã nhận hàng" }).click();
  // B38: the last step names the workshop and the amount before it is final.
  const receive = buyer.getByRole("dialog");
  await expect(receive).toContainText(b.name);
  await expect(receive).toContainText("6.000.000");
  await expect(receive).toContainText("Không hoàn tác được");
  await receive.getByRole("button", { name: "Tôi đã nhận đủ hàng" }).click();
  await expect(buyer.getByText("Hoàn tất một phần").first()).toBeVisible();
  await expect(buyer.getByText(/Đã trả cho xưởng 6\.000\.000 ₫/)).toBeVisible();
  await buyer.getByRole("button", { name: /Tạo yêu cầu mới/ }).click();
  // B40: once only; from now on a link to the new request stands here.
  await expect(
    buyer.getByRole("link", { name: /^Xem yêu cầu VC-\d{6}/ }),
  ).toBeVisible();
  await expect(
    buyer.getByRole("button", { name: /Tạo yêu cầu mới/ }),
  ).toHaveCount(0);
  await shot(buyer, "7-buyer-done");

  await workshopB.goto("/dashboard/artisan");
  await expect(
    workshopB.getByRole("region", { name: /Doanh số đã giải ngân/ }),
  ).toContainText("6.000.000");
  await shot(workshopB, "8-workshop-sales");
  await admin.goto("/admin/orders");
  await shot(admin, "9-admin-orders");
  await admin.goto("/admin");
  await expect(
    admin.getByRole("region", { name: "Tiền mô phỏng" }),
  ).toBeVisible();
  await shot(admin, "10-admin-overview");
});

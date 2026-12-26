// On a slow line the button just pressed says so at once; nothing moves.
import { expect, type Locator } from "@playwright/test";
import { listProduct, newUser, password, product } from "../edge/helpers";
import { test } from "./tiles";

test("the pressed button says it is working, the others only wait", async ({
  page,
}) => {
  const shop = await newUser("ARTISAN", "APPROVED");
  await listProduct(shop.call, product({ category: "Trà cụ" }));
  const buyer = await newUser("BUYER");
  await page.goto("/login");
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  await page.goto("/dashboard/buyer/quotes");
  await page.getByText("Tạo yêu cầu mua sỉ").click();
  await page.getByLabel("Phân loại sản phẩm").selectOption("Trà cụ");
  await page.getByLabel("Quy cách và yêu cầu").fill("Ấm chén thử");
  await page.getByLabel("Số lượng cần đặt").fill("20");
  await page
    .getByLabel("Hạn giao")
    .fill(new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10));

  await page.route("**/api/v1/quotes**", async (route) => {
    if (route.request().method() !== "GET")
      await new Promise((done) => setTimeout(done, 2000));
    await route.continue();
  });
  const width = async (button: Locator) =>
    Math.round((await button.boundingBox())!.width);
  const send = page.locator("button[value=send]");
  const draft = page.locator("button[value=draft]");
  const before = await width(send);
  await send.click();
  await expect(send).toHaveAccessibleName("Đang gửi…", { timeout: 200 });
  await expect(send).toHaveAttribute("aria-busy", "true");
  await expect(send).toBeDisabled();
  expect(await width(send)).toBe(before);
  await expect(draft).toHaveAccessibleName("Lưu nháp");
  await expect(draft).toBeDisabled();

  // A confirmed action: the button that opened the question says it is working.
  const cancel = page.getByRole("button", { name: "Hủy yêu cầu" });
  await expect(cancel).toBeEnabled({ timeout: 15_000 });
  await cancel.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Hủy yêu cầu" })
    .click();
  await expect(page.getByRole("button", { name: "Đang hủy…" })).toBeVisible({
    timeout: 200,
  });
});

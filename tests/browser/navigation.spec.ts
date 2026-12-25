// B30, A9: filters and search update the page without reloading it, the URL and
// the Back button still work, and a click is answered by a progress bar.
import { expect, test, type Page } from "@playwright/test";
const mark = (page: Page) =>
  page.evaluate(() => Object.assign(window, { kept: true }));
const kept = (page: Page) =>
  page.evaluate(() => "kept" in window && window.kept === true);
test("lọc và tìm không tải lại trang, URL và nút Back đúng", async ({
  page,
}) => {
  await page.goto("/products");
  await mark(page);
  await page.getByRole("radio", { name: "Trà cụ" }).check();
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page).toHaveURL(/category=Tr%C3%A0\+c%E1%BB%A5/);
  await expect(page.getByRole("radio", { name: "Trà cụ" })).toBeChecked();
  expect(await kept(page)).toBe(true);
  await page.goBack();
  await expect(page).toHaveURL(/\/products$/);
  await expect(
    page.getByRole("radio", { name: "Tất cả sản phẩm" }),
  ).toBeChecked();
  const search = page.getByRole("combobox", { name: "Tìm kiếm", exact: true });
  await search.first().fill("gốm");
  await search.first().press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("gốm");
  expect(await kept(page)).toBe(true);
});
test("bấm chuyển trang có thanh tiến trình ngay, kể cả logo", async ({
  page,
}) => {
  await page.goto("/products");
  // Hold back the server's answer: only the click itself can show the bar.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/_rsc=/, async (route) => {
    await held;
    await route.continue();
  });
  const bar = page.locator(".nav-progress");
  await expect(bar).toHaveCount(0);
  await page.getByRole("link", { name: "vCraft", exact: true }).click();
  await expect(bar).toBeVisible();
  release();
  await expect(page).toHaveURL(/\/$/);
  await expect(bar).toHaveCount(0);
});
test.describe("tắt JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("bộ lọc vẫn dùng được", async ({ page }) => {
    await page.goto("/products");
    await page.getByRole("radio", { name: "Bình hoa" }).check();
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await expect(page).toHaveURL(/category=B%C3%ACnh\+hoa/);
    await expect(page.getByRole("radio", { name: "Bình hoa" })).toBeChecked();
  });
});

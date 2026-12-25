// The map on a phone: on the first screen of /map, and popups that fit.
import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  listProduct,
  newUser,
  password,
  prisma,
  product,
} from "../edge/helpers";
import { test } from "./tiles";

async function shop(name: string) {
  const owner = await newUser("ARTISAN", "APPROVED");
  const { slug } = await prisma().artisanProfile.update({
    where: { id: owner.profile!.id },
    data: {
      name,
      latitude: 20.97,
      longitude: 105.91,
      isOpen: true,
      images: ["/images/cong-doan/ra-lo.jpg"],
    },
  });
  // Three lines equally often: the longest popup there is.
  for (const category of ["Gốm trang trí", "Cốc và tách", "Đồ bàn ăn"])
    await listProduct(owner.call, product({ category }));
  return { email: owner.email, slug };
}
const box = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!;

test("/map on a phone shows the map first and keeps the choices in one button", async ({
  page,
}) => {
  const tag = "Xưởng đt " + randomUUID().slice(0, 8);
  const { slug } = await shop(tag);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/map?slug=" + slug);
  const filters = page.locator("main summary").filter({ hasText: /^Bộ lọc/ });
  const openOnly = page.getByLabel("Chỉ xưởng đang mở cửa");
  const pick = page.getByRole("button", { name: "Chọn điểm trên bản đồ" });
  const mine = page.getByRole("button", { name: "Vị trí của tôi" });
  const row = page.locator(`[data-slug="${slug}"]:visible`);
  await expect(page.locator(".leaflet-popup")).toBeVisible();

  // Title, search, map: a good part of the map without scrolling.
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const map = await box(page, ".leaflet-container");
  expect(667 - map.y).toBeGreaterThan(250);
  expect((await row.boundingBox())!.y).toBeGreaterThan(map.y + map.height);
  await expect(filters).toHaveText("Bộ lọc");
  await expect(mine).toBeVisible();
  await expect(openOnly).toBeHidden();
  await expect(pick).toBeHidden();

  await filters.click();
  await openOnly.check();
  await page.getByLabel("Dòng sản phẩm").selectOption("Đồ bàn ăn");
  await expect(filters).toHaveText("Bộ lọc (2)");
  await expect(mine).toBeVisible();
  // Picking a start point needs the map, so the choices close again.
  await pick.click();
  await expect(openOnly).toBeHidden();
  await expect(page.getByText("Bấm lên bản đồ")).toBeVisible();

  // A desktop has every choice in view and no button.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(filters).toBeHidden();
  for (const choice of [openOnly, pick, mine])
    await expect(choice).toBeVisible();
  await expect(page.locator(`aside [data-slug="${slug}"]`)).toBeVisible();
});

test("a popup keeps 10 px to the map's edge and off the zoom buttons", async ({
  page,
}) => {
  const { slug } = await shop(
    "Xưởng gốm có tên khá dài " + randomUUID().slice(0, 8),
  );
  for (const width of [375, 1280])
    for (const path of ["/map?slug=", "/artisan/"]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(path + slug);
      const popup = page.locator(".leaflet-popup-content-wrapper");
      await expect(popup).toBeVisible();
      // The map moves to make room for the popup; wait until it stands still.
      await expect(async () => {
        const map = await box(page, ".leaflet-container");
        const p = (await popup.boundingBox())!;
        const zoom = await box(page, ".leaflet-control-zoom");
        const room = [
          p.x - map.x,
          p.y - map.y,
          map.x + map.width - p.x - p.width,
          map.y + map.height - p.y - p.height,
        ];
        expect(Math.min(...room), path + width).toBeGreaterThanOrEqual(9.5);
        const covered =
          p.x < zoom.x + zoom.width &&
          p.x + p.width > zoom.x &&
          p.y < zoom.y + zoom.height &&
          p.y + p.height > zoom.y;
        expect(covered, path + width).toBe(false);
      }).toPass({ timeout: 5000 });
      expect(
        await popup.evaluate((el) => getComputedStyle(el).fontFamily),
      ).toContain("Be Vietnam Pro");
    }
});

test("the zoom buttons are at the bottom left of the profile map", async ({
  page,
}) => {
  const { email } = await shop("Xưởng " + randomUUID().slice(0, 8));
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  await page.goto("/dashboard/artisan/profile");
  const map = await box(page, ".leaflet-container");
  const zoom = await box(page, ".leaflet-control-zoom");
  expect(zoom.x - map.x).toBeLessThan(20);
  expect(map.y + map.height - zoom.y - zoom.height).toBeLessThan(20);

  // On a phone the map is narrow: the credit line must not cover the buttons.
  const credit = page.locator(".leaflet-control-attribution");
  await expect(credit).toContainText("OpenStreetMap");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 812 });
    await expect(async () => {
      const buttons = await box(page, ".leaflet-control-zoom");
      const line = (await credit.boundingBox())!;
      expect(line.x, String(width)).toBeGreaterThanOrEqual(
        buttons.x + buttons.width,
      );
    }).toPass({ timeout: 3000 });
  }
});

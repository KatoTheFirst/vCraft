// The map on a phone: on the first screen of /map.
import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  listProduct,
  newUser,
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

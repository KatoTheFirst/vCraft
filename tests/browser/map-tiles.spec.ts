import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { newUser, prisma } from "../edge/helpers";
import { fakeTiles, isTile, test } from "./tiles";

const NOTICE = "Không tải được bản đồ nền";

async function openMap(page: Page) {
  const owner = await newUser("ARTISAN", "APPROVED");
  const name = "Bản đồ " + randomUUID().slice(0, 8);
  await prisma().artisanProfile.update({
    where: { id: owner.profile!.id },
    data: { name, latitude: 20.97, longitude: 105.91 },
  });
  await page.goto("/map");
  await page.getByLabel("Tìm xưởng hoặc làng nghề").fill(name);
  return name;
}

test("tiles get a Referer even when a proxy says same-origin", async ({
  page,
  baseURL,
}) => {
  await page.route("**/map", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "referrer-policy": "same-origin" },
    });
  });
  const referers: (string | undefined)[] = [];
  page.on("request", async (request) => {
    if (isTile(new URL(request.url())))
      referers.push((await request.allHeaders()).referer);
  });
  await openMap(page);
  await expect(page.locator("img.leaflet-tile").first()).toBeAttached();
  await expect.poll(() => referers.length).toBeGreaterThan(1);
  expect([...new Set(referers)]).toEqual([new URL(baseURL!).origin + "/"]);
  await expect(page.getByText(NOTICE)).toBeHidden();
});

for (const [title, block] of [
  ["refused with a picture (403)", 403],
  ["unreachable", 0],
] as const)
  test(`tile server ${title}: notice, no tile, pins still work`, async ({
    page,
    context,
  }) => {
    await context.unrouteAll();
    if (block) await fakeTiles(context, block);
    else await context.route(isTile, (route) => route.abort());
    const name = await openMap(page);
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(page.locator("img.leaflet-tile")).toHaveCount(0);
    await page.locator("aside [data-slug]").first().click();
    await expect(page.locator(".leaflet-popup")).toContainText(name);
  });

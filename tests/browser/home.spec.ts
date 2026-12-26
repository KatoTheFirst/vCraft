// The sections of the home page: faint patterns, and the way they come in.
import { expect, type Page } from "@playwright/test";
import { newUser, listProduct, product } from "../edge/helpers";
import { test } from "./tiles";

// Everything that comes in, with how it looks right now.
const parts = (page: Page) =>
  page.locator("[data-reveal] .rise").evaluateAll((els) =>
    els.map((el) => {
      const { opacity, translate } = getComputedStyle(el);
      return `${opacity} ${translate}`;
    }),
  );
const shown = (page: Page) =>
  expect
    .poll(async () => new Set(await parts(page)))
    .toEqual(new Set(["1 none"]));

test.beforeAll(async () => {
  const owner = await newUser("ARTISAN", "APPROVED");
  await listProduct(owner.call, product());
});

test("sections come in once, also after a jump to the end", async ({
  page,
}) => {
  await page.goto("/");
  const title = page.getByRole("heading", { level: 1 });
  expect(await title.evaluate((el) => !!el.closest("[data-reveal]"))).toBe(
    false,
  );
  // Below the screen: waiting, and not taking more or less room.
  const news = page.locator("#news");
  await expect(news).toHaveAttribute("data-reveal", "wait");
  // The map loads by itself and is higher than its placeholder.
  await expect(page.locator(".leaflet-container")).toBeAttached();
  const height = () => page.evaluate(() => document.body.scrollHeight);
  const before = await height();
  await page.keyboard.press("End");
  await shown(page);
  expect(await page.locator('[data-reveal="wait"]').count()).toBe(0);
  expect(await height()).toBe(before);
  await page.keyboard.press("Home");
  await page.waitForTimeout(300);
  expect(new Set(await parts(page))).toEqual(new Set(["1 none"]));
  // The map and the row of products work as before.
  const map = page.locator(".leaflet-container");
  await map.scrollIntoViewIfNeeded();
  await map.getByRole("button", { name: "Zoom in" }).click();
  await expect(
    page.locator(".featured-products-carousel .embla__slide").first(),
  ).toBeVisible();
});

test("nothing is hidden without JavaScript or with less motion", async ({
  browser,
  baseURL,
}) => {
  for (const options of [
    { javaScriptEnabled: false },
    { reducedMotion: "reduce" as const },
  ]) {
    const context = await browser.newContext({ baseURL, ...options });
    const page = await context.newPage();
    await page.goto("/");
    if (!("javaScriptEnabled" in options))
      await expect(page.locator("#news")).toHaveAttribute(
        "data-reveal",
        "wait",
      );
    // At once: read a single time, without waiting for an animation.
    expect(new Set(await parts(page))).toEqual(new Set(["1 none"]));
    for (const name of [
      "Về chúng tôi",
      "Sản phẩm tiêu biểu",
      "Bản đồ làng nghề",
      "Tin tức",
    ])
      await expect(page.getByRole("heading", { name })).toBeVisible();
    await context.close();
  }
});

test("the patterns are decoration only", async ({ page, request }) => {
  await page.goto("/");
  const patterns = page.locator(".pattern");
  await expect(patterns).toHaveCount(4);
  const seen = await patterns.evaluateAll((els) =>
    els.map((el) => {
      const own = getComputedStyle(el);
      const section = getComputedStyle(el.parentElement!);
      return {
        hidden: el.getAttribute("aria-hidden"),
        events: own.pointerEvents,
        paint: own.backgroundColor,
        ground: section.backgroundColor,
        file: /url\("([^"]+)"\)/.exec(own.maskImage)![1],
      };
    }),
  );
  for (const [i, s] of seen.entries()) {
    expect(s.hidden).toBe("true");
    expect(s.events).toBe("none");
    expect((await request.get(s.file)).status()).toBe(200);
    // The two tones take turns.
    if (i)
      expect([s.ground, s.paint]).toEqual([
        seen[i - 1].paint,
        seen[i - 1].ground,
      ]);
  }
  for (const width of [390, 768, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
});

test("the first screen says what the site is for and leads on", async ({
  page,
}) => {
  const hero = page.getByRole("region", { name: "Giới thiệu Bát Tràng" });
  for (const width of [360, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(hero).toContainText("đặt hàng số lượng lớn và quét QR");
    for (const [name, href] of [
      ["Xem sản phẩm", "/products"],
      ["Tìm xưởng trên bản đồ", "/map"],
    ]) {
      const link = hero.getByRole("link", { name });
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
});

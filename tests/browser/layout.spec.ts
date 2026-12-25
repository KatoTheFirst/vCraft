// Layout rules that only a real browser can measure.
import { expect, type Page } from "@playwright/test";
import { test } from "./tiles";
import { newAdmin, newUser, password } from "../edge/helpers";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("A16: no chart label touches its bar, on a phone and on a desktop", async ({
  page,
}) => {
  await signIn(page, (await newAdmin()).email);
  await page.goto("/admin");
  for (const width of [375, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => document.fonts.ready);
    const gaps = await page.$$eval("svg[role=group]", (charts) =>
      charts.map((svg) =>
        Math.min(
          ...[...svg.querySelectorAll("g[role=img]")].map((row) => {
            const [label] = row.querySelectorAll("text");
            const bar = row.querySelectorAll("rect")[1];
            const box = label.getBBox();
            return bar.x.baseVal.value - (box.x + box.width);
          }),
        ),
      ),
    );
    expect(gaps).toHaveLength(3);
    for (const gap of gaps) expect(gap).toBeGreaterThan(2);
  }
});

test("A11: the account menu opens and closes by keyboard and signs out", async ({
  page,
}) => {
  const buyer = await newUser("BUYER", undefined, "Khách menu");
  await signIn(page, buyer.email);
  await expect(page).toHaveURL(/\/$/); // decision 2: customers go home
  const menu = page.getByRole("button", { name: "Tài khoản: Khách menu" });
  const signOut = page.getByRole("button", { name: "Đăng xuất" });
  await expect(signOut).toBeHidden();
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Khách hàng", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(signOut).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await signOut.click();
  await page.waitForURL("**/login");
});

test("B48: login errors are readable on brown", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  const error = page.getByRole("main").getByRole("alert").first();
  await expect(error).toBeVisible();
  const ratio = await error.evaluate((el) => {
    // Any CSS colour, read back as the sRGB bytes the screen shows.
    const rgb = (color: string) => {
      const c = document.createElement("canvas").getContext("2d")!;
      c.fillStyle = color;
      c.fillRect(0, 0, 1, 1);
      return [...c.getImageData(0, 0, 1, 1).data];
    };
    let parent: Element | null = el;
    while (
      parent &&
      rgb(getComputedStyle(parent).backgroundColor).at(3) !== 255
    )
      parent = parent.parentElement;
    const luminance = (color: string) =>
      rgb(color)
        .slice(0, 3)
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [a, b] = [
      luminance(getComputedStyle(el).color),
      luminance(getComputedStyle(parent!).backgroundColor),
    ].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("A1: the row on the home page rests under the mouse and for reduced motion", async ({
  page,
}) => {
  const place = () =>
    page
      .locator(".featured-products-carousel .embla__container")
      .evaluate((el) => getComputedStyle(el).transform);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const row = page.locator(".featured-products-carousel");
  test.skip((await row.count()) === 0, "no product in this database");
  await row.scrollIntoViewIfNeeded();
  const before = await place();
  await page.waitForTimeout(5000);
  expect(await place()).toBe(before);
  const next = row.getByRole("button", { name: "Tiếp theo" });
  if (await next.count()) {
    await next.click();
    await expect.poll(place).not.toBe(before);
  }
});

test("the product filters are one button on a phone, also without JavaScript", async ({
  browser,
  baseURL,
}) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled,
      viewport: { width: 375, height: 667 },
    });
    const page = await context.newPage();
    const search = page.locator("main form input[name=q]");
    const button = page.locator("summary").filter({ hasText: /^Bộ lọc/ });

    // Closed at first: the results start on the first screen.
    await page.goto("/products");
    await expect(button).toHaveText("Bộ lọc");
    await expect(search).toBeHidden();
    const results = await page
      .getByRole("region", { name: "Kết quả tìm kiếm" })
      .boundingBox();
    expect(results!.y).toBeLessThan(400);

    // The number counts what is filtered; a price range is one filter.
    await button.click();
    // Button and form are one panel, without a gap between them.
    const top = await button.locator("..").boundingBox();
    const form = await search.locator("xpath=ancestor::form").boundingBox();
    expect(Math.abs(top!.y + top!.height - form!.y)).toBeLessThan(1);
    await search.fill("ấm");
    await page.getByLabel("Trà cụ").check();
    await page.getByLabel("Giá từ").fill("1000");
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await page.waitForURL(/category=/);
    await expect(button).toHaveText("Bộ lọc (3)");
    await expect(search).toBeHidden();

    // A wrong price range has to be corrected, so the form is open.
    await page.goto("/products?min=5000&max=1000");
    await expect(search).toBeVisible();

    // A desktop shows the form and no button.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/products");
    await expect(search).toBeVisible();
    await expect(button).toBeHidden();
    await context.close();
  }
});

// Layout rules that only a real browser can measure.
import { expect, type Page } from "@playwright/test";
import { test } from "./tiles";
import {
  days,
  listProduct,
  newAdmin,
  newUser,
  password,
  product,
} from "../edge/helpers";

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

test("the search forms of the admin pages stand on one line", async ({
  page,
}) => {
  await signIn(page, (await newAdmin()).email);
  for (const path of ["/admin/orders", "/admin/workshops?view=registered"])
    for (const width of [1366, 1024, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const where = `${path} at ${width}px`;
      const form = page.locator("main form:has(input[type=search])");
      const boxes = await form.evaluate((el) =>
        [
          ...el.querySelectorAll("input:not([type=hidden]), select, button"),
        ].map((c) => {
          const { x, y, width, height } = c.getBoundingClientRect();
          const name = c.getAttribute("name") ?? "submit";
          // The label starts where its field starts, one line of text above.
          const label = c.closest("label")?.getBoundingClientRect();
          return {
            name,
            x,
            y,
            width,
            height,
            left: label?.x ?? x,
            above: label ? y - label.y : null,
          };
        }),
      );
      const heights = boxes.map((b) => b.height);
      expect(Math.max(...heights) - Math.min(...heights), where).toBeLessThan(
        1,
      );
      for (const b of boxes) {
        expect(Math.abs(b.x - b.left), where + " " + b.name).toBeLessThan(1);
        expect(b.above ?? 0, where + " " + b.name).toBeLessThan(30);
      }
      // Whatever shares a row shares its top and bottom.
      for (const a of boxes)
        for (const b of boxes)
          if (a.y < b.y + b.height && b.y < a.y + a.height)
            expect(Math.abs(a.y - b.y), where).toBeLessThan(1);
      // On a computer the button stands next to a field.
      const button = boxes.find((b) => b.name === "submit")!;
      if (width >= 1024)
        expect(
          boxes.some((b) => b !== button && Math.abs(b.y - button.y) < 1),
          where,
        ).toBe(true);
      const min = boxes.find((b) => b.name === "min");
      const max = boxes.find((b) => b.name === "max");
      if (min && max) {
        expect(Math.abs(min.y - max.y), where).toBeLessThan(1);
        expect(max.x, where).toBeGreaterThan(min.x + min.width);
      }
      const bottom = await form.evaluate(
        (el) => el.getBoundingClientRect().bottom,
      );
      const next = await form.evaluate(
        (el) => el.nextElementSibling!.getBoundingClientRect().top,
      );
      expect(next - bottom, where).toBeGreaterThanOrEqual(16);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        where,
      ).toBeLessThanOrEqual(0);
    }
});

test("the sticky header does not cover the control the keyboard reaches", async ({
  page,
}) => {
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/credits");
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const header = (await page.locator("header").boundingBox())!;
    const link = page.locator("main a").nth(3);
    await link.focus();
    expect(
      (await link.boundingBox())!.y,
      `at ${width}px`,
    ).toBeGreaterThanOrEqual(header.height);
  }
});

test("on a phone the header, footer and arrows are big enough to tap", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  for (let i = 0; i < 3; i++) await listProduct(owner.call, product());
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const targets = page.locator(
    'header a, header button, footer a, .featured-products-carousel button[aria-label="Trước"], .featured-products-carousel button[aria-label="Tiếp theo"], .featured-products-carousel a',
  );
  const low = await targets.evaluateAll((els) =>
    els
      .map(
        (el) =>
          [el.textContent || el.ariaLabel, el.getBoundingClientRect()] as const,
      )
      .filter(([, box]) => box.width && box.height < 39.5)
      .map(([name, box]) => `${name}: ${box.height}`),
  );
  expect(low).toEqual([]);
});

test("a long request does not fill the phone screen in the list", async ({
  page,
}) => {
  const buyer = await newUser("BUYER");
  await buyer.call("/api/v1/quotes", {
    method: "POST",
    json: {
      category: "Trà cụ",
      description: "Mô tả rất dài cho đơn đặt hàng gốm sứ. ".repeat(20),
      quantity: 10,
      budget: null,
      deadline: days(30),
    },
  });
  await page.setViewportSize({ width: 390, height: 800 });
  await signIn(page, buyer.email);
  await page.goto("/dashboard/buyer/quotes");
  const title = page.getByText(/Mô tả rất dài/).first();
  expect((await title.boundingBox())!.height).toBeLessThan(90);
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

test("the product part of a workshop page: one line of filters, no lopsided row", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  for (let i = 0; i < 2; i++) await listProduct(owner.call, product());
  for (const width of [1920, 1366, 768, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/artisan/" + owner.profile!.slug);
    // The boxes below are read one by one: the page must have stopped moving.
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const part = page.locator("#products");
    const select = await part.getByLabel("Danh mục").boundingBox();
    const button = await part
      .getByRole("button", { name: "Lọc sản phẩm" })
      .boundingBox();
    const form = await part.locator("form").boundingBox();
    const cards = await part.locator("article").evaluateAll((els) =>
      els.map((el) => {
        const { left, right } = el.getBoundingClientRect();
        return { left, right };
      }),
    );
    const area = await part.boundingBox();
    const where = `at ${width}px`;
    expect(Math.abs(select!.y - button!.y), where).toBeLessThan(1);
    expect(Math.abs(select!.height - button!.height), where).toBeLessThan(1);
    // One line of text, and the button at the right edge of the products.
    expect(button!.height, where).toBeLessThan(50);
    expect(
      Math.abs(button!.x + button!.width - area!.x - area!.width),
      where,
    ).toBeLessThan(1);
    expect(form!.x, where).toBe(select!.x);
    // As much room on the left of the two products as on their right.
    const left = Math.min(...cards.map((c) => c.left)) - area!.x;
    const right =
      area!.x + area!.width - Math.max(...cards.map((c) => c.right));
    expect(Math.abs(left - right), where).toBeLessThan(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      where,
    ).toBeLessThanOrEqual(0);
  }
});

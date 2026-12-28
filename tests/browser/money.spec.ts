// Every amount stays on one line on a phone, from the offer to the sales page.
import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  days,
  listProduct,
  newAdmin,
  newUser,
  password,
  prisma,
  product,
  type Client,
} from "../edge/helpers";
import { fakeTiles, test } from "./tiles";

const PRICE = 999_999_999;
const WIDTHS = [375, 390];
const NOTE = "Mọi khoản tiền trong đơn đều là mô phỏng";

// Amounts that are broken over lines or stick out of their box, and the
// distance the page can be dragged sideways.
const measure = (page: Page) =>
  page.evaluate(() => {
    const wrong: string[] = [];
    let amounts = 0;
    const walker = document.createTreeWalker(
      document.querySelector("main")!,
      NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      for (const match of node.nodeValue!.matchAll(/\d[\d.]*\s?₫/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const lines = [...range.getClientRects()].filter((r) => r.width > 0);
        if (!lines.length) continue; // in a closed part of the page
        amounts++;
        let box = node.parentElement!;
        while (getComputedStyle(box).display.startsWith("inline"))
          box = box.parentElement!;
        const right = Math.max(...lines.map((r) => r.right));
        if (
          new Set(lines.map((r) => Math.round(r.top))).size > 1 ||
          right > box.getBoundingClientRect().right + 1
        )
          wrong.push(`${match[0]} in "${box.textContent!.slice(0, 80)}"`);
      }
    return {
      amounts,
      wrong,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
async function check(page: Page, atLeast: number) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 812 });
    await page.evaluate(() => document.fonts.ready);
    const found = await measure(page);
    const where = `${page.url()} at ${width}px`;
    expect.soft(found.wrong, where).toEqual([]);
    expect.soft(found.overflow, where).toBeLessThanOrEqual(0);
    expect(found.amounts, where).toBeGreaterThanOrEqual(atLeast);
    if (process.env.SHOTS)
      await page.screenshot({
        path: `${process.env.SHOTS}/tien-${++shots}-${width}.png`,
        fullPage: true,
      });
  }
}
let shots = 0;
// The order lists: a name on the left, its value on the right of the same line.
async function rows(page: Page, names: string[]) {
  const card = page.locator("li.card").first();
  await expect(card).not.toContainText("·");
  const edge = (await card.boundingBox())!;
  for (const name of names) {
    const label = card.getByText(name, { exact: true }).first();
    const left = (await label.boundingBox())!;
    const right = (await label.locator("xpath=../dd").boundingBox())!;
    expect(left.x - edge.x, name).toBeLessThan(30);
    expect(right.x, name).toBeGreaterThan(left.x + left.width);
    expect(Math.abs(right.y - left.y), name).toBeLessThan(2);
    expect(edge.x + edge.width - right.x - right.width, name).toBeLessThan(30);
  }
}

test("amounts of nine digits stay on one line at 375 and 390 px", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);
  const signIn = async (email: string) => {
    const context = await browser.newContext({ baseURL });
    await fakeTiles(context);
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel(/Mật khẩu/).fill(password);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL((url) => url.pathname !== "/login");
    return page;
  };
  const tag = "tien" + randomUUID().slice(0, 8);
  const shops = [];
  for (const n of ["Một", "Hai"]) {
    const w = await newUser("ARTISAN", "APPROVED");
    await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: { name: `Xưởng ${n} ${tag}` },
    });
    const listed = await listProduct(
      w.call,
      product({ category: "Trà cụ", name: `Ấm ${tag}`, price: PRICE }),
    );
    shops.push({ ...w, pid: listed.json.data.id as string });
  }
  const buyer = await newUser("BUYER");
  const url = "/api/v1/quotes";
  const order = (
    await buyer.call(url, {
      method: "POST",
      json: {
        category: "Trà cụ",
        description: "Đơn " + tag,
        // At the wholesale minimum; set to 2 in the database just below.
        quantity: 10,
        budget: PRICE,
        deadline: days(30),
      },
    })
  ).json.data;
  await prisma().quoteRequest.update({
    where: { id: order.id },
    data: { quantity: 2 },
  });
  const act = async (call: Client, json: Record<string, unknown>) => {
    const { version } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id: order.id },
    });
    const r = await call(`${url}/${order.id}`, {
      method: "PATCH",
      json: { version, ...json },
    });
    expect(r.status, r.text).toBe(200);
  };
  await act(buyer.call, { action: "send" });
  for (const w of shops)
    await act(w.call, {
      action: "bid",
      unitPrice: PRICE,
      quantity: 2,
      completionDate: days(14),
    });

  // Offers and the split form: price, share, total, what is over the budget.
  const page = await signIn(buyer.email);
  const detail = "/dashboard/buyer/quotes?id=" + order.id;
  await page.goto(detail);
  await expect.soft(page.getByText(NOTE)).toBeVisible();
  // Again if the page was not ready for typing yet.
  await expect(async () => {
    for (const n of ["Một", "Hai"]) {
      await page.getByLabel(`Xưởng ${n} ${tag}`).fill("");
      await page.getByLabel(`Xưởng ${n} ${tag}`).fill("1");
    }
    await expect(page.getByText("vượt ngân sách")).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
  await check(page, 9);
  await page.getByRole("button", { name: "Đặt theo cách chia này" }).click();
  await expect(page.getByText("Xưởng nhận làm 1")).toHaveCount(2);
  await check(page, 6);

  await page.goto(`/dashboard/buyer/orders/${order.id}/payment`);
  await page.getByLabel("Chuyển khoản", { exact: true }).check();
  await check(page, 6);
  await act(buyer.call, { action: "pay" });
  await act(shops[0].call, { action: "start" });
  await act(shops[0].call, { action: "deliver" });

  await page.goto(detail);
  await expect(page.getByText(/^Hệ thống đang giữ/)).toHaveCount(2);
  await expect.soft(page.getByText("(mô phỏng)")).toHaveCount(1); // the dialog
  // The frame around the board is gone and leaves its room to the order.
  await page.setViewportSize({ width: 375, height: 812 });
  const share = await page
    .getByRole("listitem")
    .filter({ hasText: "Thành tiền" })
    .first()
    .boundingBox();
  expect.soft(share!.width).toBeGreaterThan(275);
  await expect
    .soft(page.getByText("Mua sỉ", { exact: true }))
    .toHaveCSS("position", "absolute");
  await check(page, 11);
  await page.getByRole("button", { name: "Đã nhận hàng" }).click();
  await check(page, 12);
  await page.goto("/dashboard/buyer/orders");
  await check(page, 5);
  await rows(page, ["Phân loại", "Đã giao", "Tiền đang giữ", "Giá trị đơn"]);
  await expect(page.getByText("Đã hoàn")).toHaveCount(0); // nothing given back
  await expect(page.getByText(NOTE)).toBeVisible();

  const workshop = await signIn(shops[0].email);
  await workshop.goto("/dashboard/artisan/quotes");
  await workshop.getByRole("button", { name: new RegExp(tag) }).click();
  await expect.soft(workshop.getByText(NOTE)).toBeVisible();
  await check(workshop, 4);
  await workshop.goto("/dashboard/artisan");
  await check(workshop, 3);

  const admin = await signIn((await newAdmin()).email);
  await admin.goto("/admin/orders?q=" + encodeURIComponent(tag));
  await check(admin, 2);
  await rows(admin, ["Khách", "Hẹn xong", "Tiền đang giữ"]);
  await admin.goto("/admin");
  await check(admin, 3);

  await page.goto("/products?q=" + tag);
  await check(page, 2);
  await page.goto("/products/" + shops[0].pid);
  await check(page, 1);
});

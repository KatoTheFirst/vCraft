// Admin buttons on the public news pages (/news, its search and /news/{id}).
import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { newAdmin, password, prisma } from "../edge/helpers";
import { test } from "./tiles";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}
async function publish(admin: Awaited<ReturnType<typeof newAdmin>>) {
  const title = "Tin tại chỗ " + randomUUID().slice(0, 8);
  const made = await admin.call("/api/v1/admin/news", {
    method: "POST",
    json: {
      title,
      content: "Nội dung ngắn.",
      category: "EVENT",
      imageUrl: null,
      status: "publish",
    },
  });
  return { id: made.json.data.id as string, title };
}

test("an admin edits and deletes a card with the keyboard, on a phone too", async ({
  page,
}) => {
  const admin = await newAdmin();
  const { id, title } = await publish(admin);
  await signIn(page, admin.email);
  await page.goto("/news");
  await expect(page.getByRole("link", { name: "+ Viết bài" })).toHaveAttribute(
    "href",
    "/admin/news/new",
  );
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/news?q=" + encodeURIComponent(title));
    const menu = page.getByRole("button", {
      name: "Sửa hoặc xóa bài: " + title,
    });
    const edit = page.getByRole("link", { name: "Sửa", exact: true });
    const remove = page.getByRole("button", { name: "Xóa", exact: true });
    // The buttons are beside the link of the card, not inside it.
    expect(await menu.evaluate((el) => !el.closest("a"))).toBe(true);
    await menu.focus();
    await page.keyboard.press("Enter");
    for (const target of [menu, edit, remove]) {
      // elementFromPoint: nothing cuts off or covers the control.
      const seen = await target.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        const top = document.elementFromPoint(x + width / 2, y + height - 3);
        return { width, height, top: el.contains(top) };
      });
      expect(seen.width).toBeGreaterThanOrEqual(40);
      expect(seen.height).toBeGreaterThanOrEqual(40);
      expect(seen.top).toBe(true);
    }
    await page.keyboard.press("Tab");
    await expect(edit).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(remove).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(remove).toBeHidden();
    await expect(menu).toBeFocused();
  }
  // Cancelling keeps the article; the focus goes back to the button.
  const menu = page.getByRole("button", { name: /^Sửa hoặc xóa bài/ });
  await menu.click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(title);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(menu).toBeFocused();

  // Someone else saved the article meanwhile: it is not deleted.
  await prisma().communityNews.update({
    where: { id },
    data: { content: "Người khác vừa sửa." },
  });
  await menu.click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Bài viết vừa được thay đổi",
  );
  await page.reload();
  await menu.click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(page.getByText(/Không có tin nào có/)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("an admin deletes the open article and lands on /news", async ({
  page,
}) => {
  const admin = await newAdmin();
  const { id, title } = await publish(admin);
  await signIn(page, admin.email);
  await page.goto("/news/" + id);
  await expect(page.getByRole("link", { name: "Sửa bài" })).toHaveAttribute(
    "href",
    "/admin/news/" + id,
  );
  await page.getByRole("button", { name: "Xóa bài" }).click();
  await page.getByRole("button", { name: "Xác nhận xóa" }).click();
  await page.waitForURL(/\/news$/);
  await expect(
    page.getByRole("heading", { name: "Tin tức cộng đồng" }),
  ).toBeVisible();
  await expect(page.getByText(title)).toHaveCount(0);
});

test("the news on the home page: 4:3 photos, short titles, one line of buttons", async ({
  page,
}) => {
  const admin = await newAdmin();
  const long = "Tiêu đề rất dài để thử xuống dòng ".repeat(4).trim();
  const made = await Promise.all(
    [0, 1, 2, 3].map((n) =>
      admin.call("/api/v1/admin/news", {
        method: "POST",
        json: {
          title: n % 2 ? long : "Tin ngắn " + n,
          content: "Nội dung dài. ".repeat(n * 20 + 1),
          category: "NOTICE",
          imageUrl: null,
          status: "publish",
        },
      }),
    ),
  );
  const cards = page.locator("#news article");
  for (const width of [1366, 768, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(cards).toHaveCount(4);
    const all = await cards.evaluateAll((els) =>
      els.map((el) => {
        const lines = (s: string) => {
          const e = el.querySelector(s)!;
          return Math.round(
            e.getBoundingClientRect().height /
              parseFloat(getComputedStyle(e).lineHeight),
          );
        };
        const img = el.querySelector("img")!.getBoundingClientRect();
        return {
          height: el.getBoundingClientRect().height,
          button: el.querySelector("div > a")!.getBoundingClientRect().bottom,
          ratio: img.width / img.height,
          photo: img.width,
          title: lines("h3"),
          text: lines("p"),
        };
      }),
    );
    for (const c of all) {
      expect(Math.abs(c.ratio - 4 / 3), "" + width).toBeLessThan(0.02);
      expect(c.title).toBeLessThanOrEqual(2);
    }
    expect(all[0].text).toBeLessThanOrEqual(5);
    const small = all.slice(1);
    for (const c of small) expect(c.text).toBeLessThanOrEqual(3);
    if (width < 768) continue;
    expect(all[0].photo).toBeLessThanOrEqual(288);
    for (const c of small) {
      expect(Math.abs(c.height - small[0].height)).toBeLessThan(1);
      expect(Math.abs(c.button - small[0].button)).toBeLessThan(1);
    }
  }
  await prisma().communityNews.deleteMany({
    where: { id: { in: made.map((r) => r.json.data.id as string) } },
  });
});

test("an open card menu covers the next card's button, not the other way", async ({
  page,
}) => {
  const admin = await newAdmin();
  for (let i = 0; i < 3; i++) await publish(admin);
  await signIn(page, admin.email);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/news");
  // The thin cards beside the featured one are the ones close enough.
  await page
    .getByRole("complementary", { name: "Các tin gần đây" })
    .getByRole("button", { name: /^Sửa hoặc xóa bài/ })
    .first()
    .click();
  // The whole item, not just its middle: the next ⋮ sat on one side of it.
  const covered = await page
    .getByRole("button", { name: "Xóa", exact: true })
    .evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      for (let x = left + 2; x < right; x += 4)
        for (let y = top + 2; y < bottom; y += 4)
          if (!el.contains(document.elementFromPoint(x, y))) return true;
      return false;
    });
  expect(covered).toBe(false);
});

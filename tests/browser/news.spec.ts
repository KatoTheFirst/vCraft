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

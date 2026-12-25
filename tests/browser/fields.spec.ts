// Form fields as a phone shows them. Edge cannot draw an iPhone's date field, so
// these are the rules that keep it inside the form there.
import { expect } from "@playwright/test";
import { newAdmin, newUser, password } from "../edge/helpers";
import { test } from "./tiles";

const HINT = "Bấm để chọn ngày";

for (const [name, user, path, label, text] of [
  [
    "date",
    () => newUser("BUYER"),
    "/dashboard/buyer/quotes",
    "Hạn giao",
    "Số lượng cần đặt",
  ],
  [
    "date and time",
    newAdmin,
    "/admin/news/new",
    "Thời điểm đăng",
    "Tiêu đề bài viết",
  ],
] as const)
  test(`an empty ${name} field fits like the others and says what to do`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/login");
    await page.getByLabel("Email").fill((await user()).email);
    await page.getByLabel(/Mật khẩu/).fill(password);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL((url) => url.pathname !== "/login");
    await page.goto(path);
    if (name === "date") await page.getByText("Tạo yêu cầu mua sỉ").click();
    else await page.getByLabel("Trạng thái").selectOption("schedule");

    const field = page.getByLabel(label);
    for (const [property, value] of [
      ["appearance", "none"],
      ["min-width", "0px"],
      ["max-width", "100%"],
      ["text-align", "left"],
    ])
      await expect(field).toHaveCSS(property, value);
    const box = (await field.boundingBox())!;
    const other = (await page.getByLabel(text).boundingBox())!;
    expect(Math.abs(box.height - other.height)).toBeLessThan(1);
    expect(Math.abs(box.width - other.width)).toBeLessThan(1);

    await expect(page.getByText(HINT)).toBeVisible();
    await field.fill(name === "date" ? "2027-03-01" : "2027-03-01T08:00");
    await expect(page.getByText(HINT)).toBeHidden();
  });

test("typed text does not wrap like the label around it", async ({ page }) => {
  await page.goto("/login");
  // Every field gets this from base.css; a label balances its last line.
  const wrap = await page.evaluate(() =>
    ["input", "select", "textarea"].map((tag) => {
      const label = document.querySelector("main label")!;
      const field = label.appendChild(document.createElement(tag));
      const style = getComputedStyle(field).getPropertyValue("text-wrap-style");
      field.remove();
      return style;
    }),
  );
  expect(wrap).toEqual(["auto", "auto", "auto"]);
});

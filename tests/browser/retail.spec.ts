// A guest fills a cart, signs in, orders; the workshop sends; the customer
// confirms. Also: reload, two tabs, broken storage.
import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  listProduct,
  newUser,
  password,
  prisma,
  product,
} from "../edge/helpers";
import { fakeTiles, test } from "./tiles";

async function signedIn(page: Page, email: string) {
  await page.goto("/login");
  const button = page.getByRole("button", { name: "Đăng nhập" });
  await expect(button).toBeEnabled();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await button.click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("guest cart survives signing in, then the order runs to received", async ({
  page,
  context,
  browser,
}) => {
  await fakeTiles(context);
  const tag = randomUUID().slice(0, 6);
  const artisan = await newUser("ARTISAN", "APPROVED");
  const listed = await listProduct(
    artisan.call,
    product({ name: "Ấm lẻ " + tag, price: 150_000 }),
  );
  const buyer = await newUser("BUYER");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/products/" + listed.json.data.id);
  const add = page.getByRole("button", { name: "Thêm vào giỏ" });
  await expect(add).toBeEnabled();
  await expect(page.getByRole("button", { name: /^Bớt một/ })).toBeDisabled();
  await page.getByLabel(/^Số lượng: /).fill("12");
  await expect(page.getByLabel(/^Số lượng: /)).toHaveValue("9");
  await expect(
    page.getByRole("link", { name: "Đặt sỉ để xưởng báo giá" }),
  ).toBeVisible();
  await page.getByLabel(/^Số lượng: /).fill("2");
  await add.click();
  await expect(
    page.getByRole("link", { name: "Giỏ hàng, 2 món" }),
  ).toBeVisible();

  // Another tab sees the same cart, and a reload keeps it.
  const other = await context.newPage();
  await other.goto("/cart");
  await expect(other.getByLabel(/^Số lượng: /)).toHaveValue("2");
  await other.getByRole("button", { name: /^Thêm một/ }).click();
  await expect(
    page.getByRole("link", { name: "Giỏ hàng, 3 món" }),
  ).toBeVisible();
  await other.close();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Giỏ hàng, 3 món" }),
  ).toBeVisible();

  // Ordering as a guest goes to sign-in and comes back to the same cart.
  await page.goto("/cart");
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await page.waitForURL(/\/login\?next=%2Fcart/);
  const button = page.getByRole("button", { name: "Đăng nhập" });
  await expect(button).toBeEnabled();
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByLabel("Mật khẩu").fill(password);
  await button.click();
  await page.waitForURL(/\/cart$/);
  await expect(page.getByLabel(/^Số lượng: /)).toHaveValue("3");
  await expect(page.getByText("Đã chọn 3 món")).toBeVisible();
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(page.getByLabel("Người nhận")).toHaveValue("Biên BUYER");
  await expect(page.getByLabel("Số điện thoại")).toHaveValue("0912345678");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page.getByLabel("Địa chỉ nhận hàng")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page
    .getByLabel("Địa chỉ nhận hàng")
    .fill("Số 1 đường Gốm, Bát Tràng, Hà Nội");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).dblclick();
  await page.waitForURL(/retail-orders\?placed=1/);
  await expect(page.locator("li.card")).toHaveCount(1);
  await expect(page.locator("li.card")).toContainText("450.000");
  await expect(
    page.getByRole("link", { name: "Giỏ hàng, đang trống" }),
  ).toBeVisible();
  expect(
    await prisma().retailOrderItem.count({
      where: { productId: listed.json.data.id },
    }),
  ).toBe(1);

  const workshop = await (await browser.newContext()).newPage();
  await signedIn(workshop, artisan.email);
  await expect(workshop.getByRole("link", { name: /^Giỏ hàng/ })).toHaveCount(
    0,
  );
  await workshop.goto("/dashboard/artisan/retail-orders");
  await workshop.getByRole("button", { name: "Đã gửi hàng" }).click();
  await expect(workshop.locator("li.card")).toContainText("Đang giao");
  await workshop.context().close();

  await page.reload();
  await page.getByRole("button", { name: "Đã nhận hàng" }).click();
  await expect(page.locator("li.card")).toContainText("Đã nhận");
  expect(errors).toEqual([]);
});

test("a guest's Mua ngay keeps its quantity after signing in", async ({
  page,
  context,
}) => {
  await fakeTiles(context);
  const artisan = await newUser("ARTISAN", "APPROVED");
  const listed = await listProduct(artisan.call, product());
  const buyer = await newUser("BUYER");
  const pid = listed.json.data.id as string;
  const { id } = await prisma().user.findUniqueOrThrow({
    where: { email: buyer.email },
  });
  await page.goto("/products/" + pid);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    ["vcraft-cart:" + id, JSON.stringify([{ id: pid, quantity: 8 }])],
  );
  const now = page.getByRole("button", { name: "Mua ngay" });
  await expect(now).toBeEnabled();
  await page.getByLabel(/^Số lượng: /).fill("2");
  await now.click();
  await page.waitForURL(/\/cart\?buy=/);
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await page.waitForURL(/\/login/);
  const button = page.getByRole("button", { name: "Đăng nhập" });
  await expect(button).toBeEnabled();
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByLabel("Mật khẩu").fill(password);
  await button.click();
  await page.waitForURL(/\/cart\?buy=/);
  await expect(page.getByLabel(/^Số lượng: /)).toHaveValue("2");
});

test("broken storage counts as an empty cart", async ({ page, context }) => {
  await fakeTiles(context);
  const artisan = await newUser("ARTISAN", "APPROVED");
  const listed = await listProduct(artisan.call, product());
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/cart");
  for (const junk of [
    "{",
    '{"a":1}',
    '[null,{"id":5},{"id":"x","quantity":-1}]',
  ]) {
    await page.evaluate(
      (value) => localStorage.setItem("vcraft-cart:guest", value),
      junk,
    );
    await page.reload();
    await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();
  }
  await page.goto("/products/" + listed.json.data.id);
  await page.getByRole("button", { name: "Mua ngay" }).click();
  await page.waitForURL(/\/cart\?buy=/);
  await expect(page.getByText("Đã chọn 1 món")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the just-ordered line goes once an order is cancelled", async ({
  page,
  context,
}) => {
  await fakeTiles(context);
  const artisan = await newUser("ARTISAN", "APPROVED");
  const listed = await listProduct(artisan.call, product());
  const buyer = await newUser("BUYER");
  const place = async () => {
    const r = await buyer.call("/api/v1/retail-orders", {
      method: "POST",
      json: {
        key: randomUUID(),
        recipientName: "Người nhận thử",
        phone: "0912345678",
        address: "Số 1 đường Gốm, Bát Tràng, Hà Nội",
        note: "",
        items: [
          { productId: listed.json.data.id, quantity: 1, price: "100000" },
        ],
      },
    });
    expect(r.status).toBe(201);
    return r.json.data[0].id as string;
  };
  await place();
  await signedIn(page, buyer.email);
  const line = page.getByText("Đã đặt hàng.", { exact: true });
  const cancel = async () => {
    await page.getByRole("button", { name: "Hủy đơn" }).first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Hủy đơn" })
      .click();
    await expect(page.locator("li.card").first()).toContainText("Đã hủy");
  };
  await page.goto("/dashboard/buyer/retail-orders?placed=1");
  await expect(line).toBeVisible();
  await cancel();
  await expect(line).toHaveCount(0);
  await expect(page).not.toHaveURL(/placed/);
  await page.reload();
  await expect(line).toHaveCount(0);

  // Cancelled on the detail page, then back to the old address.
  const second = await place();
  await page.goto("/dashboard/buyer/retail-orders?placed=1");
  await expect(line).toBeVisible();
  await page.goto("/dashboard/buyer/retail-orders/" + second);
  await cancel();
  await page.goto("/dashboard/buyer/retail-orders?placed=1");
  await expect(line).toHaveCount(0);
});

test("the minimum-quantity error replaces the hint, not repeats it", async ({
  page,
  context,
}) => {
  await fakeTiles(context);
  const buyer = await newUser("BUYER");
  await signedIn(page, buyer.email);
  await page.goto("/dashboard/buyer/quotes");
  await page.getByText("Tạo yêu cầu mua sỉ").click();
  const same = page.getByText("Hàng có sẵn hoặc trộn mẫu: đặt từ 10 chiếc.");
  await expect(same).toHaveCount(1);
  const quantity = page.getByLabel("Số lượng cần đặt");
  await quantity.fill("5");
  await quantity.blur();
  await expect(quantity).toHaveAttribute("aria-invalid", "true");
  await expect(same).toHaveCount(1);
  await expect(same).toHaveAttribute("role", "alert");
});

test("the number of orders is said only for two workshops or more", async ({
  page,
  context,
}) => {
  await fakeTiles(context);
  const ids: string[] = [];
  for (let i = 0; i < 2; i++) {
    const artisan = await newUser("ARTISAN", "APPROVED");
    ids.push((await listProduct(artisan.call, product())).json.data.id);
  }
  const buyer = await newUser("BUYER");
  const { id } = await prisma().user.findUniqueOrThrow({
    where: { email: buyer.email },
  });
  await signedIn(page, buyer.email);
  const fillCart = async (products: string[]) => {
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [
        "vcraft-cart:" + id,
        JSON.stringify(products.map((pid) => ({ id: pid, quantity: 1 }))),
      ],
    );
    await page.goto("/cart");
    await page.getByRole("button", { name: "Đặt hàng" }).click();
  };
  const split = page.getByText(/đơn, mỗi xưởng một đơn/);
  await fillCart([ids[0]]);
  await expect(page.getByText("Trả tiền khi nhận hàng")).toBeVisible();
  await expect(split).toHaveCount(0);
  await fillCart(ids);
  await expect(split).toContainText("Sẽ tạo 2 đơn, mỗi xưởng một đơn.");
  await page
    .getByLabel("Địa chỉ nhận hàng")
    .fill("Số 1 đường Gốm, Bát Tràng, Hà Nội");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await page.waitForURL(/placed=2/);
  await expect(split).toHaveText("Đã đặt 2 đơn, mỗi xưởng một đơn.");
});

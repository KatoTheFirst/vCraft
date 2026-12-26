// After paying, the order says so; until then it shows the button to pay.
import { expect } from "@playwright/test";
import {
  days,
  listProduct,
  newUser,
  password,
  prisma,
  product,
  type Client,
} from "../edge/helpers";
import { test } from "./tiles";

test("a paid order says what was paid and what happens next", async ({
  page,
}) => {
  const shop = await newUser("ARTISAN", "APPROVED");
  await listProduct(shop.call, product({ category: "Trà cụ" }));
  const buyer = await newUser("BUYER");
  const { id } = (
    await buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category: "Trà cụ",
        description: "Ấm chén",
        quantity: 100,
        budget: null,
        deadline: days(30),
      },
    })
  ).json.data;
  const act = async (call: Client, json: Record<string, unknown>) => {
    const { version } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
    });
    const r = await call("/api/v1/quotes/" + id, {
      method: "PATCH",
      json: { version, ...json },
    });
    expect(r.status, r.text).toBe(200);
  };
  await act(buyer.call, { action: "send" });
  await act(shop.call, {
    action: "bid",
    unitPrice: 378_000,
    quantity: 100,
    completionDate: days(14),
  });
  const bid = await prisma().quoteBid.findFirstOrThrow({
    where: { requestId: id },
  });
  await act(buyer.call, { action: "accept", bidId: bid.id });

  await page.goto("/login");
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  await page.goto("/dashboard/buyer/quotes?id=" + id);
  const paid = page.getByText(
    "Đã thanh toán 37.800.000 ₫. Chờ xưởng bắt đầu sản xuất.",
  );
  const link = page.getByRole("link", { name: /^Thanh toán 37\.800\.000 ₫/ });
  await expect(paid).toHaveCount(0);
  await link.click();

  // One wording that is true for a QR code, a transfer and a wallet.
  const button = page.locator("main form button");
  for (const method of ["Quét mã QR", "Chuyển khoản", "Ví điện tử"]) {
    await page.getByLabel(method, { exact: true }).check();
    await expect.soft(button).toHaveText("Tôi đã thanh toán (mô phỏng)");
  }
  await button.click();
  await page.waitForURL("**/dashboard/buyer/quotes?id=" + id);
  await expect(paid).toBeVisible();
  await expect(link).toHaveCount(0);

  // Back to the payment page, then a reload: nothing can be paid a second time.
  await page.goBack();
  await page.reload();
  await expect(
    page.getByText("không còn khoản nào cần thanh toán"),
  ).toBeVisible();
  expect(
    await prisma().paymentHold.count({ where: { bid: { requestId: id } } }),
  ).toBe(1);
  await page.goForward();

  // Only while the order waits: production has its own step in the bar.
  await act(shop.call, { action: "start" });
  await page.reload();
  await expect(page.getByText("Chờ xưởng bắt đầu sản xuất")).toHaveCount(0);
});

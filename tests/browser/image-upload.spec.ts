import { expect } from "@playwright/test";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { newUser, password } from "../edge/helpers";
import { test } from "./tiles";

test("pictures go one by one, big ones shrunk, a bad one costs only itself", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  await page.goto("/login");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  await page.goto("/dashboard/artisan/profile");

  // Noise does not compress: about 4.3 MiB, above what Netlify accepts.
  const [w, h] = [1500, 1000];
  const big = await sharp(randomBytes(w * h * 3), {
    raw: { width: w, height: h, channels: 3 },
  })
    .png()
    .toBuffer();
  expect(big.length).toBeGreaterThan(4 * 1024 * 1024);
  const sizes: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/v1/uploads"))
      sizes.push(Number(r.headers()["content-length"] ?? 0));
  });
  const picker = page.getByLabel("Tải ảnh xưởng");
  await picker.setInputFiles([
    { name: "to.png", mimeType: "image/png", buffer: big },
    { name: "hong.png", mimeType: "image/png", buffer: Buffer.from("no") },
    {
      name: "nho.png",
      mimeType: "image/png",
      buffer: await sharp({
        create: { width: 32, height: 32, channels: 3, background: "white" },
      })
        .png()
        .toBuffer(),
    },
  ]);
  await expect(page.getByText(/Đã tải 2\/3 ảnh\. hong\.png:/)).toBeVisible();
  await expect(page.getByRole("img", { name: /^Ảnh xưởng \d/ })).toHaveCount(2);
  expect(sizes).toHaveLength(3);

  // A host that rejects the body answers 413 with a page, not JSON.
  await page.route("**/api/v1/uploads", (route) =>
    route.fulfill({ status: 413, body: "<html>too large</html>" }),
  );
  await picker.setInputFiles({
    name: "a.png",
    mimeType: "image/png",
    buffer: Buffer.from("x"),
  });
  await expect(
    page.getByText("Ảnh quá lớn so với giới hạn của máy chủ."),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: /^Ảnh xưởng \d/ })).toHaveCount(2);
});

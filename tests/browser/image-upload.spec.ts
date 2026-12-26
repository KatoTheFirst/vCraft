import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { newUser, password } from "../edge/helpers";
import { test } from "./tiles";

async function openProfile(page: Page) {
  const owner = await newUser("ARTISAN", "APPROVED");
  await page.goto("/login");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  await page.goto("/dashboard/artisan/profile");
}

test("pictures go one by one, big ones shrunk, a bad one costs only itself", async ({
  page,
}) => {
  await openProfile(page);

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
  // The remove button stays a circle: the dashboard's button height is not its.
  const box = await page
    .getByRole("button", { name: "Gỡ ảnh 1" })
    .boundingBox();
  expect(box!.width).toBe(box!.height);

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

test("a phone photo above 5 MiB is shrunk first and stays upright", async ({
  page,
}) => {
  await openProfile(page);
  // Taken upright: the sensor image lies on its side and EXIF 6 turns it.
  // Its left edge is the top of the picture, its top left corner the top right.
  const [w, h] = [8064, 6048];
  const mark = (background: string, width: number, height: number) => ({
    input: { create: { width, height, channels: 3 as const, background } },
    left: 0,
    top: 0,
  });
  const photo = await sharp(randomBytes((w / 6) * (h / 6) * 3), {
    raw: { width: w / 6, height: h / 6, channels: 3 },
  })
    .resize(w, h, { kernel: "cubic" })
    .composite([mark("#f00", w / 4, h), mark("#0f0", w / 4, h / 4)])
    .withMetadata({ orientation: 6 })
    .jpeg({ quality: 82 })
    .toBuffer();
  const MIB = 1024 * 1024;
  expect(photo.length).toBeGreaterThan(7 * MIB);
  expect(photo.length).toBeLessThan(12 * MIB);
  const sizes: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/v1/uploads"))
      sizes.push(Number(r.headers()["content-length"] ?? 0));
  });
  const picker = page.getByLabel("Tải ảnh xưởng");
  const send = (buffer: Buffer) =>
    picker.setInputFiles({ name: "dt.jpg", mimeType: "image/jpeg", buffer });

  await send(photo);
  const shown = page.getByRole("img", { name: "Ảnh xưởng 1" });
  await expect(shown).toBeVisible();

  expect(sizes).toHaveLength(1);
  expect(sizes[0]).toBeLessThan(5 * MIB);
  const src = (await shown.getAttribute("src"))!.replace(/thumb$/, "web");
  const { data, info } = await sharp(await (await page.request.get(src)).body())
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([1200, 1600]);
  const strongest = (x: number, y: number) => {
    const at = (y * info.width + x) * info.channels;
    const [r, g, b] = data.subarray(at, at + 3);
    return r > 200 && g < 60 && b < 60
      ? "red"
      : g > 200 && r < 60 && b < 60
        ? "green"
        : "other";
  };
  expect(strongest(200, 100)).toBe("red"); // top left
  expect(strongest(1100, 100)).toBe("green"); // top right
  expect(strongest(200, 1500)).toBe("other"); // bottom left

  // Too large even to open, and a file that cannot be shrunk: nothing is sent.
  await send(Buffer.alloc(30 * MIB + 1));
  await expect(page.getByText("Ảnh gốc quá 30 MB.")).toBeVisible();
  await send(Buffer.alloc(5 * MIB + 1));
  await expect(page.getByText("Ảnh quá 5 MiB.")).toBeVisible();
  expect(sizes).toHaveLength(1);
});

test("a light photo of more than 24 megapixels is shrunk too", async ({
  page,
}) => {
  await openProfile(page);
  const photo = await sharp({
    create: { width: 5712, height: 4284, channels: 3, background: "#a52" },
  })
    .jpeg()
    .toBuffer();
  expect(photo.length).toBeLessThan(3.5 * 1024 * 1024);
  await page.getByLabel("Tải ảnh xưởng").setInputFiles({
    name: "24mp.jpg",
    mimeType: "image/jpeg",
    buffer: photo,
  });
  await expect(page.getByRole("img", { name: "Ảnh xưởng 1" })).toBeVisible();
  await expect(page.getByText("24 megapixel")).toHaveCount(0);
});

// 8.1 in a real browser: the same three scenarios as tests/e2e, driven through
// the UI where a person would click. Setup (accounts, products) uses the API.
import { expect, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  days,
  newAdmin,
  newUser,
  password,
  png,
  prisma,
  product,
  uploadForm,
  listProduct,
} from "../edge/helpers";
import { BADGE, INVALID } from "../e2e/helpers";
import { test } from "./tiles";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("scenario 1: admin suspends and reinstates a workshop in the browser", async ({
  page,
  request,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const admin = await newAdmin();
  const created = await listProduct(owner.call, product());
  const pid = created.json.data.id as string;
  expect((await request.get("/products/" + pid)).status()).toBe(200);
  await signIn(page, admin.email);
  await page.goto("/admin/workshops/" + owner.profile!.id);
  await page.getByRole("button", { name: "Khóa", exact: true }).click();
  await page
    .getByRole("dialog")
    .locator("textarea")
    .fill("Kiểm tra trình duyệt");
  await page.getByRole("button", { name: /Xác nhận khóa/ }).click();
  // The row/page updates without a reload, and the public page is gone.
  await expect(page.getByRole("button", { name: "Mở khóa" })).toBeVisible();
  expect((await request.get("/products/" + pid)).status()).toBe(404);
  await page.getByRole("button", { name: "Mở khóa" }).click();
  await expect(
    page.getByRole("button", { name: "Khóa", exact: true }),
  ).toBeVisible();
  expect((await request.get("/products/" + pid)).status()).toBe(200);
});

test("scenario 2: scanning the QR URL shows the badge; a changed stamp shows the warning", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const pid = (await listProduct(owner.call, product())).json.data.id as string;
  const code = (
    await owner.call(`/api/v1/products/${pid}/batches`, {
      method: "POST",
      json: { quantity: 10 },
    })
  ).json.data.code as string;
  const steps = ["Nung lò", "Nhào đất", "Vẽ men"];
  const when = [7, 1, 4];
  for (const [i, title] of steps.entries()) {
    const url = (
      await owner.call("/api/v1/uploads", {
        method: "POST",
        body: uploadForm("production-log", [
          { data: await png(48), type: "image/png" },
        ]),
      })
    ).json.data[0].url as string;
    await owner.call(`/api/v1/batches/${code}/logs`, {
      method: "POST",
      json: {
        occurredAt: new Date(Date.UTC(2026, 10, when[i], 3)).toISOString(),
        title,
        images: [url],
      },
    });
  }
  const traceUrl = new URL(
    (
      await owner.call(`/api/v1/batches/${code}/qr`, {
        method: "POST",
        json: {},
      })
    ).json.data.traceUrl,
  ).pathname;
  await page.goto(traceUrl);
  await expect(page.getByText(BADGE).first()).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text.indexOf("Nhào đất")).toBeLessThan(text.indexOf("Vẽ men"));
  expect(text.indexOf("Vẽ men")).toBeLessThan(text.indexOf("Nung lò"));
  await page.screenshot({ path: "test-results/trace-ok.png", fullPage: true });
  await page.goto(traceUrl.slice(0, -1) + (traceUrl.endsWith("A") ? "B" : "A"));
  await expect(page.getByText(INVALID).first()).toBeVisible();
  await expect(page.getByText(BADGE)).toHaveCount(0);
});

test("scenario 3: buyer picks a workshop on the quotes page; the other workshop sees it closed", async ({
  page,
}) => {
  const tag = "bt" + randomUUID().replace(/-/g, "").slice(0, 8);
  const category = "Đồ bàn ăn";
  const shops = [];
  for (const n of ["A", "B"]) {
    const w = await newUser("ARTISAN", "APPROVED");
    await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: {
        name: `Xưởng ${n} ${tag}`,
        latitude: 20.97,
        longitude: 105.91,
        isOpen: true,
      },
    });
    await listProduct(w.call, product({ category }));
    shops.push(w);
  }
  const buyer = await newUser("BUYER");
  const draft = await buyer.call("/api/v1/quotes", {
    method: "POST",
    json: {
      category,
      description: "Đơn trình duyệt " + tag,
      quantity: 50,
      budget: null,
      deadline: days(20),
    },
  });
  const id = draft.json.data.id as string;
  const sent = await buyer.call("/api/v1/quotes/" + id, {
    method: "PATCH",
    json: { action: "send", version: draft.json.data.version },
  });
  await Promise.all(
    shops.map((w, i) =>
      w.call("/api/v1/quotes/" + id, {
        method: "PATCH",
        json: {
          action: "bid",
          unitPrice: 40000 + i * 1000,
          quantity: 50,
          completionDate: days(10),
          version: sent.json.data.version,
        },
      }),
    ),
  );
  // Map: the workshop can be found and offers a Google Maps directions link.
  await page.goto("/map");
  await page.getByPlaceholder("Nhập tên xưởng hoặc làng nghề").fill(tag);
  await page.getByText(`Xưởng A ${tag}`).first().click();
  const directions = page.getByRole("link", { name: /Xem đường đi/ }).first();
  await expect(directions).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/dir\//,
  );
  // Buyer chooses the first workshop in the browser.
  await signIn(page, buyer.email);
  await page.goto("/dashboard/buyer/quotes");
  const toggle = page.getByRole("button", {
    name: new RegExp("Đơn trình duyệt " + tag),
  });
  await expect(toggle).toBeVisible();
  const choose = page.getByRole("button", { name: "Chọn xưởng" }).first();
  if (!(await choose.isVisible())) await toggle.click();
  await choose.click();
  await expect(page.getByText("Đã chốt xưởng").first()).toBeVisible();
  // The other workshop's page says the order closed on another workshop.
  // Signed in, /login would send the buyer away (A21): drop that session first.
  await page.context().clearCookies();
  await signIn(page, shops[1].email);
  await page.goto("/dashboard/artisan/quotes");
  await expect(page.getByText("Đã chốt xưởng khác").first()).toBeVisible();
});

test("7.2: admin writes, pins and deletes a news article in the browser", async ({
  page,
}) => {
  const admin = await newAdmin();
  const title = "Hỗ trợ làng nghề " + randomUUID().slice(0, 8);
  await signIn(page, admin.email);
  await page.goto("/admin/news/new");
  await page.getByLabel("Tiêu đề bài viết").fill(title);
  await page.getByLabel("Phân loại").selectOption({ label: "Sự kiện" });
  await page.getByLabel("Tải ảnh bìa").setInputFiles({
    name: "bia.png",
    mimeType: "image/png",
    buffer: await png(64),
  });
  await expect(page.getByText("Đã chọn 1 ảnh")).toBeVisible();
  await page
    .getByLabel("Nội dung bài viết")
    .fill("Dòng một\nDòng hai\n\n## Cách đăng ký\n- Nộp hồ sơ\n- Chờ duyệt");
  await page.getByLabel("Trạng thái").selectOption({ label: "Đăng ngay" });
  await page.getByRole("button", { name: "Xem trước" }).click();
  const article = page.getByLabel("Bản xem trước");
  await expect(article).toContainText("Dòng hai");
  await expect(article.getByRole("heading", { level: 2 })).toHaveText(
    "Cách đăng ký",
  );
  await expect(article.getByRole("listitem")).toHaveText([
    "Nộp hồ sơ",
    "Chờ duyệt",
  ]);
  const layout = (a: Locator) =>
    a
      .locator("h1, h2, li, img, p.whitespace-pre-line")
      .evaluateAll((all) => all.map((e) => [e.className, e.textContent]));
  const previewed = await layout(article);
  await page.getByRole("button", { name: "Tiếp tục chỉnh sửa" }).click();
  await page.getByRole("button", { name: "Lưu bài viết" }).click();
  await page.waitForURL(/\/admin\/news$/);
  const row = page.locator("li.card").filter({ hasText: title });
  await row.getByRole("button", { name: "Ghim" }).click();
  await expect(row).toContainText("Đang ghim");
  await page.goto("/news");
  await page.getByRole("link", { name: title }).first().click();
  await page.waitForURL(/\/news\/.+/);
  // The preview and the public page show the article the same way.
  expect(await layout(page.locator("article").first())).toEqual(previewed);
  await page.goto("/admin/news");
  await row.getByRole("button", { name: "Xóa" }).click();
  await page.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(row).toHaveCount(0);
});

test("2.2: bad input is stopped before sending; suggestions work by keyboard", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const name = "Lọ " + randomUUID().slice(0, 8);
  const pid = (await listProduct(owner.call, product({ name }))).json.data
    .id as string;
  let sent = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/v1/auth/register")) sent++;
  });
  await page.goto("/register");
  await page.getByRole("button", { name: "Đăng ký" }).click();
  const fullName = page.getByLabel("Họ và tên");
  await expect(fullName).toBeFocused();
  await expect(fullName).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Vui lòng nhập trường này.")).toHaveCount(4);
  await page.getByLabel("Email").fill("khong-phai-email");
  await page.getByLabel("Số điện thoại").fill("12");
  await page.getByLabel("Họ và tên").focus();
  await expect(page.getByText("Email không hợp lệ.")).toBeVisible();
  await expect(
    page.getByText("Số điện thoại Việt Nam không hợp lệ."),
  ).toBeVisible();
  expect(sent).toBe(0);

  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Tìm kiếm" });
  await box.fill(name);
  await expect(page.getByRole("option", { name })).toBeVisible();
  await box.press("ArrowDown");
  await box.press("Enter");
  await page.waitForURL("**/products/" + pid);

  // A29: a pasted link sets the pin, a wrong place is refused, a saved place
  // is shown as a link and not as numbers.
  await signIn(page, owner.email);
  await page.goto("/dashboard/artisan/profile");
  const link = page.getByLabel("Hoặc dán link Google Maps");
  await link.fill("https://maps.app.goo.gl/abc");
  await expect(page.getByText(/Đây là link rút gọn/)).toBeVisible();
  await link.fill("https://www.google.com/maps/@10.8231,106.6297,15z");
  await expect(page.getByText(/phải ở quanh làng Bát Tràng/)).toBeVisible();
  await expect(page.getByTitle("Vị trí xưởng")).toHaveCount(0);
  await link.fill(
    "https://www.google.com/maps/place/X/@20.97,105.91,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d20.975!4d105.912",
  );
  await expect(page.getByTitle("Vị trí xưởng")).toBeVisible();
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page.getByText("Đã lưu hồ sơ xưởng.")).toBeVisible();
  const saved = await prisma().artisanProfile.findUniqueOrThrow({
    where: { id: owner.profile!.id },
  });
  expect([saved.latitude, saved.longitude]).toEqual([20.975, 105.912]);
  // Clicking the map moves it.
  await page
    .locator(".leaflet-container")
    .click({ position: { x: 60, y: 60 } });
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect
    .poll(
      async () =>
        (
          await prisma().artisanProfile.findUniqueOrThrow({
            where: { id: owner.profile!.id },
          })
        ).latitude,
    )
    .not.toBe(20.975);
});

test("B.4: the overview shows the database counts; the product button opens the quote form", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const pid = (await listProduct(owner.call, product({ category: "Trà cụ" })))
    .json.data.id as string;
  const admin = await newAdmin();
  await signIn(page, admin.email);
  await page.goto("/admin");
  const db = prisma();
  const kpi = (name: string) =>
    page.getByRole("region", { name }).locator("p").first();
  await expect(kpi("Hộ nghệ nhân đang hoạt động")).toHaveText(
    (
      await db.artisanProfile.count({
        where: { approval: "APPROVED", user: { role: "ARTISAN" } },
      })
    ).toLocaleString("vi-VN"),
  );
  await expect(kpi("Lô đã cấp mã QR")).toHaveText(
    (
      await db.productionBatch.count({ where: { qrIssuedAt: { not: null } } })
    ).toLocaleString("vi-VN"),
  );
  await page.getByRole("img", { name: /^Đã giao hàng:/ }).focus();
  await expect(page.getByText(/^Đã giao hàng: \d+ đơn$/)).toBeVisible();
  await page.getByRole("button", { name: "Làm mới số liệu" }).click();
  await expect(
    page.getByRole("button", { name: "Làm mới số liệu" }),
  ).toBeEnabled();

  const buyer = await newUser("BUYER");
  await page.context().clearCookies();
  await page.goto("/products/" + pid);
  await page
    .getByRole("link", { name: "Yêu cầu báo giá từ xưởng này" })
    .click();
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL(/\/dashboard\/buyer\/quotes\?product=/);
  await expect(page.getByLabel("Phân loại sản phẩm")).toHaveValue("Trà cụ");
});

test("B.2: open-only and category filters, my location, and picking by hand", async ({
  page,
  context,
}) => {
  const tag = "bd" + randomUUID().slice(0, 8);
  const shop = async (name: string, isOpen: boolean, latitude: number) => {
    const owner = await newUser("ARTISAN", "APPROVED");
    await prisma().artisanProfile.update({
      where: { id: owner.profile!.id },
      data: { name: `${name} ${tag}`, isOpen, latitude, longitude: 105.9 },
    });
    await listProduct(owner.call, product({ category: "Chậu cây" }));
  };
  await shop("Xa", true, 21.02);
  await shop("Đóng", false, 20.98);
  await shop("Gần", true, 20.99);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 20.99, longitude: 105.9 });
  const sentLocation: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("20.99")) sentLocation.push(r.url());
  });
  await page.goto("/map");
  await page.getByLabel("Tìm xưởng hoặc làng nghề").fill(tag);
  const names = page.locator("aside [data-slug] strong");
  await expect(names).toHaveCount(3);
  await page.getByLabel("Chỉ xưởng đang mở cửa").check();
  await expect(names).toHaveCount(2);
  await page.getByLabel("Dòng sản phẩm").selectOption("Trà cụ");
  await expect(names).toHaveCount(0);
  await page.getByLabel("Dòng sản phẩm").selectOption("Chậu cây");
  await page.getByRole("button", { name: "Vị trí của tôi" }).click();
  await expect(names.first()).toHaveText("Gần " + tag);
  await expect(page.locator("aside [data-slug]").first()).toContainText(
    "đường chim bay",
  );
  expect(sentLocation).toEqual([]);

  // Denied: the visitor picks the start on the map instead.
  await context.clearPermissions();
  await page.reload();
  await page.getByRole("button", { name: "Vị trí của tôi" }).click();
  await expect(page.getByText("Bấm lên bản đồ")).toBeVisible({
    timeout: 20_000,
  });
  await page
    .locator(".leaflet-container")
    .click({ position: { x: 40, y: 250 } });
  await expect(page.getByText("từ điểm đã chọn")).toBeVisible();
});

test("B.1: the buyer splits an order, the admin follows each share", async ({
  page,
}) => {
  const category = "Trà cụ";
  const tag = "chiaui" + randomUUID().slice(0, 8);
  const shops = [];
  for (const n of ["Một", "Hai"]) {
    const w = await newUser("ARTISAN", "APPROVED");
    await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: { name: `Xưởng ${n} ${tag}` },
    });
    await listProduct(w.call, product({ category }));
    shops.push(w);
  }
  const buyer = await newUser("BUYER");
  const draft = (
    await buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category,
        description: "Đơn " + tag,
        quantity: 120,
        budget: null,
        deadline: days(30),
      },
    })
  ).json.data;
  const sent = (
    await buyer.call("/api/v1/quotes/" + draft.id, {
      method: "PATCH",
      json: { action: "send", version: draft.version },
    })
  ).json.data;
  for (const w of shops)
    await w.call("/api/v1/quotes/" + draft.id, {
      method: "PATCH",
      json: {
        action: "bid",
        unitPrice: 1000,
        quantity: 80,
        completionDate: days(14),
        version: sent.version,
      },
    });
  await signIn(page, buyer.email);
  await page.goto("/dashboard/buyer/quotes?id=" + draft.id);
  const first = page.getByLabel(`Xưởng Một ${tag}`);
  const second = page.getByLabel(`Xưởng Hai ${tag}`);
  const confirm = page.getByRole("button", { name: "Đặt theo cách chia này" });
  await first.fill("90");
  await second.fill("30");
  await expect(confirm).toBeDisabled(); // over the offered capacity
  // and it says why, before anyone submits.
  await expect(page.getByText("Nhập số nguyên từ 0 đến 80.")).toBeVisible();
  await first.fill("70");
  await expect(page.getByText("còn lại 20")).toBeVisible();
  await expect(confirm).toBeDisabled();
  await second.fill("50");
  await confirm.click();
  await expect(page.getByText("Xưởng nhận làm 70")).toBeVisible();
  await expect(page.getByText("Xưởng nhận làm 50")).toBeVisible();

  const admin = await newAdmin();
  await page.context().clearCookies();
  await signIn(page, admin.email);
  await page.goto("/admin/orders");
  const order = page.locator("li.card").filter({ hasText: "Đơn " + tag });
  await expect(order).toContainText(`Xưởng Một ${tag}Số lượng70Đã giao0`);
  await expect(order).toContainText(`Xưởng Hai ${tag}Số lượng50Đã giao0`);
});

test("long unspaced names do not widen the page on a phone", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  const name = "Ấ".repeat(120);
  const pid = (await listProduct(owner.call, product({ name, story: name })))
    .json.data.id as string;
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of [
    "/products/" + pid,
    "/products?q=" + name.slice(0, 100),
  ]) {
    await page.goto(path);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      path,
    ).toBeLessThanOrEqual(0);
  }
});

test("the upload hint goes away once the product is saved", async ({
  page,
}) => {
  const owner = await newUser("ARTISAN", "APPROVED");
  await signIn(page, owner.email);
  await page.goto("/dashboard/artisan/products");
  await page.getByText("Thêm sản phẩm").click();
  await page.getByLabel("Tên sản phẩm").fill("Bát thử");
  await page.locator("input[name=categories]:visible").first().check();
  await page.getByLabel(/^Giá/).fill("10000");
  await page.locator("input[type=file]:visible").setInputFiles({
    name: "a.png",
    mimeType: "image/png",
    buffer: await png(),
  });
  await expect(page.getByText("Đã tải ảnh.")).toBeVisible();
  await page.getByRole("button", { name: "Lưu bản nháp" }).click();
  await expect(page.getByText("Đã tạo sản phẩm.")).toBeVisible();
  await expect(page.getByText("Đã tải ảnh.")).toBeHidden();
});

test("A24: one click sends a request; when sending fails the draft stays", async ({
  page,
}) => {
  const tag = "gui" + randomUUID().slice(0, 8);
  const shop = await newUser("ARTISAN", "APPROVED");
  await prisma().artisanProfile.update({
    where: { id: shop.profile!.id },
    data: { name: "Xưởng " + tag },
  });
  const pid = (
    await listProduct(
      shop.call,
      product({ category: "Trà cụ", name: "Ấm " + tag }),
    )
  ).json.data.id as string;
  const buyer = await newUser("BUYER");
  await signIn(page, buyer.email);
  await page.goto("/products/" + pid);
  await page
    .getByRole("link", { name: "Yêu cầu báo giá từ xưởng này" })
    .click();
  await expect(page.getByLabel(`Chỉ gửi Xưởng ${tag}`)).toBeChecked();
  await expect(page.getByLabel("Quy cách và yêu cầu")).toHaveValue(
    new RegExp("Ấm " + tag),
  );
  const fill = async (text: string) => {
    await page.getByLabel("Quy cách và yêu cầu").fill(text);
    await page.getByLabel("Số lượng cần đặt").fill("100");
    await page.getByLabel(/^Ngân sách/).pressSequentially("52000000");
    await page.getByLabel("Hạn giao").fill(days(30).slice(0, 10));
  };
  await fill("Lần một " + tag);
  await expect(page.getByLabel(/^Ngân sách/)).toHaveValue("52.000.000");
  await page.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByText("Đã gửi yêu cầu.")).toBeVisible();
  const row = (text: string) =>
    page.locator("article").filter({ hasText: text + " " + tag });
  await expect(row("Lần một")).toContainText("Đã gửi tới xưởng");
  await expect(row("Lần một")).toContainText(/VC-\d{6}/);
  // The form is empty again, so a second click cannot send it twice.
  await expect(page.getByLabel("Số lượng cần đặt")).toHaveValue("");

  await page.route("**/api/v1/quotes/*", (route) =>
    route.request().method() === "PATCH" ? route.abort() : route.continue(),
  );
  await fill("Lần hai " + tag);
  await page.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(
    page.getByText(/Đã lưu bản nháp nhưng chưa gửi được/),
  ).toBeVisible();
  await expect(row("Lần hai")).toContainText("Bản nháp");
  await expect(row("Lần hai").getByLabel("Số lượng cần đặt")).toHaveValue(
    "100",
  );
  await page.unrouteAll();
  await row("Lần hai").getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(row("Lần hai")).toContainText("Đã gửi tới xưởng");
});

test("signing in on a slow line: the button waits for the script, nothing typed is lost", async ({
  page,
}) => {
  const buyer = await newUser("BUYER");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/chunks/**", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/login", { waitUntil: "commit" });
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByLabel(/Mật khẩu/).fill(password);
  await page.getByLabel(/Mật khẩu/).press("Enter");
  const button = page.getByRole("button", { name: "Đăng nhập" });
  await expect(button).toBeDisabled();
  expect(page.url()).not.toContain("password");

  release();
  await button.click();
  await page.waitForURL((url) => url.pathname !== "/login");
});

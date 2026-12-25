// B33: a product goes public only with a batch that has a photographed log.
// A28: the public page then shows each batch's QR and its trace link.
import test from "node:test";
import assert from "node:assert/strict";
import {
  client,
  listProduct,
  newUser,
  png,
  prisma,
  product,
  skip,
  uploadForm,
} from "./helpers";
import { decodeQr } from "../e2e/helpers";
test(
  "publishing needs a batch log with an image; older public products stay",
  { skip },
  async () => {
    const { call } = await newUser("ARTISAN", "APPROVED");
    const item = product();
    const refused = await call("/api/v1/products", {
      method: "POST",
      json: item,
    });
    assert.equal(refused.status, 409, refused.text);
    assert.match(refused.json.message, /tạo lô, thêm mốc có ảnh/);
    const made = await call("/api/v1/products", {
      method: "POST",
      json: { ...item, published: false },
    });
    assert.equal(made.status, 201, made.text);
    const id = made.json.data.id as string;
    const publish = () =>
      call("/api/v1/products/" + id, { method: "PUT", json: item });
    assert.equal((await publish()).status, 409, "no batch");
    const { code } = (
      await call(`/api/v1/products/${id}/batches`, {
        method: "POST",
        json: { quantity: 3 },
      })
    ).json.data;
    assert.equal((await publish()).status, 409, "batch without a log");
    const log = async (images: string[]) =>
      (
        await call(`/api/v1/batches/${code}/logs`, {
          method: "POST",
          json: {
            occurredAt: new Date(Date.now() - 86_400_000).toISOString(),
            title: "Tạo hình",
            images,
          },
        })
      ).status;
    assert.equal(await log([]), 201);
    assert.equal((await publish()).status, 409, "log without an image");
    const upload = await call("/api/v1/uploads", {
      method: "POST",
      body: uploadForm("production-log", [
        { data: await png(), type: "image/png" },
      ]),
    });
    assert.equal(await log([upload.json.data[0].url]), 201);
    assert.equal((await client()("/products/" + id)).status, 404, "a draft");
    assert.equal((await publish()).status, 200);
    assert.equal((await client()("/products/" + id)).status, 200);

    // Public since before the rule: editing it does not take it down.
    const old = (await listProduct(call, item)).json.data.id as string;
    const edit = await call("/api/v1/products/" + old, {
      method: "PUT",
      json: { ...item, name: "Bình đổi tên" },
    });
    assert.equal(edit.status, 200, edit.text);
    const page = await call("/dashboard/artisan/products");
    assert.match(page.text, /đang công khai nhưng chưa có nhật ký kèm ảnh/);
    // Once hidden, it needs the log like any other.
    const put = (published: boolean) =>
      call("/api/v1/products/" + old, {
        method: "PUT",
        json: { ...item, published },
      });
    assert.equal((await put(false)).status, 200);
    assert.equal((await put(true)).status, 409);
  },
);
test(
  "the public product page shows the QR and trace link of issued batches only",
  { skip },
  async () => {
    const { call } = await newUser("ARTISAN", "APPROVED");
    const id = (await listProduct(call, product())).json.data.id as string;
    const batch = async () =>
      (
        await call(`/api/v1/products/${id}/batches`, {
          method: "POST",
          json: { quantity: 3 },
        })
      ).json.data.code as string;
    const issued = await batch();
    const waiting = await batch();
    await prisma().productionBatch.update({
      where: { code: waiting },
      data: { qrIssuedAt: null },
    });
    const { text } = await client()("/products/" + id);
    const images = [
      ...text.matchAll(/<img[^>]*src="(data:image\/svg\+xml;base64,[^"]+)"/g),
    ];
    assert.equal(images.length, 1);
    const url = new URL(
      await decodeQr(Buffer.from(images[0][1].split(",")[1], "base64")),
    );
    assert.match(url.pathname, new RegExp(`^/trace/${issued}/[\\w-]{22}$`));
    assert.ok(text.includes(`href="${url.pathname}"`), "the same link");
    assert.equal((await client()(url.pathname)).status, 200);
    assert.ok(text.includes("Lô " + waiting) || text.includes(waiting));
    assert.ok(!text.includes("/trace/" + waiting), "not issued yet");
    // The print files stay with the workshop.
    assert.equal(
      (await client()(`/api/v1/batches/${issued}/qr?format=svg`)).status,
      401,
    );
  },
);

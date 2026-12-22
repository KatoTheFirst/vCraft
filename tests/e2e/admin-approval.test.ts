// 8.1, scenario 1: a new workshop registers, uploads its certificate, the
// admin reviews and approves it, it goes on sale; suspension hides it at once.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  client,
  newAdmin,
  newUser,
  png,
  product,
  skip,
  uploadForm,
} from "./helpers";
test(
  "scenario 1: register → certificate → admin review → approved → suspended → reinstated",
  { skip, timeout: 120_000 },
  async () => {
    const tag = "e2e" + randomUUID().replace(/-/g, "").slice(0, 8);
    const name = "Xưởng " + tag;
    const owner = await newUser("ARTISAN", "PENDING", name);
    const admin = await newAdmin();
    const anon = client();

    // 1. Pending: cannot sell, dashboard says so.
    const early = await owner.call("/api/v1/products", {
      method: "POST",
      json: product(),
    });
    assert.equal(early.status, 403, "pending workshop cannot list products");
    const dash = await owner.call("/dashboard/artisan");
    assert.equal(dash.status, 200);

    // 2. Uploads the certificate and fills in the profile (with coordinates).
    const cert = (
      await owner.call("/api/v1/uploads", {
        method: "POST",
        body: uploadForm("certificate", [
          { data: await png(64), type: "image/png" },
        ]),
      })
    ).json.data[0].url as string;
    const mine = (await owner.call("/api/v1/workshop")).json.data;
    const saved = await owner.call("/api/v1/workshop", {
      method: "PUT",
      json: {
        name,
        story: "Xưởng thử nghiệm luồng.",
        familyHistory: "",
        latitude: 20.9756,
        longitude: 105.9132,
        isOpen: true,
        images: [],
        certificates: [cert],
        version: mine.version,
      },
    });
    assert.equal(saved.status, 200, saved.text);

    // 3. Admin finds it in the pending list and opens the certificate.
    const list = await admin.call(
      "/api/v1/admin/workshops?q=" + encodeURIComponent(owner.email),
    );
    assert.equal(list.status, 200);
    assert.equal(list.json.data.status, "PENDING");
    assert.equal(list.json.data.items.length, 1);
    const id = list.json.data.items[0].id as string;
    const listPage = await admin.call(
      "/admin/workshops?q=" + encodeURIComponent(owner.email),
    );
    assert.ok(listPage.text.includes(name), "list page shows the workshop");
    const detailPage = await admin.call("/admin/workshops/" + id);
    assert.equal(detailPage.status, 200);
    assert.ok(detailPage.text.includes(owner.email), "detail page shows email");
    assert.equal(
      (await admin.call(cert)).status,
      200,
      "admin sees certificate",
    );
    assert.equal((await anon(cert)).status, 404, "public cannot see it");

    // 4. Approve.
    const detail = (await admin.call("/api/v1/admin/workshops/" + id)).json
      .data;
    const approve = await admin.call("/api/v1/admin/workshops/" + id, {
      method: "PATCH",
      json: { approval: "APPROVED", version: detail.version },
    });
    assert.equal(approve.status, 200, approve.text);

    // 5. Now it can sell, and the public sees the workshop and the product.
    const pname = "Bình " + tag;
    const created = await owner.call("/api/v1/products", {
      method: "POST",
      json: product({ name: pname, category: "Bình hoa" }),
    });
    assert.equal(created.status, 201, created.text);
    const pid = created.json.data.id as string;
    const batch = await owner.call(`/api/v1/products/${pid}/batches`, {
      method: "POST",
      json: { quantity: 5 },
    });
    assert.equal(batch.status, 201, batch.text);
    const code = batch.json.data.code as string;
    const slug = (await owner.call("/api/v1/workshop")).json.data
      .slug as string;
    const visible = async () => ({
      product: (await anon("/products/" + pid)).status,
      workshop: (await anon("/artisan/" + slug)).status,
      trace: (await anon("/trace/" + code)).status,
      map: (await anon("/map")).text.includes(name),
    });
    assert.deepEqual(await visible(), {
      product: 200,
      workshop: 200,
      trace: 200,
      map: true,
    });
    assert.ok((await anon("/products/" + pid)).text.includes(pname));
    assert.ok((await anon("/artisan/" + slug)).text.includes(pname));

    // 6. Suspension: everything disappears at once and writes are refused.
    const suspend = await admin.call("/api/v1/admin/workshops/" + id, {
      method: "PATCH",
      json: {
        approval: "SUSPENDED",
        version: approve.json.data.version,
        reviewNote: "Kiểm thử luồng khóa.",
      },
    });
    assert.equal(suspend.status, 200, suspend.text);
    assert.deepEqual(await visible(), {
      product: 404,
      workshop: 404,
      trace: 404,
      map: false,
    });
    assert.equal(
      (
        await owner.call("/api/v1/products", {
          method: "POST",
          json: product(),
        })
      ).status,
      403,
    );

    // 7. Reinstated: visible again.
    const reinstate = await admin.call("/api/v1/admin/workshops/" + id, {
      method: "PATCH",
      json: {
        approval: "APPROVED",
        version: suspend.json.data.version,
        reviewNote: "Đã kiểm tra lại.",
      },
    });
    assert.equal(reinstate.status, 200, reinstate.text);
    assert.deepEqual(await visible(), {
      product: 200,
      workshop: 200,
      trace: 200,
      map: true,
    });
  },
);
test(
  "scenario 1 (cont.): admin publishes news that appears on / and /news",
  { skip, timeout: 120_000 },
  async () => {
    const title = "Lịch cúp điện " + randomUUID().slice(0, 8);
    const admin = await newAdmin();
    const anon = client();
    const made = await admin.call("/api/v1/admin/news", {
      method: "POST",
      json: {
        title,
        content: "Cúp điện từ 8 giờ đến 10 giờ.",
        category: "NOTICE",
        imageUrl: null,
        status: "publish",
      },
    });
    assert.equal(made.status, 201, made.text);
    const id = made.json.data.id as string;
    // Pinned: it stays on the home page whatever other tests publish meanwhile.
    const pin = await admin.call("/api/v1/admin/news/" + id, {
      method: "PATCH",
      json: { pinned: true },
    });
    assert.equal(pin.status, 200, pin.text);
    try {
      for (const path of ["/", "/news", "/news/" + id])
        assert.ok((await anon(path)).text.includes(title), path);
    } finally {
      const gone = await admin.call("/api/v1/admin/news/" + id, {
        method: "DELETE",
        json: { version: pin.json.data.updatedAt },
      });
      assert.equal(gone.status, 200, gone.text);
    }
  },
);

// The board's read-only list of retail orders.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  client,
  listProduct,
  newAdmin,
  newUser,
  prisma,
  product,
  skip,
} from "./helpers";

after(async () => {
  if (!skip) await prisma().$disconnect();
});

test(
  "only the admin reads retail orders, without phone or address",
  { skip },
  async () => {
    const artisan = await newUser("ARTISAN", "APPROVED");
    const listed = await listProduct(artisan.call, product());
    const buyer = await newUser("BUYER");
    const phone = "0987 650 123";
    const made = await buyer.call("/api/v1/retail-orders", {
      method: "POST",
      json: {
        key: randomUUID(),
        recipientName: "Người nhận kín",
        phone,
        address: "Ngõ kín số 77, xã Bát Tràng, Hà Nội",
        note: "Ghi chú kín 0987650123",
        items: [
          { productId: listed.json.data.id, quantity: 3, price: "100000" },
        ],
      },
    });
    assert.equal(made.status, 201, made.text);
    const { code } = made.json.data[0];
    const path = "/admin/retail-orders";

    for (const [who, call] of [
      ["guest", client()],
      ["buyer", buyer.call],
      ["workshop", artisan.call],
    ] as const) {
      const r = await call(path);
      assert.equal(r.status, 307, who);
      assert.ok(!r.text.includes(code), who);
    }

    const admin = await newAdmin();
    const page = await admin.call(path);
    assert.equal(page.status, 200);
    for (const seen of [code, listed.json.data.name, "300.000", "mô phỏng"])
      assert.ok(page.text.includes(seen), seen);
    for (const secret of [
      "0987650123",
      "0987 650 123",
      "Ngõ kín",
      "Người nhận kín",
      "Ghi chú kín",
    ])
      assert.ok(!page.text.includes(secret), secret);
    assert.ok(!page.text.includes("Hủy đơn"), "no action buttons");

    const cancelled = await admin.call(path + "?state=CANCELLED");
    assert.ok(!cancelled.text.includes(code));
    const placed = await admin.call(path + "?state=PLACED&page=abc");
    assert.ok(placed.text.includes(code), "a junk page number is page 1");
  },
);

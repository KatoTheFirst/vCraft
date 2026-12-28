// The admin sees how many retail orders a lock or a ban would touch.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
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
  "waiting and on-the-way retail orders are counted apart",
  { skip },
  async () => {
    const artisan = await newUser("ARTISAN", "APPROVED");
    const listed = await listProduct(artisan.call, product());
    const buyer = await newUser("BUYER");
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await buyer.call("/api/v1/retail-orders", {
        method: "POST",
        json: {
          key: randomUUID(),
          recipientName: "Người nhận thử",
          phone: "0912 345 678",
          address: "Số 1 đường Gốm, xã Bát Tràng, Hà Nội",
          note: "",
          items: [
            { productId: listed.json.data.id, quantity: 1, price: "100000" },
          ],
        },
      });
      assert.equal(r.status, 201, r.text);
      ids.push(r.json.data[0].id);
    }
    const move = (id: string, state: "SHIPPING" | "RECEIVED") =>
      prisma().retailOrder.update({ where: { id }, data: { state } });
    await move(ids[0], "SHIPPING");
    await move(ids[1], "RECEIVED");
    const admin = await newAdmin();
    const seen = await admin.call(
      "/api/v1/admin/workshops/" + artisan.profile!.id,
    );
    assert.equal(seen.json.data.retailPlaced, 2);
    assert.equal(seen.json.data.retailShipping, 1);
  },
);

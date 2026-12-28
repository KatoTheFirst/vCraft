// The fewest a wholesale request may ask for, at the API (the form only repeats it).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { days, listProduct, newUser, prisma, product, skip } from "./helpers";

const CATEGORY = "Đồ gia dụng";
after(async () => {
  if (!skip) await prisma().$disconnect();
});
const body = (quantity: number, orderType?: string | null) => ({
  category: CATEGORY,
  description: "Đơn sỉ mức tối thiểu",
  quantity,
  budget: null,
  deadline: days(30),
  ...(orderType !== undefined && { orderType }),
});

test(
  "9 and 29 are refused, 10 and 30 are taken, on create and on edit",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const create = (json: unknown) =>
      buyer.call("/api/v1/quotes", { method: "POST", json });
    for (const [quantity, type, status] of [
      [9, "READY", 400],
      [10, "READY", 201],
      [29, "CUSTOM", 400],
      [30, "CUSTOM", 201],
      // Calling the API without a kind does not lift the minimum.
      [9, undefined, 400],
      [9, null, 400],
      [10, undefined, 201],
      [10, "OTHER", 400],
    ] as const) {
      const r = await create(body(quantity, type));
      assert.equal(r.status, status, `${quantity} ${type}: ${r.text}`);
    }
    const made = await create(body(30, "CUSTOM"));
    const id = made.json.data.id as string;
    const edit = async (quantity: number, type?: string) => {
      const { version } = await prisma().quoteRequest.findUniqueOrThrow({
        where: { id },
      });
      return buyer.call("/api/v1/quotes/" + id, {
        method: "PATCH",
        json: { ...body(quantity, type), action: "edit", version },
      });
    };
    const low = await edit(29);
    assert.equal(low.status, 400, "the stored kind still counts");
    assert.match(low.json.message, /từ 30 chiếc/);
    assert.equal((await edit(29, "CUSTOM")).status, 400);
    assert.equal((await edit(10, "READY")).status, 200);
    assert.equal((await edit(9)).status, 400);
    const saved = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
    });
    assert.deepEqual([saved.quantity, saved.orderType], [10, "READY"]);
    // A guest and a workshop are told they may not, not that it is too few.
    const artisan = await newUser("ARTISAN", "APPROVED");
    const denied = await artisan.call("/api/v1/quotes", {
      method: "POST",
      json: body(1),
    });
    assert.equal(denied.status, 403);
  },
);

test(
  "a request for the missing part may ask for fewer, and can be sent",
  { skip },
  async () => {
    const artisan = await newUser("ARTISAN", "APPROVED");
    await listProduct(artisan.call, product({ category: CATEGORY }));
    const buyer = await newUser("BUYER");
    const { id: buyerId } = await prisma().user.findUniqueOrThrow({
      where: { email: buyer.email },
    });
    const cancelled = await prisma().quoteRequest.create({
      data: {
        buyerId,
        description: "Đơn gốc",
        category: CATEGORY,
        quantity: 100,
        deadline: new Date(days(30)),
        state: "CANCELLED",
      },
    });
    const rest = await prisma().quoteRequest.create({
      data: {
        buyerId,
        description: "Phần thiếu",
        category: CATEGORY,
        quantity: 5,
        orderType: "CUSTOM",
        deadline: new Date(days(30)),
        replacesId: cancelled.id,
      },
    });
    const patch = (json: unknown) =>
      buyer.call("/api/v1/quotes/" + rest.id, { method: "PATCH", json });
    const edited = await patch({
      ...body(5, "CUSTOM"),
      action: "edit",
      version: 0,
    });
    assert.equal(edited.status, 200, edited.text);
    const sent = await patch({
      action: "send",
      version: edited.json.data.version,
    });
    assert.equal(sent.status, 200, sent.text);
  },
);

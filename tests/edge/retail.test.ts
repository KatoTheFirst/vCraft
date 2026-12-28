// Retail orders (1 to 9 of a product, paid on delivery) through the API.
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
  type Client,
} from "./helpers";

after(async () => {
  if (!skip) await prisma().$disconnect();
});

async function shop(price = 120_000) {
  const artisan = await newUser("ARTISAN", "APPROVED");
  const listed = await listProduct(artisan.call, product({ price }));
  assert.equal(listed.status, 201, listed.text);
  return { ...artisan, pid: listed.json.data.id as string, price };
}
type Shop = Awaited<ReturnType<typeof shop>>;
const line = (s: Shop, quantity: unknown = 2, price = String(s.price)) => ({
  productId: s.pid,
  quantity,
  price,
});
const form = (items: unknown[], key: string = randomUUID()) => ({
  key,
  recipientName: "Người nhận thử",
  phone: "0912 345 678",
  address: "Số 1 đường Gốm, xã Bát Tràng, Hà Nội",
  note: "",
  items,
});
const place = (call: Client, body: unknown) =>
  call("/api/v1/retail-orders", { method: "POST", json: body });
const act = (call: Client, id: string, action: string, reason?: string) =>
  call("/api/v1/retail-orders/" + id, {
    method: "PATCH",
    json: { action, ...(reason !== undefined && { reason }) },
  });
const count = (productId: string) =>
  prisma().retailOrderItem.count({ where: { productId } });
const state = async (id: string) =>
  (await prisma().retailOrder.findUniqueOrThrow({ where: { id } })).state;

test("only 1 to 9 whole pieces, one line a product", { skip }, async () => {
  const s = await shop();
  const buyer = await newUser("BUYER");
  for (const quantity of [0, 10, -1, 1.5, "2", "hai", null]) {
    const r = await place(buyer.call, form([line(s, quantity)]));
    assert.equal(r.status, 400, `${quantity}: ${r.text}`);
  }
  const twice = await place(buyer.call, form([line(s, 9), line(s, 9)]));
  assert.equal(twice.status, 400, "two lines would get round the limit");
  assert.equal((await place(buyer.call, form([]))).status, 400);
  assert.equal(await count(s.pid), 0);
  for (const quantity of [1, 9])
    assert.equal(
      (await place(buyer.call, form([line(s, quantity)]))).status,
      201,
    );
});

test(
  "hidden, free, or a workshop not taking orders cannot be bought; a changed price is refused",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const refused = async (s: Shop, label: string, body = form([line(s)])) => {
      const r = await place(buyer.call, body);
      assert.equal(r.status, 409, `${label}: ${r.text}`);
      assert.equal(await count(s.pid), 0, label);
    };
    const hidden = await shop();
    await prisma().product.update({
      where: { id: hidden.pid },
      data: { published: false },
    });
    await refused(hidden, "hidden");
    const free = await shop();
    await prisma().product.update({
      where: { id: free.pid },
      data: { price: 0 },
    });
    await refused(free, "free", form([line(free, 1, "0")]));
    for (const approval of ["SUSPENDED", "RESTRICTED", "BANNED"] as const) {
      const s = await shop();
      await prisma().artisanProfile.update({
        where: { id: s.profile!.id },
        data: { approval },
      });
      await refused(s, approval);
    }
    const dearer = await shop();
    await prisma().product.update({
      where: { id: dearer.pid },
      data: { price: 130_000 },
    });
    await refused(dearer, "old price");
    // The cart sees the new price, and nothing of a hidden product.
    const cart = await client()(`/api/v1/cart?ids=${hidden.pid},${dearer.pid}`);
    assert.deepEqual(cart.json.data[0], { id: hidden.pid, available: false });
    assert.equal(cart.json.data[1].price, "130000");
    assert.equal(cart.json.data[1].available, true);
  },
);

test(
  "one order a workshop; the same checkout code never orders twice",
  { skip },
  async () => {
    const [a, b] = [await shop(100_000), await shop(250_000)];
    const buyer = await newUser("BUYER");
    const body = form([line(a, 2), line(b, 3)]);
    const rs = await Promise.all([1, 2, 3].map(() => place(buyer.call, body)));
    rs.push(await place(buyer.call, body));
    for (const r of rs) assert.equal(r.status, 201, r.text);
    const made = rs[0].json.data as {
      id: string;
      code: string;
      total: string;
    }[];
    assert.deepEqual(made.map((o) => o.total).sort(), ["200000", "750000"]);
    for (const o of made) assert.match(o.code, /^ML-\d{6,}$/);
    for (const r of rs)
      assert.deepEqual(
        r.json.data.map((o: { id: string }) => o.id),
        made.map((o) => o.id),
      );
    assert.equal(await count(a.pid), 1);
    assert.equal(await count(b.pid), 1);
    // Another customer using the same code gets nothing of the first one.
    const other = await newUser("BUYER");
    const stolen = await place(other.call, body);
    assert.equal(stolen.status, 409, stolen.text);
    assert.doesNotMatch(stolen.text, /Người nhận thử/);
  },
);

test(
  "a used checkout code answers only the very same, living order",
  { skip },
  async () => {
    const s = await shop();
    const buyer = await newUser("BUYER");
    const body = form([line(s)]);
    const first = await place(buyer.call, body);
    assert.equal(first.status, 201, first.text);
    const moved = { ...body, address: "Số 9 phố Khác, Gia Lâm, Hà Nội" };
    const r = await place(buyer.call, moved);
    assert.equal(r.status, 409, r.text);
    await act(buyer.call, first.json.data[0].id, "cancel");
    assert.equal((await place(buyer.call, body)).status, 409, "cancelled");
    assert.equal(await count(s.pid), 1);
    // Filled for another account than the one signed in now.
    const wrong = await place(buyer.call, {
      ...form([line(s)]),
      buyerId: "nguoi-khac",
    });
    assert.equal(wrong.status, 409, wrong.text);
    // Invisible names and half characters are refused, not a crash.
    for (const recipientName of ["\u200b\u200b", "Ab\udc00"])
      assert.equal(
        (await place(buyer.call, { ...form([line(s)]), recipientName })).status,
        400,
      );
  },
);

test(
  "only the customer and the workshop of an order may see or move it",
  { skip },
  async () => {
    const s = await shop();
    const buyer = await newUser("BUYER");
    const [{ id }] = (await place(buyer.call, form([line(s)]))).json.data;
    const { call: admin } = await newAdmin();
    const stranger = await newUser("BUYER");
    const rival = await shop();
    for (const [call, label, status] of [
      [client(), "guest", 401],
      [s.call, "workshop ordering", 403],
      [admin, "admin ordering", 403],
    ] as const)
      assert.equal((await place(call, form([line(s)]))).status, status, label);
    assert.equal((await act(stranger.call, id, "cancel")).status, 404);
    assert.equal((await act(stranger.call, id, "receive")).status, 404);
    assert.equal((await act(rival.call, id, "ship")).status, 404);
    assert.equal((await act(rival.call, id, "reject", "Hết hàng")).status, 404);
    assert.equal((await act(buyer.call, id, "ship")).status, 403);
    assert.equal((await act(s.call, id, "cancel")).status, 403);
    assert.equal((await act(admin, id, "cancel")).status, 403);
    assert.equal((await act(client(), id, "cancel")).status, 401);
    const page = "/dashboard/buyer/retail-orders/" + id;
    const theirs = await stranger.call(page);
    assert.doesNotMatch(theirs.text, /đường Gốm/);
    assert.match((await buyer.call(page)).text, /đường Gốm/);
    assert.doesNotMatch(
      (await rival.call("/dashboard/artisan/retail-orders")).text,
      /đường Gốm/,
    );
    assert.equal(await state(id), "PLACED");
  },
);

test(
  "each step only from the right state; cancel and ship cannot both win",
  { skip },
  async () => {
    const s = await shop();
    const buyer = await newUser("BUYER");
    const order = async () =>
      (await place(buyer.call, form([line(s)]))).json.data[0].id as string;
    const id = await order();
    assert.equal((await act(buyer.call, id, "receive")).status, 409);
    assert.equal((await act(s.call, id, "reject", "")).status, 400);
    assert.equal((await act(s.call, id, "ship")).status, 200);
    assert.equal((await act(s.call, id, "ship")).status, 409);
    assert.equal((await act(buyer.call, id, "cancel")).status, 409);
    assert.equal((await act(buyer.call, id, "receive")).status, 200);
    assert.equal(await state(id), "RECEIVED");
    const refused = await order();
    assert.equal(
      (await act(s.call, refused, "reject", "Hết men lam")).status,
      200,
    );
    assert.equal((await act(s.call, refused, "ship")).status, 409);
    for (let i = 0; i < 5; i++) {
      const raced = await order();
      const rs = await Promise.all([
        act(buyer.call, raced, "cancel"),
        act(s.call, raced, "ship"),
      ]);
      assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
      assert.equal(
        await state(raced),
        rs[0].status === 200 ? "CANCELLED" : "SHIPPING",
      );
    }
    // Retail orders hold no money and are no sale of the wholesale figures.
    assert.equal(
      await prisma().paymentHold.count({
        where: { bid: { artisanId: s.profile!.id } },
      }),
      0,
    );
  },
);

test(
  "a ban cancels orders not sent yet and leaves those on the way",
  { skip },
  async () => {
    const s = await shop();
    const buyer = await newUser("BUYER");
    const order = async () =>
      (await place(buyer.call, form([line(s)]))).json.data[0].id as string;
    const [waiting, onTheWay] = [await order(), await order()];
    assert.equal((await act(s.call, onTheWay, "ship")).status, 200);
    const { call: admin } = await newAdmin();
    const shopRow = await prisma().artisanProfile.findUniqueOrThrow({
      where: { id: s.profile!.id },
    });
    const banned = await admin(`/api/v1/admin/workshops/${shopRow.id}`, {
      method: "PATCH",
      json: {
        approval: "BANNED",
        version: shopRow.version,
        reviewNote: "Vi phạm khi kiểm thử",
        confirmName: shopRow.name,
      },
    });
    assert.equal(banned.status, 200, banned.text);
    assert.equal(await state(waiting), "CANCELLED");
    assert.equal(await state(onTheWay), "SHIPPING");
    assert.equal((await act(buyer.call, onTheWay, "receive")).status, 200);
  },
);

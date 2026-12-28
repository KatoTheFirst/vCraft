// Đợt 2 of the review: order codes, one-step sending, requests for one workshop,
// admin search and invitations, drafts, cancelling and replacing.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  client,
  days,
  newAdmin,
  newUser,
  prisma,
  product,
  skip,
  type Client,
  listProduct,
} from "./helpers";
import { workshopStats } from "../../src/backend/services/stats";
const URL = "/api/v1/quotes";
const tag = () => "đơn" + randomUUID().slice(0, 8);
async function shop(category: string, name?: string) {
  const w = await newUser("ARTISAN", "APPROVED");
  if (name)
    await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: { name },
    });
  const listed = await listProduct(w.call, product({ category }));
  assert.equal(listed.status, 201, listed.text);
  return {
    ...w,
    id: w.profile!.id,
    slug: w.profile!.slug,
    pid: listed.json.data.id,
  };
}
const request = (extra: Record<string, unknown> = {}) => ({
  category: "Gốm trang trí",
  description: "Đơn thử",
  quantity: 100,
  budget: null,
  deadline: days(30),
  ...extra,
});
async function create(buyer: Client, extra: Record<string, unknown> = {}) {
  const r = await buyer(URL, { method: "POST", json: request(extra) });
  assert.equal(r.status, 201, r.text);
  return r.json.data as { id: string; version: number };
}
// The current version is read here: these tests are not about stale pages.
async function act(c: Client, id: string, body: Record<string, unknown>) {
  const q = await prisma().quoteRequest.findUniqueOrThrow({ where: { id } });
  return c(`${URL}/${id}`, {
    method: "PATCH",
    json: { ...body, version: q.version },
  });
}
const bid = (quantity: number, unitPrice = 1000) => ({
  action: "bid",
  unitPrice,
  quantity,
  completionDate: days(10),
});
const invited = async (requestId: string) =>
  (await prisma().quoteRecipient.findMany({ where: { requestId } })).map(
    (r) => r.artisanId,
  );

test(
  "A14: every order gets its own code, shown to all three roles",
  { skip },
  async () => {
    const w = await shop("Gốm trang trí");
    const buyer = await newUser("BUYER");
    const name = tag();
    const ids = await Promise.all(
      [1, 2, 3, 4, 5].map(async () => (await create(buyer.call)).id),
    );
    const rows = await prisma().quoteRequest.findMany({
      where: { id: { in: ids } },
    });
    assert.equal(new Set(rows.map((r) => r.number)).size, 5);
    const { id } = await create(buyer.call, {
      description: name,
      workshop: w.slug,
    });
    assert.equal((await act(buyer.call, id, { action: "send" })).status, 200);
    const list = (await buyer.call(URL)).json.data.items;
    const { code } = list.find((q: { id: string }) => q.id === id);
    assert.match(code, /^VC-\d{6}$/);
    const admin = await newAdmin();
    for (const [c, path] of [
      [buyer.call, "/dashboard/buyer/quotes?id=" + id],
      [w.call, "/dashboard/artisan/quotes"],
      [admin.call, "/admin/orders?q=" + code],
    ] as const)
      assert.ok((await c(path)).text.includes(code), path);
  },
);

test(
  "A25: a request for one workshop reaches only that workshop",
  { skip },
  async () => {
    const [chosen, other] = [
      await shop("Gốm trang trí"),
      await shop("Gốm trang trí"),
    ];
    const buyer = await newUser("BUYER");
    // The form arrives filled in from the product page.
    const form = await buyer.call(
      "/dashboard/buyer/quotes?product=" + chosen.pid,
    );
    assert.match(form.text, /<option value="Gốm trang trí" selected="">/);
    assert.ok(form.text.includes("Sản phẩm: Bình biên"));
    assert.ok(form.text.includes("Chỉ gửi"));
    // Another category on purpose: the buyer chose the workshop, not a line.
    const { id } = await create(buyer.call, {
      category: "Trà cụ",
      workshop: chosen.slug,
    });
    assert.equal((await act(buyer.call, id, { action: "send" })).status, 200);
    assert.deepEqual(await invited(id), [chosen.id]);
    assert.equal((await act(other.call, id, bid(100))).status, 403);
    assert.equal((await act(chosen.call, id, bid(100))).status, 200);
    // Editing back to "every workshop" clears the choice; leaving it out keeps it.
    const draft = await create(buyer.call, { workshop: chosen.slug });
    const only = async () =>
      (
        await prisma().quoteRequest.findUniqueOrThrow({
          where: { id: draft.id },
        })
      ).onlyArtisanId;
    assert.equal(
      (await act(buyer.call, draft.id, { action: "edit", ...request() }))
        .status,
      200,
    );
    assert.equal(await only(), chosen.id);
    assert.equal(
      (
        await act(buyer.call, draft.id, {
          action: "edit",
          ...request({ workshop: null }),
        })
      ).status,
      200,
    );
    assert.equal(await only(), null);
  },
);

test(
  "A25: an unknown or closed workshop is refused and nothing is saved",
  { skip },
  async () => {
    const closed = await shop("Gốm trang trí");
    await prisma().artisanProfile.update({
      where: { id: closed.id },
      data: { approval: "RESTRICTED" },
    });
    const buyer = await newUser("BUYER");
    for (const workshop of [closed.slug, "khong-co-that"]) {
      const r = await buyer.call(URL, {
        method: "POST",
        json: request({ workshop }),
      });
      assert.ok(r.status >= 400 && r.status < 500, r.text);
    }
    assert.equal((await buyer.call(URL)).json.data.items.length, 0);
    assert.ok(
      !(
        await buyer.call("/dashboard/buyer/quotes?workshop=" + closed.slug)
      ).text.includes("Chỉ gửi"),
    );
  },
);

test(
  "B42: a deadline of today or earlier is refused when saving a draft",
  { skip },
  async () => {
    const buyer = await newUser("BUYER");
    const today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    for (const deadline of [days(-3), `${today}T23:59:59+07:00`]) {
      const r = await buyer.call(URL, {
        method: "POST",
        json: request({ deadline }),
      });
      assert.equal(r.status, 400);
      assert.ok(r.text.includes("Hạn giao phải sau hôm nay"), r.text);
    }
    const { id } = await create(buyer.call);
    assert.equal(
      (
        await act(buyer.call, id, {
          action: "edit",
          ...request({ deadline: days(-1) }),
        })
      ).status,
      400,
    );
  },
);

test(
  "B39: drafts can be deleted, open requests cancelled, paid ones neither",
  { skip },
  async () => {
    const w = await shop("Gốm trang trí");
    const [buyer, stranger] = [await newUser("BUYER"), await newUser("BUYER")];
    const remove = (c: Client, id: string) =>
      c(`${URL}/${id}`, { method: "DELETE" });
    const draft = await create(buyer.call);
    assert.equal((await remove(client(), draft.id)).status, 401);
    assert.equal((await remove(stranger.call, draft.id)).status, 404);
    assert.equal((await remove(buyer.call, draft.id)).status, 200);
    assert.equal((await remove(buyer.call, draft.id)).status, 404);

    const { id } = await create(buyer.call, { workshop: w.slug });
    assert.equal(
      (await act(buyer.call, id, { action: "cancel" })).status,
      409,
      "draft",
    );
    await act(buyer.call, id, { action: "send" });
    assert.equal((await remove(buyer.call, id)).status, 409);
    assert.equal(
      (await act(stranger.call, id, { action: "cancel" })).status,
      404,
    );
    assert.equal((await act(w.call, id, { action: "cancel" })).status, 403);
    assert.equal((await act(buyer.call, id, { action: "cancel" })).status, 200);
    assert.equal((await act(w.call, id, bid(100))).status, 409);
    assert.ok(
      (await w.call("/dashboard/artisan/quotes")).text.includes(
        "Yêu cầu đã hủy",
      ),
    );
    // It never became an order.
    assert.ok(
      (await buyer.call("/dashboard/buyer/orders")).text.includes(
        "Chưa có đơn hàng",
      ),
    );

    const chosen = await create(buyer.call, { workshop: w.slug });
    await act(buyer.call, chosen.id, { action: "send" });
    await act(w.call, chosen.id, bid(100));
    const own = await prisma().quoteBid.findFirstOrThrow({
      where: { requestId: chosen.id },
    });
    assert.equal(
      (await act(buyer.call, chosen.id, { action: "accept", bidId: own.id }))
        .status,
      200,
    );
    assert.equal(
      (await act(buyer.call, chosen.id, { action: "pay" })).status,
      200,
    );
    assert.equal(
      (await act(buyer.call, chosen.id, { action: "cancel" })).status,
      409,
    );
  },
);

// An order for one or two workshops, chosen but not paid.
async function chosenOrder(buyer: Client, shops: { id: string }[]) {
  const { id } = await create(buyer);
  await act(buyer, id, { action: "send" });
  return { id, shops };
}
async function choose(
  buyer: Client,
  shops: (Awaited<ReturnType<typeof shop>> & { id: string })[],
) {
  const { id } = await chosenOrder(buyer, shops);
  for (const w of shops)
    assert.equal((await act(w.call, id, bid(100 / shops.length))).status, 200);
  const bids = await prisma().quoteBid.findMany({ where: { requestId: id } });
  const of = (w: { id: string }) => bids.find((b) => b.artisanId === w.id)!.id;
  const r = await act(
    buyer,
    id,
    shops.length === 1
      ? { action: "accept", bidId: of(shops[0]) }
      : {
          action: "split",
          allocations: shops.map((w) => ({
            bidId: of(w),
            quantity: 100 / shops.length,
          })),
        },
  );
  assert.equal(r.status, 200, r.text);
  return id;
}
const read = (id: string) =>
  prisma().quoteRequest.findUniqueOrThrow({
    where: { id },
    include: { recipients: { include: { bid: { include: { holds: true } } } } },
  });

test(
  "a chosen order with no money on it can be cancelled",
  { skip },
  async () => {
    const [a, b] = [await shop("Gốm trang trí"), await shop("Gốm trang trí")];
    const [buyer, stranger] = [await newUser("BUYER"), await newUser("BUYER")];
    for (const shops of [[a], [a, b]]) {
      const id = await choose(buyer.call, shops);
      assert.equal(
        (await act(stranger.call, id, { action: "cancel" })).status,
        404,
      );
      assert.equal(
        (await act(buyer.call, id, { action: "cancel" })).status,
        200,
      );
      const q = await read(id);
      assert.equal(q.state, "CANCELLED");
      assert.ok(q.recipients.every((r) => !r.bid?.acceptedQuantity));
      assert.equal((await act(buyer.call, id, { action: "pay" })).status, 409);
    }
    assert.ok(
      (await a.call("/dashboard/artisan/quotes")).text.includes(
        "Yêu cầu đã hủy",
      ),
    );
    const stats = await workshopStats(prisma(), a.id);
    assert.ok(stats.orders.every((o) => o.value === 0));
    assert.equal(stats.acceptedValue, "0");
  },
);

test(
  "cancel and pay at once: one wins, no money on a cancelled order",
  { skip, timeout: 120_000 },
  async () => {
    const w = await shop("Gốm trang trí");
    const buyer = await newUser("BUYER");
    for (let round = 0; round < 8; round++) {
      const id = await choose(buyer.call, [w]);
      const { version } = await read(id);
      const send = (action: string) =>
        buyer.call(`${URL}/${id}`, {
          method: "PATCH",
          json: { action, version },
        });
      const [cancel, pay] = await Promise.all([send("cancel"), send("pay")]);
      assert.deepEqual([cancel.status, pay.status].sort(), [200, 409]);
      const q = await read(id);
      const holds = q.recipients.flatMap((r) => r.bid?.holds ?? []);
      assert.equal(holds.length, q.state === "CANCELLED" ? 0 : 1);
    }
  },
);

test(
  "B40: the missing part is asked for again exactly once",
  { skip },
  async () => {
    const [a, b] = [await shop("Gốm trang trí"), await shop("Gốm trang trí")];
    const buyer = await newUser("BUYER");
    const { id } = await create(buyer.call);
    await act(buyer.call, id, { action: "send" });
    for (const w of [a, b])
      assert.equal((await act(w.call, id, bid(60))).status, 200);
    const bids = await prisma().quoteBid.findMany({ where: { requestId: id } });
    const of = (w: { id: string }) =>
      bids.find((x) => x.artisanId === w.id)!.id;
    assert.equal(
      (
        await act(buyer.call, id, {
          action: "split",
          allocations: [
            { bidId: of(a), quantity: 60 },
            { bidId: of(b), quantity: 40 },
          ],
        })
      ).status,
      200,
    );
    assert.equal(
      (await act(buyer.call, id, { action: "replace" })).status,
      409,
      "nothing missing",
    );
    await act(buyer.call, id, { action: "pay" });
    const admin = await newAdmin();
    const path = "/api/v1/admin/workshops/" + b.id;
    const { version, name } = (await admin.call(path)).json.data;
    await admin.call(path, {
      method: "PATCH",
      json: {
        approval: "BANNED",
        version,
        reviewNote: "Vi phạm",
        confirmName: name,
      },
    });
    const { version: now } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
    });
    const twice = await Promise.all(
      [1, 2].map(() =>
        buyer.call(`${URL}/${id}`, {
          method: "PATCH",
          json: { action: "replace", version: now },
        }),
      ),
    );
    assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
    assert.equal(
      (await act(buyer.call, id, { action: "replace" })).status,
      409,
    );
    const made = await prisma().quoteRequest.findMany({
      where: { replacesId: id },
    });
    assert.equal(made.length, 1);
    assert.equal(made[0].quantity, 40);
    assert.equal(made[0].state, "DRAFT_REQUEST");
    const page = await buyer.call("/dashboard/buyer/quotes?id=" + id);
    assert.ok(page.text.includes("/dashboard/buyer/quotes?id=" + made[0].id));
    assert.ok(page.text.includes("Đã hủy, đã hoàn tiền"));
  },
);

test(
  "A15: the admin finds orders by code, names, state and quantity",
  { skip },
  async () => {
    const name = tag();
    const w = await shop("Gốm trang trí", `Xưởng Ấm Trà ${name}`);
    const buyer = await newUser("BUYER", undefined, `Đỗ Văn ${name}`);
    const admin = (await newAdmin()).call;
    const { id } = await create(buyer.call, { workshop: w.slug, quantity: 77 });
    await create(buyer.call, { description: "Nháp " + name });
    await act(buyer.call, id, { action: "send" });
    const { number } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
    });
    const code = "VC-" + String(number).padStart(6, "0");
    const find = async (query: Record<string, string>) =>
      (await admin("/admin/orders?" + new URLSearchParams(query))).text;
    for (const q of [
      code,
      String(number),
      "am tra " + name,
      "do van " + name,
      "ẤM TRÀ",
    ])
      assert.ok(
        (
          await find({ q, state: "SENT_TO_ARTISANS", min: "77", max: "77" })
        ).includes(code),
        q,
      );
    assert.ok(
      !(await find({ q: code, state: "DELIVERED" })).includes(
        `<strong>${code}`,
      ),
    );
    assert.ok(
      !(await find({ q: code, min: "78" })).includes(`<strong>${code}`),
    );
    assert.ok(
      !(await find({ q: name })).includes("Nháp " + name),
      "a draft is private",
    );
    // Nothing typed in the address may break the page.
    for (const q of ["%", "_", "'", "\\", "\u0000", "a".repeat(5000)])
      await find({ q, min: "-1", max: "x", state: "?", page: "0" });
    assert.notEqual((await buyer.call("/admin/orders")).status, 200);
  },
);

test(
  "A31: the admin invites workshops into a short request, and only that",
  { skip },
  async () => {
    const [w, extra, closed] = [
      await shop("Gốm trang trí"),
      await shop("Trà cụ"),
      await shop("Trà cụ"),
    ];
    await prisma().artisanProfile.update({
      where: { id: closed.id },
      data: { approval: "RESTRICTED" },
    });
    const buyer = await newUser("BUYER");
    const admin = (await newAdmin()).call;
    const invite = (c: Client, id: string, artisanIds: string[]) =>
      c(`/api/v1/admin/quotes/${id}/invitations`, {
        method: "POST",
        json: { artisanIds },
      });
    const { id } = await create(buyer.call);
    assert.equal(
      (await invite(admin, id, [extra.id])).status,
      404,
      "a draft is private",
    );
    await act(buyer.call, id, { action: "send" });
    await act(w.call, id, bid(60));
    const { number } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
    });
    const code = "VC-" + String(number).padStart(6, "0");
    const short = async () =>
      (await admin(`/admin/orders?filter=short&q=${code}`)).text.includes(
        `<strong>${code}`,
      );
    assert.ok(await short());
    assert.equal((await invite(client(), id, [extra.id])).status, 401);
    for (const c of [buyer.call, w.call])
      assert.equal((await invite(c, id, [extra.id])).status, 403);
    assert.equal((await invite(admin, id, [closed.id])).status, 409);
    assert.equal((await invite(admin, id, [])).status, 400);
    // One short offer: there is nothing to split yet, so the reason says to wait.
    const waiting = (
      await buyer.call("/dashboard/buyer/quotes?id=" + id)
    ).text.replace(/<!-- -->/g, "");
    assert.ok(waiting.includes("Chỉ nhận 60/100, đang chờ thêm chào giá."));
    assert.ok(!waiting.includes("Chia đơn cho nhiều xưởng"));
    assert.equal((await invite(admin, id, [extra.id])).status, 201);

    assert.equal(
      (await invite(admin, id, [extra.id])).status,
      409,
      "already invited",
    );
    assert.ok((await invited(id)).includes(extra.id));
    assert.equal((await act(extra.call, id, bid(40))).status, 200);
    assert.ok(!(await short()), "covered now");
    // The admin never chooses in the buyer's place.
    const own = await prisma().quoteBid.findFirstOrThrow({
      where: { requestId: id },
    });
    assert.equal(
      (await act(admin, id, { action: "accept", bidId: own.id })).status,
      403,
    );
    // A request for one workshop is the buyer's own choice.
    const direct = await create(buyer.call, { workshop: w.slug });
    await act(buyer.call, direct.id, { action: "send" });
    assert.equal((await invite(admin, direct.id, [extra.id])).status, 409);
    const { number: n } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id: direct.id },
    });
    const page = await admin("/admin/orders?filter=short&q=" + n);
    assert.ok(!page.text.includes("<strong>VC-" + String(n).padStart(6, "0")));
  },
);

test(
  "A26: the payment page shows the amount due and only to its buyer",
  { skip },
  async () => {
    const w = await shop("Gốm trang trí");
    const buyer = await newUser("BUYER");
    const { id } = await create(buyer.call, { workshop: w.slug });
    await act(buyer.call, id, { action: "send" });
    await act(w.call, id, bid(100, 520_000));
    const path = `/dashboard/buyer/orders/${id}/payment`;
    assert.equal((await buyer.call(path)).status, 404, "nothing chosen yet");
    const own = await prisma().quoteBid.findFirstOrThrow({
      where: { requestId: id },
    });
    await act(buyer.call, id, { action: "accept", bidId: own.id });
    const page = (await buyer.call(path)).text;
    for (const text of [
      "Mô phỏng, không chuyển tiền thật",
      "52.000.000",
      "VC-",
      "data:image/png",
    ])
      assert.ok(page.includes(text), text);
    assert.equal((await (await newUser("BUYER")).call(path)).status, 404);
    assert.notEqual((await w.call(path)).status, 200);
    await act(buyer.call, id, { action: "pay" });
    assert.ok(
      (await buyer.call(path)).text.includes(
        "không còn khoản nào cần thanh toán",
      ),
    );
  },
);

test(
  "B47: the buyer of a locked workshop reads that the money is still held",
  { skip },
  async () => {
    const w = await shop("Gốm trang trí");
    const buyer = await newUser("BUYER");
    const { id } = await create(buyer.call, { workshop: w.slug });
    await act(buyer.call, id, { action: "send" });
    await act(w.call, id, bid(100));
    const own = await prisma().quoteBid.findFirstOrThrow({
      where: { requestId: id },
    });
    await act(buyer.call, id, { action: "accept", bidId: own.id });
    await act(buyer.call, id, { action: "pay" });
    await prisma().artisanProfile.update({
      where: { id: w.id },
      data: { approval: "SUSPENDED" },
    });
    const page = (
      await buyer.call("/dashboard/buyer/quotes?id=" + id)
    ).text.replace(/<!-- -->/g, "");
    assert.ok(
      page.includes(
        "Xưởng đang tạm khóa để kiểm tra, phần này tạm dừng, tiền vẫn được giữ",
      ),
    );
    // Delivered by a workshop that is stopped: no countdown that would never end.
    await prisma().quoteBid.update({
      where: { id: own.id },
      data: {
        producedQuantity: 100,
        deliveredQuantity: 100,
        deliveredAt: new Date(),
      },
    });
    const level = (approval: "SUSPENDED" | "BANNED" | "RESTRICTED") =>
      prisma().artisanProfile.update({
        where: { id: w.id },
        data: { approval },
      });
    const countdown = async () =>
      (await buyer.call(URL)).json.data.items[0].recipients[0].bid.holds[0]
        .autoReleaseAt;
    for (const stopped of ["SUSPENDED", "BANNED"] as const) {
      await level(stopped);
      assert.equal(await countdown(), null, stopped);
    }
    await level("RESTRICTED");
    assert.ok(await countdown());
  },
);

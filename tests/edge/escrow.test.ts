// C: simulated escrow. After every step and every race: what was paid equals
// held + released + refunded, a share has one live payment at most, and the
// order state follows its active shares.
import test from "node:test";
import assert from "node:assert/strict";
import {
  client,
  days,
  newAdmin,
  newUser,
  prisma,
  product,
  skip,
  type Client,
  type Res,
  listProduct,
} from "./helpers";
import { workshopStats } from "../../src/backend/services/stats";

const ROUNDS = 12;
const CATEGORY = "Chậu cây";
type Quote = { id: string; version: number; state?: string };

const patch = (c: Client, q: Quote, body: Record<string, unknown>) =>
  c(`/api/v1/quotes/${q.id}`, {
    method: "PATCH",
    json: { ...body, version: q.version },
  });
async function ok(pending: Promise<Res>): Promise<Quote> {
  const r = await pending;
  assert.equal(r.status, 200, r.text);
  return r.json.data;
}
async function seller() {
  const w = await newUser("ARTISAN", "APPROVED");
  const created = await listProduct(w.call, product({ category: CATEGORY }));
  assert.equal(created.status, 201);
  return { ...w, id: w.profile!.id };
}
type Seller = Awaited<ReturnType<typeof seller>>;
async function setLevel(admin: Client, id: string, approval: string) {
  const path = "/api/v1/admin/workshops/" + id;
  const { version, name } = (await admin(path)).json.data;
  return admin(path, {
    method: "PATCH",
    json: {
      approval,
      version,
      reviewNote: "Ly-do-noi-bo",
      confirmName: name,
    },
  });
}
// An order of 10 shared equally by the given workshops, accepted but not paid.
async function order(buyer: Client, sellers: Seller[]) {
  let q = (
    await buyer("/api/v1/quotes", {
      method: "POST",
      json: {
        category: CATEGORY,
        description: "Đơn giữ tiền",
        quantity: 10,
        budget: null,
        deadline: days(30),
      },
    })
  ).json.data as Quote;
  q = await ok(patch(buyer, q, { action: "send" }));
  for (const w of sellers)
    q = await ok(
      patch(w.call, q, {
        action: "bid",
        unitPrice: 50000,
        quantity: 10,
        completionDate: days(10),
      }),
    );
  const bids = await prisma().quoteBid.findMany({ where: { requestId: q.id } });
  const bidOf = (w: Seller) => bids.find((b) => b.artisanId === w.id)!.id;
  q = await ok(
    patch(
      buyer,
      q,
      sellers.length === 1
        ? { action: "accept", bidId: bidOf(sellers[0]) }
        : {
            action: "split",
            allocations: sellers.map((w) => ({
              bidId: bidOf(w),
              quantity: 10 / sellers.length,
            })),
          },
    ),
  );
  const holdOf = async (w: Seller) =>
    (
      await prisma().paymentHold.findFirstOrThrow({
        where: { bidId: bidOf(w) },
        orderBy: { heldAt: "desc" },
      })
    ).id;
  return { q, bidOf, holdOf };
}
const fresh = async (buyer: Client, id: string): Promise<Quote> =>
  prisma().quoteRequest.findUniqueOrThrow({ where: { id } });
async function money(id: string) {
  const q = await prisma().quoteRequest.findUniqueOrThrow({
    where: { id },
    include: { recipients: { include: { bid: { include: { holds: true } } } } },
  });
  const bids = q.recipients.flatMap((r) => (r.bid ? [r.bid] : []));
  const sum: Record<string, bigint> = {};
  let all = BigInt(0);
  for (const bid of bids) {
    assert.ok(
      bid.holds.filter((h) => h.status !== "REFUNDED").length <= 1,
      "one live payment per share",
    );
    for (const h of bid.holds) {
      assert.equal(h.status === "HELD", h.settledAt === null);
      const amount = BigInt(h.amount.toFixed(0));
      sum[h.status] = (sum[h.status] ?? BigInt(0)) + amount;
      all += amount;
    }
  }
  assert.equal(all, BigInt(q.mockPaidAmount?.toFixed(0) ?? 0), "money adds up");
  const active = bids.filter((b) => b.acceptedQuantity > 0 && !b.cancelledAt);
  const cancelled = bids.some((b) => b.cancelledAt);
  // A reopened order may hold only cancelled shares while it takes new bids.
  if (cancelled && !active.length && q.state !== "ARTISANS_BIDDING")
    assert.equal(q.state, "CANCELLED");
  if (q.state === "DELIVERED")
    assert.ok(active.every((b) => b.deliveredQuantity === b.acceptedQuantity));
  return { state: q.state, sum, bids };
}
// What the admin's page shows for this share: sent back with the decision.
async function seenNow(holdId: string) {
  const h = await prisma().paymentHold.findUnique({
    where: { id: holdId },
    select: {
      disputedAt: true,
      bid: { select: { deliveredQuantity: true } },
    },
  });
  return {
    deliveredQuantity: h?.bid.deliveredQuantity ?? 0,
    disputed: !!h?.disputedAt,
  };
}
// Without `seen` the admin has just loaded the page.
const settle = async (
  c: Client,
  id: string,
  action: string,
  seen?: Awaited<ReturnType<typeof seenNow>>,
) =>
  c("/api/v1/admin/payments/" + id, {
    method: "POST",
    json: {
      action,
      reason: "Kiểm thử giải ngân",
      seen: seen ?? (await seenNow(id)),
    },
  });
const STALE = "Đơn vừa thay đổi. Tải lại để xem trạng thái mới.";

test(
  "pay, hold, deliver, confirm or complain; only the right people",
  {
    skip,
    timeout: 240_000,
  },
  async () => {
    const admin = (await newAdmin()).call;
    const [a, b] = [await seller(), await seller()];
    const buyer = (await newUser("BUYER")).call;
    const stranger = (await newUser("BUYER")).call;
    const o = await order(buyer, [a, b]);
    let q = o.q;
    const early = await patch(a.call, q, { action: "start" });
    assert.equal(early.status, 409, "unpaid order cannot be produced");
    q = await ok(patch(buyer, q, { action: "pay" }));
    assert.equal((await money(q.id)).sum.HELD, BigInt(500000));
    assert.equal((await patch(buyer, q, { action: "pay" })).status, 409);
    const mine = (await a.call("/api/v1/quotes")).json.data.items.find(
      (x: Quote) => x.id === q.id,
    );
    assert.equal(mine.paid, true);
    assert.equal(mine.mockPaidAmount, null);
    assert.equal(mine.recipients.length, 1, "only its own share");
    assert.equal(mine.recipients[0].bid.holds[0].amount, "250000");
    q = await ok(patch(a.call, q, { action: "start" }));
    const bidA = o.bidOf(a);
    const confirm = { action: "confirm", bidId: bidA };
    assert.equal((await patch(buyer, q, confirm)).status, 409, "not delivered");
    await ok(patch(a.call, q, { action: "deliver" }));
    assert.equal((await money(q.id)).sum.RELEASED, undefined, "still held");
    const holdA = await o.holdOf(a);
    assert.equal((await patch(a.call, q, confirm)).status, 403, "workshop");
    assert.equal(
      (await patch(stranger, q, confirm)).status,
      404,
      "other buyer",
    );
    assert.equal((await settle(a.call, holdA, "release")).status, 403);
    assert.equal((await settle(buyer, holdA, "release")).status, 403);
    assert.equal((await settle(client(), holdA, "release")).status, 401);
    assert.equal(
      (await settle(admin, holdA, "release")).status,
      409,
      "too soon",
    );
    assert.equal(
      (await settle(admin, holdA, "refund")).status,
      409,
      "no claim",
    );
    await ok(patch(buyer, q, confirm));
    assert.equal((await money(q.id)).sum.RELEASED, BigInt(250000));
    assert.equal((await patch(buyer, q, confirm)).status, 409, "once");
    assert.equal((await settle(admin, holdA, "release")).status, 409, "once");
    await assert.rejects(
      prisma().paymentHold.update({
        where: { id: holdA },
        data: { status: "HELD", settledAt: null },
      }),
    );
    await assert.rejects(prisma().paymentHold.delete({ where: { id: holdA } }));

    // B never arrives: the buyer complains and the admin refunds.
    await ok(patch(b.call, await fresh(buyer, q.id), { action: "deliver" }));
    const complain = {
      action: "complain",
      bidId: o.bidOf(b),
      note: "Chưa thấy hàng tới",
    };
    await ok(patch(buyer, await fresh(buyer, q.id), complain));
    const page = await admin("/admin/orders?filter=disputed");
    assert.ok(page.text.includes("Chưa thấy hàng tới"));
    assert.equal(
      (await settle(admin, await o.holdOf(b), "refund")).status,
      200,
    );
    const end = await money(q.id);
    assert.equal(end.state, "DELIVERED");
    assert.equal(end.sum.REFUNDED, BigInt(250000));
    assert.equal(end.sum.HELD, undefined);
  },
);

test(
  "the admin list says what a delivered order waits for",
  { skip, timeout: 240_000 },
  async () => {
    // Arrange: delivered yesterday, paid the day before; nobody has answered.
    const admin = (await newAdmin()).call;
    const a = await seller();
    const buyer = (await newUser("BUYER")).call;
    const o = await order(buyer, [a]);
    let q = await ok(patch(buyer, o.q, { action: "pay" }));
    const { number } = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id: q.id },
    });
    const list = async () =>
      (await admin("/admin/orders?q=" + number)).text.replace(/<!-- -->/g, "");
    const level = (approval: "SUSPENDED" | "BANNED" | "APPROVED") =>
      prisma().artisanProfile.update({
        where: { id: a.id },
        data: { approval },
      });
    const COMPLAINT = "Có khiếu nại, chờ BQL xử lý";
    const LOCKED = "Tạm dừng vì xưởng đang bị khóa";
    const WAITING = "Chờ khách xác nhận. Tự giải ngân ngày";
    const BUTTON = "Hoàn tiền cho người mua";
    const shows = async (texts: string[], step: string) => {
      const page = await list();
      assert.deepEqual(
        [COMPLAINT, LOCKED, WAITING, BUTTON].filter((t) => page.includes(t)),
        texts,
        step,
      );
      return page;
    };

    await shows([], "paid, not delivered");
    q = await ok(patch(a.call, q, { action: "start" }));
    await ok(patch(a.call, q, { action: "deliver" }));
    // 20:00 UTC is already the next day in Viet Nam.
    const deliveredAt = new Date(Date.now() - 864e5);
    deliveredAt.setUTCHours(20, 0, 0, 0);
    await prisma().quoteBid.update({
      where: { id: o.bidOf(a) },
      data: { deliveredAt },
    });
    await prisma().paymentHold.update({
      where: { id: await o.holdOf(a) },
      data: { heldAt: new Date(+deliveredAt - 864e5) },
    });
    // Seven days later, written dd/mm/yyyy on the Vietnamese calendar.
    const [y, m, d] = new Date(+deliveredAt + (7 * 24 + 7) * 36e5)
      .toISOString()
      .slice(0, 10)
      .split("-");
    const page = await shows([WAITING], "delivered");
    assert.ok(
      page.includes(`${WAITING} ${d}/${m}/${y} nếu khách không phản hồi`),
    );
    assert.ok(page.includes("Đã giao, chờ xác nhận"));

    await level("SUSPENDED");
    await shows([LOCKED], "locked");
    await level("BANNED");
    await shows([BUTTON], "banned");
    await level("APPROVED");

    await ok(
      patch(buyer, await fresh(buyer, q.id), {
        action: "complain",
        bidId: o.bidOf(a),
        note: "Chưa thấy hàng tới",
      }),
    );
    await shows([COMPLAINT, BUTTON], "complaint");
    await level("SUSPENDED");
    await shows([COMPLAINT, LOCKED], "complaint, locked");
    await level("APPROVED");
    // Only the words change: the order is still stored as delivered.
    assert.equal((await money(q.id)).state, "DELIVERED");
    assert.equal(
      (await settle(admin, await o.holdOf(a), "release")).status,
      200,
    );
    const done = await shows([], "settled");
    assert.ok(done.includes("Hoàn tất"));
  },
);

test(
  "A13: seven days of silence release the money when anyone opens an order page",
  {
    skip,
    timeout: 240_000,
  },
  async () => {
    const admin = (await newAdmin()).call;
    const a = await seller();
    const buyer = (await newUser("BUYER")).call;
    const o = await order(buyer, [a]);
    let q = await ok(patch(buyer, o.q, { action: "pay" }));
    q = await ok(patch(a.call, q, { action: "start" }));
    await ok(patch(a.call, q, { action: "deliver" }));
    await prisma().quoteBid.update({
      where: { id: o.bidOf(a) },
      data: { deliveredAt: new Date(Date.now() - 8 * 864e5) },
    });
    // Delivered long ago but paid today: the buyer still gets the seven days.
    await buyer("/dashboard/buyer/orders");
    assert.equal((await money(q.id)).sum.HELD, BigInt(500000));
    assert.equal(
      (await settle(admin, await o.holdOf(a), "release")).status,
      409,
    );
    await prisma().paymentHold.update({
      where: { id: await o.holdOf(a) },
      data: { heldAt: new Date(Date.now() - 9 * 864e5) },
    });
    // Another buyer's visit does not touch it; two visits at once settle it once.
    await (await newUser("BUYER")).call("/dashboard/buyer/orders");
    assert.equal((await money(q.id)).sum.HELD, BigInt(500000));
    const before = await fresh(buyer, q.id);
    const pages = await Promise.all([
      buyer("/dashboard/buyer/orders"),
      a.call("/dashboard/artisan"),
      admin("/admin/orders"),
      buyer("/dashboard/buyer/quotes?id=" + q.id),
    ]);
    assert.ok(pages.every((p) => p.status === 200));
    assert.equal((await money(q.id)).sum.RELEASED, BigInt(500000));
    assert.equal((await fresh(buyer, q.id)).version, before.version + 1);
    const hold = await prisma().paymentHold.findUniqueOrThrow({
      where: { id: await o.holdOf(a) },
    });
    assert.equal(hold.settleReason, "Tự động giải ngân sau 7 ngày");
    assert.equal(hold.settledById, null);
    const after = await buyer("/dashboard/buyer/quotes?id=" + q.id);
    assert.ok(after.text.includes("Tự động giải ngân sau 7 ngày"));
  },
);

test(
  "ban cancels only what was not delivered; suspend freezes money",
  {
    skip,
    timeout: 300_000,
  },
  async () => {
    const admin = (await newAdmin()).call;
    const [a, b, c] = [await seller(), await seller(), await seller()];
    const buyer = (await newUser("BUYER")).call;

    const split = await order(buyer, [a, b]);
    await ok(patch(buyer, split.q, { action: "pay" }));
    const delivered = await order(buyer, [a]);
    let d = await ok(patch(buyer, delivered.q, { action: "pay" }));
    d = await ok(patch(a.call, d, { action: "start" }));
    await ok(patch(a.call, d, { action: "deliver" }));

    assert.equal((await setLevel(admin, a.id, "BANNED")).status, 200);
    let now = await money(split.q.id);
    assert.equal(now.state, "BUYER_ACCEPTED");
    // The order goes on without A: it is no longer one A has in hand.
    const lost = await workshopStats(prisma(), a.id);
    assert.equal(lost.orders.find((o) => o.key === "BUYER_ACCEPTED")!.value, 0);
    assert.equal(now.sum.REFUNDED, BigInt(250000));
    assert.equal(now.sum.HELD, BigInt(250000));
    assert.equal((await money(d.id)).sum.HELD, BigInt(500000), "delivered");
    const listed = (await buyer("/api/v1/quotes")).text;
    assert.ok(!listed.includes("Ly-do-noi-bo"), "ban reason stays private");

    // B is suspended too: the buyer reopens what was not cancelled, C takes it.
    assert.equal((await setLevel(admin, b.id, "SUSPENDED")).status, 200);
    const holdB = await split.holdOf(b);
    assert.equal((await settle(admin, holdB, "refund")).status, 409, "frozen");
    let q = await fresh(buyer, split.q.id);
    q = await ok(patch(buyer, q, { action: "reselect" }));
    now = await money(q.id);
    assert.equal(now.sum.HELD, undefined);
    assert.equal(now.sum.REFUNDED, BigInt(500000));
    // C was invited when the order was first sent, so it can still bid.
    q = await ok(
      patch(c.call, q, {
        action: "bid",
        unitPrice: 50000,
        quantity: 5,
        completionDate: days(10),
      }),
    );
    const bidC = await prisma().quoteBid.findFirstOrThrow({
      where: { requestId: q.id, artisanId: c.id },
    });
    q = await ok(patch(buyer, q, { action: "accept", bidId: bidC.id }));
    q = await ok(patch(buyer, q, { action: "pay" }));
    q = await ok(patch(c.call, q, { action: "start" }));
    q = await ok(patch(c.call, q, { action: "deliver" }));
    now = await money(q.id);
    assert.equal(now.state, "DELIVERED");
    assert.equal(now.bids.find((x) => x.id === bidC.id)!.acceptedQuantity, 5);

    // A's cancelled share of that delivered order is not a delivery of A's.
    const stats = await workshopStats(prisma(), a.id);
    assert.equal(stats.orders.find((o) => o.key === "DELIVERED")!.value, 1);

    // Nor is it an order A has in hand, at any stage short of "cancelled".
    assert.deepEqual(
      stats.orders.map((o) => [o.key, o.value]),
      [
        ["BUYER_ACCEPTED", 0],
        ["IN_PRODUCTION", 0],
        ["DELIVERED", 1],
        ["CANCELLED", 0],
      ],
    );
    const mid = await workshopStats(prisma(), b.id);
    assert.equal(mid.orders.find((o) => o.key === "BUYER_ACCEPTED")!.value, 0);

    // The delivered share of the banned workshop waits for the buyer.
    await ok(
      patch(buyer, await fresh(buyer, d.id), {
        action: "confirm",
        bidId: delivered.bidOf(a),
      }),
    );
    assert.equal((await money(d.id)).sum.RELEASED, BigInt(500000));

    const solo = await seller();
    const only = await order(buyer, [solo]);
    await ok(patch(buyer, only.q, { action: "pay" }));
    assert.equal((await setLevel(admin, solo.id, "BANNED")).status, 200);
    assert.equal((await money(only.q.id)).state, "CANCELLED");
  },
);

test(
  "races: confirm twice, confirm vs refund, ban vs deliver, ban vs pay",
  {
    skip,
    timeout: 600_000,
  },
  async () => {
    const admin = (await newAdmin()).call;
    const buyer = (await newUser("BUYER")).call;
    const b = await seller();
    let a = await seller();
    async function deliveredOrder() {
      const o = await order(buyer, [a]);
      let q = await ok(patch(buyer, o.q, { action: "pay" }));
      q = await ok(patch(a.call, q, { action: "start" }));
      q = await ok(patch(a.call, q, { action: "deliver" }));
      return { o, q, confirm: { action: "confirm", bidId: o.bidOf(a) } };
    }
    const expect = (rs: Res[], allowed: number[], label: string) =>
      rs.forEach((r) =>
        assert.ok(
          allowed.includes(r.status),
          `${label}: ${r.status} ${r.text}`,
        ),
      );
    for (let i = 0; i < ROUNDS; i++) {
      let d = await deliveredOrder();
      let rs = await Promise.all([
        patch(buyer, d.q, d.confirm),
        patch(buyer, d.q, d.confirm),
      ]);
      expect(rs, [200, 409], "double confirm");
      assert.equal(rs.filter((r) => r.status === 200).length, 1);
      assert.equal((await money(d.q.id)).sum.RELEASED, BigInt(500000));

      d = await deliveredOrder();
      const q = await ok(
        patch(buyer, d.q, {
          action: "complain",
          bidId: d.o.bidOf(a),
          note: "Chưa nhận được",
        }),
      );
      const hold = await d.o.holdOf(a);
      const seen = await seenNow(hold);
      rs = await Promise.all([
        patch(buyer, q, d.confirm),
        settle(admin, hold, "refund", seen),
      ]);
      expect(rs, [200, 409], "confirm vs refund");
      assert.equal(rs.filter((r) => r.status === 200).length, 1);
      const m = await money(q.id);
      assert.equal((m.sum.RELEASED ?? m.sum.REFUNDED)!, BigInt(500000));
      assert.ok(!(m.sum.RELEASED && m.sum.REFUNDED), "never both");
    }
    for (let i = 0; i < ROUNDS; i++) {
      a = await seller();
      const o = await order(buyer, [a, b]);
      let q = await ok(patch(buyer, o.q, { action: "pay" }));
      q = await ok(patch(a.call, q, { action: "start" }));
      const [ban, deliver] = await Promise.all([
        setLevel(admin, a.id, "BANNED"),
        patch(a.call, q, { action: "deliver" }),
      ]);
      assert.equal(ban.status, 200, ban.text);
      // 403: the ban won, so the invitation no longer lets this workshop act.
      expect([deliver], [200, 403], "ban vs deliver");
      let m = await money(q.id);
      assert.equal(
        m.sum.REFUNDED ?? BigInt(0),
        deliver.status === 200 ? BigInt(0) : BigInt(250000),
        "delivered stays held, undelivered is refunded",
      );

      const c = await seller();
      const p = await order(buyer, [c, b]);
      const [banned, pay] = await Promise.all([
        setLevel(admin, c.id, "BANNED"),
        patch(buyer, p.q, { action: "pay" }),
      ]);
      assert.equal(banned.status, 200, banned.text);
      expect([pay], [200, 409], "ban vs pay");
      m = await money(p.q.id);
      const cancelled = m.bids.find((x) => x.artisanId === c.id)!;
      assert.ok(cancelled.cancelledAt, "the share is cancelled either way");
      assert.ok(
        cancelled.holds.every((h) => h.status === "REFUNDED"),
        "no money stays with a cancelled, undelivered share",
      );
    }
  },
);

const pastDue = (bidId: string) =>
  prisma().quoteBid.update({
    where: { id: bidId },
    data: { completionDate: new Date(Date.now() - 60_000) },
  });

test(
  "a share past its promised date can be disputed before delivery",
  { skip, timeout: 240_000 },
  async () => {
    const admin = (await newAdmin()).call;
    const [a, b] = [await seller(), await seller()];
    const buyer = (await newUser("BUYER")).call;
    const o = await order(buyer, [a, b]);
    let q = await ok(patch(buyer, o.q, { action: "pay" }));
    q = await ok(patch(a.call, q, { action: "start" }));
    const complain = (w: Seller) => ({
      action: "complain",
      bidId: o.bidOf(w),
      note: "Quá hẹn chưa thấy hàng",
    });
    assert.equal((await patch(buyer, q, complain(a))).status, 409, "not due");
    await pastDue(o.bidOf(a));
    // Each workshop has its own date: B is not late.
    assert.equal((await patch(buyer, q, complain(b))).status, 409);
    assert.equal((await patch(a.call, q, complain(a))).status, 403);
    q = await ok(patch(buyer, q, complain(a)));
    assert.equal((await patch(buyer, q, complain(a))).status, 409, "once");
    const hold = await o.holdOf(a);
    assert.equal(
      (await money(q.id)).sum.HELD,
      BigInt(500000),
      "no auto refund",
    );
    assert.equal((await settle(admin, hold, "release")).status, 409);
    const seen = (await a.call("/api/v1/quotes")).json.data.items.find(
      (x: Quote) => x.id === q.id,
    );
    assert.equal(
      seen.recipients[0].bid.holds[0].disputeNote,
      "Quá hẹn chưa thấy hàng",
    );
    // The workshop may still deliver; the claim stays until someone ends it.
    await ok(patch(a.call, q, { action: "deliver" }));
    assert.ok(
      (await prisma().paymentHold.findUniqueOrThrow({ where: { id: hold } }))
        .disputedAt,
    );
    await ok(
      patch(buyer, await fresh(buyer, q.id), {
        action: "confirm",
        bidId: o.bidOf(a),
      }),
    );
    assert.equal((await money(q.id)).sum.RELEASED, BigInt(250000));
  },
);

test(
  "races: admin refunds a late share while the workshop delivers it",
  { skip, timeout: 600_000 },
  async () => {
    const admin = (await newAdmin()).call;
    const buyer = (await newUser("BUYER")).call;
    const a = await seller();
    for (let i = 0; i < ROUNDS; i++) {
      const o = await order(buyer, [a]);
      let q = await ok(patch(buyer, o.q, { action: "pay" }));
      q = await ok(patch(a.call, q, { action: "start" }));
      await pastDue(o.bidOf(a));
      q = await ok(
        patch(buyer, q, {
          action: "complain",
          bidId: o.bidOf(a),
          note: "Quá hẹn chưa thấy hàng",
        }),
      );
      const hold = await o.holdOf(a);
      const seen = await seenNow(hold);
      const [refund, deliver] = await Promise.all([
        settle(admin, hold, "refund", seen),
        patch(a.call, q, { action: "deliver" }),
      ]);
      const m = await money(q.id);
      if (deliver.status === 200) {
        // Delivered first: the admin decided on a page that is now stale.
        assert.equal(refund.status, 409, refund.text);
        assert.equal(refund.json.message, STALE);
        assert.equal(m.sum.HELD, BigInt(500000));
        assert.equal(m.bids[0].cancelledAt, null);
      } else {
        // 403: the refund won, so the share is off the order.
        assert.equal(deliver.status, 403, deliver.text);
        assert.equal(refund.status, 200, refund.text);
        assert.equal(m.sum.REFUNDED, BigInt(500000));
        assert.equal(m.state, "CANCELLED");
        assert.equal(m.bids[0].deliveredQuantity, 0);
      }
    }
  },
);

test(
  "a decision made on a stale page is refused: delivery, complaint, money",
  { skip, timeout: 240_000 },
  async () => {
    const admin = (await newAdmin()).call;
    const a = await seller();
    const buyer = (await newUser("BUYER")).call;
    const refused = async (r: Res) => {
      assert.equal(r.status, 409, r.text);
      assert.equal(r.json.message, STALE);
    };
    async function lateDisputed() {
      const o = await order(buyer, [a]);
      let q = await ok(patch(buyer, o.q, { action: "pay" }));
      q = await ok(patch(a.call, q, { action: "start" }));
      await pastDue(o.bidOf(a));
      q = await ok(
        patch(buyer, q, {
          action: "complain",
          bidId: o.bidOf(a),
          note: "Quá hẹn chưa thấy hàng",
        }),
      );
      return { o, q, hold: await o.holdOf(a) };
    }

    // Delivery: the page showed nothing delivered, then the workshop delivered.
    let d = await lateDisputed();
    let page = await seenNow(d.hold);
    await ok(patch(a.call, d.q, { action: "deliver" }));
    await refused(await settle(admin, d.hold, "refund", page));
    assert.equal((await money(d.q.id)).sum.HELD, BigInt(500000));
    // Reloaded, the same decision goes through.
    assert.equal((await settle(admin, d.hold, "refund")).status, 200);

    // Money: the buyer confirmed while the admin was reading.
    d = await lateDisputed();
    await ok(patch(a.call, d.q, { action: "deliver" }));
    page = await seenNow(d.hold);
    await ok(
      patch(buyer, await fresh(buyer, d.q.id), {
        action: "confirm",
        bidId: d.o.bidOf(a),
      }),
    );
    await refused(await settle(admin, d.hold, "refund", page));

    // Complaint: an overdue release, then the buyer complains.
    const o = await order(buyer, [a]);
    let q = await ok(patch(buyer, o.q, { action: "pay" }));
    q = await ok(patch(a.call, q, { action: "start" }));
    q = await ok(patch(a.call, q, { action: "deliver" }));
    const long = new Date(Date.now() - 9 * 864e5);
    const hold = await o.holdOf(a);
    await prisma().quoteBid.update({
      where: { id: o.bidOf(a) },
      data: { deliveredAt: long },
    });
    await prisma().paymentHold.update({
      where: { id: hold },
      data: { heldAt: long },
    });
    page = await seenNow(hold);
    await ok(
      patch(buyer, await fresh(buyer, q.id), {
        action: "complain",
        bidId: o.bidOf(a),
        note: "Chưa nhận được hàng",
      }),
    );
    await refused(await settle(admin, hold, "release", page));
    assert.equal((await money(q.id)).sum.RELEASED, undefined);

    // The page state is not optional.
    const bare = await admin("/api/v1/admin/payments/" + hold, {
      method: "POST",
      json: { action: "release", reason: "Kiểm thử giải ngân" },
    });
    assert.equal(bare.status, 400);
  },
);

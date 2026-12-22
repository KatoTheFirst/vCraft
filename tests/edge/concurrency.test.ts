// 8.2 group 3: racing writes. Every response must be 2xx or 409, and the
// database must stay consistent with the state machine afterwards.
import test from "node:test";
import assert from "node:assert/strict";
import {
  days,
  newAdmin,
  newUser,
  prisma,
  product,
  skip,
  type Client,
  type Res,
} from "./helpers";
const ROUNDS = 20;
const okOr409 = (rs: Res[], label: string) =>
  rs.forEach((r) =>
    assert.ok(
      (r.status >= 200 && r.status < 300) || r.status === 409,
      `${label}: ${r.status} ${r.text}`,
    ),
  );
const wins = (rs: Res[]) => rs.filter((r) => r.status < 300).length;
type Quote = { id: string; version: number };
async function market() {
  // Categories are a fixed list now, so other workshops with a published product
  // here are invited too; they never bid, and the invariants below still hold.
  const category = "Chậu cây";
  const a = await newUser("ARTISAN", "APPROVED");
  const b = await newUser("ARTISAN", "APPROVED");
  for (const w of [a, b])
    assert.equal(
      (
        await w.call("/api/v1/products", {
          method: "POST",
          json: product({ category }),
        })
      ).status,
      201,
    );
  const buyer = await newUser("BUYER");
  const patch = (c: Client, q: Quote, body: Record<string, unknown>) =>
    c(`/api/v1/quotes/${q.id}`, {
      method: "PATCH",
      json: { ...body, version: q.version },
    });
  const bid = (c: Client, q: Quote, unitPrice = 50000) =>
    patch(c, q, {
      action: "bid",
      unitPrice,
      quantity: 10,
      completionDate: days(10),
    });
  // A fresh order with one bid from each workshop, ready to accept.
  async function biddingRound() {
    const created = await buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category,
        description: "Vòng đồng thời",
        quantity: 10,
        budget: null,
        deadline: days(30),
      },
    });
    let q: Quote = created.json.data;
    q = (await patch(buyer.call, q, { action: "send" })).json.data;
    q = (await bid(a.call, q)).json.data;
    q = (await bid(b.call, q, 48000)).json.data;
    const bids = await prisma().quoteBid.findMany({
      where: { requestId: q.id },
      orderBy: { artisanId: "asc" },
    });
    const bidOf = (w: typeof a) =>
      bids.find((x) => x.artisanId === w.profile!.id)!.id;
    return { q, bidA: bidOf(a), bidB: bidOf(b) };
  }
  async function invariants(id: string) {
    const q = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
      include: { recipients: { include: { bid: true } } },
    });
    const bids = q.recipients.map((r) => r.bid).filter((x) => x !== null);
    const accepted = bids.reduce((s, x) => s + x.acceptedQuantity, 0);
    assert.ok(accepted <= q.quantity, "accepted ≤ ordered");
    for (const x of bids)
      assert.ok(
        x.deliveredQuantity <= x.producedQuantity &&
          x.producedQuantity <= x.acceptedQuantity &&
          x.acceptedQuantity <= x.quantity,
        "bid progress order",
      );
    if (["BUYER_ACCEPTED", "IN_PRODUCTION", "DELIVERED"].includes(q.state))
      // B.1: one or several workshops, but the shares always add up to the order.
      assert.equal(accepted, q.quantity, "accepted shares add up to the order");
    else assert.equal(accepted, 0, "nothing accepted before BUYER_ACCEPTED");
    if (q.state === "DELIVERED")
      assert.ok(bids.every((x) => x.deliveredQuantity === x.acceptedQuantity));
    return q;
  }
  return { a, b, buyer, patch, bid, biddingRound, invariants };
}
test(
  "quotes: double accept, accept vs bid edit, late bids, double start/deliver",
  { skip, timeout: 240_000 },
  async () => {
    const m = await market();
    for (let i = 0; i < ROUNDS; i++) {
      // Buyer accepts two different bids at the same moment.
      let r = await m.biddingRound();
      let rs: Res[] = await Promise.all([
        m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA }),
        m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidB }),
      ]);
      okOr409(rs, "double accept");
      assert.equal(wins(rs), 1, "double accept: one winner");
      assert.equal((await m.invariants(r.q.id)).state, "BUYER_ACCEPTED");
      // Accept races the chosen workshop editing its bid.
      r = await m.biddingRound();
      rs = await Promise.all([
        m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA }),
        m.bid(m.a.call, r.q, 45000),
      ]);
      okOr409(rs, "accept vs edit");
      assert.equal(wins(rs), 1, "accept vs edit: one winner");
      const q2 = await m.invariants(r.q.id);
      assert.equal(
        q2.state,
        rs[0].status < 300 ? "BUYER_ACCEPTED" : "ARTISANS_BIDDING",
      );
      // Both workshops re-bid exactly when the buyer closes the order.
      r = await m.biddingRound();
      rs = await Promise.all([
        m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidB }),
        m.bid(m.a.call, r.q, 40000),
        m.bid(m.b.call, r.q, 41000),
      ]);
      okOr409(rs, "close vs late bids");
      assert.equal(wins(rs), 1, "close vs late bids: one winner");
      await m.invariants(r.q.id);
      // Start and deliver twice at the same moment.
      r = await m.biddingRound();
      let q = (
        await m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA })
      ).json.data;
      q = (await m.patch(m.buyer.call, q, { action: "pay" })).json.data;
      rs = await Promise.all([
        m.patch(m.a.call, q, { action: "start" }),
        m.patch(m.a.call, q, { action: "start" }),
      ]);
      okOr409(rs, "double start");
      assert.equal(wins(rs), 1);
      q = rs.find((x) => x.status < 300)!.json.data;
      assert.equal(q.state, "IN_PRODUCTION");
      rs = await Promise.all([
        m.patch(m.a.call, q, { action: "deliver" }),
        m.patch(m.a.call, q, { action: "deliver" }),
      ]);
      okOr409(rs, "double deliver");
      assert.equal(wins(rs), 1);
      assert.equal((await m.invariants(r.q.id)).state, "DELIVERED");
    }
  },
);
test("quotes: two workshops bidding at the same moment", { skip }, async () => {
  const m = await market();
  let conflicts = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const created = await m.buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category: (
          await prisma().product.findFirstOrThrow({
            where: { artisanId: m.a.profile!.id },
          })
        ).category,
        description: "Chào giá cùng lúc",
        quantity: 10,
        budget: null,
        deadline: days(30),
      },
    });
    const q = (
      await m.patch(m.buyer.call, created.json.data, { action: "send" })
    ).json.data;
    const rs = await Promise.all([m.bid(m.a.call, q), m.bid(m.b.call, q)]);
    okOr409(rs, "parallel bids");
    conflicts += rs.filter((x) => x.status === 409).length;
    const saved = await prisma().quoteBid.count({ where: { requestId: q.id } });
    assert.equal(saved, wins(rs), "every 2xx bid is stored, no 409 bid is");
    await m.invariants(q.id);
  }
  // Recorded for the report: bids from different workshops share one version.
  console.log(
    `parallel bids: ${conflicts}/${ROUNDS} rounds had one workshop rejected with 409`,
  );
});
test(
  "4.3: concurrent logs, batches and product edits stay consistent",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const pid = (
      await owner.call("/api/v1/products", { method: "POST", json: product() })
    ).json.data.id;
    const batches = await Promise.all(
      Array.from({ length: 5 }, () =>
        owner.call(`/api/v1/products/${pid}/batches`, {
          method: "POST",
          json: { quantity: 3 },
        }),
      ),
    );
    batches.forEach((r) => assert.equal(r.status, 201));
    const codes = new Set(batches.map((r) => r.json.data.code));
    assert.equal(codes.size, 5, "unique batch codes");
    const code = [...codes][0];
    const logs = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        owner.call(`/api/v1/batches/${code}/logs`, {
          method: "POST",
          json: { occurredAt: days(-10 + i), title: "Bước " + i, images: [] },
        }),
      ),
    );
    logs.forEach((r) => assert.equal(r.status, 201));
    assert.equal(
      await prisma().productionLog.count({ where: { batch: { code } } }),
      10,
    );
    const edits = await Promise.all(
      ["Tên A", "Tên B"].map((name) =>
        owner.call("/api/v1/products/" + pid, {
          method: "PUT",
          json: product({ name }),
        }),
      ),
    );
    edits.forEach((r) => assert.equal(r.status, 200));
    // Products have no version column: the last write wins (documented limit).
    assert.ok(
      ["Tên A", "Tên B"].includes(
        (await prisma().product.findUniqueOrThrow({ where: { id: pid } })).name,
      ),
    );
  },
);
test(
  "7.1: concurrent decisions on one workshop, exactly one wins",
  { skip },
  async () => {
    const { call: admin } = await newAdmin();
    for (let i = 0; i < ROUNDS; i++) {
      const { profile } = await newUser("ARTISAN", "PENDING");
      const v = profile!.version;
      const path = `/api/v1/admin/workshops/${profile!.id}`;
      const rs = await Promise.all([
        admin(path, {
          method: "PATCH",
          json: { approval: "APPROVED", version: v },
        }),
        admin(path, {
          method: "PATCH",
          json: {
            approval: "REJECTED",
            version: v,
            reviewNote: "Từ chối cùng lúc",
          },
        }),
      ]);
      okOr409(rs, "approve vs reject");
      assert.equal(wins(rs), 1);
      const after = await prisma().artisanProfile.findUniqueOrThrow({
        where: { id: profile!.id },
      });
      assert.equal(
        after.approval,
        rs[0].status < 300 ? "APPROVED" : "REJECTED",
      );
      assert.equal(after.version, v + 1);
    }
  },
);
// Đ-7 (6.2, Đạt), fixed: bids from different workshops used to share the
// order's version, so one of two simultaneous bids was rejected.
test(
  "Đ-7: two workshops bidding at the same moment are both accepted",
  { skip, timeout: 240_000 },
  async () => {
    const m = await market();
    const category = (
      await prisma().product.findFirstOrThrow({
        where: { artisanId: m.a.profile!.id },
      })
    ).category;
    for (let i = 0; i < ROUNDS; i++) {
      const created = await m.buyer.call("/api/v1/quotes", {
        method: "POST",
        json: {
          category,
          description: "Đ-7 vòng " + i,
          quantity: 10,
          budget: null,
          deadline: days(30),
        },
      });
      const q = (
        await m.patch(m.buyer.call, created.json.data, { action: "send" })
      ).json.data;
      const rs = await Promise.all([m.bid(m.a.call, q), m.bid(m.b.call, q)]);
      assert.deepEqual(
        rs.map((r) => r.status),
        [200, 200],
        "round " + i,
      );
      assert.equal(
        await prisma().quoteBid.count({ where: { requestId: q.id } }),
        2,
      );
      // The buyer, still holding the version from before the bids, must reload.
      const stale = await m.patch(m.buyer.call, q, {
        action: "accept",
        bidId: (
          await prisma().quoteBid.findFirstOrThrow({
            where: { requestId: q.id },
          })
        ).id,
      });
      assert.equal(stale.status, 409, "buyer with a stale version");
      await m.invariants(q.id);
    }
  },
);
// The same workshop revising its own bid twice from the same copy: the second
// request is working from an outdated bid and must not overwrite the first.
test(
  "Đ-7: the same workshop's two concurrent revisions do not overwrite each other",
  { skip, timeout: 240_000 },
  async () => {
    const m = await market();
    const category = (
      await prisma().product.findFirstOrThrow({
        where: { artisanId: m.a.profile!.id },
      })
    ).category;
    for (let i = 0; i < ROUNDS; i++) {
      const created = await m.buyer.call("/api/v1/quotes", {
        method: "POST",
        json: {
          category,
          description: "Sửa đồng thời " + i,
          quantity: 10,
          budget: null,
          deadline: days(30),
        },
      });
      let q = (
        await m.patch(m.buyer.call, created.json.data, { action: "send" })
      ).json.data;
      q = (await m.bid(m.a.call, q)).json.data;
      const own = await prisma().quoteBid.findFirstOrThrow({
        where: { requestId: q.id, artisanId: m.a.profile!.id },
      });
      const revise = (unitPrice: number) =>
        m.patch(m.a.call, q, {
          action: "bid",
          unitPrice,
          quantity: 10,
          completionDate: days(10),
          bidUpdatedAt: own.updatedAt.toISOString(),
        });
      const rs = await Promise.all([revise(41000), revise(42000)]);
      assert.deepEqual(
        rs.map((r) => r.status).sort(),
        [200, 409],
        "round " + i,
      );
      const saved = await prisma().quoteBid.findUniqueOrThrow({
        where: { id: own.id },
      });
      const winner = rs[0].status === 200 ? 41000 : 42000;
      assert.equal(
        Number(saved.unitPrice),
        winner,
        "the 200 revision is the stored one",
      );
      await m.invariants(q.id);
    }
  },
);
// Đ-3 (6.2, Đạt): a workshop suspended after the buyer chose it must not leave
// the order stuck; the buyer can open it to bids again.
async function suspend(admin: Client, workshopId: string) {
  const detail = (await admin("/api/v1/admin/workshops/" + workshopId)).json
    .data;
  return admin("/api/v1/admin/workshops/" + workshopId, {
    method: "PATCH",
    json: {
      approval: "SUSPENDED",
      version: detail.version,
      reviewNote: "Kiểm thử Đ-3",
    },
  });
}
test(
  "Đ-3: reselect after the chosen workshop is suspended, with the rules around it",
  { skip, timeout: 240_000 },
  async () => {
    const m = await market();
    const admin = await newAdmin();
    const r = await m.biddingRound();
    const accepted = (
      await m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA })
    ).json.data as Quote;
    const reselect = (c: Client, q: Quote) =>
      m.patch(c, q, { action: "reselect" });
    // Workshop A is still active: nothing to reselect.
    assert.equal((await reselect(m.buyer.call, accepted)).status, 409);
    // Only the buyer who owns the order, never a workshop or someone else.
    assert.equal((await reselect(m.a.call, accepted)).status, 403);
    assert.equal(
      (await reselect((await newUser("BUYER")).call, accepted)).status,
      404,
    );
    assert.equal((await suspend(admin.call, m.a.profile!.id)).status, 200);
    // The buyer's list says the order can be reselected.
    const items = (await m.buyer.call("/api/v1/quotes")).json.data.items;
    assert.equal(items.find((x: Quote) => x.id === r.q.id).canReselect, true);
    const page = await m.buyer.call("/dashboard/buyer/quotes");
    assert.ok(page.text.includes("Chọn lại xưởng"), "button on the buyer page");
    // The suspended workshop cannot move the order on; a stale version is refused.
    assert.equal(
      (await m.patch(m.a.call, accepted, { action: "start" })).status,
      403,
    );
    assert.equal(
      (await reselect(m.buyer.call, r.q)).status,
      409,
      "stale version",
    );
    const reopened = await reselect(m.buyer.call, accepted);
    assert.equal(reopened.status, 200, reopened.text);
    assert.equal(reopened.json.data.state, "ARTISANS_BIDDING");
    const bids = await prisma().quoteBid.findMany({
      where: { requestId: r.q.id },
    });
    assert.equal(bids.length, 2, "the other bids are kept");
    assert.ok(bids.every((x) => x.acceptedQuantity === 0));
    assert.ok(
      !(await m.buyer.call("/dashboard/buyer/quotes")).text.includes(
        "Chọn lại xưởng",
      ),
      "button gone after reselect",
    );
    await m.invariants(r.q.id);
    // The suspended workshop's bid can no longer be chosen; the other can.
    const v = reopened.json.data as Quote;
    assert.equal(
      (await m.patch(m.buyer.call, v, { action: "accept", bidId: r.bidA }))
        .status,
      409,
    );
    assert.equal(
      (await reselect(m.buyer.call, v)).status,
      409,
      "not accepted any more",
    );
    const again = await m.patch(m.buyer.call, v, {
      action: "accept",
      bidId: r.bidB,
    });
    assert.equal(again.status, 200, again.text);
    const funded = await m.patch(m.buyer.call, again.json.data, {
      action: "pay",
    });
    assert.equal(funded.status, 200, funded.text);
    const started = await m.patch(m.b.call, funded.json.data, {
      action: "start",
    });
    assert.equal(started.status, 200, started.text);
    // Once production has started it is not reselectable (open decision for IN_PRODUCTION).
    assert.equal((await reselect(m.buyer.call, started.json.data)).status, 409);
    await m.invariants(r.q.id);
  },
);
test(
  "Đ-3: a paid order can be reselected, the held money goes back",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const admin = await newAdmin();
    const r = await m.biddingRound();
    const accepted = (
      await m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA })
    ).json.data as Quote;
    const paid = await m.patch(m.buyer.call, accepted, { action: "pay" });
    assert.equal(paid.status, 200, paid.text);
    await suspend(admin.call, m.a.profile!.id);
    const items = (await m.buyer.call("/api/v1/quotes")).json.data.items;
    assert.equal(items.find((x: Quote) => x.id === r.q.id).canReselect, true);
    const reopened = await m.patch(m.buyer.call, paid.json.data, {
      action: "reselect",
    });
    assert.equal(reopened.status, 200, reopened.text);
    const holds = await prisma().paymentHold.findMany({
      where: { bid: { requestId: r.q.id } },
    });
    assert.deepEqual(
      holds.map((h) => h.status),
      ["REFUNDED"],
    );
  },
);
test(
  "Đ-3: suspending the workshop races the buyer's reselect",
  { skip, timeout: 240_000 },
  async () => {
    const admin = await newAdmin();
    for (let i = 0; i < ROUNDS; i++) {
      const m = await market();
      const r = await m.biddingRound();
      const accepted = (
        await m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA })
      ).json.data as Quote;
      // Reselect is only possible after the suspension, so run them together
      // and accept either order; the order must never end up half-way.
      const [s, rs] = await Promise.all([
        suspend(admin.call, m.a.profile!.id),
        m.patch(m.buyer.call, accepted, { action: "reselect" }),
      ]);
      assert.equal(s.status, 200);
      assert.ok([200, 409].includes(rs.status), "reselect " + rs.status);
      const q = await m.invariants(r.q.id);
      assert.equal(
        q.state,
        rs.status === 200 ? "ARTISANS_BIDDING" : "BUYER_ACCEPTED",
      );
      if (rs.status === 409) {
        // Lost the race: after the suspension the retry goes through.
        const retry = await m.patch(m.buyer.call, accepted, {
          action: "reselect",
        });
        assert.equal(retry.status, 200, retry.text);
        await m.invariants(r.q.id);
      }
    }
  },
);
test(
  "Đ-3: a double click on reselect reopens the order once",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const admin = await newAdmin();
    const r = await m.biddingRound();
    const accepted = (
      await m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA })
    ).json.data as Quote;
    await suspend(admin.call, m.a.profile!.id);
    const rs = await Promise.all([
      m.patch(m.buyer.call, accepted, { action: "reselect" }),
      m.patch(m.buyer.call, accepted, { action: "reselect" }),
    ]);
    okOr409(rs, "double reselect");
    assert.equal(wins(rs), 1);
    assert.equal((await m.invariants(r.q.id)).state, "ARTISANS_BIDDING");
  },
);

// B.1 (6.2, Đạt): one large order shared by several workshops.
type Alloc = { bidId: string; quantity: number };
const split = (
  m: Awaited<ReturnType<typeof market>>,
  q: Quote,
  allocations: Alloc[],
  c: Client = m.buyer.call,
) => m.patch(c, q, { action: "split", allocations });
test(
  "B.1: split validation — totals, capacity, duplicates, roles, state, version",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const r = await m.biddingRound(); // quantity 10, both bids offer capacity 10
    const a = r.bidA;
    const b = r.bidB;
    const stat = async (allocs: Alloc[], q: Quote = r.q) =>
      (await split(m, q, allocs)).status;
    assert.equal(
      await stat([
        { bidId: a, quantity: 5 },
        { bidId: b, quantity: 4 },
      ]),
      400,
      "sum too small",
    );
    assert.equal(
      await stat([
        { bidId: a, quantity: 6 },
        { bidId: b, quantity: 5 },
      ]),
      400,
      "sum too large",
    );
    assert.equal(
      await stat([
        { bidId: a, quantity: 5 },
        { bidId: a, quantity: 5 },
      ]),
      400,
      "duplicate bid",
    );
    assert.equal(
      await stat([{ bidId: a, quantity: 10 }]),
      400,
      "needs two shares",
    );
    assert.equal(
      await stat([
        { bidId: a, quantity: 0 },
        { bidId: b, quantity: 10 },
      ]),
      400,
      "zero share",
    );
    assert.equal(
      await stat([
        { bidId: a, quantity: -1 },
        { bidId: b, quantity: 11 },
      ]),
      400,
      "negative share",
    );
    assert.equal(
      await stat([
        { bidId: a, quantity: 5.5 },
        { bidId: b, quantity: 4.5 },
      ]),
      400,
      "fraction",
    );
    assert.equal(
      await stat([
        { bidId: a, quantity: 5 },
        { bidId: "khong-co", quantity: 5 },
      ]),
      409,
      "unknown bid",
    );
    // A bid from a different order is refused.
    const other = await m.biddingRound();
    assert.equal(
      await stat([
        { bidId: a, quantity: 5 },
        { bidId: other.bidB, quantity: 5 },
      ]),
      409,
      "foreign bid",
    );
    // Capacity: a workshop that offered 3 cannot be given 6.
    const low = await m.biddingRound();
    await m.patch(
      m.b.call,
      (await prisma().quoteRequest.findUniqueOrThrow({
        where: { id: low.q.id },
      })) as unknown as Quote,
      {
        action: "bid",
        unitPrice: 48000,
        quantity: 3,
        completionDate: days(10),
      },
    );
    const fresh = (await prisma().quoteRequest.findUniqueOrThrow({
      where: { id: low.q.id },
    })) as unknown as Quote;
    assert.equal(
      await stat(
        [
          { bidId: low.bidA, quantity: 4 },
          { bidId: low.bidB, quantity: 6 },
        ],
        fresh,
      ),
      409,
      "over capacity",
    );
    // Roles, ownership, version.
    const ok = [
      { bidId: a, quantity: 6 },
      { bidId: b, quantity: 4 },
    ];
    assert.equal(
      (await split(m, r.q, ok, m.a.call)).status,
      403,
      "workshop cannot split",
    );
    assert.equal(
      (await split(m, r.q, ok, (await newUser("BUYER")).call)).status,
      404,
      "other buyer",
    );
    const stale = { ...r.q, version: r.q.version - 1 };
    assert.equal((await split(m, stale, ok)).status, 409, "stale version");
    const done = await split(m, r.q, ok);
    assert.equal(done.status, 200, done.text);
    assert.equal(done.json.data.state, "BUYER_ACCEPTED");
    assert.equal(
      (await split(m, done.json.data, ok)).status,
      409,
      "already split",
    );
    const rows = await prisma().quoteBid.findMany({
      where: { requestId: r.q.id },
    });
    assert.deepEqual(rows.map((x) => x.acceptedQuantity).sort(), [4, 6]);
    await m.invariants(r.q.id);
  },
);
test(
  "B.1: shared order goes through production and delivery, payment adds up",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const r = await m.biddingRound(); // A: 50000, B: 48000
    const q = (
      await split(m, r.q, [
        { bidId: r.bidA, quantity: 6 },
        { bidId: r.bidB, quantity: 4 },
      ])
    ).json.data as Quote;
    const paid = await m.patch(m.buyer.call, q, { action: "pay" });
    assert.equal(paid.status, 200, paid.text);
    const row = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id: r.q.id },
    });
    assert.equal(Number(row.mockPaidAmount), 6 * 50000 + 4 * 48000);
    const started = await m.patch(m.b.call, paid.json.data, {
      action: "start",
    });
    assert.equal(started.status, 200, started.text);
    assert.equal(started.json.data.state, "IN_PRODUCTION");
    // The other chosen workshop sees production running; its own start is refused.
    assert.equal(
      (await m.patch(m.a.call, started.json.data, { action: "start" })).status,
      409,
    );
    const first = await m.patch(m.a.call, started.json.data, {
      action: "deliver",
    });
    assert.equal(first.status, 200, first.text);
    assert.equal(
      first.json.data.state,
      "IN_PRODUCTION",
      "one workshop done, order not delivered",
    );
    assert.equal(
      (await m.patch(m.a.call, first.json.data, { action: "deliver" })).status,
      409,
      "no second delivery",
    );
    const last = await m.patch(m.b.call, first.json.data, {
      action: "deliver",
    });
    assert.equal(last.status, 200, last.text);
    assert.equal(last.json.data.state, "DELIVERED");
    await m.invariants(r.q.id);
  },
);
test(
  "B.1: a suspended co-workshop blocks start, so the buyer can still reselect",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const r = await m.biddingRound();
    const q = (
      await split(m, r.q, [
        { bidId: r.bidA, quantity: 6 },
        { bidId: r.bidB, quantity: 4 },
      ])
    ).json.data as Quote;
    const admin = await newAdmin();
    assert.equal((await suspend(admin.call, m.a.profile!.id)).status, 200);
    const started = await m.patch(m.b.call, q, { action: "start" });
    assert.equal(started.status, 409, started.text);
    const reopened = await m.patch(m.buyer.call, q, { action: "reselect" });
    assert.equal(reopened.status, 200, reopened.text);
    await m.invariants(r.q.id);
  },
);
test(
  "B.1: a paid shared order waits while a co-workshop is suspended",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const r = await m.biddingRound();
    const q = (
      await split(m, r.q, [
        { bidId: r.bidA, quantity: 6 },
        { bidId: r.bidB, quantity: 4 },
      ])
    ).json.data as Quote;
    const paid = await m.patch(m.buyer.call, q, { action: "pay" });
    assert.equal(paid.status, 200, paid.text);
    const admin = await newAdmin();
    assert.equal((await suspend(admin.call, m.a.profile!.id)).status, 200);
    const started = await m.patch(m.b.call, paid.json.data, {
      action: "start",
    });
    assert.equal(started.status, 409, started.text);
    // The buyer can now take the money back and choose again.
    const reopened = await m.patch(m.buyer.call, paid.json.data, {
      action: "reselect",
    });
    assert.equal(reopened.status, 200, reopened.text);
    await m.invariants(r.q.id);
  },
);
test(
  "B.1: races — two splits, split vs accept, split vs capacity edit, two deliveries",
  { skip, timeout: 280_000 },
  async () => {
    for (let i = 0; i < 10; i++) {
      const m = await market();
      let r = await m.biddingRound();
      const shares = (x: number): Alloc[] => [
        { bidId: r.bidA, quantity: x },
        { bidId: r.bidB, quantity: 10 - x },
      ];
      let rs = await Promise.all([
        split(m, r.q, shares(3)),
        split(m, r.q, shares(7)),
      ]);
      okOr409(rs, "two splits");
      assert.equal(wins(rs), 1, "two splits: one wins");
      await m.invariants(r.q.id);
      r = await m.biddingRound();
      rs = await Promise.all([
        split(m, r.q, shares(5)),
        m.patch(m.buyer.call, r.q, { action: "accept", bidId: r.bidA }),
      ]);
      okOr409(rs, "split vs accept");
      assert.equal(wins(rs), 1, "split vs accept: one wins");
      await m.invariants(r.q.id);
      // The workshop lowers its capacity at the moment the buyer splits.
      r = await m.biddingRound();
      rs = await Promise.all([
        split(m, r.q, shares(5)),
        m.patch(m.b.call, r.q, {
          action: "bid",
          unitPrice: 48000,
          quantity: 3,
          completionDate: days(10),
        }),
      ]);
      okOr409(rs, "split vs capacity edit");
      await m.invariants(r.q.id); // never a share above the capacity
      // Both workshops deliver at the same moment.
      r = await m.biddingRound();
      let q = (await split(m, r.q, shares(5))).json.data as Quote;
      q = (await m.patch(m.buyer.call, q, { action: "pay" })).json
        .data as Quote;
      const started = (await m.patch(m.a.call, q, { action: "start" })).json
        .data as Quote;
      rs = await Promise.all([
        m.patch(m.a.call, started, { action: "deliver" }),
        m.patch(m.b.call, started, { action: "deliver" }),
      ]);
      assert.deepEqual(
        rs.map((x) => x.status),
        [200, 200],
        "both deliveries are accepted",
      );
      assert.equal((await m.invariants(r.q.id)).state, "DELIVERED");
    }
  },
);
test(
  "B.1 + Đ-3: one of the chosen workshops is suspended, the buyer starts over",
  { skip, timeout: 120_000 },
  async () => {
    const m = await market();
    const admin = await newAdmin();
    const r = await m.biddingRound();
    const q = (
      await split(m, r.q, [
        { bidId: r.bidA, quantity: 6 },
        { bidId: r.bidB, quantity: 4 },
      ])
    ).json.data as Quote;
    assert.equal((await suspend(admin.call, m.a.profile!.id)).status, 200);
    const reopened = await m.patch(m.buyer.call, q, { action: "reselect" });
    assert.equal(reopened.status, 200, reopened.text);
    const rows = await prisma().quoteBid.findMany({
      where: { requestId: r.q.id },
    });
    assert.ok(
      rows.every((x) => x.acceptedQuantity === 0),
      "every share is released",
    );
    // The suspended workshop's bid cannot be used; the whole order goes to the other.
    const bad = await split(m, reopened.json.data, [
      { bidId: r.bidA, quantity: 6 },
      { bidId: r.bidB, quantity: 4 },
    ]);
    assert.equal(bad.status, 409);
    const all = await m.patch(m.buyer.call, reopened.json.data, {
      action: "accept",
      bidId: r.bidB,
    });
    assert.equal(all.status, 200, all.text);
    await m.invariants(r.q.id);
  },
);

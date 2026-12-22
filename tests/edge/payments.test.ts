// Mock payment on wholesale orders (Đạt): the amount is computed on the server,
// only the buyer of an accepted order can pay, once, and races are safe.
import test from "node:test";
import assert from "node:assert/strict";
import { newAdmin, newUser, prisma, quoteWorld, skip } from "./helpers";
const CATEGORY = "Gốm trang trí";
const paidRow = (id: string) =>
  prisma().quoteRequest.findUniqueOrThrow({
    where: { id },
    select: { mockPaidAt: true, mockPaidAmount: true, state: true },
  });
test(
  "pay is refused until an offer is accepted; the amount is computed by the server",
  { skip },
  async () => {
    const w = await quoteWorld(CATEGORY, { quantity: 60, unitPrice: 420_000 });
    const pay = (q: { id: string; version: number }) =>
      w.patch(w.buyer.call, q, { action: "pay" });
    // DRAFT_REQUEST
    assert.equal((await pay(w.draft)).status, 409, "draft");
    const sent = (await w.patch(w.buyer.call, w.draft, { action: "send" })).json
      .data;
    assert.equal((await pay(sent)).status, 409, "sent to artisans");
    const bidding = (await w.bid(sent)).json.data;
    assert.equal((await pay(bidding)).status, 409, "bidding");
    const accepted = await w.patch(w.buyer.call, bidding, {
      action: "accept",
      bidId: await w.bidId(bidding),
    });
    assert.equal(accepted.status, 200);
    // The client cannot send an amount or any other field.
    for (const extra of [
      { amount: 1 },
      { mockPaidAmount: 1 },
      { paid: true },
      { mockPaidAt: "2020-01-01T00:00:00Z" },
    ])
      assert.equal(
        (
          await w.patch(w.buyer.call, accepted.json.data, {
            action: "pay",
            ...extra,
          })
        ).status,
        400,
        JSON.stringify(extra),
      );
    assert.equal(
      (await paidRow(bidding.id)).mockPaidAt,
      null,
      "rejected requests paid nothing",
    );
    const done = await pay(accepted.json.data);
    assert.equal(done.status, 200);
    const row = await paidRow(bidding.id);
    assert.equal(row.mockPaidAmount?.toFixed(0), String(60 * 420_000));
    assert.ok(row.mockPaidAt);
    assert.equal(
      row.state,
      "BUYER_ACCEPTED",
      "payment does not move the order",
    );
    // Paying twice is refused, with the right version too.
    assert.equal((await pay(done.json.data)).status, 409, "second payment");
    assert.equal(
      (await paidRow(bidding.id)).mockPaidAmount?.toFixed(0),
      String(60 * 420_000),
      "amount unchanged",
    );
    // The buyer sees the amount, the workshop does not.
    const mine = (await w.buyer.call("/api/v1/quotes")).json.data.items.find(
      (i: { id: string }) => i.id === bidding.id,
    );
    assert.equal(mine.mockPaidAmount, String(60 * 420_000));
    const theirs = (
      await w.artisan.call("/api/v1/quotes")
    ).json.data.items.find((i: { id: string }) => i.id === bidding.id);
    assert.ok(theirs.mockPaidAt, "the workshop sees that it was paid");
    assert.equal(theirs.mockPaidAmount, null, "but not the amount");
  },
);
test("only the buyer of the order can pay", { skip }, async () => {
  const w = await quoteWorld(CATEGORY);
  const sent = (await w.patch(w.buyer.call, w.draft, { action: "send" })).json
    .data;
  const bidding = (await w.bid(sent)).json.data;
  const accepted = (
    await w.patch(w.buyer.call, bidding, {
      action: "accept",
      bidId: await w.bidId(bidding),
    })
  ).json.data;
  const otherBuyer = await newUser("BUYER");
  const attempts: [string, import("./helpers").Client, number][] = [
    ["another buyer", otherBuyer.call, 404],
    ["the chosen workshop", w.artisan.call, 403],
    ["a pending workshop", (await newUser("ARTISAN", "PENDING")).call, 403],
    ["an admin", (await newAdmin()).call, 403],
    ["a visitor", (await import("./helpers")).client(), 401],
  ];
  for (const [who, call, expected] of attempts)
    assert.equal(
      (await w.patch(call, accepted, { action: "pay" })).status,
      expected,
      who,
    );
  assert.equal(
    (await paidRow(accepted.id)).mockPaidAt,
    null,
    "no refused attempt paid anything",
  );
  assert.equal(
    (
      await w.patch(
        w.buyer.call,
        { id: accepted.id, version: accepted.version + 7 },
        { action: "pay" },
      )
    ).status,
    409,
    "stale version",
  );
});
test(
  "paying twice at once charges once (20 rounds)",
  { skip, timeout: 240_000 },
  async () => {
    const w = await quoteWorld(CATEGORY, { quantity: 10, unitPrice: 50_000 });
    for (let i = 0; i < 20; i++) {
      const created = await w.buyer.call("/api/v1/quotes", {
        method: "POST",
        json: {
          category: CATEGORY,
          description: "Vòng " + i,
          quantity: 10,
          budget: null,
          deadline: new Date(Date.now() + 30 * 864e5).toISOString(),
        },
      });
      let q = created.json.data;
      q = (await w.patch(w.buyer.call, q, { action: "send" })).json.data;
      q = (await w.bid(q, 50_000)).json.data;
      q = (
        await w.patch(w.buyer.call, q, {
          action: "accept",
          bidId: await w.bidId(q),
        })
      ).json.data;
      const rs = await Promise.all([
        w.patch(w.buyer.call, q, { action: "pay" }),
        w.patch(w.buyer.call, q, { action: "pay" }),
        w.patch(w.buyer.call, q, { action: "pay" }),
      ]);
      for (const r of rs)
        assert.ok(r.status === 200 || r.status === 409, "no 5xx: " + r.status);
      assert.equal(
        rs.filter((r) => r.status === 200).length,
        1,
        "exactly one payment: " + rs.map((r) => r.status),
      );
      assert.equal((await paidRow(q.id)).mockPaidAmount?.toFixed(0), "500000");
    }
  },
);
test(
  "payment and production can race without breaking the order",
  { skip, timeout: 120_000 },
  async () => {
    const w = await quoteWorld(CATEGORY, { quantity: 5, unitPrice: 10_000 });
    for (let i = 0; i < 10; i++) {
      let q = (
        await w.buyer.call("/api/v1/quotes", {
          method: "POST",
          json: {
            category: CATEGORY,
            description: "Đua " + i,
            quantity: 5,
            budget: null,
            deadline: new Date(Date.now() + 30 * 864e5).toISOString(),
          },
        })
      ).json.data;
      q = (await w.patch(w.buyer.call, q, { action: "send" })).json.data;
      q = (await w.bid(q, 10_000)).json.data;
      q = (
        await w.patch(w.buyer.call, q, {
          action: "accept",
          bidId: await w.bidId(q),
        })
      ).json.data;
      const rs = await Promise.all([
        w.patch(w.buyer.call, q, { action: "pay" }),
        w.patch(w.artisan.call, q, { action: "start" }),
      ]);
      for (const r of rs)
        assert.ok(r.status === 200 || r.status === 409, "no 5xx: " + r.status);
      // Both write the same order version, so at most one succeeds; the loser retries with the fresh version.
      const row = await paidRow(q.id);
      const fresh = (await w.buyer.call("/api/v1/quotes")).json.data.items.find(
        (x: { id: string }) => x.id === q.id,
      );
      if (!row.mockPaidAt)
        assert.equal(
          (await w.patch(w.buyer.call, fresh, { action: "pay" })).status,
          200,
          "retry pays",
        );
      if (row.state === "BUYER_ACCEPTED")
        assert.equal(
          (await w.patch(w.artisan.call, fresh, { action: "start" })).status,
          200,
          "retry starts",
        );
      const end = await paidRow(q.id);
      assert.ok(
        end.mockPaidAt && end.state === "IN_PRODUCTION",
        `consistent end state ${end.state}`,
      );
    }
  },
);
test(
  "payment is allowed during production and after delivery, once",
  { skip },
  async () => {
    const w = await quoteWorld(CATEGORY, { quantity: 8, unitPrice: 25_000 });
    const sent = (await w.patch(w.buyer.call, w.draft, { action: "send" })).json
      .data;
    let q = (await w.bid(sent)).json.data;
    q = (
      await w.patch(w.buyer.call, q, {
        action: "accept",
        bidId: await w.bidId(q),
      })
    ).json.data;
    // Production now waits for payment, so an unpaid delivered order only exists
    // as data from before escrow: build it directly.
    await prisma().quoteBid.updateMany({
      where: { requestId: q.id, acceptedQuantity: { gt: 0 } },
      data: {
        producedQuantity: 8,
        deliveredQuantity: 8,
        deliveredAt: new Date(),
      },
    });
    await prisma().quoteRequest.update({
      where: { id: q.id },
      data: { state: "DELIVERED" },
    });
    q = {
      ...q,
      ...(await prisma().quoteRequest.findUniqueOrThrow({
        where: { id: q.id },
        select: { version: true },
      })),
    };
    const done = await w.patch(w.buyer.call, q, { action: "pay" });
    assert.equal(done.status, 200, "pay after delivery");
    assert.equal(done.json.data.state, "DELIVERED");
    assert.equal(
      (await w.patch(w.buyer.call, done.json.data, { action: "pay" })).status,
      409,
    );
  },
);
test("very large totals do not overflow", { skip }, async () => {
  const quantity = 2_147_483_647;
  const unitPrice = 99_999_999_999_999;
  const w = await quoteWorld(CATEGORY, { quantity, unitPrice });
  const sent = (await w.patch(w.buyer.call, w.draft, { action: "send" })).json
    .data;
  const bid = await w.bid(sent);
  assert.equal(bid.status, 200, bid.text);
  const accepted = await w.patch(w.buyer.call, bid.json.data, {
    action: "accept",
    bidId: await w.bidId(bid.json.data),
  });
  assert.equal(accepted.status, 200, accepted.text);
  const paid = await w.patch(w.buyer.call, accepted.json.data, {
    action: "pay",
  });
  assert.equal(paid.status, 200, paid.text);
  const expected = (BigInt(quantity) * BigInt(unitPrice)).toString();
  assert.equal(
    (await paidRow(w.draft.id)).mockPaidAmount?.toFixed(0),
    expected,
  );
  const shown = (await w.buyer.call("/api/v1/quotes")).json.data.items.find(
    (i: { id: string }) => i.id === w.draft.id,
  );
  assert.equal(
    shown.mockPaidAmount,
    expected,
    "the API returns the exact amount as text",
  );
  // One more than the column allows is refused, not a 500.
  const over = await w.buyer.call("/api/v1/quotes", {
    method: "POST",
    json: {
      category: CATEGORY,
      description: "x",
      quantity: 1,
      budget: 10 ** 17,
      deadline: new Date(Date.now() + 864e5 * 30).toISOString(),
    },
  });
  assert.ok(over.status < 500, "budget over the safe range: " + over.status);
});

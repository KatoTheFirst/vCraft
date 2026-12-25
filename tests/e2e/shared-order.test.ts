// B.1 end to end: one large order shared by two workshops, tracked per workshop
// until it is delivered and paid.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { days, newUser, prisma, product, skip } from "./helpers";
type Q = {
  id: string;
  state: string;
  version: number;
  recipients: { name: string; bid: { id: string; unitPrice: string } | null }[];
};
const plain = (html: string) => html.replace(/<!-- -->/g, "");
test(
  "B.1: 120 items split 70/50 between two workshops, progress per workshop, delivered, paid",
  { skip, timeout: 120_000 },
  async () => {
    const tag = "chia" + randomUUID().replace(/-/g, "").slice(0, 8);
    const category = "Trà cụ";
    const shops = [];
    for (const n of ["A", "B"]) {
      const w = await newUser("ARTISAN", "APPROVED");
      await prisma().artisanProfile.update({
        where: { id: w.profile!.id },
        data: { name: `Xưởng ${n} ${tag}` },
      });
      await w.call("/api/v1/products", {
        method: "POST",
        json: product({ category }),
      });
      shops.push(w);
    }
    const [a, b] = shops;
    const buyer = await newUser("BUYER");
    const quantity = 120;
    const draft = await buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category,
        description: "Đơn chia " + tag,
        quantity,
        budget: null,
        deadline: days(30),
      },
    });
    const id = draft.json.data.id as string;
    const patch = (c: typeof buyer.call, version: number, body: object) =>
      c(`/api/v1/quotes/${id}`, {
        method: "PATCH",
        json: { ...body, version },
      });
    const sent = await patch(buyer.call, draft.json.data.version, {
      action: "send",
    });
    // Neither workshop alone offers the whole 120: 80 each.
    for (const [w, price] of [
      [a, 50_000],
      [b, 45_000],
    ] as const)
      assert.equal(
        (
          await patch(w.call, sent.json.data.version, {
            action: "bid",
            unitPrice: price,
            quantity: 80,
            completionDate: days(14),
          })
        ).status,
        200,
      );
    const find = async (c: typeof buyer.call) =>
      ((await c("/api/v1/quotes")).json.data.items as Q[]).find(
        (x) => x.id === id,
      )!;
    const board = await find(buyer.call);
    const bidOf = (n: string) =>
      board.recipients.find((r) => r.name === `Xưởng ${n} ${tag}`)!.bid!.id;
    // One workshop cannot take it all (capacity 80 < 120).
    assert.equal(
      (
        await patch(buyer.call, board.version, {
          action: "accept",
          bidId: bidOf("A"),
        })
      ).status,
      409,
    );
    // 70 + 50 = 120 is accepted; a wrong total is not.
    const bad = await patch(buyer.call, board.version, {
      action: "split",
      allocations: [
        { bidId: bidOf("A"), quantity: 70 },
        { bidId: bidOf("B"), quantity: 40 },
      ],
    });
    assert.equal(bad.status, 400);
    const shared = await patch(buyer.call, board.version, {
      action: "split",
      allocations: [
        { bidId: bidOf("A"), quantity: 70 },
        { bidId: bidOf("B"), quantity: 50 },
      ],
    });
    assert.equal(shared.status, 200, shared.text);
    assert.equal(shared.json.data.state, "BUYER_ACCEPTED");
    // Each workshop sees only its own share on its page; the buyer sees both.
    assert.match(
      plain((await a.call("/dashboard/artisan/quotes")).text),
      /Xưởng nhận làm 70/,
    );
    assert.match(
      plain((await b.call("/dashboard/artisan/quotes")).text),
      /Xưởng nhận làm 50/,
    );
    const buyerPage = plain((await buyer.call("/dashboard/buyer/quotes")).text);
    assert.match(buyerPage, /Xưởng nhận làm 70/);
    assert.match(buyerPage, /Xưởng nhận làm 50/);
    const paid = await patch(buyer.call, shared.json.data.version, {
      action: "pay",
    });
    assert.equal(paid.status, 200, paid.text);
    const started = await patch(a.call, paid.json.data.version, {
      action: "start",
    });
    assert.equal(started.json.data.state, "IN_PRODUCTION");
    const doneA = await patch(a.call, started.json.data.version, {
      action: "deliver",
    });
    assert.equal(
      doneA.json.data.state,
      "IN_PRODUCTION",
      "B still owes its share",
    );
    assert.match(
      plain((await buyer.call("/dashboard/buyer/quotes")).text),
      /Đã giao 70/,
    );
    const doneB = await patch(b.call, doneA.json.data.version, {
      action: "deliver",
    });
    assert.equal(doneB.json.data.state, "DELIVERED");
    const row = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
    });
    assert.equal(Number(row.mockPaidAmount), 70 * 50_000 + 50 * 45_000);
    for (const c of [buyer.call, a.call, b.call])
      assert.equal((await find(c)).state, "DELIVERED");
  },
);

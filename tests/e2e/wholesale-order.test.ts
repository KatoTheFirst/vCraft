// 8.1, scenario 3: a buyer finds workshops on the map, sends a wholesale
// request, two workshops bid at once, the buyer picks one, then production,
// delivery and the simulated payment, checked on both sides.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { directionsUrl, hasPosition } from "../../src/components/maps/types";
import { days, newUser, prisma, product, skip } from "./helpers";
type Bid = { id: string; unitPrice: string; acceptedQuantity: number };
type Q = {
  id: string;
  state: string;
  version: number;
  recipients: { name: string; bid: Bid | null }[];
};
test(
  "scenario 3: map → request → two bids at once → accept → production → delivery → payment",
  { skip, timeout: 120_000 },
  async () => {
    const tag = "e2e" + randomUUID().replace(/-/g, "").slice(0, 8);
    const category = "Gốm trang trí";
    const quantity = 200;
    const shops = [] as Awaited<ReturnType<typeof newUser>>[];
    for (const i of [0, 1]) {
      const w = await newUser("ARTISAN", "APPROVED", `Xưởng ${i} ${tag}`);
      await prisma().artisanProfile.update({
        where: { id: w.profile!.id },
        data: {
          name: `Xưởng ${"AB"[i]} ${tag}`,
          latitude: 20.975 + i / 1000,
          longitude: 105.913,
          isOpen: true,
        },
      });
      const r = await w.call("/api/v1/products", {
        method: "POST",
        json: product({ category }),
      });
      assert.equal(r.status, 201, r.text);
      shops.push(w);
    }
    const [a, b] = shops;
    const buyer = await newUser("BUYER");

    // 1. The buyer sees both workshops on the map, with valid directions links.
    const map = await buyer.call("/map");
    assert.equal(map.status, 200);
    for (const n of ["A", "B"])
      assert.ok(map.text.includes(`Xưởng ${n} ${tag}`));
    for (const w of shops) {
      const p = await prisma().artisanProfile.findUniqueOrThrow({
        where: { id: w.profile!.id },
        select: {
          id: true,
          slug: true,
          name: true,
          latitude: true,
          longitude: true,
          village: { select: { name: true } },
        },
      });
      assert.ok(hasPosition(p));
      const link = new URL(directionsUrl(p));
      assert.equal(link.origin, "https://www.google.com");
      assert.equal(
        link.searchParams.get("destination"),
        `${p.latitude},${p.longitude}`,
      );
    }

    // 2. Request with a fixed category, then send it.
    const draft = await buyer.call("/api/v1/quotes", {
      method: "POST",
      json: {
        category,
        description: "Đơn sỉ gốm trang trí " + tag,
        quantity,
        budget: null,
        deadline: days(30),
      },
    });
    assert.equal(draft.status, 201, draft.text);
    const id = draft.json.data.id as string;
    const patch = (c: typeof buyer.call, version: number, body: object) =>
      c(`/api/v1/quotes/${id}`, {
        method: "PATCH",
        json: { ...body, version },
      });
    const sent = await patch(buyer.call, draft.json.data.version, {
      action: "send",
    });
    assert.equal(sent.status, 200, sent.text);
    // Only a category the workshops really sell is accepted.
    assert.equal(
      (
        await buyer.call("/api/v1/quotes", {
          method: "POST",
          json: {
            category: "Gõ chuông",
            description: "x",
            quantity: 1,
            budget: null,
            deadline: days(5),
          },
        })
      ).status,
      400,
    );

    // 3. Both invited workshops see it; they bid at the same moment.
    const find = async (c: typeof buyer.call) =>
      ((await c("/api/v1/quotes")).json.data.items as Q[]).find(
        (x) => x.id === id,
      );
    for (const w of shops) {
      const q = await find(w.call);
      assert.ok(q, "the invited workshop sees the request");
      assert.equal(q.state, "SENT_TO_ARTISANS");
    }
    const bids = await Promise.all(
      shops.map((w, i) =>
        patch(w.call, sent.json.data.version, {
          action: "bid",
          unitPrice: [48_000, 52_000][i],
          quantity,
          completionDate: days(14),
        }),
      ),
    );
    assert.deepEqual(
      bids.map((r) => r.status),
      [200, 200],
      "both bids are accepted (Đ-7)",
    );

    // 4. The buyer reloads, sees both bids and accepts the cheaper one.
    const board = (await find(buyer.call))!;
    assert.equal(board.state, "ARTISANS_BIDDING");
    const offered = board.recipients.filter((r) => r.bid);
    assert.equal(offered.length, 2);
    const winner = offered.find((r) => r.bid!.unitPrice === "48000")!.bid!;
    // The version the buyer held before the bids is stale.
    assert.equal(
      (
        await patch(buyer.call, sent.json.data.version, {
          action: "accept",
          bidId: winner.id,
        })
      ).status,
      409,
    );
    const accepted = await patch(buyer.call, board.version, {
      action: "accept",
      bidId: winner.id,
    });
    assert.equal(accepted.status, 200, accepted.text);
    assert.equal(accepted.json.data.state, "BUYER_ACCEPTED");

    // 5. The other workshop sees it closed for them; they cannot progress it.
    const loserPage = await b.call("/dashboard/artisan/quotes");
    assert.ok(loserPage.text.includes("Đã chốt xưởng khác"));
    const winnerPage = await a.call("/dashboard/artisan/quotes");
    assert.ok(!winnerPage.text.includes("Đã chốt xưởng khác"));
    const lv = (await find(b.call))!.version;
    assert.equal((await patch(b.call, lv, { action: "start" })).status, 403);

    // 6. Simulated payment first (held), then production, delivery, confirmation.
    const paid = await patch(buyer.call, accepted.json.data.version, {
      action: "pay",
    });
    assert.equal(paid.status, 200, paid.text);
    const started = await patch(a.call, paid.json.data.version, {
      action: "start",
    });
    assert.equal(started.status, 200, started.text);
    assert.equal(started.json.data.state, "IN_PRODUCTION");
    const delivered = await patch(a.call, started.json.data.version, {
      action: "deliver",
    });
    assert.equal(delivered.status, 200, delivered.text);
    assert.equal(delivered.json.data.state, "DELIVERED");

    // 7. Same final state on both sides and in the database.
    for (const c of [buyer.call, a.call, b.call])
      assert.equal((await find(c))!.state, "DELIVERED");
    const row = await prisma().quoteRequest.findUniqueOrThrow({
      where: { id },
      include: { recipients: { include: { bid: true } } },
    });
    assert.equal(row.state, "DELIVERED");
    assert.equal(Number(row.mockPaidAmount), 48_000 * quantity);
    const bidRows = row.recipients.flatMap((r) => (r.bid ? [r.bid] : []));
    assert.equal(bidRows.filter((x) => x.acceptedQuantity > 0).length, 1);
    const won = bidRows.find((x) => x.acceptedQuantity > 0)!;
    assert.equal(won.deliveredQuantity, quantity);
    assert.ok(
      (await buyer.call("/dashboard/buyer/quotes")).text.includes(
        "Đã giao, chờ xác nhận",
      ),
    );
    const confirmed = await patch(buyer.call, delivered.json.data.version, {
      action: "confirm",
      bidId: winner.id,
    });
    assert.equal(confirmed.status, 200, confirmed.text);
    assert.ok(
      (await buyer.call("/dashboard/buyer/quotes")).text.includes("Hoàn tất"),
    );
  },
);

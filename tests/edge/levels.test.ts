// B: what RESTRICTED and BANNED workshops may still do, who sees the reason, and
// a level change racing the buyer's choice.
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
} from "./helpers";

const ROUNDS = 10;
const REASON = "Ly-do-noi-bo-khong-cong-khai";
type Quote = { id: string; version: number };
type Level = "APPROVED" | "RESTRICTED" | "SUSPENDED" | "BANNED";

async function setLevel(
  admin: Client,
  id: string,
  approval: Level,
  confirmName?: string,
) {
  const path = "/api/v1/admin/workshops/" + id;
  const { version, name } = (await admin(path)).json.data;
  return admin(path, {
    method: "PATCH",
    json: {
      approval,
      version,
      reviewNote: REASON,
      confirmName: confirmName ?? name,
    },
  });
}
const patch = (c: Client, q: Quote, body: Record<string, unknown>) =>
  c(`/api/v1/quotes/${q.id}`, {
    method: "PATCH",
    json: { ...body, version: q.version },
  });
async function seller(category: string) {
  const w = await newUser("ARTISAN", "APPROVED");
  const created = await w.call("/api/v1/products", {
    method: "POST",
    json: product({ category }),
  });
  assert.equal(created.status, 201);
  return { ...w, id: w.profile!.id, pid: created.json.data.id as string };
}
type Seller = Awaited<ReturnType<typeof seller>>;
async function order(buyer: Client, category: string, bidders: Seller[]) {
  let q: Quote = (
    await buyer("/api/v1/quotes", {
      method: "POST",
      json: {
        category,
        description: "Đơn kiểm thử mức xử lý",
        quantity: 10,
        budget: null,
        deadline: days(30),
      },
    })
  ).json.data;
  q = (await patch(buyer, q, { action: "send" })).json.data;
  for (const w of bidders) {
    const r = await patch(w.call, q, {
      action: "bid",
      unitPrice: 50000,
      quantity: 10,
      completionDate: days(10),
    });
    assert.equal(r.status, 200, r.text);
    q = r.json.data;
  }
  const bids = await prisma().quoteBid.findMany({ where: { requestId: q.id } });
  const bidOf = (w: Seller) => bids.find((b) => b.artisanId === w.id)!.id;
  return { q, bidOf };
}

test(
  "RESTRICTED: no new orders, old work goes on, reason stays private",
  {
    skip,
    timeout: 240_000,
  },
  async () => {
    const category = "Chậu cây";
    const admin = (await newAdmin()).call;
    const a = await seller(category);
    const b = await seller(category);
    const buyer = (await newUser("BUYER")).call;
    const code = (
      await a.call(`/api/v1/products/${a.pid}/batches`, {
        method: "POST",
        json: { quantity: 2 },
      })
    ).json.data.code as string;
    const running = await order(buyer, category, [a]);
    let accepted = (
      await patch(buyer, running.q, {
        action: "accept",
        bidId: running.bidOf(a),
      })
    ).json.data;
    const open = await order(buyer, category, [a, b]);

    assert.equal((await setLevel(admin, a.id, "RESTRICTED")).status, 200);
    const create = await a.call("/api/v1/products", {
      method: "POST",
      json: product({ category }),
    });
    assert.equal(create.status, 403);
    const edit = await a.call("/api/v1/products/" + a.pid, {
      method: "PUT",
      json: product({ category }),
    });
    assert.equal(edit.status, 200, edit.text);
    const log = await a.call(`/api/v1/batches/${code}/logs`, {
      method: "POST",
      json: { occurredAt: days(-1), title: "Nung", images: [] },
    });
    assert.equal(log.status, 201, log.text);

    // Offers it sent before stay visible but cannot be chosen.
    const bid = await patch(a.call, open.q, {
      action: "bid",
      unitPrice: 40000,
      quantity: 10,
      completionDate: days(10),
    });
    assert.ok([403, 404, 409].includes(bid.status), "bid " + bid.status);
    const accept = await patch(buyer, open.q, {
      action: "accept",
      bidId: open.bidOf(a),
    });
    assert.equal(accept.status, 409, accept.text);
    const split = await patch(buyer, open.q, {
      action: "split",
      allocations: [
        { bidId: open.bidOf(a), quantity: 5 },
        { bidId: open.bidOf(b), quantity: 5 },
      ],
    });
    assert.equal(split.status, 409, split.text);
    const fresh = await order(buyer, category, []);
    assert.equal(
      await prisma().quoteRecipient.count({
        where: { requestId: fresh.q.id, artisanId: a.id },
      }),
      0,
    );

    // Public pages stay up, say it takes no orders, and never say why.
    const anon = client();
    const slug = a.profile!.slug;
    for (const path of [
      "/products/" + a.pid,
      "/artisan/" + slug,
      "/trace/" + code,
    ]) {
      const page = await anon(path);
      assert.equal(page.status, 200, path);
      assert.ok(page.text.includes("Xưởng hiện không nhận đơn"), path);
      assert.ok(!page.text.includes(REASON), "reason leaked on " + path);
      assert.ok(!page.text.includes("RESTRICTED"), "level leaked on " + path);
    }
    const api = await anon("/api/v1/batches/" + code);
    assert.equal(api.status, 200);
    assert.ok(!api.text.includes(REASON) && !api.text.includes("RESTRICTED"));
    assert.ok((await a.call("/dashboard/artisan")).text.includes(REASON));

    // The order it already had still runs to the end.
    let r = await patch(buyer, accepted, { action: "pay" });
    assert.equal(r.status, 200, r.text);
    accepted = r.json.data;
    r = await patch(a.call, accepted, { action: "start" });
    assert.equal(r.status, 200, r.text);
    accepted = r.json.data;
    r = await patch(a.call, accepted, { action: "deliver" });
    assert.equal(r.status, 200, r.text);
  },
);

test(
  "BANNED: hidden, final, confirmed by name and recorded",
  {
    skip,
    timeout: 240_000,
  },
  async () => {
    const category = "Chậu cây";
    const admin = (await newAdmin()).call;
    const a = await seller(category);
    const wrong = await setLevel(admin, a.id, "BANNED", "sai tên");
    assert.equal(wrong.status, 400, wrong.text);
    assert.equal((await setLevel(admin, a.id, "BANNED")).status, 200);
    assert.equal((await client()("/products/" + a.pid)).status, 404);
    const edit = await a.call("/api/v1/products/" + a.pid, {
      method: "PUT",
      json: product({ category }),
    });
    assert.equal(edit.status, 403);
    for (const back of ["APPROVED", "RESTRICTED", "SUSPENDED"] as const)
      assert.equal((await setLevel(admin, a.id, back)).status, 409, back);
    const history = await prisma().workshopStatusChange.findMany({
      where: { artisanId: a.id },
    });
    assert.deepEqual(
      history.map((h) => [h.fromStatus, h.toStatus, h.reason]),
      [["APPROVED", "BANNED", REASON]],
    );
    await assert.rejects(
      prisma().workshopStatusChange.update({
        where: { id: history[0].id },
        data: { reason: "sửa" },
      }),
    );
    await assert.rejects(
      prisma().workshopStatusChange.delete({ where: { id: history[0].id } }),
    );
  },
);

test(
  "a level change that is still committing blocks the buyer's choice",
  {
    skip,
    timeout: 240_000,
  },
  async () => {
    const category = "Chậu cây";
    const buyer = (await newUser("BUYER")).call;
    for (const level of ["RESTRICTED", "SUSPENDED", "BANNED"] as const) {
      const a = await seller(category);
      const o = await order(buyer, category, [a]);
      let choice!: ReturnType<typeof patch>;
      await prisma().$transaction(
        async (tx) => {
          await tx.artisanProfile.update({
            where: { id: a.id },
            data: { approval: level },
          });
          choice = patch(buyer, o.q, { action: "accept", bidId: o.bidOf(a) });
          // The request must reach the row lock while the change is uncommitted.
          await new Promise((done) => setTimeout(done, 1500));
        },
        { timeout: 20_000 },
      );
      const r = await choice;
      assert.equal(r.status, 409, level + ": " + r.text);
    }
  },
);

test(
  "level change vs accept and split, many rounds: no 500, no deadlock",
  {
    skip,
    timeout: 400_000,
  },
  async () => {
    const category = "Chậu cây";
    const admin = (await newAdmin()).call;
    const buyer = (await newUser("BUYER")).call;
    const b = await seller(category);
    for (let i = 0; i < ROUNDS; i++) {
      const a = await seller(category);
      const o = await order(buyer, category, [a, b]);
      const level = (["RESTRICTED", "SUSPENDED", "BANNED"] as const)[i % 3];
      const [change, choice] = await Promise.all([
        setLevel(admin, a.id, level),
        patch(
          buyer,
          o.q,
          i % 2
            ? { action: "accept", bidId: o.bidOf(a) }
            : {
                action: "split",
                allocations: [
                  { bidId: o.bidOf(a), quantity: 5 },
                  { bidId: o.bidOf(b), quantity: 5 },
                ],
              },
        ),
      ]);
      assert.equal(change.status, 200, change.text);
      assert.ok([200, 409].includes(choice.status), choice.text);
      const q = await prisma().quoteRequest.findUniqueOrThrow({
        where: { id: o.q.id },
        include: { recipients: { include: { bid: true } } },
      });
      const taken = q.recipients.reduce(
        (s, r) => s + (r.bid?.acceptedQuantity ?? 0),
        0,
      );
      assert.equal(taken, choice.status === 200 ? q.quantity : 0);
    }
  },
);

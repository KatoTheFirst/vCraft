// Every order state says who is being waited on, to the one reading it.
import test from "node:test";
import assert from "node:assert/strict";
import { days, prisma, quoteWorld, skip, type Client } from "./helpers";

test(
  "both sides read who is waited on, and a cancelled order invites nobody 'else'",
  { skip, timeout: 240_000 },
  async () => {
    const w = await quoteWorld("Cốc và tách");
    const { buyer, artisan, patch } = w;
    const ok = async (r: Awaited<ReturnType<Client>>) => {
      assert.equal(r.status, 200, r.text);
      return r.json.data as typeof w.draft;
    };
    const text = async (c: Client, path: string) =>
      (await c(path)).text.replace(/<!-- -->/g, "");
    const theirs = (id: string) =>
      text(buyer.call, "/dashboard/buyer/quotes?id=" + id);
    const shop = (id: string) =>
      text(artisan.call, "/dashboard/artisan/quotes?id=" + id);

    let q = await ok(await patch(buyer.call, w.draft, { action: "send" }));
    q = await ok(await w.bid(q));
    assert.ok((await theirs(q.id)).includes("Chờ bạn chọn xưởng."));
    assert.ok((await shop(q.id)).includes("Đang chờ người mua chọn xưởng."));

    const bidId = await w.bidId(q);
    q = await ok(await patch(buyer.call, q, { action: "accept", bidId }));
    assert.ok(
      (await theirs(q.id)).includes("Chờ bạn thanh toán để xưởng bắt đầu."),
    );

    q = await ok(await patch(buyer.call, q, { action: "pay" }));
    q = await ok(await patch(artisan.call, q, { action: "start" }));
    const MAKING = "Chờ xưởng làm và giao hàng.";
    assert.ok((await theirs(q.id)).includes(MAKING));
    // Stopped for checks: the buyer is not told the workshop is working.
    const level = (approval: "SUSPENDED" | "APPROVED") =>
      prisma().artisanProfile.update({
        where: { id: artisan.profile!.id },
        data: { approval },
      });
    await level("SUSPENDED");
    assert.ok(!(await theirs(q.id)).includes(MAKING));
    await level("APPROVED");
    const LATE = "Đã quá ngày hẹn. Người mua đang chờ xưởng giao hàng.";
    assert.ok(!(await shop(q.id)).includes(LATE));
    await prisma().quoteBid.update({
      where: { id: bidId },
      data: { completionDate: new Date(Date.now() - 2 * 864e5) },
    });
    assert.ok((await shop(q.id)).includes(LATE));

    q = await ok(
      await patch(buyer.call, q, {
        action: "complain",
        bidId,
        note: "Chưa thấy hàng tới",
      }),
    );
    assert.ok((await theirs(q.id)).includes("Bạn đã báo chưa nhận được hàng:"));
    q = await ok(await patch(artisan.call, q, { action: "deliver" }));
    for (const page of [await theirs(q.id), await shop(q.id)]) {
      assert.ok(page.includes("Có khiếu nại, chờ BQL xử lý"));
      assert.ok(!page.includes("Đã giao, chờ xác nhận"));
    }

    assert.ok(
      (await text(buyer.call, "/dashboard/buyer/orders")).includes(
        "Có khiếu nại, chờ BQL xử lý",
      ),
    );

    // Chosen, then cancelled unpaid: nobody is left to be "another" workshop.
    let c = await ok(
      await buyer
        .call("/api/v1/quotes", {
          method: "POST",
          json: {
            category: "Cốc và tách",
            description: "Đơn sẽ hủy",
            quantity: w.quantity,
            budget: null,
            deadline: days(30),
          },
        })
        .then((r) => ({ ...r, status: r.status === 201 ? 200 : r.status })),
    );
    c = await ok(await patch(buyer.call, c, { action: "send" }));
    c = await ok(await w.bid(c));
    c = await ok(
      await patch(buyer.call, c, { action: "accept", bidId: await w.bidId(c) }),
    );
    c = await ok(await patch(buyer.call, c, { action: "cancel" }));
    const cancelled = await theirs(c.id);
    assert.ok(cancelled.includes("xưởng đã được mời"));
    assert.ok(!cancelled.includes("xưởng khác đã được mời"));
  },
);

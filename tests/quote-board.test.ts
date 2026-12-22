import test from "node:test";
import assert from "node:assert/strict";
// A duplicated `const money` (two branches added it) made the module a
// syntax error: `next build` and `tsc` failed on main.
test("quote board module loads", async () => {
  const mod = await import("../src/components/quote-board");
  assert.equal(typeof mod.QuoteBoard, "function");
});
// Same order, two viewers: the workshop that was not chosen must not read
// "Đã chốt xưởng" (it did not win), and the buyer's label is unchanged.
test("status label depends on whether the viewer's workshop was chosen", async () => {
  const { statusLabel } = await import("../src/components/quote-board");
  const bid = (acceptedQuantity: number) => ({
    name: "X",
    bid: {
      id: "b",
      quantity: 10,
      unitPrice: "1",
      completionDate: "2027-01-01T00:00:00.000Z",
      acceptedQuantity,
      deliveredQuantity: 0,
      cancelledAt: null,
      holds: [],
    },
  });
  const order = (state: string, recipients: unknown[]) =>
    ({ state, recipients }) as Parameters<typeof statusLabel>[0];
  assert.equal(
    statusLabel(order("BUYER_ACCEPTED", [bid(10)]), false),
    "Đã chốt xưởng",
  );
  assert.equal(
    statusLabel(order("BUYER_ACCEPTED", [bid(0)]), false),
    "Đã chốt xưởng khác",
  );
  assert.equal(
    statusLabel(order("IN_PRODUCTION", [{ name: "X", bid: null }]), false),
    "Đã chốt xưởng khác",
  );
  assert.equal(
    statusLabel(order("BUYER_ACCEPTED", [bid(0)]), true),
    "Đã chốt xưởng",
  );
  assert.equal(
    statusLabel(order("ARTISANS_BIDDING", [bid(0)]), false),
    "Đang chào giá",
  );
});

test("buyer may report a missing share once its promised date passed", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ShareMoney } = await import("../src/components/order-money");
  const render = (completionDate: string, buyer: boolean) =>
    renderToStaticMarkup(
      createElement(ShareMoney, {
        bid: {
          completionDate,
          acceptedQuantity: 10,
          deliveredQuantity: 0,
          cancelledAt: null,
          holds: [{ id: "h", status: "HELD", amount: "1", disputedAt: null }],
        } as unknown as Parameters<typeof ShareMoney>[0]["bid"],
        buyer,
        onConfirm: () => {},
        onComplain: () => {},
      }),
    );
  const late = render("2020-01-01T00:00:00.000Z", true);
  assert.ok(late.includes("Báo chưa nhận hàng"));
  assert.ok(!late.includes("Đã nhận hàng"), "nothing to confirm yet");
  assert.ok(!render("2999-01-01T00:00:00.000Z", true).includes("Báo chưa"));
  assert.ok(!render("2020-01-01T00:00:00.000Z", false).includes("Báo chưa"));
});

test("a complaint note that ends a sentence gets no second full stop", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ShareMoney } = await import("../src/components/order-money");
  const render = (disputeNote: string) =>
    renderToStaticMarkup(
      createElement(ShareMoney, {
        bid: {
          completionDate: "2020-01-01T00:00:00.000Z",
          acceptedQuantity: 10,
          deliveredQuantity: 0,
          cancelledAt: null,
          holds: [
            {
              id: "h",
              status: "HELD",
              amount: "1",
              disputedAt: "2026-12-22T00:00:00.000Z",
              disputeNote,
            },
          ],
        } as unknown as Parameters<typeof ShareMoney>[0]["bid"],
        buyer: false,
        onConfirm: () => {},
        onComplain: () => {},
      }),
    ).replaceAll("<!-- -->", "");
  assert.ok(render("Chưa thấy hàng.").includes("Chưa thấy hàng. Chờ"));
  assert.ok(render("Hàng đâu?").includes("Hàng đâu? Chờ"));
  assert.ok(render("Chưa thấy hàng").includes("Chưa thấy hàng. Chờ"));
});

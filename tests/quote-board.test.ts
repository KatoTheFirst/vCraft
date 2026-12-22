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

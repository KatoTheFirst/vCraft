import test from "node:test";
import assert from "node:assert/strict";
// A duplicated `const money` (two branches added it) made the module a
// syntax error: `next build` and `tsc` failed on main.
test("quote board module loads", async () => {
  const mod = await import("../src/components/quote-board");
  assert.equal(typeof mod.QuoteBoard, "function");
});

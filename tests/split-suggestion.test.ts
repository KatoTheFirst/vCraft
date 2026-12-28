import test from "node:test";
import assert from "node:assert/strict";
import { suggestSplit, type Offer } from "../src/frontend/lib/split-suggestion";
import { groupDigits, moneyValue } from "../src/frontend/lib/money-input";
import { orderCode, parseOrderCode } from "../src/shared/lib/format";
const offer = (
  id: string,
  capacity: number,
  unitPrice: number,
  day: number,
): Offer => ({
  id,
  capacity,
  unitPrice: String(unitPrice),
  completionDate: new Date(Date.UTC(2027, 0, day)).toISOString(),
});
test("B35: cheapest takes the lowest price first, an earlier date breaks a tie", () => {
  const offers = [
    offer("late", 50, 100, 20),
    offer("dear", 100, 300, 1),
    offer("soon", 40, 100, 5),
  ];
  assert.deepEqual(suggestSplit(offers, 100, "cheapest"), {
    soon: 40,
    late: 50,
    dear: 10,
  });
  assert.deepEqual(
    offers.map((o) => o.id),
    ["late", "dear", "soon"],
    "the input keeps its order",
  );
});
test("B35: fastest takes the earliest date first, a lower price breaks a tie", () => {
  const offers = [
    offer("b", 30, 200, 3),
    offer("c", 100, 50, 9),
    offer("a", 30, 100, 3),
  ];
  assert.deepEqual(suggestSplit(offers, 70, "fastest"), {
    a: 30,
    b: 30,
    c: 10,
  });
});
test("B35: one workshop may cover everything; too little stays short", () => {
  assert.deepEqual(
    suggestSplit([offer("a", 100, 1, 1), offer("b", 9, 2, 1)], 100, "cheapest"),
    { a: 100 },
  );
  assert.deepEqual(suggestSplit([offer("a", 60, 1, 1)], 100, "fastest"), {
    a: 60,
  });
  assert.deepEqual(suggestSplit([], 100, "fastest"), {});
});
test("B35: prices are compared as numbers beyond 2^53", () => {
  const big = { ...offer("big", 5, 1, 1), unitPrice: "99999999999999999999" };
  const less = { ...offer("less", 5, 1, 1), unitPrice: "99999999999999999998" };
  assert.deepEqual(suggestSplit([big, less], 5, "cheapest"), { less: 5 });
});
test("A4: amounts are grouped while typing and read back exactly", () => {
  assert.equal(groupDigits("2000000"), "2.000.000");
  assert.equal(groupDigits("2.000.0001"), "20.000.001");
  assert.equal(groupDigits("007"), "7");
  assert.equal(groupDigits("abc"), "");
  assert.equal(moneyValue("2.000.001"), 2000001);
  assert.equal(moneyValue(""), null);
});
test("A14: an order code is read back however it is typed", () => {
  assert.equal(orderCode(123), "VC-000123");
  for (const text of [
    "VC-000123",
    "vc-000123",
    "VC 123",
    "vc123",
    "000123",
    " 123 ",
  ])
    assert.equal(parseOrderCode(text), 123, text);
  for (const text of ["", "VC-", "Xưởng 123", "123abc", "9999999999"])
    assert.equal(parseOrderCode(text), undefined, text);
});

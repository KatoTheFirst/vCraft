import test from "node:test";
import assert from "node:assert/strict";
import { categories } from "../src/shared/lib/product-categories";
import * as rules from "../src/shared/validations/production";
import { draft } from "../src/shared/validations/quotation";
const base = {
  name: "Ấm trà",
  price: 1,
  story: "",
  images: [],
  published: true,
};
const NUL = String.fromCharCode(0);
test("a product category must be on the fixed list", () => {
  for (const c of categories)
    assert.equal(rules.product.parse({ ...base, category: c }).category, c);
  for (const bad of [
    "Cốc",
    "bình hoa",
    " Bình hoa",
    "Bình hoa ",
    "",
    "Bình hoa" + NUL,
    "<script>alert(1)</script>",
    "Trà cụ,Bình hoa",
  ]) {
    assert.throws(
      () => rules.product.parse({ ...base, category: bad }),
      JSON.stringify(bad),
    );
    assert.throws(
      () =>
        rules.product.parse({
          ...base,
          category: "Bình hoa",
          extraCategories: [bad],
        }),
      "extra " + JSON.stringify(bad),
    );
  }
  const message = rules.product.safeParse({ ...base, category: "Cốc" }).error
    ?.issues[0].message;
  assert.equal(message, "Phân loại không nằm trong danh sách.");
});
test("extra categories are stored once, never repeat the primary and stay untouched when omitted", () => {
  const parsed = rules.product.parse({
    ...base,
    category: "Bình hoa",
    extraCategories: ["Trà cụ", "Trà cụ", "Bình hoa", "Chậu cây"],
  });
  assert.deepEqual(parsed.extraCategories, ["Trà cụ", "Chậu cây"]);
  assert.equal(
    rules.product.parse({ ...base, category: "Bình hoa" }).extraCategories,
    undefined,
    "omitted keeps the stored extras",
  );
  assert.deepEqual(
    rules.product.parse({ ...base, category: "Bình hoa", extraCategories: [] })
      .extraCategories,
    [],
    "empty clears them",
  );
  // At most every other category: 6 extras plus the primary.
  assert.equal(
    rules.product.parse({
      ...base,
      category: categories[0],
      extraCategories: categories.slice(1),
    }).extraCategories?.length,
    6,
  );
  assert.throws(() =>
    rules.product.parse({
      ...base,
      category: "Bình hoa",
      extraCategories: [...categories, ...categories],
    }),
  );
});
test("a wholesale request must use a category from the list too", () => {
  const request = {
    description: "Đơn sỉ",
    quantity: 10,
    budget: null,
    deadline: "2030-01-01T00:00:00+07:00",
  };
  for (const c of categories)
    assert.equal(draft.parse({ ...request, category: c }).category, c);
  for (const bad of [
    "Cốc",
    "bình hoa",
    "Bình hoa ",
    "",
    "x".repeat(121),
    "<script>",
  ])
    assert.throws(
      () => draft.parse({ ...request, category: bad }),
      JSON.stringify(bad.slice(0, 30)),
    );
});

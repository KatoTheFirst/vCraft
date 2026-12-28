import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Approval } from "@prisma/client";
import {
  OpenOrdersWarning,
  RetailOrdersWarning,
} from "../src/frontend/components/workshop-review";
const render = (count: number) =>
  renderToStaticMarkup(createElement(OpenOrdersWarning, { count }));
test("admin sees how many unfinished wholesale orders a workshop has", () => {
  const html = render(3);
  assert.match(html, /class="warning"/);
  assert.match(html, /đang có 3 đơn sỉ dở dang \(đã chốt hoặc đang sản xuất\)/);
  // Internal state codes are not for admins to read.
  assert.doesNotMatch(html, /BUYER_ACCEPTED|IN_PRODUCTION/);
});
test("no warning when the workshop has no open orders", () => {
  assert.equal(render(0), "");
});

const retail = (to: Approval, placed = 2, shipping = 1) =>
  renderToStaticMarkup(
    createElement(RetailOrdersWarning, { to, placed, shipping }),
  );
test("banning says which retail orders are cancelled and which stay", () => {
  assert.match(retail("BANNED"), /2 đơn chưa gửi sẽ tự hủy; 1 đơn đang giao/);
});
test("locking cancels no retail order", () => {
  const html = retail("SUSPENDED");
  assert.match(html, /không đơn nào tự hủy\. 2 đơn chưa gửi đứng yên/);
  assert.doesNotMatch(html, /sẽ tự hủy/);
});
test("no retail orders, or a level that does not touch them", () => {
  assert.match(retail("BANNED", 0, 0), /Không có đơn mua lẻ dở dang/);
  assert.equal(retail("RESTRICTED"), "");
});

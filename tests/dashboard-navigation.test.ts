import test from "node:test";
import assert from "node:assert/strict";
import {
  dashboardNavigation,
  isDashboardItemActive,
} from "../src/frontend/lib/dashboard-navigation";

test("dashboard sections have one active item, including nested review routes", () => {
  for (const [role, pathname, expected] of [
    ["admin", "/admin", "/admin"],
    ["admin", "/admin/workshops/workshop-1", "/admin/workshops"],
    ["artisan", "/dashboard/artisan/quotes", "/dashboard/artisan/quotes"],
    ["buyer", "/dashboard/buyer", "/dashboard/buyer"],
    ["buyer", "/dashboard/buyer/quotes", "/dashboard/buyer/quotes"],
    ["buyer", "/dashboard/buyer/orders", "/dashboard/buyer/orders"],
  ] as const) {
    const items = dashboardNavigation[role];
    assert.deepEqual(
      items
        .filter((item) =>
          isDashboardItemActive(pathname, item.href, items[0].href),
        )
        .map((item) => item.href),
      [expected],
    );
  }
  assert.equal(
    isDashboardItemActive(
      "/admin/workshops-other",
      "/admin/workshops",
      "/admin",
    ),
    false,
  );
});

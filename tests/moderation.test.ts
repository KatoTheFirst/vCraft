import test from "node:test";
import assert from "node:assert/strict";
import type { Approval, Role } from "@prisma/client";
import { Problem } from "../src/backend/lib/endpoint";
import { review, transitions } from "../src/shared/validations/moderation";
import {
  OPEN_ORDER_STATES,
  listWorkshops,
  reviewWorkshop,
  workshopForReview,
} from "../src/backend/services/moderation";
const status = (code: number) => (e: unknown) =>
  e instanceof Problem && e.code === code;
const admin = { id: "admin-1", role: "ADMIN" as Role, profile: null };
const as = (role: Role, approval: Approval = "APPROVED") => ({
  id: "u-" + role,
  role,
  profile: role === "ARTISAN" ? { approval } : null,
});
// One workshop row; updateMany applies the same conditions PostgreSQL would.
function fakeDb(row: { approval: Approval; version: number; role?: Role }) {
  const updates: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }[] = [];
  const state = { ...row, role: row.role ?? "ARTISAN" };
  const matches = (where: { id?: string; user?: { role: Role } }) =>
    where.id === "w1" && (!where.user || where.user.role === state.role);
  const groupCalls: unknown[] = [];
  const client = {
    $transaction: (run: (tx: unknown) => unknown) => run(client),
    // A ban looks for orders to cancel; this workshop has none.
    $queryRaw: async () => [],
    workshopStatusChange: { create: async () => ({}) },
    retailOrder: {
      updateMany: async () => ({ count: 0 }),
      groupBy: async () => [
        { artisanId: "w1", state: "PLACED", _count: { _all: 3 } },
      ],
    },
    quoteBid: {
      fields: { acceptedQuantity: "acceptedQuantity" },
      findMany: async () => [],
      groupBy: async (args: unknown) => (
        groupCalls.push(args),
        [{ artisanId: "w1", _count: { _all: 2 } }]
      ),
    },
    artisanProfile: {
      findFirst: async ({
        where,
      }: {
        where: { id: string; user: { role: Role } };
      }) =>
        matches(where)
          ? {
              id: "w1",
              name: "Xưởng",
              approval: state.approval,
              version: state.version,
            }
          : null,
      findMany: async (args: unknown) => (updates.push(args as never), []),
      findUniqueOrThrow: async () => ({ id: "w1", ...state }),
      updateMany: async (args: {
        where: {
          id: string;
          user: { role: Role };
          approval: Approval;
          version: number;
        };
        data: { approval: Approval };
      }) => {
        updates.push(args as never);
        const ok =
          matches(args.where) &&
          args.where.approval === state.approval &&
          args.where.version === state.version;
        if (ok)
          Object.assign(state, {
            approval: args.data.approval,
            version: state.version + 1,
          });
        return { count: ok ? 1 : 0 };
      },
    },
  };
  return { client: client as never, updates, state, groupCalls };
}
test("registered dashboard view excludes pending; API single-status default is unchanged", async () => {
  const { client, updates } = fakeDb({ approval: "PENDING", version: 0 });
  const result = await listWorkshops(
    client,
    admin,
    { status: "ALL", page: 2, q: "sen" },
    true,
  );
  assert.equal(result.status, "ALL");
  const where = updates[0].where as {
    approval: unknown;
    user: unknown;
    OR: unknown[];
  };
  assert.deepEqual(where.approval, { not: "PENDING" });
  assert.deepEqual(where.user, { role: "ARTISAN" });
  assert.equal(where.OR.length, 2);
  assert.equal((updates[0] as unknown as { skip: number }).skip, 20);
  await listWorkshops(client, admin, { status: "ALL" });
  assert.equal(updates[1].where.approval, "PENDING");
  await assert.rejects(
    () => listWorkshops(client, as("BUYER"), { status: "ALL" }, true),
    status(403),
  );
});
test("transition table is exactly the agreed one", () => {
  assert.deepEqual(transitions, {
    PENDING: ["APPROVED", "REJECTED"],
    APPROVED: ["RESTRICTED", "SUSPENDED", "BANNED"],
    RESTRICTED: ["APPROVED", "SUSPENDED", "BANNED"],
    SUSPENDED: ["APPROVED", "RESTRICTED", "BANNED"],
    BANNED: [],
    REJECTED: ["PENDING"],
  });
});
test("rejecting or suspending requires a reason; approving does not", () => {
  assert.ok(review.parse({ approval: "APPROVED", version: 0 }));
  for (const approval of ["REJECTED", "SUSPENDED", "PENDING"] as const) {
    assert.throws(() => review.parse({ approval, version: 0 }));
    assert.throws(() =>
      review.parse({ approval, version: 0, reviewNote: "   " }),
    );
    assert.ok(
      review.parse({ approval, version: 0, reviewNote: "Hồ sơ giả mạo" }),
    );
  }
  assert.throws(() => review.parse({ approval: "PENDING", version: 0 }));
  assert.throws(() =>
    review.parse({ approval: "APPROVED", version: 0, role: "ADMIN" }),
  );
});
test("every allowed move succeeds and records reviewer, time and version", async () => {
  for (const [from, targets] of Object.entries(transitions) as [
    Approval,
    Approval[],
  ][])
    for (const to of targets) {
      const { client, updates, state } = fakeDb({ approval: from, version: 3 });
      await reviewWorkshop(client, admin, "w1", {
        approval: to,
        version: 3,
        reviewNote: "Lý do kiểm duyệt",
        ...(to === "BANNED" && { confirmName: "Xưởng" }),
      });
      const { where, data } = updates[0];
      assert.equal(where.approval, from);
      assert.equal(where.version, 3);
      assert.equal(data.reviewedById, "admin-1");
      assert.ok(data.reviewedAt instanceof Date);
      assert.deepEqual(data.version, { increment: 1 });
      assert.equal(state.approval, to);
    }
});
test("moves outside the table answer 409 without writing", async () => {
  const banned: [Approval, Approval][] = [
    ["PENDING", "SUSPENDED"],
    ["APPROVED", "REJECTED"],
    ["SUSPENDED", "REJECTED"],
    ["REJECTED", "APPROVED"],
    ["REJECTED", "SUSPENDED"],
    ["BANNED", "APPROVED"],
    ["BANNED", "RESTRICTED"],
    ["BANNED", "SUSPENDED"],
  ];
  for (const [from, to] of banned) {
    const { client, updates } = fakeDb({ approval: from, version: 0 });
    await assert.rejects(
      reviewWorkshop(client, admin, "w1", {
        approval: to,
        version: 0,
        reviewNote: "Không hợp lệ",
      }),
      status(409),
    );
    assert.equal(updates.length, 0);
  }
});
test("a stale version (artisan edited meanwhile) answers 409", async () => {
  const { client, state } = fakeDb({ approval: "PENDING", version: 5 });
  await assert.rejects(
    reviewWorkshop(client, admin, "w1", { approval: "APPROVED", version: 4 }),
    status(409),
  );
  assert.equal(state.approval, "PENDING");
});
test("only admins may list, read or review; admin-owned profiles are untouchable", async () => {
  const { client } = fakeDb({ approval: "PENDING", version: 0 });
  const cmd = { approval: "APPROVED", version: 0 };
  await assert.rejects(reviewWorkshop(client, null, "w1", cmd), status(401));
  for (const user of [as("BUYER"), as("ARTISAN"), as("ARTISAN", "PENDING")]) {
    await assert.rejects(reviewWorkshop(client, user, "w1", cmd), status(403));
    await assert.rejects(listWorkshops(client, user, {}), status(403));
    await assert.rejects(workshopForReview(client, user, "w1"), status(403));
  }
  const owned = fakeDb({ approval: "PENDING", version: 0, role: "ADMIN" });
  await assert.rejects(
    reviewWorkshop(owned.client, admin, "w1", cmd),
    status(404),
  );
  await assert.rejects(
    reviewWorkshop(client, admin, "missing", cmd),
    status(404),
  );
});
test("list defaults to PENDING, searches name or email and pages on the server", async () => {
  const { client, updates } = fakeDb({ approval: "PENDING", version: 0 });
  const first = await listWorkshops(client, admin, {});
  assert.equal(first.status, "PENDING");
  const where = (updates[0] as unknown as { where: Record<string, unknown> })
    .where;
  assert.equal(where.approval, "PENDING");
  assert.deepEqual(where.user, { role: "ARTISAN" });
  await listWorkshops(client, admin, {
    status: "SUSPENDED",
    q: "gốm",
    page: "3",
  });
  const args = updates[1] as unknown as {
    where: { OR: unknown[] };
    skip: number;
    take: number;
  };
  assert.equal(args.where.OR.length, 2);
  assert.equal(args.skip, 40);
  assert.equal(args.take, 21);
  const junk = await listWorkshops(client, admin, {
    status: "ALL",
    page: "-1",
  });
  assert.equal(junk.status, "PENDING");
  assert.equal(junk.page, 1);
});

test("open wholesale orders are counted once per page, read-only", async () => {
  const { client, groupCalls, updates } = fakeDb({
    approval: "APPROVED",
    version: 0,
  });
  const detail = await workshopForReview(client, admin, "w1");
  assert.equal(detail.openOrders, 2);
  assert.equal(detail.retailPlaced, 3);
  assert.equal(detail.retailShipping, 0);
  assert.equal(groupCalls.length, 1);
  assert.deepEqual(groupCalls[0], {
    by: ["artisanId"],
    where: {
      artisanId: { in: ["w1"] },
      acceptedQuantity: { gt: 0 },
      cancelledAt: null,
      deliveredQuantity: { lt: "acceptedQuantity" },
      recipient: {
        request: { state: { in: ["BUYER_ACCEPTED", "IN_PRODUCTION"] } },
      },
    },
    _count: { _all: true },
  });
  assert.deepEqual([...OPEN_ORDER_STATES], ["BUYER_ACCEPTED", "IN_PRODUCTION"]);
  // An empty page makes no count query; the result of a decision carries the count.
  const before = groupCalls.length;
  assert.deepEqual((await listWorkshops(client, admin, {})).items, []);
  assert.equal(groupCalls.length, before);
  const suspended = await reviewWorkshop(client, admin, "w1", {
    approval: "SUSPENDED",
    version: 0,
    reviewNote: "Kiểm tra đơn dở",
  });
  assert.equal(suspended.openOrders, 2);
  assert.ok(updates.length > 0);
});

test("reopening a rejected workshop needs a reason and records the reviewer", async () => {
  const { client, updates, state } = fakeDb({
    approval: "REJECTED",
    version: 7,
  });
  await assert.rejects(
    reviewWorkshop(client, admin, "w1", { approval: "PENDING", version: 7 }),
    (e) => e instanceof Error && e.name === "ZodError",
  );
  assert.equal(updates.length, 0);
  const reopened = await reviewWorkshop(client, admin, "w1", {
    approval: "PENDING",
    version: 7,
    reviewNote: "Đã bổ sung chứng nhận làng nghề",
  });
  const { where, data } = updates[0];
  assert.deepEqual(
    { from: where.approval, version: where.version, to: data.approval },
    { from: "REJECTED", version: 7, to: "PENDING" },
  );
  assert.equal(data.reviewedById, "admin-1");
  assert.ok(data.reviewedAt instanceof Date);
  assert.equal(data.reviewNote, "Đã bổ sung chứng nhận làng nghề");
  assert.deepEqual(data.version, { increment: 1 });
  assert.equal(state.approval, "PENDING");
  assert.equal(reopened.openOrders, 2);
});
test("search treats %, _ and \\ literally and ignores a NUL query", async () => {
  const { client, updates } = fakeDb({ approval: "PENDING", version: 0 });
  await listWorkshops(client, admin, { q: String.raw`50%_off\x` });
  const or = (updates[0] as unknown as { where: { OR: unknown[] } }).where.OR;
  assert.deepEqual(or, [
    { searchText: { contains: String.raw`50\%\_off\\x` } },
    {
      user: {
        email: { contains: String.raw`50\%\_off\\x`, mode: "insensitive" },
      },
    },
  ]);
  const nul = await listWorkshops(client, admin, {
    q: "a" + String.fromCharCode(0),
  });
  assert.equal(nul.q, "");
  assert.equal(
    "OR" in (updates[1] as unknown as { where: object }).where,
    false,
  );
});
test("odd profile ids are unknown without asking the database", async () => {
  const { client, updates } = fakeDb({ approval: "PENDING", version: 0 });
  for (const id of [
    "<script>",
    "a b",
    "x".repeat(65),
    "w1" + String.fromCharCode(0),
    "../w1",
  ]) {
    await assert.rejects(workshopForReview(client, admin, id), status(404));
    await assert.rejects(
      reviewWorkshop(client, admin, id, { approval: "APPROVED", version: 0 }),
      status(404),
    );
  }
  assert.equal(updates.length, 0);
});

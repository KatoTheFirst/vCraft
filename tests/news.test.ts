import test from "node:test";
import assert from "node:assert/strict";
import type { Prisma } from "@prisma/client";
import {
  recentNews,
  newsDetail,
  publishedNewsWhere,
} from "../src/repositories/news";
import { newsDisplayDate } from "../src/lib/news";
test("news visibility excludes drafts and future publications", () => {
  const now = new Date("2026-01-01");
  assert.deepEqual(publishedNewsWhere(now), {
    publishedAt: { not: null, lte: now },
  });
});
test("news search is bounded, literal, case-insensitive and stably sorted", async () => {
  let args: Prisma.CommunityNewsFindManyArgs | undefined;
  const client = {
    communityNews: {
      findMany: async (input: Prisma.CommunityNewsFindManyArgs) => {
        args = input;
        return [];
      },
    },
  } as unknown as Parameters<typeof recentNews>[0];
  await recentNews(client, "gốm%_", 99);
  assert.equal(args?.take, 10);
  // 7.2: pinned articles come first.
  assert.deepEqual(args?.orderBy, [
    { pinned: "desc" },
    { publishedAt: "desc" },
    { id: "asc" },
  ]);
  assert.deepEqual(args?.where?.OR, [
    { title: { contains: "gốm\\%\\_", mode: "insensitive" } },
    { content: { contains: "gốm\\%\\_", mode: "insensitive" } },
  ]);
  assert.ok(args?.where?.publishedAt);
  assert.equal(args?.select?.imageUrl, true);
});
test("news detail applies publication visibility and returns missing as null", async () => {
  let args: Prisma.CommunityNewsFindFirstArgs | undefined;
  const client = {
    communityNews: {
      findFirst: async (input: Prisma.CommunityNewsFindFirstArgs) => {
        args = input;
        return null;
      },
    },
  } as unknown as Parameters<typeof newsDetail>[0];
  assert.equal(await newsDetail(client, "missing"), null);
  assert.equal(args?.where?.id, "missing");
  assert.ok(args?.where?.publishedAt);
  assert.deepEqual(args?.select?.author, { select: { name: true } });
  assert.equal(args?.select?.imageUrl, true);
});
test("news date always uses the later timestamp", () => {
  const early = new Date("2026-01-01"),
    late = new Date("2026-02-01");
  assert.equal(newsDisplayDate({ createdAt: early, updatedAt: late }), late);
  assert.equal(newsDisplayDate({ createdAt: late, updatedAt: early }), late);
});

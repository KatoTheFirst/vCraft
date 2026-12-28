import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import {
  recentNews,
  newsDetail,
  publishedNewsWhere,
} from "../src/backend/repositories/news";
import {
  newsBlocks,
  newsDisplayDate,
  newsExcerpt,
  readingMinutes,
} from "../src/shared/lib/news";
import { news } from "../prisma/demo-content";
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
  // searchText holds title and content without accents, lower case.
  assert.deepEqual(args?.where?.searchText, { contains: "gom\\%\\_" });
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
test("an article is split into subheadings, lists and paragraphs", () => {
  const text =
    "Mở bài.\r\ndòng hai\n\n## Giá đất\n- một\n- hai\nKết.\n\n<b>không phải thẻ</b>";
  assert.deepEqual(newsBlocks(text), [
    { type: "paragraph", text: "Mở bài.\ndòng hai" },
    { type: "heading", text: "Giá đất" },
    { type: "list", items: ["một", "hai"] },
    { type: "paragraph", text: "Kết." },
    { type: "paragraph", text: "<b>không phải thẻ</b>" },
  ]);
  assert.equal(
    newsExcerpt(text),
    "Mở bài. dòng hai một hai Kết. <b>không phải thẻ</b>",
  );
  assert.equal(readingMinutes("một"), 1);
  assert.equal(readingMinutes("từ ".repeat(500)), 3);
});
test("the demo articles read like articles", () => {
  const ours = news.filter((n) => n.content.includes("## "));
  assert.ok(ours.length >= 5);
  for (const n of ours) {
    const words = n.content.trim().split(/\s+/).length;
    assert.ok(words >= 250 && words <= 500, n.id + " " + words);
    assert.equal(newsBlocks(n.content)[0].type, "paragraph", n.id);
    assert.ok(existsSync("public" + n.image), n.image);
  }
});

test("a long excerpt ends after a whole word with …, a short one is unchanged", () => {
  const word = "gốm ";
  const short = word.repeat(60).trim(); // 239 characters
  assert.equal(newsExcerpt(short), short);
  assert.equal(newsExcerpt("a".repeat(240)), "a".repeat(240));
  // Character 240 falls inside a word: the word is left out.
  const inside = "x" + "nung lò ".repeat(40);
  const cut = newsExcerpt(inside);
  assert.ok(cut.length <= 241, String(cut.length));
  assert.ok(inside.startsWith(cut.slice(0, -1) + " "), cut);
  // Punctuation before the cut goes, a word that ends exactly there stays.
  assert.equal(
    newsExcerpt("b".repeat(236) + " , – tiếp theo"),
    "b".repeat(236) + "…",
  );
  assert.equal(newsExcerpt("c".repeat(240) + " nữa"), "c".repeat(240) + "…");
  // One endless word has no better place to cut.
  assert.equal(newsExcerpt("d".repeat(300)), "d".repeat(240) + "…");
});

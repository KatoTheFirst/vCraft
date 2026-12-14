// /news, /news/{id} and /api/v1/news (7.2, Hùng). The news pages read only;
// content arrives through the database, so rows are created directly here.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { client, prisma, skip } from "./helpers";
const EVIL = '<script>alert(1)</script>"><img src=x onerror=alert(1)>';
const raw = [/<script>alert\(1\)<\/script>/i, /<img src=x onerror/i];
const english =
  /expected|Invalid input|Too (small|big)|Unrecognized key|Required/;
async function setup() {
  const tag = "tin" + randomUUID().replace(/-/g, "").slice(0, 10);
  const author = await prisma().user.create({
    data: {
      email: `tac-gia-${randomUUID()}@example.test`,
      name: "Tác giả " + EVIL.slice(0, 40),
      role: "ADMIN",
    },
  });
  const mk = (label: string, publishedAt: Date | null) =>
    prisma().communityNews.create({
      data: {
        authorId: author.id,
        title: `${label} ${tag} ${EVIL}`,
        content: `Nội dung ${label} ${tag}\n${EVIL}`,
        publishedAt,
      },
    });
  const published = await mk("Đã đăng", new Date(Date.now() - 60_000));
  const draft = await mk("Bản nháp", null);
  const future = await mk("Hẹn giờ", new Date(Date.now() + 86_400_000));
  return { tag, published, draft, future };
}
test(
  "only published news is readable, and it is escaped",
  { skip },
  async () => {
    const { tag, published, draft, future } = await setup();
    const anon = client();
    const page = await anon("/news/" + published.id);
    assert.equal(page.status, 200);
    assert.ok(page.text.includes(tag));
    for (const re of raw)
      assert.doesNotMatch(page.text, re, "article page: raw markup");
    assert.equal((await anon("/news/" + draft.id)).status, 404, "draft");
    assert.equal(
      (await anon("/news/" + future.id)).status,
      404,
      "scheduled for later",
    );
    for (const id of [
      "khong-ton-tai",
      "%00",
      "a%00b",
      encodeURIComponent("<script>alert(1)</script>"),
      "x".repeat(500),
      "..%2F..%2Fetc",
      "😀",
    ])
      assert.equal(
        (await anon("/news/" + id)).status,
        404,
        "id " + id.slice(0, 30),
      );
    // The list shows the newest ten, so look the new article up by search instead.
    const api = await anon("/api/v1/news?q=" + tag);
    assert.equal(api.status, 200);
    assert.deepEqual(
      api.json.data.map((n: { id: string }) => n.id),
      [published.id],
      "draft and scheduled news stay hidden",
    );
    assert.deepEqual(
      Object.keys(api.json.data[0]).sort(),
      ["id", "title"],
      "only id and title leave the API",
    );
    const list = await anon("/news");
    assert.equal(list.status, 200);
    for (const re of raw)
      assert.doesNotMatch(list.text, re, "list page: raw markup");
  },
);
test(
  "news search: wildcards are literal, limits and odd values are 4xx",
  { skip },
  async () => {
    const { tag } = await setup();
    const anon = client();
    const get = (q: string) => anon("/api/v1/news?q=" + q);
    assert.deepEqual(
      (await get("")).json.data,
      [],
      "empty search lists nothing",
    );
    assert.deepEqual(
      (await get("%20%20")).json.data,
      [],
      "blank search lists nothing",
    );
    assert.equal(
      (await get(tag.toUpperCase())).json.data.length,
      1,
      "case-insensitive",
    );
    for (const q of [
      "%25",
      "_",
      "%25%25",
      "%5C",
      "' OR 1=1 --",
      '\'; DROP TABLE "CommunityNews"; --',
    ])
      assert.deepEqual(
        (await get(encodeURIComponent(decodeURIComponent(q)))).json.data,
        [],
        "q=" + q,
      );
    assert.equal((await get("a".repeat(120))).status, 200);
    for (const q of ["a".repeat(121), "%00", "a%00b"]) {
      const r = await get(q);
      assert.equal(r.status, 400, "q=" + q.slice(0, 20));
      assert.doesNotMatch(r.json.message, english, r.json.message);
    }
    assert.equal(
      (await anon("/api/v1/news?q=a&q=b")).status,
      200,
      "repeated q uses the first",
    );
    for (const method of ["POST", "PUT", "PATCH", "DELETE"])
      assert.equal(
        (await anon("/api/v1/news", { method, json: {} })).status,
        405,
        method,
      );
    assert.equal(
      (await anon("/api/v1/news?q=" + tag)).json.data.length,
      1,
      "data intact after all of the above",
    );
  },
);

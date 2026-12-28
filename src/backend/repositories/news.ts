import type { NewsCategory, PrismaClient } from "@prisma/client";
import { matches } from "@/shared/lib/plain";
type Client = Pick<PrismaClient, "communityNews">;
export const publishedNewsWhere = (now = new Date()) => ({
  publishedAt: { not: null, lte: now },
});
const card = {
  id: true,
  title: true,
  content: true,
  imageUrl: true,
  category: true,
  pinned: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { name: true } },
} as const;
const newestFirst = [
  { pinned: "desc" as const },
  { publishedAt: "desc" as const },
  { id: "asc" as const },
];
export function recentNews(
  client: Client,
  query = "",
  limit = 10,
  category?: NewsCategory,
) {
  return client.communityNews.findMany({
    where: {
      ...publishedNewsWhere(),
      ...(category && { category }),
      ...(query && matches(query)),
    },
    orderBy: newestFirst,
    take: Math.min(10, Math.max(1, limit)),
    select: card,
  });
}
export const NEWS_PAGE_SIZE = 10;
// Every published article with the phrase, page by page (A8).
export async function searchNews(client: Client, query: string, page: number) {
  const where = { ...publishedNewsWhere(), ...matches(query) };
  const [total, items] = await Promise.all([
    client.communityNews.count({ where }),
    client.communityNews.findMany({
      where,
      orderBy: newestFirst,
      skip: (page - 1) * NEWS_PAGE_SIZE,
      take: NEWS_PAGE_SIZE,
      select: card,
    }),
  ]);
  return { total, items };
}
// Anything that is not an id is "not found" and never reaches PostgreSQL, which
// rejects a NUL character with an error.
const newsId = /^[A-Za-z0-9_-]{1,64}$/;
export async function newsDetail(client: Client, id: string) {
  if (!newsId.test(id)) return null;
  return client.communityNews.findFirst({
    where: { id, ...publishedNewsWhere() },
    select: card,
  });
}

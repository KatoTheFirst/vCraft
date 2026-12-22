import type { NewsCategory, PrismaClient } from "@prisma/client";
type Client = Pick<PrismaClient, "communityNews">;
export const publishedNewsWhere = (now = new Date()) => ({
  publishedAt: { not: null, lte: now },
});
export function recentNews(
  client: Client,
  query = "",
  limit = 10,
  category?: NewsCategory,
) {
  const literal = query.replace(/[\\%_]/g, (c) => "\\" + c);
  return client.communityNews.findMany({
    where: {
      ...publishedNewsWhere(),
      ...(category && { category }),
      ...(query && {
        OR: [
          { title: { contains: literal, mode: "insensitive" as const } },
          { content: { contains: literal, mode: "insensitive" as const } },
        ],
      }),
    },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }, { id: "asc" }],
    take: Math.min(10, Math.max(1, limit)),
    select: {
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
    },
  });
}
export function newsDetail(client: Client, id: string) {
  return client.communityNews.findFirst({
    where: { id, ...publishedNewsWhere() },
    select: {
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
    },
  });
}

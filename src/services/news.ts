import "server-only";
import type { NewsCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { newsCategories } from "@/lib/news";
import { publicCache } from "@/lib/public-cache";
import { recentNews, newsDetail } from "@/repositories/news";
export const publicNews = (query = "", limit = 10, category?: NewsCategory) =>
  recentNews(db, query, limit, category);
export const publicNewsDetail = (id: string) => newsDetail(db, id);
// What a card shows: an article can be 10 000 characters, a card uses 240.
export const newsCard = (
  n: Awaited<ReturnType<typeof publicNews>>[number],
) => ({
  id: n.id,
  title: n.title,
  content: n.content.slice(0, 240),
  imageUrl: n.imageUrl,
  category: n.category,
  pinned: n.pinned,
});
export const newsFrontPage = publicCache("news", async () => {
  const [latest, ...bands] = await Promise.all([
    publicNews(),
    ...newsCategories.map(([key]) => publicNews("", 10, key)),
  ]);
  return {
    latest: latest.map(newsCard),
    bands: bands.map((b) => b.map(newsCard)),
  };
});

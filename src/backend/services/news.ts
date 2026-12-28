import "server-only";
import type { NewsCategory } from "@prisma/client";
import { db } from "@/backend/lib/db";
import { newsCategories, newsExcerpt } from "@/shared/lib/news";
import { publicCache } from "@/backend/lib/public-cache";
import {
  recentNews,
  newsDetail,
  searchNews,
} from "@/backend/repositories/news";
export const publicNews = (query = "", limit = 10, category?: NewsCategory) =>
  recentNews(db, query, limit, category);
export const publicNewsSearch = (query: string, page: number) =>
  searchNews(db, query, page);
export const publicNewsDetail = (id: string) => newsDetail(db, id);
// What a card shows: an article can be 10 000 characters, a card uses 240.
export const newsCard = (
  n: Awaited<ReturnType<typeof publicNews>>[number],
) => ({
  id: n.id,
  title: n.title,
  content: newsExcerpt(n.content),
  imageUrl: n.imageUrl,
  category: n.category,
  pinned: n.pinned,
  version: n.updatedAt.toISOString(),
});
export const newsFrontPage = publicCache("news-cards", async () => {
  const [latest, ...bands] = await Promise.all([
    publicNews(),
    ...newsCategories.map(([key]) => publicNews("", 10, key)),
  ]);
  return {
    latest: latest.map(newsCard),
    bands: bands.map((b) => b.map(newsCard)),
  };
});

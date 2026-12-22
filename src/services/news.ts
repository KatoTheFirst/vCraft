import "server-only";
import type { NewsCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { recentNews, newsDetail } from "@/repositories/news";
export const publicNews = (query = "", limit = 10, category?: NewsCategory) =>
  recentNews(db, query, limit, category);
export const publicNewsDetail = (id: string) => newsDetail(db, id);

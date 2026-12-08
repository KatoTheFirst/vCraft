import "server-only";
import { db } from "@/lib/db";
import { recentNews, newsDetail } from "@/repositories/news";
export const publicNews = (query = "", limit = 10) =>
  recentNews(db, query, limit);
export const publicNewsDetail = (id: string) => newsDetail(db, id);

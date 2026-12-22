// Band order on /news.
export const newsCategories = [
  ["NOTICE", "Thông báo"],
  ["EVENT", "Sự kiện"],
  ["INTRO", "Giới thiệu"],
] as const;
export type NewsCategory = (typeof newsCategories)[number][0];
export const categoryLabel = Object.fromEntries(newsCategories) as Record<
  NewsCategory,
  string
>;
export function newsDisplayDate(article: { createdAt: Date; updatedAt: Date }) {
  return article.updatedAt > article.createdAt
    ? article.updatedAt
    : article.createdAt;
}

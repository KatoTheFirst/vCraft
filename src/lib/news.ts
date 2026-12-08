export function newsDisplayDate(article: { createdAt: Date; updatedAt: Date }) {
  return article.updatedAt > article.createdAt
    ? article.updatedAt
    : article.createdAt;
}

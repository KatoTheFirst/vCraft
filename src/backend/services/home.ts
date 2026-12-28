import "server-only";
import { db } from "@/backend/lib/db";
import { publicCache } from "@/backend/lib/public-cache";
import { newsCard, publicNews } from "./news";
import { publicProductWhere } from "./visibility";

export const landingContent = publicCache("home", async () => {
  const [products, news] = await Promise.all([
    db.product.findMany({
      where: publicProductWhere,
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        category: true,
        images: true,
      },
    }),
    publicNews("", 4),
  ]);

  return { products, news: news.map(newsCard) };
});

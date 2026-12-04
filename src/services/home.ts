import "server-only";
import { db } from "@/lib/db";

export async function landingContent() {
  const [products, news] = await Promise.all([
    db.product.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        name: true,
        category: true,
        story: true,
        images: true,
        artisan: { select: { name: true } },
      },
    }),
    db.communityNews.findMany({
      where: { publishedAt: { not: null } },
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
      take: 4,
      select: {
        id: true,
        title: true,
        content: true,
        publishedAt: true,
      },
    }),
  ]);

  return { products, news };
}

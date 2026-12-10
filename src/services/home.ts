import "server-only";
import { db } from "@/lib/db";
import { publicNews } from "./news";

export async function landingContent() {
  const [products, news] = await Promise.all([
    db.product.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        category: true,
        story: true,
        images: true,
        artisan: { select: { name: true } },
      },
    }),
    publicNews("", 4),
  ]);

  return { products, news };
}

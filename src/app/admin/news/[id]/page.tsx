import { notFound } from "next/navigation";
import { NewsEditor } from "@/components/dashboard/news-editor";
import { db } from "@/lib/db";
import { Problem } from "@/lib/endpoint";
import { readNews } from "@/services/news-admin";
import { requireAdmin } from "../../guard";
export const metadata = { title: "Sửa tin" };
export default async function EditArticlePage({
  params,
}: PageProps<"/admin/news/[id]">) {
  const admin = await requireAdmin();
  const n = await readNews(db, admin, (await params).id).catch((e) => {
    if (e instanceof Problem && e.code === 404) notFound();
    throw e;
  });
  const scheduled = !!n.publishedAt && n.publishedAt > new Date();
  return (
    <NewsEditor
      key={n.updatedAt.toISOString()}
      article={{
        id: n.id,
        title: n.title,
        content: n.content,
        category: n.category,
        imageUrl: n.imageUrl,
        status: !n.publishedAt ? "draft" : scheduled ? "schedule" : "publish",
        publishAt: scheduled
          ? new Date(n.publishedAt!.getTime() + 7 * 3600_000)
              .toISOString()
              .slice(0, 16)
          : "",
        version: n.updatedAt.toISOString(),
      }}
    />
  );
}

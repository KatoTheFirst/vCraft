import { db } from "@/lib/db";
import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { publicChanged } from "@/lib/public-cache";
import { currentUser } from "@/services/auth";
import { createNews, listAllNews } from "@/services/news-admin";
export function GET(req: Request) {
  return endpoint(req, async () =>
    json(
      200,
      "Thành công",
      await listAllNews(
        db,
        await currentUser(),
        new URL(req.url).searchParams.get("page"),
      ),
    ),
  );
}
export function POST(req: Request) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const created = await createNews(db, user, await input(req));
    publicChanged();
    return json(201, "Đã lưu bài viết.", created);
  });
}

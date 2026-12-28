import { db } from "@/backend/lib/db";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { publicChanged } from "@/backend/lib/public-cache";
import { currentUser } from "@/backend/services/auth";
import {
  deleteNews,
  pinNews,
  readNews,
  updateNews,
} from "@/backend/services/news-admin";
type Context = RouteContext<"/api/v1/admin/news/[id]">;
export function GET(req: Request, ctx: Context) {
  return endpoint(req, async () =>
    json(
      200,
      "Thành công",
      await readNews(db, await currentUser(), (await ctx.params).id),
    ),
  );
}
export function PUT(req: Request, ctx: Context) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const { id } = await ctx.params;
    const saved = await updateNews(db, user, id, await input(req));
    publicChanged();
    return json(200, "Đã lưu bài viết.", saved);
  });
}
// Pin or unpin only.
export function PATCH(req: Request, ctx: Context) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const { id } = await ctx.params;
    const saved = await pinNews(db, user, id, await input(req));
    publicChanged();
    return json(200, "Đã cập nhật.", saved);
  });
}
export function DELETE(req: Request, ctx: Context) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const { id } = await ctx.params;
    await deleteNews(db, user, id, await input(req));
    publicChanged();
    return json(200, "Đã xóa bài viết.");
  });
}

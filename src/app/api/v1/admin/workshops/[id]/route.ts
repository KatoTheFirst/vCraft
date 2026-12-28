import { db } from "@/backend/lib/db";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { publicChanged } from "@/backend/lib/public-cache";
import { currentUser } from "@/backend/services/auth";
import {
  reviewWorkshop,
  workshopForReview,
} from "@/backend/services/moderation";
type Context = RouteContext<"/api/v1/admin/workshops/[id]">;
export function GET(req: Request, ctx: Context) {
  return endpoint(req, async () =>
    json(
      200,
      "Thành công",
      await workshopForReview(db, await currentUser(), (await ctx.params).id),
    ),
  );
}
// Approve, reject, suspend or reinstate a workshop (see docs/api.md).
export function PATCH(req: Request, ctx: Context) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const { id } = await ctx.params;
    const reviewed = await reviewWorkshop(db, user, id, await input(req));
    publicChanged();
    return json(200, "Đã cập nhật trạng thái.", reviewed);
  });
}

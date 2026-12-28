import { db } from "@/backend/lib/db";
import { canFulfil } from "@/shared/lib/workshop-access";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { publicChanged } from "@/backend/lib/public-cache";
import { updateProduct } from "@/backend/services/production";
import { workshopId } from "@/backend/services/workshop";
export function PUT(req: Request, ctx: RouteContext<"/api/v1/products/[id]">) {
  return endpoint(req, async () => {
    const artisanId = await workshopId(canFulfil);
    const { id } = await ctx.params;
    const saved = await updateProduct(db, artisanId, id, await input(req));
    publicChanged();
    return json(200, "Đã lưu sản phẩm.", saved);
  });
}

import { db } from "@/backend/lib/db";
import { canFulfil } from "@/shared/lib/workshop-access";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { createBatch } from "@/backend/services/production";
import { workshopId } from "@/backend/services/workshop";
export function POST(
  req: Request,
  ctx: RouteContext<"/api/v1/products/[id]/batches">,
) {
  return endpoint(req, async () => {
    const artisanId = await workshopId(canFulfil);
    const { id } = await ctx.params;
    return json(
      201,
      "Đã tạo lô sản xuất.",
      await createBatch(db, artisanId, id, await input(req)),
    );
  });
}

import { db } from "@/backend/lib/db";
import { canFulfil } from "@/shared/lib/workshop-access";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { updateLog } from "@/backend/services/production";
import { workshopId } from "@/backend/services/workshop";
import { batchCode } from "@/shared/validations/production";
export function PUT(
  req: Request,
  ctx: RouteContext<"/api/v1/batches/[code]/logs/[id]">,
) {
  return endpoint(req, async () => {
    const artisanId = await workshopId(canFulfil);
    const params = await ctx.params;
    const code = batchCode.parse(params.code);
    return json(
      200,
      "Đã cập nhật mốc chế tác.",
      await updateLog(db, artisanId, code, params.id, await input(req)),
    );
  });
}

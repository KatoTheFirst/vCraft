import { db } from "@/backend/lib/db";
import { canFulfil } from "@/shared/lib/workshop-access";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { addLog } from "@/backend/services/production";
import { workshopId } from "@/backend/services/workshop";
import { batchCode } from "@/shared/validations/production";
export function POST(
  req: Request,
  ctx: RouteContext<"/api/v1/batches/[code]/logs">,
) {
  return endpoint(req, async () => {
    const artisanId = await workshopId(canFulfil);
    const code = batchCode.parse((await ctx.params).code);
    return json(
      201,
      "Đã thêm mốc chế tác.",
      await addLog(db, artisanId, code, await input(req)),
    );
  });
}

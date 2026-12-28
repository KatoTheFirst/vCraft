import { db } from "@/backend/lib/db";
import { canTakeOrders } from "@/shared/lib/workshop-access";
import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { publicChanged } from "@/backend/lib/public-cache";
import { createProduct } from "@/backend/services/production";
import { workshopId } from "@/backend/services/workshop";
export function POST(req: Request) {
  return endpoint(req, async () => {
    const artisanId = await workshopId(canTakeOrders);
    const created = await createProduct(db, artisanId, await input(req));
    publicChanged();
    return json(201, "Đã tạo sản phẩm.", created);
  });
}

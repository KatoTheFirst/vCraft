import { db } from "@/lib/db";
import { canTakeOrders } from "@/lib/workshop-access";
import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { publicChanged } from "@/lib/public-cache";
import { createProduct } from "@/services/production";
import { workshopId } from "@/services/workshop";
export function POST(req: Request) {
  return endpoint(req, async () => {
    const artisanId = await workshopId(canTakeOrders);
    const created = await createProduct(db, artisanId, await input(req));
    publicChanged();
    return json(201, "Đã tạo sản phẩm.", created);
  });
}

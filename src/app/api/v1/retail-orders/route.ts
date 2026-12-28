import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { currentUser } from "@/backend/services/auth";
import { placeRetailOrder } from "@/backend/services/retail";
export function POST(req: Request) {
  return endpoint(req, async () =>
    json(
      201,
      "Đã đặt hàng.",
      await placeRetailOrder(db, await currentUser(), await input(req)),
    ),
  );
}

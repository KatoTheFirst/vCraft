import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { db } from "@/lib/db";
import { currentUser } from "@/services/auth";
import { placeRetailOrder } from "@/services/retail";
export function POST(req: Request) {
  return endpoint(req, async () =>
    json(
      201,
      "Đã đặt hàng.",
      await placeRetailOrder(db, await currentUser(), await input(req)),
    ),
  );
}

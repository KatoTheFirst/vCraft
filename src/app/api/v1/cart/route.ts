import { endpoint } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { cartProducts } from "@/backend/services/retail";
// Names, prices and pictures of the products in a cart: ?ids=a,b,c
export function GET(req: Request) {
  return endpoint(req, async () => {
    const ids = new URL(req.url).searchParams.get("ids") ?? "";
    return json(200, "Thành công", await cartProducts(db, ids.split(",")), {
      "cache-control": "no-store",
    });
  });
}

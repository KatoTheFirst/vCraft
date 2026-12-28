import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { currentUser } from "@/backend/services/auth";
import { changeRetailOrder } from "@/backend/services/retail";
export function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(req, async () =>
    json(
      200,
      "Đã cập nhật.",
      await changeRetailOrder(
        db,
        await currentUser(),
        (await params).id,
        await input(req),
      ),
    ),
  );
}

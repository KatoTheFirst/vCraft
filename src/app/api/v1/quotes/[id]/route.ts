import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { currentUser } from "@/backend/services/auth";
import { changeQuote, deleteDraft } from "@/backend/services/quotations";
import { checkWholesaleMinimum } from "@/backend/services/wholesale-minimum";
export function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const { id } = await params;
    const body = await input(req);
    await checkWholesaleMinimum(db, user, body, id);
    return json(200, "Đã cập nhật.", await changeQuote(db, user, id, body));
  });
}
export function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(req, async () => {
    await deleteDraft(db, await currentUser(), (await params).id);
    return json(200, "Đã xóa bản nháp.");
  });
}

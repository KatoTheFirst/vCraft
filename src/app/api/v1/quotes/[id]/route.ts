import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { db } from "@/lib/db";
import { currentUser } from "@/services/auth";
import { changeQuote, deleteDraft } from "@/services/quotations";
import { checkWholesaleMinimum } from "@/services/wholesale-minimum";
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

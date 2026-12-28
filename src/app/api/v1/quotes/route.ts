import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { db } from "@/backend/lib/db";
import { currentUser } from "@/backend/services/auth";
import { afterReleases } from "@/backend/services/escrow";
import { createQuote, listQuotes } from "@/backend/services/quotations";
import { checkWholesaleMinimum } from "@/backend/services/wholesale-minimum";
import { pageNumber } from "@/shared/validations/quotation";
export function GET(req: Request) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const page = pageNumber.parse(
      new URL(req.url).searchParams.get("page") ?? 1,
    );
    const load = () => listQuotes(db, user, page);
    return json(
      200,
      "Thành công",
      await (user ? afterReleases(db, user, load) : load()),
    );
  });
}
export function POST(req: Request) {
  return endpoint(req, async () => {
    const user = await currentUser();
    const body = await input(req);
    await checkWholesaleMinimum(db, user, body);
    return json(201, "Đã lưu bản nháp.", await createQuote(db, user, body));
  });
}

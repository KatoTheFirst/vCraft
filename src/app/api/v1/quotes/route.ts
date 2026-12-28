import { endpoint, input } from "@/lib/endpoint";
import { json } from "@/lib/http";
import { db } from "@/lib/db";
import { currentUser } from "@/services/auth";
import { afterReleases } from "@/services/escrow";
import { createQuote, listQuotes } from "@/services/quotations";
import { checkWholesaleMinimum } from "@/services/wholesale-minimum";
import { pageNumber } from "@/validations/quotation";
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

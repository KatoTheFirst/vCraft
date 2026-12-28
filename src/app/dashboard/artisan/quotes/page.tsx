import Link from "next/link";
import { db } from "@/backend/lib/db";
import { afterReleases } from "@/backend/services/escrow";
import { listQuotes } from "@/backend/services/quotations";
import { pageNumber } from "@/shared/validations/quotation";
import { QuoteBoard } from "@/frontend/components/quote-board";
import { requireArtisan } from "../guard";
import { canFulfil, canTakeOrders } from "@/shared/lib/workshop-access";
export const metadata = { title: "Yêu cầu báo giá" };
export default async function QuotesPage({
  searchParams,
}: PageProps<"/dashboard/artisan/quotes">) {
  const user = await requireArtisan();
  if (!user.profile || !canFulfil(user.profile.approval))
    return (
      <section>
        <h1>Yêu cầu báo giá</h1>
        <p>Xưởng cần được duyệt và đang hoạt động để nhận yêu cầu báo giá.</p>
      </section>
    );
  const page = pageNumber.catch(1).parse((await searchParams).page);
  const result = await afterReleases(db, user, () =>
    listQuotes(db, user, page),
  );
  return (
    <section>
      <h1>Yêu cầu báo giá</h1>
      <p className="text-sm text-brand">
        Theo dõi yêu cầu gửi tới xưởng, chào giá và tiến độ thực hiện.
      </p>
      <QuoteBoard
        items={result.items}
        buyer={false}
        takesOrders={canTakeOrders(user.profile.approval)}
      />
      <nav aria-label="Trang báo giá" className="mt-5 flex flex-wrap gap-4">
        {page > 1 && <Link href={`?page=${page - 1}`}>← Trang trước</Link>}
        <span>Trang {page}</span>
        {result.hasNext && <Link href={`?page=${page + 1}`}>Trang sau →</Link>}
      </nav>
    </section>
  );
}

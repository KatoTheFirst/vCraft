import Link from "next/link";
import { db } from "@/backend/lib/db";
import { requireBuyer } from "../guard";
import { afterReleases } from "@/backend/services/escrow";
import { draftPrefill, listQuotes } from "@/backend/services/quotations";
import { pageNumber } from "@/shared/validations/quotation";
import { QuoteBoard } from "@/frontend/components/quote-board";
export const metadata = { title: "Yêu cầu báo giá" };
export default async function Quotes({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    id?: string;
    category?: string;
    product?: string;
    workshop?: string;
  }>;
}) {
  const user = await requireBuyer();
  const raw = await searchParams;
  const page = pageNumber.catch(1).parse(raw.page);
  const id = /^[A-Za-z0-9_-]{1,64}$/.test(raw.id ?? "") ? raw.id : undefined;
  const [result, prefill] = await Promise.all([
    afterReleases(db, user, () => listQuotes(db, user, page, { id })),
    draftPrefill(db, raw),
  ]);
  return (
    <>
      <h1>
        {user.role === "BUYER" ? "Yêu cầu báo giá" : "Yêu cầu gửi tới xưởng"}
      </h1>
      {id && <Link href="/dashboard/buyer/quotes">← Tất cả yêu cầu</Link>}
      <QuoteBoard
        // A link to another product or order starts the board afresh.
        key={JSON.stringify([id, raw.product, raw.workshop, raw.category])}
        items={result.items}
        buyer={user.role === "BUYER"}
        openId={id}
        prefill={prefill}
      />
      <nav aria-label="Trang báo giá">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {result.hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </>
  );
}

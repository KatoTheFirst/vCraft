import Link from "next/link";
import { db } from "@/lib/db";
import { requireBuyer } from "../guard";
import { listQuotes } from "@/services/quotations";
import { pageNumber } from "@/validations/quotation";
import { categories } from "@/lib/product-categories";
import { QuoteBoard } from "@/components/quote-board";
export default async function Quotes({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    id?: string;
    category?: string;
  }>;
}) {
  const user = await requireBuyer();
  const raw = await searchParams;
  const page = pageNumber.catch(1).parse(raw.page);
  const id = /^[A-Za-z0-9_-]{1,64}$/.test(raw.id ?? "") ? raw.id : undefined;
  const result = await listQuotes(db, user, page, { id });
  return (
    <>
      <h1>
        {user.role === "BUYER" ? "Yêu cầu báo giá" : "Yêu cầu gửi tới xưởng"}
      </h1>
      {id && <Link href="/dashboard/buyer/quotes">← Tất cả yêu cầu</Link>}
      <QuoteBoard
        key={id ?? "all"}
        items={result.items}
        buyer={user.role === "BUYER"}
        openId={id}
        newCategory={categories.find((c) => c === raw.category)}
      />
      <nav aria-label="Trang báo giá">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {result.hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </>
  );
}

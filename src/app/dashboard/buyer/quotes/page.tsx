import Link from "next/link";
import { db } from "@/lib/db";
import { requireBuyer } from "../guard";
import { listQuotes } from "@/services/quotations";
import { pageNumber } from "@/validations/quotation";
import { QuoteBoard } from "@/components/quote-board";
export default async function Quotes({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireBuyer();
  const page = pageNumber.catch(1).parse((await searchParams).page);
  const result = await listQuotes(db, user, page);
  const categories =
    user.role === "BUYER"
      ? await db.product.groupBy({
          by: ["category", "extraCategories"],
          where: { published: true, artisan: { approval: "APPROVED" } },
          orderBy: { category: "asc" },
        })
      : [];
  return (
    <>
      <h1>
        {user.role === "BUYER" ? "Yêu cầu báo giá" : "Yêu cầu gửi tới xưởng"}
      </h1>
      <QuoteBoard
        items={result.items}
        buyer={user.role === "BUYER"}
        categories={[
          ...new Set(
            categories.flatMap((c) => [c.category, ...c.extraCategories]),
          ),
        ].sort()}
      />
      <nav aria-label="Trang báo giá">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Trang trước</Link>}
        {result.hasNext && <Link href={"?page=" + (page + 1)}>Trang sau</Link>}
      </nav>
    </>
  );
}

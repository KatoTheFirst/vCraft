import Form from "next/form";
import Link from "next/link";
import { categories } from "@/lib/product-categories";
import { catalogQuery, catalogUrl } from "@/validations/catalog";
import { publicProducts } from "@/services/catalog";
import { SuggestInput } from "@/components/suggest-input";
import { ProductCard } from "@/components/product-card";
import { CatalogPagination } from "@/components/catalog-pagination";

export default async function ProductsPage({
  searchParams,
}: PageProps<"/products">) {
  const parsed = catalogQuery.safeParse(await searchParams);
  if (!parsed.success)
    return (
      <section className="rounded-xl bg-peach p-6">
        <h1>Bộ lọc không hợp lệ</h1>
        <p role="alert">
          Kiểm tra từ khóa, danh mục, mức giá và số trang. Giá từ không được lớn
          hơn giá đến.
        </p>
        <Link href="/products">Xóa bộ lọc</Link>
      </section>
    );
  const result = await publicProducts(parsed.data);
  const query = { ...parsed.data, page: result.page };
  return (
    <div className="bg-peach p-4 md:p-6">
      <h1 className="mt-0 font-sans text-xl text-brand">
        {query.q ? `Kết quả cho “${query.q}”` : "Sản phẩm"}
      </h1>
      <div className="grid items-start gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <Form
          key={catalogUrl(query)}
          action="/products"
          className="rounded-xl bg-white p-4"
        >
          <h2 className="mt-0 font-sans text-lg">Bộ lọc</h2>
          <label>
            Tìm kiếm
            <SuggestInput
              name="q"
              defaultValue={query.q}
              maxLength={120}
              placeholder="Sản phẩm, xưởng…"
            />
          </label>
          <details open className="border-b border-line py-3">
            <summary>Danh mục</summary>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="category"
                value=""
                defaultChecked={!query.category}
                className="w-auto!"
              />
              Tất cả sản phẩm
            </label>
            {categories.map((category) => (
              <label key={category} className="flex items-center gap-2 text-sm">
                <input
                  className="w-auto!"
                  type="radio"
                  name="category"
                  value={category}
                  defaultChecked={query.category === category}
                />
                {category}
              </label>
            ))}
          </details>
          <details open className="border-b border-line py-3">
            <summary>Mức giá</summary>
            <label>
              Từ (₫, mô phỏng)
              <input
                type="number"
                min="0"
                max="999999999999"
                step="1"
                name="min"
                placeholder="Từ (đ)"
                defaultValue={query.min}
              />
            </label>
            <label>
              Đến (₫, mô phỏng)
              <input
                type="number"
                min="0"
                max="999999999999"
                step="1"
                name="max"
                placeholder="Đến (đ)"
                defaultValue={query.max}
              />
            </label>
          </details>
          <label>
            Sắp xếp
            <select name="sort" defaultValue={query.sort}>
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="name-asc">Tên: A–Z</option>
              <option value="name-desc">Tên: Z–A</option>
              <option value="price-asc">Giá: thấp đến cao</option>
              <option value="price-desc">Giá: cao đến thấp</option>
            </select>
          </label>
          <button className="w-full bg-brand" type="submit">
            Áp dụng
          </button>
          <Link className="mt-3 block text-center text-sm" href="/products">
            Xóa bộ lọc
          </Link>
        </Form>
        <section aria-label="Kết quả tìm kiếm" className="min-w-0 space-y-4">
          <CatalogPagination total={result.total} query={query} />
          {result.items.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {result.items.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  returnTo={catalogUrl(query)}
                />
              ))}
            </div>
          ) : (
            <p role="status" className="rounded-xl bg-white p-6">
              Không tìm thấy sản phẩm phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.
            </p>
          )}
          <CatalogPagination total={result.total} query={query} />
        </section>
      </div>
    </div>
  );
}

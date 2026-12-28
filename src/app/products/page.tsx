import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { categories } from "@/shared/lib/product-categories";
import {
  catalogFields,
  catalogQuery,
  catalogUrl,
  PRICE_ORDER_MESSAGE,
  type CatalogQuery,
} from "@/shared/validations/catalog";
import {
  publicProducts,
  publicWorkshops,
  workshopName,
} from "@/backend/services/catalog";
import { SuggestInput } from "@/frontend/components/suggest-input";
import { ProductCard } from "@/frontend/components/product-card";
import { CatalogPagination } from "@/frontend/components/catalog-pagination";
import { MoneyInput } from "@/frontend/components/money-input";
import { NoImage } from "@/frontend/components/no-image";
import { Photo } from "@/frontend/components/photo";

const priceRanges = [
  { label: "Dưới 200.000", min: undefined, max: 199_999 },
  { label: "200.000–500.000", min: 200_000, max: 500_000 },
  { label: "500.000–1.000.000", min: 500_000, max: 1_000_000 },
  { label: "Trên 1.000.000", min: 1_000_001, max: undefined },
];
const chip = (active: boolean) =>
  "rounded-full border px-3 py-1.5 text-sm no-underline " +
  (active
    ? "border-brand bg-brand font-bold text-white!"
    : "border-clay bg-white text-brand hover:bg-peach");

function Filters({
  query,
  workshop,
  open,
}: {
  query: CatalogQuery;
  workshop: string;
  open: boolean;
}) {
  const at = (change: Partial<CatalogQuery>) =>
    catalogUrl({ ...query, ...change, page: 1 });
  const count = [
    query.q,
    query.category,
    query.workshop,
    query.min !== undefined || query.max !== undefined,
  ].filter(Boolean).length;
  return (
    // The key closes the panel again once a filter is applied.
    <div key={catalogUrl(query)}>
      {/* Below lg the form shows only while this is open. The form is a sibling,
          not a child, so a desktop shows it without script or an open panel. */}
      <details
        open={open}
        className="peer rounded-xl bg-white open:rounded-b-none lg:hidden"
      >
        <summary className="px-4 py-3 font-bold">
          Bộ lọc{count > 0 && ` (${count})`}
        </summary>
      </details>
      <Form
        action="/products"
        className="hidden rounded-xl bg-white p-4 peer-open:flow-root peer-open:rounded-t-none peer-open:pt-0 lg:peer-open:pt-4 lg:block"
      >
        <h2 className="mt-0 font-sans text-lg max-lg:hidden">Bộ lọc</h2>
        {query.view === "workshops" && (
          <input type="hidden" name="view" value="workshops" />
        )}
        {query.workshop && (
          <>
            <input type="hidden" name="workshop" value={query.workshop} />
            <p className="rounded-lg bg-peach p-2 text-sm">
              Xưởng: <strong>{workshop}</strong>{" "}
              <Link href={at({ workshop: "" })}>Bỏ chọn xưởng</Link>
            </p>
          </>
        )}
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
          {["", ...categories].map((category) => (
            <label key={category} className="flex items-center gap-2 text-sm">
              <input
                className="w-auto!"
                type="radio"
                name="category"
                value={category}
                defaultChecked={query.category === category}
              />
              {category || "Tất cả sản phẩm"}
            </label>
          ))}
        </details>
        <details open className="border-b border-line py-3">
          <summary>Mức giá (₫, mô phỏng)</summary>
          <ul className="m-0 my-2 flex list-none flex-wrap gap-2 p-0">
            {priceRanges.map(({ label, min, max }) => {
              const active = query.min === min && query.max === max;
              return (
                <li key={label}>
                  <Link
                    href={at(
                      active
                        ? { min: undefined, max: undefined }
                        : { min, max },
                    )}
                    aria-current={active ? "true" : undefined}
                    className={"inline-block " + chip(active)}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <label>
            Giá từ
            <MoneyInput name="min" placeholder="0" defaultValue={query.min} />
          </label>
          <label>
            Giá đến
            <MoneyInput
              name="max"
              placeholder="Không giới hạn"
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
    </div>
  );
}
function Layout({
  query,
  workshop = "",
  error,
  children,
}: {
  query: CatalogQuery;
  workshop?: string;
  error?: string;
  children: ReactNode;
}) {
  const views = [
    ["products", "Theo phân loại"],
    ["workshops", "Theo xưởng"],
  ] as const;
  return (
    <div className="bg-peach p-4 md:p-6">
      <h1 className="mt-0 text-xl text-brand">
        {query.q
          ? `Kết quả cho “${query.q}”`
          : workshop
            ? `Sản phẩm của ${workshop}`
            : "Sản phẩm"}
      </h1>
      <nav aria-label="Cách xem" className="mb-4 flex flex-wrap gap-2">
        {views.map(([view, label]) => (
          <Link
            key={view}
            href={catalogUrl({ ...query, view, workshop: "", page: 1 })}
            aria-current={query.view === view ? "page" : undefined}
            className={chip(query.view === view)}
          >
            {label}
          </Link>
        ))}
      </nav>
      {/* Above the filters: on a phone they come before the results. */}
      {error && (
        <p
          role="alert"
          className="mt-0 rounded-xl border-l-4 border-red-800 bg-white p-4 font-semibold text-red-800"
        >
          {error}
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <Filters query={query} workshop={workshop} open={!!error} />
        <section aria-label="Kết quả tìm kiếm" className="min-w-0 space-y-4">
          {children}
        </section>
      </div>
    </div>
  );
}
const Empty = ({ children }: { children: ReactNode }) => (
  <p role="status" className="rounded-xl bg-white p-6">
    {children}
  </p>
);
async function Workshops({ query }: { query: CatalogQuery }) {
  const items = await publicWorkshops(query);
  if (!items.length)
    return (
      <Empty>
        Không có xưởng nào có sản phẩm phù hợp. Hãy thử từ khóa hoặc bộ lọc
        khác.
      </Empty>
    );
  return (
    <>
      <p className="m-0 rounded-xl bg-white p-3 text-sm text-brand">
        {items.length} xưởng có sản phẩm phù hợp
      </p>
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((w) => (
          <li key={w.slug} className="overflow-hidden rounded-xl bg-white">
            {w.image ? (
              <Photo
                src={w.image}
                alt=""
                width={320}
                height={200}
                sizes="(min-width: 1280px) 260px, (min-width: 640px) 45vw, 90vw"
                className="aspect-[8/5] w-full object-cover"
              />
            ) : (
              <NoImage className="aspect-[8/5] w-full" />
            )}
            <div className="p-4">
              <h2 className="m-0 text-base break-words">{w.name}</h2>
              <p className="my-1 text-sm">{w.products} sản phẩm</p>
              <p className="mb-0 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link
                  className="font-bold"
                  href={catalogUrl({
                    ...query,
                    view: "products",
                    workshop: w.slug,
                    page: 1,
                  })}
                >
                  Xem sản phẩm
                </Link>
                <Link href={"/artisan/" + w.slug}>Trang xưởng</Link>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
export const metadata = { title: "Sản phẩm" };
export default async function ProductsPage({
  searchParams,
}: PageProps<"/products">) {
  const raw = await searchParams;
  const parsed = catalogQuery.safeParse(raw);
  if (!parsed.success) {
    // Only the price order is wrong: keep what was typed and say so.
    const kept = catalogFields.safeParse(raw);
    if (kept.success)
      return (
        <Layout
          query={kept.data}
          error={`${PRICE_ORDER_MESSAGE} Hãy sửa lại khoảng giá.`}
        >
          <Empty>Chưa lọc được sản phẩm vì khoảng giá chưa đúng.</Empty>
        </Layout>
      );
    return (
      <section className="rounded-xl bg-peach p-6">
        <h1>Bộ lọc không hợp lệ</h1>
        <p role="alert">Kiểm tra từ khóa, danh mục, mức giá và số trang.</p>
        <Link href="/products">Xóa bộ lọc</Link>
      </section>
    );
  }
  if (parsed.data.view === "workshops")
    return (
      <Layout query={{ ...parsed.data, workshop: "" }}>
        <Workshops query={{ ...parsed.data, workshop: "" }} />
      </Layout>
    );
  const [result, workshop] = await Promise.all([
    publicProducts(parsed.data),
    parsed.data.workshop ? workshopName(parsed.data.workshop) : null,
  ]);
  const query = { ...parsed.data, page: result.page };
  return (
    <Layout query={query} workshop={workshop?.name ?? query.workshop}>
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
        <Empty>
          Không tìm thấy sản phẩm phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.
        </Empty>
      )}
      <CatalogPagination total={result.total} query={query} />
    </Layout>
  );
}

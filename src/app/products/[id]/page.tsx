import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { db } from "@/lib/db";
import { publicProduct } from "@/services/visibility";
import { qrDataUrl, tracePath } from "@/services/qr";
import { currentUser } from "@/services/auth";
import { alternativeProducts, publicRelatedProducts } from "@/services/catalog";
import { Timeline, vnDate } from "@/components/timeline";
import { ProductGallery } from "@/components/product-gallery";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { QuoteLink } from "@/components/quote-link";
import { catalogQuery, catalogUrl } from "@/validations/catalog";

function returnLink(value: string | string[] | undefined) {
  if (typeof value !== "string" || !value.startsWith("/products?"))
    return "/products";
  const parsed = catalogQuery.safeParse(
    Object.fromEntries(new URLSearchParams(value.slice(10))),
  );
  return parsed.success ? catalogUrl(parsed.data) : "/products";
}
export default async function ProductPage({
  params,
  searchParams,
}: PageProps<"/products/[id]">) {
  const product = await publicProduct(db, (await params).id);
  if (!product) notFound();
  const [related, alternatives, user] = await Promise.all([
    publicRelatedProducts(product.id, product.artisan.slug, product.category),
    product.artisan.acceptingOrders
      ? []
      : alternativeProducts(product.category, product.artisan.slug),
    currentUser(),
  ]);
  // Only batches whose QR was issued are on show with their label.
  const labels = new Map(
    await Promise.all(
      product.batches
        .filter((b) => b.qrIssuedAt)
        .map(async (b) => [b.code, await qrDataUrl(b.code)] as const),
    ),
  );
  const back = returnLink((await searchParams).returnTo);
  return (
    <article className="space-y-6 bg-peach p-4 text-ink md:p-6">
      <Link
        href={back}
        className="block border-b border-clay pb-3 text-sm text-ink no-underline"
      >
        ← Quay lại trang sản phẩm
      </Link>
      <h1 className="text-center font-sans text-2xl text-brand md:text-3xl">
        {product.name}
      </h1>
      <ProductGallery
        key={product.id}
        images={product.images}
        name={product.name}
      />
      <section
        aria-label="Thông tin sản phẩm"
        className="grid gap-6 rounded-xl bg-white p-4 md:grid-cols-2 md:p-6"
      >
        <div>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="inline font-semibold">Tên sản phẩm: </dt>
              <dd className="inline">{product.name}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">Xưởng sản xuất: </dt>
              <dd className="inline">
                <Link href={`/artisan/${product.artisan.slug}`}>
                  {product.artisan.name}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold">Danh mục: </dt>
              <dd className="inline">{product.category}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">Ngày tạo: </dt>
              <dd className="inline">
                <time dateTime={product.createdAt.toISOString()}>
                  {vnDate(product.createdAt)}
                </time>
              </dd>
            </div>
          </dl>
          <p className="mb-0 text-2xl font-bold">
            Giá: {product.price.toLocaleString("vi-VN")}₫
            <span className="text-sm font-normal"> (mô phỏng)</span>
          </p>
        </div>
        <div className="grid content-center">
          {!product.artisan.acceptingOrders ? (
            <div className="text-center">
              <p className="m-0 font-bold">Xưởng hiện không nhận đơn</p>
              {alternatives.length > 0 && (
                <>
                  <p className="mb-1 text-sm">
                    Sản phẩm cùng phân loại của xưởng khác:
                  </p>
                  <ul className="m-0 list-none p-0 text-sm">
                    {alternatives.map((p) => (
                      <li key={p.id}>
                        <Link href={"/products/" + p.id}>{p.name}</Link> ·{" "}
                        {p.artisan.name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ) : (
            <QuoteLink role={user?.role} query={{ product: product.id }} />
          )}
        </div>
      </section>
      <section className="rounded-xl bg-white p-5 md:p-10">
        <h2 className="mt-0 text-center font-sans text-brand">
          Câu chuyện sản phẩm
        </h2>
        <p className="mx-auto max-w-2xl whitespace-pre-line leading-8 italic">
          {product.story || "Xưởng chưa cập nhật câu chuyện sản phẩm."}
        </p>
      </section>
      <section className="rounded-xl bg-white p-5 md:p-8">
        <h2 className="mt-0 font-sans text-brand">Nhật ký sản xuất theo lô</h2>
        {!product.batches.length && <p>Sản phẩm chưa có lô sản xuất.</p>}
        {product.batches.map((batch) => (
          <section
            key={batch.code}
            className="my-4 rounded-xl border border-clay/50 bg-peach/40 p-4 [&_h4]:text-brand"
          >
            <h3 className="mt-0 text-brand">Lô {batch.code}</h3>
            <p className="text-sm">{batch.quantity} sản phẩm</p>
            {labels.has(batch.code) && (
              <div className="mb-4 flex flex-wrap items-center gap-4 rounded-lg bg-white p-3">
                {labels.get(batch.code) && (
                  <Image
                    unoptimized
                    src={labels.get(batch.code)!}
                    alt={"Mã QR truy xuất lô " + batch.code}
                    width={128}
                    height={128}
                  />
                )}
                <p className="m-0 text-sm">
                  Quét mã trên sản phẩm để xem đúng lô này được làm ra thế nào.
                  <br />
                  <Link className="font-bold" href={tracePath(batch.code)}>
                    Xem trang truy xuất lô {batch.code}
                  </Link>
                </p>
              </div>
            )}
            <Timeline logs={batch.logs} heading="h4" />
          </section>
        ))}
      </section>
      <Related
        title={`Sản phẩm của xưởng ${product.artisan.name}`}
        items={related.manufacturer}
      />
      <Related title="Sản phẩm tương tự" items={related.similar} />
    </article>
  );
}
function Related({
  title,
  items,
}: {
  title: string;
  items: ProductCardData[];
}) {
  return (
    <section>
      <h2 className="border-b border-clay pb-3 font-sans text-brand">
        {title}
      </h2>
      {items.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p>Chưa có sản phẩm khác.</p>
      )}
    </section>
  );
}

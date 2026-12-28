import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { cache } from "react";
import type { Metadata } from "next";
import { db } from "@/backend/lib/db";
import { publicProduct } from "@/backend/services/visibility";
import { qrDataUrl, tracePath } from "@/backend/services/qr";
import { currentUser } from "@/backend/services/auth";
import {
  alternativeProducts,
  publicRelatedProducts,
} from "@/backend/services/catalog";
import { Timeline, vnDate } from "@/frontend/components/timeline";
import { Money } from "@/frontend/components/money";
import { Photo } from "@/frontend/components/photo";
import { ProductGallery } from "@/frontend/components/product-gallery";
import {
  ProductCard,
  type ProductCardData,
} from "@/frontend/components/product-card";
import { QuoteLink, quoteHref } from "@/frontend/components/quote-link";
import { BuyBox } from "@/frontend/components/retail/buy-box";
import { catalogQuery, catalogUrl } from "@/shared/validations/catalog";

// Stock photos of the sample products (prisma/sample-images.ts): not the
// workshop's own work, and the page says so.
const SAMPLE_PHOTOS = "/images/san-pham/";
function returnLink(value: string | string[] | undefined) {
  if (typeof value !== "string" || !value.startsWith("/products?"))
    return "/products";
  const parsed = catalogQuery.safeParse(
    Object.fromEntries(new URLSearchParams(value.slice(10))),
  );
  return parsed.success ? catalogUrl(parsed.data) : "/products";
}
// One query for both the tab title and the page.
const productOf = cache((id: string) => publicProduct(db, id));
export async function generateMetadata({
  params,
}: PageProps<"/products/[id]">): Promise<Metadata> {
  const product = await productOf((await params).id);
  return product ? { title: product.name } : {};
}
export default async function ProductPage({
  params,
  searchParams,
}: PageProps<"/products/[id]">) {
  const product = await productOf((await params).id);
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
      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="min-w-0">
          <ProductGallery
            key={product.id}
            images={product.images}
            name={product.name}
          />
          {product.images.some((src) => src.startsWith(SAMPLE_PHOTOS)) && (
            <p className="mt-2 mb-0 text-center text-sm">
              Ảnh minh họa ·{" "}
              <Link href="/credits" className="inline-block py-1">
                Nguồn ảnh
              </Link>
            </p>
          )}
        </div>
        <section
          aria-label="Thông tin sản phẩm"
          className="min-w-0 rounded-xl bg-white p-5 md:p-7"
        >
          <p className="m-0 text-sm font-bold text-link">{product.category}</p>
          <h1 className="mt-1 mb-3 text-3xl leading-tight text-brand lg:text-4xl">
            {product.name}
          </h1>
          <p className="m-0 text-3xl font-bold">
            <Money value={product.price} />
            <span className="text-sm font-normal"> (mô phỏng)</span>
          </p>
          <dl className="my-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-y border-line py-4 text-sm [&_dd]:m-0 [&_dt]:font-semibold">
            <dt>Xưởng làm ra</dt>
            <dd>
              <Link href={`/artisan/${product.artisan.slug}`}>
                {product.artisan.name}
              </Link>
            </dd>
            <dt>Làng nghề</dt>
            <dd>{product.artisan.village.name}</dd>
            {product.batches.length > 0 && (
              <>
                <dt>Lô gần nhất</dt>
                <dd>
                  <a href="#nhat-ky">{product.batches[0].code}</a>,{" "}
                  {product.batches[0].quantity} sản phẩm
                </dd>
              </>
            )}
            <dt>Đăng ngày</dt>
            <dd>
              <time dateTime={product.createdAt.toISOString()}>
                {vnDate(product.createdAt)}
              </time>
            </dd>
          </dl>
          {!product.artisan.acceptingOrders ? (
            <div>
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
            <>
              {(!user || user.role === "BUYER") && product.price > 0 && (
                <BuyBox
                  productId={product.id}
                  name={product.name}
                  userId={user?.id ?? null}
                  quoteHref={quoteHref(user?.role, { product: product.id })}
                />
              )}
              <QuoteLink role={user?.role} query={{ product: product.id }} />
            </>
          )}
        </section>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[2fr_1fr]">
        <section className="rounded-xl bg-white p-5 md:p-8">
          <h2 className="mt-0 text-brand">Câu chuyện sản phẩm</h2>
          <p className="m-0 max-w-[65ch] whitespace-pre-line text-lg leading-8">
            {product.story || "Xưởng chưa cập nhật câu chuyện sản phẩm."}
          </p>
        </section>
        <section className="overflow-hidden rounded-xl bg-white">
          {product.artisan.images[0] && (
            <Photo
              src={product.artisan.images[0]}
              alt={"Ảnh " + product.artisan.name}
              width={480}
              height={300}
              sizes="(min-width: 768px) 340px, 95vw"
              className="aspect-[8/5] h-auto w-full object-cover"
            />
          )}
          <div className="p-5">
            <h2 className="mt-0 mb-2 text-xl text-brand">
              {product.artisan.name}
            </h2>
            {product.artisan.story && (
              <p className="mt-0 line-clamp-4 text-sm">
                {product.artisan.story}
              </p>
            )}
            <Link
              className="font-bold"
              href={`/artisan/${product.artisan.slug}`}
            >
              Xem trang của xưởng
            </Link>
          </div>
        </section>
      </div>
      <section
        id="nhat-ky"
        className="scroll-mt-4 rounded-xl bg-white p-5 md:p-8"
      >
        <h2 className="mt-0 text-brand">Nhật ký sản xuất theo lô</h2>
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
        title={`Sản phẩm khác của ${product.artisan.name}`}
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
      <h2 className="border-b border-clay pb-3 text-brand">{title}</h2>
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

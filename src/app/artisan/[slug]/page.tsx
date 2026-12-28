import { cache } from "react";
import type { Metadata } from "next";
import { ArtisanMap } from "@/frontend/components/maps/artisan-map";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Photo } from "@/frontend/components/photo";
import Form from "next/form";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import {
  publicArtisan,
  publicArtisanProducts,
} from "@/backend/services/catalog";
import { ProductCard } from "@/frontend/components/product-card";
import {
  ArtisanFeaturedProducts,
  type ArtisanProduct,
} from "@/frontend/components/artisan-featured-products";
import { OpenInMaps } from "@/frontend/components/open-in-maps";
import { QuoteLink } from "@/frontend/components/quote-link";
import { currentUser } from "@/backend/services/auth";
import { categories } from "@/shared/lib/product-categories";
import { catalogQuery, PAGE_SIZE } from "@/shared/validations/catalog";

const heading = "border-t border-brand/60 pt-5 text-center text-2xl text-brand";
function ProductGrid({ products }: { products: ArtisanProduct[] }) {
  // Two, three or five in a row; a row that is not full stands in the middle.
  return (
    <div className="flex flex-wrap justify-center gap-3 *:w-[calc((100%-0.75rem)/2)] md:*:w-[calc((100%-1.5rem)/3)] lg:*:w-[calc((100%-3rem)/5)]">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
const artisanOf = cache(publicArtisan);
export async function generateMetadata({
  params,
}: PageProps<"/artisan/[slug]">): Promise<Metadata> {
  const workshop = await artisanOf((await params).slug);
  return workshop ? { title: workshop.name } : {};
}
export default async function Artisan({
  params,
  searchParams,
}: PageProps<"/artisan/[slug]">) {
  const { slug } = await params;
  const raw = await searchParams;
  const parsed = catalogQuery.safeParse({
    category: raw.category,
    page: raw.page,
  });
  const query = parsed.success ? parsed.data : catalogQuery.parse({});
  const [workshop, result, user] = await Promise.all([
    artisanOf(slug),
    publicArtisanProducts(slug, query.category, query.page),
    currentUser(),
  ]);
  if (!workshop) notFound();
  const latest = result.latest;
  const catalog = result.items;
  const base = `/artisan/${encodeURIComponent(slug)}`;
  const pageUrl = (page: number) =>
    `${base}?${new URLSearchParams({ category: query.category, page: String(page) })}#products`;
  return (
    <article data-artisan-page className="bg-white">
      <div className="relative h-56 md:h-120">
        <Image
          src="/images/bia_bat_trang.jpeg"
          alt="Ảnh bìa minh họa: khu bán gốm ở làng Bát Tràng"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>
      <div className="mx-auto max-w-[calc(var(--container-page)-6rem)] bg-peach px-4 pb-10 md:px-8">
        <header className="relative flex flex-col gap-4 pb-8 sm:flex-row sm:items-end sm:gap-7">
          <Image
            src="/images/gom_lang_nghe.jpeg"
            alt="Ảnh đại diện xưởng minh họa"
            width={180}
            height={180}
            className="-mt-12 aspect-square w-32 rounded-xl border-2 border-clay object-cover md:w-44"
          />
          <div>
            <h1 className="text-3xl text-brand">{workshop.name}</h1>
            <p className="text-sm">Làng nghề: {workshop.village.name}</p>
            <p className="text-sm">
              {workshop.isOpen
                ? "Đang mở cửa đón khách"
                : "Chưa mở cửa đón khách"}
            </p>
            {workshop.acceptingOrders ? (
              <QuoteLink role={user?.role} query={{ workshop: slug }} />
            ) : (
              <p className="text-sm font-bold">Xưởng hiện không nhận đơn</p>
            )}
          </div>
        </header>
        <section>
          <h2 className={heading}>Câu chuyện của chúng tôi</h2>
          <div className="overflow-hidden rounded-xl bg-white">
            <Photo
              src={workshop.images[0] || "/images/gom_lang_nghe.jpeg"}
              alt={
                workshop.images.length
                  ? "Không gian xưởng"
                  : "Không gian gốm minh họa"
              }
              width={1000}
              height={500}
              sizes="(min-width: 1280px) 1120px, 95vw"
              className="max-h-[28rem] w-full object-cover"
            />
            <div className="p-5 md:px-12">
              <p className="text-center leading-8 italic">
                {(
                  workshop.story ||
                  workshop.familyHistory ||
                  "Xưởng chưa cập nhật câu chuyện."
                ).slice(0, 180)}
              </p>
              <details className="group relative open:pb-12">
                <summary className="flex cursor-pointer list-none items-center justify-center gap-2 font-semibold text-brand group-open:absolute group-open:inset-x-0 group-open:bottom-0">
                  <ChevronDown
                    size={20}
                    className="group-open:rotate-180"
                    aria-hidden="true"
                  />
                  <span className="group-open:hidden">Xem thêm</span>
                  <span className="hidden group-open:inline">Thu gọn</span>
                </summary>
                <h2 className="text-brand text-center">Lịch sử gia đình</h2>
                <p className="whitespace-pre-line leading-8 text-center">
                  {workshop.familyHistory ||
                    "Xưởng chưa cập nhật lịch sử gia đình."}
                </p>
                <h2 className="text-brand text-center">Câu chuyện làm nghề</h2>
                <p className="whitespace-pre-line leading-8 text-center">
                  {workshop.story || "Xưởng chưa cập nhật câu chuyện làm nghề."}
                </p>
                {workshop.images.length > 1 && (
                  // Centred under the centred text, whatever the count.
                  <div className="flex flex-wrap justify-center gap-3">
                    {workshop.images.slice(1).map((url, i) => (
                      <a
                        key={url}
                        href={url}
                        className={`w-full ${workshop.images.length === 2 ? "sm:max-w-lg" : workshop.images.length === 4 ? "sm:w-[calc((100%-1.5rem)/3)]" : "sm:w-[calc((100%-0.75rem)/2)]"}`}
                      >
                        <Photo
                          src={url}
                          alt={`Hình ảnh xưởng ${i + 2}`}
                          width={400}
                          height={300}
                          sizes="(min-width: 640px) 510px, 90vw"
                          className="aspect-[4/3] h-auto w-full rounded-lg object-cover"
                        />
                      </a>
                    ))}
                  </div>
                )}
                <h2 className="text-brand text-center">
                  Chứng nhận chất lượng
                </h2>
                {workshop.certificates.length ? (
                  <div className="mx-auto flex w-3/4 flex-col gap-6">
                    {workshop.certificates.map((url, i) => (
                      <a key={url} href={url} className="block w-full">
                        <Photo
                          src={url}
                          alt={`Chứng nhận ${i + 1} — xem ảnh đầy đủ`}
                          width={900}
                          height={660}
                          sizes="(min-width: 1280px) 770px, 70vw"
                          className="h-auto w-full rounded-lg object-contain"
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-clay bg-peach p-6 text-center">
                    Xưởng chưa cung cấp chứng nhận.
                  </p>
                )}
              </details>
            </div>
          </div>
        </section>
        <section className="mt-8">
          <h2 className={heading}>Tác phẩm nổi bật</h2>
          {latest.length ? (
            <ArtisanFeaturedProducts products={latest} />
          ) : (
            <p role="status" className="rounded-xl bg-white p-5">
              Xưởng chưa đăng sản phẩm.
            </p>
          )}
        </section>
        <section className="mt-8">
          <h2 className={heading}>Bản đồ</h2>
          <ArtisanMap
            artisans={[
              {
                id: slug,
                slug,
                name: workshop.name,
                village: workshop.village,
                latitude: workshop.latitude,
                longitude: workshop.longitude,
                isOpen: workshop.isOpen,
                image: workshop.images[0],
              },
            ]}
            selected={slug}
            showDirections
          />
          <p className="mb-0 text-center">
            <OpenInMaps
              latitude={workshop.latitude}
              longitude={workshop.longitude}
            />
          </p>
        </section>
        <section className="mt-8">
          <h2 className={heading}>Sản phẩm mới</h2>
          {latest.length ? (
            <ProductGrid products={latest.slice(0, 5)} />
          ) : (
            <p role="status" className="rounded-xl bg-white p-5">
              Chưa có sản phẩm mới.
            </p>
          )}
        </section>
        <section id="products" className="mt-8">
          <h2 className={heading}>Danh mục sản phẩm</h2>
          {!parsed.success && (
            <p role="alert">
              Bộ lọc không hợp lệ. Đang hiển thị tất cả sản phẩm.
            </p>
          )}
          <Form
            action={`${base}#products`}
            className="mb-5 flex max-w-none items-stretch justify-between gap-3"
            key={query.category}
          >
            <select
              name="category"
              aria-label="Danh mục"
              defaultValue={query.category}
              className="min-w-0 max-w-sm"
            >
              <option value="">Tất cả sản phẩm</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
            <button type="submit" className="shrink-0 whitespace-nowrap">
              Lọc sản phẩm
            </button>
          </Form>
          {catalog.length ? (
            <ProductGrid products={catalog} />
          ) : (
            <p role="status" className="rounded-xl bg-white p-5">
              Chưa có sản phẩm trong danh mục này.
            </p>
          )}
          {result.total > 0 && (
            <nav
              aria-label="Phân trang sản phẩm của xưởng"
              className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4"
            >
              <span className="text-sm">
                {(result.page - 1) * PAGE_SIZE + 1}–
                {Math.min(result.page * PAGE_SIZE, result.total)} /{" "}
                {result.total} sản phẩm
              </span>
              <div className="flex gap-4">
                {result.page > 1 && (
                  <Link href={pageUrl(result.page - 1)}>Trang trước</Link>
                )}
                {result.page * PAGE_SIZE < result.total && (
                  <Link href={pageUrl(result.page + 1)}>Trang sau</Link>
                )}
              </div>
            </nav>
          )}
        </section>
      </div>
    </article>
  );
}

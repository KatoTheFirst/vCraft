import { ArtisanMap } from "@/components/maps/artisan-map";
import { publicMapArtisans } from "@/services/maps";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { publicArtisan, publicArtisanProducts } from "@/services/catalog";
import { ProductCard } from "@/components/product-card";
import {
  ArtisanFeaturedProducts,
  type ArtisanProduct,
} from "@/components/artisan-featured-products";
import { categories } from "@/lib/product-categories";
import { catalogQuery, PAGE_SIZE } from "@/validations/catalog";

const mockProducts: ArtisanProduct[] = Array.from({ length: 5 }, (_, i) => ({
  id: `sample-${i}`,
  name: "Bình gốm Bát Tràng",
  price: "100000",
  images: ["/images/binh_bat_trang.jpeg"],
  story: "Sản phẩm minh họa cho không gian trưng bày của xưởng.",
  mock: true,
}));
const heading =
  "border-t border-brand/60 pt-5 text-center font-sans text-2xl text-brand";
function ProductGrid({ products }: { products: ArtisanProduct[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {products.map((product) =>
        product.mock ? (
          <article key={product.id} className="rounded-xl bg-white p-3">
            <Image
              src={product.images[0]}
              alt={product.name}
              width={260}
              height={260}
              className="aspect-square w-full rounded-lg object-cover"
            />
            <h3 className="text-sm font-normal">{product.name}</h3>
            <p className="text-brand">100.000₫</p>
            <p className="text-xs text-brand">Sản phẩm minh họa</p>
          </article>
        ) : (
          <ProductCard key={product.id} product={product} />
        ),
      )}
    </div>
  );
}
export default async function Artisan({
  params,
  searchParams,
}: PageProps<"/artisan/[slug]">) {
  const { slug } = await params;
  const workshop = await publicArtisan(slug);
  if (!workshop) notFound();
  const mapArtisans = await publicMapArtisans(slug);
  const raw = await searchParams;
  const parsed = catalogQuery.safeParse({
    category: raw.category,
    page: raw.page,
  });
  const query = parsed.success ? parsed.data : catalogQuery.parse({});
  const result = await publicArtisanProducts(slug, query.category, query.page);
  const latest = result.latest.length ? result.latest : mockProducts;
  const catalog = result.latest.length
    ? result.items
    : query.category
      ? []
      : mockProducts;
  const base = `/artisan/${encodeURIComponent(slug)}`;
  const pageUrl = (page: number) =>
    `${base}?${new URLSearchParams({ category: query.category, page: String(page) })}#products`;
  return (
    <article data-artisan-page className="bg-white">
      <div className="relative h-56 md:h-120">
        <Image
          src="/images/bao_tang_bat_trang.jpeg"
          alt="Ảnh bìa minh họa — Bảo tàng gốm Bát Tràng"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>
      <div className="mx-auto max-w-[64rem] bg-peach px-4 pb-10 md:px-8">
        <header className="relative flex flex-col gap-4 pb-8 sm:flex-row sm:items-end sm:gap-7">
          <Image
            src="/images/gom_bat_trang.jpeg"
            alt="Ảnh đại diện xưởng minh họa"
            width={180}
            height={180}
            className="-mt-12 aspect-square w-32 rounded-xl border-2 border-clay object-cover md:w-44"
          />
          <div>
            <h1 className="font-sans text-3xl text-brand">{workshop.name}</h1>
            <p className="text-sm">Làng nghề: {workshop.village.name}</p>
            <p className="text-sm">
              {workshop.isOpen
                ? "Đang mở cửa đón khách"
                : "Chưa mở cửa đón khách"}
            </p>
            <p className="text-xs italic text-brand">
              Liên hệ minh họa: Địa chỉ xưởng tại Bát Tràng · 0123 456 789 ·
              xuong@example.com
            </p>
          </div>
        </header>
        <section>
          <h2 className={heading}>Câu chuyện của chúng tôi</h2>
          <div className="overflow-hidden rounded-xl bg-white">
            <Image
              src={workshop.images[0] || "/images/gom_bat_trang.jpeg"}
              alt={
                workshop.images.length
                  ? "Không gian xưởng"
                  : "Không gian gốm minh họa"
              }
              width={1000}
              height={500}
              unoptimized
              className="max-h-[28rem] w-full object-cover"
            />
            <div className="p-5 md:px-12">
              <p className="text-center leading-8 italic">
                {(
                  workshop.story ||
                  workshop.familyHistory ||
                  "Khám phá những câu chuyện và nét đẹp của nghề gốm truyền thống. (Nội dung minh họa)"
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
                    "Nhiều thế hệ cùng gìn giữ và truyền lại tình yêu với đất và gốm. (Nội dung minh họa)"}
                </p>
                <h2 className="text-brand text-center">Câu chuyện làm nghề</h2>
                <p className="whitespace-pre-line leading-8 text-center">
                  {workshop.story ||
                    "Từ tạo hình đến nung men, mỗi công đoạn gửi gắm sự chăm chút của người thợ. (Nội dung minh họa)"}
                </p>
                {workshop.images.length > 1 && (
                  <div className="grid grid-cols-2 gap-3">
                    {workshop.images.slice(1).map((url, i) => (
                      <a key={url} href={url}>
                        <Image
                          src={url}
                          alt={`Hình ảnh xưởng ${i + 2}`}
                          width={400}
                          height={300}
                          unoptimized
                          className="w-full rounded-lg"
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
                        <Image
                          src={url}
                          alt={`Chứng nhận ${i + 1} — xem ảnh đầy đủ`}
                          width={900}
                          height={660}
                          unoptimized
                          className="h-auto w-full rounded-lg object-contain"
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-clay bg-peach p-6 text-center">
                    Vị trí chứng nhận minh họa — chưa có chứng nhận được cung
                    cấp.
                  </p>
                )}
              </details>
            </div>
          </div>
        </section>
        <section className="mt-8">
          <h2 className={heading}>Tác phẩm nổi bật</h2>
          <ArtisanFeaturedProducts products={latest} />
        </section>
        <section className="mt-8">
          <h2 className={heading}>Bản đồ</h2>
          <ArtisanMap artisans={mapArtisans} selected={slug} showDirections />
        </section>
        <section className="mt-8">
          <h2 className={heading}>Sản phẩm mới</h2>
          <ProductGrid products={latest.slice(0, 5)} />
        </section>
        <section id="products" className="mt-8 scroll-mt-28">
          <h2 className={heading}>Danh mục sản phẩm</h2>
          {!parsed.success && (
            <p role="alert">
              Bộ lọc không hợp lệ. Đang hiển thị tất cả sản phẩm.
            </p>
          )}
          <form
            action={`${base}#products`}
            className="mb-5 flex flex-row items-center-safe gap-3 w-full"
            key={query.category}
          >
            <label className="grow">
              Danh mục
              <select name="category" defaultValue={query.category}>
                <option value="">Tất cả sản phẩm</option>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <div className="grow"></div>
            <button type="submit">Lọc sản phẩm</button>
          </form>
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

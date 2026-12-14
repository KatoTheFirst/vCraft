import Image from "next/image";
import Link from "next/link";

import type { ProductCardData } from "./product-card";
import { NoImage } from "./no-image";
import EmblaCarousel from "./embla/embla-carousel-slides";

export type ArtisanProduct = ProductCardData & {
  story: string | null;
  mock?: boolean;
};
function ArtisanFeaturedProductPanel({
  product,
  slideIndex,
}: {
  product: ArtisanProduct;
  slideIndex: number;
}) {
  if (!product) return null;
  return (
    <div className="p-4">
      <div className="flex w-full h-112 flex-col shrink-0 gap-4 p-4 md:flex-row md:p-6 rounded-xl border-4 border-clay shadow-brand shadow-xl">
        <div className="relative min-h-0 w-full overflow-hidden rounded-lg bg-peach/20 aspect-2/3  md:min-h-40 md:w-xs">
          {product.images[0] ? (
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              sizes="(min-width: 768px) 550px, 90vw"
              className="object-cover"
            />
          ) : (
            <NoImage className="absolute inset-0" />
          )}
        </div>
        <div className="flex min-w-0 flex-col items-center md:items-start">
          <h3 className="font-sans line-clamp-3 text-2xl text-brand text-center">
            {product.name}
          </h3>
          <p className="whitespace-pre-line line-clamp-6 leading-8 italic text-center md:text-left">
            {product.story ||
              "Một tác phẩm gốm thủ công mang nét đẹp truyền thống. (Nội dung minh họa)"}
          </p>
          {product.mock ? (
            <p className="mt-auto text-sm text-brand text-center md:text-left">
              Sản phẩm minh họa
            </p>
          ) : (
            <Link
              className="mt-auto pt-6 text-brand text-center md:text-left"
              href={`/products/${product.id}`}
            >
              Xem thêm về sản phẩm
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function ArtisanFeaturedProducts({
  products,
}: {
  products: ArtisanProduct[];
}) {
  if (!products) return null;
  return (
    <div
      className="rounded-2xl bg-white p-4 md:p-8"
      role="region"
      aria-roledescription="băng chuyền"
      aria-label="Tác phẩm nổi bật"
    >
      <EmblaCarousel
        slides={products.map((product, slideIndex) => (
          <ArtisanFeaturedProductPanel
            product={product}
            slideIndex={slideIndex}
            key={product.id}
          />
        ))}
        options={{ loop: true }}
      />
    </div>
  );
}

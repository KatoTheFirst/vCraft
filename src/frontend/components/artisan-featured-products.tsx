import Link from "next/link";

import type { ProductCardData } from "./product-card";
import { NoImage } from "./no-image";
import { Photo } from "./photo";
import EmblaCarousel from "./embla/embla-carousel-slides";

export type ArtisanProduct = ProductCardData & {
  story: string | null;
};
function ArtisanFeaturedProductPanel({ product }: { product: ArtisanProduct }) {
  if (!product) return null;
  return (
    <div className="p-4">
      <div className="flex h-128 w-full flex-col shrink-0 gap-4 p-4 md:h-112 md:flex-row md:p-6 rounded-xl border-4 border-clay shadow-brand shadow-xl">
        <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-lg bg-peach/20 md:h-auto md:w-2/5">
          {product.images[0] ? (
            <Photo
              src={product.images[0]}
              alt={product.name}
              fill
              sizes="(min-width: 768px) 40vw, 90vw"
              className="object-cover"
            />
          ) : (
            <NoImage className="absolute inset-0" />
          )}
        </div>
        <div className="flex min-w-0 flex-col items-center md:items-start">
          <h3 className="line-clamp-3 text-2xl text-brand text-center">
            {product.name}
          </h3>
          <p className="whitespace-pre-line line-clamp-3 leading-7 italic md:line-clamp-6 md:leading-8 text-center md:text-left">
            {product.story || "Xưởng chưa cập nhật câu chuyện sản phẩm."}
          </p>
          <Link
            className="mt-auto pt-6 text-brand text-center md:text-left"
            href={`/products/${product.id}`}
          >
            Xem thêm về sản phẩm
          </Link>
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
        slides={products.map((product) => (
          <ArtisanFeaturedProductPanel product={product} key={product.id} />
        ))}
        options={{ loop: true }}
      />
    </div>
  );
}

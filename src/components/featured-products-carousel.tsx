"use client";
import Image from "next/image";
import Link from "next/link";
import { NoImage } from "./no-image";
import EmblaCarousel from "./embla/embla-carousel-slides";

type Product = { id: string; name: string; category: string; images: string[] };

function ProductCard({ product, index }: { product: Product; index: number }) {
  return (
    <article className="flex h-112 w-full flex-col items-center rounded-xl border-4 border-clay bg-[#fffaf8] text-center shadow-md shadow-brand">
      <div className="shrink-0 p-1">
        {product.images[0] ? (
          <Image
            src={product.images[0]}
            alt={product.name}
            width={260}
            height={260}
            unoptimized
            draggable={false}
            className="h-60 w-48 rounded-lg object-cover"
          />
        ) : (
          <NoImage className="h-60 w-48" />
        )}
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col p-3">
        <div className="min-h-0 overflow-y-auto">
          <p className="mt-0 text-xs font-bold uppercase text-[#9a6353]">
            {product.category}
          </p>
          <h3 className="mt-0 text-base wrap-anywhere text-ink">
            {product.name}
          </h3>
        </div>
        <Link
          href={`/products/${product.id}`}
          className="mt-auto block shrink-0 rounded bg-brand px-3 py-2 text-xs text-white no-underline"
        >
          Xem chi tiết
        </Link>
      </div>
    </article>
  );
}

export function FeaturedProductsCarousel({
  products,
}: {
  products: Product[];
}) {
  if (!products.length) return null;
  return (
    <section
      aria-label="Sản phẩm tiêu biểu"
      aria-roledescription="băng chuyền"
      className="featured-products-carousel mx-auto mt-8 max-w-4xl min-w-0 px-2"
    >
      <EmblaCarousel
        slides={products.map((product, index) => (
          <ProductCard key={product.id} product={product} index={index} />
        ))}
        options={{ align: "center", containScroll: false, loop: true }}
      />
    </section>
  );
}

"use client";
import Link from "next/link";
import { NoImage } from "./no-image";
import { Photo } from "./photo";
import { useState, type CSSProperties } from "react";
import type { EmblaCarouselType } from "embla-carousel";
import Autoplay from "embla-carousel-autoplay";
import { CarouselArrows } from "./carousel-controls";
import EmblaCarousel from "./embla/embla-carousel-slides";

type Product = { id: string; name: string; category: string; images: string[] };

function ProductCard({ product }: { product: Product }) {
  return (
    <article className="flex h-112 w-full flex-col items-center rounded-xl border-4 border-clay bg-[#fffaf8] text-center shadow-md shadow-brand">
      <div className="w-full shrink-0 p-1">
        {product.images[0] ? (
          <Photo
            src={product.images[0]}
            alt={product.name}
            width={260}
            height={260}
            sizes="256px"
            draggable={false}
            className="h-60 w-full rounded-lg object-cover"
          />
        ) : (
          <NoImage className="h-60 w-full" />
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
          className="mt-auto block shrink-0 rounded bg-brand px-3 py-3 text-xs text-white no-underline"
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
  const [api, setApi] = useState<EmblaCarouselType>();
  // Pauses under the mouse or while something inside has focus; never moves on
  // its own for people who asked for less motion.
  const [plugins] = useState(() => [
    Autoplay({
      delay: 4000,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
      stopOnFocusIn: true,
      rootNode: (root) => root.closest("section"),
      breakpoints: { "(prefers-reduced-motion: reduce)": { active: false } },
    }),
  ]);
  if (!products.length) return null;
  return (
    <section
      aria-label="Sản phẩm tiêu biểu"
      aria-roledescription="băng chuyền"
      className="featured-products-carousel relative left-1/2 mt-8 w-screen max-w-[120rem] -translate-x-1/2 [&>button]:px-2! [&>button]:py-4! [&>button]:first-of-type:left-2! [&>button]:last-of-type:right-2!"
    >
      <EmblaCarousel
        slides={products.map((product, i) => (
          <div
            key={product.id}
            className="rise"
            // The row loops: the last products stand left of the first one.
            style={{ "--i": Math.min(i, products.length - i) } as CSSProperties}
          >
            <ProductCard product={product} />
          </div>
        ))}
        // Always stops on whole cards, so that no card is cut at the sides.
        options={{ align: "start", loop: true }}
        plugins={plugins}
        onApi={setApi}
      />
      <CarouselArrows api={api} />
    </section>
  );
}

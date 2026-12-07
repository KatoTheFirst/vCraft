"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ProductCardData } from "./product-card";

export type ArtisanProduct = ProductCardData & {
  story: string | null;
  mock?: boolean;
};
export function ArtisanFeaturedProducts({
  products,
}: {
  products: ArtisanProduct[];
}) {
  const [index, setIndex] = useState(0);
  const product = products[index];
  if (!product) return null;
  return (
    <div
      className="rounded-2xl bg-white p-4 md:p-8"
      role="region"
      aria-roledescription="băng chuyền"
      aria-label="Tác phẩm nổi bật"
    >
      <div className="overflow-hidden rounded-xl border-4 border-clay">
        <div
          className="flex transition-transform duration-500 ease-in-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {products.map((product, slideIndex) => (
            <div
              key={product.id}
              className="grid w-full shrink-0 gap-4 p-4 md:grid-cols-[3fr_2fr] md:p-6"
              aria-hidden={slideIndex !== index}
              inert={slideIndex !== index}
            >
              <div className="relative min-h-0 overflow-hidden rounded-lg bg-peach/20 aspect-square md:aspect-square md:min-h-80">
                <Image
                  src={product.images[0] || "/images/binh_bat_trang.jpeg"}
                  alt={product.name}
                  fill
                  sizes="(min-width: 768px) 550px, 90vw"
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-col items-start">
                <h3 className="font-sans text-2xl text-brand text-center">
                  {product.name}
                </h3>
                <p className="whitespace-pre-line leading-8 italic text-center md:text-left">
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
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {index + 1} / {products.length}: {product.name}
      </p>
      {products.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            aria-label="Sản phẩm trước"
            onClick={() =>
              setIndex((index + products.length - 1) % products.length)
            }
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          {products.map((item, i) => (
            <button
              type="button"
              key={item.id}
              aria-label={`Xem sản phẩm ${i + 1}`}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
              className="grid size-8 place-items-center bg-transparent! p-0!"
            >
              <span
                className={`size-2 rounded-full ${index === i ? "bg-brand" : "bg-clay/40"}`}
              />
            </button>
          ))}
          <button
            type="button"
            aria-label="Sản phẩm tiếp theo"
            onClick={() => setIndex((index + 1) % products.length)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

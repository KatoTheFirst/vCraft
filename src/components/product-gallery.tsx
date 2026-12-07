"use client";
import Image from "next/image";
import { useRef, useState } from "react";

export function ProductGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const touchStart = useRef<number | null>(null);
  const move = (amount: number) =>
    setActive((current) => (current + amount + images.length) % images.length);
  if (!images.length)
    return (
      <div className="grid min-h-64 place-items-center rounded-xl bg-white text-brand">
        Sản phẩm chưa có hình ảnh.
      </div>
    );
  return (
    <section
      aria-label={`Hình ảnh ${name}`}
      aria-roledescription="băng chuyền"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0].clientX;
      }}
      onTouchEnd={(event) => {
        if (touchStart.current !== null) {
          const delta = event.changedTouches[0].clientX - touchStart.current;
          if (Math.abs(delta) > 50) move(delta > 0 ? -1 : 1);
        }
        touchStart.current = null;
      }}
      className="overflow-hidden rounded-xl bg-white p-3 [touch-action:pan-y]"
    >
      <div className="relative flex min-h-64 items-center justify-center overflow-hidden md:min-h-96">
        {images.map((src, index) => {
          // Circular distance positions real neighboring images without cloning slides.
          let offset = (index - active + images.length) % images.length;
          if (offset > images.length / 2) offset -= images.length;
          const position =
            offset === 0
              ? "relative z-20 w-full md:w-[44%]"
              : Math.abs(offset) === 1
                ? `absolute hidden w-[34%] scale-90 opacity-40 md:block ${offset < 0 ? "left-[3%]" : "right-[3%]"}`
                : "hidden";
          return (
            <div
              key={`${src}-${index}`}
              aria-hidden={offset !== 0}
              className={position}
            >
              <Image
                src={src}
                alt={offset === 0 ? `${name} – ảnh ${index + 1}` : ""}
                width={600}
                height={600}
                unoptimized
                className="aspect-square max-h-[28rem] w-full rounded-lg object-contain"
              />
            </div>
          );
        })}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Ảnh trước"
              className="absolute left-1 z-30 rounded-full bg-brand/90"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Ảnh tiếp theo"
              className="absolute right-1 z-30 rounded-full bg-brand/90"
            >
              →
            </button>
          </>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        Ảnh {active + 1} / {images.length}
      </p>
      {images.length > 1 && (
        <div className="mt-2 flex flex-wrap justify-center">
          {images.map((_, index) => (
            <button
              type="button"
              key={index}
              aria-label={`Xem ảnh ${index + 1}`}
              aria-pressed={active === index}
              onClick={() => setActive(index)}
              className="grid size-8 place-items-center bg-transparent p-0"
            >
              <span
                className={`size-2 rounded-full ${active === index ? "bg-brand" : "bg-clay/50"}`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

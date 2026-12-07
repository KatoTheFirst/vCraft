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
      <div className="relative min-h-[24rem] overflow-hidden md:min-h-[32rem]">
        {images.map((src, index) => {
          // Circular distance positions real neighboring images without cloning slides.
          let offset = (index - active + images.length) % images.length;
          if (offset > images.length / 2) offset -= images.length;
          let position: string;

          if (offset === 0) {
            position =
              "left-0 z-20 w-full scale-100 opacity-100 md:left-[28%] md:w-[44%]";
          } else if (Math.abs(offset) === 1) {
            position = `${offset < 0 ? "-left-full md:left-[3%]" : "left-full md:left-[63%]"} z-10 w-full scale-100 opacity-0 md:w-[34%] md:opacity-40`;
          } else {
            position = `${offset < 0 ? "-left-full md:-left-full" : "left-full md:left-full"} z-0 w-full scale-100 opacity-0`;
          }

          return (
            <div
              key={`${src}-${index}`}
              aria-hidden={offset !== 0}
              className={`absolute top-1/2 -translate-y-1/2 transition-[left,width,opacity,transform] duration-500 ease-in-out ${position}`}
            >
              <Image
                src={src}
                alt={offset === 0 ? `${name} – ảnh ${index + 1}` : ""}
                width={600}
                height={600}
                unoptimized
                className="aspect-square max-h-[30rem] w-full rounded-lg object-contain"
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
              className="absolute left-1 top-1/2 z-30 -translate-y-1/2 rounded-full bg-brand/90"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Ảnh tiếp theo"
              className="absolute right-1 top-1/2 z-30 -translate-y-1/2 rounded-full bg-brand/90"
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

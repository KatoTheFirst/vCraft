"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { EmblaCarouselType } from "embla-carousel";
import EmblaCarousel from "./embla/embla-carousel-slides";
import {
  ThumbnailButton,
  useThumbnailButton,
} from "./embla/embla-carousel-thumbnail";

export function ProductGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [mainApi, setMainApi] = useState<EmblaCarouselType>();
  const [thumbRef, thumbApi] = useEmblaCarousel({
    containScroll: "keepSnaps",
    dragFree: true,
  });
  const { selectedIndex: selected, onThumbnailButtonClick } =
    useThumbnailButton(mainApi);
  useEffect(() => {
    thumbApi?.scrollTo(selected);
  }, [thumbApi, selected]);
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
      className="min-w-0 rounded-xl bg-white p-3"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          if (event.key === "ArrowLeft") mainApi?.scrollPrev();
          else mainApi?.scrollNext();
        }
      }}
    >
      <div className="relative px-9">
        <EmblaCarousel
          options={{ loop: true }}
          onApi={setMainApi}
          showDots={false}
          singleSlideView
          className="min-w-0"
          viewportClassName="overflow-hidden touch-pan-y"
          containerClassName="flex"
          slideClassName="min-w-0 shrink-0 basis-full"
          innerClassName=""
          slides={images.map((src, i) => (
            <Image
              key={src + "-" + i}
              src={src}
              alt={name + " – ảnh " + (i + 1)}
              width={600}
              height={600}
              unoptimized
              draggable={false}
              className="mx-auto aspect-square max-h-[30rem] w-full rounded-lg object-contain"
            />
          ))}
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Ảnh trước"
              onClick={() => mainApi?.scrollPrev()}
              className="absolute left-0 top-1/2 -translate-y-1/2 p-1!"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              type="button"
              aria-label="Ảnh tiếp theo"
              onClick={() => mainApi?.scrollNext()}
              className="absolute right-0 top-1/2 -translate-y-1/2 p-1!"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        Ảnh {selected + 1} / {images.length}
      </p>
      {images.length > 1 && (
        <div
          ref={thumbRef}
          className="mt-4 overflow-hidden touch-pan-y"
          aria-label="Ảnh thu nhỏ"
        >
          <div className="flex gap-2 p-1">
            {images.map((src, i) => (
              <ThumbnailButton
                type="button"
                key={`${src}-${i}`}
                aria-label={`Xem ảnh ${i + 1}`}
                aria-pressed={selected === i}
                onClick={() => onThumbnailButtonClick(i)}
                className={`size-20 shrink-0 overflow-hidden rounded-lg border-2! bg-transparent! p-1! ${selected === i ? "border-brand opacity-100" : "border-transparent opacity-60"}`}
              >
                <Image
                  src={src}
                  alt=""
                  width={80}
                  height={80}
                  unoptimized
                  draggable={false}
                  className="h-full w-full rounded object-cover"
                />
              </ThumbnailButton>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

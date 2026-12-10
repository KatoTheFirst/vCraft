"use client";
import { useEffect, useState } from "react";
import type { EmblaCarouselType } from "embla-carousel";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function useCarouselSelection(api: EmblaCarouselType | undefined) {
  const [selected, setSelected] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);
  useEffect(() => {
    if (!api) return;
    const sync = () => {
      setSelected(api.selectedScrollSnap());
      setSnaps(api.scrollSnapList());
    };
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => api.reInit({ duration: media.matches ? 0 : 25 });
    api.on("select", sync).on("reInit", sync);
    motion();
    sync();
    media.addEventListener("change", motion);
    return () => {
      api.off("select", sync).off("reInit", sync);
      media.removeEventListener("change", motion);
    };
  }, [api]);
  return { selected, snaps };
}
export function CarouselDots({ api }: { api: EmblaCarouselType | undefined }) {
  const { selected, snaps } = useCarouselSelection(api);
  if (snaps.length < 2) return null;
  return (
    <div className="mt-3 flex flex-wrap justify-center">
      {snaps.map((_, i) => (
        <button
          type="button"
          key={i}
          aria-label={`Xem trang ${i + 1}`}
          aria-pressed={selected === i}
          onClick={() => api?.scrollTo(i)}
          className="grid size-8 place-items-center bg-transparent! p-0!"
        >
          <span
            className={`size-2 rounded-full ${selected === i ? "bg-brand" : "bg-clay/40"}`}
          />
        </button>
      ))}
    </div>
  );
}
export function CarouselArrows({
  api,
}: {
  api: EmblaCarouselType | undefined;
}) {
  const { snaps } = useCarouselSelection(api);
  if (snaps.length < 2) return null;
  return (
    <>
      <button
        type="button"
        aria-label="Trước"
        onClick={() => api?.scrollPrev()}
        className="absolute left-0 top-1/2 -translate-y-1/2 p-1!"
      >
        <ChevronLeft size={24} />
      </button>
      <button
        type="button"
        aria-label="Tiếp theo"
        onClick={() => api?.scrollNext()}
        className="absolute right-0 top-1/2 -translate-y-1/2 p-1!"
      >
        <ChevronRight size={24} />
      </button>
    </>
  );
}

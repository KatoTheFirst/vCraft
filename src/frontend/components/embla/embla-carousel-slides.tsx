"use client";
import { useEffect } from "react";
import type { ReactNode } from "react";
import type {
  EmblaOptionsType,
  EmblaCarouselType,
  EmblaPluginType,
} from "embla-carousel";
import useEmblaCarousel from "embla-carousel-react";
import { DotButton, useDotButton } from "./embla-carousel-dot-button";

type PropType = {
  slides: ReactNode[];
  options?: EmblaOptionsType;
  plugins?: EmblaPluginType[];
  onApi?: (api: EmblaCarouselType | undefined) => void;
  showDots?: boolean;
  className?: string;
  viewportClassName?: string;
  containerClassName?: string;
  slideClassName?: string;
  innerClassName?: string;
  singleSlideView?: boolean;
};
export default function EmblaCarousel({
  slides,
  options,
  plugins,
  onApi,
  showDots = true,
  className = "embla",
  viewportClassName = "embla__viewport",
  containerClassName = "embla__container pb-8",
  slideClassName = "embla__slide",
  innerClassName = "embla__slide__inner",
  singleSlideView = false,
}: PropType) {
  const [ref, api] = useEmblaCarousel(options, plugins);
  const { selectedIndex, scrollSnaps, onDotButtonClick } = useDotButton(api);
  useEffect(() => {
    onApi?.(api);
    return () => onApi?.(undefined);
  }, [api, onApi]);
  useEffect(() => {
    if (!api) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () =>
      api.reInit({ duration: media.matches ? 0 : (options?.duration ?? 25) });
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [api, options?.duration]);
  return (
    <div className={className}>
      <div ref={ref} className={viewportClassName}>
        <div className={containerClassName}>
          {slides.map((slide, index) => (
            <div
              key={index}
              className={slideClassName}
              aria-hidden={
                singleSlideView ? index !== selectedIndex : undefined
              }
              inert={singleSlideView && index !== selectedIndex}
            >
              <div className={innerClassName}>{slide}</div>
            </div>
          ))}
        </div>
      </div>
      {showDots && scrollSnaps.length > 1 && (
        <div className="embla__controls mt-2">
          <div className="embla__dots">
            {scrollSnaps.map((_, index) => (
              <DotButton
                key={index}
                aria-label={`Xem trang ${index + 1}`}
                aria-pressed={index === selectedIndex}
                onClick={() => onDotButtonClick(index)}
                className={`embla__dot${index === selectedIndex ? " embla__dot--selected" : ""}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

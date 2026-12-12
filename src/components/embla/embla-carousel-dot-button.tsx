"use client";
import { useCallback, useEffect, useState } from "react";
import type { ComponentPropsWithRef } from "react";
import type { EmblaCarouselType } from "embla-carousel";

export const useDotButton = (emblaApi: EmblaCarouselType | undefined) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);
  const onDotButtonClick = useCallback(
    (index: number) => emblaApi?.scrollTo(index),
    [emblaApi],
  );
  useEffect(() => {
    if (!emblaApi) return;
    const sync = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
      setScrollSnaps(emblaApi.scrollSnapList());
    };
    sync();
    emblaApi.on("reInit", sync).on("select", sync);
    return () => {
      emblaApi.off("reInit", sync).off("select", sync);
    };
  }, [emblaApi]);
  return { selectedIndex, scrollSnaps, onDotButtonClick };
};
export const DotButton = ({
  children,
  ...props
}: ComponentPropsWithRef<"button">) => (
  <button type="button" {...props}>
    {children}
  </button>
);

"use client";
import type { ComponentPropsWithRef } from "react";
import type { EmblaCarouselType } from "embla-carousel";
import { useDotButton } from "./embla-carousel-dot-button";

export const useThumbnailButton = (api: EmblaCarouselType | undefined) => {
  const { selectedIndex, scrollSnaps, onDotButtonClick } = useDotButton(api);
  return {
    selectedIndex,
    scrollSnaps,
    onThumbnailButtonClick: onDotButtonClick,
  };
};
export const ThumbnailButton = ({
  children,
  ...props
}: ComponentPropsWithRef<"button">) => (
  <button type="button" {...props}>
    {children}
  </button>
);

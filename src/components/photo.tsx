"use client";
import Image, { type ImageProps } from "next/image";
// Uploaded images come in three sizes, served by /media itself; static images
// go through the Next.js optimizer. Give `sizes` so the browser takes the
// smallest one that is sharp enough.
const uploaded = /^\/media\/[a-f0-9-]{36}\/web$/;
const size = (width: number) =>
  width <= 320 ? "thumb" : width <= 640 ? "card" : "web";
const loader = ({ src, width }: { src: string; width: number }) =>
  src.replace(/web$/, size(width));
export function Photo({ src, alt, ...props }: ImageProps & { src: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      {...props}
      loader={uploaded.test(src) ? loader : undefined}
    />
  );
}

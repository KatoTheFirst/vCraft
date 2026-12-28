import { ImageOff } from "lucide-react";

// One placeholder for every product without a photo (cards, carousels, galleries).
export function NoImage({ className = "" }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Chưa có hình ảnh"
      className={
        "grid place-items-center rounded-lg bg-peach text-brand " + className
      }
    >
      <span className="flex flex-col items-center gap-1 text-center text-xs">
        <ImageOff size={28} aria-hidden="true" />
        Chưa có ảnh
      </span>
    </div>
  );
}

import Link from "next/link";
import { Money } from "./money";
import { NoImage } from "./no-image";
import { Photo } from "./photo";

export type ProductCardData = {
  id: string;
  name: string;
  price: string;
  images: string[];
};
export function ProductCard({
  product,
  returnTo,
}: {
  product: ProductCardData;
  returnTo?: string;
}) {
  const href = `/products/${product.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`;
  return (
    <article className="flex min-w-0 flex-col rounded-xl bg-white p-3">
      {product.images[0] ? (
        <Photo
          src={product.images[0]}
          alt={product.name}
          width={260}
          height={260}
          sizes="(min-width: 768px) 220px, 45vw"
          className="aspect-square w-full rounded-lg object-cover"
        />
      ) : (
        <NoImage className="aspect-square w-full" />
      )}
      <h3 className="my-2 break-words text-sm font-normal">{product.name}</h3>
      <p className="mt-auto mb-2 text-lg text-brand max-sm:text-base">
        <Money value={product.price} />{" "}
        <span className="inline-block text-xs whitespace-nowrap">
          (mô phỏng)
        </span>
      </p>
      <Link
        href={href}
        className="rounded-lg bg-brand px-2 py-2.5 text-center text-sm text-white no-underline"
      >
        Xem thêm<span className="sr-only">: {product.name}</span>
      </Link>
    </article>
  );
}

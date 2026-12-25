import type { ReactNode } from "react";
// Names with their values, two in a row on a phone and four on a wide screen. A
// value too wide for its share of the row, such as a long amount, gets its own.
export function Facts({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <dl className={"my-3 flex flex-wrap gap-3 " + className}>{children}</dl>
  );
}
export function Fact({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <div className="grow basis-[calc(50%-0.375rem)] sm:basis-[calc(25%-0.5625rem)]">
      <dt className="text-xs text-[#6b5d52]">{name}</dt>
      <dd className="m-0 font-semibold">{children}</dd>
    </div>
  );
}

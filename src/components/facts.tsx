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
// One line each: the name on the left, its value on the right.
export const Rows = ({ children }: { children: ReactNode }) => (
  <dl className="my-2 max-w-xl">{children}</dl>
);
export function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-1.5">
      <dt className="shrink-0 text-[#6b5d52]">{name}</dt>
      <dd className="m-0 min-w-0 text-right font-semibold">{children}</dd>
    </div>
  );
}

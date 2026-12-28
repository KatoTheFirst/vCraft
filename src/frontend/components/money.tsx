import { formatVnd } from "@/shared/lib/format";
// An amount is never broken over two lines, not even before its ₫.
export function Money({ value }: { value: number | bigint | string }) {
  return <span className="whitespace-nowrap">{formatVnd(value)}</span>;
}
// Said once per page instead of after every amount.
export function MoneyNote() {
  return (
    <p className="m-0 text-sm">Mọi khoản tiền trong đơn đều là mô phỏng.</p>
  );
}

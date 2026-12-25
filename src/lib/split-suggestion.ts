// B35: fills the split form for the buyer. Pure: the buyer may change every
// number, and the server checks the result again.
export type Offer = {
  id: string;
  capacity: number;
  unitPrice: string;
  completionDate: string;
};
export type SplitOrder = "cheapest" | "fastest";
const byPrice = (a: Offer, b: Offer) => {
  const [x, y] = [BigInt(a.unitPrice), BigInt(b.unitPrice)];
  return x < y ? -1 : x > y ? 1 : 0;
};
const byDate = (a: Offer, b: Offer) =>
  Date.parse(a.completionDate) - Date.parse(b.completionDate);
// Takes everything the best offer has, then the next one, until the quantity is
// reached. With too little on offer the result simply stays short.
export function suggestSplit(
  offers: readonly Offer[],
  quantity: number,
  order: SplitOrder,
): Record<string, number> {
  const [first, second] =
    order === "cheapest" ? [byPrice, byDate] : [byDate, byPrice];
  let left = quantity;
  const shares: Record<string, number> = {};
  for (const offer of [...offers].sort((a, b) => first(a, b) || second(a, b))) {
    if (left <= 0) break;
    const take = Math.min(offer.capacity, left);
    if (take <= 0) continue;
    shares[offer.id] = take;
    left -= take;
  }
  return shares;
}

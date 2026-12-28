import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { destinations } from "@/lib/policy";
import { currentUser } from "@/services/auth";
import { CartView } from "@/components/retail/cart-view";
export const metadata = { title: "Giỏ hàng" };
export default async function CartPage({ searchParams }: PageProps<"/cart">) {
  const user = await currentUser();
  if (user && user.role !== "BUYER") redirect(destinations[user.role]);
  const account =
    user &&
    (await db.user.findUnique({
      where: { id: user.id },
      select: { name: true, phone: true },
    }));
  const { buy } = await searchParams;
  return (
    <CartView
      userId={user?.id ?? null}
      account={account}
      buy={typeof buy === "string" ? buy : undefined}
    />
  );
}

import { db } from "@/backend/lib/db";
import { readAccount } from "@/backend/services/account";
import { BuyerAccountForm } from "@/frontend/components/buyer-account-form";
import { LatestNews } from "@/frontend/components/latest-news";
import { requireBuyer } from "./guard";
export const metadata = { title: "Quản lý tài khoản" };
export default async function BuyerAccountPage() {
  return (
    <section>
      <h1>Quản lý tài khoản</h1>
      <BuyerAccountForm account={await readAccount(db, await requireBuyer())} />
      <LatestNews />
    </section>
  );
}

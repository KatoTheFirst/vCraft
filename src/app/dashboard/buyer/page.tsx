import { db } from "@/lib/db";
import { readAccount } from "@/services/account";
import { BuyerAccountForm } from "@/components/buyer-account-form";
import { requireBuyer } from "./guard";
export default async function BuyerAccountPage() {
  return (
    <section>
      <h1>Quản lý tài khoản</h1>
      <BuyerAccountForm account={await readAccount(db, await requireBuyer())} />
    </section>
  );
}

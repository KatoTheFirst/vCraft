import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account-form";
import { afterLogin } from "@/lib/policy";
import { returnPath } from "@/lib/return-path";
import { currentUser } from "@/services/auth";
export const metadata = { title: "Đăng ký" };
export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = returnPath((await searchParams).next);
  const user = await currentUser();
  if (user) redirect(afterLogin(user.role, next));
  return <AccountForm register next={next} />;
}

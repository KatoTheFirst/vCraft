import { redirect } from "next/navigation";
import { currentUser } from "@/backend/services/auth";
import { pageNumber } from "@/shared/validations/quotation";
import { canFulfil } from "@/shared/lib/workshop-access";
export default async function Quotes({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (
    user.role === "ADMIN" ||
    (user.role === "ARTISAN" &&
      !(user.profile && canFulfil(user.profile.approval)))
  )
    redirect("/dashboard");
  const page = pageNumber.catch(1).parse((await searchParams).page);
  redirect(
    `/dashboard/${user.role === "ARTISAN" ? "artisan" : "buyer"}/quotes?page=${page}`,
  );
}

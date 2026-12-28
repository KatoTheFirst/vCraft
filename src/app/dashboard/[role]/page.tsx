import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { currentUser } from "@/backend/services/auth";
import { destinations } from "@/backend/lib/policy";
export default async function Dashboard({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const { role } = await params;
  if (!["admin", "buyer", "artisan"].includes(role)) notFound();
  if (role !== user.role.toLowerCase()) redirect(destinations[user.role]);
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role === "ARTISAN") redirect("/dashboard/artisan");
  return (
    <section>
      <h1>Tài khoản khách hàng</h1>
      <p>{user.name}</p>
      <Link href="/dashboard/quotes">Quản lý yêu cầu báo giá</Link>
    </section>
  );
}

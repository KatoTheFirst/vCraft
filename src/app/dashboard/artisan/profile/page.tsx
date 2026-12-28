import { WorkshopForm } from "@/frontend/components/workshop-form";
import { ownProfile } from "@/backend/services/workshop";
import { requireArtisan, canManageWorkshop } from "../guard";
export const metadata = { title: "Hồ sơ xưởng" };
export default async function ProfilePage() {
  const user = await requireArtisan();
  if (!user.profile || !canManageWorkshop(user.profile))
    return (
      <section>
        <h1>Hồ sơ xưởng</h1>
        <p>
          Tài khoản chưa có quyền quản lý xưởng. Vui lòng liên hệ Ban quản lý để
          kiểm tra trạng thái hồ sơ.
        </p>
      </section>
    );
  return <WorkshopForm profile={await ownProfile(user.profile.id)} />;
}

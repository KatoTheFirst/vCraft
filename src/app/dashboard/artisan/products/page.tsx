import { ProductManager } from "@/frontend/components/product-manager";
import { ownProducts } from "@/backend/services/production";
import { db } from "@/backend/lib/db";
import { requireArtisan } from "../guard";
import { canFulfil, canTakeOrders } from "@/shared/lib/workshop-access";
export const metadata = { title: "Sản phẩm & nhật ký" };
export default async function ProductsPage() {
  const user = await requireArtisan();
  if (!user.profile || !canFulfil(user.profile.approval))
    return (
      <section>
        <h1>Sản phẩm &amp; nhật ký</h1>
        <p>
          Đăng sản phẩm và nhật ký sản xuất chỉ mở khi xưởng được duyệt và đang
          hoạt động.
        </p>
      </section>
    );
  return (
    <ProductManager
      products={await ownProducts(db, user.profile.id)}
      canCreate={canTakeOrders(user.profile.approval)}
    />
  );
}

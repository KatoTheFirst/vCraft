import { requireBuyer } from "../guard";
export default async function BuyerOrders() {
  await requireBuyer();
  return (
    <section>
      <h1>Đơn hàng</h1>
      <div className="rounded-xl border border-dashed border-clay bg-peach/30 p-6">
        <h2>Lịch sử mua hàng</h2>
        <p>
          Tính năng lịch sử mua hàng hiện chưa khả dụng. Đơn hàng sẽ được hiển
          thị tại đây khi tính năng được triển khai.
        </p>
      </div>
    </section>
  );
}

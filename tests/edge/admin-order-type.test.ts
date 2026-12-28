// The admin's order page names the order type, when the order has one.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  createRequest,
  days,
  newAdmin,
  newUser,
  prisma,
  skip,
} from "./helpers";

after(async () => {
  if (!skip) await prisma().$disconnect();
});

test("Loại đơn shows for a typed order only", { skip }, async () => {
  const buyer = await newUser("BUYER");
  const admin = await newAdmin();
  const shown = async (orderType: "CUSTOM" | null) => {
    const r = await createRequest(buyer.call, {
      category: "Đồ gia dụng",
      description: "Đơn xem loại",
      quantity: 30,
      orderType: orderType ?? "READY",
      budget: null,
      deadline: days(30),
    });
    assert.equal(r.status, 201, r.text);
    const { number } = await prisma().quoteRequest.update({
      where: { id: r.json.data.id },
      // Orders from before the field existed hold null.
      data: { state: "SENT_TO_ARTISANS", orderType },
    });
    const code = "VC-" + String(number).padStart(6, "0");
    const page = await admin.call("/admin/orders?q=" + code);
    assert.ok(page.text.includes(code), "the order is listed");
    return page.text;
  };
  const typed = await shown("CUSTOM");
  assert.ok(typed.includes("Loại đơn"));
  assert.ok(typed.includes("Làm theo yêu cầu hoặc in logo"));
  assert.ok(!(await shown(null)).includes("Loại đơn"));
});

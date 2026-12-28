import {
  Prisma,
  type Approval,
  type PrismaClient,
  type Role,
} from "@prisma/client";
import type { z } from "zod";
import { Problem } from "@/backend/lib/endpoint";
import { authorize } from "@/backend/lib/policy";
import {
  CART_MAX,
  retailCode,
  retailStateLabels,
  type CartProduct,
} from "@/shared/lib/retail";
import {
  canTakeOrders,
  canFulfil,
  takingApprovals,
} from "@/shared/lib/workshop-access";
import {
  checkout,
  productId,
  retailCommand,
} from "@/shared/validations/retail";
import { lockWorkshops } from "./escrow";
import { publicProductWhere } from "./visibility";

type Actor = {
  id: string;
  role: Role;
  profile: { id: string; approval: Approval } | null;
} | null;
const conflict = (message: string) => new Problem(409, message);
const PAGE_SIZE = 10;
const ADMIN_PAGE_SIZE = 20;

// What the cart shows. A product no longer public gives away nothing but its id.
export async function cartProducts(
  client: Pick<PrismaClient, "product">,
  wanted: string[],
): Promise<CartProduct[]> {
  const ids = [...new Set(wanted)]
    .filter((id) => productId.safeParse(id).success)
    .slice(0, CART_MAX);
  if (!ids.length) return [];
  const found = await client.product.findMany({
    where: { id: { in: ids }, ...publicProductWhere },
    select: {
      id: true,
      name: true,
      price: true,
      images: true,
      artisan: { select: { slug: true, name: true, approval: true } },
    },
  });
  return ids.map((id) => {
    const p = found.find((x) => x.id === id);
    if (!p) return { id, available: false };
    return {
      id,
      name: p.name,
      price: p.price.toFixed(0),
      image: p.images[0] ?? null,
      workshop: { slug: p.artisan.slug, name: p.artisan.name },
      available: p.price.gt(0) && canTakeOrders(p.artisan.approval),
    };
  });
}

const fields = {
  id: true,
  number: true,
  state: true,
  cancelReason: true,
  createdAt: true,
  recipientName: true,
  phone: true,
  address: true,
  note: true,
  artisan: { select: { slug: true, name: true } },
  items: {
    orderBy: { id: "asc" },
    select: { productId: true, name: true, unitPrice: true, quantity: true },
  },
} satisfies Prisma.RetailOrderSelect;
type Row = Prisma.RetailOrderGetPayload<{ select: typeof fields }>;
const totalOf = (items: Row["items"]) =>
  items
    .reduce(
      (sum, i) => sum + BigInt(i.unitPrice.toFixed(0)) * BigInt(i.quantity),
      BigInt(0),
    )
    .toString();
function shape({ number, artisan, items, createdAt, ...order }: Row) {
  return {
    ...order,
    code: retailCode(number),
    createdAt: createdAt.toISOString(),
    workshop: artisan,
    items: items.map((i) => ({ ...i, unitPrice: i.unitPrice.toFixed(0) })),
    total: totalOf(items),
  };
}
export type RetailOrderView = ReturnType<typeof shape>;

// The answer to a checkout code used before. Only the very same order, still
// alive, is a repeat; anything else must not read as "ordered".
function repeated(done: RetailOrderView[], cmd: z.infer<typeof checkout>) {
  const sent = cmd.items.map((i) => i.productId + "x" + i.quantity);
  const made = done.flatMap((o) =>
    o.items.map((i) => i.productId + "x" + i.quantity),
  );
  const codes = done.map((o) => o.code).join(", ");
  if (done.some((o) => o.state === "CANCELLED"))
    throw conflict(
      `Đơn của lần đặt trước (${codes}) đã hủy. Bấm xác nhận lần nữa để đặt đơn mới.`,
    );
  const same =
    sent.sort().join() === made.sort().join() &&
    done.every(
      (o) =>
        o.recipientName === cmd.recipientName &&
        o.phone === cmd.phone &&
        o.address === cmd.address &&
        (o.note ?? "") === cmd.note,
    );
  if (!same)
    throw conflict(
      `Lần đặt trước đã tạo đơn ${codes} với thông tin cũ. Xem ở Đơn mua lẻ; bấm xác nhận lần nữa nếu muốn đặt thêm.`,
    );
  return done;
}

// One order per workshop, all in one transaction. The same checkout code from
// the same buyer gives back what it already made.
export async function placeRetailOrder(
  client: PrismaClient,
  user: Actor,
  raw: unknown,
) {
  const buyer = authorize(user, "BUYER");
  const cmd = checkout.parse(raw);
  // The form was filled for one account; another tab may have signed in since.
  if (cmd.buyerId !== undefined && cmd.buyerId !== buyer.id)
    throw conflict("Tài khoản đang đăng nhập đã đổi. Hãy xem lại giỏ hàng.");
  const already = async (db: Pick<PrismaClient, "retailOrder">) =>
    (
      await db.retailOrder.findMany({
        where: { buyerId: buyer.id, requestKey: cmd.key },
        orderBy: { number: "asc" },
        select: fields,
      })
    ).map(shape);
  try {
    return await client.$transaction(async (tx) => {
      // One submission of a checkout at a time: a second press waits here,
      // then finds the orders of the first.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${buyer.id + cmd.key}))`;
      const done = await already(tx);
      if (done.length) return repeated(done, cmd);
      const ids = cmd.items.map((i) => i.productId);
      const owners = await tx.product.findMany({
        where: { id: { in: ids } },
        select: { artisanId: true },
      });
      // A workshop being locked or banned right now finishes first.
      await lockWorkshops(tx, [...new Set(owners.map((o) => o.artisanId))]);
      const products = await tx.product.findMany({
        where: {
          id: { in: ids },
          published: true,
          price: { gt: 0 },
          artisan: {
            approval: { in: takingApprovals },
            user: { role: "ARTISAN" },
          },
        },
        select: { id: true, name: true, price: true, artisanId: true },
      });
      if (products.length !== ids.length)
        throw conflict("Có sản phẩm không còn bán. Hãy xem lại giỏ hàng.");
      const lines = cmd.items.map((item) => {
        const product = products.find((p) => p.id === item.productId)!;
        if (product.price.toFixed(0) !== item.price)
          throw conflict(
            `Giá của "${product.name}" đã thay đổi. Hãy xem lại giỏ hàng.`,
          );
        return { ...product, quantity: item.quantity };
      });
      for (const artisanId of [...new Set(lines.map((l) => l.artisanId))])
        await tx.retailOrder.create({
          data: {
            buyerId: buyer.id,
            artisanId,
            requestKey: cmd.key,
            recipientName: cmd.recipientName,
            phone: cmd.phone,
            address: cmd.address,
            note: cmd.note || null,
            items: {
              create: lines
                .filter((l) => l.artisanId === artisanId)
                .map((l) => ({
                  productId: l.id,
                  name: l.name,
                  unitPrice: l.price,
                  quantity: l.quantity,
                })),
            },
          },
        });
      return already(tx);
    });
  } catch (error) {
    // Backstop of the unique constraint; another buyer's code is never read.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const made = await already(client);
      if (made.length) return repeated(made, cmd);
      throw conflict("Không đặt được hàng. Hãy tải lại trang.");
    }
    throw error;
  }
}

// The buyer's own orders, or those a workshop received.
export async function listRetailOrders(
  client: Pick<PrismaClient, "retailOrder">,
  user: Actor,
  page: number,
  id?: string,
) {
  const actor = authorize(
    user,
    user?.role === "ARTISAN" ? "ARTISAN" : "BUYER",
    canFulfil,
  );
  const rows = await client.retailOrder.findMany({
    where: {
      ...(actor.role === "ARTISAN"
        ? { artisanId: actor.profile!.id }
        : { buyerId: actor.id }),
      ...(id !== undefined && { id }),
    },
    orderBy: { number: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    select: fields,
  });
  return {
    hasNext: rows.length > PAGE_SIZE,
    items: rows.slice(0, PAGE_SIZE).map(shape),
  };
}

// The board's read-only view. Its own field list: nothing about delivery
// (recipient, phone, address, note) leaves the database here.
export async function adminRetailOrders(
  client: Pick<PrismaClient, "retailOrder">,
  user: Actor,
  { page, state }: { page: number; state?: keyof typeof retailStateLabels },
) {
  authorize(user, "ADMIN");
  const rows = await client.retailOrder.findMany({
    where: { state },
    orderBy: { number: "desc" },
    skip: (page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE + 1,
    select: {
      id: true,
      number: true,
      state: true,
      cancelReason: true,
      createdAt: true,
      buyer: { select: { name: true } },
      artisan: { select: { name: true } },
      items: fields.items,
    },
  });
  return {
    hasNext: rows.length > ADMIN_PAGE_SIZE,
    items: rows
      .slice(0, ADMIN_PAGE_SIZE)
      .map(({ number, items, ...order }) => ({
        ...order,
        code: retailCode(number),
        items: items.map((i) => ({ ...i, unitPrice: i.unitPrice.toFixed(0) })),
        total: totalOf(items),
      })),
  };
}

const steps = {
  cancel: { by: "BUYER", from: "PLACED", to: "CANCELLED" },
  receive: { by: "BUYER", from: "SHIPPING", to: "RECEIVED" },
  ship: { by: "ARTISAN", from: "PLACED", to: "SHIPPING" },
  reject: { by: "ARTISAN", from: "PLACED", to: "CANCELLED" },
} as const;
export async function changeRetailOrder(
  client: PrismaClient,
  user: Actor,
  id: string,
  raw: unknown,
) {
  const cmd = retailCommand.parse(raw);
  const step = steps[cmd.action];
  const actor = authorize(
    user,
    step.by,
    step.by === "ARTISAN" ? canFulfil : false,
  );
  const missing = () => new Problem(404, "Không tìm thấy đơn hàng.");
  if (!productId.safeParse(id).success) throw missing();
  return client.$transaction(async (tx) => {
    const order = await tx.retailOrder.findFirst({
      where: {
        id,
        ...(step.by === "BUYER"
          ? { buyerId: actor.id }
          : { artisanId: actor.profile!.id }),
      },
      select: { artisanId: true },
    });
    if (!order) throw missing();
    // Workshop first, then the order: the same lock order as everywhere else.
    await lockWorkshops(tx, [order.artisanId]);
    if (step.by === "ARTISAN") {
      const shop = await tx.artisanProfile.findUniqueOrThrow({
        where: { id: order.artisanId },
        select: { approval: true },
      });
      if (!canFulfil(shop.approval))
        throw new Problem(
          403,
          "Tài khoản chưa được phép thực hiện thao tác này.",
        );
    }
    await tx.$queryRaw`SELECT id FROM "RetailOrder" WHERE id=${id} FOR UPDATE`;
    const { state } = await tx.retailOrder.findUniqueOrThrow({
      where: { id },
      select: { state: true },
    });
    if (state !== step.from)
      throw conflict("Đơn đã đổi trạng thái. Hãy tải lại trang.");
    return tx.retailOrder.update({
      where: { id },
      data: {
        state: step.to,
        ...(cmd.action === "cancel" && { cancelReason: "Người mua hủy đơn" }),
        ...(cmd.action === "reject" && {
          cancelReason: "Xưởng từ chối: " + cmd.reason,
        }),
      },
      select: { id: true, state: true },
    });
  });
}

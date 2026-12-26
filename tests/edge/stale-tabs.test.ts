// Two tabs, or a tab left open: a later save never silently replaces an earlier
// one, and a session that ended can save nothing.
import test from "node:test";
import assert from "node:assert/strict";
import {
  client,
  days,
  listProduct,
  newUser,
  password,
  prisma,
  product,
  skip,
} from "./helpers";

test(
  "a second tab cannot overwrite a product or a journal step it has not seen",
  { skip },
  async () => {
    const { call } = await newUser("ARTISAN", "APPROVED");
    const id = (await listProduct(call, product())).json.data.id as string;
    const seen = (await prisma().product.findUniqueOrThrow({ where: { id } }))
      .updatedAt;
    const save = (story: string, version?: string) =>
      call("/api/v1/products/" + id, {
        method: "PUT",
        json: { ...product(), story, ...(version && { version }) },
      });
    const first = await save("Tab một", seen.toISOString());
    assert.equal(first.status, 200, first.text);
    const second = await save("Tab hai", seen.toISOString());
    assert.equal(second.status, 409, second.text);
    // The first tab goes on with what it got back.
    const again = await save("Tab một, lần hai", first.json.data.updatedAt);
    assert.equal(again.status, 200, again.text);
    // Both tabs pressing at once: exactly one wins.
    const now = again.json.data.updatedAt as string;
    const both = await Promise.all([save("A", now), save("B", now)]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
    // Callers that send no version keep working.
    assert.equal((await save("Không gửi version")).status, 200);

    const code = (
      await call(`/api/v1/products/${id}/batches`, {
        method: "POST",
        json: { quantity: 1 },
      })
    ).json.data.code as string;
    const step = { occurredAt: days(-3), title: "Tạo hình", images: [] };
    const log = (
      await call(`/api/v1/batches/${code}/logs`, {
        method: "POST",
        json: step,
      })
    ).json.data;
    const old = {
      occurredAt: log.occurredAt,
      title: log.title,
      images: log.images,
    };
    const edit = (title: string) =>
      call(`/api/v1/batches/${code}/logs/${log.id}`, {
        method: "PUT",
        json: { ...step, title, seen: old },
      });
    assert.equal((await edit("Phơi mộc")).status, 200);
    assert.equal((await edit("Vẽ men")).status, 409);
    const kept = await prisma().productionLog.findUniqueOrThrow({
      where: { id: log.id },
    });
    assert.equal(kept.title, "Phơi mộc");
  },
);

test(
  "after signing out, or changing the password, an open tab saves nothing",
  { skip },
  async () => {
    const shop = await newUser("ARTISAN", "APPROVED");
    const tab = client();
    tab.setCookie(shop.call.cookie());
    assert.equal(
      (await shop.call("/api/v1/auth/logout", { method: "POST", json: {} }))
        .status,
      200,
    );
    // The other tab still sends the old cookie.
    const late = await tab("/api/v1/products", {
      method: "POST",
      json: product(),
    });
    assert.equal(late.status, 401, late.text);

    const buyer = await newUser("BUYER");
    const other = client();
    await other("/api/v1/auth/login", {
      method: "POST",
      json: { email: buyer.email, password },
    });
    assert.equal((await other("/api/v1/quotes")).status, 200);
    const changed = await buyer.call("/api/v1/account/password", {
      method: "POST",
      json: {
        currentPassword: password,
        newPassword: password + "x1",
        confirmPassword: password + "x1",
      },
    });
    assert.equal(changed.status, 200, changed.text);
    assert.equal((await other("/api/v1/quotes")).status, 401);
  },
);

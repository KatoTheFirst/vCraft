// The home page's featured products follow the same visibility rule as the
// catalogue: a suspended or pending workshop's products never appear there.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { client, newUser, prisma, product, skip } from "./helpers";
test(
  "home page features only products of approved workshops",
  { skip },
  async () => {
    const marker = "Nổi bật " + randomUUID().slice(0, 8);
    const owner = await newUser("ARTISAN", "APPROVED");
    await owner.call("/api/v1/products", {
      method: "POST",
      json: product({ name: marker, published: true }),
    });
    const anon = client();
    assert.match((await anon("/")).text, new RegExp(marker), "approved");
    for (const approval of ["SUSPENDED", "PENDING"] as const) {
      await prisma().artisanProfile.update({
        where: { id: owner.profile!.id },
        data: { approval },
      });
      assert.doesNotMatch((await anon("/")).text, new RegExp(marker), approval);
    }
  },
);

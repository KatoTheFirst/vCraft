import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import {
  accountInfo,
  accountPassword,
} from "../src/shared/validations/account";
import { updateAccount, updatePassword } from "../src/backend/services/account";
const buyer = {
  id: "buyer-1",
  name: "Buyer",
  role: "BUYER" as const,
  profile: null,
};
test("account inputs reject invalid data and mass assignment", () => {
  assert.equal(
    accountInfo.safeParse({ name: "Buyer", phone: "bad" }).success,
    false,
  );
  assert.equal(
    accountInfo.safeParse({ name: "Buyer", phone: "0912345678", id: "other" })
      .success,
    false,
  );
  for (const newPassword of ["short", "abcdefghijkl"])
    assert.equal(
      accountPassword.safeParse({
        currentPassword: "old",
        newPassword,
        confirmPassword: newPassword,
      }).success,
      false,
    );
  assert.equal(
    accountPassword.safeParse({
      currentPassword: "old",
      newPassword: "Password1234",
      confirmPassword: "different",
    }).success,
    false,
  );
});
test("account updates require a buyer session and use its owner ID", async () => {
  let owner = "";
  const db = {
    user: {
      update: async ({ where }: { where: { id: string } }) => {
        owner = where.id;
        return {};
      },
    },
  } as unknown as Parameters<typeof updateAccount>[0];
  await assert.rejects(() => updateAccount(db, null, {}));
  await assert.rejects(() =>
    updateAccount(db, { ...buyer, role: "ADMIN" }, {}),
  );
  await updateAccount(db, buyer, { name: "Buyer", phone: "0912345678" });
  assert.equal(owner, buyer.id);
});
test("password change rejects wrong password and revokes sessions only after a guarded update", async () => {
  const oldHash = await bcrypt.hash("OldPassword123", 4);
  let changedHash = "",
    revoked = "",
    expectedHash = "",
    count = 1;
  const tx = {
    user: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; passwordHash: string };
        data: { passwordHash: string };
      }) => {
        assert.equal(where.id, buyer.id);
        expectedHash = where.passwordHash;
        changedHash = data.passwordHash;
        return { count };
      },
    },
    loginSession: {
      deleteMany: async ({ where }: { where: { userId: string } }) => {
        revoked = where.userId;
      },
    },
  };
  const db = {
    user: { findUniqueOrThrow: async () => ({ passwordHash: oldHash }) },
    authAttempt: {
      deleteMany: async () => {},
      upsert: async () => ({ count: 1 }),
    },
    $transaction: async (run: (client: typeof tx) => Promise<void>) => run(tx),
  } as unknown as Parameters<typeof updatePassword>[0];
  const input = {
    currentPassword: "wrong",
    newPassword: "NewPassword123",
    confirmPassword: "NewPassword123",
  };
  await assert.rejects(() => updatePassword(db, buyer, input));
  assert.equal(revoked, "");
  await updatePassword(db, buyer, {
    ...input,
    currentPassword: "OldPassword123",
  });
  assert.equal(expectedHash, oldHash);
  assert.equal(await bcrypt.compare(input.newPassword, changedHash), true);
  assert.equal(revoked, buyer.id);
  count = 0;
  revoked = "";
  await assert.rejects(() =>
    updatePassword(db, buyer, { ...input, currentPassword: "OldPassword123" }),
  );
  assert.equal(revoked, "");
});

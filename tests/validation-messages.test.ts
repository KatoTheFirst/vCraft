// No schema may answer a person with the validator's own wording.
import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import "../src/backend/lib/endpoint";
import * as account from "../src/shared/validations/account";
import * as auth from "../src/shared/validations/auth";
import * as catalog from "../src/shared/validations/catalog";
import * as moderation from "../src/shared/validations/moderation";
import * as news from "../src/shared/validations/news";
import * as production from "../src/shared/validations/production";
import * as quotation from "../src/shared/validations/quotation";
import { schemaErrors } from "../src/frontend/lib/form-errors";

const TECHNICAL =
  /number|string|boolean|object|array|\bint\b|ISO|>=|<=|mong đợi|expected|Invalid|Too (small|big)/i;
const bad = [
  undefined,
  null,
  "",
  " ",
  "x",
  "x".repeat(20000),
  -1,
  0,
  1.5,
  99999999999,
  1e20,
  true,
  [],
  ["x"],
  Array(60).fill("x"),
  {},
];
type Loose = {
  shape?: Record<string, unknown>;
  options?: unknown[];
  def?: { type?: string; in?: unknown };
};
// The object shapes inside a schema, through pipes and unions.
const shapes = (s: Loose): Record<string, unknown>[] =>
  s.shape
    ? [s.shape]
    : s.def?.type === "pipe"
      ? shapes(s.def.in as Loose)
      : (s.options ?? []).flatMap((o) => shapes(o as Loose));

test("every message of every schema is one a person understands", () => {
  const messages = new Map<string, string>();
  let schemas = 0;
  for (const schemaFile of [
    account,
    auth,
    catalog,
    moderation,
    news,
    production,
    quotation,
  ])
    for (const [name, schema] of Object.entries(schemaFile)) {
      if (!(schema instanceof z.ZodType)) continue;
      schemas++;
      const inputs: unknown[] = [...bad];
      for (const shape of shapes(schema as Loose)) {
        // The literal that picks a branch of the command union.
        const action = (shape.action as { values?: Set<unknown> } | undefined)
          ?.values;
        const base = action ? { action: [...action][0] } : {};
        for (const value of bad)
          inputs.push({
            ...base,
            ...Object.fromEntries(
              Object.keys(shape)
                .filter((k) => !(k in base))
                .map((k) => [k, value]),
            ),
          });
        inputs.push({ ...base, unknownKey: 1 });
      }
      for (const input of inputs)
        for (const issue of schema.safeParse(input).error?.issues ?? [])
          messages.set(issue.message, name);
    }
  assert.ok(schemas > 20, `only ${schemas} schemas found`);
  assert.deepEqual(
    [...messages].filter(([m]) => TECHNICAL.test(m)),
    [],
  );
});

test("the messages people met", () => {
  const of = (value: Record<string, unknown>) =>
    schemaErrors(quotation.draft, {
      category: "Trà cụ",
      description: "Ấm",
      quantity: 1,
      budget: null,
      deadline: new Date(Date.now() + 30 * 864e5).toISOString(),
      ...value,
    });
  assert.equal(
    of({ quantity: 99999999999 }).quantity,
    "Lớn nhất là 2.147.483.647.",
  );
  assert.equal(of({ quantity: 0 }).quantity, "Phải lớn hơn 0.");
  assert.equal(
    of({ description: "   " }).description,
    "Vui lòng nhập trường này.",
  );
  assert.equal(of({ deadline: "" }).deadline, "Vui lòng nhập trường này.");
  assert.equal(of({ deadline: "mai" }).deadline, "Ngày không hợp lệ.");
  const name = (v: string) =>
    schemaErrors(production.product.def.in, { name: v }).name;
  assert.equal(name("a"), "Cần ít nhất 2 ký tự.");
  assert.equal(name("a".repeat(121)), "Tối đa 120 ký tự.");
});

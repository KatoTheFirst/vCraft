// /products (5.1): search, filters, sorting and paging with hostile parameters.
// The page never answers 500; invalid filters show an alert panel (status 200).
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { client, newUser, prisma, product, skip } from "./helpers";
const INVALID = "Bộ lọc không hợp lệ";
const raw = [/<script>alert\(1\)<\/script>/i, /<img src=x onerror/i];
const tagOf = () => "cat" + randomUUID().replace(/-/g, "").slice(0, 10);
const list = (qs: string) => "/products" + (qs ? "?" + qs : "");
test(
  "a product is found under its primary and each extra category",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const tag = tagOf();
    const name = "Bình " + tag;
    const created = await owner.call("/api/v1/products", {
      method: "POST",
      json: product({
        name,
        category: "Bình hoa",
        extraCategories: ["Trà cụ"],
      }),
    });
    assert.equal(created.status, 201, created.text);
    const anon = client();
    const find = async (category: string) =>
      (
        await anon(list(`q=${tag}&category=${encodeURIComponent(category)}`))
      ).text.includes(name);
    assert.ok(await find("Bình hoa"), "primary category");
    assert.ok(await find("Trà cụ"), "extra category");
    assert.ok(!(await find("Chậu cây")), "unrelated category");
    assert.ok(
      (await anon(list("q=" + tag))).text.includes(name),
      "no category filter",
    );
  },
);
test(
  "only published products of approved workshops are listed",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const tag = tagOf();
    const mk = async (suffix: string, published: boolean) => {
      const name = `${suffix} ${tag}`;
      const r = await owner.call("/api/v1/products", {
        method: "POST",
        json: product({ name, published }),
      });
      assert.equal(r.status, 201);
      return name;
    };
    const shown = await mk("Hiện", true);
    const hidden = await mk("Nháp", false);
    const anon = client();
    const html = (await anon(list("q=" + tag))).text;
    assert.ok(html.includes(shown) && !html.includes(hidden));
    await prisma().artisanProfile.update({
      where: { id: owner.profile!.id },
      data: { approval: "SUSPENDED" },
    });
    assert.ok(
      !(await anon(list("q=" + tag))).text.includes(shown),
      "suspended workshop is hidden at once",
    );
  },
);
test(
  "search wildcards are literal and SQL strings are inert",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const tag = tagOf();
    const name = "Chén " + tag;
    await owner.call("/api/v1/products", {
      method: "POST",
      json: product({ name }),
    });
    const anon = client();
    // The newest product would be on page 1 if "%" or "_" acted as wildcards.
    for (const q of [
      "%",
      "_",
      "%%",
      "\\",
      "\\%",
      "' OR 1=1 --",
      '\'; DROP TABLE "Product"; --',
      '" OR ""="',
    ]) {
      const r = await anon(list("q=" + encodeURIComponent(q)));
      assert.equal(r.status, 200, q);
      assert.ok(!r.text.includes(name), `q=${q} matched everything`);
      assert.ok(!r.text.includes(INVALID), `q=${q} is a valid search`);
    }
    assert.ok(
      (await anon(list("q=" + tag))).text.includes(name),
      "table intact after the SQL strings",
    );
  },
);
test(
  "odd filter, sort and paging parameters never crash the page",
  { skip },
  async () => {
    const anon = client();
    const evil = encodeURIComponent(
      '<script>alert(1)</script>"><img src=x onerror=alert(1)>',
    );
    // [query string, should be reported as an invalid filter]
    const cases: [string, boolean][] = [
      ["", false],
      ["page=2", false],
      ["page=99999", false], // beyond the end: clamped to the last page
      ["page=100000", false],
      ["page=-1", true],
      ["page=0", true],
      ["page=abc", true],
      ["page=1.5", true],
      ["page=1e9", true],
      ["page=100001", true],
      ["page=99999999999999999999", true],
      ["min=0&max=0", false],
      ["min=100&max=500", false],
      ["min=500&max=100", true],
      ["min=-5", true],
      ["max=1.5", true],
      ["min=abc", true],
      ["min=1e30", true],
      ["max=1000000000000", true],
      ["min=%00", true],
      ["sort=price-asc", false],
      ["sort=hack", true],
      ["sort=price-asc&sort=price-desc", true],
      ["category=Bình hoa", false],
      ["category=XYZ", true],
      ["category=" + evil, true],
      ["category=B%C3%ACnh%20hoa&category=Tr%C3%A0%20c%E1%BB%A5", true],
      ["q=" + "a".repeat(120), false],
      ["q=" + "a".repeat(121), true],
      ["q=%00", true],
      ["q=a%00b", true],
      ["q=a&q=b", true],
      ["q=" + evil, false],
      ["q=😀 gốm ✓", false],
      [
        "q=" + evil + "&category=" + evil + "&sort=" + evil + "&page=" + evil,
        true,
      ],
      ["unknown=1&x[]=2", false],
    ];
    for (const [qs, invalid] of cases) {
      const r = await anon(list(qs));
      assert.equal(r.status, 200, `${qs.slice(0, 60)} → ${r.status}`);
      assert.equal(
        r.text.includes(INVALID),
        invalid,
        `${qs.slice(0, 60)}: invalid panel ${invalid ? "missing" : "shown"}`,
      );
      for (const re of raw)
        assert.doesNotMatch(r.text, re, `${qs.slice(0, 60)}: raw payload`);
    }
  },
);
test(
  "prices sort numerically and the price range is inclusive",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const tag = tagOf();
    for (const price of [900, 1000, 2500])
      await owner.call("/api/v1/products", {
        method: "POST",
        json: product({ name: `Giá ${price} ${tag}`, price }),
      });
    const anon = client();
    const order = async (qs: string) => {
      const html = (await anon(list(`q=${tag}&${qs}`))).text;
      return [900, 1000, 2500]
        .map((p) => html.indexOf(`Giá ${p} ${tag}`))
        .filter((i) => i >= 0);
    };
    const asc = await order("sort=price-asc");
    assert.equal(asc.length, 3);
    assert.deepEqual(
      asc,
      [...asc].sort((a, b) => a - b),
      "ascending",
    );
    const desc = await order("sort=price-desc");
    assert.deepEqual(
      desc,
      [...desc].sort((a, b) => b - a),
      "descending",
    );
    // 900..1000 includes both ends and excludes 2500.
    const range = (await anon(list(`q=${tag}&min=900&max=1000`))).text;
    assert.ok(
      range.includes(`Giá 900 ${tag}`) &&
        range.includes(`Giá 1000 ${tag}`) &&
        !range.includes(`Giá 2500 ${tag}`),
    );
  },
);

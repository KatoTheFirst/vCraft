// A7/A8, A27, A23, B45: search without accents, products by workshop, the price
// range, and the news result list.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  client,
  listProduct,
  newAdmin,
  newUser,
  prisma,
  product,
  skip,
} from "./helpers";
const author = async () =>
  (
    await prisma().user.findUniqueOrThrow({
      where: { email: (await newAdmin()).email },
    })
  ).id;
const tagged = () => randomUUID().replace(/-/g, "").slice(0, 8);
test("search ignores accents and case everywhere (B45)", { skip }, async () => {
  const tag = tagged();
  const owner = await newUser("ARTISAN", "APPROVED");
  await prisma().artisanProfile.update({
    where: { id: owner.profile!.id },
    data: { name: `Xưởng Đỗ Gia ${tag}` },
  });
  await listProduct(owner.call, product({ name: `Ấm trà Đỏ ${tag}` }));
  const authorId = await author();
  await prisma().communityNews.create({
    data: {
      title: `Lịch cúp điện ${tag}`,
      content: "Nội dung",
      authorId,
      publishedAt: new Date(Date.now() - 1000),
    },
  });
  const anon = client();
  const admin = await newAdmin();
  const q = (text: string) => encodeURIComponent(`${text} ${tag}`);
  assert.ok(
    (await anon("/products?q=" + q("am tra do"))).text.includes(
      `Ấm trà Đỏ ${tag}`,
    ),
  );
  assert.ok(
    (await anon("/products?q=" + q("XUONG DO GIA"))).text.includes(
      `Ấm trà Đỏ ${tag}`,
    ),
    "by workshop name",
  );
  const suggest = await anon("/api/v1/suggestions?q=" + q("am tra do"));
  assert.ok(suggest.text.includes(`Ấm trà Đỏ ${tag}`), suggest.text);
  assert.ok(
    (await anon("/news?q=" + q("lich cup dien"))).text.includes(
      `Lịch cúp điện ${tag}`,
    ),
  );
  assert.ok(
    (await anon("/api/v1/news?q=" + q("lich cup dien"))).text.includes(
      `Lịch cúp điện ${tag}`,
    ),
  );
  const list = await admin.call(
    "/api/v1/admin/workshops?status=APPROVED&q=" + q("xuong do gia"),
  );
  assert.equal(list.json.data.items.length, 1, list.text);
});
test("products can be browsed by workshop (A27)", { skip }, async () => {
  const tag = tagged();
  const shops = [];
  for (const [name, prices] of [
    ["Một", [150_000, 900_000]],
    ["Hai", [150_000]],
  ] as const) {
    const w = await newUser("ARTISAN", "APPROVED");
    await prisma().artisanProfile.update({
      where: { id: w.profile!.id },
      data: { name: `Xưởng ${name} ${tag}` },
    });
    for (const price of prices)
      await listProduct(
        w.call,
        product({ name: `SP ${name} ${price} ${tag}`, price }),
      );
    shops.push(w.profile!.slug);
  }
  const anon = client();
  const cards = (text: string) =>
    [
      ...text
        .replace(/<!-- -->/g, "")
        .matchAll(/<h2[^>]*>([^<]+)<\/h2><p[^>]*>(\d+) sản phẩm<\/p>/g),
    ]
      .map((m) => m[1] + ":" + m[2])
      .sort();
  const by = "/products?view=workshops&q=" + tag;
  assert.deepEqual(cards((await anon(by)).text), [
    `Xưởng Hai ${tag}:1`,
    `Xưởng Một ${tag}:2`,
  ]);
  // Together with the price and the category.
  assert.deepEqual(cards((await anon(by + "&min=500000")).text), [
    `Xưởng Một ${tag}:1`,
  ]);
  const none = await anon(by + "&category=" + encodeURIComponent("Chậu cây"));
  assert.deepEqual(cards(none.text), []);
  assert.match(none.text, /Không có xưởng nào/);
  // Choosing one filters the products.
  const mine = (await anon("/products?workshop=" + shops[1])).text;
  assert.ok(mine.includes(`SP Hai 150000 ${tag}`));
  assert.ok(!mine.includes(`SP Một 150000 ${tag}`));
});
test(
  "price range: grouped input and a clear error (A23)",
  { skip },
  async () => {
    const tag = tagged();
    const { call } = await newUser("ARTISAN", "APPROVED");
    await listProduct(call, product({ name: "Rẻ " + tag, price: 150_000 }));
    await listProduct(call, product({ name: "Vừa " + tag, price: 1_999_999 }));
    const anon = client();
    const grouped = (
      await anon(`/products?q=${tag}&min=1.000.000&max=2.000.000`)
    ).text;
    assert.ok(grouped.includes("Vừa " + tag) && !grouped.includes("Rẻ " + tag));
    const wrong = (await anon(`/products?q=${tag}&min=2.000.000&max=1.000.000`))
      .text;
    assert.match(wrong, /Giá từ phải nhỏ hơn hoặc bằng giá đến/);
    assert.match(wrong, /value="2\.000\.000"/, "what was typed is kept");
    assert.ok(!wrong.includes("Rẻ " + tag), "the filter is not dropped");
  },
);
test("the news search lists every match in pages (A8)", { skip }, async () => {
  const tag = tagged();
  const authorId = await author();
  await prisma().communityNews.createMany({
    data: Array.from({ length: 12 }, (_, i) => ({
      title: `Tin số ${i + 1} ${tag}`,
      content: "Nội dung",
      authorId,
      publishedAt: new Date(Date.now() - (i + 1) * 60_000),
    })),
  });
  const anon = client();
  const shown = (text: string) =>
    new Set(text.match(new RegExp(`Tin số \\d+ ${tag}`, "g"))).size;
  const first = (await anon("/news?q=" + tag)).text;
  assert.match(first.replace(/<!-- -->/g, ""), /12 tin có/);
  assert.equal(shown(first), 10);
  assert.match(first, /Trang sau/);
  const second = (await anon(`/news?q=${tag}&page=2`)).text;
  assert.equal(shown(second), 2);
  assert.doesNotMatch(second, /Trang sau/);
  assert.match(
    (await anon("/news?q=khongco" + tag)).text.replace(/<!-- -->/g, ""),
    /Không có tin nào có/,
  );
  for (const odd of ["q=%00", "q=a&q=b", "q=a&page=-1", "q=a&page=1e99"])
    assert.equal((await anon("/news?" + odd)).status, 200, odd);
});

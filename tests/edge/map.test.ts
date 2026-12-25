// /map (5.2, B.2): coordinates are validated when saved, and only approved
// workshops are listed. The directions link itself is unit-tested in tests/maps.test.ts.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { client, listProduct, newUser, prisma, product, skip } from "./helpers";
const raw = [/<script>alert\(1\)<\/script>/i, /<img src=x onerror/i];
const profile = (version: number, extra: Record<string, unknown> = {}) => ({
  name: "Xưởng bản đồ",
  story: "",
  familyHistory: "",
  latitude: 20.978,
  longitude: 105.913,
  isOpen: true,
  images: [],
  certificates: [],
  version,
  ...extra,
});
test(
  "workshop coordinates: range, type and both-or-none are enforced",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const version = async () =>
      (await owner.call("/api/v1/workshop")).json.data.version as number;
    const save = async (extra: Record<string, unknown>) =>
      owner.call("/api/v1/workshop", {
        method: "PUT",
        json: profile(await version(), extra),
      });
    for (const bad of [
      { latitude: 90.0001 },
      { latitude: 0, longitude: 0 },
      { latitude: 105.913, longitude: 20.978 },
      { latitude: 21.0285, longitude: 105.8542 },
      { latitude: -91 },
      { longitude: 180.5 },
      { longitude: -181 },
      { latitude: "20.9" },
      { longitude: "105.9" },
      { latitude: "20.9, 105.9" },
      { latitude: "javascript:alert(1)" },
      { latitude: null },
      { longitude: null },
      { latitude: true },
      { latitude: [20.9] },
      { latitude: { lat: 1 } },
    ]) {
      const r = await save(bad);
      assert.equal(r.status, 400, JSON.stringify(bad));
      assert.ok(r.json.message, JSON.stringify(bad));
    }
    // JSON numbers that overflow to Infinity.
    const v = await version();
    const body = JSON.stringify(profile(v)).replace(
      '"latitude":20.978',
      '"latitude":1e999',
    );
    assert.equal(
      (await owner.call("/api/v1/workshop", { method: "PUT", json: body }))
        .status,
      400,
      "1e999",
    );
    const outside = await save({ latitude: 10.8231, longitude: 106.6297 });
    assert.match(outside.json.message, /quanh làng Bát Tràng/);
    // Valid values, including both-null, are stored as given.
    for (const ok of [
      { latitude: 20.94, longitude: 105.96 },
      { latitude: null, longitude: null },
      { latitude: 20.978123, longitude: 105.913456 },
    ]) {
      const r = await save(ok);
      assert.equal(r.status, 200, JSON.stringify(ok));
      assert.equal(r.json.data.latitude, ok.latitude);
    }
    const stored = await prisma().artisanProfile.findUniqueOrThrow({
      where: { id: owner.profile!.id },
    });
    assert.equal(stored.latitude, 20.978123);
  },
);
test(
  "/map lists approved workshops only and survives odd parameters",
  { skip },
  async () => {
    const tag = "bando" + randomUUID().replace(/-/g, "").slice(0, 8);
    const mk = async (approval: "APPROVED" | "PENDING" | "SUSPENDED") => {
      const w = await newUser("ARTISAN", approval);
      await prisma().artisanProfile.update({
        where: { id: w.profile!.id },
        data: {
          name: `${approval} ${tag}`,
          latitude: 20.97,
          longitude: 105.91,
          isOpen: true,
        },
      });
      return w;
    };
    const approved = await mk("APPROVED");
    await mk("PENDING");
    await mk("SUSPENDED");
    const anon = client();
    const page = await anon("/map");
    assert.equal(page.status, 200);
    assert.ok(
      page.text.includes(`APPROVED ${tag}`),
      "approved workshop is listed",
    );
    assert.ok(
      !page.text.includes(`PENDING ${tag}`) &&
        !page.text.includes(`SUSPENDED ${tag}`),
      "unapproved workshops are not",
    );
    const evil = encodeURIComponent(
      '<script>alert(1)</script>"><img src=x onerror=alert(1)>',
    );
    for (const qs of [
      "slug=" + approved.profile!.slug,
      "slug=khong-ton-tai",
      "slug=%00",
      "slug=" + evil,
      "slug=" + "a".repeat(5000),
      "slug=a&slug=b",
      "slug[]=a",
      "slug=",
      "q=" + evil,
      "lat=91&lng=500",
    ]) {
      const r = await anon("/map?" + qs);
      assert.equal(r.status, 200, qs.slice(0, 50));
      for (const re of raw)
        assert.doesNotMatch(r.text, re, qs.slice(0, 50) + ": raw markup");
    }
    // After a suspension the workshop leaves the map at once.
    await prisma().artisanProfile.update({
      where: { id: approved.profile!.id },
      data: { approval: "SUSPENDED" },
    });
    assert.ok(!(await anon("/map")).text.includes(`APPROVED ${tag}`));
  },
);
test(
  "/map sends each pin its picture, opening state and main product line (B31)",
  { skip },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const name = "Xưởng ghim " + randomUUID().slice(0, 8);
    await prisma().artisanProfile.update({
      where: { id: owner.profile!.id },
      data: { name, latitude: 20.97, longitude: 105.91, isOpen: true },
    });
    const picture = "/images/ghim-" + randomUUID().slice(0, 8) + ".jpg";
    for (const [category, images] of [
      ["Trà cụ", [picture]],
      ["Trà cụ", []],
      ["Bình hoa", []],
    ] as const) {
      const made = await listProduct(owner.call, product({ category }));
      await prisma().product.update({
        where: { id: made.json.data.id },
        data: { images: [...images] },
      });
    }
    const page = (await client()("/map")).text.replace(/\\"/g, '"');
    const at = page.indexOf(`"name":"${name}"`);
    assert.ok(at > 0, "the workshop is in the page data");
    const row = page.slice(at, page.indexOf('"categories"', at));
    assert.ok(row.includes('"mainCategory":"Trà cụ"'), row);
    assert.ok(row.includes(`"image":"${picture}"`), row);
    assert.ok(row.includes('"isOpen":true'), row);
  },
);

test(
  "/map names up to three main product lines when they are equally common",
  { skip },
  async () => {
    const mainLine = async (made: string[]) => {
      const owner = await newUser("ARTISAN", "APPROVED");
      const name = "Xưởng đều " + randomUUID().slice(0, 8);
      await prisma().artisanProfile.update({
        where: { id: owner.profile!.id },
        data: { name, latitude: 20.97, longitude: 105.91 },
      });
      for (const category of made)
        await listProduct(owner.call, product({ category }));
      const page = (await client()("/map")).text.replace(/\\"/g, '"');
      const row = page.slice(page.indexOf(`"name":"${name}"`));
      return /"mainCategory":"([^"]*)"/.exec(row)?.[1];
    };
    // Newest product first.
    assert.equal(await mainLine(["Trà cụ", "Bình hoa"]), "Bình hoa, Trà cụ");
    assert.equal(
      await mainLine(["Trà cụ", "Bình hoa", "Chậu cây", "Đồ bàn ăn"]),
      "Đồ bàn ăn, Chậu cây, Bình hoa",
    );
    assert.equal(
      await mainLine(["Trà cụ", "Bình hoa", "Chậu cây", "Trà cụ"]),
      "Trà cụ",
    );
  },
);

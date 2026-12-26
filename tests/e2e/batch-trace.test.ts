// 8.1, scenario 2: product → batch → production log with photos → QR → the
// public trace page, tamper check, and hiding when the product goes back to draft.
import test from "node:test";
import assert from "node:assert/strict";
import {
  BADGE,
  INVALID,
  client,
  decodeQr,
  inOrder,
  newUser,
  png,
  product,
  skip,
  uploadForm,
} from "./helpers";
const STEPS = [
  { day: 1, title: "Nhào đất" },
  { day: 2, title: "Vuốt tạo hình" },
  { day: 3, title: "Phơi mộc" },
  { day: 5, title: "Vẽ men" },
  { day: 7, title: "Nung lò" },
  { day: 9, title: "Thành phẩm" },
];
const at = (day: number) => new Date(Date.UTC(2026, 10, day, 3)).toISOString();
test(
  "scenario 2: log entries out of order → QR → trace page → tampered stamp → draft hides it",
  { skip, timeout: 120_000 },
  async () => {
    const owner = await newUser("ARTISAN", "APPROVED");
    const anon = client();
    const upload = async (purpose: string, count: number) => {
      const files = await Promise.all(
        Array.from({ length: count }, async () => ({
          data: await png(48),
          type: "image/png",
        })),
      );
      const r = await owner.call("/api/v1/uploads", {
        method: "POST",
        body: uploadForm(purpose, files),
      });
      assert.equal(r.status, 201, r.text);
      return (r.json.data as { url: string }[]).map((x) => x.url);
    };
    const gallery = await upload("product", 2);

    // Product + batch.
    const pname = "Bình truy xuất " + Date.now();
    const body = product({
      name: pname,
      story: "Câu chuyện độc bản của lô.",
      images: gallery,
    });
    const created = await owner.call("/api/v1/products", {
      method: "POST",
      json: { ...body, published: false },
    });
    assert.equal(created.status, 201, created.text);
    const pid = created.json.data.id as string;
    const batch = await owner.call(`/api/v1/products/${pid}/batches`, {
      method: "POST",
      json: { quantity: 40 },
    });
    assert.equal(batch.status, 201, batch.text);
    const code = batch.json.data.code as string;
    assert.match(code, /^BT-[0-9A-F]{10}$/);

    // Entries are entered in a scrambled order, each with a photo.
    const entered = [3, 0, 5, 1, 4, 2].map((i) => STEPS[i]);
    for (const step of entered) {
      const [url] = await upload("production-log", 1);
      const r = await owner.call(`/api/v1/batches/${code}/logs`, {
        method: "POST",
        json: { occurredAt: at(step.day), title: step.title, images: [url] },
      });
      assert.equal(r.status, 201, r.text);
    }
    const titles = STEPS.map((s) => s.title);
    // With a photographed log the draft can go public (B33).
    const publish = await owner.call("/api/v1/products/" + pid, {
      method: "PUT",
      json: { ...body, published: true },
    });
    assert.equal(publish.status, 200, publish.text);
    // API: stored and returned in time order.
    const api = await anon(`/api/v1/batches/${code}`);
    assert.equal(api.status, 200, api.text);
    assert.deepEqual(
      (api.json.data.logs as { title: string }[]).map((l) => l.title),
      titles,
    );

    // QR: SVG and PNG, both decode to the same signed URL.
    const png1 = await owner.call(`/api/v1/batches/${code}/qr?format=png`);
    assert.equal(png1.status, 200);
    assert.equal(png1.type, "image/png");
    const svg = await owner.call(`/api/v1/batches/${code}/qr?format=svg`);
    assert.equal(svg.status, 200);
    assert.match(svg.type, /svg/);
    assert.equal(
      (await anon(`/api/v1/batches/${code}/qr?format=png`)).status,
      401,
    );
    const url = new URL(await decodeQr(png1.bytes));
    const [, route, qrCode, signature] = url.pathname.split("/");
    assert.equal(route, "trace");
    assert.equal(qrCode, code);
    assert.equal(signature.length, 22, "128-bit signature, base64url");
    const issued = await owner.call(`/api/v1/batches/${code}/qr`, {
      method: "POST",
      json: {},
    });
    assert.equal(new URL(issued.json.data.traceUrl).pathname, url.pathname);

    // The page a customer reaches: badge, steps in order, photos.
    const trace = await anon(url.pathname);
    assert.equal(trace.status, 200);
    assert.ok(trace.text.includes(BADGE), "verified badge");
    assert.ok(!trace.text.includes(INVALID));
    assert.ok(trace.text.includes(pname));
    inOrder(trace.text, titles, "trace page");
    const images = trace.text.match(/\/media\/[0-9a-f-]{36}\/web/g) ?? [];
    assert.ok(new Set(images).size >= STEPS.length, "a photo per step");
    for (const src of new Set(images))
      assert.equal((await anon(src)).status, 200, "photo opens: " + src);
    const productPage = await anon("/products/" + pid);
    assert.equal(productPage.status, 200);
    inOrder(productPage.text, titles, "product page");

    // Changing one character of the signature: warning, no badge, no timeline.
    const flipped =
      signature.slice(0, -1) + (signature.endsWith("A") ? "B" : "A");
    const forged = await anon(`/trace/${code}/${flipped}`);
    assert.ok(forged.text.includes(INVALID));
    assert.ok(!forged.text.includes(BADGE));
    assert.ok(!forged.text.includes(titles[0]), "no timeline on a bad stamp");

    // Back to draft: the trace page shows nothing; republishing brings it back.
    const draft = await owner.call("/api/v1/products/" + pid, {
      method: "PUT",
      json: { ...body, published: false },
    });
    assert.equal(draft.status, 200, draft.text);
    // The stamp is genuine, so it says so, and only that.
    const hidden = await anon(url.pathname);
    assert.equal(hidden.status, 200);
    assert.ok(hidden.text.includes("không còn được công khai trên vCraft"));
    assert.ok(!hidden.text.includes(titles[0]), "no timeline once hidden");
    assert.equal((await anon("/products/" + pid)).status, 404);
    const again = await owner.call("/api/v1/products/" + pid, {
      method: "PUT",
      json: { ...body, published: true },
    });
    assert.equal(again.status, 200, again.text);
    assert.equal((await anon(url.pathname)).status, 200);
  },
);

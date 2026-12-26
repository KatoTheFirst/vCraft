import test from "node:test";
import assert from "node:assert/strict";
import {
  client,
  days,
  newUser,
  product,
  skip,
  listProduct,
} from "./edge/helpers";
const BADGE = "Đã xác thực bởi BQL Làng nghề";
const INVALID = "Tem không hợp lệ hoặc đã bị chỉnh sửa";
const UNSIGNED = "Tem chưa có chữ ký xác thực";
test(
  "signed QR URLs show the badge; altered ones warn without the timeline",
  { skip },
  async () => {
    const { call, profile } = await newUser("ARTISAN", "APPROVED");
    const step = "Vuốt gốm ký số";
    async function batch(published = true) {
      const pid = (await listProduct(call, product({ published }))).json.data
        .id;
      const code = (
        await call(`/api/v1/products/${pid}/batches`, {
          method: "POST",
          json: { quantity: 4 },
        })
      ).json.data.code as string;
      await call(`/api/v1/batches/${code}/logs`, {
        method: "POST",
        json: { occurredAt: days(-2), title: step, images: [] },
      });
      const issued = await call(`/api/v1/batches/${code}/qr`, {
        method: "POST",
        json: {},
      });
      assert.equal(issued.status, 200);
      return { pid, code, path: new URL(issued.json.data.traceUrl).pathname };
    }
    const a = await batch();
    const b = await batch();
    assert.match(a.path, new RegExp(`^/trace/${a.code}/[A-Za-z0-9_-]{22}$`));
    const sigA = a.path.split("/")[3];
    const sigB = b.path.split("/")[3];
    const anon = client();
    const valid = await anon(a.path);
    assert.equal(valid.status, 200);
    assert.ok(valid.text.includes(BADGE), "badge");
    assert.ok(valid.text.includes(step), "timeline");
    assert.ok(!valid.text.includes(INVALID));
    const flip = (s: string, i: number) =>
      s.slice(0, i) + (s[i] === "A" ? "B" : "A") + s.slice(i + 1);
    const tampered = [
      `/trace/${a.code}/${flip(sigA, 0)}`,
      `/trace/${a.code}/${flip(sigA, 21)}`,
      `/trace/${a.code}/${sigA.slice(0, 21)}`,
      `/trace/${a.code}/${sigA}x`,
      `/trace/${a.code}/${sigA.toUpperCase() === sigA ? sigA.toLowerCase() : sigA.toUpperCase()}`,
      `/trace/${b.code}/${sigA}`, // code swapped onto another real batch
      `/trace/${a.code}/${sigB}`,
      `/trace/BT-KHONGCO123/${sigA}`, // code that does not exist: same warning, no 404
    ];
    for (const path of tampered) {
      const r = await anon(path);
      assert.equal(r.status, 200, path);
      assert.ok(r.text.includes(INVALID), "warning " + path);
      assert.ok(!r.text.includes(BADGE), "no badge " + path);
      assert.ok(!r.text.includes(step), "no timeline " + path);
    }
    // The artisan dashboard links to the signed page, built on the server.
    const dashboard = await call("/dashboard/artisan/products");
    assert.ok(
      dashboard.text.includes(`href="${a.path}"`),
      "signed dashboard link",
    );
    assert.ok(
      !dashboard.text.includes(`href="/trace/${a.code}"`),
      "no unsigned link",
    );
    const secret = process.env.QR_SIGNING_SECRET;
    if (secret)
      assert.ok(!dashboard.text.includes(secret), "key stays on the server");
    // Stamps printed before B.3 still open, with a neutral label.
    const old = await anon(`/trace/${a.code}`);
    assert.equal(old.status, 200);
    assert.ok(
      old.text.includes(UNSIGNED) &&
        !old.text.includes(BADGE) &&
        old.text.includes(step),
    );
    // A genuine stamp of a batch that is not public says only that much.
    const hidden = await batch(false);
    const gone = await anon(hidden.path);
    assert.equal(gone.status, 200);
    assert.ok(gone.text.includes("không còn được công khai trên vCraft"));
    assert.ok(!gone.text.includes(BADGE) && !gone.text.includes(step));
    assert.ok(!gone.text.includes(profile!.name), "no workshop name");
    assert.equal((await anon(`/trace/${hidden.code}`)).status, 404);
    // The public API contract is unchanged.
    const api = await anon(`/api/v1/batches/${a.code}`);
    assert.equal(api.status, 200);
    assert.deepEqual(Object.keys(api.json.data).sort(), [
      "code",
      "logs",
      "product",
      "qrIssuedAt",
      "quantity",
    ]);
  },
);

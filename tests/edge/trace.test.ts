// 8.2 + B.3: odd URL parameters on the public trace pages never crash and
// never show the verified badge.
import test from "node:test";
import assert from "node:assert/strict";
import { client, newUser, product, skip } from "./helpers";
const BADGE = "Đã xác thực bởi BQL Làng nghề";
const INVALID = "Tem không hợp lệ hoặc đã bị chỉnh sửa";
test(
  "odd code and signature segments on /trace/{code}/{signature}",
  { skip },
  async () => {
    const { call } = await newUser("ARTISAN", "APPROVED");
    const pid = (
      await call("/api/v1/products", { method: "POST", json: product() })
    ).json.data.id;
    const code = (
      await call(`/api/v1/products/${pid}/batches`, {
        method: "POST",
        json: { quantity: 1 },
      })
    ).json.data.code;
    const signed = new URL(
      (await call(`/api/v1/batches/${code}/qr`, { method: "POST", json: {} }))
        .json.data.traceUrl,
    ).pathname;
    const sig = signed.split("/")[3];
    const anon = client();
    const odd = [
      `/trace/${code}/%00`,
      `/trace/${code}/${"A".repeat(5000)}`,
      `/trace/${code}/${encodeURIComponent("<script>alert(1)</script>")}`,
      `/trace/${code}/${encodeURIComponent("😀".repeat(11))}`,
      `/trace/${code}/${encodeURIComponent("' OR 1=1 --")}`,
      `/trace/${code}/..%2F..%2Fetc%2Fpasswd`,
      `/trace/${code}/${sig}%00`,
      `/trace/${code}%00/${sig}`,
      `/trace/${encodeURIComponent("<img src=x onerror=alert(1)>")}/${sig}`,
      `/trace/${"B".repeat(3000)}/${sig}`,
      `/trace/${code}/x?sig=${sig}`,
    ];
    for (const path of odd) {
      const r = await anon(path);
      assert.ok(
        [200, 400, 404].includes(r.status),
        `${path.slice(0, 80)} → ${r.status}`,
      );
      assert.ok(!r.text.includes(BADGE), "no badge " + path.slice(0, 80));
      assert.doesNotMatch(
        r.text,
        /<script>alert\(1\)<\/script>|<img src=x onerror/,
      );
      if (r.status === 200)
        assert.ok(r.text.includes(INVALID), "warning " + path.slice(0, 80));
    }
    // Extra path segments or a query string do not turn a stamp valid or crash.
    for (const path of [`${signed}/extra`, `${signed}?code=BT-KHAC`]) {
      const r = await anon(path);
      assert.ok([200, 404].includes(r.status), path);
    }
  },
);

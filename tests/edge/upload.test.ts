// 8.2 group 1: hostile uploads. Expected codes follow docs/api.md.
// Rate limit (429) and quota (409) are covered in tests/upload-quota.test.ts.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import sharp from "sharp";
import { newUser, png, prisma, skip, uploadForm } from "./helpers";
const frame = (color: string) =>
  sharp({ create: { width: 16, height: 16, channels: 3, background: color } })
    .png()
    .toBuffer();
test(
  "rejected uploads answer 4xx and leave no stray files",
  { skip },
  async () => {
    // Fresh workshop: its own rate limit and quota (20 requests, 30 images).
    const { call, profile } = await newUser("ARTISAN");
    const dir = process.env.MEDIA_STORAGE_DIR;
    const before = dir ? new Set(await readdir(dir)) : null;
    const good = await png();
    const frames = [await frame("red"), await frame("blue")];
    const cases: [string, FormData | string, number[], string?][] = [
      [
        "exe renamed to .png",
        uploadForm("workshop", [
          {
            data: Buffer.from("MZ\x90\x00\x03 not an image", "latin1"),
            type: "image/png",
            name: "virus.png",
          },
        ]),
        [415],
      ],
      [
        "SVG",
        uploadForm("workshop", [
          {
            data: Buffer.from(
              '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
            ),
            type: "image/svg+xml",
            name: "a.svg",
          },
        ]),
        [415],
      ],
      [
        "SVG sent as image/png",
        uploadForm("workshop", [
          {
            data: Buffer.from(
              '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>',
            ),
            type: "image/png",
          },
        ]),
        [415],
      ],
      [
        "animated GIF",
        uploadForm("workshop", [
          {
            data: await sharp(frames, { join: { animated: true } })
              .gif()
              .toBuffer(),
            type: "image/gif",
            name: "a.gif",
          },
        ]),
        [415],
      ],
      [
        "animated WebP",
        uploadForm("workshop", [
          {
            data: await sharp(frames, { join: { animated: true } })
              .webp()
              .toBuffer(),
            type: "image/webp",
            name: "a.webp",
          },
        ]),
        [415],
      ],
      [
        "0-byte file",
        uploadForm("workshop", [{ data: Buffer.alloc(0), type: "image/png" }]),
        [400, 413],
      ],
      [
        "truncated PNG",
        uploadForm("workshop", [
          {
            data: good.subarray(0, Math.floor(good.length / 2)),
            type: "image/png",
          },
        ]),
        [415],
      ],
      [
        "JPEG bytes labelled PNG",
        uploadForm("workshop", [
          { data: await sharp(good).jpeg().toBuffer(), type: "image/png" },
        ]),
        [415],
      ],
      [
        "7 files",
        uploadForm(
          "workshop",
          Array.from({ length: 7 }, () => ({ data: good, type: "image/png" })),
        ),
        [400],
      ],
      [
        "unknown purpose",
        uploadForm("avatar", [{ data: good, type: "image/png" }]),
        [400],
      ],
      ["no files", uploadForm("workshop", []), [400]],
      [
        "30 MP decompression bomb",
        uploadForm("workshop", [
          {
            data: await sharp({
              create: {
                width: 6000,
                height: 5000,
                channels: 3,
                background: "white",
              },
            })
              .png()
              .toBuffer(),
            type: "image/png",
          },
        ]),
        [415],
      ],
      [
        "JSON instead of multipart",
        JSON.stringify({ purpose: "workshop" }),
        [415],
        "application/json",
      ],
      ["multipart without boundary", "garbage", [415], "multipart/form-data"],
      [
        "broken multipart body",
        "--x\r\nnot really\r\n",
        [400],
        "multipart/form-data; boundary=x",
      ],
    ];
    for (const [label, body, expected, type] of cases) {
      const r = await call("/api/v1/uploads", {
        method: "POST",
        body,
        headers: type ? { "content-type": type } : {},
      });
      assert.ok(
        expected.includes(r.status),
        `${label}: expected ${expected}, got ${r.status} ${r.text}`,
      );
      assert.ok(r.json?.message, `${label}: has a message`);
    }
    // > 5 MiB: random pixels do not compress.
    const raw = Buffer.alloc(1400 * 1400 * 3);
    for (let i = 0; i < raw.length; i++) raw[i] = (Math.random() * 256) | 0;
    const big = await sharp(raw, {
      raw: { width: 1400, height: 1400, channels: 3 },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();
    assert.ok(big.length > 5 * 1024 * 1024);
    const tooBig = await call("/api/v1/uploads", {
      method: "POST",
      body: uploadForm("workshop", [{ data: big, type: "image/png" }]),
    });
    assert.equal(tooBig.status, 413);
    // One good file among bad ones: the whole request is rejected, nothing kept.
    const mixed = await call("/api/v1/uploads", {
      method: "POST",
      body: uploadForm("workshop", [
        { data: good, type: "image/png" },
        { data: Buffer.from("nope"), type: "image/png" },
      ]),
    });
    assert.equal(mixed.status, 415);
    assert.equal(
      await prisma().mediaAsset.count({ where: { artisanId: profile!.id } }),
      0,
    );
    if (dir && before) {
      // Files written by other test files in flight must belong to a stored asset.
      let stray: string[] = [];
      for (let i = 0; i < 20; i++) {
        const added = (await readdir(dir)).filter((f) => !before.has(f));
        const ids = [...new Set(added.map((f) => f.slice(0, 36)))];
        const known = new Set(
          (
            await prisma().mediaAsset.findMany({
              where: { id: { in: ids } },
              select: { id: true },
            })
          ).map((a) => a.id),
        );
        stray = ids.filter((id) => !known.has(id));
        if (!stray.length) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      assert.deepEqual(stray, [], "rejected uploads left files on disk");
    }
    // The same workshop can still upload a valid image afterwards.
    const ok = await call("/api/v1/uploads", {
      method: "POST",
      body: uploadForm("certificate", [{ data: good, type: "image/png" }]),
    });
    assert.equal(ok.status, 201);
  },
);

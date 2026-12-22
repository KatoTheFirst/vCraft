// A stand-in for the parts of Supabase Storage the app calls. Used by tests and,
// run directly (`tsx tests/fake-storage.ts 54321`), by the local rehearsal.
import { createServer } from "node:http";

export const FAKE_KEY = "sb_secret_fake";

export async function fakeStorage(port = 0) {
  const objects = new Map<string, { bytes: Buffer; at: string }>();
  const buckets = new Map<string, { public: boolean }>();
  // Uploads left before every further one fails.
  const limit = { puts: Infinity };
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = Buffer.concat(chunks);
    const send = (status: number, data: unknown = {}) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (req.headers.apikey !== FAKE_KEY) return send(401);
    const url = decodeURIComponent(req.url!.replace(/^\/storage\/v1/, ""));
    let m: RegExpExecArray | null;
    if (url === "/bucket" && req.method === "GET")
      return send(
        200,
        [...buckets].map(([name, b]) => ({ id: name, name, ...b })),
      );
    if (url === "/bucket" && req.method === "POST") {
      const b = JSON.parse(body.toString());
      if (buckets.has(b.name)) return send(409);
      buckets.set(b.name, { public: !!b.public });
      return send(200);
    }
    if ((m = /^\/object\/list\/([^/]+)$/.exec(url))) {
      const q = JSON.parse(body.toString());
      const prefix = m[1] + "/";
      return send(
        200,
        [...objects]
          .filter(([k]) => k.startsWith(prefix))
          .map(([k, o]) => ({ name: k.slice(prefix.length), updated_at: o.at }))
          .sort((a, b) => a.name.localeCompare(b.name))
          .slice(q.offset, q.offset + q.limit),
      );
    }
    if (
      (m = /^\/object\/authenticated\/(.+)$/.exec(url)) &&
      req.method === "GET"
    ) {
      const o = objects.get(m[1]);
      // Storage answers 400 with a 404 in the body for a missing object.
      if (!o) return send(400, { statusCode: "404" });
      res.writeHead(200, { "content-type": "image/webp" });
      return res.end(o.bytes);
    }
    if ((m = /^\/object\/([^/]+)$/.exec(url)) && req.method === "DELETE") {
      for (const name of JSON.parse(body.toString()).prefixes)
        objects.delete(m[1] + "/" + name);
      return send(200);
    }
    if ((m = /^\/object\/(.+)$/.exec(url)) && req.method === "POST") {
      if (limit.puts-- <= 0) return send(500);
      if (objects.has(m[1])) return send(409);
      objects.set(m[1], { bytes: body, at: new Date().toISOString() });
      return send(200);
    }
    send(404);
  });
  await new Promise<void>((done) => server.listen(port, "0.0.0.0", done));
  const address = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${address.port}`,
    objects,
    buckets,
    limit,
    close: () => server.close(),
  };
}

if (process.argv[1]?.endsWith("fake-storage.ts"))
  fakeStorage(Number(process.argv[2] ?? 54321)).then((s) =>
    console.log("fake storage " + s.url),
  );

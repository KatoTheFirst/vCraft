// Where image files live. Disk is the default (a normal server); Supabase
// Storage is for hosts that keep no files, such as Netlify functions.
// No "server-only" import: scripts/media-cleanup.ts runs this outside Next.
import {
  mkdir,
  readdir,
  readFile,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

export type StoredFile = { name: string; modified: number };
export type Storage = {
  where: string;
  put(name: string, bytes: Buffer): Promise<void>;
  get(name: string): Promise<Buffer>;
  remove(names: string[]): Promise<void>;
  list(): Promise<StoredFile[]>;
};

function mediaDir() {
  const dir = process.env.MEDIA_STORAGE_DIR;
  if (dir && path.isAbsolute(dir)) return dir;
  if (process.env.NODE_ENV === "production" || dir)
    throw new Error("MEDIA_STORAGE_DIR");
  return path.resolve(".vcraft-media");
}

export function diskStorage(dir: string): Storage {
  const file = (name: string) => path.join(dir, name);
  return {
    where: dir,
    async put(name, bytes) {
      await mkdir(dir, { recursive: true });
      await writeFile(file(name), bytes, { flag: "wx" });
    },
    get: (name) => readFile(file(name)),
    async remove(names) {
      const results = await Promise.allSettled(
        names.map((n) => unlink(file(n))),
      );
      for (const r of results)
        if (r.status === "rejected" && r.reason.code !== "ENOENT")
          throw r.reason;
    },
    async list() {
      return Promise.all(
        (await readdir(dir)).map(async (name) => ({
          name,
          modified: (await stat(file(name))).mtimeMs,
        })),
      );
    },
  };
}

const PAGE = 1000;
// A private bucket, reached only from the server with the secret key.
export function supabaseStorage(options: {
  url: string;
  key: string;
  bucket: string;
}): Storage {
  const { key, bucket } = options;
  const base = options.url.replace(/\/+$/, "") + "/storage/v1";
  // New "sb_secret_" keys go in `apikey` only; legacy JWT keys need both.
  const auth: Record<string, string> = key.startsWith("eyJ")
    ? { apikey: key, authorization: "Bearer " + key }
    : { apikey: key };
  async function call(path: string, init: RequestInit = {}) {
    const res = await fetch(base + path, {
      ...init,
      headers: { ...auth, ...(init.headers as Record<string, string>) },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    // The status only: a response body could echo request details.
    if (!res.ok) throw new Error(`Supabase Storage: HTTP ${res.status}`);
    return res;
  }
  const json = (method: string, body: unknown) => ({
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return {
    where: `Supabase Storage, bucket ${bucket}`,
    async put(name, bytes) {
      await call(`/object/${bucket}/${name}`, {
        method: "POST",
        headers: { "content-type": "image/webp" },
        body: new Uint8Array(bytes),
      });
    },
    async get(name) {
      const res = await call(`/object/authenticated/${bucket}/${name}`);
      return Buffer.from(await res.arrayBuffer());
    },
    async remove(names) {
      if (names.length)
        await call(`/object/${bucket}`, json("DELETE", { prefixes: names }));
    },
    async list() {
      const files: StoredFile[] = [];
      for (let offset = 0; ; offset += PAGE) {
        const res = await call(
          `/object/list/${bucket}`,
          json("POST", {
            prefix: "",
            limit: PAGE,
            offset,
            sortBy: { column: "name", order: "asc" },
          }),
        );
        const page = (await res.json()) as {
          name: string;
          updated_at: string | null;
        }[];
        for (const o of page)
          // A missing time counts as "just now", so cleanup keeps the file.
          files.push({
            name: o.name,
            modified: o.updated_at ? Date.parse(o.updated_at) : Date.now(),
          });
        if (page.length < PAGE) return files;
      }
    },
  };
}

export function storage(): Storage {
  const kind = process.env.MEDIA_STORAGE || "disk";
  if (kind === "disk") return diskStorage(mediaDir());
  if (kind !== "supabase") throw new Error("MEDIA_STORAGE");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SECRET_KEY");
  return supabaseStorage({
    url,
    key,
    bucket: process.env.SUPABASE_BUCKET || "media",
  });
}

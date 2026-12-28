// Short-lived cache for what every visitor sees alike: home page, map, news.
// Never put anything here that depends on who is asking.
import "server-only";
import { createHash } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
const TAG = "public";
// 0 turns the cache off (the test suites write to the database directly).
const seconds = Number(process.env.PUBLIC_CACHE_SECONDS || 60);
// Apps on different databases may share one .next folder.
const database = createHash("sha256")
  .update(process.env.DATABASE_URL ?? "")
  .digest("hex")
  .slice(0, 16);
// Results pass through JSON: return strings and numbers, not Dates.
export function publicCache<T>(name: string, load: () => Promise<T>) {
  return seconds > 0
    ? unstable_cache(load, [name, database], {
        revalidate: seconds,
        tags: [TAG],
      })
    : load;
}
// Call from a route handler after a change that visitors must see at once.
export const publicChanged = () => revalidateTag(TAG, { expire: 0 });

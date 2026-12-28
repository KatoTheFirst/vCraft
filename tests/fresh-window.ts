// Not a test file. Rate limits use fixed 15-minute buckets (src/backend/services/rate-limit.ts);
// a test that counts requests must not straddle a bucket boundary.
import { WINDOW_MS } from "../src/backend/services/rate-limit";

export async function freshWindow(marginMs = 90_000): Promise<void> {
  const left = WINDOW_MS - (Date.now() % WINDOW_MS);
  if (left < marginMs) await new Promise((r) => setTimeout(r, left + 1000));
}

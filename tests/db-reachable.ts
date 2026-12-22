// Not a test file. Integration tests skip (instead of failing) when the
// TEST_DATABASE_URL server does not accept connections, e.g. Docker is stopped.
import { connect } from "node:net";

export function dbReachable(): Promise<boolean> {
  const raw = process.env.TEST_DATABASE_URL;
  if (!raw) return Promise.resolve(false);
  const url = new URL(raw);
  return new Promise((resolve) => {
    const socket = connect({
      host: url.hostname,
      port: Number(url.port || 5432),
    });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(1500, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

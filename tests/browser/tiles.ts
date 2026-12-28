// No browser run may load real map tiles: every request to the tile server is
// answered here. playwright.config.ts also makes the OSM host unresolvable.
import { test as base, type BrowserContext } from "@playwright/test";
import { TILE_URL } from "../../src/frontend/lib/map-tiles";
import { png } from "../edge/helpers";

const host = new URL(TILE_URL.replace("{s}.", "").replace(/\{\w+\}/g, "0"))
  .hostname;
export const isTile = (url: URL) =>
  url.hostname === host || url.hostname.endsWith("." + host);

export async function fakeTiles(context: BrowserContext, status = 200) {
  const body = Buffer.from(await png());
  await context.route(isTile, (route) =>
    route.fulfill({
      status,
      contentType: "image/png",
      headers: { "access-control-allow-origin": "*" },
      body,
    }),
  );
}

export const test = base.extend({
  context: async ({ context }, provide) => {
    await fakeTiles(context);
    await provide(context);
  },
});

// Public values, inlined at build time: changing them needs a rebuild.
export const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// Without a Referer the OSM tile servers refuse; a proxy that sets
// `Referrer-Policy: same-origin` (VS Code dev tunnel) would otherwise strip it.
export const TILE_REFERRER_POLICY = "strict-origin-when-cross-origin";

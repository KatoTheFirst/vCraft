// Workshop positions: only around the craft village, read from a pasted Google
// Maps link in the browser. The server never opens a link.
export type Point = { latitude: number; longitude: number };
// The village with a few kilometres around it.
const AREA = { south: 20.93, north: 21.03, west: 105.86, east: 105.97 };
export const AREA_BOUNDS: [[number, number], [number, number]] = [
  [AREA.south, AREA.west],
  [AREA.north, AREA.east],
];
export const VILLAGE_CENTER: Point = { latitude: 20.9765, longitude: 105.9135 };
export const AREA_MESSAGE =
  "Vị trí phải ở quanh làng Bát Tràng. Kiểm tra lại ghim trên bản đồ.";
export const inArea = ({ latitude, longitude }: Point) =>
  latitude >= AREA.south &&
  latitude <= AREA.north &&
  longitude >= AREA.west &&
  longitude <= AREA.east;
export const placeUrl = ({ latitude, longitude }: Point) =>
  `https://www.google.com/maps/search/?${new URLSearchParams({
    api: "1",
    query: `${latitude},${longitude}`,
  })}`;
const NUMBER = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const pair = (text: string | null, pattern: string): Point | null => {
  const found = text && new RegExp(pattern).exec(text);
  if (!found) return null;
  const [latitude, longitude] = [Number(found[1]), Number(found[2])];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { latitude, longitude }
    : null;
};
const COMMA = `^\\s*${NUMBER}\\s*,\\s*\\+?${NUMBER}\\s*$`;
// A point, "short" for a link that must be opened first, or null.
export function readMapsLink(text: string): Point | "short" | null {
  const typed = pair(text, COMMA);
  if (typed) return typed;
  const link = text.trim();
  const full = /^https?:\/\//i.test(link) ? link : "https://" + link;
  if (!URL.canParse(full)) return null;
  const url = new URL(full);
  if (/^(maps\.app\.goo\.gl|goo\.gl|g\.co)$/.test(url.hostname)) return "short";
  if (!/^(www\.|maps\.)?google\.[a-z.]{2,6}$/.test(url.hostname)) return null;
  // decodeURIComponent throws on a broken escape; such a link is not readable.
  let path;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  // The pin itself (!3d…!4d…) beats the centre of the view (@…).
  const pin = [
    ...path.matchAll(new RegExp(`!3d${NUMBER}!4d${NUMBER}`, "g")),
  ].at(-1)?.[0];
  return (
    pair(pin ?? null, `!3d${NUMBER}!4d${NUMBER}`) ??
    ["q", "query", "destination", "ll"]
      .map((name) => pair(url.searchParams.get(name), COMMA))
      .find(Boolean) ??
    pair(path, `/(?:place|search|dir)/${NUMBER},\\s*\\+?${NUMBER}(?:/|$)`) ??
    pair(path, `@${NUMBER},${NUMBER}`)
  );
}

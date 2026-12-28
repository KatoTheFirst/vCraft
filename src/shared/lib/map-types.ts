import { plain } from "@/shared/lib/plain";
import { inArea, type Point } from "@/shared/lib/bat-trang";
export type { Point };
export type MapArtisan = {
  id: string;
  slug: string;
  name: string;
  village: { name: string };
  latitude: number | null;
  longitude: number | null;
  isOpen?: boolean;
  acceptingOrders?: boolean;
  // Product lines the workshop currently shows to the public.
  categories?: string[];
  mainCategory?: string;
  image?: string;
};
// One workshop with a wrong position must not zoom the whole map out, so a point
// outside the village counts as no position.
export function hasPosition(
  a: MapArtisan,
): a is MapArtisan & { latitude: number; longitude: number } {
  return (
    a.latitude !== null &&
    a.longitude !== null &&
    inArea({ latitude: a.latitude, longitude: a.longitude })
  );
}
// The only place a Google Maps URL is built. It takes numbers that already
// passed hasPosition(), so nothing else can reach the query string.
export function directionsUrl(a: Point, origin?: Point) {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({
    api: "1",
    destination: `${a.latitude},${a.longitude}`,
    // Only a start the visitor picked; otherwise Google asks the device.
    ...(origin && { origin: `${origin.latitude},${origin.longitude}` }),
  })}`;
}
// Great-circle ("đường chim bay") distance, haversine with a 6371 km radius.
export function distanceKm(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const formatDistance = (km: number) =>
  km < 1
    ? `${Math.round(km * 1000)} m`
    : `${km.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km`;
// The map's filters. With a start point, the nearest come first and workshops
// without coordinates go last. All of it runs in the browser: the visitor's
// position is never sent to this server.
export function filterArtisans(
  artisans: MapArtisan[],
  f: {
    query?: string;
    openOnly?: boolean;
    category?: string;
    origin?: Point;
  },
) {
  const q = plain((f.query ?? "").trim());
  const rows = artisans
    .filter(
      (a) =>
        plain(a.name + " " + a.village.name).includes(q) &&
        (!f.openOnly || a.isOpen) &&
        (!f.category || a.categories?.includes(f.category)),
    )
    .map((a) => ({
      ...a,
      distance:
        f.origin && hasPosition(a) ? distanceKm(f.origin, a) : undefined,
    }));
  return f.origin
    ? rows.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
    : rows;
}

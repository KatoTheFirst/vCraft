export type MapArtisan = {
  id: string;
  slug: string;
  name: string;
  village: { name: string };
  latitude: number | null;
  longitude: number | null;
};
export function hasPosition(
  a: MapArtisan,
): a is MapArtisan & { latitude: number; longitude: number } {
  return (
    a.latitude !== null &&
    a.longitude !== null &&
    Number.isFinite(a.latitude) &&
    Number.isFinite(a.longitude) &&
    Math.abs(a.latitude) <= 90 &&
    Math.abs(a.longitude) <= 180
  );
}
// The only place a Google Maps URL is built. It takes numbers that already
// passed hasPosition(), so nothing else can reach the query string.
export function directionsUrl(a: { latitude: number; longitude: number }) {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: `${a.latitude},${a.longitude}` })}`;
}

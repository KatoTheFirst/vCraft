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

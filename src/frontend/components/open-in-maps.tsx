import { inArea, placeUrl, type Point } from "@/shared/lib/bat-trang";
// Shown wherever a workshop's position used to be two bare numbers.
export function OpenInMaps({
  latitude,
  longitude,
}: {
  [K in keyof Point]: number | null;
}) {
  if (latitude === null || longitude === null) return "Chưa cập nhật vị trí";
  return (
    <>
      <a
        href={placeUrl({ latitude, longitude })}
        target="_blank"
        rel="noopener noreferrer"
      >
        Mở trong Google Maps
        <span className="sr-only"> (mở trong tab mới)</span>
      </a>
      {!inArea({ latitude, longitude }) && " (ngoài vùng làng Bát Tràng)"}
    </>
  );
}

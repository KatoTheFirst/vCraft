"use client";
import { useCallback, useEffect, useState } from "react";
import { MapContainer, Marker, useMap, ZoomControl } from "react-leaflet";
import { AREA_BOUNDS, inArea, VILLAGE_CENTER } from "@/shared/lib/bat-trang";
import { openPin, Picker, Tiles } from "./leaflet-map";
import type { Point } from "@/shared/lib/map-types";
function Follow({ point }: { point?: Point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.panTo([point.latitude, point.longitude]);
  }, [map, point]);
  return null;
}
// One movable pin: click the map or drag the pin.
export default function LocationMap({
  point,
  onPick,
}: {
  point?: Point;
  onPick: (point: Point) => void;
}) {
  const [tileError, setTileError] = useState(false);
  const onTileError = useCallback(() => setTileError(true), []);
  const start = point && inArea(point) ? point : VILLAGE_CENTER;
  return (
    <div className="isolate overflow-hidden rounded-xl">
      <MapContainer
        center={[start.latitude, start.longitude]}
        zoom={15}
        minZoom={12}
        maxBounds={AREA_BOUNDS}
        className="h-72 w-full font-sans! md:h-88"
        zoomControl={false}
      >
        <ZoomControl position="bottomleft" />
        <Tiles onError={onTileError} />
        <Follow point={point} />
        <Picker onPick={onPick} />
        {point && (
          <Marker
            position={[point.latitude, point.longitude]}
            icon={openPin}
            title="Vị trí xưởng"
            draggable
            eventHandlers={{
              dragend: (e) => {
                const at = e.target.getLatLng();
                // Put back first: a refused place must not stay on the map.
                e.target.setLatLng([point.latitude, point.longitude]);
                onPick({ latitude: at.lat, longitude: at.lng });
              },
            }}
          />
        )}
      </MapContainer>
      {tileError && (
        <p role="status" className="m-0 bg-white p-2 text-sm">
          Không tải được bản đồ nền. Hãy dán link Google Maps ở dưới.
        </p>
      )}
    </div>
  );
}

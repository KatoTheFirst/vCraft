"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { divIcon, latLngBounds, type Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ArtisanMapProps } from "./artisan-map";
import { directionsUrl, hasPosition, type MapArtisan } from "./types";
const icon = divIcon({
  className: "vcraft-map-pin",
  html: '<span style="display:block;width:22px;height:22px;border:3px solid white;border-radius:50%;background:#754d41;box-shadow:0 1px 5px #333"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});
function View({ artisans, selected }: ArtisanMapProps) {
  const map = useMap();
  useEffect(() => {
    const points = artisans.filter(hasPosition);
    // The container may have been laid out after mount: measure before fitting.
    map.invalidateSize();
    const focus = points.find((a) => a.slug === selected);
    if (focus) map.setView([focus.latitude, focus.longitude], 15);
    else if (points.length)
      map.fitBounds(
        latLngBounds(points.map((a) => [a.latitude, a.longitude])),
        { padding: [50, 50], maxZoom: 15 },
      );
  }, [map, artisans, selected]);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}
function Pin({
  artisan,
  selected,
  onSelect,
  directory,
  showDirections,
}: { artisan: MapArtisan & { latitude: number; longitude: number } } & Omit<
  ArtisanMapProps,
  "artisans"
>) {
  const ref = useRef<LeafletMarker>(null);
  useEffect(() => {
    if (selected === artisan.slug) ref.current?.openPopup();
  }, [selected, artisan.slug]);
  return (
    <Marker
      ref={ref}
      position={[artisan.latitude, artisan.longitude]}
      icon={icon}
      eventHandlers={{ click: () => onSelect?.(artisan.slug) }}
    >
      <Popup>
        <strong>{artisan.name}</strong>
        <div className="mt-2 flex flex-col gap-2">
          <Link
            className="inline-block rounded bg-brand px-3 py-2 text-white! no-underline! grow text-center"
            href={
              directory
                ? `/artisan/${artisan.slug}`
                : `/map?slug=${encodeURIComponent(artisan.slug)}`
            }
          >
            {directory ? "Xem trang xưởng" : "Xem trên bản đồ"}
          </Link>
          {(directory || showDirections) && (
            <a
              href={directionsUrl(artisan)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded bg-brand px-3 py-2 text-center text-white! no-underline!"
            >
              Xem đường đi
              <span className="sr-only"> (Google Maps, mở trong tab mới)</span>
            </a>
          )}
        </div>
      </Popup>
    </Marker>
  );
}
export default function LeafletMap(props: ArtisanMapProps) {
  const [tileError, setTileError] = useState(false);
  if (!props.artisans.some(hasPosition))
    return (
      <div className="grid h-96 place-items-center rounded-xl bg-peach p-6 text-brand">
        Chưa cập nhật vị trí bản đồ.
      </div>
    );
  return (
    <div className="relative isolate overflow-hidden rounded-xl">
      <MapContainer
        center={[21, 105.9]}
        zoom={12}
        className="h-104 w-full md:h-136"
        scrollWheelZoom={true}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{
            tileerror: () => setTileError(true),
            load: () => {},
          }}
        />
        <View {...props} />
        {props.artisans.filter(hasPosition).map((a) => (
          <Pin
            key={a.id}
            artisan={a}
            selected={props.selected}
            onSelect={props.onSelect}
            directory={props.directory}
            showDirections={props.showDirections}
          />
        ))}
      </MapContainer>
      {tileError && (
        <p role="status" className="m-0 bg-white p-2 text-sm">
          Không tải được một số ô bản đồ. Hãy kiểm tra kết nối và tải lại trang.
        </p>
      )}
    </div>
  );
}

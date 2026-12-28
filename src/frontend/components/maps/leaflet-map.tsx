"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Tooltip,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  divIcon,
  latLngBounds,
  Util,
  type Marker as LeafletMarker,
} from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  TILE_ATTRIBUTION,
  TILE_REFERRER_POLICY,
  TILE_URL,
} from "@/frontend/lib/map-tiles";
import { OpenInMaps } from "@/frontend/components/open-in-maps";
import { Photo } from "@/frontend/components/photo";
import type { ArtisanMapProps } from "./artisan-map";
import {
  directionsUrl,
  hasPosition,
  type MapArtisan,
  type Point,
} from "@/shared/lib/map-types";
// Open and closed differ in shape, not only in colour: a solid drop with a dot,
// or a hollow square with a bar.
const pinSvg = {
  open: '<svg width="28" height="36" viewBox="0 0 28 36" aria-hidden="true"><path d="M14 35C10 27 2 22 2 13a12 12 0 0 1 24 0c0 9-8 14-12 22Z" fill="#754d41" stroke="#fff" stroke-width="2"/><circle cx="14" cy="13" r="5" fill="#fff"/></svg>',
  closed:
    '<svg width="28" height="36" viewBox="0 0 28 36" aria-hidden="true"><path d="M3 3h22v22h-7l-4 9-4-9H3Z" fill="#fff" stroke="#4a4a4a" stroke-width="3" stroke-linejoin="round"/><path d="M8 14h12" stroke="#4a4a4a" stroke-width="4"/></svg>',
};
const pin = (html: string) =>
  divIcon({
    className: "vcraft-map-pin",
    html,
    iconSize: [28, 36],
    iconAnchor: [14, 35],
    popupAnchor: [0, -30],
  });
export const openPin = pin(pinSvg.open);
const closedPin = pin(pinSvg.closed);
const openText = (isOpen?: boolean) => (isOpen ? "Đang mở cửa" : "Chưa mở cửa");
function Legend() {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 bg-white p-3 text-sm">
      {(["open", "closed"] as const).map((kind) => (
        <li key={kind} className="flex items-center gap-2">
          <span
            className="[&_svg]:h-6 [&_svg]:w-auto"
            // The two constants above, never user input.
            dangerouslySetInnerHTML={{ __html: pinSvg[kind] }}
          />
          {openText(kind === "open")}
        </li>
      ))}
    </ul>
  );
}
const here = divIcon({
  className: "vcraft-map-here",
  html: '<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:#1d5fa8;box-shadow:0 1px 5px #333"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
export function Picker({ onPick }: { onPick: (point: Point) => void }) {
  useMapEvents({
    click: (e) =>
      onPick({ latitude: e.latlng.lat, longitude: e.latlng.wrap().lng }),
  });
  return null;
}
const POPUP_ROOM = 165;
function View({ artisans, selected }: ArtisanMapProps) {
  const map = useMap();
  useEffect(() => {
    const points = artisans.filter(hasPosition);
    // The container may have been laid out after mount: measure before fitting.
    map.invalidateSize();
    const focus = points.find((a) => a.slug === selected);
    if (focus) {
      // Centre a little above the pin, so the open popup fits in the map.
      const at = map.project([focus.latitude, focus.longitude], 15);
      // Without animation: it would undo the shift that keeps the popup in view.
      map.setView(map.unproject(at.subtract([0, POPUP_ROOM]), 15), 15, {
        animate: false,
      });
    } else if (points.length)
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
  origin,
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
      icon={artisan.isOpen ? openPin : closedPin}
      title={`${artisan.name} – ${openText(artisan.isOpen)}`}
      eventHandlers={{ click: () => onSelect?.(artisan.slug) }}
    >
      <Popup
        minWidth={220}
        maxWidth={220}
        autoPanPaddingTopLeft={[10, 10]}
        // Below the popup there is room for the zoom buttons.
        autoPanPaddingBottomRight={[10, 70]}
      >
        {artisan.image && (
          <Photo
            src={artisan.image}
            alt=""
            width={220}
            height={112}
            sizes="220px"
            className="mb-2 h-20 w-full rounded object-cover md:h-28"
          />
        )}
        <strong className="block break-words">{artisan.name}</strong>
        <span className="block">{openText(artisan.isOpen)}</span>
        {artisan.mainCategory && (
          <span className="block">
            Dòng sản phẩm chính: {artisan.mainCategory}
          </span>
        )}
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
              href={directionsUrl(artisan, origin)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded bg-brand px-3 py-2 text-center text-white! no-underline!"
            >
              Xem đường đi
              <span className="sr-only"> (Google Maps, mở trong tab mới)</span>
            </a>
          )}
          <OpenInMaps {...artisan} />
        </div>
      </Popup>
    </Marker>
  );
}
// A refusal ("403 Access blocked") is a valid image, so <img> would show it and
// report success. Ask for one tile first and add the layer only if it is served.
export function Tiles({ onError }: { onError: () => void }) {
  const [served, setServed] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    const url = Util.template(TILE_URL, { s: "a", r: "", x: 0, y: 0, z: 0 });
    fetch(url, {
      referrerPolicy: TILE_REFERRER_POLICY,
      signal: abort.signal,
    }).then(
      (res) => (res.ok ? setServed(true) : onError()),
      () => {
        if (!abort.signal.aborted) onError();
      },
    );
    return () => abort.abort();
  }, [onError]);
  if (!served) return null;
  return (
    <TileLayer
      url={TILE_URL}
      attribution={TILE_ATTRIBUTION}
      referrerPolicy={TILE_REFERRER_POLICY}
      eventHandlers={{ tileerror: onError }}
    />
  );
}
export default function LeafletMap(props: ArtisanMapProps) {
  const [tileError, setTileError] = useState(false);
  const onTileError = useCallback(() => setTileError(true), []);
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
        className="h-104 w-full font-sans! md:h-136"
        scrollWheelZoom={true}
        // At the bottom, so an open popup does not lie under the buttons.
        zoomControl={false}
      >
        <ZoomControl position="bottomleft" />
        <Tiles onError={onTileError} />
        <View {...props} />
        {props.onPick && <Picker onPick={props.onPick} />}
        {props.origin && (
          <Marker
            position={[props.origin.latitude, props.origin.longitude]}
            icon={here}
          >
            <Tooltip>Điểm xuất phát</Tooltip>
          </Marker>
        )}
        {props.artisans.filter(hasPosition).map((a) => (
          <Pin
            key={a.id}
            artisan={a}
            selected={props.selected}
            onSelect={props.onSelect}
            directory={props.directory}
            showDirections={props.showDirections}
            origin={props.origin}
          />
        ))}
      </MapContainer>
      {props.directory && <Legend />}
      {tileError && (
        <p role="status" className="m-0 bg-white p-2 text-sm">
          Không tải được bản đồ nền
        </p>
      )}
    </div>
  );
}

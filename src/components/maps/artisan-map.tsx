"use client";
import dynamic from "next/dynamic";
import type { MapArtisan } from "./types";
const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-96 place-items-center bg-peach" role="status">
      Đang tải bản đồ…
    </div>
  ),
});
export type ArtisanMapProps = {
  artisans: MapArtisan[];
  selected?: string;
  onSelect?: (slug: string) => void;
  directory?: boolean;
  showDirections?: boolean;
};
export function ArtisanMap(props: ArtisanMapProps) {
  return <LeafletMap {...props} />;
}

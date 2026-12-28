"use client";
import dynamic from "next/dynamic";
import type { MapArtisan, Point } from "@/shared/lib/map-types";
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
  // Where the visitor is, or the point they picked by hand.
  origin?: Point;
  onPick?: (point: Point) => void;
};
export function ArtisanMap(props: ArtisanMapProps) {
  return <LeafletMap {...props} />;
}

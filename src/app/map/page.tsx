import { publicMapArtisans } from "@/backend/services/maps";
import { MapDirectory } from "@/frontend/components/maps/map-directory";
export const metadata = { title: "Bản đồ xưởng" };
export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <MapDirectory
      key={typeof params.slug === "string" ? params.slug : ""}
      artisans={await publicMapArtisans()}
      slug={typeof params.slug === "string" ? params.slug : undefined}
    />
  );
}

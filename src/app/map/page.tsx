import { publicMapArtisans } from "@/services/maps";
import { MapDirectory } from "@/components/maps/map-directory";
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

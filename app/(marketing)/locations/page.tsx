import { LocationHeader } from "@/components/locations/location-sections";
import { LocationsDirectory } from "@/components/locations/locations-directory";
import { ProRecruitCta } from "@/components/seo/pro-recruit-cta";
import { getLiveLocationDirectory, groupByState } from "@/lib/data/locations";
import { publicPaths } from "@/lib/public-paths";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Home Service Pros by Location",
  description:
    "Find licensed local professionals in your state and city. Browse plumbing, HVAC, electrical, cleaning, roofing, and more near you.",
  path: publicPaths.locations,
  keywords: ["home services by city", "local contractors", "find a pro near me"],
});

/**
 * Admin-managed directory (Admin → Locations). Rendered on every request from the backend
 * `GET public/locations` (no-store fetch), so a refresh always shows the live list; the browser
 * then re-checks the same API (see LocationsDirectory).
 */
export const dynamic = "force-dynamic";

export default async function LocationsHubPage() {
  const directory = await getLiveLocationDirectory();
  // Only what the client search needs (no ZIPs).
  const states = groupByState(directory).map((state) => ({
    code: state.code,
    name: state.name,
    slug: state.slug,
    cities: state.cities.map((city) => ({ city: city.city, slug: city.slug })),
  }));

  return (
    <>
      <LocationHeader
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Locations", path: publicPaths.locations },
        ]}
        eyebrow="Locations"
        title="Find a licensed pro near you"
        description="Search your city or pick your state to compare local professionals and request written estimates."
      />
      <LocationsDirectory states={states} />
      <ProRecruitCta />
    </>
  );
}

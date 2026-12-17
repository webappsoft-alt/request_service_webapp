import { notFound } from "next/navigation";
import { LinkChips, LocationHeader } from "@/components/locations/location-sections";
import { ProRecruitCta } from "@/components/seo/pro-recruit-cta";
import { locationBreadcrumbs, locationMetadata, resolveLocationRoute } from "@/lib/data/location-routes";
import { getLocationDirectory } from "@/lib/data/locations";
import { publicPaths } from "@/lib/public-paths";
import type { PageParams } from "@/lib/page-props";

/** Same as city pages: render on first request, then cache. Avoids slow API hangs during `next build`. */
export function generateStaticParams() {
  return [];
}

/** Admin-managed directory: re-render to pick up added / hidden cities. */
export const revalidate = 300;

export async function generateMetadata({ params }: PageParams<{ state: string }>) {
  return locationMetadata(await resolveLocationRoute(await params));
}

export default async function LocationStatePage({ params }: PageParams<{ state: string }>) {
  const route = await resolveLocationRoute(await params);
  if (!route) notFound();
  const { state } = route;
  const cities = (await getLocationDirectory()).citiesInState(state.slug);

  return (
    <>
      <LocationHeader
        breadcrumbs={locationBreadcrumbs(route)}
        eyebrow="Locations"
        title={`Home service pros in ${state.name}`}
        description={`Choose a ${state.name} city to compare licensed local professionals and request written estimates.`}
      />
      <LinkChips
        eyebrow={state.name}
        title={`Cities in ${state.name}`}
        items={cities.map((city) => ({
          label: city.city,
          href: publicPaths.locationCity(state.slug, city.slug),
        }))}
      />
      {/* 2026-12-14: removed the "Popular services in {first city}" grid — it showed one city's
          services on a state page. Each city page has the full services directory. */}
      <ProRecruitCta place={state.name} />
    </>
  );
}

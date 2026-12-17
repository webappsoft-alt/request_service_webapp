import { PublicProfessionalDetail } from "@/components/marketplace/public-professional-detail";
import { JsonLd } from "@/components/seo/json-ld";
import { getLocationDirectory } from "@/lib/data/locations";
import { fetchPublicProfessionalForSeo } from "@/lib/data/public-professional-seo";
import { getServiceCategoryById } from "@/lib/data/services";
import { breadcrumbJsonLd, liveProfessionalJsonLd } from "@/lib/json-ld";
import { publicPaths } from "@/lib/public-paths";
import { buildMetadata } from "@/lib/seo";

/**
 * Pro profile (rendered by ./page.tsx for /pros/{state}/{city}/{category}/{company} and the legacy
 * /pros/{slug}). Live Pros only: the sample companies and their made-up ratings have no page or JSON-LD.
 * `slug` = the Pro's API slug; `seoPath` = its clean canonical URL (null → /pros/{slug}).
 */
type ProfileTarget = { slug: string; seoPath: string | null };

export async function profileMetadata({ slug, seoPath }: ProfileTarget) {
  const pro = await fetchPublicProfessionalForSeo(slug);
  if (!pro) {
    return buildMetadata({
      title: "Professional profile",
      description: "View this professional’s profile and request a quote.",
      path: publicPaths.professional(slug, seoPath),
    });
  }

  const categoryNames = pro.categoryIds
    .map((id) => getServiceCategoryById(id)?.name)
    .filter((item): item is string => Boolean(item));
  const city = pro.city || "";
  const state = pro.state || "";
  const locationLabel = [city, state].filter(Boolean).join(", ");
  return buildMetadata({
    title: locationLabel ? `${pro.companyName} | ${locationLabel}` : pro.companyName,
    description: pro.description || "View this professional’s profile and request a quote.",
    path: publicPaths.professional(pro.slug || slug, pro.seoPath || seoPath),
    keywords: [
      pro.companyName,
      city ? `${city} home services` : "",
      city ? `${city}${state ? `, ${state}` : ""}` : "",
      ...categoryNames,
    ].filter(Boolean),
  });
}

function firstQuery(value: string | string[] | undefined) {
  return typeof value === "string" ? value : value?.[0];
}

export async function ProfileView({
  seoPath,
  slug,
  searchParams,
}: ProfileTarget & { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const place = {
    zip: firstQuery(query.zip),
    city: firstQuery(query.city),
    state: firstQuery(query.state),
    location: firstQuery(query.location),
  };

  // Same fetch as generateMetadata, served from the fetch cache.
  const liveProfessional = await fetchPublicProfessionalForSeo(slug);
  const liveCity = liveProfessional
    ? (await getLocationDirectory()).findCity(liveProfessional.city, liveProfessional.state)
    : undefined;

  return (
    <>
      {liveProfessional ? (
        <JsonLd
          data={[
            liveProfessionalJsonLd({ ...liveProfessional, slug: liveProfessional.slug || slug }),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              ...(liveCity
                ? [
                    { name: "Locations", path: publicPaths.locations },
                    { name: liveCity.state.name, path: publicPaths.locationState(liveCity.state.slug) },
                    { name: liveCity.city, path: publicPaths.locationCity(liveCity.state.slug, liveCity.slug) },
                  ]
                : [{ name: "Find a Professional", path: "/find-a-professional" }]),
              { name: liveProfessional.companyName, path: publicPaths.professional(liveProfessional.slug || slug, liveProfessional.seoPath || seoPath) },
            ]),
          ]}
        />
      ) : null}
      <PublicProfessionalDetail
        slug={slug}
        place={place}
      />
    </>
  );
}

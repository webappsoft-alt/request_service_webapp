import { notFound, redirect } from "next/navigation";
import { Clock, Globe, MapPin, Phone, Star } from "lucide-react";
import { ClaimBusinessActions } from "@/components/claim-business/claim-business-actions";
import { Container, Section } from "@/components/layout/container";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import {
  CLAIM_PAGES_PUBLIC,
  businessCategoryLabel,
  fetchClaimBusiness,
  orderedHours,
} from "@/lib/data/claim-businesses";
import { firstSearchValue } from "@/lib/data/markets";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import type { PageParams } from "@/lib/page-props";
import { publicPaths } from "@/lib/public-paths";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageParams<{ slug: string }>) {
  const { slug } = await params;
  const business = await fetchClaimBusiness(slug);
  if (!business) {
    return buildMetadata({ title: "Business not found", description: "This business listing is not available.", path: publicPaths.claimBusiness(slug), index: false });
  }
  if (!CLAIM_PAGES_PUBLIC) {
    // Only the owner's Set Password step renders here now; the listing itself lives on /pros/:slug.
    return buildMetadata({ title: `Set your password | ${business.name}`, description: "Finish setting up your Pro account.", path: publicPaths.claimBusiness(business.slug), index: false });
  }
  const place = [business.city, business.state].filter(Boolean).join(", ");
  const category = businessCategoryLabel(business);
  return buildMetadata({
    title: `${business.name}${place ? ` | ${category} in ${place}` : ""}`,
    description:
      business.description ||
      `${business.name} is a ${category.toLowerCase()} business${place ? ` in ${place}` : ""}. Owner? Claim this free profile to receive jobs on Request Service.`,
    path: publicPaths.claimBusiness(business.slug),
    keywords: [business.name, category, place, place ? `${category} ${place}` : ""].filter(Boolean),
  });
}

function localBusinessJsonLd(business: NonNullable<Awaited<ReturnType<typeof fetchClaimBusiness>>>) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: business.name,
    ...(business.phone ? { telephone: business.phone } : {}),
    ...(business.website ? { url: business.website } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: business.address.split(",")[0] || business.address,
      addressLocality: business.city,
      addressRegion: business.state,
      postalCode: business.zip,
      addressCountry: "US",
    },
    ...(business.location?.lat != null && business.location?.lng != null
      ? { geo: { "@type": "GeoCoordinates", latitude: business.location.lat, longitude: business.location.lng } }
      : {}),
    ...(business.rating > 0 && business.reviewsCount > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: business.rating, reviewCount: business.reviewsCount } }
      : {}),
  };
}

export default async function ClaimBusinessDetailPage({ params, searchParams }: PageParams<{ slug: string }>) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const business = await fetchClaimBusiness(slug);
  if (!business) notFound();
  // Claim pages paused (claim, set password and outreach links alike): the business shows as a Pro
  // listing instead. The API refuses claim / setup calls while paused (BUSINESS_CLAIM_ENABLED).
  if (!CLAIM_PAGES_PUBLIC) {
    redirect(business.proSlug ? publicPaths.professional(business.proSlug) : "/find-a-professional");
  }

  const place = [business.city, business.state].filter(Boolean).join(", ");
  const hours = orderedHours(business.operatingHours);
  const website = business.website && /^https?:\/\//i.test(business.website) ? business.website : "";
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Claim your business", path: publicPaths.claimBusinesses },
    { name: business.name, path: publicPaths.claimBusiness(business.slug) },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <JsonLd data={localBusinessJsonLd(business)} />
      <section className="pt-6 pb-2 md:pt-7">
        <Container className="flex flex-col gap-5">
          <Breadcrumbs items={crumbs} />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{businessCategoryLabel(business)}</Badge>
              {business.category && business.subCategory ? <Badge variant="outline">{business.category.name}</Badge> : null}
            </div>
            <h1 className="text-3xl font-semibold text-balance md:text-4xl">{business.name}</h1>
            {business.rating > 0 ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                <span className="font-semibold text-foreground">{business.rating.toFixed(1)}</span>
                {business.reviewsCount ? `· ${business.reviewsCount.toLocaleString()} Google reviews` : ""}
              </p>
            ) : null}
          </div>
        </Container>
      </section>

      <Section density="tight">
        <Container className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
          <div className="flex flex-col gap-6">
            {business.description ? (
              <p className="text-base leading-7 text-pretty text-muted-foreground">{business.description}</p>
            ) : null}

            <dl className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs sm:grid-cols-2">
              <div className="flex gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Address</dt>
                  <dd className="text-sm text-foreground">
                    {business.address || place || "Not listed"}
                    {business.zip && !business.address.includes(business.zip) ? ` ${business.zip}` : ""}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Phone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</dt>
                  <dd className="text-sm text-foreground">
                    {business.phone ? (
                      <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="hover:text-primary">
                        {business.phone}
                      </a>
                    ) : (
                      "Not listed"
                    )}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Globe className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Website</dt>
                  <dd className="truncate text-sm text-foreground">
                    {website ? (
                      <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-primary">
                        {website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
                      </a>
                    ) : (
                      "Not listed"
                    )}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">City · State · ZIP</dt>
                  <dd className="text-sm text-foreground">{[business.city, business.state, business.zip].filter(Boolean).join(" · ") || "Not listed"}</dd>
                </div>
              </div>
            </dl>

            {hours.length ? (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
                  <Clock className="size-5 text-primary" aria-hidden="true" />
                  Hours
                </h2>
                <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
                  {hours.map(([day, value]) => (
                    <div key={day} className="contents">
                      <dt className="text-muted-foreground">{day}</dt>
                      <dd className="text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>

          <aside className="rounded-2xl border border-border bg-card p-5 shadow-xs lg:sticky lg:top-24" aria-label="Claim this business">
            <h2 className="mb-1 text-lg font-semibold">Is this your business?</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Claim it to manage your profile, receive quote requests and get hired by local homeowners.
            </p>
            <ClaimBusinessActions
              slug={business.slug}
              businessName={business.name}
              initialState={business.actionState}
              openSetup={firstSearchValue(query.setup) === "1"}
            />
          </aside>
        </Container>
      </Section>
    </>
  );
}

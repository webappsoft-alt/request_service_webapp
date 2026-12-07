import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { ClaimBusinessCard } from "@/components/claim-business/claim-business-card";
import { Container, Section } from "@/components/layout/container";
import { LocationHeader } from "@/components/locations/location-sections";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CLAIM_PAGES_PUBLIC, fetchClaimBusinesses } from "@/lib/data/claim-businesses";
import { firstSearchValue } from "@/lib/data/markets";
import { breadcrumbJsonLd } from "@/lib/json-ld";
import type { PageParams } from "@/lib/page-props";
import { publicPaths } from "@/lib/public-paths";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Claim Your Business | Colorado Home Service Companies",
  description:
    "Find your Colorado home service business and claim your free Pro profile. Receive quote requests and jobs from local homeowners.",
  path: publicPaths.claimBusinesses,
  keywords: ["claim your business", "Colorado contractors", "free pro profile", "home service business listing"],
  index: CLAIM_PAGES_PUBLIC,
});

const PAGE_SIZE = 12;

function pageHref(page: number, search: string, city: string) {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (city) params.set("city", city);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${publicPaths.claimBusinesses}?${query}` : publicPaths.claimBusinesses;
}

/** Open (unclaimed) Colorado businesses; claimed + password-set businesses never show here. */
export default async function ClaimBusinessDirectoryPage({ searchParams }: PageParams) {
  // Paused: these businesses are listed in Find a Professional (lib/data/claim-businesses.ts).
  if (!CLAIM_PAGES_PUBLIC) redirect("/find-a-professional");
  const params = await searchParams;
  const search = (firstSearchValue(params.q) || "").trim().slice(0, 80);
  const city = (firstSearchValue(params.city) || "").trim().slice(0, 60);
  const page = Math.max(1, Math.min(10000, Number(firstSearchValue(params.page)) || 1));
  const { items, pagination } = await fetchClaimBusinesses({ page, search, city, limit: PAGE_SIZE });

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Claim your business", path: publicPaths.claimBusinesses },
        ])}
      />
      <LocationHeader
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Claim your business", path: publicPaths.claimBusinesses },
        ]}
        eyebrow="For business owners"
        title="Claim your business"
        description="Find your company, claim your free Pro profile, and start receiving quote requests and jobs from local homeowners."
      />
      <Section density="tight">
        <Container className="flex flex-col gap-6">
          <form
            action={publicPaths.claimBusinesses}
            method="get"
            className="grid gap-3 rounded-2xl border border-border bg-card p-3 shadow-xs sm:grid-cols-[1fr_14rem_auto]"
            role="search"
          >
            <label className="sr-only" htmlFor="claim-search">
              Business name
            </label>
            <Input id="claim-search" name="q" defaultValue={search} placeholder="Business name" className="h-11" />
            <label className="sr-only" htmlFor="claim-city">
              City
            </label>
            <Input id="claim-city" name="city" defaultValue={city} placeholder="City, e.g. Denver" className="h-11" />
            <Button type="submit" size="xl">
              <Search aria-hidden="true" />
              Search
            </Button>
          </form>

          <p className="text-sm text-muted-foreground" aria-live="polite">
            {pagination.total.toLocaleString()} unclaimed {pagination.total === 1 ? "business" : "businesses"}
            {city ? ` in ${city}` : ""}
            {search ? ` matching “${search}”` : ""}
          </p>

          {items.length ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="claim-business-list">
              {items.map((business) => (
                <ClaimBusinessCard key={business.id} business={business} />
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
              No unclaimed businesses match your search. Try another name or city.
            </div>
          )}

          {pagination.totalPages > 1 ? (
            <nav className="flex items-center justify-between gap-3" aria-label="Pages">
              {page > 1 ? (
                <Button asChild variant="outline" size="lg">
                  <Link href={pageHref(page - 1, search, city)}>Previous</Link>
                </Button>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted-foreground">
                Page {page} of {pagination.totalPages}
              </span>
              {pagination.hasNextPage ? (
                <Button asChild variant="outline" size="lg">
                  <Link href={pageHref(page + 1, search, city)}>Next</Link>
                </Button>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </Container>
      </Section>
    </>
  );
}

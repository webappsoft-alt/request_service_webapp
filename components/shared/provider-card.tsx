"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2, Check, MapPin, MapPinned, Navigation, ShieldCheck, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
// Premium badge hidden on the customer side (client request) — ranking still applies.
// import { PremiumBadge } from "@/components/shared/premium-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CredentialMark, credentialLabel } from "@/components/shared/credential-mark";
import { ProviderLogo } from "@/components/shared/provider-logo";
import { Rating } from "@/components/shared/rating";
import { getProviderPresence } from "@/lib/data/service-directory";
import { getProviderCardCover } from "@/lib/data/provider-media";
import { getServiceCategoryById } from "@/lib/data/services";
import type { ExplorePlace } from "@/lib/data/profile-explore";
import { formatProviderCardLocation, formatStartingPrice } from "@/lib/format";
import { usStateName } from "@/lib/data/us-states";
import { servicesForProviderHref } from "@/lib/search";
import { cn } from "@/lib/utils";
import type { Provider } from "@/lib/types";
import { publicPaths } from "@/lib/public-paths";
import { canOptimizeImage } from "@/lib/image-hosts";
import { blockUnclaimedListing, isUnclaimedListing } from "@/lib/unclaimed-listing";

/** Unique labels already scoped to this pro — leftover is list.length − 2. */
function cardServiceLabels(labels: string[]): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const raw of labels) {
    const label = raw.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(label);
  }
  return next;
}

export type CardOrigin = { lat: number; lng: number };

/** Great-circle distance in miles. */
function milesBetween(a: CardOrigin, b: CardOrigin) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * "4.2 mi away" when the page has a searched / detected point: measured to the Pro's location.
 * The API's location.distanceMiles is only a fallback — it is 0 for every Pro whose service area
 * covers the point, so it can't tell near from far. "" without an origin or any location.
 */
function cardDistanceLabel(provider: Provider, origin?: CardOrigin | null): string {
  if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng)) return "";
  const known =
    Number.isFinite(provider.lat) && Number.isFinite(provider.lng) && !(provider.lat === 0 && provider.lng === 0);
  let miles: number | null = known ? milesBetween(origin, { lat: provider.lat, lng: provider.lng }) : null;
  if (miles == null && provider.distanceMiles != null && provider.distanceMiles > 0) {
    miles = provider.distanceMiles;
  }
  if (miles == null) return "";
  if (miles < 0.1) return "Under 0.1 mi away";
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles).toLocaleString("en-US")} mi away`;
}

/**
 * "Covers Denver, Boulder, Aurora..." — up to 3 covered city / area names, "..." when there are
 * more (was "Boulder, Louisville +3 more"); "Covers N ZIP codes" only when the listing has no
 * names; "" when unknown.
 */
/** "mobile, AL" → "Mobile, AL" (first letter of each word; "AL" / "McAllen" stay as they are). */
function capitalizeWords(text: string) {
  return text.replace(/(^|[\s,(/-])([a-z])/g, (_, lead: string, letter: string) => lead + letter.toUpperCase());
}

function coverageSummary(provider: Provider): string {
  const seen = new Set<string>();
  const names: string[] = [];
  const add = (value?: string) => {
    const name = value?.trim();
    if (!name || /^\d+$/.test(name) || seen.has(name.toLowerCase())) return;
    seen.add(name.toLowerCase());
    names.push(capitalizeWords(name));
  };
  (provider.coverageAreaNames ?? []).forEach(add);
  (provider.coveragePoints ?? []).forEach((point) => add(point.name));
  if (names.length) {
    return `Covers ${names.slice(0, 3).join(", ")}${names.length > 3 ? "..." : ""}`;
  }
  const zips = provider.serviceArea?.length || 0;
  return zips ? `Covers ${zips} ZIP code${zips === 1 ? "" : "s"}` : "";
}

function professionalHref(slug: string, place?: ExplorePlace, seoPath?: string | null) {
  const params = new URLSearchParams();
  if (place?.zip && /^\d{5}$/.test(place.zip)) params.set("zip", place.zip);
  if (place?.city) params.set("city", place.city);
  if (place?.state) params.set("state", place.state);
  if (place?.location && !place.city && !place.zip) params.set("location", place.location);
  const query = params.toString();
  const path = publicPaths.professional(slug, seoPath);
  return query ? `${path}?${query}` : path;
}

function ProviderCardLocation({
  city,
  state,
  servesLabel,
  className,
}: {
  city?: string | null;
  state?: string | null;
  /** Location search active: the covered place instead of the business address. */
  servesLabel?: string;
  className?: string;
}) {
  const label = capitalizeWords(servesLabel ? `Serves ${servesLabel}` : formatProviderCardLocation(city, state));
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1 text-sm text-muted-foreground",
        className,
      )}
      title={label}
    >
      <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate">{label}</span>
    </span>
  );
}

/** Directory row text: the pro's own words, or a plain trade + city sentence when there are too few. */
function listCardDescription(provider: Provider, trade?: string): string {
  const own = provider.description?.trim() || "";
  if (own.length >= 60) return own;
  const kind = trade ? `${trade} professional` : "home services professional";
  const city = provider.city?.trim() ? capitalizeWords(provider.city.trim()) : "";
  return city
    ? `${kind} serving homeowners in ${city} and nearby areas.`
    : `${kind} serving local homeowners.`;
}

/** Up to 3 facts for the directory row — only what the record says. */
function listCardHighlights(provider: Provider, hideCredentials: boolean): string[] {
  const state = usStateName(provider.state);
  return [
    hideCredentials ? "" : credentialLabel(provider.licensed, provider.insured),
    state ? `Local ${state} business` : "",
    !isUnclaimedListing(provider) && provider.yearsInBusiness > 0
      ? `${provider.yearsInBusiness} ${provider.yearsInBusiness === 1 ? "year" : "years"} in business`
      : "",
    "Estimates available on request",
  ]
    .filter(Boolean)
    .slice(0, 3);
}

/** Case/punctuation-insensitive key for matching a service label to a filter. */
function serviceKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function ServiceBadges({
  services,
  highlighted,
  hidden,
  className,
}: {
  services: string[];
  highlighted?: string;
  hidden: string[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {services.map((service) => (
        <Badge
          key={service}
          variant="secondary"
          className={cn(
            service === highlighted &&
              "bg-primary text-primary-foreground ring-1 ring-primary/30 dark:bg-primary dark:text-primary-foreground",
          )}
        >
          {service}
        </Badge>
      ))}
      {hidden.length ? (
        <Badge variant="secondary" title={hidden.join(", ")}>
          +{hidden.length} more
        </Badge>
      ) : null}
    </div>
  );
}

/** Company logo for the photo card; falls back to the initials when there is none or it fails to load. */
function CardLogo({ provider }: { provider: Provider }) {
  const [failed, setFailed] = useState(false);
  const src = provider.logoUrl;
  return (
    <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card">
      {src && !failed ? (
        <Image
          src={src}
          alt={`${provider.companyName} logo`}
          fill
          sizes="40px"
          className="object-cover"
          unoptimized={!canOptimizeImage(src)}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex size-full items-center justify-center bg-primary text-xs font-semibold text-primary-foreground">
          {provider.logoInitials}
        </span>
      )}
    </span>
  );
}

export function ProviderCard({
  provider,
  visual = false,
  hideCredentials = false,
  active = false,
  place,
  className,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onBeforeNavigate,
  highlightService,
  servesLabel,
  showLogo = false,
  origin,
}: {
  /**
   * Searched / detected point (City, ZIP or the visitor's location — not a whole state): the photo
   * card shows "X.X mi away" in its badge row.
   */
  origin?: CardOrigin | null;
  provider: Provider;
  visual?: boolean;
  /** Photo card only: the company logo (or initials) beside the name (home-v3 featured pros). */
  showLogo?: boolean;
  hideCredentials?: boolean;
  active?: boolean;
  place?: ExplorePlace;
  className?: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  /** Stash list/detail data before navigating to the profile (Fixed Services pattern). */
  onBeforeNavigate?: () => void;
  /** Selected sub-service filter: its badge is shown first and highlighted when the pro offers it. */
  highlightService?: string;
  /**
   * The searched City + State (or state) — it's why this pro matched, so the card shows
   * "Serves Denver, CO" instead of the business address.
   */
  servesLabel?: string;
}) {
  const categories = provider.categoryIds
    .map((id) => getServiceCategoryById(id))
    .filter((category): category is NonNullable<typeof category> => Boolean(category));
  const allServices = cardServiceLabels(
    provider.serviceLabels?.length
      ? provider.serviceLabels
      : categories.map((category) => category.name),
  );
  const highlightKey = serviceKey(highlightService || "");
  const highlighted = highlightKey
    ? allServices.find((service) => serviceKey(service) === highlightKey)
    : undefined;
  // The filtered sub-service leads so it is never hidden behind "+N more".
  const orderedServices = highlighted
    ? [highlighted, ...allServices.filter((service) => service !== highlighted)]
    : allServices;
  const services = orderedServices.slice(0, 2);
  const hiddenServices = orderedServices.slice(services.length);
  // Card photo = main business gallery banner. Small logo overlay stays on ProviderLogo.
  const coverImage = getProviderCardCover(provider);
  // Visual marketplace cards always keep the photo header layout (previous design).
  const showCover = visual;
  const showListPhoto = !visual;
  const hasCredentials = provider.licensed || provider.insured;
  const hasRating = provider.rating > 0;
  const presence = getProviderPresence(provider.id);
  // One rating format for our reviews and the listing's source (Google) rating: "4.8 ★ (6,444 reviews)".
  // The source stays in the tooltip; a source rating is never mixed into our own reviews.
  const external = provider.externalRating;
  const cardRating = hasRating
    ? { average: provider.rating, count: provider.reviewCount, title: "Customer reviews on Request Service" }
    : external && external.average > 0
      ? {
          average: external.average,
          count: external.totalReviews,
          title: "Business rating",
        }
      : null;
  const profileHref = professionalHref(provider.slug, place, provider.seoPath);
  const unclaimed = isUnclaimedListing(provider);
  const baseLabel = [provider.city, provider.state].map((part) => part?.trim()).filter(Boolean).join(", ");
  const footerLabel = baseLabel ? `Based in ${capitalizeWords(baseLabel)}` : "";
  const contactName = provider.contact?.name?.trim() || "";
  const categoryBadge =
    categories[0]?.shortName ||
    categories[0]?.name ||
    services[0] ||
    "Pro";

  function handleProfileClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
    onBeforeNavigate?.();
  }

  if (showListPhoto && coverImage) {
    return (
      <Card
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={cn(
          "h-full flex-col gap-5 border-border-card p-5 transition-[transform,box-shadow] duration-300 ease-out sm:flex-row sm:items-stretch sm:gap-6",
          "hover:-translate-y-1 hover:elevate",
          onClick && "cursor-pointer",
          active && "-translate-y-1 elevate-lg",
          className,
        )}
      >
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted sm:aspect-auto sm:min-h-[13.5rem] sm:w-72 sm:shrink-0 lg:w-80">
          <Image
            src={coverImage}
            alt={provider.companyName}
            fill
            sizes="(max-width: 640px) 90vw, 288px"
            className="object-cover!"
            style={{ objectFit: "cover" }}
            unoptimized={!canOptimizeImage(coverImage)}
          />
          <span className="absolute top-3 left-3 rounded-md bg-card/95 px-2.5 py-1 text-xs font-medium shadow-sm backdrop-blur-sm">
            {categoryBadge}
          </span>
          {/* Nobody has claimed this listing, so we can't say the business is available. */}
          {presence.online && !unclaimed ? (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-card/95 px-2.5 py-1 text-xs font-medium shadow-sm backdrop-blur-sm">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Available now
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <h3 className="flex flex-wrap items-center gap-2 text-xl leading-snug font-semibold tracking-tight">
                {provider.companyName}
                {/* Client request: no Premium badge on the customer side (ranking unchanged). */}
                {/* {provider.isPremium ? <PremiumBadge size="xs" /> : null} */}
              </h3>
              {contactName ? (
                <p className="text-sm text-muted-foreground">
                  Contact: <span className="text-foreground/80">{contactName}</span>
                  {provider.contact?.role ? (
                    <span className="text-muted-foreground"> · {provider.contact.role}</span>
                  ) : null}
                </p>
              ) : null}
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {cardRating ? (
                  <span
                    className="inline-flex items-center gap-1 font-medium text-foreground"
                    title={cardRating.title}
                  >
                    <Star className="size-3.5 fill-current text-warning" aria-hidden="true" />
                    {cardRating.average.toFixed(1)}
                    <span className="font-normal text-muted-foreground">
                      ({cardRating.count.toLocaleString("en-US")} {cardRating.count === 1 ? "review" : "reviews"})
                    </span>
                  </span>
                ) : null}
                <ProviderCardLocation city={provider.city} state={provider.state} servesLabel={servesLabel} />
              </span>
            </div>
            <p className="line-clamp-2 max-w-xl text-sm leading-6 text-muted-foreground">
              {listCardDescription(provider, categories[0]?.name)}
            </p>
            <ul className="flex flex-col gap-0.5">
              {listCardHighlights(provider, hideCredentials).map((point) => (
                <li key={point} className="flex items-start gap-1.5 text-sm leading-5 text-muted-foreground">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            {services.length ? (
              <ServiceBadges services={services} highlighted={highlighted} hidden={hiddenServices} />
            ) : null}
            {footerLabel ? (
              <p className="mt-auto inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-foreground">
                <Building2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                {footerLabel}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-row items-end justify-between gap-4 border-t border-border-soft pt-4 sm:w-44 sm:flex-col sm:border-t-0 sm:pt-0">
            <div className="flex flex-col items-start gap-1 sm:items-end sm:text-right">
              <span className="text-xs text-muted-foreground">
                {unclaimed ? "Pricing" : provider.startingPrice ? "Typical start" : "Booking"}
              </span>
              {!unclaimed && provider.startingPrice ? (
                <span className="text-2xl leading-none font-semibold tabular-nums">
                  {formatStartingPrice(provider.startingPrice)}
                </span>
              ) : (
                <span className="text-lg leading-tight font-semibold">
                  {unclaimed ? "Quote on request" : "Direct booking"}
                </span>
              )}
              {/* Client request: customers never see that a listing is unclaimed. */}
              {unclaimed ? null : (
                <span className="mt-1 inline-flex items-center rounded-md border border-border-soft px-2 py-0.5 text-xs text-muted-foreground">
                  Registered pro
                </span>
              )}
            </div>
            <Button asChild className="h-10 shrink-0 rounded-lg px-4">
              <Link href={profileHref} onClick={handleProfileClick}>
                View profile
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (showCover) {
    // Photo marketplace card — one structure for every Pro (site and scraped alike), in this order:
    // photo · name + category chip · location (+ distance) · rating + Verified · coverage · View Profile /
    // Request Quote. Previous: an extra services / coverage text block and a "New on Request Service" pill,
    // which made site Pros and scraped listings look different and left gaps above the buttons.
    const verified = !hideCredentials && hasCredentials;
    const distanceLabel = cardDistanceLabel(provider, origin);
    const coverage = coverageSummary(provider);
    const distancePill = distanceLabel ? (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium whitespace-nowrap text-foreground/80">
        <Navigation className="size-3" aria-hidden="true" />
        {distanceLabel}
      </span>
    ) : null;
    return (
      <Card
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={cn(
          // Soft border (as on the estimate views); previous: border-border-card (darker).
          "h-full gap-2.5 rounded-2xl border-border-soft p-2.5 shadow-none transition-[transform,box-shadow] duration-300 ease-out sm:p-3",
          "hover:-translate-y-1 hover:elevate",
          onClick && "cursor-pointer",
          active && "-translate-y-1 elevate-lg",
          className,
        )}
      >
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-muted">
          <Image
            src={coverImage}
            alt={provider.companyName}
            fill
            sizes="(max-width: 768px) 82vw, 25vw"
            className="object-cover!"
            style={{ objectFit: "cover" }}
            unoptimized={!canOptimizeImage(coverImage)}
          />
          {/* Client request: no Premium badge on the customer side (ranking unchanged). */}
          {/* {provider.isPremium ? (
            <PremiumBadge tone="solid" size="xs" className="absolute top-2.5 left-2.5 z-10" />
          ) : null} */}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-0.5">
          {/*
            Header: (logo) + name aligned to the top, category chip directly under the name
            (was: chip pushed to the right edge). Logo, name and chip form one block of the same height.
          */}
          <div className={cn("flex items-start", showLogo ? "gap-2.5" : "gap-3")}>
            {showLogo ? <CardLogo provider={provider} /> : null}
            {/* Name on one line (full name on hover) so the chip sits right under it with no empty
                line between (was: 2 lines reserved → a gap under one-line names). */}
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <h3
                className={cn(
                  "w-full min-w-0 truncate leading-snug font-semibold tracking-tight capitalize",
                  showLogo ? "text-base" : "text-lg",
                )}
                title={provider.companyName}
              >
                {provider.companyName}
              </h3>
              <span className="max-w-full truncate rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground/80">
                {categoryBadge}
              </span>
            </div>
          </div>

          {/*
            Metadata group — location, rating, coverage: 22px rows, 6px apart (medium; was 6px gaps
            on 24px rows, then no gap). Title → group and group → buttons: 12px each (gap-3).
          */}
          <div className="flex flex-col gap-1.5">
          {/* Rows flow from the left with one gap (no right-edge push). Row 1: location + distance. */}
          <div className="flex h-5.5 min-w-0 items-center justify-between gap-2">
            <ProviderCardLocation
              city={provider.city}
              state={provider.state}
              servesLabel={servesLabel}
              className="leading-5"
            />
            {distancePill}
          </div>

          {/* Rating slot (same place on every card) + Verified. One line, fixed height. */}
          <div className="flex h-5.5 min-w-0 items-center justify-between gap-2 overflow-hidden">
            {cardRating ? (
              <span className="inline-flex min-w-0 items-center gap-1 text-sm" title={cardRating.title}>
                <span className="font-semibold">{cardRating.average.toFixed(1)}</span>
                <Star className="size-3.5 shrink-0 fill-warning text-warning" aria-hidden="true" />
                {cardRating.count > 0 ? (
                  <span className="truncate text-muted-foreground">
                    ({cardRating.count.toLocaleString("en-US")} {cardRating.count === 1 ? "review" : "reviews"})
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 text-sm whitespace-nowrap text-muted-foreground">
                <Star className="size-3.5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
                No reviews yet
              </span>
            )}
            {verified ? (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                title={credentialLabel(provider.licensed, provider.insured)}
              >
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Verified
              </span>
            ) : null}
          </div>

          {/* Coverage — same row on every card; muted note when the Pro has none on record. */}
          <p
            className={cn(
              "flex h-5.5 min-w-0 items-center gap-1.5 text-sm",
              coverage ? "text-foreground" : "text-muted-foreground",
            )}
            title={coverage || undefined}
          >
            <MapPinned className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 truncate">{coverage || "Service area on profile"}</span>
          </p>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-2">
            <Button variant="outline" asChild size="sm" className="h-9 min-w-0">
              <Link
                href={profileHref}
                onClick={handleProfileClick}
                className="justify-center whitespace-nowrap"
              >
                View Profile
              </Link>
            </Button>
            <Button asChild size="sm" className="h-9 min-w-0">
              <Link
                href={servicesForProviderHref(provider)}
                onClick={(event) => {
                  event.stopPropagation();
                  // Unclaimed listing: toast instead of the quote form.
                  blockUnclaimedListing(provider, event);
                }}
                className="justify-center whitespace-nowrap"
              >
                Request Quote
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        "h-full border-border-card transition-[transform,box-shadow] duration-300 ease-out",
        showCover && "gap-0 pt-0",
        "pb-2",
        "hover:-translate-y-1 hover:elevate",
        onClick && "cursor-pointer",
        active && "-translate-y-1 elevate-lg",
        className,
      )}
    >
      {showCover ? (
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <Image
            src={coverImage}
            alt={provider.companyName}
            fill
            sizes="(max-width: 768px) 82vw, 25vw"
            className="object-cover!"
            style={{ objectFit: "cover" }}
            unoptimized={!canOptimizeImage(coverImage)}
          />
          <span
            className="absolute inset-0 bg-linear-to-t from-black/35 via-transparent to-black/25"
            aria-hidden="true"
          />
          {hasRating ? (
            <span className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded-md bg-black/40 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              <Star className="size-3 fill-warning text-warning" aria-hidden="true" />
              {provider.rating.toFixed(1)}
              <span className="text-white/75">
                ({provider.reviewCount.toLocaleString("en-US")})
              </span>
            </span>
          ) : null}
          {!hideCredentials && hasCredentials ? (
            <CredentialMark
              licensed={provider.licensed}
              insured={provider.insured}
              tone="photo"
              className="absolute top-2 right-2 z-10"
            />
          ) : null}
          <ProviderLogo
            provider={provider}
            size="sm"
            className="absolute bottom-2.5 left-2.5 z-10 shadow-sm"
          />
        </div>
      ) : null}
{/*  */}
      <div className={cn("flex min-h-0 flex-1 flex-col gap-3 px-3 pt-3 pb-3 sm:px-4", !showCover && "pt-0")}>
        <div className="flex shrink-0 items-start gap-3">
          {showCover ? null : <ProviderLogo provider={provider} size="xl" />}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h3
              className="min-w-0 capitalize text-sm leading-snug font-semibold sm:text-[0.95rem]"
              title={provider.companyName}
            >
              <span className="line-clamp-2 break-words">{provider.companyName}</span>
            </h3>
            {/* Client request: no Premium badge on the customer side (ranking unchanged). */}
            {/* {provider.isPremium ? <PremiumBadge size="xs" className="self-start" /> : null} */}
            <ProviderCardLocation
              city={provider.city}
              state={provider.state}
              servesLabel={servesLabel}
              className="leading-5"
            />
          </div>
        </div>

        {showCover ? null : (
          <div className="flex flex-wrap items-center gap-2">
            {hasRating ? (
              <Rating value={provider.rating} count={provider.reviewCount} />
            ) : null}
            {hasCredentials ? (
              <CredentialMark licensed={provider.licensed} insured={provider.insured} />
            ) : null}
          </div>
        )}

        {visual ? null : (
          <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">
            {provider.description}
          </p>
        )}

        {services.length ? (
          <ServiceBadges
            className="min-h-11 shrink-0 content-start"
            services={services}
            highlighted={highlighted}
            hidden={hiddenServices}
          />
        ) : (
          <div className="min-h-11 shrink-0" aria-hidden="true" />
        )}

        {/* Unclaimed listings have no years / team on record — skip the line instead of "0 years". */}
        {visual || isUnclaimedListing(provider) ? null : (
          <p className="text-sm leading-5 text-muted-foreground">
            {provider.yearsInBusiness} years in business · {provider.employeeCount} team
          </p>
        )}

        <div className="mt-auto flex w-full flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            asChild
            size="sm"
            className="h-8 w-full sm:min-w-0 sm:flex-1"
          >
            <Link
              href={servicesForProviderHref(provider)}
              onClick={(event) => {
                event.stopPropagation();
                // Unclaimed listing: toast instead of the quote form.
                blockUnclaimedListing(provider, event);
              }}
              className="justify-center whitespace-nowrap"
            >
              Request service
            </Link>
          </Button>
          <Button asChild size="sm" className="h-8 w-full sm:min-w-0 sm:flex-1">
            <Link
              href={profileHref}
              onClick={handleProfileClick}
              className="justify-center whitespace-nowrap"
            >
              View profile
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

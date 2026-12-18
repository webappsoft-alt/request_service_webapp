"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Clock,
  LayoutGrid,
  ListFilter,
  Rows3,
  Star,
  Tag,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { ServiceJobCard } from "@/components/marketplace/service-job-card";
import { ServicesHero } from "@/components/marketplace/services-hero";
import { ServicesQualifyDialog } from "@/components/marketplace/services-qualify-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import {
  ProviderCardSkeleton,
  ProviderListCardSkeleton,
  ServiceJobCardSkeletonList,
} from "@/components/shared/loading-skeletons";
import { ProviderCard } from "@/components/shared/provider-card";
import { writePendingQuote } from "@/lib/booking/format-quote-answers";
import { parsePlaceInput } from "@/lib/data/profile-explore";
import { getJobRecord, slugifyJob } from "@/lib/data/jobs";
import { bannerUrlFromRecord, getStartingPrice } from "@/lib/data/provider-media";
import { getAllProviders } from "@/lib/data/providers";
import {
  findSubServiceValue,
  getCommonFilters,
  getSubServiceOption,
  type DirectoryFilter,
} from "@/lib/data/service-directory";
import { serviceCategories } from "@/lib/data/services";
import { formatStartingPrice } from "@/lib/format";
import {
  cityStateFromLabel,
  extractZip,
  resolveSearchIntent,
  servicesHref,
  type SearchIntent,
} from "@/lib/search";
import { usStateName } from "@/lib/data/us-states";
import { cn } from "@/lib/utils";
import type { Provider, ServiceCategory, ServiceCategorySlug } from "@/lib/types";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchParentCategories,
  fetchSubcategories,
  invalidateSubcategories,
  selectParentCategories,
  type PublicCategory,
} from "@/store/categoriesSlice";
import {
  clearLocation,
  detectCurrentLocation,
  LOCATION_WAIT_MS,
  hasServiceGeoLocation,
  hydrateLocationIfEmpty,
  isCommittedLocation,
  setRouteLocation,
  locationDisplayLabel,
  locationServesLabel,
} from "@/store/locationSlice";
import {
  buildPublicFixedServicesQueryKey,
  fetchPublicFixedServices,
  publicFixedServicePath,
  setPublicFixedServiceDetail,
  type PublicFixedService,
  type PublicFixedServiceSortBy,
  type PublicFixedServicesQuery,
} from "@/store/publicFixedServicesSlice";
import {
  fetchPublicProfessionals,
  fetchPublicProfessionalBySlug,
  publicProfessionalToProvider,
  type PublicProfessional,
  type PublicProfessionalActiveService,
} from "@/store/publicProfessionalsSlice";
import type { ServiceJobListing } from "@/components/marketplace/service-job-card";

/** Wait after the last search / filter change before calling the API (typing = one request). */
const SEARCH_DEBOUNCE_MS = 350;

type SortKey = "price-asc" | "price-desc" | "rating";
type ViewKey = "grid" | "list";

function fixedServiceFromActive(
  service: PublicProfessionalActiveService,
  professional: PublicProfessional,
): PublicFixedService {
  return {
    id: service.id,
    servicesName: service.servicesName,
    slug: service.slug || service.id,
    category: service.category
      ? {
          id: service.category.id,
          name: service.category.name,
          slug: service.category.slug,
        }
      : null,
    subcategory: null,
    price: service.price,
    unit: service.unit,
    images: service.images,
    covered: service.commonServices,
    faqs: [],
    commonServices: service.commonServices,
    workingArea: service.workingArea,
    availabilityType: "office",
    provider: {
      id: professional.id,
      companyName: professional.companyName,
      slug: professional.slug,
      seoPath: professional.seoPath ?? null,
      avatarUrl: professional.avatarUrl,
      rating: {
        average: professional.performanceMetrics.rating.average,
        totalReviews: professional.performanceMetrics.rating.totalReviews,
      },
      location: {
        city: professional.location.city,
        state: professional.location.state,
        country: professional.location.country,
        zip: professional.location.zip,
        address: professional.location.address,
        coordinates: professional.location.coordinates,
      },
      profile: {
        yearsInBusiness: professional.profile?.yearsInBusiness ?? 0,
        licensed:
          professional.profile?.licensed ??
          professional.verificationBadge.licensed,
        insured:
          professional.profile?.insured ??
          professional.verificationBadge.insured,
      },
    },
    distanceMiles: professional.location.distanceMiles,
  };
}

function serviceMatchesProvider(
  service: PublicFixedService,
  providerKey: string,
  providerLabel = "",
) {
  const key = providerKey.trim().toLowerCase();
  const label = providerLabel.trim().toLowerCase();
  const provider = service.provider;
  if (!provider) return false;
  if (provider.id === providerKey.trim()) return true;
  if (provider.slug?.toLowerCase() === key) return true;
  if (label && provider.companyName?.toLowerCase() === label) return true;
  return false;
}

const viewOptions: { value: ViewKey; label: string; icon: LucideIcon }[] = [
  { value: "grid", label: "Grid view", icon: LayoutGrid },
  { value: "list", label: "List view", icon: Rows3 },
];

function uniqueProviders(providers: Provider[]) {
  return [...new Map(providers.map((provider) => [provider.id, provider])).values()];
}

function stringListFilter(
  id: string,
  label: string,
  items: string[],
): DirectoryFilter | null {
  if (!items.length) return null;
  return {
    id,
    label,
    options: items.map((item) => ({
      value: slugifyJob(item) || item.trim().toLowerCase().replace(/\s+/g, "-"),
      label: item,
      match: [item.toLowerCase()],
    })),
  };
}

function subcategoryFilter(items: PublicCategory[]): DirectoryFilter | null {
  if (!items.length) return null;
  return {
    id: "sub-service",
    label: "Sub-service",
    options: items.map((item) => ({
      value: item.id,
      label: item.name,
      job: item.slug || item.id,
      match: [item.name.toLowerCase()],
    })),
  };
}

/** A sub-service URL/job key matches by ObjectId, slug, name, or slugified name. */
function subMatchesKey(item: PublicCategory, key: string) {
  const value = key.trim();
  if (!value) return false;
  const lower = value.toLowerCase();
  return (
    item.id === value ||
    item.slug === value ||
    item.name.toLowerCase() === lower ||
    slugifyJob(item.name) === slugifyJob(value)
  );
}

function answersFromIntent(intent: SearchIntent) {
  const next: Record<string, string> = {};
  if (!intent.job) return next;
  // Prefer the URL/API job (id or slug). Seed lookup is only a fallback.
  const seed = intent.service
    ? findSubServiceValue(intent.service, intent.query, intent.job)
    : "";
  next["sub-service"] = intent.job.trim() || seed;
  return next;
}

const allProfessionals = uniqueProviders(getAllProviders());

const priceBounds = allProfessionals.reduce(
  (range, provider) => {
    const price = getStartingPrice(provider);
    return { min: Math.min(range.min, price), max: Math.max(range.max, price) };
  },
  { min: getStartingPrice(allProfessionals[0]), max: getStartingPrice(allProfessionals[0]) },
);

const ratingFilters = [5, 4, 3, 2]
  .map((rating) => ({
    rating,
    count: allProfessionals.filter((provider) => provider.rating >= rating).length,
  }))
  .filter((option) => option.count > 0);

function categoryStubFromService(service: PublicFixedService): ServiceCategory {
  const slug = (service.category?.slug || "plumbing") as ServiceCategorySlug;
  const existing = serviceCategories.find((item) => item.slug === slug);
  if (existing) return existing;
  const name = service.category?.name || "Service";
  return {
    id: service.category?.id || service.id,
    slug,
    name,
    shortName: name,
    description: "",
    longDescription: "",
    commonServices: [],
    benefits: [],
    seoTitle: name,
    seoDescription: "",
    icon: service.category?.icon || "",
    image: service.category?.image,
  };
}

function listingFromService(
  service: PublicFixedService,
  onBeforeNavigate?: () => void,
  highlightTag?: string,
  servesLabel?: string,
): ServiceJobListing {
  const tags = [service.subcategory?.name, ...service.commonServices]
    .map((tag) => String(tag || "").trim())
    .filter(Boolean);
  return {
    id: service.id,
    title: service.servicesName,
    categoryName: service.category?.name || "Service",
    categorySlug: service.category?.slug || "",
    imageUrl: service.images[0],
    price: service.price,
    covered: service.covered,
    companyName: service.provider?.companyName,
    rating: service.provider?.rating.average,
    reviewCount: service.provider?.rating.totalReviews,
    city: service.provider?.location.city,
    state: service.provider?.location.state,
    servesLabel: servesLabel || undefined,
    href: publicFixedServicePath(service),
    online: true,
    tags: [...new Set(tags)],
    highlightTag,
    onBeforeNavigate,
  };
}

function providerFromService(
  service: PublicFixedService,
  avatarByKey?: Map<string, string>,
): Provider | null {
  const p = service.provider;
  if (!p) return null;
  const coords = Array.isArray(p.location?.coordinates)
    ? p.location.coordinates
    : [];
  const lng = typeof coords[0] === "number" ? coords[0] : 0;
  const lat = typeof coords[1] === "number" ? coords[1] : 0;
  const initials = p.companyName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const avatarUrl =
    p.avatarUrl?.trim() ||
    avatarByKey?.get(p.id) ||
    (p.slug ? avatarByKey?.get(p.slug) : undefined) ||
    "";

  return {
    id: p.id,
    slug: p.slug || p.id,
    seoPath: p.seoPath ?? null,
    companyName: p.companyName,
    logoInitials: initials || "PR",
    logoUrl: avatarUrl || undefined,
    coverImage: p.coverImage?.trim() || bannerUrlFromRecord(p),
    images: undefined,
    startingPrice: service.price,
    description: "",
    rating: p.rating.average,
    reviewCount: p.rating.totalReviews,
    yearsInBusiness: p.profile.yearsInBusiness,
    licensed: p.profile.licensed,
    insured: p.profile.insured,
    categoryIds: service.category?.id ? [service.category.id] : [],
    serviceArea: service.workingArea,
    street: p.location.address || "",
    city: p.location.city || "",
    state: p.location.state || "",
    zip: p.location.zip || "",
    lat,
    lng,
    phone: "",
    email: "",
    workingHours: [],
    gallery: [],
    foundedYear: 0,
    employeeCount: "",
    reviews: [],
  };
}

function sortByFromUi(sort: SortKey): PublicFixedServiceSortBy {
  if (sort === "price-asc") return "price_asc";
  if (sort === "price-desc") return "price_desc";
  if (sort === "rating") return "rating";
  return "recommended";
}

function FilterBlock({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);

  return (
    <div className="border-b border-border-soft py-3.5 last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-sm font-semibold"
      >
        <span className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          {title}
        </span>
        <ChevronDown
          className={cn(
            "size-4 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      {open ? <div className="flex flex-col gap-1 pt-3">{children}</div> : null}
    </div>
  );
}

function RadioFilter({
  filter,
  value,
  onChange,
}: {
  filter: DirectoryFilter;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <RadioGroup value={value} onValueChange={onChange} className="gap-1">
      {filter.options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-start gap-2.5 rounded-md px-1.5 py-1.5 text-sm transition-colors hover:bg-muted"
        >
          <RadioGroupItem value={option.value} className="mt-0.5" />
          <span>
            <span className="block">{option.label}</span>
            {option.hint ? (
              <span className="text-xs text-muted-foreground">{option.hint}</span>
            ) : null}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

export function ServicesDirectory({
  initialQuery = "",
  initialCategory = "",
  initialJob = "",
  initialZip = "",
  initialLocation = "",
  initialCity = "",
  initialState = "",
  initialProviderId = "",
  initialProviderName = "",
  initialFocus = "",
  syncUrl = true,
  pinRouteLocation = false,
}: {
  initialQuery?: string;
  initialCategory?: string;
  initialJob?: string;
  initialZip?: string;
  initialLocation?: string;
  /** `?city=&state=` — the location filter. */
  initialCity?: string;
  initialState?: string;
  initialProviderId?: string;
  initialProviderName?: string;
  /** When `professionals`, scroll to Matching professionals on land. */
  initialFocus?: string;
  /** false on SEO landing pages (/locations/…) so filters never rewrite the canonical URL to /services?… */
  syncUrl?: boolean;
  /**
   * Location landing pages (/locations/[state]/[city]…): the location field always starts at
   * the route's City + State, never a saved or browser-detected place. The API calls are the same.
   */
  pinRouteLocation?: boolean;
}) {
  const router = useRouter();
  // SEO landing pages (syncUrl=false) render their own <h1> above the directory.
  const ResultsHeading = syncUrl ? "h1" : "h2";
  const dispatch = useAppDispatch();
  const customerLocation = useAppSelector((state) => state.location);
  const location = locationDisplayLabel(customerLocation);
  // Cards say "Serves Denver, CO" (why they matched) instead of the pro's business address.
  const servesLabel = locationServesLabel(customerLocation);
  const zip = customerLocation.zip;
  const parentCategories = useAppSelector(selectParentCategories);
  const parentsLoaded = useAppSelector((state) => state.categories.parentsLoaded);
  const loadingParents = useAppSelector((state) => state.categories.loadingParents);
  const parentsHasMore = useAppSelector((state) => state.categories.parentsHasMore);
  const loadingMoreParents = useAppSelector(
    (state) => state.categories.loadingMoreParents,
  );
  const subcategoriesByParent = useAppSelector(
    (state) => state.categories.subcategoriesByParent,
  );
  const subMetaByParent = useAppSelector((state) => state.categories.subMetaByParent);
  const loadingSubcategories = useAppSelector(
    (state) => state.categories.loadingSubcategories,
  );
  const loadingMoreSubcategories = useAppSelector(
    (state) => state.categories.loadingMoreSubcategories,
  );
  const seed = resolveSearchIntent({
    query: initialQuery,
    service: initialCategory,
    job: initialJob,
    zip: initialZip,
    location: initialLocation || initialZip,
    providerId: initialProviderId,
    providerName: initialProviderName,
  });
  const [query, setQuery] = useState(seed.query);
  const [categories, setCategories] = useState<string[]>(seed.service ? [seed.service] : []);
  const [providerId, setProviderId] = useState(seed.providerId || "");
  const [providerName, setProviderName] = useState(seed.providerName || "");
  const [minPrice, setMinPrice] = useState(priceBounds.min);
  const [maxPrice, setMaxPrice] = useState(priceBounds.max);
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<SortKey>("price-asc");
  const [view, setView] = useState<ViewKey>("list");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>(() => answersFromIntent(seed));
  const resultsRef = useRef<HTMLDivElement>(null);
  const professionalsRef = useRef<HTMLDivElement>(null);
  const skipUrlRef = useRef(true);
  const focusScrolledRef = useRef(false);

  const activeCategory = categories.length === 1 ? categories[0] : "";
  const selectedParent = useMemo(
    () =>
      parentCategories.find(
        (item) => item.slug === activeCategory || item.id === activeCategory,
      ),
    [activeCategory, parentCategories],
  );
  const apiSubcategories = selectedParent
    ? (subcategoriesByParent[selectedParent.id] ?? [])
    : [];
  const showSubcategoryLoading =
    Boolean(selectedParent) &&
    loadingSubcategories &&
    !subMetaByParent[selectedParent!.id];

  const commonFilters = getCommonFilters();
  const dynamicServiceFilters = useMemo(() => {
    if (!selectedParent) return [] as DirectoryFilter[];
    const filters: DirectoryFilter[] = [];
    const sub = subcategoryFilter(apiSubcategories);
    if (sub) filters.push(sub);

    const whatNeedsWork = stringListFilter(
      "job-type",
      "What needs work?",
      selectedParent.commonServices,
    );
    if (whatNeedsWork) filters.push(whatNeedsWork);

    const whereIsWork = stringListFilter(
      "area",
      "Where is the work?",
      selectedParent.workingArea,
    );
    if (whereIsWork) filters.push(whereIsWork);

    return filters;
  }, [apiSubcategories, selectedParent]);

  const selectedApiSub = answers["sub-service"]
    ? apiSubcategories.find((item) => subMatchesKey(item, answers["sub-service"]))
    : undefined;
  const staticSubOption = getSubServiceOption(activeCategory, answers["sub-service"]);

  /**
   * L36: the quote form starts with this page's service, job, ZIP and City / State. The job goes as
   * its name's slug (the form matches names; the sub-service value here can be a category id).
   * Previous: service, raw sub-service value and ZIP only, so city pages lost the City / State.
   */
  function finishQuoteHref() {
    const params = new URLSearchParams({ service: activeCategory });
    const jobName = selectedApiSub?.name || staticSubOption?.job || staticSubOption?.label || "";
    if (jobName) params.set("job", slugifyJob(jobName));
    if (zip) params.set("zip", zip);
    const city = (customerLocation.city || initialCity).trim();
    const state = (customerLocation.state || initialState).trim();
    if (city) params.set("city", city);
    if (state) params.set("state", state);
    return `/get-a-quote?${params.toString()}`;
  }
  const featuredJobKey =
    selectedApiSub?.slug ||
    staticSubOption?.job ||
    staticSubOption?.value ||
    "";
  const featuredJob =
    activeCategory && featuredJobKey
      ? getJobRecord(activeCategory, featuredJobKey)
      : undefined;
  const subOption = selectedApiSub
    ? {
        value: selectedApiSub.id,
        label: selectedApiSub.name,
        job: selectedApiSub.slug || selectedApiSub.id,
      }
    : staticSubOption;

  const fixedServices = useAppSelector((state) => state.publicFixedServices.items);
  const fixedServicesTotal = useAppSelector(
    (state) => state.publicFixedServices.total,
  );
  const fixedServicesLoading = useAppSelector(
    (state) => state.publicFixedServices.loading,
  );
  const fixedServicesLoaded = useAppSelector(
    (state) => state.publicFixedServices.loaded,
  );
  const fixedServicesError = useAppSelector(
    (state) => state.publicFixedServices.error,
  );
  const fixedServicesLoadingMore = useAppSelector(
    (state) => state.publicFixedServices.loadingMore,
  );
  const fixedServicesHasNextPage = useAppSelector(
    (state) => state.publicFixedServices.hasNextPage,
  );
  const professionalsForAvatars = useAppSelector(
    (state) => state.publicProfessionals.items,
  );
  const professionalsTotal = useAppSelector((state) => state.publicProfessionals.total);
  const professionalsLoading = useAppSelector((state) => state.publicProfessionals.loading);
  const professionalsLoadingMore = useAppSelector(
    (state) => state.publicProfessionals.loadingMore,
  );
  const professionalsHasNextPage = useAppSelector(
    (state) => state.publicProfessionals.hasNextPage,
  );
  const scopedProfessional = useAppSelector(
    (state) => state.publicProfessionals.detail,
  );
  const scopedProfessionalLoading = useAppSelector(
    (state) => state.publicProfessionals.detailLoading,
  );

  // When Request service deep-links with ?provider=, load that pro's catalog
  // (works even if the remote fixed-services list API ignores providerId).
  useEffect(() => {
    const key = providerId.trim();
    if (!key) return;
    void dispatch(fetchPublicProfessionalBySlug(key));
  }, [dispatch, providerId]);

  const providerScopedServices = useMemo(() => {
    const key = providerId.trim();
    if (!key) return null;

    const fromDetail =
      scopedProfessional &&
      (scopedProfessional.id === key ||
        scopedProfessional.slug?.toLowerCase() === key.toLowerCase())
        ? (scopedProfessional.activeServices ?? []).map((service) =>
            fixedServiceFromActive(service, scopedProfessional),
          )
        : null;

    if (fromDetail && fromDetail.length) return fromDetail;

    const fromList = fixedServices.filter((service) =>
      serviceMatchesProvider(service, key, providerName),
    );
    if (fromList.length) return fromList;

    // Detail loaded with an empty catalog — show empty, not the unscoped list.
    if (
      scopedProfessional &&
      (scopedProfessional.id === key ||
        scopedProfessional.slug?.toLowerCase() === key.toLowerCase()) &&
      !scopedProfessionalLoading
    ) {
      return [];
    }

    return null;
  }, [
    fixedServices,
    providerId,
    providerName,
    scopedProfessional,
    scopedProfessionalLoading,
  ]);

  const displayServices = providerId.trim()
    ? providerScopedServices ?? []
    : fixedServices;
  const displayServicesTotal = providerId.trim()
    ? displayServices.length
    : fixedServicesTotal;
  const displayServicesHasNextPage = providerId.trim()
    ? false
    : fixedServicesHasNextPage;

  const filterLabel = (filterId: string, value: string) => {
    const filter = dynamicServiceFilters.find((item) => item.id === filterId);
    return filter?.options.find((item) => item.value === value)?.label || value;
  };

  const apiQuery = useMemo((): PublicFixedServicesQuery => {
    const categoryIds = categories
      .map(
        (key) =>
          parentCategories.find((item) => item.slug === key || item.id === key)
            ?.id ?? key, // not loaded yet: the API takes the slug too
      )
      .filter(Boolean);

    const usable = hasServiceGeoLocation(customerLocation);
    const next: PublicFixedServicesQuery = {
      sortBy: sortByFromUi(sort),
      locationToken: usable
        ? [
            customerLocation.zip,
            customerLocation.city,
            customerLocation.state,
            customerLocation.country,
            customerLocation.latitude ?? "",
            customerLocation.longitude ?? "",
          ].join("|")
        : "all",
    };
    if (query.trim()) next.search = query.trim();

    // Only attach zip when we don't have coords (ZIP-only search).
    // City/place autocomplete sets both — sending ZIP AND radius empties nearby results.
    const hasCoords =
      usable &&
      customerLocation.latitude != null &&
      Number.isFinite(customerLocation.latitude) &&
      customerLocation.longitude != null &&
      Number.isFinite(customerLocation.longitude);

    if (customerLocation.zip.trim() && !hasCoords) {
      next.zipCode = customerLocation.zip.trim();
    }
    if (hasCoords) {
      next.lat = customerLocation.latitude!;
      next.lng = customerLocation.longitude!;
    }

    if (categoryIds.length) next.category = categoryIds;
    // Only send a resolved subcategory — unresolved URL/job strings return empty from API.
    if (selectedApiSub?.id) next.subCategory = selectedApiSub.id;
    if (answers["job-type"]) {
      next.commonServices = filterLabel("job-type", answers["job-type"]);
    }
    if (answers["area"]) {
      next.workingArea = filterLabel("area", answers["area"]);
    }
    if (minPrice > priceBounds.min) next.minPrice = minPrice;
    if (maxPrice < priceBounds.max) next.maxPrice = maxPrice;
    if (minRating) next.rating = minRating;
    if (providerId.trim()) next.providerId = providerId.trim();
    return next;
  }, [
    answers,
    categories,
    customerLocation.city,
    customerLocation.country,
    customerLocation.latitude,
    customerLocation.longitude,
    customerLocation.state,
    customerLocation.zip,
    dynamicServiceFilters,
    maxPrice,
    minPrice,
    minRating,
    parentCategories,
    providerId,
    query,
    selectedApiSub?.id,
    sort,
  ]);

  const apiQueryKey = buildPublicFixedServicesQueryKey(apiQuery);
  const apiQueryRef = useRef(apiQuery);
  apiQueryRef.current = apiQuery;
  const prevApiQueryKeyRef = useRef(apiQueryKey);
  const fixedServicesCountRef = useRef(fixedServices.length);
  fixedServicesCountRef.current = fixedServices.length;
  const [pendingRefresh, setPendingRefresh] = useState(false);

  const locationUsable = hasServiceGeoLocation(customerLocation);
  const awaitingGeo = customerLocation.detecting;
  const awaitingProviderScope =
    Boolean(providerId.trim()) &&
    providerScopedServices === null &&
    (scopedProfessionalLoading || !scopedProfessional);
  const showInitialServicesSpinner =
    awaitingProviderScope ||
    (!displayServices.length &&
      (awaitingGeo ||
        fixedServicesLoading ||
        // No services here: the professionals are the results, so wait for them.
        (professionalsLoading && !providerId.trim()) ||
        pendingRefresh ||
        (!fixedServicesLoaded && !fixedServicesError && !providerId.trim())));
  const showRefreshOverlay =
    displayServices.length > 0 &&
    (fixedServicesLoading || pendingRefresh) &&
    !providerId.trim();

  const matchingProfessionals = useMemo(() => {
    if (providerId.trim() && scopedProfessional) {
      const key = providerId.trim();
      if (
        scopedProfessional.id === key ||
        scopedProfessional.slug?.toLowerCase() === key.toLowerCase()
      ) {
        return [publicProfessionalToProvider(scopedProfessional)];
      }
    }

    const fromProfessionalsApi = professionalsForAvatars.map(publicProfessionalToProvider);

    if (fromProfessionalsApi.length) {
      return uniqueProviders(fromProfessionalsApi);
    }

    // Fallback while professionals list is loading / empty.
    const avatarByKey = new Map<string, string>();
    for (const pro of professionalsForAvatars) {
      const url = pro.avatarUrl?.trim();
      if (!url) continue;
      if (pro.id) avatarByKey.set(pro.id, url);
      if (pro.slug) avatarByKey.set(pro.slug, url);
    }
    return uniqueProviders(
      displayServices
        .map((service) => providerFromService(service, avatarByKey))
        .filter((item): item is Provider => Boolean(item)),
    );
  }, [
    displayServices,
    professionalsForAvatars,
    providerId,
    scopedProfessional,
  ]);

  // The API's full count and "has more"; a single selected pro or the services fallback has neither.
  const professionalsPaged = !providerId.trim() && professionalsForAvatars.length > 0;
  const matchingProfessionalsTotal = professionalsPaged
    ? Math.max(professionalsTotal, matchingProfessionals.length)
    : matchingProfessionals.length;
  const canLoadMoreProfessionals = professionalsPaged && professionalsHasNextPage;
  const selectedCategory =
    selectedParent ||
    serviceCategories.find((item) => item.slug === activeCategory);

  // Fill chip label from loaded services when URL only had provider id.
  useEffect(() => {
    if (!providerId.trim() || providerName.trim()) return;
    const name = fixedServices.find(
      (service) =>
        service.provider?.id === providerId ||
        service.provider?.slug === providerId,
    )?.provider?.companyName;
    if (name?.trim()) setProviderName(name.trim());
  }, [fixedServices, providerId, providerName]);

  // Auto-detect once on first visit when empty. Clearing location sets detectAttempted
  // so we do not re-detect — that path loads the full paginated catalog instead.
  useEffect(() => {
    // Landing pages use their route's City + State: no browser location prompt.
    if (pinRouteLocation && initialState.trim()) return;
    if (locationUsable) return;
    if (customerLocation.detectAttempted || customerLocation.detecting) return;
    void dispatch(detectCurrentLocation());
  }, [
    customerLocation.detectAttempted,
    customerLocation.detecting,
    dispatch,
    initialState,
    locationUsable,
    pinRouteLocation,
  ]);

  // Fetch with location filters when set; without them when address is cleared.
  useEffect(() => {
    // Performance: don't hold the list on the browser's location prompt (it can wait 8s+,
    // or forever if ignored). While detecting, load all areas after a short wait; the
    // local results replace them when the location arrives (newest search wins in the slice).
    // Was: if (customerLocation.detecting) { setPendingRefresh(false); return; }
    if (customerLocation.detecting) setPendingRefresh(false);

    const queryChanged = prevApiQueryKeyRef.current !== apiQueryKey;
    prevApiQueryKeyRef.current = apiQueryKey;
    if (queryChanged && fixedServicesCountRef.current > 0) {
      setPendingRefresh(true);
    }

    const timer = window.setTimeout(() => {
      void dispatch(
        fetchPublicFixedServices({ query: apiQueryRef.current }),
      ).finally(() => setPendingRefresh(false));
      // Professionals list supplies avatarUrl for matching-professional cards.
      const usable = hasServiceGeoLocation(customerLocation);
      void dispatch(
        fetchPublicProfessionals({
          query: {
            search: apiQueryRef.current.search,
            category: apiQueryRef.current.category?.join(","),
            subCategory: apiQueryRef.current.subCategory,
            minRating: apiQueryRef.current.rating,
            // Prefer lat/lng when present (resolvePublicProfessionalsQuery also enforces this).
            zipCode:
              usable &&
              !(
                customerLocation.latitude != null &&
                customerLocation.longitude != null
              )
                ? customerLocation.zip || undefined
                : undefined,
            lat: usable ? customerLocation.latitude ?? undefined : undefined,
            lng: usable ? customerLocation.longitude ?? undefined : undefined,
            workingArea: answers["area"]
              ? filterLabel("area", answers["area"])
              : undefined,
            locationToken: usable
              ? [
                  customerLocation.zip || "",
                  customerLocation.city || "",
                  String(customerLocation.latitude ?? ""),
                  String(customerLocation.longitude ?? ""),
                ].join("|")
              : "all",
          },
        }),
      );
    }, customerLocation.detecting ? LOCATION_WAIT_MS : SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [
    answers,
    apiQueryKey,
    customerLocation.city,
    customerLocation.detecting,
    customerLocation.latitude,
    customerLocation.longitude,
    customerLocation.zip,
    dispatch,
  ]);

  // Landed from a service-area pill: scroll to Matching professionals once.
  useEffect(() => {
    if (initialFocus !== "professionals" || focusScrolledRef.current) return;
    focusScrolledRef.current = true;
    const timer = window.setTimeout(() => {
      professionalsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [initialFocus]);

  useEffect(() => {
    if (!fixedServicesLoading) setPendingRefresh(false);
  }, [fixedServicesLoading]);

  useEffect(() => {
    void dispatch(fetchParentCategories());
  }, [dispatch]);

  // Load remaining parent pages once so the Service filter is complete.
  useEffect(() => {
    if (!parentsLoaded || !parentsHasMore || loadingParents || loadingMoreParents) {
      return;
    }
    void dispatch(fetchParentCategories({ append: true }));
  }, [
    dispatch,
    loadingMoreParents,
    loadingParents,
    parentsHasMore,
    parentsLoaded,
  ]);

  // Load sub-categories for the selected parent (always refresh for this parent id).
  useEffect(() => {
    if (!selectedParent?.id) return;
    dispatch(invalidateSubcategories(selectedParent.id));
    void dispatch(fetchSubcategories({ parentId: selectedParent.id }));
  }, [dispatch, selectedParent?.id]);

  // Load remaining sub-category pages (limit 10) until the API reports no more.
  useEffect(() => {
    if (!selectedParent?.id) return;
    const meta = subMetaByParent[selectedParent.id];
    if (!meta?.hasMore) return;
    if (loadingSubcategories || loadingMoreSubcategories) return;
    void dispatch(
      fetchSubcategories({ parentId: selectedParent.id, append: true }),
    );
  }, [
    dispatch,
    loadingMoreSubcategories,
    loadingSubcategories,
    selectedParent?.id,
    subMetaByParent[selectedParent?.id ?? ""]?.hasMore,
    subMetaByParent[selectedParent?.id ?? ""]?.page,
  ]);

  useEffect(() => {
    const next = resolveSearchIntent({
      query: initialQuery,
      service: initialCategory,
      job: initialJob,
      zip: initialZip,
      location: initialLocation || initialZip,
      providerId: initialProviderId,
      providerName: initialProviderName,
    });
    skipUrlRef.current = true;
    setQuery(next.query);
    // Prefer the explicit URL/service param so landing → /services?service=… auto-selects.
    setCategories(
      next.service
        ? [next.service]
        : initialCategory.trim()
          ? [initialCategory.trim()]
          : [],
    );
    setProviderId(next.providerId || initialProviderId.trim() || "");
    setProviderName(next.providerName || initialProviderName.trim() || "");
    if (pinRouteLocation && initialState.trim()) {
      dispatch(setRouteLocation({ city: initialCity, state: initialState }));
    } else if (initialState.trim()) {
      dispatch(
        hydrateLocationIfEmpty({
          address: initialCity.trim()
            ? `${initialCity.trim()}, ${initialState.trim()}`
            : usStateName(initialState) || initialState.trim(),
          city: initialCity.trim(),
          state: initialState.trim(),
          zip: next.zip,
        }),
      );
    } else if (next.location || next.zip) {
      // Older ?loc= links: "Alabama" is a whole state, "Mobile, AL" a City + State.
      const parsed = cityStateFromLabel(next.location || "");
      dispatch(
        hydrateLocationIfEmpty({
          address: next.location,
          city: parsed ? parsed.city : next.location,
          state: parsed?.state,
          zip: next.zip,
        }),
      );
    }
    setAnswers(answersFromIntent(next));
  }, [
    dispatch,
    initialCategory,
    initialCity,
    initialJob,
    initialLocation,
    initialState,
    initialProviderId,
    initialProviderName,
    initialQuery,
    initialZip,
    pinRouteLocation,
  ]);

  // Once API parents load, normalize the selected key to the checkbox slug/id.
  useEffect(() => {
    if (!categories.length || !parentCategories.length) return;
    const current = categories[0];
    const match = parentCategories.find(
      (item) =>
        item.slug === current ||
        item.id === current ||
        item.name.toLowerCase() === current.toLowerCase(),
    );
    if (!match) return;
    const key = match.slug || match.id;
    if (key !== current) {
      setCategories([key]);
    }
  }, [categories, parentCategories]);

  // Once API subcategories load, normalize URL/job → subcategory ObjectId.
  useEffect(() => {
    const current = answers["sub-service"];
    if (!current || !apiSubcategories.length) return;
    const match = apiSubcategories.find((item) => subMatchesKey(item, current));
    if (!match || match.id === current) return;
    setAnswers((prev) => ({ ...prev, "sub-service": match.id }));
  }, [answers["sub-service"], apiSubcategories]);

  useEffect(() => {
    if (skipUrlRef.current) {
      skipUrlRef.current = false;
      return;
    }
    if (!syncUrl) return;

    const href = servicesHref({
      confidence: featuredJob ? "exact-job" : activeCategory ? "exact-category" : "related",
      query,
      service: activeCategory || undefined,
      // Until sub-services load, keep the pending ?job= in the URL. Dropping it here
      // changed initialJob and the re-seed effect then cleared the selection.
      job: subOption?.job ?? subOption?.value ?? (answers["sub-service"] || undefined),
      zip: zip || extractZip(location),
      location,
      // The URL's location filter: ?state= (whole state) or ?city=&state=.
      city: customerLocation.state.trim() && customerLocation.city.trim() ? customerLocation.city.trim() : undefined,
      state: customerLocation.state.trim() || undefined,
      providerId: providerId || undefined,
      providerName: providerName || undefined,
    });
    if (`${window.location.pathname}${window.location.search}` !== href) {
      router.replace(href, { scroll: false });
    }
  }, [
    activeCategory,
    featuredJob,
    location,
    providerId,
    providerName,
    query,
    router,
    subOption,
    answers,
    zip,
    customerLocation.city,
    customerLocation.state,
    syncUrl,
  ]);

  function applyIntent(intent: SearchIntent) {
    setQuery(intent.query);
    setCategories(intent.service ? [intent.service] : []);
    if (intent.job?.trim()) {
      setAnswers((current) => ({
        ...current,
        "sub-service": intent.job!.trim(),
      }));
    } else if (intent.service) {
      const sub = findSubServiceValue(intent.service, intent.query, intent.job);
      setAnswers((current) => (sub ? { ...current, "sub-service": sub } : current));
    } else {
      setAnswers((current) => {
        const next = { ...current };
        delete next["sub-service"];
        return next;
      });
    }
    setAsking(true);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleCategory(slug: string) {
    setCategories((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
    setAnswers({});
  }

  function setAnswer(id: string, value: string) {
    setAnswers((current) => {
      if (current[id] === value) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      return { ...current, [id]: value };
    });
  }

  function resetFilters() {
    setQuery("");
    setCategories([]);
    setProviderId("");
    setProviderName("");
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
    setMinRating(0);
    setSort("price-asc");
    setAnswers({});
  }

  const selectedProviderLabel =
    providerName.trim() ||
    (scopedProfessional &&
    (scopedProfessional.id === providerId.trim() ||
      scopedProfessional.slug?.toLowerCase() === providerId.trim().toLowerCase())
      ? scopedProfessional.companyName
      : "") ||
    displayServices.find((service) => service.provider?.id === providerId)
      ?.provider?.companyName ||
    "";

  const activeChips = [
    ...(providerId.trim() && selectedProviderLabel
      ? [
          {
            key: "provider",
            label: selectedProviderLabel,
            clear: () => {
              setProviderId("");
              setProviderName("");
            },
          },
        ]
      : providerId.trim()
        ? [
            {
              key: "provider",
              label: "Selected professional",
              clear: () => {
                setProviderId("");
                setProviderName("");
              },
            },
          ]
        : []),
    ...categories.map((slug) => ({
      key: `cat-${slug}`,
      label:
        parentCategories.find((item) => item.slug === slug || item.id === slug)?.name ??
        serviceCategories.find((item) => item.slug === slug)?.name ??
        slug,
      clear: () => toggleCategory(slug),
    })),
    ...Object.entries(answers).flatMap(([id, value]) => {
      const filter = [...commonFilters, ...dynamicServiceFilters].find(
        (item) => item.id === id,
      );
      const option = filter?.options.find((item) => item.value === value);
      if (!filter || !option) return [];
      return [
        {
          key: id,
          label: option.label,
          clear: () => setAnswer(id, value),
        },
      ];
    }),
    ...(query.trim()
      ? [{ key: "query", label: `“${query.trim()}”`, clear: () => setQuery("") }]
      : []),
    ...(isCommittedLocation(customerLocation) && location.trim()
      ? [{ key: "location", label: location.trim(), clear: () => dispatch(clearLocation()) }]
      : []),
    ...(minRating
      ? [{ key: "rating", label: `${minRating}★ & up`, clear: () => setMinRating(0) }]
      : []),
  ];

  const filtersPanel = () => (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-border-soft pb-3.5">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ListFilter className="size-4 text-brand" aria-hidden="true" />
          Filters
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-sm font-medium text-brand transition-colors hover:text-foreground"
        >
          Reset
        </button>
      </div>

      <form className="flex flex-col" onSubmit={(event) => event.preventDefault()}>
        <FilterBlock title="Service" icon={Wrench}>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1.5 text-sm transition-colors hover:bg-muted">
            <Checkbox
              checked={categories.length === 0}
              onCheckedChange={() => {
                setCategories([]);
                setAnswers({});
              }}
            />
            All services
          </label>
          {loadingParents && !parentsLoaded ? (
            <p className="px-1.5 py-2 text-sm text-muted-foreground">Loading categories…</p>
          ) : (
            parentCategories.map((category) => {
              const key = category.slug || category.id;
              return (
                <label
                  key={category.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1.5 text-sm transition-colors hover:bg-muted"
                >
                  <Checkbox
                    checked={categories.includes(key)}
                    onCheckedChange={() => toggleCategory(key)}
                  />
                  {category.name}
                </label>
              );
            })
          )}
        </FilterBlock>

        {showSubcategoryLoading ? (
          <FilterBlock title="Sub-service" icon={Wrench}>
            <p className="px-1.5 py-2 text-sm text-muted-foreground">
              Loading sub-services…
            </p>
          </FilterBlock>
        ) : (
          dynamicServiceFilters
            .filter((filter) => filter.id === "sub-service")
            .map((filter) => (
              <FilterBlock key={filter.id} title={filter.label} icon={Wrench}>
                <RadioFilter
                  filter={filter}
                  value={answers[filter.id] ?? ""}
                  onChange={(value) => setAnswer(filter.id, value)}
                />
              </FilterBlock>
            ))
        )}

        {commonFilters.map((filter) => (
          <FilterBlock key={filter.id} title={filter.label} icon={Clock}>
            <RadioFilter
              filter={filter}
              value={answers[filter.id] ?? ""}
              onChange={(value) => setAnswer(filter.id, value)}
            />
          </FilterBlock>
        ))}

        {dynamicServiceFilters
          .filter((filter) => filter.id !== "sub-service")
          .map((filter) => (
            <FilterBlock key={filter.id} title={filter.label} icon={Wrench}>
              <RadioFilter
                filter={filter}
                value={answers[filter.id] ?? ""}
                onChange={(value) => setAnswer(filter.id, value)}
              />
            </FilterBlock>
          ))}

        <FilterBlock title="Price range" icon={Tag}>
          <Slider
            className="mt-1 mb-1"
            min={priceBounds.min}
            max={priceBounds.max}
            step={10}
            minStepsBetweenThumbs={1}
            value={[minPrice, maxPrice]}
            aria-label="Price range"
            onValueChange={([next, last]) => {
              setMinPrice(next);
              setMaxPrice(last);
            }}
          />
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">{formatStartingPrice(minPrice)}</span>
            <span className="tabular-nums">{formatStartingPrice(maxPrice)}</span>
          </div>
        </FilterBlock>

        <FilterBlock title="Ratings" icon={Star}>
          {ratingFilters.map(({ rating, count }) => (
            <label
              key={rating}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1.5 text-sm transition-colors hover:bg-muted"
            >
              <span className="flex items-center gap-2.5">
                <Checkbox
                  checked={minRating === rating}
                  onCheckedChange={(checked) =>
                    setMinRating(checked === true ? rating : 0)
                  }
                />
                <span className="flex items-center gap-0.5 text-warning">
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star
                      key={index}
                      className={cn(
                        "size-3.5",
                        index < rating
                          ? "fill-current"
                          : "text-muted-foreground/40",
                      )}
                    />
                  ))}
                </span>
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                ({String(count).padStart(2, "0")})
              </span>
            </label>
          ))}
        </FilterBlock>
      </form>
    </>
  );

  return (
    <>
      <ServicesHero
        query={query}
        onSearch={applyIntent}
      />

      <ServicesQualifyDialog
        open={asking}
        categorySlug={activeCategory}
        initialAnswers={answers}
        onClose={() => setAsking(false)}
        onComplete={(next, slug) => {
          setAnswers(next);
          if (slug) setCategories([slug]);
          writePendingQuote({
            ...next,
            service: slug,
            job: next["sub-service"] || next.job || "",
            zip,
          });
          setAsking(false);
        }}
      />

      <section className="bg-[#f5f5f5] py-6 md:py-8">
        <Container className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-7">
          <aside
            data-filters-sidebar
            data-lenis-prevent
            data-lenis-prevent-wheel
            data-lenis-prevent-touch
            tabIndex={0}
            className="filters-sidebar max-lg:hidden sticky top-24 self-start rounded-xl border border-border-card bg-card p-5 shadow-sm"
            style={{ maxHeight: "calc(100dvh - 7rem)", overflowY: "scroll" }}
          >
            {filtersPanel()}
          </aside>

          <div className="flex min-w-0 flex-col gap-5" ref={resultsRef}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <ResultsHeading className="text-xl font-semibold">
                  {selectedCategory
                    ? `${selectedCategory.name} services`
                    : "Services"}
                </ResultsHeading>
                <p className="mt-1 text-sm text-muted-foreground">
                  {showInitialServicesSpinner
                    ? "\u00a0"
                    : `${displayServicesTotal} ${displayServicesTotal === 1 ? "service" : "services"} · ${matchingProfessionalsTotal} ${matchingProfessionalsTotal === 1 ? "professional" : "professionals"}`}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="lg:hidden"
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <ListFilter data-icon="inline-start" />
                  Filters
                </Button>
                <label className="flex items-center gap-2 text-sm">
                  <span className="hidden sm:block">Sort</span>
                  <NativeSelect
                    value={sort}
                    aria-label="Sort services"
                    onChange={(event) => setSort(event.target.value as SortKey)}
                  >
                    <NativeSelectOption value="price-asc">
                      Price Low to High
                    </NativeSelectOption>
                    <NativeSelectOption value="price-desc">
                      Price High to Low
                    </NativeSelectOption>
                    <NativeSelectOption value="rating">
                      Rating
                    </NativeSelectOption>
                  </NativeSelect>
                </label>

                <div
                  className="flex items-center gap-1.5"
                  role="group"
                  aria-label="Result layout"
                >
                  {viewOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-label={option.label}
                      aria-pressed={view === option.value}
                      onClick={() => setView(option.value)}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg border transition-colors",
                        view === option.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border-soft bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                      )}
                    >
                      <option.icon className="size-4" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {Object.keys(answers).length && activeCategory ? (
              <div className="flex flex-col gap-3 rounded-xl border border-border-soft bg-[#e8eef5] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#003F7D]">Send these answers as a quote request</p>
                  <p className="text-sm text-muted-foreground">
                    Matching companies will see the job details and can send a written estimate.
                  </p>
                </div>
                <Button size="sm" asChild>
                  <Link href={finishQuoteHref()}>Finish quote request</Link>
                </Button>
              </div>
            ) : null}

            {filtersOpen ? (
              <div
                data-lenis-prevent
                data-lenis-prevent-wheel
                data-lenis-prevent-touch
                className="max-h-[min(28rem,70dvh)] overflow-y-auto overscroll-contain rounded-xl border border-border-card bg-card p-5 shadow-sm lg:hidden"
              >
                {filtersPanel()}
              </div>
            ) : null}

            {activeChips.length ? (
              <ul className="flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <li key={chip.key}>
                    <button
                      type="button"
                      onClick={chip.clear}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border-card bg-card py-1.5 pr-2 pl-3 text-sm transition-colors hover:border-primary/40"
                    >
                      {chip.label}
                      <X className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      // Client: "Clear all" removes every chip, the location too.
                      resetFilters();
                      dispatch(clearLocation());
                    }}
                    className="px-2 text-sm font-medium text-brand hover:text-foreground"
                  >
                    Clear all
                  </button>
                </li>
              </ul>
            ) : null}

            {showInitialServicesSpinner ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-medium text-muted-foreground">
                    {selectedCategory
                      ? `${selectedCategory.name} services`
                      : "Browse services"}
                  </p>
                  <ServiceJobCardSkeletonList count={4} layout={view} />
                </div>
                <div className="flex flex-col gap-3">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    Matching professionals
                  </h2>
                  <ul
                    className={cn(
                      view === "grid"
                        ? "grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
                        : "flex flex-col gap-5",
                    )}
                    aria-busy="true"
                    aria-label="Loading professionals"
                  >
                    {Array.from({ length: 2 }, (_, i) => (
                      <li key={`pro-sk-${i}`}>
                        {view === "grid" ? (
                          <ProviderCardSkeleton />
                        ) : (
                          <ProviderListCardSkeleton />
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : displayServices.length || matchingProfessionals.length ? (
              <div className="relative">
                {showRefreshOverlay ? (
                  <div
                    className="absolute inset-0 z-30 flex items-center justify-center bg-background/40"
                    aria-busy="true"
                    aria-live="polite"
                  >
                    <Spinner size="lg" label="Loading services" />
                  </div>
                ) : null}
                <div
                  className={cn(
                    "flex flex-col gap-5",
                    showRefreshOverlay && "pointer-events-none opacity-55",
                  )}
                >
                  {displayServices.length ? (
                    <div className="flex flex-col gap-3">
                      <p className="text-sm font-medium text-muted-foreground">
                        {selectedCategory
                          ? `${selectedCategory.name} services`
                          : providerId.trim() && selectedProviderLabel
                            ? `${selectedProviderLabel} services`
                            : "Browse services"}
                      </p>
                      <ul
                        className={cn(
                          view === "grid"
                            ? "grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
                            : "flex flex-col gap-5",
                          !showRefreshOverlay && "reveal-list",
                        )}
                      >
                        {displayServices.map((service, index) => (
                          <li key={service.id}>
                            <ServiceJobCard
                              category={categoryStubFromService(service)}
                              job={service.servicesName}
                              index={index}
                              layout={view}
                              listing={listingFromService(
                                service,
                                () => dispatch(setPublicFixedServiceDetail(service)),
                                selectedApiSub?.name || subOption?.label,
                                servesLabel,
                              )}
                            />
                          </li>
                        ))}
                      </ul>
                      {displayServicesHasNextPage ? (
                        <div className="flex justify-center pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={
                              fixedServicesLoadingMore || fixedServicesLoading
                            }
                            onClick={() =>
                              void dispatch(
                                fetchPublicFixedServices({ append: true }),
                              )
                            }
                          >
                            {fixedServicesLoadingMore ? "Loading…" : "See More"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {matchingProfessionals.length ? (
                    <div
                      id="matching-professionals"
                      className="flex flex-col gap-3"
                      ref={professionalsRef}
                    >
                      <h2 className="text-lg font-semibold tracking-tight text-foreground">
                        Matching professionals
                      </h2>
                      <ul
                        className={cn(
                          view === "grid"
                            ? "grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
                            : "flex flex-col gap-5",
                          !showRefreshOverlay && "reveal-list",
                        )}
                      >
                        {matchingProfessionals.map((provider) => (
                          <li key={provider.id}>
                            <ProviderCard
                              provider={provider}
                              visual={view === "grid"}
                              place={parsePlaceInput(location || zip)}
                              highlightService={selectedApiSub?.name || subOption?.label}
                              servesLabel={servesLabel}
                            />
                          </li>
                        ))}
                      </ul>
                      {canLoadMoreProfessionals ? (
                        <div className="flex flex-col items-center gap-2 pt-1">
                          <p className="text-sm text-muted-foreground" aria-live="polite">
                            Showing {matchingProfessionals.length} of {matchingProfessionalsTotal} professionals
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={professionalsLoadingMore || professionalsLoading}
                            onClick={() =>
                              void dispatch(fetchPublicProfessionals({ append: true }))
                            }
                          >
                            {professionalsLoadingMore ? "Loading…" : "Load More"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border-card bg-card px-5 py-14 text-center shadow-sm">
                <p className="text-base font-medium">No services or professionals match those filters</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Try a different service, location, or clear the category and rating filters.
                </p>
                {answers["sub-service"] && selectedCategory ? (
                  <Button size="sm" onClick={() => setAnswer("sub-service", answers["sub-service"])}>
                    Show all {selectedCategory.name} professionals
                  </Button>
                ) : null}
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              </div>
            )}
          </div>
        </Container>
      </section>
    </>
  );
}

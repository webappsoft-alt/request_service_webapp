"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { LayoutGrid, Map as MapIcon, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  MapPaneSkeleton,
  ProviderCardSkeleton,
} from "@/components/shared/loading-skeletons";
import { ProviderCard } from "@/components/shared/provider-card";
import { useDistanceOrigin } from "@/lib/use-distance-origin";
import {
  GoogleAddressAutocomplete,
  type PlaceAddress,
} from "@/components/shared/google-address-autocomplete";
import {
  PaginatedCategorySelect,
  type CategoryOption,
} from "@/components/portal/paginated-category-select";
import { usePaginatedCategoryOptions } from "@/components/portal/use-paginated-category-options";
import { findMarketCity, stateLabel } from "@/lib/data/markets";
import { parsePlaceInput } from "@/lib/data/profile-explore";
import { cityStateFromLabel, extractZip } from "@/lib/search";
import { getSubServices } from "@/lib/data/service-directory";
import { serviceCategories } from "@/lib/data/services";
import { formatLocation, formatStartingPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Provider, ServiceCategory } from "@/lib/types";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchParentCategories,
  fetchSubcategories,
  invalidateSubcategories,
  selectParentCategories,
} from "@/store/categoriesSlice";
import {
  clearLocation,
  hydrateLocationIfEmpty,
  isCommittedLocation,
  locationDisplayLabel,
  locationServesLabel,
  setLocationFromPlace,
} from "@/store/locationSlice";
import {
  buildPublicProfessionalsQueryKey,
  fetchPublicProfessionals,
  publicProfessionalToProvider,
  setPublicProfessionalDetail,
  type PublicProfessionalSortBy,
  type PublicProfessionalsQuery,
} from "@/store/publicProfessionalsSlice";

/** Wait after the last search / filter change before calling the API (typing = one request). */
const SEARCH_DEBOUNCE_MS = 350;

export type ExplorerMatch = {
  job: string;
  zip?: string;
  low: number;
  high: number;
  sent?: { number: string; count: number } | null;
  onEdit: () => void;
};

const ProviderMap = dynamic(
  () => import("@/components/marketplace/provider-map").then((mod) => mod.ProviderMap),
  {
    ssr: false,
    loading: () => (
      <div className="relative h-full min-h-52 w-full">
        <MapPaneSkeleton />
      </div>
    ),
  }
);

type SortKey = "newest" | "rating" | "reviews" | "years";

function majorityLocation(providers: Provider[]) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const provider of providers) {
    const key = `${provider.city}|${provider.state}`;
    const current = counts.get(key);
    counts.set(key, {
      label: `${provider.city} ${provider.state}`,
      count: (current?.count ?? 0) + 1,
    });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0]?.label ?? "";
}

function sortByFromUi(sort: SortKey): PublicProfessionalSortBy {
  if (sort === "reviews") return "completed_jobs";
  if (sort === "years") return "experience";
  if (sort === "rating") return "rating";
  return "newest";
}

/**
 * Location in the Find a Professional URL: ?state=AL (whole state) or ?city=Mobile&state=AL
 * — the API filters on City + State. Without a US state, the old zip / loc label is kept.
 */
function setLocationParams(
  params: URLSearchParams,
  place: { city?: string; state?: string; zip?: string; label?: string },
) {
  const state = String(place.state || "").trim();
  if (state) {
    const city = String(place.city || "").trim();
    if (city) params.set("city", city);
    params.set("state", state);
    return;
  }
  const zip = String(place.zip || "").trim();
  const label = String(place.label || "").trim();
  if (zip) params.set("zip", zip);
  if (label && label !== zip) params.set("loc", label);
}

export function CategoryExplorer({
  category,
  providers,
  initialAddress = "",
  initialJob = "",
  marketplace = false,
  /** Live GET /api/public/professionals — Find a Professional only. */
  liveProfessionals = false,
  match,
}: {
  category?: ServiceCategory;
  providers: Provider[];
  initialAddress?: string;
  initialJob?: string;
  marketplace?: boolean;
  liveProfessionals?: boolean;
  match?: ExplorerMatch;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const customerLocation = useAppSelector((state) => state.location);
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

  const liveItems = useAppSelector((state) => state.publicProfessionals.items);
  const liveTotal = useAppSelector((state) => state.publicProfessionals.total);
  const liveLoading = useAppSelector((state) => state.publicProfessionals.loading);
  const liveLoadingMore = useAppSelector(
    (state) => state.publicProfessionals.loadingMore,
  );
  const liveHasNextPage = useAppSelector(
    (state) => state.publicProfessionals.hasNextPage,
  );
  const liveLoaded = useAppSelector((state) => state.publicProfessionals.loaded);
  const liveError = useAppSelector((state) => state.publicProfessionals.error);

  const locationLabel = locationDisplayLabel(customerLocation);
  const locationValue = locationLabel || customerLocation.zip || "";
  // Local draft while typing — do not write keystrokes into Redux (avoids API refetches).
  const [locationDraft, setLocationDraft] = useState<string | null>(null);
  const locationInputValue = locationDraft ?? locationValue;
  const startingAddress =
    initialAddress ||
    (liveProfessionals ? locationLabel : "") ||
    majorityLocation(providers);
  const [address, setAddress] = useState(startingAddress);
  const [serviceSlug, setServiceSlug] = useState(category?.slug ?? "all");
  const [categoryId, setCategoryId] = useState("");
  const [subService, setSubService] = useState(initialJob);
  const [minRating, setMinRating] = useState(0);
  const [licensedOnly, setLicensedOnly] = useState(false);
  const [sort, setSort] = useState<SortKey | "">("");
  const [selectedId, setSelectedId] = useState<string | null>(
    providers[0]?.id ?? null,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [fitToken, setFitToken] = useState(0);
  const [pendingRefresh, setPendingRefresh] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const prevLiveQueryKeyRef = useRef("");

  const useLive = Boolean(marketplace && liveProfessionals);
  // Live results matched on City + State: cards say "Serves Denver, CO", not the business address.
  const servesLabel = useLive ? locationServesLabel(customerLocation) : "";
  // Distance on cards only for a point search (city / ZIP / detected location), not a whole state.
  const cardOrigin = useMemo(() => {
    const { latitude, longitude, city, zip } = customerLocation;
    if (!useLive || latitude == null || longitude == null) return null;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    if (!city.trim() && !zip.trim()) return null;
    return { lat: latitude, lng: longitude };
  }, [customerLocation, useLive]);
  // State-only search ("Colorado"): the map fits that state's Pros.
  const mapFocusState =
    useLive && !cardOrigin && !customerLocation.city.trim() && !customerLocation.zip.trim()
      ? customerLocation.state.trim()
      : "";
  // Infinite scroll: bottom sentinel loads the next page (previous: a "See more" button).
  const loadMoreRef = useRef<HTMLLIElement>(null);
  // Show / hide map: hidden = full-width list (up to 4 columns).
  const [showMap, setShowMap] = useState(true);
  // Cards in view in the list after the user scrolls it (the map eases to them).
  const [scrollFocusIds, setScrollFocusIds] = useState<string[]>([]);

  const filterParentPaging = usePaginatedCategoryOptions("parents", useLive);
  const filterSubPaging = usePaginatedCategoryOptions(
    categoryId ? "subs" : null,
    useLive && Boolean(categoryId),
    categoryId || undefined,
  );

  const activeCategory =
    serviceSlug === "all"
      ? undefined
      : serviceCategories.find((item) => item.slug === serviceSlug);
  const selectedParent = useMemo(() => {
    const fromFilter = filterParentPaging.categories.find(
      (item) => item.id === categoryId || item.slug === serviceSlug,
    );
    if (fromFilter) return fromFilter;
    return parentCategories.find(
      (item) => item.id === categoryId || item.slug === serviceSlug,
    );
  }, [
    categoryId,
    filterParentPaging.categories,
    parentCategories,
    serviceSlug,
  ]);
  const apiSubcategories = useLive
    ? filterSubPaging.categories
    : selectedParent
      ? (subcategoriesByParent[selectedParent.id] ?? [])
      : [];
  const subServices = !useLive && activeCategory
    ? getSubServices(activeCategory.slug)
    : undefined;
  const selectedSub =
    subServices?.options.find((option) => option.value === subService || option.job === subService);
  const selectedLiveSub = apiSubcategories.find(
    (item) =>
      item.id === subService ||
      item.slug === subService ||
      item.name.toLowerCase() === subService.trim().toLowerCase(),
  );

  const liveProviders = useMemo(
    () => liveItems.map(publicProfessionalToProvider),
    [liveItems],
  );

  const scopedProviders = useMemo(() => {
    if (useLive) return liveProviders;
    if (!activeCategory || !marketplace) return providers;
    return providers.filter((provider) => provider.categoryIds.includes(activeCategory.id));
  }, [activeCategory, liveProviders, marketplace, providers, useLive]);

  const results = useMemo(() => {
    if (useLive) return scopedProviders;

    const query = address.trim().toLowerCase();
    const place = parsePlaceInput(address);
    const market = findMarketCity(place.city, place.state);
    const state = (place.state || market?.state || "").toUpperCase();

    const matchesFilters = (provider: Provider) =>
      provider.rating >= minRating && (licensedOnly ? provider.licensed : true);

    const matchesAddress = (provider: Provider) =>
      !query ||
      provider.city.toLowerCase().includes(query) ||
      provider.state.toLowerCase().includes(query) ||
      `${provider.city} ${provider.state}`.toLowerCase().includes(query) ||
      provider.zip.includes(query) ||
      formatLocation(provider.city, provider.state, provider.zip)
        .toLowerCase()
        .includes(query) ||
      provider.serviceArea.some((zip) => zip.includes(query));

    const exact = scopedProviders.filter((provider) => matchesAddress(provider) && matchesFilters(provider));
    const next =
      exact.length || !state
        ? exact
        : scopedProviders.filter((provider) => provider.state === state && matchesFilters(provider));

    next.sort((a, b) => {
      if (sort === "reviews") return b.reviewCount - a.reviewCount;
      if (sort === "years") return b.yearsInBusiness - a.yearsInBusiness;
      if (sort === "newest") return 0;
      return b.rating - a.rating;
    });
    return next;
  }, [address, licensedOnly, minRating, scopedProviders, sort, useLive]);

  // Cards' "X.X mi away": searched point → granted browser location → searched state → map centre.
  // (The map's own fit keeps using only a searched point, cardOrigin.)
  // State search: a Pro whose office is in another state but who serves this one (that's why the
  // API listed it) is placed inside the searched state — at the middle of the state's listed Pros in
  // a city it serves (e.g. Denver), else the middle of all of them. The map and the card distance
  // use this point, so the map stays on the state. Previous: the office location (Alabama, Florida).
  const inStateResults = useMemo(() => {
    if (!useLive || !mapFocusState) return [];
    const code = mapFocusState.toUpperCase();
    return results.filter(
      (provider) =>
        (provider.state || "").toUpperCase() === code &&
        Number.isFinite(provider.lat) &&
        Number.isFinite(provider.lng) &&
        !(provider.lat === 0 && provider.lng === 0),
    );
  }, [mapFocusState, results, useLive]);
  const placedResults = useMemo(() => {
    if (!inStateResults.length) return results;
    const code = mapFocusState.toUpperCase();
    const middle = (points: Provider[]) => ({
      lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
      lng: points.reduce((sum, point) => sum + point.lng, 0) / points.length,
    });
    const stateMiddle = middle(inStateResults);
    const operatingCitiesById = new Map(
      liveItems.map((item) => [item.id, item.location.operatingCities.map((city) => city.trim().toLowerCase())]),
    );
    return results.map((provider) => {
      if ((provider.state || "").toUpperCase() === code) return provider;
      const served = new Set(operatingCitiesById.get(provider.id) ?? []);
      const sameCity = inStateResults.filter((pro) => served.has((pro.city || "").trim().toLowerCase()));
      const point = sameCity.length ? middle(sameCity) : stateMiddle;
      return { ...provider, lat: point.lat, lng: point.lng, state: code };
    });
  }, [inStateResults, liveItems, mapFocusState, results]);
  const distanceOrigin = useDistanceOrigin(
    customerLocation,
    inStateResults.length ? inStateResults : useLive ? results : [],
  );

  const liveQuery = useMemo((): PublicProfessionalsQuery => {
    const committed = isCommittedLocation(customerLocation);
    const next: PublicProfessionalsQuery = {
      locationToken: committed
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
    if (sort) {
      next.sortBy = sortByFromUi(sort);
      next.sortOrder = "desc";
    }
    if (minRating > 0) next.minRating = minRating;
    if (licensedOnly) next.isIdentityVerified = true;
    if (categoryId) next.category = categoryId;
    // Live API matches subcategory by name/slug; prefer those over ObjectId until
    // backend ObjectId matching is deployed. Fall back to id only if needed.
    if (selectedLiveSub) {
      next.subCategory =
        selectedLiveSub.slug?.trim() ||
        selectedLiveSub.name?.trim() ||
        selectedLiveSub.id;
    } else if (
      subService.trim() &&
      !/^[0-9a-fA-F]{24}$/.test(subService.trim())
    ) {
      next.subCategory = subService.trim();
    }

    // Only apply geo filters when the user has committed a location.
    if (!committed) return next;

    const hasCoords =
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

    return next;
  }, [
    categoryId,
    customerLocation.city,
    customerLocation.country,
    customerLocation.latitude,
    customerLocation.longitude,
    customerLocation.state,
    customerLocation.zip,
    licensedOnly,
    minRating,
    selectedLiveSub,
    sort,
    subService,
  ]);

  const liveQueryKey = buildPublicProfessionalsQueryKey(liveQuery);
  const liveQueryRef = useRef(liveQuery);
  liveQueryRef.current = liveQuery;
  const resultsCountRef = useRef(0);
  resultsCountRef.current = results.length;

  const showRefreshOverlay =
    useLive &&
    results.length > 0 &&
    (liveLoading || pendingRefresh);
  const showInitialSpinner =
    useLive &&
    !results.length &&
    (liveLoading ||
      pendingRefresh ||
      (!liveLoaded && !liveError));

  useEffect(() => {
    if (!useLive) return;
    const zipFromAddress = extractZip(initialAddress);
    if (initialAddress.trim() || zipFromAddress) {
      // "Alabama, USA" → the whole state; "Mobile, AL" → City + State.
      const parsed = cityStateFromLabel(initialAddress);
      dispatch(
        hydrateLocationIfEmpty({
          address: initialAddress,
          city: parsed ? parsed.city : initialAddress,
          state: parsed?.state,
          zip: zipFromAddress || undefined,
        }),
      );
    }
    // No URL location: keep the app-wide Redux location (e.g. picked on the landing page) so the
    // input and the City + State filter stay in sync. Clearing the input still shows all pros.
  }, [dispatch, initialAddress, useLive]);

  // Do not auto-detect browser location — empty location must return the full catalog.

  useEffect(() => {
    if (!useLive) return;
    void dispatch(fetchParentCategories());
  }, [dispatch, useLive]);

  useEffect(() => {
    if (!useLive) return;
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
    useLive,
  ]);

  // Sync initial static category slug → API category id once parents load.
  useEffect(() => {
    if (!useLive || categoryId) return;
    if (!category?.slug && serviceSlug === "all") return;
    const slug = category?.slug || (serviceSlug !== "all" ? serviceSlug : "");
    if (!slug) return;
    const matchParent = parentCategories.find((item) => item.slug === slug);
    if (matchParent) {
      setCategoryId(matchParent.id);
      setServiceSlug(matchParent.slug);
    }
  }, [category?.slug, categoryId, parentCategories, serviceSlug, useLive]);

  // Load sub-categories for the selected live parent.
  useEffect(() => {
    if (!useLive || !selectedParent?.id) return;
    dispatch(invalidateSubcategories(selectedParent.id));
    void dispatch(fetchSubcategories({ parentId: selectedParent.id }));
  }, [dispatch, selectedParent?.id, useLive]);

  useEffect(() => {
    if (!useLive || !selectedParent?.id) return;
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
    subMetaByParent,
    useLive,
  ]);

  // Normalize URL job → API subcategory ObjectId once children load.
  useEffect(() => {
    if (!useLive || !subService || !apiSubcategories.length) return;
    if (selectedLiveSub && selectedLiveSub.id !== subService) {
      setSubService(selectedLiveSub.id);
    }
  }, [apiSubcategories.length, selectedLiveSub, subService, useLive]);

  // Fetch with location when set; without it when address is cleared (full catalog).
  useEffect(() => {
    if (!useLive) return;
    if (customerLocation.detecting) {
      setPendingRefresh(false);
      return;
    }

    const queryChanged = prevLiveQueryKeyRef.current !== liveQueryKey;
    if (queryChanged && resultsCountRef.current > 0) {
      setPendingRefresh(true);
      // New search: start the (infinite-scrolled) list from the top; the map refits to all.
      listRef.current?.scrollTo({ top: 0 });
      setScrollFocusIds([]);
    }
    prevLiveQueryKeyRef.current = liveQueryKey;

    const timer = window.setTimeout(() => {
      void dispatch(
        fetchPublicProfessionals({ query: liveQueryRef.current }),
      ).finally(() => {
        setPendingRefresh(false);
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [customerLocation.detecting, dispatch, liveQueryKey, useLive]);

  useEffect(() => {
    if (!liveLoading) setPendingRefresh(false);
  }, [liveLoading]);

  // Scroll sync: after the user scrolls the list, report the first cards mostly in view (debounced)
  // so the map eases to them. The list scrolls inside itself on desktop and with the page on mobile.
  useEffect(() => {
    const list = listRef.current;
    if (!showMap || !list) return;
    let timer = 0;
    const measure = () => {
      const scrollsItself = window.getComputedStyle(list).overflowY !== "visible";
      const view = scrollsItself
        ? list.getBoundingClientRect()
        : { top: 0, bottom: window.innerHeight };
      const ids: string[] = [];
      for (const item of Array.from(list.querySelectorAll<HTMLElement>("li[data-provider]"))) {
        const box = item.getBoundingClientRect();
        const visible = Math.min(box.bottom, view.bottom) - Math.max(box.top, view.top);
        if (box.height > 0 && visible / box.height >= 0.5) ids.push(item.dataset.provider || "");
        if (ids.length >= 4) break;
      }
      setScrollFocusIds((prev) => (prev.join() === ids.join() ? prev : ids.filter(Boolean)));
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(measure, 280);
    };
    list.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      list.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, [showMap, results.length]);

  // Infinite scroll. The list scrolls inside itself on desktop (overflow-y: auto) and with the page
  // on mobile, so the observer root follows. Re-created after each page: if the sentinel is still
  // in view (short list), the next page loads at once. The thunk's own condition blocks a second
  // request while one is in flight, and the reducer drops duplicate ids.
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!useLive || !sentinel || !liveHasNextPage || liveLoading || liveLoadingMore) return;
    const list = listRef.current;
    const root = list && window.getComputedStyle(list).overflowY !== "visible" ? list : null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void dispatch(fetchPublicProfessionals({ append: true }));
        }
      },
      { root, rootMargin: "0px 0px 320px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [dispatch, liveHasNextPage, liveLoading, liveLoadingMore, liveItems.length, useLive]);

  useEffect(() => {
    setServiceSlug(category?.slug ?? "all");
    setSubService(initialJob);
    if (!category) {
      setCategoryId("");
    }
  }, [category?.slug, initialJob]);

  useEffect(() => {
    if (!subService) return;
    if (useLive) {
      if (!apiSubcategories.length) return;
      if (
        !apiSubcategories.some(
          (item) =>
            item.id === subService ||
            item.slug === subService ||
            item.name.toLowerCase() === subService.trim().toLowerCase(),
        )
      ) {
        setSubService("");
      }
      return;
    }
    const options = getSubServices(activeCategory?.slug)?.options ?? [];
    if (!options.some((option) => option.value === subService || option.job === subService)) {
      setSubService("");
    }
  }, [activeCategory?.slug, apiSubcategories, subService, useLive]);

  useEffect(() => {
    if (!results.some((provider) => provider.id === selectedId)) {
      setSelectedId(results[0]?.id ?? null);
    }
  }, [results, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const node = listRef.current?.querySelector(`[data-provider="${selectedId}"]`);
    node?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedId]);

  function recenter(event?: FormEvent) {
    event?.preventDefault();
    setFitToken((value) => value + 1);
    if (marketplace) syncMarketplaceUrl(serviceSlug, subService);
  }

  function syncMarketplaceUrl(slug: string, job = "") {
    const params = new URLSearchParams();
    if (slug !== "all") params.set("service", slug);
    if (slug !== "all" && job) params.set("job", job);
    if (useLive) {
      setLocationParams(params, {
        city: customerLocation.city,
        state: customerLocation.state,
        zip: customerLocation.zip,
        label: locationLabel,
      });
    } else {
      const trimmed = address.trim();
      const zip = extractZip(trimmed);
      if (zip) params.set("zip", zip);
      if (trimmed && trimmed !== zip) params.set("loc", trimmed);
    }
    const query = params.toString();
    router.replace(query ? `/find-a-professional?${query}` : "/find-a-professional");
  }

  function applyLivePlace(place: PlaceAddress) {
    setLocationDraft(null);
    dispatch(setLocationFromPlace(place));
    setFitToken((value) => value + 1);
    if (marketplace) {
      // URL sync after Redux updates on next paint — use place fields directly.
      const params = new URLSearchParams();
      if (serviceSlug !== "all") params.set("service", serviceSlug);
      if (serviceSlug !== "all" && subService) params.set("job", subService);
      setLocationParams(params, {
        city: place.city,
        state: place.state,
        zip: place.zipCode,
        label: place.formattedAddress,
      });
      const query = params.toString();
      router.replace(query ? `/find-a-professional?${query}` : "/find-a-professional");
    }
  }

  function onServiceChange(slug: string) {
    if (!marketplace) {
      router.push(`/services/${slug}`);
      return;
    }

    setServiceSlug(slug);
    setSubService("");
    setFitToken((value) => value + 1);
    syncMarketplaceUrl(slug);
  }

  function onLiveCategoryChange(id: string, _option?: CategoryOption) {
    if (!id) {
      setCategoryId("");
      setServiceSlug("all");
      setSubService("");
      setFitToken((value) => value + 1);
      syncMarketplaceUrl("all");
      return;
    }
    const parent =
      filterParentPaging.categories.find((item) => item.id === id) ||
      parentCategories.find((item) => item.id === id);
    setCategoryId(id);
    setServiceSlug(parent?.slug || id);
    setSubService("");
    setFitToken((value) => value + 1);
    syncMarketplaceUrl(parent?.slug || "all");
  }

  function onSubServiceChange(value: string) {
    setSubService(value);
    setFitToken((value) => value + 1);
    if (marketplace) syncMarketplaceUrl(serviceSlug, value);
  }

  const searchedPlace = parsePlaceInput(
    useLive ? locationInputValue || locationLabel : address,
  );
  const searchedMarket = findMarketCity(searchedPlace.city, searchedPlace.state);
  const cityLabel = searchedMarket
    ? `${searchedMarket.city}, ${searchedMarket.state}`
    : searchedPlace.city
      ? searchedPlace.state
        ? `${searchedPlace.city}, ${searchedPlace.state}`
        : searchedPlace.city
      : searchedPlace.state
        ? stateLabel(searchedPlace.state)
        : useLive && !isCommittedLocation(customerLocation)
          ? "all areas"
          : results[0]
            ? `${results[0].city}${results[0].state ? `, ${results[0].state}` : ""}`
            : address.trim() ||
              (useLive && isCommittedLocation(customerLocation)
                ? locationLabel
                : "") ||
              selectedParent?.name ||
              activeCategory?.name ||
              "your area";
  const heading = useLive
    ? selectedLiveSub
      ? `${selectedLiveSub.name} in ${cityLabel}`
      : selectedParent
        ? `${selectedParent.name} in ${cityLabel}`
        : cityLabel === "all areas"
          ? "All professionals"
          : `Professionals in ${cityLabel}`
    : selectedSub
      ? `${selectedSub.label} in ${cityLabel}`
      : activeCategory
        ? `${activeCategory.name} in ${cityLabel}`
        : `Professionals in ${cityLabel}`;

  const mapCountTotal = useLive ? liveTotal : scopedProviders.length;
  const parentOptions: CategoryOption[] = useLive
    ? filterParentPaging.options
    : parentCategories.map((item) => ({
        id: item.id,
        name: item.name,
      }));
  const liveSubOptions: CategoryOption[] = filterSubPaging.options;

  return (
    <div className="container-site flex flex-col bg-background lg:h-[calc(100dvh-4.25rem)]">
      <div className="relative z-[1200] shrink-0 overflow-visible border-b border-border-soft bg-background">
        <form
          onSubmit={recenter}
          className="relative z-[1200] flex flex-col gap-2 overflow-visible py-3 lg:flex-row lg:items-center lg:gap-3"
        >
          <div className="relative z-[1300] min-w-0 w-full max-w-56">
            {useLive ? (
              <GoogleAddressAutocomplete
                value={locationInputValue}
                onChange={(value) => {
                  if (!value.trim()) {
                    setLocationDraft(null);
                    dispatch(clearLocation());
                    return;
                  }
                  setLocationDraft(value);
                }}
                onSelect={applyLivePlace}
                onClear={() => {
                  // × : results reload without a location (page 1) right away; drop the location
                  // from the URL too so a refresh doesn't bring it back, and refit the map.
                  setLocationDraft(null);
                  dispatch(clearLocation());
                  setFitToken((token) => token + 1);
                  if (marketplace) {
                    const params = new URLSearchParams();
                    if (serviceSlug !== "all") params.set("service", serviceSlug);
                    if (serviceSlug !== "all" && subService) params.set("job", subService);
                    const query = params.toString();
                    router.replace(query ? `/find-a-professional?${query}` : "/find-a-professional");
                  }
                }}
                placeholder="City, state, or ZIP Code"
                autoComplete="off"
                preferCityDisplay
                hideStatus
                inputClassName="h-10 rounded-lg bg-card"
              />
            ) : (
              <>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  onBlur={() => {
                    if (marketplace) syncMarketplaceUrl(serviceSlug, subService);
                  }}
                  placeholder="City, state, or ZIP Code"
                  className="h-10 rounded-lg bg-card pr-9 pl-9"
                  aria-label="Address"
                />
                {address ? (
                  <button
                    type="button"
                    onClick={() => setAddress("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                    aria-label="Clear address"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
              </>
            )}
          </div>

          <div className="relative z-[1200] grid min-w-0 grid-cols-2 gap-2 overflow-visible sm:flex sm:flex-1 sm:flex-wrap sm:items-center">
            {useLive ? (
              <PaginatedCategorySelect
                value={categoryId}
                options={parentOptions}
                placeholder="All services"
                loading={
                  filterParentPaging.loading && !parentOptions.length
                }
                loadingMore={filterParentPaging.loadingMore}
                hasMore={filterParentPaging.hasMore}
                searchable
                searchValue={filterParentPaging.search}
                onSearchChange={filterParentPaging.setSearch}
                searchPlaceholder="Search services…"
                onChange={onLiveCategoryChange}
                onLoadMore={() => {
                  filterParentPaging.loadMore();
                }}
                className="w-full min-w-0 sm:w-fit sm:min-w-36 [&_button]:border-primary [&_button]:bg-card [&_button]:text-primary"
              />
            ) : (
              <NativeSelect
                value={marketplace ? serviceSlug : (category?.slug ?? "all")}
                onChange={(event) => onServiceChange(event.target.value)}
                className="w-full min-w-0 sm:w-fit [&>select]:h-10 [&>select]:w-full [&>select]:border-primary [&>select]:bg-card [&>select]:text-primary sm:[&>select]:min-w-36"
                aria-label="Service"
              >
                {marketplace ? (
                  <NativeSelectOption value="all">All services</NativeSelectOption>
                ) : null}
                {serviceCategories.map((item) => (
                  <NativeSelectOption key={item.id} value={item.slug}>
                    {item.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}

            {!useLive && subServices ? (
              <NativeSelect
                value={subService}
                onChange={(event) => onSubServiceChange(event.target.value)}
                className="w-full min-w-0 sm:w-fit [&>select]:h-10 [&>select]:w-full [&>select]:bg-card sm:[&>select]:min-w-44 sm:[&>select]:max-w-64"
                aria-label="Sub-service"
              >
                <NativeSelectOption value="">All {activeCategory?.shortName} jobs</NativeSelectOption>
                {subServices.options.map((option) => (
                  <NativeSelectOption key={option.value} value={option.value}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            ) : null}

            {useLive && selectedParent ? (
              <PaginatedCategorySelect
                value={selectedLiveSub?.id || ""}
                options={liveSubOptions}
                placeholder={`All ${selectedParent.name} jobs`}
                loading={
                  filterSubPaging.loading && !liveSubOptions.length
                }
                loadingMore={filterSubPaging.loadingMore}
                hasMore={filterSubPaging.hasMore}
                searchable
                searchValue={filterSubPaging.search}
                onSearchChange={filterSubPaging.setSearch}
                searchPlaceholder="Search jobs…"
                onChange={(id) => onSubServiceChange(id)}
                onLoadMore={() => {
                  filterSubPaging.loadMore();
                }}
                className="w-full min-w-0 sm:w-fit sm:min-w-44 sm:max-w-64 [&_button]:bg-card"
              />
            ) : null}

            <Select
              value={minRating > 0 ? String(minRating) : undefined}
              onValueChange={(value) => {
                const next = Number(value);
                setMinRating(Number.isFinite(next) && next > 0 ? next : 0);
                setFitToken((token) => token + 1);
              }}
            >
              <SelectTrigger
                className="h-10 w-full min-w-0 bg-card sm:w-fit sm:min-w-28"
                aria-label="Rating"
              >
                <SelectValue placeholder="Rating" />
              </SelectTrigger>
              <SelectContent position="popper" className="z-[1300]">
                <SelectItem value="1">1+</SelectItem>
                <SelectItem value="2">2+</SelectItem>
                <SelectItem value="3">3+</SelectItem>
                <SelectItem value="4">4+</SelectItem>
                <SelectItem value="5">5</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={licensedOnly ? "licensed" : "any"}
              onValueChange={(value) => {
                setLicensedOnly(value === "licensed");
                setFitToken((token) => token + 1);
              }}
            >
              <SelectTrigger
                className="col-span-2 h-10 w-full min-w-0 bg-card sm:col-span-1 sm:w-fit sm:min-w-32"
                aria-label="License"
              >
                <SelectValue placeholder="All pros" />
              </SelectTrigger>
              <SelectContent position="popper" className="z-[1300]">
                <SelectItem value="any">All pros</SelectItem>
                <SelectItem value="licensed">Licensed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </form>
        {match ? (
          <div className="flex flex-col gap-3 border-t border-border-soft bg-secondary/80 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                Matched from your answers
              </p>
              <p className="truncate text-base font-semibold">{match.job}</p>
              <p className="text-sm text-muted-foreground">
                {match.zip ? `ZIP Code ${match.zip}` : "Your area"}
                {match.sent
                  ? ` · ${match.sent.number} sent to ${match.sent.count} ${match.sent.count === 1 ? "company" : "companies"}`
                  : " · written estimate after a visit"}
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <p className="text-right">
                <span className="block text-[11px] text-muted-foreground">Typical start</span>
                <span className="block text-xl font-semibold tracking-tight text-brand tabular-nums">
                  {formatStartingPrice(match.low)}–{formatStartingPrice(match.high)}
                </span>
              </p>
              <Button type="button" variant="outline" size="sm" onClick={match.onEdit}>
                Edit answers
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="relative z-0 flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
        {showRefreshOverlay ? (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-background/40"
            aria-busy="true"
            aria-live="polite"
          >
            <Spinner size="lg" label="Loading professionals" />
          </div>
        ) : null}

        <div
          data-lenis-prevent
          className={cn(
            "relative h-[32vh] min-h-52 shrink-0 overflow-hidden border-b border-border-soft sm:h-[36vh] lg:h-auto lg:min-h-[24rem] lg:w-[48%] lg:flex-none lg:border-r lg:border-b-0",
            showRefreshOverlay && "pointer-events-none opacity-55",
            // Kept mounted while hidden (no re-init); Leaflet resizes when shown again.
            !showMap && "hidden",
          )}
        >
          <ProviderMap
            providers={placedResults}
            selectedId={selectedId}
            hoveredId={hoveredId}
            fitToken={fitToken}
            onSelect={setSelectedId}
            onHover={setHoveredId}
            focusState={mapFocusState}
            focusPoint={cardOrigin}
            focusIds={scrollFocusIds}
          />
          <div className="pointer-events-none absolute top-3 left-3 z-[1100]">
            <span className="rounded-md bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
              {results.length} of {mapCountTotal} professionals
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            className="absolute top-3 right-3 z-[1100]"
            onClick={() => setFitToken((value) => value + 1)}
          >
            Re-center
          </Button>
        </div>

        <aside
          className={cn(
            "flex w-full flex-col bg-background lg:min-h-0 lg:flex-none",
            showMap ? "lg:w-[52%]" : "lg:w-full",
            showRefreshOverlay && "pointer-events-none opacity-55",
          )}
        >
          <div className="flex shrink-0 flex-col gap-2 border-b border-border-soft px-4 py-3 sm:flex-row sm:items-end sm:justify-between sm:px-5 sm:py-3.5">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold">{heading}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {useLive
                  ? `${liveTotal} ${liveTotal === 1 ? "result" : "results"}`
                  : `${results.length} ${results.length === 1 ? "result" : "results"}`}
              </p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              type="button"
              className="h-9 shrink-0 gap-2 px-3.5"
              onClick={() => {
                setShowMap((value) => !value);
                setScrollFocusIds([]);
              }}
              aria-pressed={!showMap}
            >
              {showMap ? (
                <LayoutGrid className="size-4" aria-hidden="true" />
              ) : (
                <MapIcon className="size-4" aria-hidden="true" />
              )}
              {showMap ? "Hide Map" : "Show Map"}
            </Button>
            <Select
              value={sort || undefined}
              onValueChange={(value) => setSort(value as SortKey)}
            >
              <SelectTrigger
                className="min-w-0 flex-1 bg-card py-1.5 data-[size=default]:h-9 sm:w-auto sm:flex-none"
                aria-label="Sort"
              >
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent position="popper" align="end" className="z-[1300]">
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="rating">Highest rated</SelectItem>
                <SelectItem value="reviews">Most reviews</SelectItem>
                <SelectItem value="years">Most experienced</SelectItem>
              </SelectContent>
            </Select>
            </div>
          </div>

          {showInitialSpinner ? (
            <ul
              className={cn(
                "grid content-start grid-cols-1 gap-4 p-3 sm:p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
                showMap ? "xl:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
              )}
            >
              {Array.from({ length: 6 }, (_, i) => (
                <li key={`provider-sk-${i}`} className="h-full">
                  <ProviderCardSkeleton />
                </li>
              ))}
            </ul>
          ) : results.length ? (
            <>
              <ul
                ref={listRef}
                data-lenis-prevent
                className={cn(
                  "grid content-start grid-cols-1 gap-4 p-3 sm:p-4",
                  "lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain",
                  !useLive && "md:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2",
                  // Map shown: 2 columns beside it; hidden: full-width list, up to 4 columns.
                  useLive && (showMap ? "xl:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"),
                  !showRefreshOverlay && "reveal-list",
                )}
              >
                {placedResults.map((provider) => {
                  const active = provider.id === selectedId || provider.id === hoveredId;

                  return (
                    <li key={provider.id} data-provider={provider.id} className="h-full">
                      <ProviderCard
                        provider={provider}
                        visual
                        // Directory only: a slightly darker outer border so each card stands out.
                        className="border-border-card"
                        origin={distanceOrigin}
                        active={active}
                        place={parsePlaceInput(
                          useLive
                            ? locationInputValue || locationLabel
                            : address,
                        )}
                        servesLabel={servesLabel}
                        onClick={() => setSelectedId(provider.id)}
                        onMouseEnter={() => setHoveredId(provider.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onBeforeNavigate={
                          useLive
                            ? () => {
                                const match = liveItems.find(
                                  (item) => item.id === provider.id,
                                );
                                if (match) {
                                  dispatch(setPublicProfessionalDetail(match));
                                }
                              }
                            : undefined
                        }
                      />
                    </li>
                  );
                })}
                {useLive && liveHasNextPage ? (
                  // Infinite-scroll sentinel (see the IntersectionObserver effect above).
                  <li
                    ref={loadMoreRef}
                    className="col-span-full flex min-h-12 items-center justify-center py-2"
                    aria-live="polite"
                  >
                    {liveLoadingMore ? (
                      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <Spinner size="sm" label="Loading more professionals" />
                        Loading more professionals…
                      </span>
                    ) : null}
                  </li>
                ) : null}
              </ul>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <p className="font-medium">No professionals match that search</p>
              <p className="text-sm text-muted-foreground">
                Clear the address or change a filter to see more results.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAddress("");
                  setSubService("");
                  setMinRating(0);
                  setLicensedOnly(false);
                  setSort("");
                  setLocationDraft(null);
                  if (useLive) dispatch(clearLocation());
                  if (marketplace) syncMarketplaceUrl(serviceSlug);
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

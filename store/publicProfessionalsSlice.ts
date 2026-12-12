import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { getData } from "@/components/api/sliceHttp";
import { publicApi } from "@/components/api/ApiRoutesFile";
import { inferStateFromAddress } from "@/lib/format";
import { getAreaName } from "@/lib/data/service-areas";
import {
  getServiceCategoryById,
  serviceCategories,
} from "@/lib/data/services";
import {
  galleryBanner,
  galleryRest,
  normalizeBusinessGallery,
  type BusinessGalleryImage,
} from "@/lib/business-gallery";
import type { ExternalRating, Provider, Review, WorkingHours } from "@/lib/types";
import type { PortfolioProject } from "@/store/portfolioSlice";

export type PublicProfessionalSortBy =
  | "recommended"
  | "rating"
  | "experience"
  | "completed_jobs"
  | "distance"
  | "newest";

export type PublicProfessionalCategory = {
  id: string;
  name: string;
  slug: string;
};

export type PublicProfessionalCoverageNeighborhood = {
  id: string;
  title: string;
  city: string;
  state?: string;
  zip: string;
  address: string;
  coordinates: number[];
};

export type PublicProfessionalCoverageCity = {
  id: string;
  city: string;
  state: string;
  areas: Array<{
    name: string;
    lat: number;
    lng: number;
    zip?: string;
  }>;
};

export type PublicProfessionalActiveService = {
  id: string;
  servicesName: string;
  slug: string;
  price: number;
  unit: string;
  images: string[];
  category: PublicProfessionalCategory | null;
  commonServices: string[];
  workingArea: string[];
};

export type PublicProfessional = {
  id: string;
  userId: string;
  fullName: string;
  companyName: string;
  slug: string;
  /** Clean public URL from the API (/pros/state/city/category/company); null → /pros/{slug}. */
  seoPath?: string | null;
  avatarUrl: string;
  verificationBadge: {
    isVerified: boolean;
    status: string;
    licensed: boolean;
    insured: boolean;
  };
  tradeDetails: {
    primaryCategory: PublicProfessionalCategory | null;
    categoryIds: string[];
    tradeTitle: string;
    specialties: string[];
  };
  performanceMetrics: {
    rating: {
      average: number;
      totalReviews: number;
    };
    completedJobs: number;
  };
  location: {
    city: string;
    state: string;
    country: string;
    zip: string;
    address: string;
    coordinates: [number, number] | number[];
    operatingCities: string[];
    coveredZipCodes: string[];
    distanceMiles: number | null;
  };
  activeOfferings: {
    activeServicesCount: number;
    startingPrice: number;
    startingPriceDisplay: string;
  };
  /** Premium Business Profile (listed first in city / state searches, shows the badge). */
  isPremium: boolean;
  premiumExpiresAt: string | null;
  /** Unclaimed scraped listing (quotes / chat / bookings blocked until the owner claims it). */
  isUnclaimedScrapedPro?: boolean;
  /** Record fields behind it: isScraped && isClaimed === false (lib/unclaimed-listing.ts). */
  isScraped?: boolean;
  isClaimed?: boolean;
  externalRating?: ExternalRating | null;
  businessGallery?: BusinessGalleryImage[];
  description?: string;
  phone?: string;
  email?: string;
  website?: string;
  contactRole?: string;
  profile?: {
    yearsInBusiness: number;
    employeeCount: string;
    licensed: boolean;
    insured: boolean;
    paymentMethods?: string[];
  };
  coverage?: {
    cities?: PublicProfessionalCoverageCity[];
    neighborhoods: PublicProfessionalCoverageNeighborhood[];
  };
  workingHours?: WorkingHours[];
  activeServices?: PublicProfessionalActiveService[];
  reviews?: Review[];
  createdAt?: string;
  updatedAt?: string;
};

const WEEKDAYS: WorkingHours["day"][] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

/** Detail responses include hours/coverage/services even when empty. */
export function hasProfessionalDetailFields(
  professional: PublicProfessional | null | undefined,
): boolean {
  if (!professional) return false;
  return (
    professional.workingHours !== undefined ||
    professional.coverage !== undefined ||
    professional.activeServices !== undefined ||
    professional.description !== undefined
  );
}

export type PublicProfessionalsQuery = {
  search?: string;
  /** Customer City + State — the location filter (ZIP / pin only help resolve it). */
  city?: string;
  state?: string;
  zipCode?: string;
  lat?: number | null;
  lng?: number | null;
  radius?: number;
  /** Category ObjectId (or slug) — send ID from Categories API. */
  category?: string;
  subCategory?: string;
  commonServices?: string;
  workingArea?: string;
  minRating?: number;
  isIdentityVerified?: boolean;
  availability?: string;
  sortBy?: PublicProfessionalSortBy;
  sortOrder?: "asc" | "desc";
  /** Client-only token so location select/clear refetches. Never sent to API. */
  locationToken?: string;
};

type PublicProfessionalsState = {
  items: PublicProfessional[];
  query: PublicProfessionalsQuery;
  queryKey: string;
  requestKey: string | null;
  /** Newest non-append request — an older search that finishes later is dropped. */
  latestRequestId: string | null;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  loading: boolean;
  loadingMore: boolean;
  loaded: boolean;
  error: string | null;
  /** Stashed / fetched professional for the profile page (keyed by slug). */
  detail: PublicProfessional | null;
  detailLoading: boolean;
  detailError: string | null;
  /** Full portfolio objects from the profile page — project detail reads these (no refetch). */
  portfolioProjectsByProviderSlug: Record<string, PortfolioProject[]>;
};

export const PUBLIC_PROFESSIONALS_LIMIT = 10;

const initialQuery: PublicProfessionalsQuery = {};

const initialState: PublicProfessionalsState = {
  items: [],
  query: initialQuery,
  queryKey: buildPublicProfessionalsQueryKey(initialQuery),
  requestKey: null,
  latestRequestId: null,
  page: 0,
  limit: PUBLIC_PROFESSIONALS_LIMIT,
  total: 0,
  totalPages: 1,
  hasNextPage: false,
  loading: false,
  loadingMore: false,
  loaded: false,
  error: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  portfolioProjectsByProviderSlug: {},
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string" && Boolean(item.trim()),
  );
}

/** Unique job names this pro actually offers — not the full marketplace catalog dump. */
function uniqueServiceLabels(labels: string[], categoryIds: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of labels) {
    const label = raw.trim();
    if (label.length < 2 || label.length > 48) continue;
    if (/^[a-f0-9]{24}$/i.test(label)) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(label);
  }

  const allowed = new Set<string>();
  for (const id of categoryIds) {
    for (const job of getServiceCategoryById(id)?.commonServices ?? []) {
      allowed.add(job.toLowerCase());
    }
  }
  const scoped = allowed.size
    ? unique.filter((label) => allowed.has(label.toLowerCase()))
    : [];
  if (scoped.length) return scoped;

  const matchedJobs = serviceCategories
    .map((category) =>
      category.commonServices.filter((job) => seen.has(job.toLowerCase())),
    )
    .filter((jobs) => jobs.length > 0);
  if (matchedJobs.length === 1) return matchedJobs[0];
  if (matchedJobs.length === 2) return [...new Set(matchedJobs.flat())];
  return unique.length <= 12 ? unique : unique.slice(0, 2);
}

/** `{ source, average, totalReviews }` from the API, or null when there's no usable rating. */
function normalizeExternalRating(value: unknown): ExternalRating | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const average = Number(record.average);
  if (!Number.isFinite(average) || average <= 0) return null;
  const totalReviews = Number(record.totalReviews);
  return {
    source: typeof record.source === "string" && record.source ? record.source : "google",
    average,
    totalReviews: Number.isFinite(totalReviews) && totalReviews > 0 ? totalReviews : 0,
  };
}

function toNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizePrimaryCategory(
  raw: unknown,
): PublicProfessionalCategory | null {
  if (typeof raw === "string" && raw.trim()) {
    const id = raw.trim();
    return { id, name: "", slug: id };
  }
  const record = asRecord(raw);
  if (!record) return null;
  const id =
    (typeof record.id === "string" && record.id) ||
    (typeof record._id === "string" && record._id) ||
    "";
  if (!id && typeof record.name !== "string" && typeof record.slug !== "string") {
    return null;
  }
  return {
    id,
    name: typeof record.name === "string" ? record.name : "",
    slug: typeof record.slug === "string" ? record.slug : "",
  };
}

function normalizeWorkingHours(raw: unknown): WorkingHours[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];

  const byDay = new Map<string, WorkingHours>();
  for (const entry of raw) {
    const record = asRecord(entry);
    if (!record) continue;
    const dayRaw = typeof record.day === "string" ? record.day.toLowerCase() : "";
    if (!WEEKDAYS.includes(dayRaw as WorkingHours["day"])) continue;
    const day = dayRaw as WorkingHours["day"];
    const open =
      typeof record.open === "string" && record.open.trim()
        ? record.open.trim()
        : null;
    const close =
      typeof record.close === "string" && record.close.trim()
        ? record.close.trim()
        : null;
    const closed = Boolean(record.closed) || (!open && !close);
    byDay.set(day, {
      day,
      open: closed ? null : open,
      close: closed ? null : close,
      closed,
    });
  }

  return WEEKDAYS.map((day) => {
    const found = byDay.get(day);
    if (found) return found;
    return { day, open: null, close: null, closed: true };
  });
}

function normalizeCoverage(
  raw: unknown,
): PublicProfessional["coverage"] | undefined {
  if (raw === undefined) return undefined;
  const record = asRecord(raw);
  const neighborhoodsRaw = Array.isArray(record?.neighborhoods)
    ? record.neighborhoods
    : Array.isArray(raw)
      ? raw
      : [];

  const citiesRaw = Array.isArray(record?.cities) ? record.cities : [];

  const cities = citiesRaw
    .map((item): PublicProfessionalCoverageCity | null => {
      const row = asRecord(item);
      if (!row) return null;
      const id =
        (typeof row.id === "string" && row.id) ||
        (typeof row._id === "string" && row._id) ||
        "";
      const city = typeof row.city === "string" ? row.city : "";
      const state = typeof row.state === "string" ? row.state : "";
      const areasRaw = Array.isArray(row.areas) ? row.areas : [];
      const areas = areasRaw
        .map((area) => {
          const a = asRecord(area);
          if (!a) return null;
          const name = typeof a.name === "string" ? a.name.trim() : "";
          const lat = toNumber(a.lat, NaN);
          const lng = toNumber(a.lng, NaN);
          if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          const zip = typeof a.zip === "string" ? a.zip : undefined;
          return { name, lat, lng, ...(zip ? { zip } : {}) };
        })
        .filter(
          (
            area,
          ): area is { name: string; lat: number; lng: number; zip?: string } =>
            Boolean(area),
        );
      if (!city && !areas.length) return null;
      return { id, city, state, areas };
    })
    .filter((item): item is PublicProfessionalCoverageCity => Boolean(item));

  let neighborhoods = neighborhoodsRaw
    .map((item): PublicProfessionalCoverageNeighborhood | null => {
      const row = asRecord(item);
      if (!row) return null;
      const id =
        (typeof row.id === "string" && row.id) ||
        (typeof row._id === "string" && row._id) ||
        "";
      const title = typeof row.title === "string" ? row.title : "";
      // Skip stale ObjectId-only placeholders
      if (/^[0-9a-fA-F]{24}$/.test(title) && !row.city) return null;
      const coordinates = Array.isArray(row.coordinates)
        ? row.coordinates.filter(
            (value): value is number => typeof value === "number",
          )
        : [];
      return {
        id,
        title,
        city: typeof row.city === "string" ? row.city : "",
        state: typeof row.state === "string" ? row.state : "",
        zip: typeof row.zip === "string" ? row.zip : "",
        address: typeof row.address === "string" ? row.address : "",
        coordinates,
      };
    })
    .filter((item): item is PublicProfessionalCoverageNeighborhood =>
      Boolean(item),
    );

  // Derive flat neighborhoods from cities when API only returns cities
  if (!neighborhoods.length && cities.length) {
    neighborhoods = cities.flatMap((cityEntry) =>
      cityEntry.areas.map((area) => ({
        id: cityEntry.id,
        title: area.name,
        city: cityEntry.city,
        state: cityEntry.state,
        zip: area.zip || "",
        address: [area.name, cityEntry.city, cityEntry.state]
          .filter(Boolean)
          .join(", "),
        coordinates: [area.lng, area.lat],
      })),
    );
  }

  return { cities, neighborhoods };
}

function normalizeActiveService(
  raw: unknown,
): PublicProfessionalActiveService | null {
  const record = asRecord(raw);
  if (!record) return null;
  const slug = typeof record.slug === "string" ? record.slug : "";
  const id =
    (typeof record.id === "string" && record.id) ||
    (typeof record._id === "string" && record._id) ||
    slug;
  if (!id) return null;
  const images = Array.isArray(record.images)
    ? record.images.filter((item): item is string => typeof item === "string")
    : [];
  return {
    id,
    servicesName:
      typeof record.servicesName === "string" ? record.servicesName : "",
    slug,
    price: toNumber(record.price, 0),
    unit: typeof record.unit === "string" ? record.unit : "job",
    images,
    category: normalizePrimaryCategory(record.category),
    commonServices: toStringArray(record.commonServices),
    workingArea: toStringArray(record.workingArea),
  };
}

function normalizeReviews(
  raw: unknown,
  providerId: string,
): Review[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, index): Review | null => {
      const record = asRecord(item);
      if (!record) return null;
      const rating = Math.max(1, Math.min(5, toNumber(record.rating, 0)));
      const body = typeof record.review === "string" ? record.review.trim() : "";
      if (!rating || !body) return null;
      const id =
        (typeof record.id === "string" && record.id) ||
        (typeof record.orderId === "string" && record.orderId) ||
        (typeof record.orderNumber === "string" && record.orderNumber) ||
        `${providerId}-${index + 1}`;
      return {
        id,
        providerId,
        customerName:
          typeof record.customerName === "string" && record.customerName.trim()
            ? record.customerName.trim()
            : "Customer",
        rating,
        body,
        serviceName: undefined,
        createdAt:
          typeof record.completedAt === "string"
            ? record.completedAt
            : typeof record.createdAt === "string"
              ? record.createdAt
              : "",
        isDemo: false,
      };
    })
    .filter((item): item is Review => Boolean(item));
}

export function normalizePublicProfessional(
  raw: unknown,
): PublicProfessional | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id =
    (typeof record.id === "string" && record.id) ||
    (typeof record._id === "string" && record._id) ||
    "";
  if (!id) return null;

  const badge = asRecord(record.verificationBadge) ?? {};
  const trade = asRecord(record.tradeDetails) ?? {};
  const metrics = asRecord(record.performanceMetrics) ?? {};
  const rating = asRecord(metrics.rating) ?? {};
  const location = asRecord(record.location) ?? {};
  const offerings = asRecord(record.activeOfferings) ?? {};
  const profileRecord = "profile" in record ? asRecord(record.profile) : null;
  const coordinates = Array.isArray(location.coordinates)
    ? location.coordinates.filter((value): value is number => typeof value === "number")
    : [];

  const categoryIdsRaw = Array.isArray(trade.categoryIds)
    ? trade.categoryIds
    : [];
  const categoryIds = categoryIdsRaw
    .map((item) => {
      if (typeof item === "string" && item.trim()) return item.trim();
      return normalizePrimaryCategory(item)?.id || "";
    })
    .filter(Boolean);

  const primaryCategory = normalizePrimaryCategory(trade.primaryCategory);
  if (primaryCategory?.id && !categoryIds.includes(primaryCategory.id)) {
    categoryIds.unshift(primaryCategory.id);
  }

  const professional: PublicProfessional = {
    id,
    userId: typeof record.userId === "string" ? record.userId : "",
    fullName: typeof record.fullName === "string" ? record.fullName : "",
    companyName:
      typeof record.companyName === "string" ? record.companyName : "",
    slug: typeof record.slug === "string" ? record.slug : "",
    seoPath: typeof record.seoPath === "string" && record.seoPath ? record.seoPath : null,
    avatarUrl:
      (typeof record.avatarUrl === "string" && record.avatarUrl) ||
      (typeof record.avatar === "string" && record.avatar) ||
      "",
    verificationBadge: {
      isVerified: Boolean(badge.isVerified),
      status: typeof badge.status === "string" ? badge.status : "",
      licensed: Boolean(badge.licensed ?? badge.isLicensed),
      insured: Boolean(badge.insured ?? badge.isInsured),
    },
    tradeDetails: {
      primaryCategory,
      categoryIds,
      tradeTitle: typeof trade.tradeTitle === "string" ? trade.tradeTitle : "",
      specialties: toStringArray(trade.specialties),
    },
    performanceMetrics: {
      rating: {
        average: toNumber(rating.average, 0),
        totalReviews: toNumber(rating.totalReviews, 0),
      },
      completedJobs: toNumber(metrics.completedJobs, 0),
    },
    location: {
      city: typeof location.city === "string" ? location.city : "",
      state:
        (typeof location.state === "string" && location.state) ||
        inferStateFromAddress(
          typeof location.city === "string" ? location.city : "",
          typeof location.address === "string" ? location.address : "",
        ),
      country: typeof location.country === "string" ? location.country : "",
      zip: typeof location.zip === "string" ? location.zip : "",
      address: typeof location.address === "string" ? location.address : "",
      coordinates,
      operatingCities: toStringArray(location.operatingCities),
      coveredZipCodes: toStringArray(location.coveredZipCodes),
      distanceMiles:
        location.distanceMiles == null
          ? null
          : toNumber(location.distanceMiles, 0),
    },
    activeOfferings: {
      activeServicesCount: toNumber(offerings.activeServicesCount, 0),
      startingPrice: toNumber(offerings.startingPrice, 0),
      startingPriceDisplay:
        typeof offerings.startingPriceDisplay === "string"
          ? offerings.startingPriceDisplay
          : "",
    },
    isPremium: Boolean(record.isPremium ?? asRecord(record.premium)?.isPremium),
    premiumExpiresAt:
      typeof asRecord(record.premium)?.expiresAt === "string"
        ? (asRecord(record.premium)?.expiresAt as string)
        : null,
    // Same rule as lib/unclaimed-listing.ts isUnclaimedListing (kept inline: no toast code in the store).
    isUnclaimedScrapedPro:
      record.isUnclaimedScrapedPro === true || (record.isScraped === true && record.isClaimed === false),
    isScraped: record.isScraped === true,
    isClaimed: record.isClaimed !== false,
    externalRating: normalizeExternalRating(record.externalRating),
    createdAt:
      typeof record.createdAt === "string" ? record.createdAt : undefined,
    updatedAt:
      typeof record.updatedAt === "string" ? record.updatedAt : undefined,
  };

  if ("businessGallery" in record) {
    professional.businessGallery = normalizeBusinessGallery(record.businessGallery);
  }
  if ("description" in record) {
    professional.description =
      typeof record.description === "string" ? record.description : "";
  }
  if ("phone" in record) {
    professional.phone = typeof record.phone === "string" ? record.phone : "";
  }
  if ("email" in record) {
    professional.email = typeof record.email === "string" ? record.email : "";
  }
  if ("website" in record) {
    professional.website =
      typeof record.website === "string" ? record.website : "";
  }
  if ("contactRole" in record) {
    professional.contactRole =
      typeof record.contactRole === "string" ? record.contactRole : "Owner";
  }
  if (profileRecord || "profile" in record) {
    professional.profile = {
      yearsInBusiness: toNumber(profileRecord?.yearsInBusiness, 0),
      employeeCount:
        typeof profileRecord?.employeeCount === "string"
          ? profileRecord.employeeCount
          : profileRecord?.employeeCount != null
            ? String(profileRecord.employeeCount)
            : "",
      licensed: Boolean(profileRecord?.licensed),
      insured: Boolean(profileRecord?.insured),
      paymentMethods: Array.isArray(profileRecord?.paymentMethods)
        ? profileRecord.paymentMethods
            .map((item) => String(item || "").trim())
            .filter(Boolean)
        : [],
    };
  }
  if ("coverage" in record) {
    professional.coverage = normalizeCoverage(record.coverage);
  }
  if ("workingHours" in record) {
    professional.workingHours = normalizeWorkingHours(record.workingHours) ?? [];
  }
  if ("activeServices" in record) {
    professional.activeServices = Array.isArray(record.activeServices)
      ? record.activeServices
          .map(normalizeActiveService)
          .filter((item): item is PublicProfessionalActiveService => Boolean(item))
      : [];
  }
  if ("reviews" in record) {
    professional.reviews = normalizeReviews(record.reviews, id) ?? [];
  }

  return professional;
}

function parsePublicProfessionalsResponse(response: unknown): {
  items: PublicProfessional[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
} {
  const root = asRecord(response) ?? {};
  const nested = asRecord(root.data);

  const rawList: unknown[] =
    (Array.isArray(root.data) && root.data) ||
    (nested && Array.isArray(nested.data) && nested.data) ||
    (Array.isArray(root.professionals) && root.professionals) ||
    (Array.isArray(response) && response) ||
    [];

  const meta =
    asRecord(root.pagination) ??
    asRecord(root.meta) ??
    (nested ? asRecord(nested.pagination) : null) ??
    {};

  const items = rawList
    .map(normalizePublicProfessional)
    .filter((item): item is PublicProfessional => Boolean(item));

  const page = Math.max(1, toNumber(meta.currentPage ?? meta.page, 1));
  const limit = Math.max(1, toNumber(meta.limit, PUBLIC_PROFESSIONALS_LIMIT));
  const total = Math.max(
    0,
    toNumber(meta.totalRecords ?? meta.totalDocs ?? meta.total, items.length),
  );

  let totalPages = Math.max(0, toNumber(meta.totalPages, 0));
  if (!totalPages && total > 0) {
    totalPages = Math.max(1, Math.ceil(total / limit));
  }
  if (!totalPages) totalPages = 1;

  const rawNext = meta.hasNextPage;
  const hasNextPage =
    rawNext === true ||
    rawNext === "true" ||
    (rawNext !== false &&
      rawNext !== "false" &&
      (page < totalPages || page * limit < total));

  return { items, page, limit, total, totalPages, hasNextPage };
}

/** Detail payload: `{ success, data: Professional }` or bare professional object. */
function extractDetailEntity(response: unknown): PublicProfessional | null {
  const root = asRecord(response) ?? {};
  if (root.data != null && !Array.isArray(root.data)) {
    return normalizePublicProfessional(root.data);
  }
  return normalizePublicProfessional(response);
}

/**
 * No longer called (performance): it fetched the full profile of every pro without a banner
 * (up to 10 extra requests per page) and the list waited for all of them. The list API already
 * returns `businessGallery` from the same data as the profile, so those calls never found a banner.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function attachMissingGalleries(items: PublicProfessional[]) {
  const missing = items.filter(
    (item) => !galleryBanner(normalizeBusinessGallery(item.businessGallery)),
  );
  if (!missing.length) return items;

  const results = await Promise.allSettled(
    missing.map((item) =>
      getData(publicApi.professional(item.slug || item.id), undefined, {
        silent: true,
      }),
    ),
  );

  const extras = new Map<string, PublicProfessional>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    const professional = extractDetailEntity(result.value);
    if (!professional) continue;
    extras.set(professional.id, professional);
    if (professional.slug) extras.set(professional.slug, professional);
  }

  return items.map((item) => {
    const extra = extras.get(item.id) || extras.get(item.slug);
    if (!extra?.businessGallery?.length) return item;
    return { ...item, businessGallery: extra.businessGallery };
  });
}

export async function hydrateProviderCardCovers(
  providers: Provider[],
): Promise<Provider[]> {
  const missing = providers.filter((item) => !item.coverImage?.trim());
  if (!missing.length) return providers;

  const results = await Promise.allSettled(
    missing.map((item) =>
      getData(publicApi.professional(item.slug || item.id), undefined, {
        silent: true,
      }),
    ),
  );

  const covers = new Map<string, string>();
  missing.forEach((item, index) => {
    const result = results[index];
    if (!result || result.status !== "fulfilled") return;
    const professional = extractDetailEntity(result.value);
    const url = galleryBanner(
      normalizeBusinessGallery(professional?.businessGallery),
    )?.url;
    if (!url) return;
    covers.set(item.id, url);
    if (item.slug) covers.set(item.slug, url);
  });

  return providers.map((item) => {
    const cover = item.coverImage?.trim() || covers.get(item.id) || covers.get(item.slug);
    return cover ? { ...item, coverImage: cover } : item;
  });
}

export function selectPublicProfessionalBySlug(
  state: { publicProfessionals?: PublicProfessionalsState },
  slug: string,
): PublicProfessional | null {
  const slice = state.publicProfessionals;
  const key = String(slug || "").trim();
  if (!slice || !key) return null;
  if (slice.detail?.slug === key || slice.detail?.id === key) {
    return slice.detail;
  }
  return (
    slice.items.find((item) => item.slug === key || item.id === key) ?? null
  );
}

/** Map API professional → existing Provider shape for map + cards. */
// (hydrateProviderCardCovers above is no longer called by the detail pages — same reason as
// attachMissingGalleries: the related / list APIs already return the gallery.)
export function publicProfessionalToProvider(
  professional: PublicProfessional,
): Provider {
  const coords = Array.isArray(professional.location.coordinates)
    ? professional.location.coordinates
    : [];
  let lng = toNumber(coords[0], NaN);
  let lat = toNumber(coords[1], NaN);

  // Many pros only have ServiceArea records (with location.coordinates) but no
  // `professional.location.coordinates` on the office location — fall back to
  // their coverage/city data so the map can still auto-zoom instead of
  // defaulting to 0,0 (null island) and rendering a world-view.
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    const neighborhoods = professional.coverage?.neighborhoods ?? [];
    const cities = professional.coverage?.cities ?? [];

    const candidates: { lat: number; lng: number }[] = [];
    for (const n of neighborhoods) {
      if (Array.isArray(n.coordinates) && n.coordinates.length >= 2) {
        const nLng = toNumber(n.coordinates[0], NaN);
        const nLat = toNumber(n.coordinates[1], NaN);
        if (Number.isFinite(nLat) && Number.isFinite(nLng)) {
          candidates.push({ lat: nLat, lng: nLng });
        }
      }
    }
    for (const c of cities) {
      for (const area of c.areas ?? []) {
        if (Number.isFinite(area.lat) && Number.isFinite(area.lng)) {
          candidates.push({ lat: area.lat, lng: area.lng });
        }
      }
    }

    if (candidates.length) {
      lat =
        candidates.reduce((sum, point) => sum + point.lat, 0) /
        candidates.length;
      lng =
        candidates.reduce((sum, point) => sum + point.lng, 0) /
        candidates.length;
    }
  }

  if (!Number.isFinite(lat)) lat = 0;
  if (!Number.isFinite(lng)) lng = 0;
  const primary = professional.tradeDetails.primaryCategory;
  const categoryIds = professional.tradeDetails.categoryIds.length
    ? professional.tradeDetails.categoryIds
    : primary?.id
      ? [primary.id]
      : [];
  const resolvedCategoryNames = categoryIds
    .map((id) => getServiceCategoryById(id)?.name)
    .filter((name): name is string => Boolean(name));
  const specialtyLabels = uniqueServiceLabels(
    professional.tradeDetails.specialties,
    categoryIds,
  );
  const serviceLabels = (
    specialtyLabels.length
      ? specialtyLabels
      : resolvedCategoryNames.length
        ? resolvedCategoryNames
        : [
            primary?.name?.trim() ||
              professional.tradeDetails.tradeTitle?.trim() ||
              "",
          ]
  ).filter(Boolean);

  // tradeTitle is the contact's role; "Owner" / "Professional Specialist" isn't a trade
  // ("Owner for Greeley homes."), so the category names it instead.
  const roleTitle = professional.tradeDetails.tradeTitle?.trim() || "";
  const tradeLabel =
    (/^((business )?owner|professional specialist)$/i.test(roleTitle) ? "" : roleTitle) ||
    (resolvedCategoryNames[0] ? `${resolvedCategoryNames[0]} services` : "") ||
    serviceLabels[0] ||
    "Home services";
  const city = professional.location.city.trim();
  const specialtyPreview = professional.tradeDetails.specialties
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 4);

  const apiDescription = professional.description?.trim() || "";
  const aboutParts = apiDescription
    ? [apiDescription]
    : [
        city ? `${tradeLabel} for ${city} homes.` : `${tradeLabel}.`,
        specialtyPreview.length
          ? `Specialties include ${specialtyPreview.join(", ")}.`
          : "",
      ].filter(Boolean);

  let yearsInBusiness = toNumber(professional.profile?.yearsInBusiness, 0);
  let foundedYear = 0;
  if (yearsInBusiness > 0) {
    foundedYear = new Date().getFullYear() - yearsInBusiness;
  } else if (professional.createdAt && !professional.isUnclaimedScrapedPro) {
    // (Not for unclaimed listings: their record date isn't when the business started.)
    const created = new Date(professional.createdAt);
    if (!Number.isNaN(created.getTime())) {
      foundedYear = created.getFullYear();
      yearsInBusiness = Math.max(0, new Date().getFullYear() - foundedYear);
    }
  }

  const coverageNeighborhoods = professional.coverage?.neighborhoods ?? [];
  const coveragePoints = coverageNeighborhoods
    .map((neighborhood) => {
      const nCoords = Array.isArray(neighborhood.coordinates)
        ? neighborhood.coordinates
        : [];
      const nLng = toNumber(nCoords[0], NaN);
      const nLat = toNumber(nCoords[1], NaN);
      if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;
      if (nLat === 0 && nLng === 0) return null;
      return {
        zip: neighborhood.zip || neighborhood.title,
        name: neighborhood.title || neighborhood.city || neighborhood.zip || "Area",
        lat: nLat,
        lng: nLng,
      };
    })
    .filter(
      (
        point,
      ): point is { zip: string; name: string; lat: number; lng: number } =>
        Boolean(point),
    );

  const serviceArea = [
    ...new Set([
      ...professional.location.coveredZipCodes,
      ...coverageNeighborhoods.map((item) => item.zip).filter(Boolean),
    ]),
  ];

  // Covered place names for the card ("Covers Denver, Boulder…"): coverage cities, then named
  // neighborhoods (a ZIP / id title falls back to its city), operating cities, known ZIP names.
  const areaSeen = new Set<string>();
  const coverageAreaNames: string[] = [];
  const addArea = (value: unknown) => {
    const name = String(value ?? "").trim();
    if (!name || /^\d{5}(-\d{4})?$/.test(name) || /^[0-9a-f]{24}$/i.test(name) || areaSeen.has(name.toLowerCase())) return;
    areaSeen.add(name.toLowerCase());
    coverageAreaNames.push(name);
  };
  (professional.coverage?.cities ?? []).forEach((entry) => addArea(entry.city));
  coverageNeighborhoods.forEach((item) => addArea(/^[\d\s-]+$/.test(item.title || "") || !item.title ? item.city : item.title));
  (professional.location.operatingCities ?? []).forEach(addArea);
  serviceArea.forEach((zip) => addArea(getAreaName(zip)));

  const gallery = normalizeBusinessGallery(professional.businessGallery);
  const banner = galleryBanner(gallery);
  const galleryFromServices = (professional.activeServices ?? [])
    .flatMap((service) => service.images)
    .filter(Boolean);
  const galleryUrls = gallery.length
    ? galleryRest(gallery).map((item) => item.url)
    : galleryFromServices;

  return {
    id: professional.id,
    slug: professional.slug || professional.id,
    seoPath: professional.seoPath ?? null,
    companyName: professional.companyName || professional.fullName || "Professional",
    logoInitials: logoInitials(
      professional.companyName || professional.fullName || "P",
    ),
    logoUrl: professional.avatarUrl || undefined,
    coverImage: banner?.url,
    images: galleryUrls.length ? galleryUrls : undefined,
    startingPrice: professional.activeOfferings.startingPrice || undefined,
    description: aboutParts.join(" "),
    rating: professional.performanceMetrics.rating.average,
    reviewCount: professional.performanceMetrics.rating.totalReviews,
    yearsInBusiness,
    licensed:
      professional.verificationBadge.licensed ||
      Boolean(professional.profile?.licensed),
    insured:
      professional.verificationBadge.insured ||
      Boolean(professional.profile?.insured),
    categoryIds,
    serviceLabels: serviceLabels.length ? serviceLabels : undefined,
    serviceArea,
    coveragePoints: coveragePoints.length ? coveragePoints : undefined,
    coverageAreaNames: coverageAreaNames.length ? coverageAreaNames : undefined,
    street: professional.location.address,
    city: professional.location.city,
    state:
      professional.location.state ||
      inferStateFromAddress(
        professional.location.city,
        professional.location.address,
      ),
    zip: professional.location.zip,
    lat,
    lng,
    phone: professional.phone?.trim() || "",
    email: professional.email?.trim() || "",
    website:
      professional.website !== undefined
        ? professional.website.trim()
        : undefined,
    workingHours: professional.workingHours ?? [],
    gallery: galleryFromServices,
    foundedYear,
    employeeCount: professional.profile?.employeeCount?.trim() || "",
    paymentMethods: Array.isArray(professional.profile?.paymentMethods)
      ? professional.profile.paymentMethods.filter(
          (item): item is string =>
            typeof item === "string" && Boolean(item.trim()),
        )
      : [],
    reviews: professional.reviews ?? [],
    isPremium: professional.isPremium,
    premiumExpiresAt: professional.premiumExpiresAt ?? undefined,
    isUnclaimedScrapedPro: Boolean(professional.isUnclaimedScrapedPro),
    isScraped: professional.isScraped === true,
    isClaimed: professional.isClaimed !== false,
    externalRating: professional.externalRating ?? null,
    distanceMiles: professional.location.distanceMiles ?? null,
    contact: professional.fullName.trim()
      ? {
          name: professional.fullName.trim(),
          role: professional.contactRole?.trim() || "Business owner",
        }
      : undefined,
  };
}

export function buildPublicProfessionalsQueryKey(
  query: PublicProfessionalsQuery,
): string {
  const normalized: Record<string, string | number | boolean> = {};
  const entries = Object.entries(query).sort(([a], [b]) => a.localeCompare(b));
  for (const [key, value] of entries) {
    if (value == null || value === "") continue;
    if (typeof value === "number" && !Number.isFinite(value)) continue;
    normalized[key] = value as string | number | boolean;
  }
  return JSON.stringify(normalized);
}

type LiveLocationFields = {
  zip: string;
  city: string;
  state: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
};

/** Merge UI filters with live Redux location for a request (non-append). */
export function resolvePublicProfessionalsQuery(
  incoming: PublicProfessionalsQuery | undefined,
  location: LiveLocationFields,
): { query: PublicProfessionalsQuery; committed: boolean } {
  const hasZip = Boolean(location.zip.trim());
  const hasCoords =
    location.latitude != null &&
    Number.isFinite(location.latitude) &&
    location.longitude != null &&
    Number.isFinite(location.longitude);

  // UI signals an unfiltered catalog with locationToken "all" (no committed place).
  const wantsAllLocations =
    !incoming?.locationToken || incoming.locationToken === "all";

  const query: PublicProfessionalsQuery = {
    ...incoming,
  };

  if (wantsAllLocations) {
    delete query.city;
    delete query.state;
    delete query.zipCode;
    delete query.lat;
    delete query.lng;
    delete query.radius;
    query.locationToken = "all";
  } else {
    // State (alone = the whole state), City + State, a ZIP or a pin — the API resolves the
    // ZIP / pin to City + State. lat/lng only sort by distance; there is no radius.
    const state = location.state.trim();
    query.state = state || undefined;
    query.city = state && location.city.trim() ? location.city.trim() : undefined;
    query.zipCode = hasZip ? location.zip.trim() : undefined;
    // A pin is sent only when it is the sole location (the API resolves it to City + State).
    // With a state or ZIP the API sorts from the city centre — no lat/lng needed.
    const pinOnly = hasCoords && !state && !hasZip;
    query.lat = pinOnly ? location.latitude : undefined;
    query.lng = pinOnly ? location.longitude : undefined;
    query.locationToken = [
      location.zip,
      location.city,
      location.state,
      location.country,
      location.latitude ?? "",
      location.longitude ?? "",
    ].join("|");
  }

  delete query.radius;
  if (!query.zipCode) delete query.zipCode;
  if (!query.city) delete query.city;
  if (!query.state) delete query.state;
  if (query.lat == null || !Number.isFinite(query.lat)) delete query.lat;
  if (query.lng == null || !Number.isFinite(query.lng)) delete query.lng;
  if (query.minRating == null || query.minRating <= 0) delete query.minRating;
  if (!query.sortBy) {
    delete query.sortBy;
    delete query.sortOrder;
  }

  // Location is optional — empty means unfiltered catalog (pagination still applies).
  return { query, committed: true };
}

function toRequestParams(
  query: PublicProfessionalsQuery,
  page: number,
  limit: number,
): Record<string, string | number | boolean | null | undefined> {
  const hasCoords =
    query.lat != null &&
    Number.isFinite(query.lat) &&
    query.lng != null &&
    Number.isFinite(query.lng);

  return {
    page,
    limit,
    search: query.search?.trim() || undefined,
    q: undefined,
    city: query.city?.trim() || undefined,
    state: query.state?.trim() || undefined,
    zipCode: query.zipCode?.trim() || undefined,
    lat: hasCoords ? query.lat : undefined,
    lng: hasCoords ? query.lng : undefined,
    category: query.category?.trim() || undefined,
    subCategory: query.subCategory?.trim() || undefined,
    commonServices: query.commonServices?.trim() || undefined,
    workingArea: query.workingArea?.trim() || undefined,
    minRating:
      query.minRating != null && query.minRating > 0
        ? query.minRating
        : undefined,
    isIdentityVerified:
      query.isIdentityVerified === true ? true : undefined,
    availability: query.availability?.trim() || undefined,
    sortBy: query.sortBy || undefined,
    sortOrder: query.sortBy ? query.sortOrder || "desc" : undefined,
  };
}

function logoInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export type FetchPublicProfessionalsArg = {
  query?: PublicProfessionalsQuery;
  append?: boolean;
  /** Page size for a fresh (non-append) load. Omitted = PUBLIC_PROFESSIONALS_LIMIT (10). The landing
   *  "Built for homeowners" grid asks for 12 (3 rows of 4). Appends keep the loaded page size. */
  limit?: number;
};

export type FetchPublicProfessionalsResult = {
  items: PublicProfessional[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  append: boolean;
  query: PublicProfessionalsQuery;
  queryKey: string;
};

export const fetchPublicProfessionals = createAsyncThunk<
  FetchPublicProfessionalsResult,
  FetchPublicProfessionalsArg | undefined,
  {
    state: {
      publicProfessionals: PublicProfessionalsState;
      location: {
        address: string;
        zip: string;
        city: string;
        state: string;
        country: string;
        latitude: number | null;
        longitude: number | null;
      };
    };
    rejectValue: string;
    pendingMeta: { queryKey: string | null };
  }
>(
  "publicProfessionals/fetch",
  async (arg, { getState, rejectWithValue }) => {
    const state = getState().publicProfessionals;
    const location = getState().location;
    const append = Boolean(arg?.append);
    const incoming = arg?.query;

    const resolved = append
      ? null
      : resolvePublicProfessionalsQuery(incoming, location);
    const nextQuery: PublicProfessionalsQuery = append
      ? {
          ...state.query,
          ...incoming,
        }
      : resolved!.query;

    const requestedLimit = Math.max(1, arg?.limit ?? PUBLIC_PROFESSIONALS_LIMIT);

    if (
      !append &&
      state.loaded &&
      state.items.length &&
      state.queryKey === buildPublicProfessionalsQueryKey(nextQuery) &&
      // Reuse only if the loaded page is at least as big as this caller needs.
      (state.limit >= requestedLimit || !state.hasNextPage)
    ) {
      return {
        items: state.items,
        page: state.page,
        limit: state.limit,
        total: state.total,
        totalPages: state.totalPages,
        hasNextPage: state.hasNextPage,
        append: false,
        query: nextQuery,
        queryKey: state.queryKey,
      };
    }

    const queryKey = buildPublicProfessionalsQueryKey(nextQuery);
    const page = append ? state.page + 1 : 1;
    const limit = append
      ? state.limit || PUBLIC_PROFESSIONALS_LIMIT
      : requestedLimit;

    try {
      const response = await getData(
        publicApi.professionals,
        toRequestParams(nextQuery, page, limit),
        { silent: true },
      );
      const parsed = parsePublicProfessionalsResponse(response);
      // Performance: no per-pro profile requests — the list already carries businessGallery.
      // const items = await attachMissingGalleries(parsed.items);
      const items = parsed.items;
      return {
        items,
        page: parsed.page,
        limit: parsed.limit,
        total: parsed.total,
        totalPages: parsed.totalPages,
        hasNextPage: parsed.hasNextPage,
        append,
        query: nextQuery,
        queryKey,
      };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  },
  {
    condition: (arg, { getState }) => {
      const state = getState().publicProfessionals;
      const location = getState().location;
      if (arg?.append) {
        return !state.loading && !state.loadingMore && state.hasNextPage;
      }
      // Was: `if (state.loading) return false;` — that dropped the search for the customer's
      // location when it arrived while the first (all areas) load was still running.
      const incoming =
        arg && typeof arg === "object" ? arg.query : undefined;
      const { query } = resolvePublicProfessionalsQuery(
        incoming,
        location,
      );
      const queryKey = buildPublicProfessionalsQueryKey(query);
      // The same search is already on its way.
      if (state.loading && state.requestKey === queryKey) return false;
      if (
        !state.loading &&
        state.loaded &&
        state.items.length &&
        state.queryKey === queryKey
      ) {
        return false;
      }
      return true;
    },
    // Resolved key of a new search, so the reducer can track what is in flight.
    getPendingMeta: ({ arg }, { getState }) => {
      if (arg?.append) return { queryKey: null };
      const { query } = resolvePublicProfessionalsQuery(
        arg?.query,
        getState().location,
      );
      return { queryKey: buildPublicProfessionalsQueryKey(query) };
    },
  },
);

/**
 * Fallback for direct URL / refresh when listing state is unavailable.
 * Skips the network call when detail or list items already hold this slug.
 */
export const fetchPublicProfessionalBySlug = createAsyncThunk<
  PublicProfessional,
  string,
  {
    state: { publicProfessionals: PublicProfessionalsState };
    rejectValue: string;
  }
>(
  "publicProfessionals/fetchBySlug",
  async (slug, { rejectWithValue }) => {
    const trimmed = String(slug || "").trim();
    if (!trimmed) {
      return rejectWithValue("Professional slug is required.");
    }
    try {
      const response = await getData(
        publicApi.professional(trimmed),
        undefined,
        { silent: true },
      );
      const entity = extractDetailEntity(response);
      if (!entity) {
        return rejectWithValue("Professional not found.");
      }
      return entity;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error));
    }
  },
  {
    condition: (slug, { getState }) => {
      const trimmed = String(slug || "").trim();
      if (!trimmed) return false;
      const state = getState().publicProfessionals;
      if (state.detailLoading) return false;
      const candidate =
        (state.detail &&
        (state.detail.slug === trimmed || state.detail.id === trimmed)
          ? state.detail
          : null) ||
        state.items.find(
          (item) => item.slug === trimmed || item.id === trimmed,
        ) ||
        null;
      if (candidate && hasProfessionalDetailFields(candidate)) return false;
      return true;
    },
  },
);

const publicProfessionalsSlice = createSlice({
  name: "publicProfessionals",
  initialState,
  reducers: {
    /** Stash listing card data so the profile page can render without a fetch. */
    setPublicProfessionalDetail(
      state,
      action: PayloadAction<PublicProfessional>,
    ) {
      state.detail = action.payload;
      state.detailLoading = false;
      state.detailError = null;
    },
    clearPublicProfessionalDetail(state) {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    /** Cache profile portfolio cards so /projects/[slug] can render from state. */
    setPublicPortfolioProjects(
      state,
      action: PayloadAction<{ providerSlug: string; projects: PortfolioProject[] }>,
    ) {
      const providerSlug = String(action.payload.providerSlug || "").trim();
      if (!providerSlug) return;
      state.portfolioProjectsByProviderSlug[providerSlug] = action.payload.projects;
    },
    clearPublicProfessionalsError(state) {
      state.error = null;
      state.detailError = null;
    },
    /** Keep list visible; force the next fetch for the same filters. */
    markPublicProfessionalsStale(state) {
      state.loaded = false;
      state.queryKey = "";
      state.requestKey = "";
    },
    resetPublicProfessionals() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPublicProfessionals.pending, (state, action) => {
        const append = Boolean(
          action.meta.arg &&
            typeof action.meta.arg === "object" &&
            action.meta.arg.append,
        );
        if (append) {
          state.loadingMore = true;
        } else {
          const incoming =
            action.meta.arg && typeof action.meta.arg === "object"
              ? action.meta.arg.query
              : undefined;
          const nextQuery: PublicProfessionalsQuery = incoming
            ? { ...incoming }
            : { ...state.query };
          state.requestKey =
            action.meta.queryKey ?? buildPublicProfessionalsQueryKey(nextQuery);
          state.latestRequestId = action.meta.requestId;
          state.loading = true;
          if (!state.items.length) {
            state.total = 0;
            state.page = 0;
            state.hasNextPage = false;
          }
        }
        state.error = null;
      })
      .addCase(fetchPublicProfessionals.fulfilled, (state, action) => {
        if (action.payload.append) {
          state.loadingMore = false;
          // A new search replaced the list while this page loaded — drop the page.
          if (state.loading || action.payload.queryKey !== state.queryKey) return;
        } else {
          // An older search finished after a newer one started — keep the newer one.
          if (action.meta.requestId !== state.latestRequestId) return;
          state.loading = false;
          state.requestKey = null;
        }
        state.loaded = true;
        state.query = action.payload.query;
        state.queryKey = action.payload.queryKey;
        state.page = action.payload.page;
        state.limit = action.payload.limit;
        state.total = action.payload.total;
        state.totalPages = action.payload.totalPages;
        state.hasNextPage = action.payload.hasNextPage;

        if (action.payload.append) {
          const seen = new Set(state.items.map((item) => item.id));
          for (const item of action.payload.items) {
            if (!seen.has(item.id)) {
              state.items.push(item);
              seen.add(item.id);
            }
          }
          return;
        }

        state.items = action.payload.items;
      })
      .addCase(fetchPublicProfessionals.rejected, (state, action) => {
        if (action.meta.arg?.append) {
          state.loadingMore = false;
        } else {
          if (action.meta.requestId !== state.latestRequestId) return;
          state.loading = false;
          state.requestKey = null;
        }
        state.error =
          action.payload ||
          action.error.message ||
          "Failed to load professionals.";
      })
      .addCase(fetchPublicProfessionalBySlug.pending, (state) => {
        state.detailLoading = true;
        state.detailError = null;
      })
      .addCase(fetchPublicProfessionalBySlug.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.detail = action.payload;
        state.detailError = null;
      })
      .addCase(fetchPublicProfessionalBySlug.rejected, (state, action) => {
        state.detailLoading = false;
        state.detailError =
          action.payload ||
          action.error.message ||
          "Failed to load professional.";
      });
  },
});

export const {
  setPublicProfessionalDetail,
  clearPublicProfessionalDetail,
  setPublicPortfolioProjects,
  clearPublicProfessionalsError,
  markPublicProfessionalsStale,
  resetPublicProfessionals,
} = publicProfessionalsSlice.actions;

export default publicProfessionalsSlice.reducer;

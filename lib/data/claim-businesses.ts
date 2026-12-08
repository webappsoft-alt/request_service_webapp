import { scrubPlaceholderEmails } from "@/lib/placeholder-email";
import { publicApi } from "@/components/api/ApiRoutesFile";

/**
 * Scraped businesses now show as unclaimed Pro listings in Find a Professional and on /pros/:slug.
 * While this is false the separate claim pages are paused: /claim-business redirects to Find a
 * Professional, /claim-business/:slug to the business's Pro profile, and no Claim button is shown.
 * Set Password and outreach links redirect too. Set true (together with the backend's
 * business-claim/service.js CLAIM_WORKFLOW_ENABLED) to bring the claim directory, Claim button and
 * Set Password back; the Claim button then shows on Pros where isScraped && !isClaimed.
 */
export const CLAIM_PAGES_PUBLIC = false;

/** What the business page offers: Claim → (Admin review) → Set Password → Claimed. */
export type ClaimActionState = "claim" | "pending" | "set_password" | "claimed";

export type ClaimBusiness = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: { id: string; name: string; slug: string } | null;
  subCategory: { id: string; name: string; slug: string } | null;
  primaryCategory: string;
  phone: string;
  website: string;
  thumbnail: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  location: { lat: number | null; lng: number | null };
  rating: number;
  reviewsCount: number;
  operatingHours: Record<string, string>;
  isClaimed: boolean;
  claimStatus: string;
  passwordSet: boolean;
  actionState: ClaimActionState;
  /** The business's Pro profile slug (/pros/<proSlug>); "" when it has none. */
  proSlug?: string;
};

export type ClaimBusinessPage = {
  items: ClaimBusiness[];
  pagination: { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean };
};

const EMPTY_PAGE: ClaimBusinessPage = {
  items: [],
  pagination: { page: 1, limit: 12, total: 0, totalPages: 0, hasNextPage: false },
};

function apiBase() {
  return String(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
}

/** Server: one page of open (not claimed) businesses. Never throws; empty on failure. */
export async function fetchClaimBusinesses(query: {
  page?: number;
  search?: string;
  city?: string;
  category?: string;
  limit?: number;
}): Promise<ClaimBusinessPage> {
  const base = apiBase();
  if (!base) return EMPTY_PAGE;
  const params = new URLSearchParams({ page: String(query.page || 1), limit: String(query.limit || 12) });
  if (query.search) params.set("search", query.search);
  if (query.city) params.set("city", query.city);
  if (query.category) params.set("category", query.category);
  try {
    // Fresh on every request: a business claimed a minute ago must drop off the list.
    const response = await fetch(`${base}/${publicApi.claimBusinesses}?${params}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return EMPTY_PAGE;
    const json = (scrubPlaceholderEmails(await response.json())) as { data?: ClaimBusiness[]; pagination?: ClaimBusinessPage["pagination"] };
    return { items: Array.isArray(json.data) ? json.data : [], pagination: json.pagination ?? EMPTY_PAGE.pagination };
  } catch {
    return EMPTY_PAGE;
  }
}

/** Server: one business by slug (null when missing). */
export async function fetchClaimBusiness(slug: string): Promise<ClaimBusiness | null> {
  const base = apiBase();
  const clean = String(slug || "").trim().toLowerCase();
  if (!base || !/^[a-z0-9-]{3,160}$/.test(clean)) return null;
  try {
    const response = await fetch(`${base}/${publicApi.claimBusiness(clean)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const json = (scrubPlaceholderEmails(await response.json())) as { data?: ClaimBusiness };
    return json.data ?? null;
  } catch {
    return null;
  }
}

const DAY_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

/** Opening hours in week order: [["Monday", "8 AM–5 PM"], …]. */
export function orderedHours(hours: Record<string, string> | undefined): Array<[string, string]> {
  const entries = Object.entries(hours || {}).filter(([, value]) => typeof value === "string" && value.trim());
  return entries
    .sort(([a], [b]) => {
      const ia = DAY_ORDER.indexOf(a.toLowerCase());
      const ib = DAY_ORDER.indexOf(b.toLowerCase());
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    })
    .map(([day, value]) => [day.charAt(0).toUpperCase() + day.slice(1), value]);
}

export function businessCategoryLabel(business: Pick<ClaimBusiness, "category" | "subCategory" | "primaryCategory">) {
  return business.subCategory?.name || business.category?.name || business.primaryCategory || "Local business";
}

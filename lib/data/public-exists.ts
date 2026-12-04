import { publicApi } from "@/components/api/ApiRoutesFile";

/**
 * Server-side existence checks for public pages, so an unknown link returns a real HTTP 404
 * (`notFound()` before any streaming starts) instead of a 200 "soft 404".
 *
 * Only a definite 404 from the API counts as missing: a network error, a 5xx or an unset API base
 * returns `true`, so an outage never turns real pages into 404s.
 */
function apiBase() {
  return String(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
}

async function apiSaysExists(path: string, revalidate: number): Promise<boolean> {
  const base = apiBase();
  if (!base) return true;
  try {
    const response = await fetch(`${base}/${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate },
    });
    return response.status !== 404;
  } catch {
    return true;
  }
}

/** A live Pro profile by slug (served from the same fetch cache as the profile's SEO data). */
export function publicProfessionalExists(slug: string) {
  const trimmed = String(slug || "").trim();
  if (!trimmed) return Promise.resolve(false);
  return apiSaysExists(publicApi.professional(trimmed), 300);
}

/** A shared estimate link (/{token} and /e/{token}). Not cached: a new link works at once. */
export function publicEstimateExists(token: string) {
  const trimmed = String(token || "").trim();
  if (!trimmed) return Promise.resolve(false);
  return apiSaysExists(publicApi.estimate(encodeURIComponent(trimmed)), 0);
}

/**
 * City / state directory behind /locations/* and /pros/locations/* (and the sitemap).
 *
 * Source of truth (2026-12-14): the backend `GET public/locations`, managed in Admin → Locations.
 * The backend was seeded with every state and city this file used to build from the static lists
 * below (explore markets, Pro Service Areas cities, directory-only cities). Those lists stay as the
 * fallback when the API is unreachable or not configured (e.g. a build without the backend), so
 * pages and the sitemap never go empty.
 *
 * Server code calls `await getLocationDirectory()` and uses its methods. Results are cached per
 * request (React `cache`) and the API response for 60s (fetch revalidate), so Admin changes show up
 * within about a minute.
 */

import { cache } from "react";
import { publicApi } from "@/components/api/ApiRoutesFile";
import { CITY_SERVICE_AREAS } from "@/lib/data/city-service-areas";
import { DIRECTORY_CITIES } from "@/lib/data/location-directory-cities";
import { parseLocationStates } from "@/lib/data/location-api";
import { COLORADO_CITIES, FEATURED_MARKETS } from "@/lib/data/markets";
import { normalizeUsStateCode, usStateName } from "@/lib/data/us-states";
import { slugifyPlace } from "@/lib/public-paths";

export type LocationState = {
  code: string;
  name: string;
  /** URL segment, e.g. "co". */
  slug: string;
};

export type LocationCity = {
  city: string;
  state: LocationState;
  /** URL segment, e.g. "fort-collins". */
  slug: string;
  zip?: string;
};

export type LocationStateGroup = LocationState & { cities: LocationCity[] };

export type LocationDirectory = {
  /** "api" = Admin-managed list; "static" = built-in fallback. */
  source: "api" | "static";
  /** Every city, by state name then city name (A–Z). */
  cities: LocationCity[];
  /** States with at least one city (A–Z). */
  states: LocationState[];
  citiesInState: (stateSlug: string) => LocationCity[];
  getState: (slug: string) => LocationState | undefined;
  getCity: (stateSlug: string, citySlug: string) => LocationCity | undefined;
  /** Resolve a free-text city + state (e.g. from ?city=Denver&state=CO) to its landing page. */
  findCity: (city?: string, state?: string) => LocationCity | undefined;
  nearbyCities: (entry: LocationCity, limit?: number) => LocationCity[];
  /** The explore markets (Colorado + featured metros) that have a page — linked from Pro landing pages. */
  activeMarkets: () => LocationCity[];
};

function toState(code: string): LocationState | undefined {
  const normalized = normalizeUsStateCode(code);
  if (!normalized) return undefined;
  return { code: normalized, name: usStateName(normalized), slug: normalized.toLowerCase() };
}

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });

function buildDirectory(list: LocationCity[], source: LocationDirectory["source"]): LocationDirectory {
  const cities = [...list].sort((a, b) => byName(a.state.name, b.state.name) || byName(a.city, b.city));
  const byState = new Map<string, LocationCity[]>();
  const byKey = new Map<string, LocationCity>();
  const stateMap = new Map<string, LocationState>();
  for (const entry of cities) {
    const group = byState.get(entry.state.slug);
    if (group) group.push(entry);
    else byState.set(entry.state.slug, [entry]);
    byKey.set(`${entry.state.slug}/${entry.slug}`, entry);
    stateMap.set(entry.state.slug, entry.state);
  }
  const states = [...stateMap.values()].sort((a, b) => byName(a.name, b.name));

  const citiesInState = (stateSlug: string) => byState.get(stateSlug.toLowerCase()) ?? [];
  const getCity = (stateSlug: string, citySlug: string) =>
    byKey.get(`${stateSlug.toLowerCase()}/${citySlug.toLowerCase()}`);
  const findCity = (city?: string, state?: string) => {
    const code = normalizeUsStateCode(state);
    if (!city?.trim() || !code) return undefined;
    return getCity(code, slugifyPlace(city));
  };

  return {
    source,
    cities,
    states,
    citiesInState,
    getState: (slug: string) => stateMap.get(String(slug || "").toLowerCase()),
    getCity,
    findCity,
    nearbyCities: (entry, limit = 8) =>
      citiesInState(entry.state.slug)
        .filter((item) => item.slug !== entry.slug)
        .slice(0, limit),
    activeMarkets: () =>
      [...COLORADO_CITIES.slice(0, 8), ...FEATURED_MARKETS]
        .map((market) => findCity(market.city, market.state))
        .filter((entry): entry is LocationCity => Boolean(entry)),
  };
}

/** The built-in list (fallback): explore markets + Pro Service Areas cities + directory-only cities. */
const STATIC_DIRECTORY: LocationDirectory = (() => {
  const byKey = new Map<string, LocationCity>();
  const add = (city: string, stateCode: string, zip?: string) => {
    const state = toState(stateCode);
    if (!state) return;
    const slug = slugifyPlace(city);
    const key = `${state.slug}/${slug}`;
    const existing = byKey.get(key);
    if (existing) {
      if (!existing.zip && zip) existing.zip = zip;
      return;
    }
    byKey.set(key, { city, state, slug, zip });
  };
  for (const market of [...COLORADO_CITIES, ...FEATURED_MARKETS]) add(market.city, market.state, market.zip);
  for (const entry of CITY_SERVICE_AREAS) add(entry.city, entry.state, entry.areas.find((area) => area.zip)?.zip);
  for (const entry of DIRECTORY_CITIES) add(entry.city, entry.state);
  return buildDirectory([...byKey.values()], "static");
})();

/** Parse `GET public/locations`; null when the payload has no usable city. */
function parseApiDirectory(body: unknown): LocationDirectory | null {
  const list: LocationCity[] = [];
  for (const entry of parseLocationStates(body)) {
    const state: LocationState = { code: entry.code, name: entry.name, slug: entry.slug };
    for (const item of entry.cities) list.push({ city: item.city, state, slug: item.slug, zip: item.zip });
  }
  return list.length ? buildDirectory(list, "api") : null;
}

/**
 * The live directory (Admin → Locations), or the built-in list when the API is unavailable.
 * Never throws.
 */
async function loadDirectory(init: RequestInit): Promise<LocationDirectory> {
  const base = String(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
  if (!base) return STATIC_DIRECTORY;
  try {
    const response = await fetch(`${base}/${publicApi.locations}`, {
      ...init,
      // Build/runtime must not hang for 60s+ if the API is up but stalled.
      signal: init.signal ?? AbortSignal.timeout(10_000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return STATIC_DIRECTORY;
    return parseApiDirectory(await response.json()) ?? STATIC_DIRECTORY;
  } catch {
    return STATIC_DIRECTORY;
  }
}

export const getLocationDirectory = cache(
  (): Promise<LocationDirectory> => loadDirectory({ next: { revalidate: 60, tags: ["locations"] } }),
);

/**
 * Same directory, fetched from the backend on every request (no Next data cache). Used by the
 * /locations hub so a refresh always shows the current Admin → Locations list.
 */
export const getLiveLocationDirectory = cache(
  (): Promise<LocationDirectory> => loadDirectory({ cache: "no-store" }),
);

/** States (A–Z) each with its cities (A–Z), for the /locations hub. */
export function groupByState(directory: LocationDirectory): LocationStateGroup[] {
  return directory.states.map((state) => ({ ...state, cities: directory.citiesInState(state.slug) }));
}

export function cityLabel(entry: LocationCity) {
  return `${entry.city}, ${entry.state.code}`;
}

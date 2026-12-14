/**
 * Parser for the backend `GET public/locations` (Admin → Locations). Plain data only, so it runs
 * on the server (lib/data/locations.ts) and in the browser (the /locations hub's live refresh).
 */

import { normalizeUsStateCode, usStateName } from "@/lib/data/us-states";
import { slugifyPlace } from "@/lib/public-paths";

export type ApiLocationCity = { city: string; slug: string; zip?: string };

export type ApiLocationState = {
  code: string;
  name: string;
  /** URL segment, e.g. "co". */
  slug: string;
  cities: ApiLocationCity[];
};

type RawState = { code?: unknown; name?: unknown; cities?: unknown };
type RawCity = { city?: unknown; slug?: unknown; zip?: unknown };

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });

/**
 * States (A–Z) with their cities (A–Z) from the API body (`{ data: { states } }`).
 * States without a usable city are left out; an unusable body gives [].
 */
export function parseLocationStates(body: unknown): ApiLocationState[] {
  const root = body && typeof body === "object" ? (body as { data?: { states?: unknown } }) : null;
  const rawStates = Array.isArray(root?.data?.states) ? (root.data.states as RawState[]) : [];
  const states = new Map<string, ApiLocationState>();
  for (const raw of rawStates) {
    const code = normalizeUsStateCode(String(raw?.code || ""));
    if (!code || !Array.isArray(raw.cities)) continue;
    const slug = code.toLowerCase();
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : usStateName(code);
    const state = states.get(slug) ?? { code, name, slug, cities: [] };
    const seen = new Set(state.cities.map((item) => item.slug));
    for (const item of raw.cities as RawCity[]) {
      const city = typeof item?.city === "string" ? item.city.trim() : "";
      const citySlug = typeof item?.slug === "string" && item.slug ? item.slug : slugifyPlace(city);
      if (!city || !citySlug || seen.has(citySlug)) continue;
      seen.add(citySlug);
      const zip = typeof item.zip === "string" && item.zip ? item.zip : undefined;
      state.cities.push({ city, slug: citySlug, zip });
    }
    if (state.cities.length) states.set(slug, state);
  }
  return [...states.values()]
    .map((state) => ({ ...state, cities: [...state.cities].sort((a, b) => byName(a.city, b.city)) }))
    .sort((a, b) => byName(a.name, b.name));
}

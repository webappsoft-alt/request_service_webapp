/**
 * Public SEO directory URLs (customer discovery + pro profiles).
 * Build every public link through these so a URL change happens in one place.
 */

/** "Fort Collins" → "fort-collins", "St. Louis" → "st-louis". */
export function slugifyPlace(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const publicPaths = {
  services: "/services",
  service: (category: string) => `/services/${category}`,
  subService: (category: string, subcategory: string) =>
    `/services/${category}/${subcategory}`,

  locations: "/locations",
  /** `state` is a 2-letter code or its slug; always rendered lower-case. */
  locationState: (state: string) => `/locations/${state.toLowerCase()}`,
  locationCity: (state: string, city: string) =>
    `/locations/${state.toLowerCase()}/${slugifyPlace(city)}`,
  locationService: (state: string, city: string, category: string) =>
    `/locations/${state.toLowerCase()}/${slugifyPlace(city)}/${category}`,
  locationSubService: (state: string, city: string, category: string, subcategory: string) =>
    `/locations/${state.toLowerCase()}/${slugifyPlace(city)}/${category}/${subcategory}`,

  /**
   * Public Pro profile. `seoPath` is the API's clean URL (/pros/colorado/denver/plumbing/joes-plumbing,
   * added 2026-12-12); without one it falls back to /pros/{slug}, which 301s to the clean URL (proxy.ts).
   */
  professional: (slug: string, seoPath?: string | null) => seoPath || `/pros/${slug}`,
  /** Claim your business: open listings + one business by SEO slug. */
  claimBusinesses: "/claim-business",
  claimBusiness: (slug: string) => `/claim-business/${slug}`,
  professionalProject: (slug: string, project: string, seoPath?: string | null) =>
    `${seoPath || `/pros/${slug}`}/projects/${project}`,
} as const;

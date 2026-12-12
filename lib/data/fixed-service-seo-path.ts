/**
 * Server-side: resolve a live Fixed Service URL (the two parts after /services/) through
 * GET /public/fixed-services/resolve?path=… → { id, slug, seoPath, canonicalPath } (added 2026-12-12).
 * The clean URL is /services/{category}/{service}; the old /services/{category}/{slug-with-suffix}
 * and old clean keys resolve to it.
 */
export type ResolvedFixedServicePath = {
  id: string;
  slug: string;
  seoPath: string | null;
  canonicalPath: string;
};

function apiBase() {
  return String(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
}

/**
 * null when the API says the service does not exist (404 / 400); undefined when the lookup itself
 * failed (outage, older backend without the endpoint) so the caller can fall back to the old flow.
 */
export async function resolveFixedServicePath(
  path: string,
): Promise<ResolvedFixedServicePath | null | undefined> {
  const base = apiBase();
  if (!base) return undefined;
  try {
    const response = await fetch(
      `${base}/public/fixed-services/resolve?path=${encodeURIComponent(path.toLowerCase())}`,
      { headers: { Accept: "application/json" }, next: { revalidate: 300 } },
    );
    if (response.status === 404 || response.status === 400) {
      // An older backend answers the unknown route with a generic 404 too; only trust a JSON 404.
      const json = (await response.json().catch(() => null)) as { success?: boolean } | null;
      return json && json.success === false ? null : undefined;
    }
    if (!response.ok) return undefined;
    const json = (await response.json()) as { data?: Partial<ResolvedFixedServicePath> };
    const data = json?.data;
    if (!data?.slug || !data.canonicalPath) return undefined;
    return {
      id: String(data.id || ""),
      slug: data.slug,
      seoPath: data.seoPath || null,
      canonicalPath: data.canonicalPath,
    };
  } catch {
    return undefined;
  }
}

export type FixedServiceSitemapPath = { path: string; updatedAt: string | null };

/** Every public Fixed Service's canonical URL (GET /public/fixed-services/sitemap); null if unavailable. */
export async function fetchFixedServiceSitemapPaths(timeoutMs = 20_000): Promise<FixedServiceSitemapPath[] | null> {
  const base = apiBase();
  if (!base) return null;
  try {
    const response = await fetch(`${base}/public/fixed-services/sitemap`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { data?: { items?: Array<{ path?: unknown; updatedAt?: unknown }> } };
    const items = json?.data?.items;
    if (!Array.isArray(items)) return null;
    return items
      .filter((item): item is { path: string; updatedAt?: unknown } => typeof item?.path === "string" && item.path.startsWith("/services/"))
      .map((item) => ({ path: item.path, updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : null }));
  } catch {
    return null;
  }
}

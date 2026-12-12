/**
 * Server-side: resolve a public Pro URL (after /pros/) through
 * GET /public/professionals/resolve?path=… → { id, slug, seoPath, canonicalPath }.
 *
 * Returns null only when the API says the Pro does not exist (404 / 400); throws on an outage or an
 * unset API base, so a backend hiccup shows the error page instead of a false 404.
 */
export type ResolvedProPath = {
  id: string;
  slug: string;
  seoPath: string | null;
  canonicalPath: string;
};

function apiBase() {
  return String(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
}

export async function resolveProPath(path: string): Promise<ResolvedProPath | null> {
  const base = apiBase();
  if (!base) throw new Error("NEXT_PUBLIC_API_BASE_URL is not set");
  const response = await fetch(
    `${base}/public/professionals/resolve?path=${encodeURIComponent(path.toLowerCase())}`,
    { headers: { Accept: "application/json" }, next: { revalidate: 300 } },
  );
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new Error(`Pro path lookup failed (${response.status})`);
  const json = (await response.json()) as { data?: Partial<ResolvedProPath> };
  const data = json?.data;
  if (!data?.slug || !data.canonicalPath) return null;
  return {
    id: String(data.id || ""),
    slug: data.slug,
    seoPath: data.seoPath || null,
    canonicalPath: data.canonicalPath,
  };
}

/** Like resolveProPath, but an outage counts as "unknown" (null) instead of throwing. */
export async function tryResolveProPath(path: string): Promise<ResolvedProPath | null> {
  try {
    return await resolveProPath(path);
  } catch {
    return null;
  }
}

export type ProSitemapPath = { path: string; updatedAt: string | null };

/**
 * Every public Pro's canonical URL in one call (GET /public/professionals/sitemap), for the
 * sitemap. Returns null when the endpoint is unavailable (older backend / outage) so the caller
 * can fall back.
 */
export async function fetchProSitemapPaths(timeoutMs = 20_000): Promise<ProSitemapPath[] | null> {
  const base = apiBase();
  if (!base) return null;
  try {
    const response = await fetch(`${base}/public/professionals/sitemap`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { data?: { items?: Array<{ path?: unknown; updatedAt?: unknown }> } };
    const items = json?.data?.items;
    if (!Array.isArray(items)) return null;
    return items
      .filter((item): item is { path: string; updatedAt?: unknown } => typeof item?.path === "string" && item.path.startsWith("/pros/"))
      .map((item) => ({ path: item.path, updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : null }));
  } catch {
    return null;
  }
}

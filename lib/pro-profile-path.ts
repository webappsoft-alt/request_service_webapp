/**
 * Public Pro profile URL shapes under /pros (shared by proxy.ts and app/(marketing)/pros/[...path]).
 *
 *   /pros/{slug}                                        legacy profile (301 → clean URL)
 *   /pros/{slug}/projects/{project}                     legacy project (301 → clean URL)
 *   /pros/{state}/{city}/{category}/{company}           clean profile (added 2026-12-12)
 *   /pros/{state}/{city}/{category}/{company}/projects/{project}
 *
 * The Pro marketing sections (/pros/pricing, /pros/blog/…) are static routes and never reach here.
 * Plain module (no server-only imports) so the proxy can use it.
 */
export type ProProfilePath = {
  kind: "legacy" | "seo";
  /** What the API resolves: the legacy slug/id, or "state/city/category/company". */
  key: string;
  /** Project slug for a portfolio project page, else null. */
  project: string | null;
};

export function parseProProfilePath(segments: readonly string[]): ProProfilePath | null {
  const parts = segments.map((part) => decodeURIComponent(String(part || "")).trim()).filter(Boolean);
  if (parts.length === 1) return { kind: "legacy", key: parts[0], project: null };
  if (parts.length === 3 && parts[1] === "projects") return { kind: "legacy", key: parts[0], project: parts[2] };
  if (parts.length === 4) return { kind: "seo", key: parts.join("/"), project: null };
  if (parts.length === 6 && parts[4] === "projects") {
    return { kind: "seo", key: parts.slice(0, 4).join("/"), project: parts[5] };
  }
  return null;
}

/** The profile part of a requested path, as the browser sent it ("/pros/a/b/c/d"). */
export function requestedProfileBase(parsed: ProProfilePath) {
  return `/pros/${parsed.key}`;
}

/** Full URL for a profile base + optional project. */
export function withProject(base: string, project: string | null) {
  return project ? `${base}/projects/${project}` : base;
}

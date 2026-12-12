import { NextResponse, type NextRequest } from "next/server";
import { PRO_SITE_SECTIONS } from "@/lib/pro-paths";
import { parseProProfilePath, requestedProfileBase, withProject } from "@/lib/pro-profile-path";

/**
 * Auth lives in Redux Persist (`userData`) — not readable on the Edge.
 * Protected pages enforce access after client rehydrate.
 *
 * Pro profiles (added 2026-12-12): old /pros/{slug} (or id) URLs, old clean URLs from before a Pro
 * moved, and wrong-case URLs answer with a real 301 to the canonical
 * /pros/{state}/{city}/{category}/{company} (query string kept). Any API failure just lets the
 * request through — the route's layout then redirects (308) or renders as before.
 */
const RESOLVE_TIMEOUT_MS = 2500;
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX = 2000;
/** requested key → canonical profile base ("" = no redirect needed / unknown). */
const canonicalCache = new Map<string, { value: string; expiresAt: number }>();

function apiBase() {
  return String(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
}

async function canonicalProfileBase(key: string): Promise<string> {
  const cached = canonicalCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const base = apiBase();
  if (!base) return "";
  let value = "";
  try {
    const response = await fetch(
      `${base}/public/professionals/resolve?path=${encodeURIComponent(key.toLowerCase())}`,
      { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS) },
    );
    if (response.ok) {
      const json = (await response.json()) as { data?: { canonicalPath?: string } };
      value = String(json?.data?.canonicalPath || "");
    } else if (response.status >= 500) {
      return ""; // outage: do not cache
    }
  } catch {
    return "";
  }
  if (canonicalCache.size >= CACHE_MAX) canonicalCache.delete(canonicalCache.keys().next().value as string);
  canonicalCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

async function proProfileRedirect(request: NextRequest) {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean).slice(1); // after "pros"
  if (!segments.length || (PRO_SITE_SECTIONS as readonly string[]).includes(segments[0])) return null;
  const parsed = parseProProfilePath(segments);
  if (!parsed) return null;
  const canonical = await canonicalProfileBase(parsed.key);
  if (!canonical || canonical === requestedProfileBase(parsed)) return null;
  const url = request.nextUrl.clone();
  url.pathname = withProject(canonical, parsed.project);
  return NextResponse.redirect(url, 301);
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/pros/")) {
    const redirect = await proProfileRedirect(request);
    if (redirect) return redirect;
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images|api|.*\\..*).*)",
  ],
};

import type { ReactNode } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { getJobRecord } from "@/lib/data/jobs";
import { resolveFixedServicePath } from "@/lib/data/fixed-service-seo-path";
import { fetchPublicFixedServiceForSeo } from "@/lib/data/public-fixed-service-seo";

/**
 * Live Fixed Service URLs (2026-12-12): /services/{category}/{service} is canonical; the old
 * /services/{category}/{slug-with-suffix} and old clean keys redirect to it. proxy.ts answers those
 * with a 301 (query kept); this permanentRedirect (308) is the fallback when the proxy could not
 * reach the API. It lives in the layout because loading.tsx starts streaming the page with 200 —
 * a notFound() or redirect in the page could no longer change the status.
 * Static job pages (lib/data/jobs) are left alone.
 */
export default async function ServiceJobLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string; job: string }>;
}) {
  const { slug, job } = await params;
  if (getJobRecord(slug, job)) return children;
  if (!job?.trim()) notFound();

  const requested = `/services/${slug}/${job}`;
  const resolved = await resolveFixedServicePath(`${slug}/${job}`);
  if (resolved) {
    if (resolved.canonicalPath !== requested) permanentRedirect(resolved.canonicalPath);
    return children;
  }
  // API said "not found" and the old slug lookup agrees → real 404. On an outage (undefined) the
  // page renders as before.
  if (resolved === null && !(await fetchPublicFixedServiceForSeo(job))) notFound();
  return children;
}

import type { ReactNode } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { publicProfessionalExists } from "@/lib/data/public-exists";
import { resolveProPath, tryResolveProPath } from "@/lib/data/pro-seo-path";
import { parseProProfilePath, requestedProfileBase, withProject } from "@/lib/pro-profile-path";

/**
 * Existence check + canonical redirect for every Pro profile URL:
 *   /pros/{state}/{city}/{category}/{company}[/projects/{project}]  (clean, 2026-12-12)
 *   /pros/{slug}[/projects/{project}]                                (legacy)
 * proxy.ts already answers old / non-canonical URLs with a 301; the permanentRedirect (308) here is
 * the fallback when the proxy could not reach the API. It lives in the layout because the segment's
 * loading.tsx starts streaming the page with 200 — a notFound() or redirect in the page itself
 * could no longer change the status.
 */
export default async function ProfessionalLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const parsed = parseProProfilePath(path);
  if (!parsed) notFound();

  if (parsed.kind === "seo") {
    const resolved = await resolveProPath(parsed.key);
    if (!resolved) notFound();
    if (resolved.canonicalPath !== requestedProfileBase(parsed)) {
      permanentRedirect(withProject(resolved.canonicalPath, parsed.project));
    }
    return children;
  }

  // Legacy /pros/{slug}: live Pros move to their clean URL. The sample companies of lib/data/providers.ts
  // have no public page any more (404); they also hid a live Pro with the same slug.
  const resolved = await tryResolveProPath(parsed.key);
  if (resolved && resolved.canonicalPath !== requestedProfileBase(parsed)) {
    permanentRedirect(withProject(resolved.canonicalPath, parsed.project));
  }
  if (!resolved && !(await publicProfessionalExists(parsed.key))) notFound();
  return children;
}

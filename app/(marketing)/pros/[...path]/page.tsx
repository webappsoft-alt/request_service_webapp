import type { Metadata } from "next";
import { getProviderBySlug } from "@/lib/data/providers";
import { tryResolveProPath } from "@/lib/data/pro-seo-path";
import { parseProProfilePath } from "@/lib/pro-profile-path";
import { ProfileView, profileMetadata } from "./profile-page";
import { ProjectView, projectMetadata } from "./project-page";

/**
 * One route for every Pro profile URL shape (Next allows one dynamic folder per level, and the
 * clean /pros/{state}/{city}/{category}/{company} shares /pros with the legacy /pros/{slug}).
 * layout.tsx has already 404'd unknown Pros and redirected non-canonical URLs; this page only maps
 * the URL to the Pro's API slug and renders the profile or one of its portfolio projects.
 * Previous: app/(marketing)/pros/[slug]/page.tsx and [slug]/projects/[project]/page.tsx.
 */
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function targetOf(path: string[]) {
  const parsed = parseProProfilePath(path);
  if (!parsed) return null;
  if (parsed.kind === "legacy" && getProviderBySlug(parsed.key)) {
    return { slug: parsed.key, seoPath: null, project: parsed.project };
  }
  // Same fetch as the layout (deduped by the fetch cache).
  const resolved = await tryResolveProPath(parsed.key);
  if (!resolved && parsed.kind === "seo") return null;
  return {
    slug: resolved?.slug || parsed.key,
    seoPath: resolved?.seoPath ?? null,
    project: parsed.project,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const target = await targetOf((await params).path);
  if (!target) return { title: "Professional profile", robots: { index: false } };
  return target.project
    ? projectMetadata({ slug: target.slug, seoPath: target.seoPath, projectSlug: target.project })
    : profileMetadata({ slug: target.slug, seoPath: target.seoPath });
}

export default async function ProfessionalPage({ params, searchParams }: Props) {
  const target = await targetOf((await params).path);
  if (!target) return null; // the layout already answered with 404
  return target.project ? (
    <ProjectView slug={target.slug} seoPath={target.seoPath} projectSlug={target.project} />
  ) : (
    <ProfileView slug={target.slug} seoPath={target.seoPath} searchParams={searchParams} />
  );
}

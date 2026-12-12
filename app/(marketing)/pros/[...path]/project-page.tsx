import { PublicProjectDetailView } from "@/components/marketplace/public-project-detail";
import {
  getProviderProject,
  getRelatedProviderProjects,
} from "@/lib/data/provider-projects";
import { getProviderBySlug } from "@/lib/data/providers";
import { publicPaths } from "@/lib/public-paths";
import { buildMetadata } from "@/lib/seo";

/** Portfolio project page (rendered by ./page.tsx for …/{company}/projects/{project}). */
type ProjectTarget = { slug: string; seoPath: string | null; projectSlug: string };

export async function projectMetadata({ slug, seoPath, projectSlug }: ProjectTarget) {
  const provider = getProviderBySlug(slug);
  const project = provider ? getProviderProject(provider, projectSlug) : undefined;
  if (!provider || !project) {
    return buildMetadata({
      title: "Portfolio project",
      description: "View this professional’s portfolio project.",
      path: publicPaths.professionalProject(slug, projectSlug, seoPath),
      index: false,
    });
  }

  return buildMetadata({
    title: `${project.title} | ${provider.companyName}`,
    description: project.summary,
    path: publicPaths.professionalProject(provider.slug, project.slug),
    keywords: [project.title, provider.companyName, project.categoryName, provider.city],
    images: [project.cover],
  });
}

export async function ProjectView({ slug, projectSlug }: ProjectTarget) {
  const seededProvider = getProviderBySlug(slug) ?? null;
  const seededProject = seededProvider
    ? getProviderProject(seededProvider, projectSlug) ?? null
    : null;
  const seededRelated =
    seededProvider && seededProject
      ? getRelatedProviderProjects(seededProvider, seededProject.slug)
      : [];

  return (
    <PublicProjectDetailView
      slug={slug}
      projectSlug={projectSlug}
      seededProvider={seededProvider}
      seededProject={seededProject}
      seededRelated={seededRelated}
    />
  );
}

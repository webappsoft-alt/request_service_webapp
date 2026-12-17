import { PublicProjectDetailView } from "@/components/marketplace/public-project-detail";
import { publicPaths } from "@/lib/public-paths";
import { buildMetadata } from "@/lib/seo";

/** Portfolio project page (rendered by ./page.tsx for …/{company}/projects/{project}). */
type ProjectTarget = { slug: string; seoPath: string | null; projectSlug: string };

export async function projectMetadata({ slug, seoPath, projectSlug }: ProjectTarget) {
  return buildMetadata({
    title: "Portfolio project",
    description: "View this professional’s portfolio project.",
    path: publicPaths.professionalProject(slug, projectSlug, seoPath),
    index: false,
  });
}

export async function ProjectView({ slug, projectSlug }: ProjectTarget) {
  return <PublicProjectDetailView slug={slug} projectSlug={projectSlug} />;
}

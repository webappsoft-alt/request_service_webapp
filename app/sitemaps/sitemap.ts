import type { MetadataRoute } from "next";
import { sitemapIds, sitemapSection } from "@/lib/sitemap-entries";

// Built per request, not at `next build`: the Pro / blog sections call the API (pros.xml made the
// build hang past 60s). API responses are still cached for an hour (fetch revalidate).
export const dynamic = "force-dynamic";

export async function generateSitemaps() {
  return (await sitemapIds()).map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  return sitemapSection(await props.id);
}

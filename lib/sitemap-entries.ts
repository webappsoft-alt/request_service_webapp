/**
 * Sitemap sections. `app/sitemap.xml` is the index; each section is served by
 * `app/sitemaps/sitemap.ts` at /sitemaps/sitemap/<id>.xml.
 * Large sections (locations) are split into chunks under Google's 50,000-URL limit.
 */

import type { MetadataRoute } from "next";
import { blogPaths as blogUrl, canonicalSite } from "@/lib/data/blog-audience";
import { blogCategoriesFor, fetchPublicBlogs } from "@/lib/data/public-blogs";
import { getAllJobs } from "@/lib/data/jobs";
import { getLocationDirectory } from "@/lib/data/locations";
import { proTrades } from "@/lib/data/pro-trades";
import { getAllProviderProjectParams } from "@/lib/data/provider-projects";
import { providers } from "@/lib/data/providers";
import { fetchFixedServiceSitemapPaths } from "@/lib/data/fixed-service-seo-path";
import { fetchProSitemapPaths } from "@/lib/data/pro-seo-path";
import { fetchPublicProfessionalsForSeo } from "@/lib/data/public-professional-seo";
import { serviceCategories } from "@/lib/data/services";
import { proPaths } from "@/lib/pro-paths";
import { publicPaths } from "@/lib/public-paths";
import { absoluteUrl } from "@/lib/site";

type Entry = MetadataRoute.Sitemap[number];
type ChangeFrequency = NonNullable<Entry["changeFrequency"]>;

const LOCATION_CHUNK_SIZE = 40_000;
/** Live blog posts are paged from the API, 50 at a time. */
const MAX_BLOG_PAGES = 40;
/** Fallback only (backend without /professionals/sitemap): live Pros paged 50 at a time. */
const MAX_LIVE_PRO_PAGES = 40;

function entry(path: string, priority: number, changeFrequency: ChangeFrequency = "weekly", lastModified = new Date()): Entry {
  return { url: absoluteUrl(path), lastModified, changeFrequency, priority };
}

function corePaths(): Entry[] {
  const staticRoutes = [
    "/",
    "/services",
    "/locations",
    "/find-a-professional",
    "/get-a-quote",
    "/request-service",
    "/kitchen-bath-design", // Kitchen & Bath Design (AI designer)
    "/about",
    "/how-it-works",
    "/blog",
    "/faq",
    "/contact",
    "/privacy",
    "/terms",
  ].map((path) => entry(path, path === "/" ? 1 : 0.8));

  return staticRoutes;
}

/**
 * Both blogs (customer /blog + Pro /pros/blog), their categories, and every published post at
 * its canonical URL ("both" posts are listed once, under the customer blog).
 */
async function blogPaths(): Promise<Entry[]> {
  const entries: Entry[] = [entry(blogUrl.index("pro"), 0.7)];
  for (const site of ["customer", "pro"] as const) {
    for (const category of blogCategoriesFor(site)) {
      if (category.slug !== "all") entries.push(entry(blogUrl.category(site, category.slug), 0.5));
    }
  }
  const seen = new Set<string>();
  for (let page = 1; page <= MAX_BLOG_PAGES; page += 1) {
    const { data, pagination } = await fetchPublicBlogs({ page, limit: 50 });
    for (const post of data) {
      if (!post.slug || seen.has(post.slug)) continue;
      seen.add(post.slug);
      const updated = new Date(post.updatedAt || post.publishedAt || post.createdAt || Date.now());
      entries.push(entry(blogUrl.article(canonicalSite(post), post.slug), 0.6, "monthly", Number.isNaN(updated.getTime()) ? new Date() : updated));
    }
    if (!data.length || page >= (pagination?.totalPages || 1)) break;
  }
  return entries;
}

async function servicePaths(): Promise<Entry[]> {
  const entries = [
    ...serviceCategories.map((category) => entry(publicPaths.service(category.slug), 0.9)),
    ...getAllJobs().map(({ category, slug }) => entry(publicPaths.subService(category.slug, slug), 0.8)),
  ];
  // Live Fixed Services at their clean URL (/services/{category}/{service}, 2026-12-12).
  const seen = new Set(entries.map((item) => item.url));
  for (const service of (await fetchFixedServiceSitemapPaths()) ?? []) {
    const updated = service.updatedAt ? new Date(service.updatedAt) : new Date();
    const item = entry(service.path, 0.7, "weekly", Number.isNaN(updated.getTime()) ? new Date() : updated);
    if (!seen.has(item.url)) {
      seen.add(item.url);
      entries.push(item);
    }
  }
  return entries;
}

async function proLandingPaths(): Promise<Entry[]> {
  const { cities } = await getLocationDirectory();
  return [
    entry(proPaths.home, 0.8),
    entry(proPaths.pricing, 0.8),
    entry(proPaths.faq, 0.7),
    entry(proPaths.join, 0.7),
    ...proTrades.map((trade) => entry(proPaths.trade(trade.slug), 0.7)),
    ...cities.map((city) => entry(proPaths.location(city.state.slug, city.slug), 0.5, "monthly")),
  ];
}

async function professionalPaths(): Promise<Entry[]> {
  const seen = new Set<string>();
  const entries: Entry[] = [];
  const add = (path: string, priority: number, changeFrequency: ChangeFrequency = "weekly") => {
    if (seen.has(path)) return;
    seen.add(path);
    entries.push(entry(path, priority, changeFrequency));
  };

  // One call for every public Pro's canonical URL; an older backend falls back to paging the list.
  const live = await fetchProSitemapPaths();
  if (live) {
    for (const pro of live) add(pro.path, 0.7);
  } else {
    for (let page = 1; page <= MAX_LIVE_PRO_PAGES; page += 1) {
      const { items, hasNextPage } = await fetchPublicProfessionalsForSeo({ page, limit: 50, revalidate: 3600 });
      for (const pro of items) add(publicPaths.professional(pro.slug, pro.seoPath), 0.7);
      if (!hasNextPage) break;
    }
  }
  for (const provider of providers) add(publicPaths.professional(provider.slug), 0.7);
  for (const { slug, project } of getAllProviderProjectParams()) {
    add(publicPaths.professionalProject(slug, project), 0.55, "monthly");
  }
  return entries;
}

/** Every state, city, city × service and city × job page of the live directory (Admin → Locations). */
async function locationPaths(): Promise<Entry[]> {
  const { states, cities } = await getLocationDirectory();
  const jobs = getAllJobs();
  const entries: Entry[] = [entry(publicPaths.locations, 0.8)];
  for (const state of states) entries.push(entry(publicPaths.locationState(state.slug), 0.7));
  for (const city of cities) {
    const st = city.state.slug;
    entries.push(entry(publicPaths.locationCity(st, city.slug), 0.7));
    for (const category of serviceCategories) {
      entries.push(entry(publicPaths.locationService(st, city.slug, category.slug), 0.8));
    }
    for (const job of jobs) {
      entries.push(entry(publicPaths.locationSubService(st, city.slug, job.category.slug, job.slug), 0.6));
    }
  }
  return entries;
}

async function locationChunkCount() {
  const { states, cities } = await getLocationDirectory();
  const total = 1 + states.length + cities.length * (1 + serviceCategories.length + getAllJobs().length);
  return Math.max(1, Math.ceil(total / LOCATION_CHUNK_SIZE));
}

export async function sitemapIds(): Promise<string[]> {
  const locationChunks = await locationChunkCount();
  return [
    "core",
    "blog",
    "services",
    "pros",
    // Pro marketing site (was "for-pros"; the site moved /for-pros → /pros, "pros" = public profiles).
    "pro-site",
    ...Array.from({ length: locationChunks }, (_, index) => `locations-${index}`),
  ];
}

export async function sitemapSection(id: string): Promise<MetadataRoute.Sitemap> {
  if (id === "core") return corePaths();
  if (id === "blog") return blogPaths();
  if (id === "services") return servicePaths();
  if (id === "pros") return professionalPaths();
  if (id === "pro-site" || id === "for-pros") return proLandingPaths();
  const chunk = /^locations-(\d+)$/.exec(id);
  if (chunk) {
    const start = Number(chunk[1]) * LOCATION_CHUNK_SIZE;
    return (await locationPaths()).slice(start, start + LOCATION_CHUNK_SIZE);
  }
  return [];
}

export function sitemapSectionUrl(id: string) {
  return absoluteUrl(`/sitemaps/sitemap/${id}.xml`);
}

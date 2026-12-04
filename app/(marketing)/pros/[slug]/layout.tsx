import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getProviderBySlug } from "@/lib/data/providers";
import { publicProfessionalExists } from "@/lib/data/public-exists";

/**
 * Existence check for /pros/{slug} (and its project pages). It lives in the layout because the
 * segment's loading.tsx starts streaming the page with 200 — a notFound() in the page itself could
 * no longer change the status. Previous: an unknown slug rendered "not found" text with HTTP 200.
 */
export default async function ProfessionalLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!getProviderBySlug(slug) && !(await publicProfessionalExists(slug))) notFound();
  return children;
}

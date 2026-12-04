import { notFound } from "next/navigation";
import { CustomerEstimatePage } from "@/components/estimate/customer-estimate";
import { publicEstimateExists } from "@/lib/data/public-exists";
import type { PageParams } from "@/lib/page-props";

export const metadata = {
  title: "Review estimate",
  robots: { index: false, follow: false },
};

export default async function PublicEstimatePage({ params }: PageParams<{ token: string }>) {
  const { token } = await params;
  // This root route matches every one-segment URL (/anything). Previous: an unknown one rendered the
  // estimate page with HTTP 200 (soft 404). Now an unknown token is a real 404 before rendering.
  if (!(await publicEstimateExists(token))) notFound();
  return <CustomerEstimatePage token={token} />;
}

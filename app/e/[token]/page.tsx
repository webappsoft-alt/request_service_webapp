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
  // Unknown estimate link → real 404 (was a 200 page that showed "not found").
  if (!(await publicEstimateExists(token))) notFound();
  return <CustomerEstimatePage token={token} />;
}

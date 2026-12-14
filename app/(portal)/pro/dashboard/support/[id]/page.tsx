import { SupportInquiryDetailView } from "@/components/account/support-inquiry-detail-view";
import type { PageParams } from "@/lib/page-props";
import { portalMetadata } from "@/lib/portal-meta";
import { proPaths } from "@/lib/pro-paths";

export const metadata = portalMetadata(
  "Support inquiry",
  "Your Contact Us inquiry and our team's response.",
  proPaths.support,
);

export default async function ProSupportInquiryPage({ params }: PageParams<{ id: string }>) {
  const { id } = await params;
  return (
    <SupportInquiryDetailView id={id} supportHref={proPaths.support} chatHref={proPaths.supportChat} />
  );
}

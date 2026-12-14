import { SupportInquiryDetailView } from "@/components/account/support-inquiry-detail-view";
import { customerPaths } from "@/lib/customer-paths";
import type { PageParams } from "@/lib/page-props";

export default async function CustomerSupportInquiryPage({ params }: PageParams<{ id: string }>) {
  const { id } = await params;
  return (
    <SupportInquiryDetailView
      id={id}
      supportHref={customerPaths.support}
      chatHref={customerPaths.supportChat}
    />
  );
}

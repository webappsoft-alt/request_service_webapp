import { Suspense } from "react";
import { CustomerSupportView } from "@/components/account/customer-support-view";
import { CenteredSpinner } from "@/components/ui/spinner";
import { portalMetadata } from "@/lib/portal-meta";
import { proPaths } from "@/lib/pro-paths";

export const metadata = portalMetadata(
  "Support",
  "Your Contact Us inquiries and our team's responses.",
  proPaths.support,
);

export default function ProSupportPage() {
  return (
    <Suspense fallback={<CenteredSpinner label="Loading support" className="min-h-64" />}>
      <CustomerSupportView
        chatHref={proPaths.supportChat}
        supportHref={proPaths.support}
        eyebrow="Office"
      />
    </Suspense>
  );
}

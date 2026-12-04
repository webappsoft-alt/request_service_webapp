import { PortalSuspense } from "@/components/portal/portal-suspense";
import { PurchaseOrderDetailView } from "@/components/portal/purchase-orders/po-detail-view";
import type { PageParams } from "@/lib/page-props";
import { portalMetadata } from "@/lib/portal-meta";

export const metadata = portalMetadata(
  "Purchase order",
  "Vendor purchase order: items, deliveries and payments.",
  "/pro/dashboard/vendors",
);

export default async function PurchaseOrderPage({ params }: PageParams<{ id: string }>) {
  const { id } = await params;
  return (
    <PortalSuspense>
      <PurchaseOrderDetailView id={id} />
    </PortalSuspense>
  );
}

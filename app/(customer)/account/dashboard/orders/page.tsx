import { Suspense } from "react";
import { CustomerOrdersDashboardView } from "@/components/account/customer-orders-dashboard-view";
import { CenteredSpinner } from "@/components/ui/spinner";

export default function CustomerDashboardOrdersPage() {
  // The list reads ?q= from header search (useSearchParams needs a Suspense boundary).
  return (
    <Suspense fallback={<CenteredSpinner label="Loading orders" className="min-h-64" />}>
      <CustomerOrdersDashboardView />
    </Suspense>
  );
}

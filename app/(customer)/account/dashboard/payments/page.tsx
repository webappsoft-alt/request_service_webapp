import { Suspense } from "react";
import { CustomerPaymentsDashboardView } from "@/components/account/customer-payments-dashboard-view";
import { CenteredSpinner } from "@/components/ui/spinner";

export default function CustomerDashboardPaymentsPage() {
  // The list reads ?q= from header search (useSearchParams needs a Suspense boundary).
  return (
    <Suspense fallback={<CenteredSpinner label="Loading payments" className="min-h-64" />}>
      <CustomerPaymentsDashboardView />
    </Suspense>
  );
}

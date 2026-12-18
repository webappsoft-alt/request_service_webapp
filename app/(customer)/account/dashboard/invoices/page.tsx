import { Suspense } from "react";
import { CustomerInvoicesDashboardView } from "@/components/account/customer-invoices-dashboard-view";
import { CenteredSpinner } from "@/components/ui/spinner";

export default function CustomerDashboardInvoicesPage() {
  // The list reads ?q= from header search (useSearchParams needs a Suspense boundary).
  return (
    <Suspense fallback={<CenteredSpinner label="Loading invoices" className="min-h-64" />}>
      <CustomerInvoicesDashboardView />
    </Suspense>
  );
}

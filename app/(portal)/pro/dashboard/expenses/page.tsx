import { PortalSuspense } from "@/components/portal/portal-suspense";
import { ExpensesView } from "@/components/portal/purchase-orders/expenses-view";
import { portalMetadata } from "@/lib/portal-meta";

export const metadata = portalMetadata(
  "Expenses",
  "Vendor purchase orders, crew payouts and other business costs.",
  "/pro/dashboard/expenses",
);

export default function ExpensesPage() {
  return (
    <PortalSuspense>
      <ExpensesView />
    </PortalSuspense>
  );
}

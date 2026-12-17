import type { ReactNode } from "react";
import { CrmDataProvider } from "@/components/portal/crm-data-provider";
import { LoginLocation } from "@/components/auth/login-location";
import { BeforeInvoicePrompt } from "@/components/portal/home-entries/before-invoice";
import { PortalGate } from "@/components/portal/portal-gate";
import { PortalShell } from "@/components/portal/portal-shell";

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <PortalGate>
      <LoginLocation />
      <CrmDataProvider>
        <PortalShell>{children}</PortalShell>
        <BeforeInvoicePrompt />
      </CrmDataProvider>
    </PortalGate>
  );
}

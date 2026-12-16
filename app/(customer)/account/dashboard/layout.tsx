import type { ReactNode } from "react";
import { LoginLocation } from "@/components/auth/login-location";
import { CustomerGate } from "@/components/account/customer-gate";
import { CustomerShell } from "@/components/account/customer-shell";

export default function CustomerDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <CustomerGate>
      <LoginLocation />
      <CustomerShell>{children}</CustomerShell>
    </CustomerGate>
  );
}

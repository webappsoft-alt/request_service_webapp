import type { ReactNode } from "react";
import { LoginLocation } from "@/components/auth/login-location";
import { MarketingShell } from "@/components/layout/marketing-shell";

export default function MarketingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <MarketingShell>
      {/* Customers land here after signing in. Does nothing for visitors. */}
      <LoginLocation />
      {children}
    </MarketingShell>
  );
}

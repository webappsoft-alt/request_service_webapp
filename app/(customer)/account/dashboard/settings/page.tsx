import { AccountSettingsView } from "@/components/account/account-settings-view";
import { CustomerAccountControls } from "@/components/account/customer-account-controls";
import { PortalPage } from "@/components/portal/portal-page";

export default function CustomerDashboardSettingsPage() {
  return (
    <PortalPage
      eyebrow="Account"
      title="Settings"
      description="Profile, password, preferences, notifications, sign-ins and your data."
    >
      <AccountSettingsView embedded />
      {/* Phase 2: preferences, notification matrix, recent sign-ins, data export, close account. */}
      <CustomerAccountControls />
    </PortalPage>
  );
}

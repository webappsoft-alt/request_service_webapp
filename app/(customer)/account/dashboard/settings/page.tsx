import { AccountSettingsView } from "@/components/account/account-settings-view";
import { PortalPage } from "@/components/portal/portal-page";

export default function CustomerDashboardSettingsPage() {
  return (
    <PortalPage
      eyebrow="Account"
      title="Settings"
      description="Profile, password, preferences, notifications, sign-ins and your data."
    >
      <AccountSettingsView embedded />
    </PortalPage>
  );
}

"use client";

import type { ReactNode } from "react";
import { Bell, Loader2, SlidersHorizontal, Wallet } from "lucide-react";
import { CustomerNotificationSettings } from "@/components/account/customer-notification-settings";
import { SettingsCard as Card } from "@/components/account/settings-tabs";
import { useCustomerPreferences } from "@/components/account/use-customer-preferences";
import { Checkbox } from "@/components/ui/checkbox";
import { OptionSelect } from "@/components/ui/option-select";
import type { CustomerPreferences, PreferencesUpdate } from "@/lib/api/customer-portal";

/* ───────────── shared ───────────── */

const CONTACT = [
  { value: "", label: "No preference" },
  { value: "text", label: "Text message" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone call" },
];
const LANGUAGES = [
  { value: "", label: "No preference" },
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
];
const VISIT_TIMES = [
  { value: "", label: "No preference" },
  { value: "weekday_mornings", label: "Weekday mornings" },
  { value: "weekday_afternoons", label: "Weekday afternoons" },
  { value: "weekday_evenings", label: "Weekday evenings" },
  { value: "weekends", label: "Weekends" },
  { value: "any", label: "Any time" },
];
const PAYMENT_METHODS = [
  { value: "", label: "No preference" },
  { value: "card", label: "Card" },
  { value: "ach", label: "Bank transfer (ACH)" },
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "other", label: "Other" },
];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

/** Cached preferences hook (shared with My home). */
const usePreferences = useCustomerPreferences;

function Loading({ error }: { error: string }) {
  return error ? (
    <p className="text-sm text-destructive">{error}</p>
  ) : (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> Loading…
    </p>
  );
}

/* ───────────── billing preferences (Billing page) ───────────── */

/** Saved choices only — no card is stored and nothing is charged from here. */
export function CustomerBillingPreferencesCard() {
  const { prefs, error, saving, save } = usePreferences();
  return (
    <Card title="Billing preferences" icon={<Wallet className="size-4 text-primary" aria-hidden />} description="Shared with your pros as a note. No card is saved here.">
      {!prefs ? (
        <Loading error={error} />
      ) : (
        <div className="grid gap-3">
          <Field label="I prefer to pay by">
            <OptionSelect
              aria-label="Preferred payment method"
              value={prefs.preferredPaymentMethod || ""}
              options={PAYMENT_METHODS}
              disabled={saving}
              onValueChange={(value) => void save({ preferredPaymentMethod: value as CustomerPreferences["preferredPaymentMethod"] })}
            />
          </Field>
          <label className="flex items-start gap-2.5 text-sm">
            <Checkbox
              className="mt-0.5"
              checked={Boolean(prefs.financingInterest)}
              disabled={saving}
              onCheckedChange={(checked) => void save({ financingInterest: checked === true })}
            />
            <span>
              <span className="font-medium">I&apos;m interested in financing for bigger jobs</span>
              <span className="block text-xs text-muted-foreground">Pros who offer financing can bring it up on your estimate.</span>
            </span>
          </label>
        </div>
      )}
    </Card>
  );
}

/* ───────────── Settings page tabs ───────────── */

function PreferencesCard({ prefs, saving, save }: { prefs: CustomerPreferences; saving: boolean; save: (u: PreferencesUpdate) => Promise<boolean> }) {
  return (
    <Card title="Preferences" icon={<SlidersHorizontal className="size-4 text-primary" aria-hidden />} description="Helps your pros reach you the way you like.">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Best way to reach me">
          <OptionSelect
            aria-label="Contact method"
            value={prefs.contactMethod || ""}
            options={CONTACT}
            disabled={saving}
            onValueChange={(value) => void save({ contactMethod: value as CustomerPreferences["contactMethod"] })}
          />
        </Field>
        <Field label="Language">
          <OptionSelect
            aria-label="Language"
            value={prefs.language || ""}
            options={LANGUAGES}
            disabled={saving}
            onValueChange={(value) => void save({ language: value as CustomerPreferences["language"] })}
          />
        </Field>
        <Field label="Best time for visits">
          <OptionSelect
            aria-label="Visit times"
            value={prefs.visitTimes || ""}
            options={VISIT_TIMES}
            disabled={saving}
            onValueChange={(value) => void save({ visitTimes: value as CustomerPreferences["visitTimes"] })}
          />
        </Field>
      </div>
    </Card>
  );
}

/** Settings → Preferences tab. */
export function CustomerPreferencesPanel() {
  const { prefs, error, saving, save } = usePreferences();
  if (prefs) return <PreferencesCard prefs={prefs} saving={saving} save={save} />;
  return (
    <Card title="Preferences" icon={<SlidersHorizontal className="size-4 text-primary" aria-hidden />}>
      <Loading error={error} />
    </Card>
  );
}

/** Settings → Notifications tab. */
export function CustomerNotificationsPanel() {
  const { prefs, error } = usePreferences();
  if (prefs) return <CustomerNotificationSettings prefs={prefs} />;
  return (
    <Card title="Notifications" icon={<Bell className="size-4 text-primary" aria-hidden />}>
      <Loading error={error} />
    </Card>
  );
}

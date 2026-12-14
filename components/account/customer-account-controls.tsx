"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Bell, Download, Loader2, ShieldCheck, SlidersHorizontal, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { handleUserLogout } from "@/components/api/apiFuntions";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { useCustomerPreferences } from "@/components/account/use-customer-preferences";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import {
  closeCustomerAccount,
  downloadMyData,
  getSignInActivity,
  type ChannelChoice,
  type CustomerPreferences,
  type PreferencesUpdate,
  type QuietHours,
  type SignInEvent,
} from "@/lib/api/customer-portal";
import { formatShortDate } from "@/lib/format";

/* ───────────── shared ───────────── */

const EVENT_LABELS: Record<string, { label: string; hint: string }> = {
  visits: { label: "Visits and bookings", hint: "Booking accepted, scheduled, on the way, done" },
  reminders: { label: "Appointment reminders", hint: "Before a visit" },
  quotes: { label: "Estimates and change orders", hint: "New, updated or needs your OK" },
  billing: { label: "Invoices and payments", hint: "New invoice, due soon, payment received" },
  messages: { label: "Messages", hint: "A pro or support writes to you" },
  support: { label: "Support inquiries", hint: "Updates on a ticket you opened" },
};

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

function Card({ title, icon, description, children }: { title: string; icon: ReactNode; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-input bg-card shadow-xs">
      <div className="border-b border-input px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {icon}
          {title}
        </h2>
        {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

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

/* ───────────── settings page ───────────── */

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

function NotificationsCard({ prefs, saving, save }: { prefs: CustomerPreferences; saving: boolean; save: (u: PreferencesUpdate, m?: string) => Promise<boolean> }) {
  const n = prefs.notifications;
  const keys = prefs.eventKeys?.length ? prefs.eventKeys : Object.keys(EVENT_LABELS);
  const timeZone = n.quietHours?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [quiet, setQuiet] = useState<QuietHours>(n.quietHours || { enabled: false, start: "21:00", end: "08:00", timeZone });

  const choice = (key: string): Required<ChannelChoice> => ({
    email: n.events?.[key]?.email !== false,
    push: n.events?.[key]?.push !== false,
  });
  function setEvent(key: string, channel: "email" | "push", on: boolean) {
    const events: Record<string, ChannelChoice> = {};
    for (const k of keys) events[k] = choice(k);
    events[key] = { ...events[key], [channel]: on };
    void save({ notifications: { events } });
  }

  return (
    <Card
      title="Notifications"
      icon={<Bell className="size-4 text-primary" aria-hidden />}
      description="In-app alerts in your bell always stay on. Text messages are only used for sign-up and password codes."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2.5 text-sm">
          <Checkbox checked={n.email} disabled={saving} onCheckedChange={(checked) => void save({ notifications: { email: checked === true } })} />
          <span className="font-medium">Email notifications</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm">
          <Checkbox checked={n.push} disabled={saving} onCheckedChange={(checked) => void save({ notifications: { push: checked === true } })} />
          <span className="font-medium">App push notifications</span>
        </label>
      </div>

      <div className="-mx-4 mt-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[26rem] text-sm">
          <thead>
            <tr className="border-y border-input bg-muted/30 text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium sm:px-5">When</th>
              <th className="w-20 px-2 py-2 text-center font-medium">Email</th>
              <th className="w-20 px-4 py-2 text-center font-medium sm:px-5">App</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-input">
            {keys.map((key) => {
              const c = choice(key);
              const info = EVENT_LABELS[key] || { label: key, hint: "" };
              return (
                <tr key={key}>
                  <td className="px-4 py-2.5 sm:px-5">
                    <span className="block font-medium">{info.label}</span>
                    {info.hint ? <span className="block text-xs text-muted-foreground">{info.hint}</span> : null}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <Checkbox
                      aria-label={`${info.label} by email`}
                      checked={c.email && n.email}
                      disabled={saving || !n.email}
                      onCheckedChange={(checked) => setEvent(key, "email", checked === true)}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-center sm:px-5">
                    <Checkbox
                      aria-label={`${info.label} in the app`}
                      checked={c.push && n.push}
                      disabled={saving || !n.push}
                      onCheckedChange={(checked) => setEvent(key, "push", checked === true)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-lg border border-input p-3">
        <label className="flex items-center gap-2.5 text-sm">
          <Checkbox checked={quiet.enabled} disabled={saving} onCheckedChange={(checked) => setQuiet((q) => ({ ...q, enabled: checked === true }))} />
          <span className="font-medium">Quiet hours</span>
          <span className="text-xs text-muted-foreground">No app push during these hours</span>
        </label>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="From">
            <Input type="time" className="w-32" value={quiet.start} disabled={!quiet.enabled} onChange={(e) => setQuiet((q) => ({ ...q, start: e.target.value }))} />
          </Field>
          <Field label="To">
            <Input type="time" className="w-32" value={quiet.end} disabled={!quiet.enabled} onChange={(e) => setQuiet((q) => ({ ...q, end: e.target.value }))} />
          </Field>
          <Button
            size="sm"
            variant="outline"
            disabled={saving || !quiet.start || !quiet.end}
            onClick={() => void save({ notifications: { quietHours: { ...quiet, timeZone } } }, "Quiet hours saved")}
          >
            Save quiet hours
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Time zone: {timeZone}</p>
      </div>
    </Card>
  );
}

function SecurityCard() {
  const [rows, setRows] = useState<SignInEvent[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    getSignInActivity()
      .then((items) => !cancelled && setRows(items))
      .catch((err) => !cancelled && setError(extractErrorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <Card
      title="Recent sign-ins"
      icon={<ShieldCheck className="size-4 text-primary" aria-hidden />}
      description="If you don't recognise one, change your password in the Password tab above."
    >
      {!rows ? (
        <Loading error={error} />
      ) : !rows.length ? (
        <p className="text-sm text-muted-foreground">No sign-ins recorded yet.</p>
      ) : (
        <ul className="divide-y divide-input">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{row.device || "Unknown device"}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[row.location, row.isNewDevice ? "New device" : ""].filter(Boolean).join(" · ") || "Location unknown"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xs tabular-nums text-muted-foreground">{row.at ? formatShortDate(row.at) : ""}</span>
                {row.status && row.status !== "SUCCESS" ? <span className="block text-xs font-medium text-destructive">{row.status === "LOCKED" ? "Locked" : "Failed"}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CloseAccountDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await closeCustomerAccount({ password, reason: reason.trim() });
      toast.success("Your account is closed.");
      handleUserLogout({ localOnly: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close your account?</DialogTitle>
          <DialogDescription>
            You&apos;ll be signed out and can&apos;t sign in again with this account. Your pros keep the job and invoice records they need.
            Download your data first if you want a copy.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Field label="Password (leave empty if you only sign in with Google)">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Why are you leaving? (optional)">
            <Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label="Type CLOSE to confirm">
            <Input value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Keep my account
            </Button>
            <Button type="submit" variant="destructive" disabled={busy || typed.trim() !== "CLOSE"}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Close account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PrivacyCard() {
  const [downloading, setDownloading] = useState(false);
  const [closing, setClosing] = useState(false);
  return (
    <Card title="Your data" icon={<Download className="size-4 text-primary" aria-hidden />}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Download your account, home, documents, orders, estimates, invoices and payments as a file.</p>
        <Button
          size="sm"
          variant="outline"
          disabled={downloading}
          onClick={async () => {
            setDownloading(true);
            try {
              await downloadMyData();
            } catch (err) {
              toast.error(extractErrorMessage(err));
            } finally {
              setDownloading(false);
            }
          }}
        >
          {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
          Download my data
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-input pt-4">
        <p className="text-sm text-muted-foreground">Close your account and sign out everywhere.</p>
        <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setClosing(true)}>
          <Trash2 className="size-3.5" /> Close account
        </Button>
      </div>
      {closing ? <CloseAccountDialog onClose={() => setClosing(false)} /> : null}
    </Card>
  );
}

/** Phase 2 account controls under the profile form on the customer Settings page. */
export function CustomerAccountControls() {
  const { prefs, error, saving, save } = usePreferences();
  return (
    <div className="mt-6 space-y-4">
      {prefs ? (
        <>
          <PreferencesCard prefs={prefs} saving={saving} save={save} />
          <NotificationsCard prefs={prefs} saving={saving} save={save} />
        </>
      ) : (
        <Card title="Preferences and notifications" icon={<Bell className="size-4 text-primary" aria-hidden />}>
          <Loading error={error} />
        </Card>
      )}
      <SecurityCard />
      <PrivacyCard />
    </div>
  );
}

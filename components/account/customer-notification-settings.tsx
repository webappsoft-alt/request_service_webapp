"use client";

import { useState } from "react";
import { Bell, Check, Loader2 } from "lucide-react";
import { useNotificationChoices } from "@/components/account/use-customer-preferences";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { CustomerPreferences, NotificationChannel, QuietHours } from "@/lib/api/customer-portal";
import { cn } from "@/lib/utils";

const CHANNELS: { key: NotificationChannel; label: string }[] = [
  { key: "text", label: "Text" },
  { key: "email", label: "Email" },
  { key: "push", label: "App" },
];

const EVENTS: { key: string; label: string; hint: string; noEmail?: boolean }[] = [
  { key: "visits", label: "A visit is booked or changed", hint: "Booked, accepted, moved, started, done or cancelled" },
  { key: "reminders", label: "Reminder the day before", hint: "For now we send it on the morning of the visit" },
  { key: "on_the_way", label: "Technician is on the way", hint: "When they leave and when they arrive" },
  { key: "quotes", label: "A quote is ready", hint: "New or updated quotes and change orders" },
  { key: "billing", label: "Invoices and receipts", hint: "New invoice, payment due, payment received" },
  { key: "seasonal", label: "Home maintenance reminders", hint: "Reminders in My home: the ones you add and the ones your pros add" },
  { key: "offers", label: "Offers and member deals", hint: "" },
  { key: "messages", label: "Messages", hint: "A pro or support writes to you", noEmail: true },
  { key: "support", label: "Support inquiries", hint: "Updates on a ticket you opened" },
];

/** "21:00" → "9 PM", "07:30" → "7:30 AM" */
function clock(value: string) {
  const [h = 0, m = 0] = value.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

/** Fixed width, so the header doesn't move when the text changes. */
function SaveStatus({ status }: { status: "idle" | "saving" | "saved" }) {
  return (
    <span role="status" className="flex h-5 w-20 shrink-0 items-center justify-end gap-1 text-xs text-muted-foreground">
      {status === "saving" ? (
        <>
          <Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving
        </>
      ) : status === "saved" ? (
        <>
          <Check className="size-3.5 text-primary" aria-hidden /> Saved
        </>
      ) : null}
    </span>
  );
}

/** "Tell me when…": one row per event with Text / Email / App. Every click saves by itself. */
export function CustomerNotificationSettings({ prefs }: { prefs: CustomerPreferences }) {
  const { status, save } = useNotificationChoices();
  const n = prefs.notifications;
  const timeZone = n.quietHours?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const savedQuiet: QuietHours = n.quietHours || { enabled: false, start: "21:00", end: "07:00", timeZone };
  /** Times being typed; null = show what is saved. */
  const [draft, setDraft] = useState<{ start: string; end: string } | null>(null);
  const quiet = { ...savedQuiet, ...draft };
  const textQuiet = prefs.textQuietHours || { start: "21:00", end: "07:00" };
  const notSentYet = prefs.eventsNotSentYet || [];

  /** The whole column is off: the choices are kept but can't be used until it is on again. */
  const columnOff = (channel: NotificationChannel) => (channel === "email" ? !n.email : channel === "push" ? !n.push : false);

  return (
    <section id="notifications" className="scroll-mt-20 rounded-xl border border-input bg-card shadow-xs">
      <div className="flex items-start justify-between gap-3 border-b border-input px-4 py-3 sm:px-5">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bell className="size-4 text-primary" aria-hidden />
            Notifications
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Choose how we reach you. Everything still shows in your bell list, even with App off.
          </p>
        </div>
        <SaveStatus status={status} />
      </div>

      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b border-input bg-muted/30 text-left text-xs text-muted-foreground">
            <th scope="col" className="px-4 py-2 font-medium sm:px-5">
              Tell me when…
            </th>
            {CHANNELS.map((channel) => (
              <th key={channel.key} scope="col" className="w-13 px-1 py-2 text-center font-medium sm:w-20">
                {channel.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-input">
          {EVENTS.map((event) => (
            <tr key={event.key}>
              <th scope="row" className="px-4 py-2.5 text-left font-normal sm:px-5">
                <span className="block font-medium">{event.label}</span>
                <span className="block text-xs text-muted-foreground">
                  {notSentYet.includes(event.key) ? "We don't send these yet. Your choice is saved for when we do." : event.hint}
                </span>
              </th>
              {CHANNELS.map((channel) => {
                const off = columnOff(channel.key);
                if (event.noEmail && channel.key === "email") {
                  return (
                    <td key={channel.key} className="px-1 py-2.5 text-center text-muted-foreground" title="We don't email these">
                      <span aria-hidden>–</span>
                      <span className="sr-only">Never emailed</span>
                    </td>
                  );
                }
                return (
                  <td key={channel.key} className="px-1 py-2.5">
                    <Checkbox
                      className="mx-auto size-4.5"
                      aria-label={`${event.label}: ${channel.label}`}
                      checked={!off && n.events?.[event.key]?.[channel.key] === true}
                      disabled={off}
                      onCheckedChange={(checked) =>
                        save({ events: { [event.key]: { [channel.key]: checked === true } } })
                      }
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-1 border-t border-input bg-muted/30 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <p className="font-medium text-foreground">
          Quiet hours: no texts between {clock(textQuiet.start)} and {clock(textQuiet.end)}, except emergencies.
        </p>
        {prefs.textAlertsActive ? null : (
          <p>Text alerts aren&apos;t switched on yet. We save your Text choices for when they are. Sign-up and password codes are always texted.</p>
        )}
      </div>

      <div className="grid gap-4 border-t border-input px-4 py-4 sm:px-5 md:grid-cols-2">
        <fieldset className="space-y-2.5">
          <legend className="mb-2.5 text-sm font-medium">Turn a whole channel on or off</legend>
          <label className="flex items-center gap-2.5 text-sm">
            <Checkbox checked={n.email} onCheckedChange={(checked) => save({ email: checked === true })} />
            All emails
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <Checkbox checked={n.push} onCheckedChange={(checked) => save({ push: checked === true })} />
            All app alerts
          </label>
        </fieldset>

        <div>
          <label className="flex items-center gap-2.5 text-sm">
            <Checkbox
              checked={quiet.enabled}
              onCheckedChange={(checked) => save({ quietHours: { ...savedQuiet, enabled: checked === true, timeZone } })}
            />
            <span className="font-medium">Hold back phone and browser alerts at night</span>
          </label>
          <div className={cn("mt-2.5 flex flex-wrap items-end gap-3", !quiet.enabled && "opacity-60")}>
            {(["start", "end"] as const).map((edge) => (
              <label key={edge} className="grid gap-1 text-xs text-muted-foreground">
                {edge === "start" ? "From" : "To"}
                <Input
                  type="time"
                  className="w-36"
                  value={quiet[edge]}
                  disabled={!quiet.enabled}
                  onChange={(e) => setDraft({ start: quiet.start, end: quiet.end, [edge]: e.target.value })}
                />
              </label>
            ))}
            <Button
              size="sm"
              variant="outline"
              disabled={!quiet.enabled || !draft || !quiet.start || !quiet.end}
              onClick={() => {
                save({ quietHours: { ...quiet, timeZone } });
                setDraft(null);
              }}
            >
              Save times
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Time zone: {timeZone}</p>
        </div>
      </div>
    </section>
  );
}

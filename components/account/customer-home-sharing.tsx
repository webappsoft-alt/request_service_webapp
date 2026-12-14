"use client";

import { Loader2, Share2 } from "lucide-react";
import { useCustomerPreferences } from "@/components/account/use-customer-preferences";
import { Checkbox } from "@/components/ui/checkbox";
import type { ProRecord } from "@/lib/api/customer-portal";

/**
 * Who sees My home details (read only): the pro and assigned crew on orders you booked, plus pros
 * you allow here for their own jobs. Gate codes show only while a job at that address is open.
 * Contact details of people at the home are never shared.
 */
export function CustomerHomeSharingCard({ pros }: { pros: ProRecord[] }) {
  const { prefs, error, saving, save } = useCustomerPreferences();
  const providers = pros
    .map((pro) => pro.provider)
    .filter((provider): provider is NonNullable<ProRecord["provider"]> => Boolean(provider?.id))
    .filter((provider, index, list) => list.findIndex((item) => item.id === provider.id) === index);
  const on = prefs?.shareHomeWithPros !== false;
  const allowed = new Set(prefs?.sharedProviderIds || []);

  return (
    <section className="rounded-xl border border-input bg-card shadow-xs">
      <div className="flex items-center gap-2 border-b border-input px-4 py-3 sm:px-5">
        <Share2 className="size-4 text-primary" aria-hidden />
        <h2 className="text-sm font-semibold">Shared with your pros</h2>
      </div>
      <div className="space-y-3 px-4 py-3 sm:px-5">
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !prefs ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading…
          </p>
        ) : (
          <>
            <label className="flex items-start gap-2.5 text-sm">
              <Checkbox
                className="mt-0.5"
                checked={on}
                disabled={saving}
                onCheckedChange={(checked) => void save({ shareHomeWithPros: checked === true }, checked ? "Sharing on" : "Sharing off")}
              />
              <span>
                <span className="font-medium">Share my home details on my jobs</span>
                <span className="block text-xs text-muted-foreground">
                  The pro and the technicians or contractors they assign can read your home details, notes for the technician and
                  equipment. They can&apos;t change anything. The gate code shows only while a job at that address is open. Phone
                  numbers and emails of people at the home are never shared.
                </span>
              </span>
            </label>
            {on && providers.length ? (
              <div className="rounded-lg border border-input p-3">
                <p className="text-xs font-medium">Also share on jobs these pros create for you</p>
                <p className="text-xs text-muted-foreground">Visits you book share automatically.</p>
                <ul className="mt-2 space-y-2">
                  {providers.map((provider) => (
                    <li key={provider.id}>
                      <label className="flex items-center gap-2.5 text-sm">
                        <Checkbox
                          checked={allowed.has(provider.id)}
                          disabled={saving}
                          onCheckedChange={(checked) => {
                            const next = new Set(allowed);
                            if (checked === true) next.add(provider.id);
                            else next.delete(provider.id);
                            void save({ sharedProviderIds: [...next] });
                          }}
                        />
                        <span className="truncate">{provider.companyName || "Your pro"}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

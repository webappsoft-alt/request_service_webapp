"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { Home, KeyRound, Loader2, Lock } from "lucide-react";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { getCrewHomeInfo, type CrewHomeInfo } from "@/lib/api/customer-portal";
import { useCachedResource } from "@/lib/client-cache";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const PROPERTY_TYPES: Record<string, string> = {
  house: "House",
  townhome: "Townhome",
  condo: "Condo",
  apartment: "Apartment",
  mobile: "Mobile home",
  other: "Other",
};
const ACCESS: Record<string, string> = {
  full: "Full access",
  book_pay: "Can book and pay",
  book_only: "Can book visits",
  contact_only: "Contact only",
};
const NOTES: { key: keyof NonNullable<CrewHomeInfo["techNotes"]>; label: string }[] = [
  { key: "access", label: "Access" },
  { key: "parking", label: "Parking" },
  { key: "pets", label: "Pets" },
  { key: "shutOffs", label: "Shut-offs" },
  { key: "filterSize", label: "Filter size" },
  { key: "other", label: "Other" },
];

const WARRANTY_LABELS = { labor: "Labor warranty", product: "Product warranty", both: "Parts & labor warranty", general: "Warranty" };

const REASONS: Record<string, string> = {
  not_linked: "This customer doesn't have a customer account linked to this record, so there's no home profile to show.",
  not_shared: "The customer hasn't shared their home details for this job.",
  empty: "The customer hasn't added home details yet.",
};

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-border-soft bg-card", className)}>
      <h3 className="border-b border-border-soft px-4 py-2.5 text-sm font-semibold">{title}</h3>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value?: ReactNode }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words whitespace-pre-wrap">{value}</span>
    </div>
  );
}

/**
 * Read-only customer "My home" details on an order / job for the Pro and assigned crew.
 * The API decides access (owner Pro or assigned crew only) and hides the gate code unless the
 * job is open at the saved address. Nothing here can be edited.
 */
export function CrewHomeInfoPanel({ kind, id, compact = false }: { kind: "order" | "job"; id: string; compact?: boolean }) {
  const { data, error } = useCachedResource<CrewHomeInfo>(`home-info:${kind}:${id}`, () => getCrewHomeInfo(kind, id), {
    errorText: extractErrorMessage,
  });

  if (error) return <p className="text-sm text-muted-foreground">{error}</p>;
  if (!data) {
    return (
      <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading home info…
      </p>
    );
  }
  if (!data.available) {
    return (
      <div className="rounded-lg border border-dashed border-border-soft px-4 py-6 text-center">
        <Home className="mx-auto size-5 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-sm text-muted-foreground">{REASONS[data.reason || "empty"]}</p>
      </div>
    );
  }

  const p = data.property;
  const notes = data.techNotes || {};
  const anyNote = NOTES.some(({ key }) => String(notes[key] || "").trim());
  const equipment = data.equipment || [];
  const household = data.household || [];
  const year = new Date().getFullYear();

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        From the customer&apos;s own home profile · read only
        {data.updatedAt ? ` · updated ${new Date(data.updatedAt).toLocaleDateString("en-US", { dateStyle: "medium" })}` : ""}
      </p>
      {p && !data.matchedAddress ? (
        <p className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          The job address isn&apos;t one of the customer&apos;s saved homes. Showing their main home — check before relying on it.
        </p>
      ) : null}

      <div className={cn("grid gap-4", !compact && "lg:grid-cols-2")}>
        <Section title="Home">
          {p ? (
            <>
              {p.photoUrl ? (
                <div className="relative mb-3 aspect-[16/9] w-full overflow-hidden rounded-md border border-border-soft bg-muted">
                  <Image src={p.photoUrl} alt={p.label || "Home"} fill unoptimized sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
                </div>
              ) : null}
              <Row label="Name" value={p.label} />
              <Row label="Address" value={[p.address, p.unit].filter(Boolean).join(", ")} />
              <Row label="City" value={[p.city, p.state, p.zip].filter(Boolean).join(", ")} />
              <Row label="Type" value={PROPERTY_TYPES[p.propertyType] || ""} />
              <Row label="Size" value={p.squareFeet ? `${p.squareFeet.toLocaleString()} sq ft` : ""} />
              <Row
                label="Rooms"
                value={[p.bedrooms != null ? `${p.bedrooms} bed` : "", p.bathrooms != null ? `${p.bathrooms} bath` : ""].filter(Boolean).join(", ")}
              />
              <Row label="Year built" value={p.yearBuilt ? String(p.yearBuilt) : ""} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No property saved.</p>
          )}
        </Section>

        <Section title="For the technician">
          {data.gateCode ? (
            <div className="mb-2 flex items-center gap-2 rounded-md bg-primary/5 px-3 py-2 text-sm">
              <KeyRound className="size-4 text-primary" aria-hidden />
              <span className="text-muted-foreground">Gate / door code</span>
              <span className="ml-auto font-semibold tracking-wide">{data.gateCode}</span>
            </div>
          ) : data.gateCodeHidden ? (
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="size-3.5" aria-hidden />
              {data.gateCodeHidden === "closed"
                ? "A gate code is saved. It shows only while the job is open."
                : "A gate code is saved for another address, so it isn't shown here."}
            </p>
          ) : null}
          {anyNote ? (
            NOTES.map(({ key, label }) => <Row key={key} label={label} value={notes[key]} />)
          ) : !data.gateCode && !data.gateCodeHidden ? (
            <p className="text-sm text-muted-foreground">No notes for the technician.</p>
          ) : null}
        </Section>
      </div>

      <Section title={`Equipment and systems${equipment.length ? ` (${equipment.length})` : ""}`}>
        {equipment.length ? (
          <ul className="divide-y divide-border-soft">
            {equipment.map((item) => {
              const age = item.installedYear ? Math.max(0, year - item.installedYear) : null;
              return (
                <li key={item.id || item.name} className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
                  {item.photoUrl ? (
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-md border border-border-soft bg-muted">
                      <Image src={item.photoUrl} alt="" fill unoptimized sizes="48px" className="object-cover" />
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium">{item.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[item.categoryName || "", item.brand, item.model].filter(Boolean).join(" · ") || "—"}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {[
                        item.installedYear ? `Installed ${item.installedYear}${age != null ? ` (${age} yr${age === 1 ? "" : "s"})` : ""}` : "",
                        item.expectedLifeYears ? `expected life ${item.expectedLifeYears} yrs` : "",
                        item.warrantyUntil
                          ? `warranty until ${formatShortDate(item.warrantyUntil)}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {(item.warranties || []).map((row, index) => (
                      <span key={index} className="block text-xs text-muted-foreground">
                        {WARRANTY_LABELS[row.type]} {row.endsAt ? `until ${formatShortDate(row.endsAt)}` : "(no end date)"}
                        {row.fromYou ? " · added by your company" : ""}
                      </span>
                    ))}
                    {item.notes ? <span className="mt-0.5 block text-xs whitespace-pre-wrap">{item.notes}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No equipment saved.</p>
        )}
      </Section>

      {household.length ? (
        <Section title="People at this home">
          <ul className="space-y-1.5">
            {household.map((member, index) => (
              <li key={`${member.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <span className="font-medium">{member.name}</span>
                  {member.relationship ? <span className="text-muted-foreground"> · {member.relationship}</span> : null}
                </span>
                <span className="text-xs text-muted-foreground">{ACCESS[member.access] || ""}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Contact details aren&apos;t shared. Reach the customer through the usual channels.</p>
        </Section>
      ) : null}
    </div>
  );
}

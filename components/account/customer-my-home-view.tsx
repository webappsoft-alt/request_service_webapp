"use client";

import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff, Home, Pencil, Plus, Trash2 } from "lucide-react";
import {
  ACCESS_LEVELS,
  EquipmentDialog,
  MONTHS,
  MemberDialog,
  PROPERTY_TYPES,
  PropertyDialog,
  ReminderDialog,
  labelOf,
} from "@/components/account/customer-home-dialogs";
import { CustomerWarranties, EquipmentWarrantyLines } from "@/components/account/customer-warranties";
import { CustomerHomeSharingCard } from "@/components/account/customer-home-sharing";
import { useConfirmRemove } from "@/components/account/use-confirm-remove";
import { useCustomerHome } from "@/components/account/use-customer-home";
import { usePaged } from "@/components/account/use-customer-orders";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CenteredSpinner } from "@/components/ui/spinner";
import type { HomeEquipment, HomeProperty, HouseholdMember, MaintenanceReminder, ProHomeReminder } from "@/lib/api/customer-portal";
import { customerPaths } from "@/lib/customer-paths";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

// Loaded only on this page, after the rest (Google Maps code is large).
const HomeLocationMap = dynamic(() => import("@/components/account/home-location-map").then((mod) => mod.HomeLocationMap), {
  ssr: false,
  loading: () => <div className="h-56 animate-pulse rounded-lg border border-input bg-muted/70 sm:h-64" aria-hidden />,
});

/** Addresses shown before "Show all": keeps the card near the height of the one beside it. */
const PRO_ADDRESS_PREVIEW = 4;

type Editing =
  | { kind: "details" | "notes"; index: number | null }
  | { kind: "equipment" | "member" | "reminder"; index: number | null }
  | null;

function Card({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-input bg-card shadow-xs", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-input px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div className="px-4 py-3 sm:px-5">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted-foreground">{children}</p>;
}

function Row({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-foreground">{value || <span className="text-muted-foreground">—</span>}</span>
    </div>
  );
}

/** Text for the remove confirmation modal, per section. */
const REMOVE_TEXT = {
  properties: (what: string) => ({
    title: "Remove this property?",
    description: `${what} and its details, notes for the technician and photo will be removed from My home. Past jobs and documents are not affected.`,
  }),
  equipment: (what: string) => ({ title: "Remove this equipment?", description: `${what} will be removed from your equipment list.` }),
  household: (what: string) => ({ title: "Remove this person?", description: `${what} will be removed from the people at this home.` }),
  reminders: (what: string) => ({ title: "Remove this reminder?", description: `${what} will be removed from your maintenance reminders.` }),
};

/** "1,057 sq ft · 2 bed · 2 bath · Built 1951", only the parts that are filled in (the type is the eyebrow). */
function propertySummary(property?: HomeProperty) {
  if (!property) return "";
  return [
    property.squareFeet ? `${property.squareFeet.toLocaleString()} sq ft` : "",
    property.bedrooms != null ? `${property.bedrooms} bed` : "",
    property.bathrooms != null ? `${property.bathrooms} bath` : "",
    property.yearBuilt ? `Built ${property.yearBuilt}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Life used = years since install ÷ the expected life the customer entered (nothing guessed). */
function LifeUsed({ item }: { item: HomeEquipment }) {
  if (!item.installedYear || !item.expectedLifeYears) return <span className="text-muted-foreground">—</span>;
  const used = Math.max(0, new Date().getFullYear() - item.installedYear);
  const share = Math.min(1, used / item.expectedLifeYears);
  return (
    <span className="flex min-w-32 items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span
          className={cn("block h-full rounded-full", share >= 1 ? "bg-destructive" : share >= 0.8 ? "bg-amber-500" : "bg-primary")}
          style={{ width: `${Math.max(4, Math.round(share * 100))}%` }}
        />
      </span>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {used} of {item.expectedLifeYears} yrs
      </span>
    </span>
  );
}

/** A reminder a Pro added: read only, the customer can hide it or show it again. */
function ProReminderDialog({ item, saving, onHide, onClose }: { item: ProHomeReminder; saving: boolean; onHide: () => void; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item.title}</DialogTitle>
          <DialogDescription>Added by {item.addedBy.companyName}</DialogDescription>
        </DialogHeader>
        <div>
          <Row label="Due" value={formatShortDate(item.dueAt)} />
          {item.equipmentName ? <Row label="Equipment" value={item.equipmentName} /> : null}
          {item.notes ? <Row label="Notes" value={item.notes} /> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Close
          </Button>
          <Button type="button" variant="outline" disabled={saving} onClick={onHide}>
            {item.hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            {item.hidden ? "Show again" : "Hide"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * My home: the customer's own property details, notes for technicians, equipment, people on the
 * account and maintenance reminders (all saved by the customer), plus the addresses their pros
 * keep on file (read-only). Empty sections say so — no scores or numbers are made up.
 */
export function CustomerMyHomeView() {
  const { home, error, saving, saveSection, setHidden } = useCustomerHome();
  const [selected, setSelected] = useState(0);
  const [editing, setEditing] = useState<Editing>(null);
  const [proReminderId, setProReminderId] = useState<string | null>(null);
  const [showHiddenReminders, setShowHiddenReminders] = useState(false);
  const [allProAddresses, setAllProAddresses] = useState(false);
  const confirmRemove = useConfirmRemove();

  const properties = home?.properties || [];
  const index = Math.min(selected, Math.max(0, properties.length - 1));
  const property = properties[index];
  const equipment = useMemo(() => home?.equipment || [], [home]);
  // 10 per page; each row keeps its index in the full list for edit / remove.
  const equipmentRows = useMemo(() => equipment.map((item, i) => ({ item, i })), [equipment]);
  const equipmentPage = usePaged(equipmentRows);
  const household = home?.household || [];
  const reminders = home?.reminders || [];
  const hiddenReminders = (home?.proReminders || []).filter((item) => item.hidden).length;
  const proReminders = (home?.proReminders || []).filter((item) => item.dueAt && (showHiddenReminders || !item.hidden));
  const proReminder = home?.proReminders?.find((item) => item.id === proReminderId);
  const proAddresses = (home?.pros || []).flatMap((pro) =>
    pro.serviceAddresses.map((address) => ({ ...address, pro: pro.provider?.companyName || "Your pro" })),
  );

  async function saveProperty(value: HomeProperty) {
    const list = [...properties];
    if (editing && "index" in editing && editing.index != null) list[editing.index] = value;
    else list.push({ ...value, isPrimary: !list.length });
    if (await saveSection("properties", list)) {
      if (!(editing && editing.index != null)) setSelected(list.length - 1);
      setEditing(null);
    }
  }
  async function saveRow<T>(section: "equipment" | "household" | "reminders", rows: T[], value: T) {
    const list = [...rows];
    if (editing && editing.index != null) list[editing.index] = value;
    else list.push(value);
    if (await saveSection(section, list as never)) setEditing(null);
  }
  function removeRow<T>(section: "equipment" | "household" | "reminders" | "properties", rows: T[], at: number, what: string) {
    confirmRemove.ask({
      ...REMOVE_TEXT[section](`“${what}”`),
      action: async () => {
        const list = rows.filter((_, i) => i !== at);
        if ((await saveSection(section, list as never, "Removed")) && section === "properties") setSelected(0);
      },
    });
  }

  const address = property ? [property.address, property.city, property.state].filter(Boolean).join(", ") : "";

  return (
    <PortalPage
      eyebrow={(property && labelOf(PROPERTY_TYPES, property.propertyType)) || "My home"}
      title={property ? property.label || address || "My home" : "My home"}
      description={property ? propertySummary(property) || undefined : "Details about your home that you keep in one place."}
      actions={
        home ? (
          <div className="flex flex-wrap gap-2">
            {property ? (
              <Button size="sm" variant="outline" onClick={() => setEditing({ kind: "details", index })}>
                <Pencil className="size-3.5" /> Edit home details
              </Button>
            ) : null}
            <Button size="sm" variant={property ? "outline" : "default"} onClick={() => setEditing({ kind: "details", index: null })}>
              <Plus className="size-3.5" /> Add a property
            </Button>
          </div>
        ) : null
      }
    >
      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>
      ) : !home ? (
        <CenteredSpinner label="Loading your home…" className="min-h-64" />
      ) : (
        <div className="space-y-4">
          {properties.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Properties">
              {properties.map((item, i) => (
                <button
                  key={item._id || i}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  onClick={() => setSelected(i)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                    i === index ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary/40",
                  )}
                >
                  {item.label || item.address || `Property ${i + 1}`}
                </button>
              ))}
            </div>
          ) : null}

          {!property ? (
            <div className="rounded-xl border border-dashed border-input bg-card px-6 py-10 text-center">
              <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Home className="size-5" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-medium">Add your home</p>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                Save your address, home details and notes for technicians (gate code, pets, shut-offs) so they&apos;re ready when you book.
              </p>
              <Button size="sm" className="mt-4" onClick={() => setEditing({ kind: "details", index: null })}>
                <Plus className="size-3.5" /> Add a property
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card
                title="Home details"
                action={
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditing({ kind: "details", index })}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                      onClick={() => void removeRow("properties", properties, index, property?.label || property?.address || "This property")}
                      disabled={saving}
                    >
                      Remove
                    </Button>
                  </div>
                }
              >
                {property.photoUrl ? (
                  <div className="relative mb-3 aspect-[16/9] w-full overflow-hidden rounded-lg border border-input bg-muted">
                    <Image src={property.photoUrl} alt={property.label || "Home"} fill unoptimized sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
                  </div>
                ) : null}
                <Row label="Address" value={[property.address, property.unit].filter(Boolean).join(", ")} />
                <Row label="City / ZIP" value={[property.city, property.state, property.zip].filter(Boolean).join(", ")} />
                <Row label="Type" value={labelOf(PROPERTY_TYPES, property.propertyType)} />
                <Row label="Size" value={property.squareFeet ? `${property.squareFeet.toLocaleString()} sq ft` : ""} />
                <Row
                  label="Rooms"
                  value={[property.bedrooms != null ? `${property.bedrooms} bed` : "", property.bathrooms != null ? `${property.bathrooms} bath` : ""]
                    .filter(Boolean)
                    .join(", ")}
                />
                <Row label="Year built" value={property.yearBuilt ? String(property.yearBuilt) : ""} />
              </Card>

              <Card
                title="For your technician"
                action={
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditing({ kind: "notes", index })}>
                    Edit
                  </Button>
                }
              >
                <HomeLocationMap
                  key={property._id || index}
                  address={[property.address, property.city, property.state, property.zip].filter(Boolean).join(", ")}
                  street={property.address || ""}
                  city={property.city || ""}
                  point={property.lat != null && property.lng != null ? { lat: property.lat, lng: property.lng } : null}
                  className="mb-3"
                />
                {Object.values(property.techNotes || {}).some((value) => String(value || "").trim()) ? (
                  <>
                    <Row label="Access" value={property.techNotes?.access} />
                    <Row label="Gate code" value={property.techNotes?.gateCode ? "Saved (hidden)" : ""} />
                    <Row label="Parking" value={property.techNotes?.parking} />
                    <Row label="Pets" value={property.techNotes?.pets} />
                    <Row label="Shut-offs" value={property.techNotes?.shutOffs} />
                    <Row label="Filter size" value={property.techNotes?.filterSize} />
                    {property.techNotes?.other ? <Row label="Other" value={property.techNotes.other} /> : null}
                  </>
                ) : (
                  <Empty>Add access, parking, pets, shut-off locations and filter size.</Empty>
                )}
              </Card>
            </div>
          )}

          <Card
            title="Equipment and systems"
            action={
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditing({ kind: "equipment", index: null })}>
                <Plus className="size-3.5" /> Add equipment
              </Button>
            }
          >
            {equipment.length ? (
              <div className="-mx-4 overflow-x-auto sm:-mx-5">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead>
                    <tr className="border-b border-input text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2 font-medium sm:px-5">Equipment</th>
                      <th className="px-2 py-2 font-medium">Installed</th>
                      <th className="px-2 py-2 font-medium">Life used</th>
                      <th className="px-2 py-2 font-medium">Warranty</th>
                      <th className="px-4 py-2 sm:px-5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-input">
                    {equipmentPage.pageItems.map(({ item, i }) => (
                      <tr key={item._id || i}>
                        <td className="px-4 py-2.5 sm:px-5">
                          <div className="flex items-center gap-3">
                            {item.photoUrl ? (
                              <span className="relative size-10 shrink-0 overflow-hidden rounded-md border border-input bg-muted">
                                <Image src={item.photoUrl} alt="" fill unoptimized sizes="40px" className="object-cover" />
                              </span>
                            ) : null}
                            <span className="min-w-0">
                              <span className="block font-medium">{item.name}</span>
                              <span className="block text-xs text-muted-foreground">
                                {[item.categoryName, item.brand, item.model].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 tabular-nums">{item.installedYear || "—"}</td>
                        <td className="px-2 py-2.5">
                          <LifeUsed item={item} />
                        </td>
                        <td className="px-2 py-2.5">
                          <EquipmentWarrantyLines item={item} home={home} />
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap sm:px-5">
                          <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${item.name}`} onClick={() => setEditing({ kind: "equipment", index: i })}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${item.name}`}
                            disabled={saving}
                            onClick={() => void removeRow("equipment", equipment, i, item.name)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PortalPagination
                  className="px-4 sm:px-5"
                  page={equipmentPage.page}
                  pageSize={equipmentPage.pageSize}
                  total={equipmentPage.total}
                  onPageChange={equipmentPage.setPage}
                  itemName="items"
                />
              </div>
            ) : (
              <Empty>Track your water heater, furnace, AC, roof and appliances: install year, expected life and warranty.</Empty>
            )}
          </Card>

          <CustomerWarranties
            frame={(action, body) => (
              <Card title="Warranties" action={action}>
                {body}
              </Card>
            )}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title="People at this home"
              action={
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditing({ kind: "member", index: null })}>
                  <Plus className="size-3.5" /> Add person
                </Button>
              }
            >
              {household.length ? (
                <ul className="divide-y divide-input">
                  {household.map((member, i) => (
                    <li key={member._id || i} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {member.name}
                          {member.relationship ? <span className="font-normal text-muted-foreground"> · {member.relationship}</span> : null}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[member.email, member.phone].filter(Boolean).join(" · ") || "No contact details"}
                        </span>
                      </span>
                      <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">{labelOf(ACCESS_LEVELS, member.access || "contact_only")}</span>
                      <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${member.name}`} onClick={() => setEditing({ kind: "member", index: i })}>
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${member.name}`}
                        disabled={saving}
                        onClick={() => void removeRow("household", household, i, member.name)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>List family members, tenants or a property manager and what they may do when a pro visits.</Empty>
              )}
            </Card>

            <Card title="Addresses your pros have on file">
              {proAddresses.length ? (
                <ul className="divide-y divide-input">
                  {(allProAddresses ? proAddresses : proAddresses.slice(0, PRO_ADDRESS_PREVIEW)).map((item, i) => (
                    <li key={`${item.pro}-${i}`} className="py-2 text-sm">
                      <span className="block font-medium">
                        {[item.address, item.unit].filter(Boolean).join(", ") || item.label || "Address"}
                        {item.isDefault ? <span className="ml-2 text-xs font-normal text-muted-foreground">Default</span> : null}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {[item.city, item.state, item.zip].filter(Boolean).join(", ")} · {item.pro}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>None yet. When a pro adds your address to their records, it shows here.</Empty>
              )}
              {proAddresses.length > PRO_ADDRESS_PREVIEW ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="-ml-2 h-7 px-2 text-xs"
                  aria-expanded={allProAddresses}
                  onClick={() => setAllProAddresses((open) => !open)}
                >
                  {allProAddresses ? "Show less" : `Show all ${proAddresses.length}`}
                </Button>
              ) : null}
              <p className="pt-1 text-xs text-muted-foreground">
                To change one, ask that pro in{" "}
                <Link href={customerPaths.messages} className="font-medium text-primary hover:underline">
                  Messages
                </Link>
                .
              </p>
            </Card>
          </div>

          <Card
            title="Your maintenance year"
            action={
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditing({ kind: "reminder", index: null })}>
                <Plus className="size-3.5" /> Add reminder
              </Button>
            }
          >
            {reminders.length || proReminders.length ? (
              <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {MONTHS.map((month, m) => {
                  const items = reminders.map((item, i) => ({ item, i })).filter(({ item }) => item.month === m + 1);
                  // Saved as a plain day (midnight UTC), so the month is read in UTC too.
                  const fromPros = proReminders.filter((item) => new Date(item.dueAt as string).getUTCMonth() === m);
                  const now = new Date().getMonth() === m;
                  return (
                    <li
                      key={month}
                      className={cn(
                        "min-h-20 rounded-lg border p-2",
                        items.length || fromPros.length ? "border-primary/20 bg-primary/5" : "border-input bg-muted/30",
                        now && "ring-1 ring-primary/40",
                      )}
                    >
                      <p className="text-xs font-semibold">{month}</p>
                      <ul className="mt-1 space-y-1">
                        {items.map(({ item, i }) => (
                          <li key={item._id || i}>
                            <button
                              type="button"
                              onClick={() => setEditing({ kind: "reminder", index: i })}
                              className="w-full text-left text-xs leading-snug text-foreground hover:text-primary"
                            >
                              {item.title}
                            </button>
                          </li>
                        ))}
                        {fromPros.map((item) => (
                          <li key={item.id} className={cn(item.hidden && "opacity-60")}>
                            <button
                              type="button"
                              onClick={() => setProReminderId(item.id)}
                              className="w-full text-left text-xs leading-snug text-foreground hover:text-primary"
                            >
                              {item.title}
                              <span className="block text-muted-foreground">
                                {formatShortDate(item.dueAt)} · Added by {item.addedBy.companyName}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Empty>Add seasonal jobs (filter changes, gutter cleaning, AC tune-up) to see your year at a glance.</Empty>
            )}
            {hiddenReminders ? (
              <Button
                size="sm"
                variant="ghost"
                className="mt-2 -ml-2 h-7 px-2 text-xs"
                aria-expanded={showHiddenReminders}
                onClick={() => setShowHiddenReminders((open) => !open)}
              >
                {showHiddenReminders ? "Don't show hidden" : `Show hidden (${hiddenReminders})`}
              </Button>
            ) : null}
            {editing?.kind === "reminder" && editing.index != null ? (
              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs text-destructive hover:text-destructive"
                  disabled={saving}
                  onClick={() => {
                    const at = editing.index as number;
                    setEditing(null);
                    void removeRow("reminders", reminders, at, reminders[at]?.title || "this reminder");
                  }}
                >
                  <Trash2 className="size-3.5" /> Remove “{reminders[editing.index]?.title}”
                </Button>
              </div>
            ) : null}
          </Card>

          {/* Who can read these details on jobs (Pro / technician / contractor job pages). */}
          <CustomerHomeSharingCard pros={home.pros || []} />
        </div>
      )}

      {editing && (editing.kind === "details" || editing.kind === "notes") ? (
        <PropertyDialog
          key={`${editing.kind}-${editing.index}`}
          open
          mode={editing.kind}
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.index != null ? properties[editing.index] : { techNotes: {} }}
          saving={saving}
          onSave={(value) => void saveProperty(value)}
        />
      ) : null}
      {editing?.kind === "equipment" ? (
        <EquipmentDialog
          key={`eq-${editing.index}`}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.index != null ? equipment[editing.index] : { name: "" }}
          saving={saving}
          onSave={(value) => void saveRow("equipment", equipment, value)}
        />
      ) : null}
      {editing?.kind === "member" ? (
        <MemberDialog
          key={`m-${editing.index}`}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.index != null ? household[editing.index] : { name: "", access: "contact_only" }}
          saving={saving}
          onSave={(value) => void saveRow<HouseholdMember>("household", household, value)}
        />
      ) : null}
      {editing?.kind === "reminder" ? (
        <ReminderDialog
          key={`r-${editing.index}`}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.index != null ? reminders[editing.index] : { title: "", month: new Date().getMonth() + 1, enabled: true }}
          saving={saving}
          onSave={(value) => void saveRow<MaintenanceReminder>("reminders", reminders, value)}
        />
      ) : null}
      {proReminder ? (
        <ProReminderDialog
          item={proReminder}
          saving={saving}
          onClose={() => setProReminderId(null)}
          onHide={() => void setHidden(proReminder.id, !proReminder.hidden).then((done) => done && setProReminderId(null))}
        />
      ) : null}
      {confirmRemove.dialog}
    </PortalPage>
  );
}

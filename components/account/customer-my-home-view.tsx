"use client";

import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { BellPlus, Eye, EyeOff, Home, Pencil, Plus, Trash2 } from "lucide-react";
import {
  ACCESS_LEVELS,
  AssignPropertyDialog,
  EquipmentDialog,
  MONTHS,
  MemberDialog,
  PROPERTY_TYPES,
  PropertyDialog,
  ReminderDialog,
  labelOf,
} from "@/components/account/customer-home-dialogs";
import {
  editedRows, homeForm, inProperty, knownProperty, linkedEquipmentName, propertyName, recordProperty, reminderFromLink,
  type HomeAssignment, type HomeForm, type ReminderLink,
} from "@/components/account/customer-home-records";
import { CustomerWarranties, EquipmentWarrantyLines, SourceWorkLink } from "@/components/account/customer-warranties";
import { CustomerHomeSharingCard } from "@/components/account/customer-home-sharing";
import { useConfirmRemove } from "@/components/account/use-confirm-remove";
import { HOME_CACHE_KEY, useCustomerHome } from "@/components/account/use-customer-home";
import { usePaged } from "@/components/account/use-customer-orders";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CenteredSpinner } from "@/components/ui/spinner";
import type { CustomerHome, HomeEquipment, HomeProperty, HouseholdMember, MaintenanceReminder, ProHomeReminder } from "@/lib/api/customer-portal";
import { readCached } from "@/lib/client-cache";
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
  | ({ kind: "details" | "notes" } & HomeForm<HomeProperty>)
  | ({ kind: "equipment" } & HomeForm<HomeEquipment>)
  | ({ kind: "member" } & HomeForm<HouseholdMember>)
  | ({ kind: "reminder" } & HomeForm<MaintenanceReminder>)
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
    description: `${what} and its details, technician notes and photo will be removed. Its equipment, warranties and reminders stay available under Unassigned. Past jobs and documents are not affected.`,
  }),
  equipment: (what: string) => ({ title: "Remove this equipment?", description: `${what} will be removed from your equipment list. Separate warranties and reminders keep their saved equipment name.` }),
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

function reminderMonth(item: MaintenanceReminder | ProHomeReminder) {
  // Pro due dates are stored as a calendar day at UTC midnight.
  const month = "month" in item ? item.month - 1 : item.dueAt ? new Date(item.dueAt).getUTCMonth() : NaN;
  return Number.isInteger(month) && month >= 0 && month < 12 ? month : 12;
}

/** A reminder a Pro added: read only, the customer can hide it or show it again. */
function ProReminderDialog({ item, equipment, saving, onHide, onAssign, onClose }: {
  item: ProHomeReminder; equipment: HomeEquipment[]; saving: boolean; onHide: () => void; onAssign?: () => void; onClose: () => void;
}) {
  const asset = linkedEquipmentName(equipment, item);
  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item.title}</DialogTitle>
          <DialogDescription>Added by {item.addedBy.companyName}</DialogDescription>
        </DialogHeader>
        <div>
          <Row label="Due" value={formatShortDate(item.dueAt)} />
          {asset ? <Row label="Equipment" value={asset} /> : null}
          {item.jobId || item.orderId ? <Row label="Source work" value={<SourceWorkLink entry={item} />} /> : null}
          {item.notes ? <Row label="Notes" value={item.notes} /> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Close
          </Button>
          {onAssign ? <Button type="button" variant="outline" disabled={saving} onClick={onAssign}>Assign property</Button> : null}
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
export function CustomerMyHomeView({ reminderLink }: { reminderLink?: ReminderLink } = {}) {
  const { home, error, saving, saveSection, setHidden, assignProperty } = useCustomerHome();
  const [selected, setSelected] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState<Editing>(null);
  const [assignment, setAssignment] = useState<HomeAssignment | null>(null);
  const [proReminderId, setProReminderId] = useState<string | null>(null);
  const [showHiddenReminders, setShowHiddenReminders] = useState(false);
  const [allProAddresses, setAllProAddresses] = useState(false);
  const confirmRemove = useConfirmRemove();

  const properties = home?.properties || [];
  const target = home && selected === undefined ? reminderFromLink(home, reminderLink) : undefined;
  const defaultId = home && target ? recordProperty(home, target) : (properties.find((item) => item._id && item.isPrimary) || properties.find((item) => item._id))?._id;
  const scope = knownProperty(properties, selected === undefined ? defaultId : selected);
  if (home && selected === undefined) {
    setSelected(scope);
    if (target && "id" in target) setProReminderId(target.id);
    else if (target) setEditing({ kind: "reminder", ...homeForm(home.reminders, target, target) });
  }
  const property = properties.find((item) => item._id && item._id === scope);
  const equipment = useMemo(() => home?.equipment.filter((item) => inProperty(home, item, scope)) || [], [home, scope]);
  const equipmentPage = usePaged(equipment);
  const household = home?.household || [];
  const reminders = home?.reminders.filter((item) => inProperty(home, item, scope)) || [];
  const scopedProReminders = home?.proReminders?.filter((item) => inProperty(home, item, scope)) || [];
  const hiddenReminders = scopedProReminders.filter((item) => item.hidden).length;
  const proReminders = scopedProReminders.filter((item) => showHiddenReminders || !item.hidden);
  const proReminder = proReminders.find((item) => item.id === proReminderId);
  const hasUnassigned = home && [...home.equipment, ...home.warranties, ...home.reminders, ...(home.proWarranties || []), ...(home.proReminders || [])]
    .some((item) => inProperty(home, item, null));
  const proAddresses = (home?.pros || []).flatMap((pro) =>
    pro.serviceAddresses.map((address) => ({ ...address, pro: pro.provider?.companyName || "Your pro" })),
  );

  function editProperty(kind: "details" | "notes", item?: HomeProperty) {
    if (home) setEditing({ kind, ...homeForm(home.properties, item, { techNotes: {} }) });
  }
  function editEquipment(item?: HomeEquipment) {
    if (home) setEditing({ kind: "equipment", ...homeForm(home.equipment, item, { propertyId: scope, name: "" }) });
  }
  function editMember(item?: HouseholdMember) {
    if (home) setEditing({ kind: "member", ...homeForm(home.household, item, { name: "", access: "contact_only" }) });
  }
  function editReminder(item?: MaintenanceReminder, asset?: HomeEquipment) {
    if (home) setEditing({ kind: "reminder", ...homeForm(home.reminders, item, {
      title: "", month: new Date().getMonth() + 1, enabled: true, propertyId: scope, equipmentId: asset?._id || null,
    }) });
  }
  async function saveProperty(form: HomeForm<HomeProperty>, value: HomeProperty) {
    const list = editedRows(form, form.original ? value : { ...value, isPrimary: !form.baseline.length });
    if (await saveSection("properties", list, "Saved", form.baseline)) {
      if (!form.original) {
        const oldIds = new Set(form.baseline.map((item) => item._id));
        const added = readCached<CustomerHome>(HOME_CACHE_KEY)?.properties.filter((item) => item._id && !oldIds.has(item._id));
        if (added?.length === 1) setSelected(added[0]._id);
      }
      setEditing(null);
    }
  }
  async function finish(result: Promise<boolean>) {
    if (await result) setEditing(null);
  }
  function removeRow<K extends keyof typeof REMOVE_TEXT>(section: K, baseline: CustomerHome[K], item: CustomerHome[K][number], what: string, onRemoved?: () => void) {
    confirmRemove.ask({
      ...REMOVE_TEXT[section](`“${what}”`),
      action: async () => {
        const list = baseline.filter((row) => row !== item) as CustomerHome[K];
        if (await saveSection(section, list, "Removed", baseline)) {
          if (section === "properties") setSelected(null);
          onRemoved?.();
        }
      },
    });
  }
  function assignEquipment(asset: HomeEquipment) {
    if (!home) return;
    const baseline = home.equipment;
    setAssignment({ name: asset.name, subject: { kind: "asset", asset },
      save: (id) => saveSection("equipment", baseline.map((item) => item === asset ? { ...item, propertyId: id } : item), "Assigned", baseline) });
  }
  function assignReminder(entry: MaintenanceReminder | ProHomeReminder) {
    if (!home) return;
    const baseline = home.reminders;
    setProReminderId(null);
    setAssignment({ name: entry.title, subject: { kind: "entry", entry },
      save: "id" in entry ? (id) => assignProperty(entry.id, id)
        : (id) => saveSection("reminders", baseline.map((item) => item === entry ? { ...item, propertyId: id } : item), "Assigned", baseline) });
  }
  function selectProperty(id: string | null) {
    setSelected(id);
    equipmentPage.setPage(1);
    setShowHiddenReminders(false);
  }
  const tabClass = (active: boolean) => cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
    active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary/40");

  return (
    <PortalPage
      eyebrow={(property && labelOf(PROPERTY_TYPES, property.propertyType)) || "My home"}
      title={property ? property.label || propertyName(property) : properties.length || hasUnassigned ? "Unassigned" : "My home"}
      description={property ? propertySummary(property) || undefined : properties.length || hasUnassigned ? "Equipment, warranties and reminders without a confirmed property." : "Details about your home that you keep in one place."}
      actions={
        home ? (
          <div className="flex flex-wrap gap-2">
            {property ? (
              <Button size="sm" variant="outline" onClick={() => editProperty("details", property)}>
                <Pencil className="size-3.5" /> Edit home details
              </Button>
            ) : null}
            <Button size="sm" variant={property ? "outline" : "default"} onClick={() => editProperty("details")}>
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
          {properties.length > 0 && (properties.length > 1 || hasUnassigned || !property) ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Properties">
              {properties.filter((item) => item._id).map((item) => (
                <button
                  key={item._id}
                  type="button"
                  role="tab"
                  aria-selected={item._id === scope}
                  onClick={() => selectProperty(item._id!)}
                  className={tabClass(item._id === scope)}
                >
                  {propertyName(item)}
                </button>
              ))}
              {hasUnassigned || !property ? (
                <button type="button" role="tab" aria-selected={scope === null} onClick={() => selectProperty(null)}
                  className={tabClass(scope === null)}>Unassigned</button>
              ) : null}
            </div>
          ) : null}

          {!property && properties.length ? (
            <p className="rounded-lg border border-input bg-card px-4 py-3 text-sm text-muted-foreground">
              {hasUnassigned ? "Choose “Assign property” on a record to put it under the right home or unit. If records share equipment, assign the equipment first." : "All records have a property."}
            </p>
          ) : !property ? (
            <div className="rounded-xl border border-dashed border-input bg-card px-6 py-10 text-center">
              <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Home className="size-5" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-medium">Add your home</p>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                Save your address, home details and notes for technicians (gate code, pets, shut-offs) so they&apos;re ready when you book.
              </p>
              <Button size="sm" className="mt-4" onClick={() => editProperty("details")}>
                <Plus className="size-3.5" /> Add a property
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card
                title="Home details"
                action={
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => editProperty("details", property)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                      onClick={() => removeRow("properties", home.properties, property, propertyName(property))}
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
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => editProperty("notes", property)}>
                    Edit
                  </Button>
                }
              >
                <HomeLocationMap
                  key={property._id}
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
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => editEquipment()}>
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
                    {equipmentPage.pageItems.map((item, i) => (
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
                          {!scope ? <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" aria-label={`Assign property for ${item.name}`}
                            disabled={saving} onClick={() => assignEquipment(item)}>Assign property</Button> : null}
                          {item._id ? <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" aria-label={`Add reminder for ${item.name}`}
                            onClick={() => editReminder(undefined, item)}><BellPlus className="size-3.5" /> Add reminder</Button> : null}
                          <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${item.name}`} onClick={() => editEquipment(item)}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${item.name}`}
                            disabled={saving}
                            onClick={() => removeRow("equipment", home.equipment, item, item.name)}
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
            propertyId={scope}
            frame={(action, body) => (
              <Card title="Warranties" action={action}>
                {body}
              </Card>
            )}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title="People on your account"
              action={
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => editMember()}>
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
                      <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${member.name}`} onClick={() => editMember(member)}>
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${member.name}`}
                        disabled={saving}
                        onClick={() => removeRow("household", home.household, member, member.name)}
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
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => editReminder()}>
                <Plus className="size-3.5" /> Add reminder
              </Button>
            }
          >
            {reminders.length || proReminders.length ? (
              <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {[...MONTHS, "Unscheduled"].map((month, m) => {
                  const items = reminders.filter((item) => reminderMonth(item) === m);
                  const fromPros = proReminders.filter((item) => reminderMonth(item) === m);
                  if (m === 12 && !items.length && !fromPros.length) return null;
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
                        {items.map((item, i) => (
                          <li key={item._id || i}>
                            <button
                              type="button"
                              onClick={() => editReminder(item)}
                              className="w-full text-left text-xs leading-snug text-foreground hover:text-primary"
                            >
                              {item.title}
                              <span className="block text-muted-foreground">{linkedEquipmentName(home.equipment, item)}</span>
                            </button>
                            {!scope ? <Button size="xs" variant="link" className="h-auto p-0 text-xs" aria-label={`Assign property for ${item.title}`}
                              disabled={saving} onClick={() => assignReminder(item)}>Assign property</Button> : null}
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
                                {item.dueAt ? `${formatShortDate(item.dueAt)} · ` : ""}Added by {item.addedBy.companyName}
                              </span>
                            </button>
                            {!knownProperty(properties, item.propertyId) ? <Button size="xs" variant="link" className="h-auto p-0 text-xs"
                              aria-label={`Assign property for ${item.title}`} disabled={saving} onClick={() => assignReminder(item)}>Assign property</Button> : !scope ? (
                                <span className="block text-xs text-muted-foreground">The equipment and issued property differ. Ask the issuing pro to correct the link.</span>
                              ) : null}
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
          </Card>

          {/* Who can read these details on jobs (Pro / technician / contractor job pages). */}
          <CustomerHomeSharingCard pros={home.pros || []} />
        </div>
      )}

      {editing && (editing.kind === "details" || editing.kind === "notes") ? (
        <PropertyDialog
          key={`${editing.kind}-${editing.initial._id || "new"}`}
          open
          mode={editing.kind}
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.initial}
          saving={saving}
          onSave={(value) => void saveProperty(editing, value)}
        />
      ) : null}
      {editing?.kind === "equipment" ? (
        <EquipmentDialog
          key={`eq-${editing.initial._id || "new"}`}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.initial}
          saving={saving}
          onSave={(value) => void finish(saveSection("equipment", editedRows(editing, value), "Saved", editing.baseline))}
        />
      ) : null}
      {editing?.kind === "member" ? (
        <MemberDialog
          key={`m-${editing.initial._id || "new"}`}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.initial}
          saving={saving}
          onSave={(value) => void finish(saveSection("household", editedRows(editing, value), "Saved", editing.baseline))}
        />
      ) : null}
      {editing?.kind === "reminder" && home ? (
        <ReminderDialog
          key={`r-${editing.initial._id || "new"}`}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.initial}
          equipment={home.equipment.filter((asset) => inProperty(home, asset, knownProperty(properties, editing.initial.propertyId)))}
          saving={saving}
          onSave={(value) => void finish(saveSection("reminders", editedRows(editing, value), "Saved", editing.baseline))}
          onRemove={editing.original ? () => removeRow("reminders", editing.baseline, editing.initial, editing.initial.title, () => setEditing(null)) : undefined}
        />
      ) : null}
      {proReminder ? (
        <ProReminderDialog
          item={proReminder}
          equipment={home?.equipment || []}
          saving={saving}
          onAssign={!knownProperty(properties, proReminder.propertyId) ? () => assignReminder(proReminder) : undefined}
          onClose={() => setProReminderId(null)}
          onHide={() => void setHidden(proReminder.id, !proReminder.hidden).then((done) => done && setProReminderId(null))}
        />
      ) : null}
      {assignment && home ? <AssignPropertyDialog home={home} assignment={assignment} saving={saving} onClose={() => setAssignment(null)} /> : null}
      {confirmRemove.dialog}
    </PortalPage>
  );
}

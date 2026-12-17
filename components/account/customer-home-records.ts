import type { CustomerHome, EquipmentCatalog, HomeEquipment, HomeProperty } from "@/lib/api/customer-portal";
import { customerPaths } from "@/lib/customer-paths";
import { formatShortDate } from "@/lib/format";

type Located = { propertyId?: string | null; equipmentId?: string | null };
export type EquipmentLink = Located & { equipmentName?: string };

export function propertyName(property: HomeProperty) {
  const region = [property.state, property.zip].filter(Boolean).join(" ");
  const address = [property.address, property.unit, property.city, region].filter(Boolean).join(", ");
  return [property.label, address].filter(Boolean).join(" · ") || `Property ${property._id?.slice(-6) || ""}`.trim();
}

export function knownProperty(properties: HomeProperty[], id?: string | null) {
  return properties.find((item) => item._id && item._id === id)?._id ?? null;
}

/** Missing/removed houses and contradictory links never get guessed from an address or tab. */
export function recordProperty(home: CustomerHome, row: Located) {
  const direct = knownProperty(home.properties, row.propertyId);
  if (!direct || !row.equipmentId) return direct;
  const asset = home.equipment.find((item) => item._id === row.equipmentId);
  const linkedProperty = knownProperty(home.properties, asset?.propertyId);
  return linkedProperty && linkedProperty !== direct ? null : direct;
}

/** undefined = all properties (Service history only); null = explicitly unassigned. */
export function inProperty(home: CustomerHome, row: Located, scope: string | null | undefined) {
  return scope === undefined || recordProperty(home, row) === scope;
}

export type ReminderLink = { id: string; source: "customer" | "pro" };

/** Resolve the current record in this account. Old notification links never reopen a deleted or hidden reminder. */
export function reminderFromLink(home: CustomerHome, link?: ReminderLink) {
  if (!link) return undefined;
  return link.source === "pro" ? home.proReminders?.find((row) => row.id === link.id && !row.hidden)
    : home.reminders.find((row) => row._id === link.id);
}

export function linkedEquipmentName(equipment: HomeEquipment[], entry: EquipmentLink) {
  return equipment.find((item) => item._id && item._id === entry.equipmentId)?.name
    || entry.equipmentName || (entry.equipmentId ? `Previously linked equipment (${entry.equipmentId})` : "");
}

export type AssignmentSubject = { kind: "asset"; asset: HomeEquipment } | { kind: "entry"; entry: EquipmentLink & { id?: string } };
export type HomeAssignment = { name: string; subject: AssignmentSubject; save: (propertyId: string) => Promise<boolean> };

/** Choose an existing house without separating an asset from its already-located records. */
export function assignmentChoices(home: CustomerHome, subject: AssignmentSubject) {
  const properties = home.properties.filter((item) => item._id);
  if (!properties.length) return { properties, note: "Add a property in My home first." };
  if (subject.kind === "entry") {
    let entry = subject.entry;
    if (entry.id) {
      const current = [...(home.proWarranties || []), ...(home.proReminders || [])].find((item) => item.id === entry.id);
      if (!current) return { properties: [], note: "This Pro record is no longer available." };
      if (knownProperty(properties, current.propertyId)) return { properties: [], note: "This Pro record has already been assigned." };
      entry = current;
    }
    const asset = home.equipment.find((item) => item._id && item._id === entry.equipmentId);
    if (!asset) return { properties };
    const id = knownProperty(properties, asset.propertyId);
    return {
      properties: properties.filter((item) => item._id === id),
      note: id ? `Uses the same property as ${asset.name}.` : `Assign ${asset.name} in Equipment and systems first.`,
    };
  }
  const linked = [...home.warranties, ...home.reminders, ...(home.proWarranties || []), ...(home.proReminders || [])];
  const ids = new Set(linked.filter((entry) => subject.asset._id && entry.equipmentId === subject.asset._id)
    .map((entry) => knownProperty(properties, entry.propertyId)).filter(Boolean));
  if (ids.size > 1) return { properties: [], note: "Linked records belong to different properties. Review their equipment links before assigning this item." };
  return ids.size
    ? { properties: properties.filter((item) => ids.has(item._id!)), note: "Uses the same property as the records already linked to this equipment." }
    : { properties };
}

/** Pin both the exact record and the full account list *when the form opens*. A later
 * cache refresh must neither retarget an index nor substitute a newer revision token. */
export type HomeForm<T> = { baseline: T[]; original?: T; initial: T };
export function homeForm<T>(baseline: T[], original: T | undefined, blank: T): HomeForm<T> {
  return { baseline, original, initial: original ?? blank };
}
export function editedRows<T>({ baseline, original }: HomeForm<T>, value: T): T[] {
  return original === undefined ? [...baseline, value] : baseline.map((row) => row === original ? value : row);
}

export function equipmentTasks(catalog: EquipmentCatalog | undefined, asset?: HomeEquipment) {
  if (!asset?.catalogItem) return [];
  return catalog?.categories.find((category) => category.key === asset.category)?.items
    .find((item) => item.key === asset.catalogItem)?.tasks || [];
}

export const inputDay = (value?: string | null) => value?.slice(0, 10) || "";
export function reversedPeriod(start?: string | null, end?: string | null) {
  return Boolean(start && end && inputDay(start) > inputDay(end));
}

const DAY = 24 * 60 * 60 * 1000;
/** API date-only fields are also serialized as midnight UTC. The exclusive boundary is the
 * next local midnight, not 24 hours after UTC midnight (or even after local midnight on DST). */
export function warrantyEnd(endsAt?: string | null, now = Date.now()) {
  if (!endsAt) return { label: "No end date", tone: "text-muted-foreground" };
  const day = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z?)?$/.exec(endsAt);
  const end = day ? new Date(+day[1], +day[2] - 1, +day[3] + 1).getTime() : Date.parse(endsAt);
  if (!Number.isFinite(end)) return { label: "End date unavailable", tone: "text-muted-foreground" };
  const label = formatShortDate(day ? inputDay(endsAt) : endsAt);
  if (end <= now) return { label: `Ended ${label}`, tone: "text-destructive" };
  if (end - now < 60 * DAY) return { label: `Ends ${label}`, tone: "text-amber-600 dark:text-amber-400" };
  return { label: `Until ${label}`, tone: "text-foreground" };
}

/** The customer history detail endpoint serves both fixed orders and CRM jobs by ObjectId.
 * A legacy free-text order reference is useful to show, but is not a routable ID. */
export function sourceWork(entry: { orderId?: string | null; jobId?: string | null }) {
  const id = entry.orderId || entry.jobId;
  if (!id) return null;
  const routable = /^[\da-f]{24}$/i.test(id);
  return {
    id,
    label: `${entry.orderId ? "Order" : "Job"} ${routable ? `#${id.slice(-8)}` : id}`,
    href: routable ? customerPaths.historyJob(id) : null,
  };
}

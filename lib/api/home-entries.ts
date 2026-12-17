import { providerCrmApi } from "@/components/api/ApiRoutesFile";
import { deleteData, getData, patchData, postData, putData } from "@/components/api/sliceHttp";

/**
 * Warranties and maintenance reminders a Pro adds to a customer's My home after a job or order.
 * The crew can suggest them with their completion; the Pro confirms or edits them when approving.
 */
export type HomeEntryInput = {
  kind: "warranty" | "reminder";
  /** Warranties only. */
  type?: "labor" | "product";
  title: string;
  notes?: string;
  /** An item from the customer's home, when they share it; otherwise just its name. */
  equipmentId?: string | null;
  equipmentName?: string;
  startsAt?: string | null;
  /** null = no end date. */
  endsAt?: string | null;
  /** Reminders only. */
  dueAt?: string | null;
};
export type HomeEntry = HomeEntryInput & { id: string; invoiceId: string | null };

/** The job or order the entries are for; an invoice page may only know its invoice. */
export type HomeEntryRef = { jobId: string } | { orderId: string } | { invoiceId: string };
export type HomeEntryWork = { jobId: string | null; orderId: string | null };
export type LaborDecision = "issued" | "not_applicable" | null;
export type HomeEntryList = {
  items: HomeEntry[];
  work: HomeEntryWork | null;
  laborDecision: LaborDecision;
  /** Only the first issue of the original invoice for completed work needs a decision. */
  needsLaborDecision: boolean;
  /** open = the work is complete and the invoice isn't paid in full yet (the API enforces it). */
  window: { open: boolean; reason: string | null; message: string };
};

function dataOf<T>(response: unknown): T {
  const root = response as { data?: T } | null;
  return (root?.data !== undefined ? root.data : response) as T;
}

export async function listHomeEntries(ref: HomeEntryRef): Promise<HomeEntryList> {
  return dataOf<HomeEntryList>(await getData(providerCrmApi.homeEntries, { ...ref }, { silent: true, force: true }));
}

export async function createHomeEntry(work: HomeEntryWork, input: HomeEntryInput): Promise<HomeEntry> {
  const link = work.jobId ? { jobId: work.jobId } : { orderId: work.orderId };
  return dataOf<HomeEntry>(await postData(providerCrmApi.homeEntries, { ...input, ...link }, { silent: true }));
}

export async function recordNoLaborWarranty(work: HomeEntryWork): Promise<void> {
  const link = work.jobId ? { jobId: work.jobId } : { orderId: work.orderId };
  await putData(providerCrmApi.laborWarrantyDecision, { ...link, decision: "not_applicable" }, { silent: true });
}

/** The kind can't change once saved, so it isn't sent. */
export async function updateHomeEntry(id: string, input: HomeEntryInput): Promise<HomeEntry> {
  return dataOf<HomeEntry>(await patchData(providerCrmApi.homeEntry(id), { ...input, kind: undefined }, { silent: true }));
}

export async function removeHomeEntry(id: string): Promise<void> {
  await deleteData(providerCrmApi.homeEntry(id), { silent: true });
}

/** Suggestions embedded in a crew completion ([] on older ones). */
export function mapSuggestions(value: unknown): HomeEntryInput[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const row = raw as Record<string, unknown>;
    const text = (key: string) => (row[key] ? String(row[key]) : "");
    const common = {
      title: text("title"),
      notes: text("notes"),
      equipmentId: text("equipmentId") || null,
      equipmentName: text("equipmentName"),
    };
    if (row.kind === "reminder") return { kind: "reminder", ...common, dueAt: text("dueAt") || null };
    // Orders return the stored field name (warrantyType), job requests return `type`.
    const type = (text("type") || text("warrantyType")) === "product" ? "product" : "labor";
    return { kind: "warranty", type, ...common, startsAt: text("startsAt") || null, endsAt: text("endsAt") || null };
  });
}

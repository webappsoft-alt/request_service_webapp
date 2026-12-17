import { deleteData, getData, patchData, postData, putData } from "@/components/api/apiFuntions";
import { homeInfoApi, userApi } from "@/components/api/ApiRoutesFile";
import { homeSectionDelta, writableHomeRow, type HomeRowIdentity } from "@/lib/home-section-delta";

/** Customer portal Phase 2 API (backend: modules/users/customer-portal.js). */

export type TechNotes = {
  access?: string;
  gateCode?: string;
  parking?: string;
  pets?: string;
  shutOffs?: string;
  filterSize?: string;
  other?: string;
};

export type HomeProperty = HomeRowIdentity & {
  label?: string;
  address?: string;
  unit?: string;
  city?: string;
  state?: string;
  zip?: string;
  propertyType?: "" | "house" | "townhome" | "condo" | "apartment" | "mobile" | "other";
  squareFeet?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  yearBuilt?: number | null;
  /** Map pin from the Google address pick; null = the map looks the address up. */
  lat?: number | null;
  lng?: number | null;
  isPrimary?: boolean;
  photoUrl?: string;
  techNotes?: TechNotes;
};

/** What can be picked in My home; managed in the admin Equipment Catalog. "other" is always last. */
export type EquipmentCatalog = {
  categories: { key: string; name: string; items: { key: string; name: string; expectedLifeYears: number | null; tasks?: { key: string; name: string }[] }[] }[];
};
export type HomeEquipment = HomeRowIdentity & {
  propertyId?: string | null;
  name: string;
  /** Catalog category key; "other" when nothing fits. */
  category?: string;
  /** Category name from the API (read only). */
  categoryName?: string;
  /** Catalog item key; "" = the customer typed the name. */
  catalogItem?: string;
  brand?: string;
  model?: string;
  installedYear?: number | null;
  expectedLifeYears?: number | null;
  warrantyUntil?: string | null;
  photoUrl?: string;
  notes?: string;
};

export type HouseholdAccess = "full" | "book_pay" | "book_only" | "contact_only";
export type HouseholdMember = HomeRowIdentity & {
  name: string;
  relationship?: string;
  email?: string;
  phone?: string;
  access?: HouseholdAccess;
};

export type MaintenanceReminder = HomeRowIdentity & {
  propertyId?: string | null;
  equipmentId?: string | null;
  equipmentName?: string;
  taskKey?: string;
  title: string;
  month: number;
  notes?: string;
  enabled?: boolean;
  lastDoneAt?: string | null;
};

export type WarrantyCoverage = "parts" | "labor" | "parts_labor" | "manufacturer" | "home" | "other";
/** What a warranty covers. "both" and "general" are only for older or home-wide ones. */
export type WarrantyType = "labor" | "product" | "both" | "general";
export type HomeWarranty = HomeRowIdentity & {
  propertyId?: string | null;
  equipmentName?: string;
  title: string;
  /** Worked out from coverage by the API (read only). */
  type?: WarrantyType;
  coverage?: WarrantyCoverage;
  providerName?: string;
  equipmentId?: string | null;
  orderId?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  notes?: string;
};

/** Added by a Pro after a job. The customer can hide it, not change it; saving My home never touches it. */
type ProHomeEntry = {
  id: string;
  propertyId?: string | null;
  title: string;
  notes: string;
  equipmentId: string | null;
  equipmentName: string;
  jobId: string | null;
  orderId: string | null;
  addedBy: { id: string | null; companyName: string; slug: string };
  hidden: boolean;
  createdAt?: string;
};
export type ProHomeWarranty = ProHomeEntry & { kind: "warranty"; type: "labor" | "product"; startsAt: string | null; endsAt: string | null };
export type ProHomeReminder = ProHomeEntry & { kind: "reminder"; dueAt: string | null };

export type ProRecord = {
  customerId: string;
  provider: { id: string; companyName: string; slug: string } | null;
  membership: string;
  serviceAddresses: { label: string; address: string; unit: string; city: string; state: string; zip: string; isDefault: boolean }[];
};

export type CustomerHome = {
  homeRevision?: number;
  properties: HomeProperty[];
  equipment: HomeEquipment[];
  household: HouseholdMember[];
  reminders: MaintenanceReminder[];
  warranties: HomeWarranty[];
  proWarranties?: ProHomeWarranty[];
  proReminders?: ProHomeReminder[];
  pros?: ProRecord[];
  updatedAt?: string | null;
};

export type HomeSection = "properties" | "equipment" | "household" | "reminders" | "warranties";

const dataOf = <T,>(body: unknown): T => {
  const root = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return (root.data ?? root) as T;
};

export async function getCustomerHome(): Promise<CustomerHome> {
  return dataOf<CustomerHome>(await getData(userApi.home, undefined, { silent: true, force: true }));
}

export async function getEquipmentCatalog(): Promise<EquipmentCatalog> {
  return dataOf<EquipmentCatalog>(await getData(userApi.equipmentCatalog, undefined, { silent: true, force: true }));
}

export async function saveHomeDelta(section: HomeSection, delta: ReturnType<typeof homeSectionDelta>): Promise<CustomerHome> {
  // An older API won't recognize PATCH. Never let it interpret a delta as a full-list PUT.
  return dataOf<CustomerHome>(await patchData(userApi.home, {
    [section]: delta.rows, baseRows: { [section]: delta.base },
  }, { silent: true }));
}

/** Full replacement for callers with a known snapshot, including when removing the final row. */
export async function saveHomeSections(sections: Partial<Pick<CustomerHome, HomeSection>>, homeRevision?: number): Promise<CustomerHome> {
  const body: Record<string, unknown> = { homeRevision };
  for (const [key, rows] of Object.entries(sections)) if (Array.isArray(rows)) body[key] = rows.map((row) => ({
    ...writableHomeRow(row), revision: row.revision, listRevision: row.listRevision,
  }));
  return dataOf<CustomerHome>(await putData(userApi.home, body, { silent: true }));
}

/** Hide a Pro's warranty or reminder, or show it again. */
export async function setHomeEntryHidden(id: string, hidden: boolean): Promise<ProHomeWarranty | ProHomeReminder> {
  return dataOf<ProHomeWarranty | ProHomeReminder>(await patchData(userApi.homeEntry(id), { hidden }, { silent: true }));
}

export async function assignHomeEntryProperty(id: string, propertyId: string): Promise<ProHomeWarranty | ProHomeReminder> {
  return dataOf<ProHomeWarranty | ProHomeReminder>(await patchData(userApi.homeEntry(id), { propertyId }, { silent: true }));
}

export type DocumentKind = "service_report" | "receipt" | "warranty" | "permit" | "manual" | "photo" | "other";
export type CustomerDocument = {
  _id: string;
  title: string;
  kind: DocumentKind;
  url: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
  orderId?: string;
  notes?: string;
  createdAt?: string;
};

export async function listCustomerDocuments(): Promise<CustomerDocument[]> {
  const data = dataOf<{ items?: CustomerDocument[] }>(await getData(userApi.documents, undefined, { silent: true, force: true }));
  return Array.isArray(data.items) ? data.items : [];
}

export type CustomerDocumentsPage = {
  items: CustomerDocument[];
  /** Documents of each kind across all pages (filter chips). */
  counts: Partial<Record<DocumentKind, number>>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

/** One page of documents (newest first), optionally one kind. */
export async function listCustomerDocumentsPage({ page = 1, limit = 10, kind }: { page?: number; limit?: number; kind?: DocumentKind | "all" } = {}): Promise<CustomerDocumentsPage> {
  const params: Record<string, string | number> = { page, limit };
  if (kind && kind !== "all") params.kind = kind;
  const data = dataOf<Partial<CustomerDocumentsPage>>(await getData(userApi.documents, params, { silent: true, force: true }));
  const pagination = data.pagination || { page, limit, total: 0, totalPages: 1 };
  return {
    items: Array.isArray(data.items) ? data.items : [],
    counts: data.counts && typeof data.counts === "object" ? data.counts : {},
    pagination: {
      page: Number(pagination.page) || page,
      limit: Number(pagination.limit) || limit,
      total: Number(pagination.total) || 0,
      totalPages: Math.max(1, Number(pagination.totalPages) || 1),
    },
  };
}

export async function saveCustomerDocument(input: Omit<CustomerDocument, "_id" | "createdAt">): Promise<CustomerDocument> {
  return dataOf<CustomerDocument>(await postData(userApi.documents, input, { silent: true }));
}

export async function deleteCustomerDocument(id: string) {
  await deleteData(userApi.document(id), { silent: true });
}

export type NotificationChannel = "text" | "email" | "push";
export type ChannelChoice = Partial<Record<NotificationChannel, boolean>>;
export type QuietHours = { enabled: boolean; start: string; end: string; timeZone?: string };
export type CustomerPreferences = {
  contactMethod?: "" | "text" | "email" | "phone";
  language?: "" | "en" | "es";
  visitTimes?: "" | "weekday_mornings" | "weekday_afternoons" | "weekday_evenings" | "weekends" | "any";
  preferredPaymentMethod?: "" | "card" | "ach" | "cash" | "check" | "other";
  financingInterest?: boolean;
  /** Share home details with the pro / assigned crew on jobs (default on). */
  shareHomeWithPros?: boolean;
  /** Pros allowed to see home details on their CRM jobs (orders you booked share already). */
  sharedProviderIds?: string[];
  notifications: {
    push: boolean;
    email: boolean;
    /** Every event with every channel (the customer's choice, else the default). */
    events: Record<string, ChannelChoice>;
    quietHours: QuietHours | null;
  };
  eventKeys?: string[];
  /** Choices that are saved but have nothing sending them yet. */
  eventsNotSentYet?: string[];
  /** false = no notification is texted yet; Text choices are only saved. */
  textAlertsActive?: boolean;
  textQuietHours?: { start: string; end: string };
};
/** Only what is sent changes, down to a single event + channel. */
export type NotificationsUpdate = Partial<{ push: boolean; email: boolean; events: Record<string, ChannelChoice>; quietHours: QuietHours }>;
export type PreferencesUpdate = Partial<
  Omit<CustomerPreferences, "notifications" | "eventKeys" | "eventsNotSentYet" | "textAlertsActive" | "textQuietHours">
> & { notifications?: NotificationsUpdate };

export async function getCustomerPreferences(): Promise<CustomerPreferences> {
  return dataOf<CustomerPreferences>(await getData(userApi.preferences, undefined, { silent: true, force: true }));
}

export async function saveCustomerPreferences(update: PreferencesUpdate): Promise<CustomerPreferences> {
  return dataOf<CustomerPreferences>(await putData(userApi.preferences, update, { silent: true }));
}

export type SignInEvent = { id: string; status: string; device: string; method: string; isNewDevice: boolean; location: string; at: string };

export type SignInPage = { items: SignInEvent[]; page: number; total: number; totalPages: number };

/** One page of sign-ins, newest first (customers and Pros). */
export async function getSignInActivityPage(page: number, limit = 10): Promise<SignInPage> {
  const data = dataOf<{ items?: SignInEvent[]; pagination?: { total?: number; totalPages?: number } }>(
    await getData(userApi.signInActivity, { page, limit }, { silent: true, force: true }),
  );
  return {
    items: Array.isArray(data.items) ? data.items : [],
    page,
    total: Number(data.pagination?.total) || 0,
    totalPages: Math.max(1, Number(data.pagination?.totalPages) || 1),
  };
}

/** Marks this sign-in as in use, with its position when the person shared it (customers and Pros). */
export async function reportLogin(position: { lat: number; lng: number } | Record<string, never> = {}) {
  return dataOf<{ loginId: string | null; needsLocation: boolean }>(await postData(userApi.loginSession, position, { silent: true }));
}

/** Downloads the signed-in customer's or Pro's data as a PDF. */
export async function downloadMyDataPdf() {
  const file = await getData<ArrayBuffer>(
    userApi.exportData,
    { format: "pdf", timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    {
      silent: true,
      force: true,
      config: {
        responseType: "arraybuffer",
        // Errors still come as JSON: decode them, so the usual session and error handling works.
        transformResponse: (data: unknown, headers: unknown, status?: number) => {
          if (!(data instanceof ArrayBuffer) || (status && status < 400)) return data;
          try {
            return JSON.parse(new TextDecoder().decode(data));
          } catch {
            return null;
          }
        },
      },
    },
  );
  const url = URL.createObjectURL(new Blob([file], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `my-data-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** pending → approved (reward added to the credit balance) or rejected. handled = completed. */
export type ReferralStatus = "pending" | "approved" | "handled" | "rejected";

export type CustomerRewards = {
  referralCode: string;
  referredCount: number;
  /** USD for one approved referral; 0 = no reward offered. Added only after an admin approves. */
  rewardAmount?: number;
  /** USD of referral credit. Not taken off invoices: nothing spends it yet. */
  creditBalance?: number;
  referralCounts?: Record<ReferralStatus | "total", number>;
  referrals?: { id: string; name: string; status: ReferralStatus; rewardAmount: number; joinedAt: string | null; creditedAt?: string | null }[];
  memberships: { provider: { id: string; companyName: string; slug: string }; membership: string }[];
};

export async function getCustomerRewards(): Promise<CustomerRewards> {
  return dataOf<CustomerRewards>(await getData(userApi.rewards, undefined, { silent: true, force: true }));
}

export type CloseAccountInfo = {
  /** Signing in within this many days brings a closed account back. */
  restoreDays: number;
  /** false = the account only signs in with Google. */
  needsPassword: boolean;
  /** Pros: open work is on hold this long, then closed. */
  workHoldDays: number | null;
};

export async function getCloseAccountInfo(): Promise<CloseAccountInfo> {
  return dataOf<CloseAccountInfo>(await getData(userApi.closeAccount, undefined, { silent: true, force: true }));
}

/** Customer or Pro closes their own account (kept, and restorable by signing in again). */
export async function closeAccount(input: { password?: string; reason?: string }) {
  return dataOf<{ restoreDays: number; restoreUntil: string | null }>(
    await postData(userApi.closeAccount, { confirm: "CLOSE", ...input }, { silent: true }),
  );
}

/* ───────────── Pro / crew side: read-only home info on an order or job ───────────── */

export type CrewHomeInfo = {
  available: boolean;
  viewer: "provider" | "technician" | "contractor";
  /** Why nothing is shown: no linked account, sharing off / not allowed, or nothing saved yet. */
  reason?: "not_linked" | "not_shared" | "empty";
  matchedAddress?: boolean;
  property?: {
    label: string;
    address: string;
    unit: string;
    city: string;
    state: string;
    zip: string;
    propertyType: string;
    squareFeet: number | null;
    bedrooms: number | null;
    bathrooms: number | null;
    yearBuilt: number | null;
    photoUrl: string;
  } | null;
  techNotes?: Omit<TechNotes, "gateCode">;
  gateCode?: string;
  /** Why a saved gate code is hidden: the job is closed, or the job address isn't the saved home. */
  gateCodeHidden?: "" | "closed" | "address";
  equipment?: {
    id: string;
    name: string;
    category: string;
    categoryName?: string;
    brand: string;
    model: string;
    installedYear: number | null;
    expectedLifeYears: number | null;
    warrantyUntil: string | null;
    /** Labor / product warranties on this item. fromYou = added by the Pro on this job. */
    warranties?: { type: WarrantyType; startsAt: string | null; endsAt: string | null; fromYou: boolean }[];
    photoUrl: string;
    notes: string;
  }[];
  household?: { name: string; relationship: string; access: string }[];
  updatedAt?: string | null;
};

export async function getCrewHomeInfo(kind: "order" | "job", id: string): Promise<CrewHomeInfo> {
  const endpoint = kind === "order" ? homeInfoApi.order(id) : homeInfoApi.job(id);
  return dataOf<CrewHomeInfo>(await getData(endpoint, undefined, { silent: true }));
}

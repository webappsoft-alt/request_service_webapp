import { mapProjectStages } from "@/lib/project-stages";
import { isCustomerAccount, isCustomerOrigin } from "@/lib/data/lead-origins";
import type {
  PortalContractor,
  PortalCustomerCrm,
  CustomerDetailPayload,
  CustomerDossier,
  CustomerDossierJobSummary,
  CustomerTimelineEvent,
  PortalReminder,
  PortalTask,
  PortalVendor,
} from "@/lib/data/crm-people";
import type {
  PortalCalendarEvent,
  PortalEmployee,
  PortalEmployeeActiveAssignments,
  PortalEmployeeAssignmentJob,
  PortalEmployeeAssignmentSchedule,
  PortalEmployeeAssignmentTask,
  PortalEmployeeAttachment,
  PortalEmployeeDetail,
  PortalEmployeeWorkingHours,
  PortalEventKind,
  PortalRequest,
  PortalTimeWindow,
  QuoteAnswer,
} from "@/lib/data/portal";
import type { ChatAttachment, ChatMessage, ChatThread } from "@/lib/booking/chat-store";
import { mapTimeTotals } from "@/lib/time-tracking";
import {
  displayLeadArea,
  displayLeadCustomerName,
  displayLeadEmail,
} from "@/lib/lead-display";
import { splitEstimateNotesAndChangeRequests } from "@/lib/data/estimate-change-requests";
import type {
  ChangeOrder,
  Customer,
  Estimate,
  EstimateActivity,
  EstimateAttachmentItem,
  EstimateChangeRequest,
  EstimateCustomerUpdate,
  EstimateItem,
  EstimateItemType,
  EstimateLog,
  EstimateSiteVisitRecord,
  Invoice,
  InvoiceItem,
  Job,
  JobItem,
  Payment,
  PaymentMethodType,
  PaymentStatus,
  ServiceAddress,
} from "@/lib/types";

type CrmListResponse<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type CrmInboxSummary = {
  newLeads: number;
  unreadChats: number;
  pendingOrders: number;
  pendingEstimates?: number;
  total: number;
  activeLeads?: number;
  convertedLeads?: number;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asArray<T = unknown>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function stringValue(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}

function trimmed(value: unknown, fallback = ""): string {
  return stringValue(value, fallback).trim() || fallback;
}

function numberValue(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function booleanValue(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value === "true") return true;
    if (value === "false") return false;
  }
  return fallback;
}

export function crmIdOf(value: unknown): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  const record = asRecord(value);
  if (!record) return "";

  if (typeof record.$oid === "string" && record.$oid.trim()) {
    return record.$oid.trim();
  }

  for (const key of ["id", "_id", "Id", "ID"] as const) {
    const raw = record[key];
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
    const nested = asRecord(raw);
    if (nested && typeof nested.$oid === "string" && nested.$oid.trim()) {
      return nested.$oid.trim();
    }
  }

  return "";
}

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
/** Timeline / portal event prefixes that sometimes leak into route params. */
const CRM_ID_PREFIX_RE =
  /^(?:inv|invoice|job|est|estimate|pmt|payment|cust|customer|sch|note|task|rem|req|lead)_/i;

/** True when `id` is a strict 24-char Mongo ObjectId string. */
export function isCrmObjectId(id: string | null | undefined): boolean {
  return OBJECT_ID_RE.test(String(id ?? "").trim());
}

/**
 * Normalize a CRM resource id for API calls.
 * Accepts bare ObjectIds and prefixed forms like `inv_<ObjectId>`.
 * Returns null for local/demo ids (e.g. `inv_mufk1sba` from buildInvoice).
 */
export function resolveCrmObjectId(id: string | null | undefined): string | null {
  const raw = String(id ?? "").trim();
  if (!raw) return null;
  if (OBJECT_ID_RE.test(raw)) return raw;
  if (CRM_ID_PREFIX_RE.test(raw)) {
    const stripped = raw.replace(CRM_ID_PREFIX_RE, "");
    if (OBJECT_ID_RE.test(stripped)) return stripped;
  }
  return null;
}

/** True for offline `inv_${Date.now().toString(36)}` keys that are not Mongo-backed. */
export function isLocalInvoicePortalKey(id: string | null | undefined): boolean {
  const raw = String(id ?? "").trim();
  return /^inv_/i.test(raw) && !resolveCrmObjectId(raw);
}

function personDisplayName(value: unknown): string {
  return displayNameFromRecord(value);
}

function toIsoString(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (!trimmedValue) return "";
    const parsed = new Date(trimmedValue);
    return Number.isNaN(parsed.getTime()) ? trimmedValue : parsed.toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
  }
  const record = asRecord(value);
  if (record) {
    return toIsoString(record.$date ?? record.date ?? record.at ?? record.timestamp);
  }
  return "";
}

/** Calendar day key as YYYY-MM-DD (local-safe from ISO timestamps). */
function toDateOnly(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedValue)) return trimmedValue;
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmedValue);
    if (match) return match[1];
  }
  const iso = toIsoString(value);
  if (!iso) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(iso);
  return match?.[1] ?? "";
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => trimmed(item))
    .filter(Boolean);
}

/** Job attachments are string URLs in the API; tolerate object shapes from older payloads. */
function mapJobAttachmentUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return trimmed(item);
      const record = asRecord(item);
      if (!record) return "";
      return trimmed(record.attachment || record.url || record.dataUrl);
    })
    .filter(Boolean);
}

function displayNameFromRecord(value: unknown): string {
  const record = asRecord(value);
  if (!record) return "";
  const companyName = trimmed(record.companyName);
  if (companyName) return companyName;
  const firstName = trimmed(record.firstName);
  const lastName = trimmed(record.lastName);
  const fullName = `${firstName} ${lastName}`.trim();
  return fullName || trimmed(record.displayName) || trimmed(record.name);
}

function firstValue<T>(...values: T[]): T | undefined {
  return values.find((value) => value !== undefined);
}

function mapServiceAddress(value: unknown, fallbackId = ""): ServiceAddress {
  const record = asRecord(value) ?? {};
  const coords = Array.isArray(record.coordinates) ? record.coordinates : null;
  const lng = numberValue(record.longitude ?? record.lng ?? coords?.[0], Number.NaN);
  const lat = numberValue(record.latitude ?? record.lat ?? coords?.[1], Number.NaN);
  const line = trimmed(record.address) || trimmed(record.street);
  return {
    id: crmIdOf(record) || fallbackId || `addr_${Math.random().toString(36).slice(2, 10)}`,
    label: trimmed(record.label) || undefined,
    address: line,
    street: line,
    unit: trimmed(record.unit) || undefined,
    city: trimmed(record.city),
    state: trimmed(record.state),
    zip: trimmed(record.zip),
    country: "US",
    latitude: Number.isFinite(lat) ? lat : null,
    longitude: Number.isFinite(lng) ? lng : null,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

function mapCustomerAddresses(value: unknown): ServiceAddress[] {
  return asArray(value).map((entry, index) => mapServiceAddress(entry, `addr_${index + 1}`));
}

function mapRequestTimeWindow(value: unknown): PortalRequest["preferredTimeWindow"] {
  const raw = trimmed(value).toLowerCase();
  if (raw === "all_day") return "All day";
  if (raw === "afternoon") return "Afternoon";
  if (raw === "morning") return "Morning";
  return trimmed(value);
}

function mapEventTimeWindow(value: unknown): PortalTimeWindow {
  const raw = trimmed(value).toLowerCase();
  if (raw === "morning") return "morning";
  if (raw === "afternoon") return "afternoon";
  return "all_day";
}

function mapEstimateItemType(value: unknown): EstimateItemType {
  const raw = trimmed(value).toLowerCase();
  if (raw === "material" || raw === "materials") return "materials";
  if (raw === "equipment") return "equipment";
  if (raw === "services" || raw === "service") return "labor";
  if (raw === "miscellaneous" || raw === "misc") return "miscellaneous";
  return "labor";
}

function mapInvoiceItemSource(value: unknown, description: string): Invoice["items"][number]["source"] {
  const raw = trimmed(value).toLowerCase();
  if (raw === "discount") return "adjustment";
  if (raw === "fee" && /^change order:/i.test(description)) return "change_order";
  if (raw === "fee") return "adjustment";
  return "estimate";
}

function makeTaskNumber(id: string): string {
  const compact = id.replace(/[^a-z0-9]/gi, "").toUpperCase();
  return `TSK-${compact.slice(-4) || "0001"}`;
}

function makeHref(kind: PortalEventKind, recordId: string): string {
  switch (kind) {
    case "job":
      return `/pro/dashboard/jobs/${recordId}`;
    case "fixed_service":
      return `/pro/dashboard/orders/${recordId}`;
    case "estimate":
      return `/pro/dashboard/estimates/${recordId}`;
    case "request":
      return `/pro/dashboard/requests/${recordId}`;
    case "invoice":
      return `/pro/dashboard/invoices/${recordId}`;
    case "payment":
      return `/pro/dashboard/payments/${recordId}`;
    case "task":
      return `/pro/dashboard/tasks/${recordId}`;
    case "visit":
      return `/pro/dashboard/new-estimate/${recordId}`;
    default: {
      const _never: never = kind;
      return _never;
    }
  }
}

function getListPayload(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  const root = asRecord(response) ?? {};
  if (Array.isArray(root.data)) return root.data;
  if (Array.isArray(root.items)) return root.items;
  const nested = asRecord(root.data);
  if (nested) {
    if (Array.isArray(nested.items)) return nested.items;
    if (Array.isArray(nested.estimates)) return nested.estimates;
    if (Array.isArray(nested.customers)) return nested.customers;
    if (Array.isArray(nested.jobs)) return nested.jobs;
    if (Array.isArray(nested.invoices)) return nested.invoices;
    if (Array.isArray(nested.payments)) return nested.payments;
    if (Array.isArray(nested.tasks)) return nested.tasks;
    if (Array.isArray(nested.reminders)) return nested.reminders;
    if (Array.isArray(nested.requests)) return nested.requests;
    if (Array.isArray(nested.activities)) return nested.activities;
    if (Array.isArray(nested.results)) return nested.results;
    if (Array.isArray(nested.rows)) return nested.rows;
    if (Array.isArray(nested.list)) return nested.list;
  }
  if (Array.isArray(root.estimates)) return root.estimates;
  if (Array.isArray(root.customers)) return root.customers;
  if (Array.isArray(root.jobs)) return root.jobs;
  if (Array.isArray(root.invoices)) return root.invoices;
  if (Array.isArray(root.payments)) return root.payments;
  if (Array.isArray(root.tasks)) return root.tasks;
  if (Array.isArray(root.reminders)) return root.reminders;
  if (Array.isArray(root.requests)) return root.requests;
  if (Array.isArray(root.activities)) return root.activities;
  if (Array.isArray(root.results)) return root.results;
  if (Array.isArray(root.rows)) return root.rows;
  if (Array.isArray(root.list)) return root.list;
  return [];
}

function getEntityPayload(response: unknown): unknown {
  const root = asRecord(response);
  if (!root) return response;
  const data = root.data;
  if (data !== undefined && data !== null) {
    const dataRec = asRecord(data);
    if (dataRec?.estimate !== undefined) return dataRec.estimate;
    if (dataRec?.activity !== undefined) return dataRec.activity;
    if (dataRec?.customer !== undefined) return dataRec.customer;
    if (dataRec?.employee !== undefined) return dataRec.employee;
    if (dataRec?.vendor !== undefined) return dataRec.vendor;
    if (dataRec?.contractor !== undefined) return dataRec.contractor;
    if (dataRec?.job !== undefined) return dataRec.job;
    if (dataRec?.invoice !== undefined) return dataRec.invoice;
    return data;
  }
  if (root.estimate !== undefined) return root.estimate;
  if (root.activity !== undefined) return root.activity;
  if (root.customer !== undefined) return root.customer;
  if (root.job !== undefined) return root.job;
  if (root.invoice !== undefined || root.payments !== undefined) {
    return {
      invoice: root.invoice,
      payments: root.payments,
    };
  }
  return root;
}

function getPagination(response: unknown, count: number) {
  const root = asRecord(response) ?? {};
  const nested = asRecord(root.data) ?? {};
  const pagination = asRecord(root.pagination) ?? asRecord(nested.pagination) ?? root;
  const page = Math.max(1, numberValue(pagination.page, 1));
  const limit = Math.max(1, numberValue(pagination.limit, count || 10));
  const total = Math.max(0, numberValue(pagination.total, numberValue(nested.total, count)));
  const totalPages = Math.max(
    1,
    numberValue(
      pagination.totalPages,
      numberValue(pagination.pages, Math.ceil((total || count || 1) / limit)),
    ),
  );
  return { page, limit, total, totalPages };
}

function populatedCustomer(record: Record<string, unknown>) {
  return (
    asRecord(record.customerId) ??
    asRecord(record.customer) ??
    asRecord(record.customerSnapshot) ??
    asRecord(record.client) ??
    asRecord(record.user)
  );
}

function customerNameParts(record: Record<string, unknown>) {
  const populated = populatedCustomer(record) ?? {};
  const firstName = trimmed(
    firstValue(populated.firstName, record.customerFirstName, record.firstName),
  );
  const lastName = trimmed(
    firstValue(populated.lastName, record.customerLastName, record.lastName),
  );
  const companyName = trimmed(
    firstValue(populated.companyName, record.customerCompanyName, record.companyName),
  );
  const directName = trimmed(
    firstValue(
      record.customerName,
      record.name,
      record.fullName,
      populated.name,
      populated.fullName,
    ),
  );
  const displayName = trimmed(
    firstValue(
      populated.displayName,
      populated.name,
      record.displayName,
      record.customerDisplayName,
    ),
  );
  const name =
    companyName ||
    displayName ||
    `${firstName} ${lastName}`.trim() ||
    displayNameFromRecord(populated) ||
    directName ||
    "";
  return {
    firstName,
    lastName,
    companyName,
    name,
    email: trimmed(
      firstValue(
        populated.email,
        record.customerEmail,
        record.email,
        record.phoneOrEmail,
      ),
    ),
    phone: trimmed(
      firstValue(
        populated.phone,
        record.customerPhone,
        record.phone,
      ),
    ),
  };
}

export function mapPortalCustomerCrm(raw: unknown): PortalCustomerCrm | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const serviceAddresses = mapCustomerAddresses(record.serviceAddresses);
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt) || createdAt;

  return {
    id,
    userId: crmIdOf(record.linkedUserId) || crmIdOf(record.userId) || `user_${id}`,
    firstName: trimmed(record.firstName) || trimmed(record.companyName) || "Customer",
    lastName: trimmed(record.lastName),
    email: trimmed(record.email),
    phone: trimmed(record.phone) || undefined,
    avatarUrl:
      trimmed(record.avatarUrl) ||
      trimmed(record.avatar) ||
      trimmed(asRecord(record.linkedUser)?.avatarUrl) ||
      trimmed(asRecord(record.linkedUser)?.avatar) ||
      undefined,
    addresses: serviceAddresses,
    createdAt,
    updatedAt,
    customerNumber: trimmed(record.customerNumber) || `CUST-${id.slice(-4).toUpperCase()}`,
    entityKind:
      trimmed(record.entityKind) === "company" ? "company" : "individual",
    customerType:
      trimmed(record.customerType) === "commercial"
        ? "commercial"
        : trimmed(record.customerType) === "property_manager"
          ? "property_manager"
          : "residential",
    source:
      trimmed(record.source) === "website" ||
      trimmed(record.source) === "phone" ||
      trimmed(record.source) === "referral" ||
      trimmed(record.source) === "walk_in"
        ? (trimmed(record.source) as PortalCustomerCrm["source"])
        : "external",
    origin: isCustomerOrigin(record.origin) ? record.origin : undefined,
    account: isCustomerAccount(record.account) ? record.account : undefined,
    companyName: trimmed(record.companyName) || undefined,
    altPhone: trimmed(record.altPhone) || undefined,
    doNotCall: booleanValue(record.doNotCall),
    taxCode: trimmed(record.taxCode),
    laborTaxCode: trimmed(record.laborTaxCode || record.taxCode),
    creditLimit: numberValue(record.creditLimit),
    onStop: booleanValue(record.onStop),
    membership:
      trimmed(record.membership) === "standard"
        ? "standard"
        : trimmed(record.membership) === "priority"
          ? "priority"
          : "none",
    preferredEmployeeId: crmIdOf(record.preferredEmployeeId) || undefined,
    tags: toStringArray(record.tags),
    notes: trimmed(record.notes),
    amountOwing: numberValue(record.amountOwing ?? record.balanceDue),
  };
}

function mapDossierJobSummary(raw: unknown): CustomerDossierJobSummary | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  if (!id) return null;
  return {
    id,
    number: trimmed(record.number),
    title: trimmed(record.title),
    status: trimmed(record.status),
  };
}

export function mapCustomerDossier(raw: unknown): CustomerDossier {
  const record = asRecord(raw) ?? {};
  const mapList = (value: unknown) =>
    asArray(value)
      .map(mapDossierJobSummary)
      .filter((item): item is CustomerDossierJobSummary => Boolean(item));
  return {
    balanceDue: numberValue(record.balanceDue),
    totalInvoiced: numberValue(record.totalInvoiced),
    totalPaid: numberValue(record.totalPaid),
    estimatesCount: numberValue(record.estimatesCount),
    jobsCount: numberValue(record.jobsCount),
    invoicesCount: numberValue(record.invoicesCount),
    activeJobs: mapList(record.activeJobs),
    recentEstimates: mapList(record.recentEstimates),
    recentJobs: mapList(record.recentJobs),
    recentInvoices: mapList(record.recentInvoices),
  };
}

/** GET /api/provider/customers/:id — nested customer + dossier. */
export function mapCustomerDetail(response: unknown): CustomerDetailPayload | null {
  const root = asRecord(response) ?? {};
  const data = asRecord(root.data) ?? root;
  const customer = mapPortalCustomerCrm(data.customer ?? data);
  if (!customer) return null;
  const dossier = mapCustomerDossier(data.dossier);
  return {
    customer: {
      ...customer,
      amountOwing: dossier.balanceDue || customer.amountOwing,
    },
    dossier,
  };
}

export function mapCustomerTimelineEvent(raw: unknown): CustomerTimelineEvent | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = trimmed(record.id) || crmIdOf(record);
  if (!id) return null;
  return {
    id,
    type: trimmed(record.type),
    title: trimmed(record.title),
    description: trimmed(record.description),
    status: trimmed(record.status),
    actor: trimmed(record.actor) || "System",
    timestamp: toIsoString(record.timestamp) || toIsoString(record.createdAt),
    data: asRecord(record.data) ?? undefined,
  };
}

export function mapPortalRequest(raw: unknown): PortalRequest | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const customer = customerNameParts(record);
  const category = asRecord(record.categoryId);
  const answers = asArray(record.answers)
    .map((answer, index) => {
      const item = asRecord(answer);
      if (!item) return null;
      const label = trimmed(item.label || item.questionTitle || item.question);
      const value = trimmed(item.value || item.selectedValue || item.answer || item.text);
      return {
        id: trimmed(item.id || item.fieldId) || `ans_${index + 1}`,
        label,
        value,
      } satisfies QuoteAnswer;
    })
    .filter((item): item is QuoteAnswer => Boolean(item?.label && item?.value));

  const photos = toStringArray(record.photos ?? record.photoUrls);
  const chatThread = asRecord(record.chatThread);
  const chatThreadId =
    crmIdOf(record.chatThreadId) || crmIdOf(chatThread?.id) || undefined;
  const unreadMessagesCount = Math.max(
    0,
    numberValue(
      record.unreadMessagesCount ?? chatThread?.unreadForProvider,
      0,
    ),
  );
  const hasActiveChat = Boolean(
    record.hasActiveChat || chatThreadId || chatThread || unreadMessagesCount > 0,
  );

  return {
    id,
    number: trimmed(record.number) || `REQ-${id.slice(-4).toUpperCase()}`,
    customerId: crmIdOf(record.customerId) || undefined,
    customerUserId:
      crmIdOf(record.customerUserId) ||
      crmIdOf(asRecord(record.customerId)?.userId) ||
      undefined,
    providerId: crmIdOf(record.providerId) || undefined,
    categoryId: crmIdOf(record.categoryId) || trimmed(record.categoryId),
    channel: trimmed(record.channel) === "marketplace" ? "marketplace" : "direct",
    source: trimmed(record.source) || "quote_request",
    viewCount: Math.max(1, numberValue(record.viewCount, 1)),
    customerAccount: isCustomerAccount(record.customerAccount) ? record.customerAccount : undefined,
    firstViewedAt: toIsoString(record.firstViewedAt) || null,
    lastInteractionAt:
      toIsoString(record.lastInteractionAt) ||
      toIsoString(record.updatedAt) ||
      toIsoString(record.createdAt),
    chatThreadId,
    unreadMessagesCount,
    hasActiveChat,
    address: trimmed(record.address) || trimmed(record.street) || undefined,
    zip: trimmed(record.zip),
    city: trimmed(record.city),
    state: trimmed(record.state),
    details: trimmed(record.details),
    preferredDate: toIsoString(record.preferredDate) || undefined,
    preferredTimeWindow: mapRequestTimeWindow(record.preferredTimeWindow) || undefined,
    preferredStartTime: trimmed(record.preferredStartTime) || undefined,
    scheduledDate: toIsoString(record.scheduledDate) || undefined,
    photoUrls: photos,
    photos,
    status:
      trimmed(record.status) === "viewed" ||
      trimmed(record.status) === "contacted" ||
      trimmed(record.status) === "scheduled" ||
      trimmed(record.status) === "estimate_sent" ||
      trimmed(record.status) === "accepted" ||
      trimmed(record.status) === "declined" ||
      trimmed(record.status) === "converted_to_estimate" ||
      trimmed(record.status) === "converted_to_job" ||
      trimmed(record.status) === "closed"
        ? (trimmed(record.status) as PortalRequest["status"])
        : "new",
    createdAt: toIsoString(record.createdAt),
    updatedAt: toIsoString(record.updatedAt) || toIsoString(record.createdAt),
    customerName: displayLeadCustomerName(customer.name, customer.email),
    customerEmail: displayLeadEmail(customer.email),
    customerPhone: customer.phone,
    serviceName: trimmed(record.serviceName) || "Service request",
    categoryName: trimmed(category?.name) || trimmed(record.categoryName),
    neighborhood: (() => {
      const area = displayLeadArea({
        neighborhood: trimmed(record.neighborhood),
        city: trimmed(record.city),
        zip: trimmed(record.zip),
        email: customer.email,
      });
      return area.label;
    })(),
    answers: answers.length ? answers : undefined,
  };
}

const EMPLOYEE_WORKING_DAYS: PortalEmployeeWorkingHours["day"][] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

function mapEmployeeWorkingHours(raw: unknown): PortalEmployeeWorkingHours[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .map((entry): PortalEmployeeWorkingHours | null => {
      const record = asRecord(entry);
      if (!record) return null;
      const day = trimmed(record.day).toLowerCase() as PortalEmployeeWorkingHours["day"];
      if (!EMPLOYEE_WORKING_DAYS.includes(day)) return null;
      return {
        day,
        startMinutes: numberValue(record.startMinutes, 480),
        endMinutes: numberValue(record.endMinutes, 1020),
        active: booleanValue(record.active, true),
      };
    })
    .filter((item): item is PortalEmployeeWorkingHours => Boolean(item));
  return items.length ? items : undefined;
}

function mapEmployeeAttachments(raw: unknown): PortalEmployeeAttachment[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .map((entry, index): PortalEmployeeAttachment | null => {
      const record = asRecord(entry);
      if (!record) return null;
      const rawId = record.id ?? record._id;
      const idFromObject =
        rawId && typeof rawId === "object" && typeof (rawId as { toString?: () => string }).toString === "function"
          ? String((rawId as { toString: () => string }).toString()).trim()
          : "";
      const id =
        crmIdOf(record) ||
        (typeof rawId === "string" ? rawId.trim() : "") ||
        (idFromObject && idFromObject !== "[object Object]" ? idFromObject : "") ||
        `att_${index}`;
      const name =
        trimmed(record.name) ||
        trimmed(record.fileName) ||
        trimmed(record.filename) ||
        "Attachment";
      const url =
        trimmed(record.url) ||
        trimmed(record.attachment) ||
        trimmed(record.path) ||
        trimmed(record.fileUrl) ||
        trimmed(record.file) ||
        trimmed(record.dataUrl);
      if (!url) return null;
      return {
        id,
        name,
        url,
        fileType: trimmed(record.fileType) || trimmed(record.mimeType) || undefined,
        sizeBytes: numberValue(record.sizeBytes ?? record.fileSize, 0) || undefined,
        category: trimmed(record.category) || undefined,
        uploadedAt: toIsoString(record.uploadedAt) || undefined,
      };
    })
    .filter((item): item is PortalEmployeeAttachment => Boolean(item));
  return items;
}

export function mapPortalEmployee(raw: unknown): PortalEmployee | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const role =
    trimmed(record.role) === "owner" ||
    trimmed(record.role) === "estimator" ||
    trimmed(record.role) === "dispatcher"
      ? (trimmed(record.role) as PortalEmployee["role"])
      : "technician";

  return {
    id,
    firstName: trimmed(record.firstName) || "Employee",
    lastName: trimmed(record.lastName),
    role,
    email: trimmed(record.email),
    phone: trimmed(record.phone),
    trade: trimmed(record.trade),
    expertise: toStringArray(record.expertise),
    active: booleanValue(record.active, true),
    hourlyRate: numberValue(record.hourlyRate, 0) || undefined,
    overtimeRate: numberValue(record.overtimeRate, 0) || undefined,
    travelRate: numberValue(record.travelRate, 0) || undefined,
    hireDate: toIsoString(record.hireDate) || undefined,
    emergencyName: trimmed(record.emergencyName) || undefined,
    emergencyPhone: trimmed(record.emergencyPhone) || undefined,
    address: (() => {
      const raw = asRecord(record.address);
      if (!raw) return undefined;
      const lat = Number(raw.latitude);
      const lng = Number(raw.longitude);
      return {
        street: trimmed(raw.street),
        city: trimmed(raw.city),
        state: trimmed(raw.state),
        zip: trimmed(raw.zip),
        latitude: raw.latitude == null || !Number.isFinite(lat) ? null : lat,
        longitude: raw.longitude == null || !Number.isFinite(lng) ? null : lng,
      };
    })(),
    workingHours: mapEmployeeWorkingHours(record.workingHours),
    attachments: mapEmployeeAttachments(record.attachments),
    username: trimmed(record.username) || undefined,
    loginEnabled: booleanValue(record.loginEnabled, false),
    timeTotals: mapTimeTotals(record.timeTotals),
  };
}

function mapEmployeeAssignmentJob(raw: unknown): PortalEmployeeAssignmentJob | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  if (!id) return null;
  return {
    id,
    number: trimmed(record.number),
    title: trimmed(record.title),
    status: trimmed(record.status),
  };
}

function mapEmployeeAssignmentTask(raw: unknown): PortalEmployeeAssignmentTask | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  if (!id) return null;
  return {
    id,
    number: trimmed(record.number) || undefined,
    title: trimmed(record.title) || undefined,
    status: trimmed(record.status) || undefined,
    dueAt: toIsoString(record.dueAt) || undefined,
  };
}

function mapEmployeeAssignmentSchedule(raw: unknown): PortalEmployeeAssignmentSchedule | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  if (!id) return null;
  return {
    id,
    title: trimmed(record.title),
    date: toIsoString(record.date) || trimmed(record.date),
    startMinutes: numberValue(record.startMinutes, 0),
    endMinutes: numberValue(record.endMinutes, 0),
    status: trimmed(record.status),
  };
}

export function mapEmployeeActiveAssignments(raw: unknown): PortalEmployeeActiveAssignments {
  const record = asRecord(raw) ?? {};
  return {
    jobs: asArray(record.jobs).map(mapEmployeeAssignmentJob).filter((item): item is PortalEmployeeAssignmentJob => Boolean(item)),
    tasks: asArray(record.tasks).map(mapEmployeeAssignmentTask).filter((item): item is PortalEmployeeAssignmentTask => Boolean(item)),
    schedule: asArray(record.schedule)
      .map(mapEmployeeAssignmentSchedule)
      .filter((item): item is PortalEmployeeAssignmentSchedule => Boolean(item)),
  };
}

/** GET /api/provider/team/:id — nested employee + activeAssignments. */
export function mapEmployeeDetail(response: unknown): PortalEmployeeDetail | null {
  const root = asRecord(response) ?? {};
  const data = asRecord(root.data) ?? root;
  const employeeRaw = data.employee ?? data;
  const employee = mapPortalEmployee(employeeRaw);
  if (!employee) return null;
  return {
    employee,
    activeAssignments: mapEmployeeActiveAssignments(data.activeAssignments),
  };
}

export function mapPortalContractor(raw: unknown): PortalContractor | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const location = asRecord(record.location);
  const coordinates = Array.isArray(location?.coordinates)
    ? location.coordinates
    : null;
  const lng = coordinates && Number.isFinite(Number(coordinates[0])) ? Number(coordinates[0]) : null;
  const lat = coordinates && Number.isFinite(Number(coordinates[1])) ? Number(coordinates[1]) : null;

  return {
    id,
    number: trimmed(record.number) || `CON-${id.slice(-4).toUpperCase()}`,
    firstName: trimmed(record.firstName),
    lastName: trimmed(record.lastName),
    companyName: trimmed(record.companyName) || displayNameFromRecord(record),
    email: trimmed(record.email),
    phone: trimmed(record.phone),
    trade: trimmed(record.trade),
    license: trimmed(record.license),
    city: trimmed(location?.city) || trimmed(record.city),
    state: trimmed(location?.state) || trimmed(record.state),
    street: trimmed(location?.address) || trimmed(record.street) || undefined,
    zip: trimmed(location?.zip) || trimmed(record.zip),
    latitude: lat ?? (record.latitude == null || record.latitude === "" ? null : numberValue(record.latitude)),
    longitude: lng ?? (record.longitude == null || record.longitude === "" ? null : numberValue(record.longitude)),
    status:
      trimmed(record.status) === "inactive" || trimmed(record.status) === "on_stop"
        ? (trimmed(record.status) as PortalContractor["status"])
        : "active",
    hourlyRate: numberValue(record.hourlyRate),
    overtimeRate: numberValue(record.overtimeRate, 0) || undefined,
    travelRate: numberValue(record.travelRate, 0) || undefined,
    payType: trimmed(record.payType) === "fixed" ? "fixed" : "hourly",
    fixedRate: numberValue(record.fixedRate, 0),
    insuranceExpires: toIsoString(record.insuranceExpires),
    workingHours: mapEmployeeWorkingHours(record.workingHours),
    attachments: mapEmployeeAttachments(record.attachments),
    createdAt: toIsoString(record.createdAt),
    hasPortalAccess: Boolean(record.portalEnabled && record.userId),
    username: trimmed(record.username) || undefined,
  };
}

export function mapPortalVendor(raw: unknown): PortalVendor | null {
  const outer = asRecord(raw);
  if (!outer) return null;

  // GET /vendors/:id returns { vendor, stats }; list/update return the vendor doc.
  const nested = asRecord(outer.vendor);
  const record =
    nested && (crmIdOf(nested) || nested.name || nested.vendorName) ? { ...outer, ...nested } : outer;

  const id = crmIdOf(record);
  if (!id) return null;

  const location = asRecord(record.location);
  const coordinates = Array.isArray(location?.coordinates)
    ? location.coordinates
    : null;
  const lng = coordinates && Number.isFinite(Number(coordinates[0])) ? Number(coordinates[0]) : null;
  const lat = coordinates && Number.isFinite(Number(coordinates[1])) ? Number(coordinates[1]) : null;

  return {
    id,
    number: trimmed(record.number) || `VEN-${id.slice(-4).toUpperCase()}`,
    name: trimmed(record.name) || trimmed(record.vendorName) || "Vendor",
    category: trimmed(record.category),
    subcategory: trimmed(record.subcategory ?? record.subCategory),
    contact: trimmed(record.contact) || trimmed(record.contactName),
    notes: trimmed(record.notes ?? record.note ?? record.details),
    email: trimmed(record.email),
    phone: trimmed(record.phone),
    city: trimmed(location?.city) || trimmed(record.city),
    state: trimmed(location?.state) || trimmed(record.state),
    street: trimmed(location?.address) || undefined,
    zip: trimmed(location?.zip) || undefined,
    latitude: lat,
    longitude: lng,
    accountNumber: trimmed(record.accountNumber) || trimmed(record.accountNo),
    taxId: trimmed(record.taxId),
    terms: trimmed(record.terms) || "Net 30",
    balance: numberValue(record.balance),
    totalPurchased: record.totalPurchased === undefined ? undefined : numberValue(record.totalPurchased),
    totalPaid: record.totalPaid === undefined ? undefined : numberValue(record.totalPaid),
    balanceDue: record.balanceDue === undefined ? undefined : numberValue(record.balanceDue),
    status:
      trimmed(record.status) === "inactive" || trimmed(record.status) === "on_stop"
        ? (trimmed(record.status) as PortalVendor["status"])
        : "active",
    inventory: mapVendorInventory(record.inventory),
    purchaseOrders: mapVendorPurchaseOrders(record.purchaseOrders),
    attachments: mapEmployeeAttachments(record.attachments),
    totalSkus: numberValue(record.totalSkus, 0) || undefined,
    inventoryOnHandValue: numberValue(record.inventoryOnHandValue, 0) || undefined,
    createdAt: toIsoString(record.createdAt),
  };
}

function mapVendorInventory(raw: unknown): import("@/lib/data/crm-people").PortalVendorInventoryItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .map((entry) => mapPortalVendorInventoryItem(entry))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  return items.length ? items : undefined;
}

export function mapPortalVendorInventoryItem(
  raw: unknown,
): import("@/lib/data/crm-people").PortalVendorInventoryItem | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  if (!id) return null;
  const onHandCount = numberValue(record.onHandCount ?? record.onHand, 0);
  const reorderPoint = numberValue(record.reorderPoint ?? record.reorderAt, 0);
  const unitCost = numberValue(record.unitCost ?? record.cost, 0);
  const statusRaw = trimmed(record.status);
  const status =
    statusRaw === "out_of_stock" || statusRaw === "low_stock" || statusRaw === "in_stock"
      ? statusRaw
      : onHandCount === 0
        ? "out_of_stock"
        : onHandCount <= reorderPoint
          ? "low_stock"
          : "in_stock";
  return {
    id,
    sku: trimmed(record.sku),
    name: trimmed(record.name) || trimmed(record.item),
    unit: trimmed(record.unit) || "ea",
    onHandCount,
    reorderPoint,
    unitCost,
    location: trimmed(record.location),
    totalValue: numberValue(record.totalValue, onHandCount * unitCost),
    status,
  };
}

function mapVendorPurchaseOrders(
  raw: unknown,
): import("@/lib/data/crm-people").PortalVendorPurchaseOrder[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .map((entry) => mapPortalVendorPurchaseOrder(entry))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  return items.length ? items : undefined;
}

export function mapPortalVendorPurchaseOrder(
  raw: unknown,
): import("@/lib/data/crm-people").PortalVendorPurchaseOrder | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  if (!id) return null;
  const statusRaw = trimmed(record.status);
  const status =
    statusRaw === "draft" ||
    statusRaw === "issued" ||
    statusRaw === "partially_received" ||
    statusRaw === "received" ||
    statusRaw === "cancelled"
      ? statusRaw
      : "issued";
  return {
    id,
    poNumber: trimmed(record.poNumber) || trimmed(record.number) || `PO-${id.slice(-4)}`,
    amount: numberValue(record.amount),
    description: trimmed(record.description) || trimmed(record.whatWasOrdered),
    jobId: (() => {
      const rawJob = record.jobId;
      if (!rawJob) return undefined;
      if (typeof rawJob === "string") return trimmed(rawJob) || undefined;
      return crmIdOf(rawJob) || undefined;
    })(),
    status,
    issuedAt: toIsoString(record.issuedAt) || undefined,
    receivedAt: toIsoString(record.receivedAt) || undefined,
    notes: trimmed(record.notes) || undefined,
  };
}

function coerceImageUrl(src: unknown): string {
  if (typeof src === "string") return src.trim();
  if (src && typeof src === "object") {
    const record = src as Record<string, unknown>;
    return String(
      record.url || record.attachment || record.src || record.image || record.path || "",
    ).trim();
  }
  return "";
}

function normalizeMaterialImages(value: unknown): string[] {
  return asArray(value).map(coerceImageUrl).filter(Boolean);
}

function mapEstimateItems(estimateId: string, value: unknown): EstimateItem[] {
  return asArray(value)
    .map((entry, index) => {
      const record = asRecord(entry);
      if (!record) return null;
      const type = mapEstimateItemType(record.kind ?? record.type);
      const images = normalizeMaterialImages(record.images);
      const section = trimmed(record.section);
      return {
        id: crmIdOf(record) || `${estimateId}_item_${index + 1}`,
        estimateId,
        type,
        description: trimmed(record.description),
        quantity: Math.max(0, numberValue(record.quantity, 1)),
        unit: trimmed(record.unit) || (type === "labor" ? "hr" : "ea"),
        unitPrice: numberValue(record.unitPrice),
        taxRate: numberValue(record.taxRate, 0),
        discount: numberValue(record.discount, 0),
        total: numberValue(record.total),
        ...(type !== "labor" ? { images } : {}),
        ...(section ? { section } : {}),
        ...(record.unitCost != null && Number.isFinite(Number(record.unitCost)) ? { unitCost: Number(record.unitCost) } : {}),
        ...(record.profitPercent != null && Number.isFinite(Number(record.profitPercent))
          ? { profitPercent: Number(record.profitPercent) }
          : {}),
        // Cost provenance (Home Depot lookup / typed) — kept so a reload shows where the cost came from.
        ...(["homedepot", "manual", "template", "ai"].includes(String(record.costSource))
          ? { costSource: record.costSource as NonNullable<EstimateItem["costSource"]> }
          : {}),
        ...(trimmed(record.costSku) ? { costSku: trimmed(record.costSku) } : {}),
        ...(trimmed(record.costZip) ? { costZip: trimmed(record.costZip) } : {}),
        ...(typeof record.costFetchedAt === "string" && record.costFetchedAt ? { costFetchedAt: record.costFetchedAt } : {}),
        ...(record.optional === true
          ? { optional: true as boolean, ...(trimmed(record.optionGroup) ? { optionGroup: trimmed(record.optionGroup) } : {}) }
          : {}),
      } satisfies EstimateItem;
    })
    .filter((item): item is EstimateItem => Boolean(item));
}

export function mapEstimateSiteVisit(value: unknown): EstimateSiteVisitRecord | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const photos = asArray(record.photos)
    .map((entry, index) => {
      const photo = asRecord(entry);
      if (!photo) return null;
      const url = trimmed(photo.url) || trimmed(photo.dataUrl);
      if (!url) return null;
      return {
        id: trimmed(photo.id) || `photo_${index + 1}`,
        name: trimmed(photo.name) || `Photo ${index + 1}`,
        type: trimmed(photo.type) || "image/jpeg",
        size: numberValue(photo.size),
        url,
        addedAt: trimmed(photo.addedAt) || toIsoString(photo.addedAt),
        actor: trimmed(photo.actor) || undefined,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const hasText = [
    record.employeeId,
    record.technician,
    record.visitedAt,
    record.accessNotes,
    record.findings,
    record.recommendations,
    record.measurements,
    record.label,
    record.scheduledAt,
    record.id,
  ].some((item) => trimmed(item));
  const detailsPending =
    record.detailsPending === true ||
    record.detailsPending === "true" ||
    record.detailsPending === 1
      ? true
      : record.detailsPending === false ||
          record.detailsPending === "false" ||
          record.detailsPending === 0
        ? false
        : undefined;
  if (!hasText && !photos.length && !detailsPending) return undefined;
  return {
    id: trimmed(record.id) || undefined,
    employeeId: trimmed(record.employeeId) || undefined,
    technician: trimmed(record.technician) || undefined,
    visitedAt: trimmed(record.visitedAt) || undefined,
    accessNotes: trimmed(record.accessNotes) || undefined,
    findings: trimmed(record.findings) || undefined,
    recommendations: trimmed(record.recommendations) || undefined,
    measurements: trimmed(record.measurements) || undefined,
    label: trimmed(record.label) || undefined,
    scheduledAt: trimmed(record.scheduledAt) || toIsoString(record.scheduledAt) || undefined,
    createdAt: trimmed(record.createdAt) || toIsoString(record.createdAt) || undefined,
    detailsPending,
    photos,
  };
}

function mapApprovalSignature(value: unknown): Estimate["signature"] | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const signedAt = toIsoString(record.signedAt);
  const signedBy = trimmed(record.signedBy);
  const imageBase64 =
    trimmed(record.signatureImageBase64) ||
    trimmed(record.imageBase64) ||
    trimmed(record.dataUrl) ||
    trimmed(record.signature) ||
    undefined;
  if (!signedAt && !signedBy && !imageBase64) return undefined;
  return {
    signedBy: signedBy || "",
    signedAt: signedAt || new Date().toISOString(),
    ipAddress: trimmed(record.ipAddress) || undefined,
    imageBase64,
  };
}

function mapEstimateAttachments(value: unknown): EstimateAttachmentItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index) => {
      if (typeof item === "string" && item.trim()) {
        const url = item.trim();
        const name = url.split("/").pop() || `Attachment ${index + 1}`;
        return { name, attachment: url };
      }
      const record = asRecord(item);
      if (!record) return null;
      const url = trimmed(record.attachment || record.url || record.dataUrl);
      if (!url) return null;
      const name = trimmed(record.name) || url.split("/").pop() || `Attachment ${index + 1}`;
      return { name, attachment: url };
    })
    .filter((entry): entry is EstimateAttachmentItem => Boolean(entry));
}

export function mapEstimate(raw: unknown): Estimate | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const customerId = crmIdOf(record.customerId);
  const addressSource =
    asRecord(asRecord(record.customerSnapshot)?.address) ??
    asRecord(record.propertyAddress) ??
    asRecord(record.address) ??
    {};
  const address = mapServiceAddress(addressSource, `addr_${id}`);
  const changeRequestSplit = splitEstimateNotesAndChangeRequests(
    trimmed(record.notes),
    asArray(record.changeRequests)
      .map((entry, idx) => mapEstimateChangeRequest(entry, idx))
      .filter((item): item is EstimateChangeRequest => Boolean(item)),
  );

  return {
    id,
    number: trimmed(record.number) || `EST-${id.slice(-4).toUpperCase()}`,
    title: trimmed(record.title) || undefined,
    providerId: crmIdOf(record.providerId),
    customerId,
    customerName:
      customerNameParts(record).name ||
      personDisplayName(record.customerSnapshot) ||
      personDisplayName(record.customerId) ||
      trimmed(record.customerName) ||
      undefined,
    customerPhone: customerNameParts(record).phone || undefined,
    customerEmail: customerNameParts(record).email || undefined,
    requestId: crmIdOf(record.requestId) || undefined,
    jobId: crmIdOf(record.jobId) || undefined,
    invoiceId: crmIdOf(record.invoiceId) || undefined,
    serviceId: crmIdOf(record.serviceId) || undefined,
    propertyAddress: address,
    status:
      trimmed(record.status) === "site_visit" ||
      trimmed(record.status) === "inspected" ||
      trimmed(record.status) === "scheduled" ||
      trimmed(record.status) === "finalized" ||
      trimmed(record.status) === "sent" ||
      trimmed(record.status) === "accepted" ||
      trimmed(record.status) === "rejected" ||
      trimmed(record.status) === "expired" ||
      trimmed(record.status) === "changes_requested" ||
      trimmed(record.status) === "converted_to_job"
        ? (trimmed(record.status) as Estimate["status"])
        : "draft",
    issuedAt: toIsoString(record.issuedAt) || toIsoString(record.createdAt),
    expiresAt: toIsoString(record.expiresAt) || undefined,
    notes: changeRequestSplit.notes || undefined,
    terms: trimmed(record.terms) || undefined,
    subtotal: numberValue(record.subtotal),
    discount: numberValue(record.discount),
    tax: numberValue(record.tax),
    total: numberValue(record.total),
    items: mapEstimateItems(id, record.items),
    attachments: mapEstimateAttachments(record.attachments),
    siteVisit: mapEstimateSiteVisit(record.siteVisit),
    siteVisits: asArray(record.siteVisits)
      .map((entry) => mapEstimateSiteVisit(entry))
      .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    scheduledDate: toIsoString(record.scheduledDate) || undefined,
    stages: mapProjectStages(record.stages),
    signature: mapApprovalSignature(record.approval ?? record.signature),
    companySignature: mapApprovalSignature(
      record.companySignature ?? record.providerSignature ?? record.companyApproval,
    ),
    shareToken: trimmed(record.shareToken || record.token || record.share_token) || undefined,
    shareUrl: trimmed(record.shareUrl || record.customerUrl || record.publicUrl) || undefined,
    type: trimmed(record.type) || undefined,
    source: trimmed(record.source) || undefined,
    isArchived: record.isArchived !== undefined || record.isArchieved !== undefined
      ? Boolean(record.isArchived ?? record.isArchieved)
      : undefined,
    isArchieved: record.isArchived !== undefined || record.isArchieved !== undefined
      ? Boolean(record.isArchived ?? record.isArchieved)
      : undefined,
    logs: asArray(record.logs)
      .map((entry, idx) => mapEstimateLog(entry, idx))
      .filter((item): item is EstimateLog => Boolean(item)),
    activities: asArray(record.activities)
      .map(mapEstimateActivity)
      .filter((item): item is EstimateActivity => Boolean(item)),
    changeRequests: changeRequestSplit.changeRequests,
    customerUpdates: asArray(record.customerUpdates)
      .map((entry, idx) => mapEstimateCustomerUpdate(entry, idx))
      .filter((item): item is EstimateCustomerUpdate => Boolean(item)),
    createdAt: toIsoString(record.createdAt),
    updatedAt: toIsoString(record.updatedAt) || toIsoString(record.createdAt),
  };
}

export function mapEstimateChangeRequest(
  raw: unknown,
  index: number,
): EstimateChangeRequest | null {
  const record = asRecord(raw);
  if (!record) return null;
  const reason = trimmed(record.reason || record.message || record.details);
  if (!reason) return null;
  return {
    id: crmIdOf(record) || `change_request_${index + 1}`,
    reason,
    at:
      toIsoString(record.at || record.timestamp || record.createdAt) ||
      new Date().toISOString(),
    addressedAt: toIsoString(record.addressedAt) || null,
  };
}

export function mapEstimateCustomerUpdate(
  raw: unknown,
  index: number,
): EstimateCustomerUpdate | null {
  const record = asRecord(raw);
  if (!record) return null;
  const summary = trimmed(record.summary || record.title || record.details);
  if (!summary) return null;
  return {
    id: crmIdOf(record) || `customer_update_${index + 1}`,
    summary,
    details: trimmed(record.details || record.description) || undefined,
    totalBefore:
      record.totalBefore == null || record.totalBefore === ""
        ? null
        : numberValue(record.totalBefore),
    totalAfter:
      record.totalAfter == null || record.totalAfter === ""
        ? null
        : numberValue(record.totalAfter),
    at:
      toIsoString(record.at || record.timestamp || record.createdAt) ||
      new Date().toISOString(),
  };
}

export function mapEstimateLog(raw: unknown, index: number): EstimateLog | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record) || `log_${index + 1}`;
  return {
    id,
    actor:
      displayNameFromRecord(record.actor ?? record.user ?? record.createdBy) ||
      trimmed(record.actor) ||
      "System",
    action: trimmed(record.action || record.title || "Estimate updated"),
    details: trimmed(record.details || record.detail || record.notes) || undefined,
    timestamp: toIsoString(record.timestamp || record.at || record.createdAt || record.date) || new Date().toISOString(),
  };
}

export function mapEstimateActivity(raw: unknown): EstimateActivity | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id =
    crmIdOf(record) ||
    `activity_${trimmed(record.title) || "item"}_${toIsoString(record.timestamp ?? record.createdAt ?? record.at) || "na"}`;

  return {
    id,
    estimateId: crmIdOf(record.estimateId) || undefined,
    title: trimmed(record.title) || "Activity",
    description: stringValue(record.description ?? record.html ?? record.note ?? record.detail ?? ""),
    actor:
      displayNameFromRecord(record.actor ?? record.user ?? record.createdBy ?? record.author) ||
      trimmed(record.actor) ||
      trimmed(record.actorName) ||
      "Desk",
    createdAt: toIsoString(record.timestamp ?? record.createdAt ?? record.at ?? record.date) || new Date().toISOString(),
    updatedAt: toIsoString(record.updatedAt) || undefined,
  };
}

function mapJobItemSource(value: unknown): JobItem["source"] {
  return trimmed(value).toLowerCase() === "change_order" ? "change_order" : "estimate";
}

function mapJobItems(jobId: string, value: unknown): JobItem[] {
  return asArray(value)
    .map((entry, index) => {
      const record = asRecord(entry);
      if (!record) return null;
      const mappedType = mapEstimateItemType(record.kind);
      const kind: JobItem["kind"] =
        mappedType === "labor"
          ? "labor"
          : mappedType === "equipment"
            ? "equipment"
            : "materials";
      const images = asArray(record.images)
        .map((src) => trimmed(src))
        .filter(Boolean);
      const section = trimmed(record.section);
      const item: JobItem = {
        id: crmIdOf(record) || `${jobId}_item_${index + 1}`,
        jobId,
        source: mapJobItemSource(record.source),
        description: trimmed(record.description),
        quantity: Math.max(0, numberValue(record.quantity, 1)),
        unit: trimmed(record.unit) || (kind === "labor" ? "hr" : "ea"),
        unitPrice: numberValue(record.unitPrice),
        total: numberValue(record.total),
        kind,
        ...(kind === "materials" && images.length ? { images } : {}),
        ...(section ? { section } : {}),
      };
      return item;
    })
    .filter((item): item is JobItem => Boolean(item));
}

function mapChangeOrderStatus(raw: unknown): ChangeOrder["status"] {
  const status = trimmed(raw).toLowerCase();
  switch (status) {
    case "draft":
      return "draft";
    case "approved":
      return "approved";
    case "rejected":
      return "rejected";
    case "cancelled":
    case "canceled":
      return "cancelled";
    case "pending":
    case "pending_approval":
    default:
      return "pending_approval";
  }
}

function mapChangeOrderItems(
  jobId: string,
  coId: string,
  value: unknown,
  fallbackTitle: string,
  fallbackAmount: number,
): JobItem[] {
  const rows = asArray(value);
  if (rows.length === 0) {
    return [
      {
        id: `${coId}_item`,
        jobId,
        source: "change_order",
        description: fallbackTitle,
        quantity: 1,
        unit: "ea",
        unitPrice: fallbackAmount,
        total: fallbackAmount,
        kind: "materials",
      },
    ];
  }
  return rows
    .map<JobItem | null>((entry, index) => {
      const record = asRecord(entry);
      if (!record) return null;
      const id = crmIdOf(record) || `${coId}_item_${index + 1}`;
      const quantity = numberValue(record.quantity, 1) || 1;
      const unitPrice = numberValue(record.unitPrice);
      const total =
        numberValue(record.total) ||
        Math.round(quantity * unitPrice * 100) / 100;
      const kindRaw = trimmed(record.kind).toLowerCase();
      const kind =
        kindRaw === "labor"
          ? ("labor" as const)
          : kindRaw === "equipment"
            ? ("equipment" as const)
            : ("materials" as const);
      return {
        id,
        jobId,
        source: "change_order",
        description: trimmed(record.description) || fallbackTitle,
        quantity,
        unit: trimmed(record.unit) || "ea",
        unitPrice,
        total,
        kind,
        ...(trimmed(record.section) ? { section: trimmed(record.section) } : {}),
      };
    })
    .filter((item): item is JobItem => item !== null);
}

function mapChangeOrders(jobId: string, value: unknown): ChangeOrder[] {
  return asArray(value)
    .map<ChangeOrder | null>((entry, index) => {
      const record = asRecord(entry);
      if (!record) return null;
      const id = crmIdOf(record) || `${jobId}_co_${index + 1}`;
      const amount = numberValue(record.amount ?? record.total);
      const title = trimmed(record.title) || "Change order";
      const description = trimmed(record.description);
      const number =
        trimmed(record.number) || `CO-${String(index + 1).padStart(3, "0")}`;
      return {
        id,
        jobId,
        number,
        title,
        description: description || title,
        status: mapChangeOrderStatus(record.status),
        items: mapChangeOrderItems(jobId, id, record.items, title, amount),
        total: amount,
        customerNotes: trimmed(record.customerNotes) || undefined,
        internalNotes: trimmed(record.internalNotes) || undefined,
        customerNote: trimmed(record.customerNote) || undefined,
        attachments: asArray(record.attachments)
          .map((url) => trimmed(url))
          .filter(Boolean),
        estimateId: trimmed(record.estimateId) || undefined,
        invoiceId: trimmed(record.invoiceId) || undefined,
        billingInvoiceId: crmIdOf(record.billingInvoiceId) || undefined,
        billingInvoiceNumber: trimmed(record.billingInvoiceNumber) || undefined,
        approvedBy: trimmed(record.approvedBy) || undefined,
        approvedAt: record.approvedAt
          ? toIsoString(record.approvedAt)
          : undefined,
        rejectedBy: trimmed(record.rejectedBy) || undefined,
        rejectedAt: record.rejectedAt
          ? toIsoString(record.rejectedAt)
          : undefined,
        sentAt: record.sentAt ? toIsoString(record.sentAt) : undefined,
        requestedBy: (() => {
          const by = asRecord(record.requestedBy);
          const type = trimmed(by?.participantType);
          return type === "contractor" || type === "technician"
            ? { participantType: type, name: trimmed(by?.name) }
            : undefined;
        })(),
        fieldAcceptance: (() => {
          const acc = asRecord(record.fieldAcceptance);
          const status = trimmed(acc?.status);
          return status === "pending" || status === "accepted"
            ? {
                status,
                acceptedAt: acc?.acceptedAt ? toIsoString(acc.acceptedAt) : undefined,
                acceptedBy: trimmed(acc?.acceptedBy) || undefined,
              }
            : undefined;
        })(),
        createdAt: toIsoString(record.requestedAt ?? record.createdAt),
        updatedAt: toIsoString(
          record.approvedAt ??
            record.rejectedAt ??
            record.updatedAt ??
            record.requestedAt,
        ),
      } satisfies ChangeOrder;
    })
    .filter((item): item is ChangeOrder => item !== null);
}

function mapAssignedName(value: unknown): string {
  if (Array.isArray(value)) {
    const first = value[0];
    const firstName = displayNameFromRecord(first);
    if (firstName) return firstName;
    return trimmed(first);
  }
  return displayNameFromRecord(value) || trimmed(value);
}

function mapAssignedEmployeeId(value: unknown): string {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const id = crmIdOf(entry);
      if (id) return id;
    }
    return "";
  }
  return crmIdOf(value);
}

/** Contractors on a job, joined with their per-job terms (contractorAssignments). */
function mapJobContractors(record: Record<string, unknown>): NonNullable<Job["crewContractors"]> {
  const terms = new Map(
    asArray(record.contractorAssignments)
      .map((entry) => asRecord(entry))
      .filter((entry): entry is Record<string, unknown> => Boolean(entry))
      .map((entry) => [crmIdOf(entry.contractorId), entry] as const),
  );
  return asArray(record.assignedContractors)
    .map((entry) => {
      const contractorId = crmIdOf(entry);
      if (!contractorId) return null;
      const person = asRecord(entry) || {};
      const term = terms.get(contractorId) || {};
      const payType: "hourly" | "fixed" =
        trimmed(term.payType) === "fixed" || (!term.payType && trimmed(person.payType) === "fixed") ? "fixed" : "hourly";
      return {
        contractorId,
        name: displayNameFromRecord(person) || "Contractor",
        trade: trimmed(person.trade) || undefined,
        hasPortalAccess: Boolean(person.portalEnabled && person.userId),
        title: trimmed(term.title),
        instructions: trimmed(term.instructions),
        startAt: trimmed(term.startAt) || null,
        endAt: trimmed(term.endAt) || null,
        payType,
        payRate: numberValue(term.payRate, 0),
        estimatedHours: numberValue(term.estimatedHours, 0),
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
}

export function mapJob(raw: unknown): Job | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const locationRecord = asRecord(record.location);
  const snapshotAddress = asRecord(asRecord(record.customerSnapshot)?.address);
  const fallbackAddress = asRecord(record.address);
  const locationHasAddress = Boolean(
    locationRecord &&
      (trimmed(locationRecord.address) ||
        trimmed(locationRecord.street) ||
        trimmed(locationRecord.city) ||
        trimmed(locationRecord.state) ||
        trimmed(locationRecord.zip)),
  );
  const addressSource =
    (locationHasAddress ? locationRecord : null) ??
    snapshotAddress ??
    fallbackAddress ??
    {};

  const address = mapServiceAddress(addressSource, `addr_${id}`);
  // Fill blanks from customer snapshot when location only has partial fields (e.g. city, no state).
  if (snapshotAddress) {
    if (!address.state) address.state = trimmed(snapshotAddress.state);
    if (!address.zip) address.zip = trimmed(snapshotAddress.zip);
    if (!address.city) address.city = trimmed(snapshotAddress.city);
    if (!address.address && !address.street) {
      const line =
        trimmed(snapshotAddress.address) || trimmed(snapshotAddress.street);
      if (line) {
        address.address = line;
        address.street = line;
      }
    }
  }

  return {
    id,
    number: trimmed(record.number) || `JOB-${id.slice(-4).toUpperCase()}`,
    title: trimmed(record.title) || undefined,
    providerId: crmIdOf(record.providerId),
    customerId:
      crmIdOf(record.customerId) ||
      crmIdOf(asRecord(record.customerSnapshot)?.id) ||
      crmIdOf(asRecord(record.customer)?.id),
    estimateId: crmIdOf(record.estimateId),
    serviceId: crmIdOf(record.serviceId) || undefined,
    address,
    // Technician only — contractors are shown from crewContractors, never as the assigned technician.
    assignedTo:
      mapAssignedName(record.assignedEmployees) ||
      trimmed(record.assignedTo) ||
      undefined,
    // Technicians only — contractors live in crewContractors (an id here would be sent back as an employee).
    assignedEmployeeId: mapAssignedEmployeeId(record.assignedEmployees) || undefined,
    assignedEmployeeIds: asArray(record.assignedEmployees).map((entry) => crmIdOf(entry)).filter(Boolean),
    assignedEmployeeNames: Object.fromEntries(
      asArray(record.assignedEmployees)
        .map((entry) => [crmIdOf(entry), displayNameFromRecord(entry)] as const)
        .filter(([id, name]) => Boolean(id && name)),
    ),
    // Trade per technician for the crew cards (populated crew carries it).
    assignedEmployeeTrades: Object.fromEntries(
      asArray(record.assignedEmployees)
        .map((entry) => [crmIdOf(entry), typeof entry === "object" && entry ? String((entry as { trade?: unknown }).trade || "").trim() : ""] as const)
        .filter(([id, trade]) => Boolean(id && trade)),
    ),
    crewContractors: mapJobContractors(record),
    scheduledAt: toIsoString(record.scheduledAt) || undefined,
    dueAt: toIsoString(record.dueAt) || undefined,
    status:
      trimmed(record.status) === "scheduled" ||
      trimmed(record.status) === "dispatched" ||
      trimmed(record.status) === "en_route" ||
      trimmed(record.status) === "on_site" ||
      trimmed(record.status) === "in_progress" ||
      trimmed(record.status) === "on_hold" ||
      trimmed(record.status) === "waiting_parts" ||
      trimmed(record.status) === "needs_return" ||
      trimmed(record.status) === "completed" ||
      trimmed(record.status) === "invoiced" ||
      trimmed(record.status) === "paid" ||
      trimmed(record.status) === "cancelled"
        ? (trimmed(record.status) as Job["status"])
        : "unscheduled",
    notes: trimmed(record.notes) || undefined,
    items: mapJobItems(id, record.items),
    changeOrders: mapChangeOrders(id, record.changeOrders),
    attachments: mapJobAttachmentUrls(record.attachments),
    invoiceId: crmIdOf(record.invoiceId) || undefined,
    isArchived:
      record.isArchived !== undefined
        ? Boolean(record.isArchived)
        : undefined,
    activities: asArray(record.activities)
      .map((entry) => {
        const mapped = mapEstimateActivity(entry);
        if (!mapped) return null;
        return { ...mapped, jobId: id };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    createdAt: toIsoString(record.createdAt),
    updatedAt: toIsoString(record.updatedAt) || toIsoString(record.createdAt),
  };
}

function mapInvoiceItems(invoiceId: string, value: unknown): InvoiceItem[] {
  return asArray(value)
    .map((entry, index): InvoiceItem | null => {
      const record = asRecord(entry);
      if (!record) return null;
      const description = trimmed(record.description);
      const images = asArray(record.images)
        .map((src) => trimmed(src))
        .filter(Boolean);
      const mappedType = mapEstimateItemType(record.kind);
      const kind: InvoiceItem["kind"] =
        mappedType === "labor"
          ? "labor"
          : mappedType === "equipment"
            ? "equipment"
            : "materials";
      const section = trimmed(record.section);
      return {
        id: crmIdOf(record) || `${invoiceId}_item_${index + 1}`,
        invoiceId,
        source: mapInvoiceItemSource(record.kind ?? record.source, description),
        description,
        quantity: Math.max(0, numberValue(record.quantity, 1)),
        unit: trimmed(record.unit) || (kind === "labor" ? "hr" : "ea"),
        unitPrice: numberValue(record.unitPrice),
        total: numberValue(record.total),
        kind,
        ...(kind === "materials" && images.length ? { images } : {}),
        ...(section ? { section } : {}),
      };
    })
    .filter((item): item is InvoiceItem => item != null);
}

export function mapInvoice(raw: unknown): Invoice | null {
  const record = asRecord(raw);
  if (!record) return null;

  // Always use Mongo ObjectId for portal routes — local `inv_${Date.now()}` keys
  // are not reliable for GET /invoices/:id (clientId may be missing or stale).
  const id = crmIdOf(record);
  if (!id) return null;

  const customer = customerNameParts(record);
  const addressSource =
    asRecord(asRecord(record.customerSnapshot)?.address) ??
    asRecord(record.address) ??
    asRecord(record.serviceAddress) ??
    asRecord(record.propertyAddress) ??
    asRecord(asRecord(record.customer)?.address) ??
    {};
  const address = Object.keys(addressSource).length ? mapServiceAddress(addressSource, `addr_${id}`) : undefined;

  return {
    id,
    number: trimmed(record.number) || `INV-${id.slice(-4).toUpperCase()}`,
    providerId: crmIdOf(record.providerId),
    customerId: crmIdOf(record.customerId),
    customerName: customer.name || undefined,
    customerPhone: customer.phone || undefined,
    customerEmail: customer.email || undefined,
    jobId: crmIdOf(record.jobId) || undefined,
    estimateId: crmIdOf(record.estimateId) || undefined,
    invoiceType:
      trimmed(record.invoiceType) === "change_order" ? "change_order" : "standard",
    changeOrderId: crmIdOf(record.changeOrderId) || undefined,
    changeOrderNumber: trimmed(record.changeOrderNumber) || undefined,
    changeOrderTitle: trimmed(record.changeOrderTitle) || undefined,
    isWarrantyVisit: record.isWarrantyVisit === true,
    status:
      trimmed(record.status) === "sent" ||
      trimmed(record.status) === "partially_paid" ||
      trimmed(record.status) === "paid" ||
      trimmed(record.status) === "overdue" ||
      trimmed(record.status) === "cancelled"
        ? (trimmed(record.status) as Invoice["status"])
        : "draft",
    issuedAt: toIsoString(record.issuedAt) || toIsoString(record.createdAt),
    dueAt: toIsoString(record.dueAt) || undefined,
    subtotal: numberValue(record.subtotal),
    discount: numberValue(record.discount),
    tax: numberValue(record.tax),
    total: numberValue(record.total),
    amountPaid: numberValue(record.amountPaid),
    balanceDue: numberValue(record.balanceDue, Math.max(0, numberValue(record.total) - numberValue(record.amountPaid))),
    awaitingConfirmation: numberValue(record.awaitingConfirmation) || undefined,
    items: mapInvoiceItems(id, record.items),
    address,
    notes: trimmed(record.notes) || undefined,
    terms: trimmed(record.terms) || undefined,
    isArchived: Boolean(record.isArchived ?? record.isArchieved),
    attachments: mapEstimateAttachments(record.attachments),
    createdAt: toIsoString(record.createdAt),
    updatedAt: toIsoString(record.updatedAt) || toIsoString(record.createdAt),
  };
}

export function mapPayment(raw: unknown): Payment | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id =
    crmIdOf(record) ||
    (record.paymentNumber ? `pay_synth_${record.paymentNumber}` : "") ||
    `pay_${Math.random().toString(36).slice(2, 9)}`;

  const methodRaw = trimmed(record.method);
  const method: PaymentMethodType =
    methodRaw === "card" || methodRaw === "ach" || methodRaw === "cash" ? methodRaw : "check";
  const statusRaw = trimmed(record.status);
  const status: PaymentStatus =
    statusRaw === "pending" ||
    statusRaw === "processing" ||
    statusRaw === "failed" ||
    statusRaw === "refunded"
      ? statusRaw
      : "succeeded";

  const invoiceRec = asRecord(record.invoiceId);
  const customerRec = asRecord(record.customerId);
  const invoiceId = invoiceRec ? crmIdOf(invoiceRec) : crmIdOf(record.invoiceId);
  const customerId = customerRec
    ? crmIdOf(customerRec)
    : crmIdOf(record.customerId) || undefined;
  const customerParts = customerNameParts(record);
  const customerName =
    customerParts.name ||
    (customerRec
      ? trimmed(customerRec.companyName) ||
        `${trimmed(customerRec.firstName)} ${trimmed(customerRec.lastName)}`.trim() ||
        trimmed(customerRec.email)
      : "") ||
    trimmed(record.customerName) ||
    undefined;
  const explicitNumber = trimmed(record.number) || trimmed(record.paymentNumber);
  const number =
    explicitNumber && !/^[a-f0-9]{24}$/i.test(explicitNumber)
      ? explicitNumber.startsWith("PMT-")
        ? explicitNumber
        : explicitNumber
      : `PMT-${id.slice(-6).toUpperCase()}`;

  return {
    id,
    number,
    invoiceId,
    scheduleId: crmIdOf(record.scheduleId) || undefined,
    amount: numberValue(record.amount),
    method,
    status,
    proofUrl: trimmed(record.proofUrl) || undefined,
    paidAt: toIsoString(record.paidAt) || undefined,
    dueAt: toIsoString(record.dueAt) || toIsoString(record.paidAt) || undefined,
    createdAt: toIsoString(record.createdAt) || toIsoString(record.paidAt),
    isArchived: Boolean(record.isArchived),
    customerId,
    customerName: customerName || undefined,
    customerPhone:
      customerParts.phone ||
      (customerRec ? trimmed(customerRec.phone) : "") ||
      undefined,
    customerEmail:
      customerParts.email ||
      (customerRec ? trimmed(customerRec.email) : "") ||
      undefined,
    invoiceNumber: invoiceRec ? trimmed(invoiceRec.number) || undefined : undefined,
    jobId: invoiceRec ? crmIdOf(invoiceRec.jobId) || undefined : undefined,
    notes: trimmed(record.notes) || undefined,
    transactionReference: trimmed(record.transactionReference) || undefined,
    recordedBy: trimmed(record.recordedBy) === "customer" ? "customer" : "provider",
    recordedByName: trimmed(record.recordedByName) || undefined,
    // Customer entries without a review yet are pending; Pro-recorded payments are confirmed.
    confirmationStatus:
      trimmed(record.confirmationStatus) === "rejected"
        ? "rejected"
        : trimmed(record.confirmationStatus) === "confirmed" || trimmed(record.recordedBy) !== "customer"
          ? "confirmed"
          : "pending",
  };
}

function extractPersonName(raw: unknown): string {
  if (!raw) return "";
  // Unpopulated ObjectId strings are not display names.
  if (typeof raw === "string") {
    const value = raw.trim();
    if (!value) return "";
    if (/^[0-9a-fA-F]{24}$/.test(value)) return "";
    return value;
  }
  const rec = asRecord(raw);
  if (!rec) return "";
  const name =
    trimmed(rec.name) ||
    trimmed(rec.displayName) ||
    trimmed(rec.fullName) ||
    trimmed(rec.companyName);
  if (name) return name;
  const firstName = trimmed(rec.firstName);
  const lastName = trimmed(rec.lastName);
  const combined = `${firstName} ${lastName}`.trim();
  if (combined) return combined;
  return "";
}

export function mapPortalTask(raw: unknown): PortalTask | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const assignedEmployeeName =
    extractPersonName(record.assignedEmployeeId) ||
    extractPersonName(record.assignedEmployee) ||
    extractPersonName(record.employee) ||
    trimmed(record.assignedEmployeeName) ||
    trimmed(record.employeeName);
  const assignedContractorName =
    extractPersonName(record.assignedContractorId) ||
    extractPersonName(record.assignedContractor) ||
    extractPersonName(record.contractor) ||
    trimmed(record.assignedContractorName) ||
    trimmed(record.contractorName);
  const assignedVendorName =
    extractPersonName(record.assignedVendorId) ||
    extractPersonName(record.assignedVendor) ||
    extractPersonName(record.vendor) ||
    trimmed(record.assignedVendorName) ||
    trimmed(record.vendorName);

  const jobObj = asRecord(record.job) ?? asRecord(record.jobId);
  const estimateObj = asRecord(record.estimate) ?? asRecord(record.estimateId);
  const requestObj = asRecord(record.request) ?? asRecord(record.requestId);

  const customerObj =
    asRecord(record.customer) ??
    asRecord(record.customerId) ??
    asRecord(record.customerSnapshot) ??
    asRecord(record.client) ??
    asRecord(record.user) ??
    asRecord(jobObj?.customer) ??
    asRecord(jobObj?.customerId) ??
    asRecord(jobObj?.customerSnapshot) ??
    asRecord(estimateObj?.customer) ??
    asRecord(estimateObj?.customerId) ??
    asRecord(estimateObj?.customerSnapshot) ??
    asRecord(requestObj?.customer) ??
    asRecord(requestObj?.customerId) ??
    asRecord(requestObj?.customerSnapshot);

  const customerId =
    crmIdOf(record.customerId) ||
    crmIdOf(record.customer) ||
    crmIdOf(record.client) ||
    crmIdOf(record.user) ||
    crmIdOf(asRecord(record.customerSnapshot)?._id || asRecord(record.customerSnapshot)?.id) ||
    (record.subjectKind === "customer" ? crmIdOf(record.subjectId) : undefined) ||
    crmIdOf(jobObj?.customerId) ||
    crmIdOf(estimateObj?.customerId) ||
    crmIdOf(requestObj?.customerId);

  const customerName =
    extractPersonName(customerObj) ||
    extractPersonName(record.customerId) ||
    extractPersonName(record.customer) ||
    extractPersonName(record.customerSnapshot) ||
    extractPersonName(record.client) ||
    extractPersonName(record.user) ||
    trimmed(record.customerName) ||
    trimmed(jobObj?.customerName) ||
    trimmed(estimateObj?.customerName) ||
    trimmed(requestObj?.customerName) ||
    (record.subjectKind === "customer"
      ? extractPersonName(record.subject) || trimmed(record.subjectName)
      : "") ||
    undefined;

  return {
    id,
    number: trimmed(record.number) || makeTaskNumber(id),
    title: trimmed(record.title) || "Task",
    note: trimmed(record.note) || trimmed(record.notes) || trimmed(record.description),
    jobId: crmIdOf(record.jobId) || (record.subjectKind === "job" ? crmIdOf(record.subjectId) : undefined) || undefined,
    customerId: customerId || undefined,
    customerName: customerName || undefined,
    subjectKind: trimmed(record.subjectKind) as PortalTask["subjectKind"],
    subjectId: crmIdOf(record.subjectId) || undefined,
    assignedEmployeeId: crmIdOf(record.assignedEmployeeId) || crmIdOf(record.employeeId) || undefined,
    assignedEmployeeName: assignedEmployeeName || undefined,
    assignedContractorId: crmIdOf(record.assignedContractorId) || crmIdOf(record.contractorId) || undefined,
    assignedContractorName: assignedContractorName || undefined,
    assignedVendorId: crmIdOf(record.assignedVendorId) || crmIdOf(record.vendorId) || undefined,
    assignedVendorName: assignedVendorName || undefined,
    priority:
      trimmed(record.priority) === "low" ||
      trimmed(record.priority) === "high" ||
      trimmed(record.priority) === "urgent"
        ? (trimmed(record.priority) as PortalTask["priority"])
        : "normal",
    status:
      trimmed(record.status) === "in_progress" ||
      trimmed(record.status) === "blocked" ||
      trimmed(record.status) === "done"
        ? (trimmed(record.status) as PortalTask["status"])
        : "open",
    dueAt: toIsoString(record.dueAt) || toIsoString(record.dueDate) || toIsoString(record.date) || toIsoString(record.createdAt),
    dueTime: trimmed(record.dueTime) || undefined,
    createdAt: toIsoString(record.createdAt),
  };
}

export function mapPortalReminder(raw: unknown): PortalReminder | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const assignedEmployeeName =
    extractPersonName(record.assignedEmployeeId) ||
    extractPersonName(record.assignedEmployee) ||
    extractPersonName(record.employee) ||
    trimmed(record.assignedEmployeeName) ||
    trimmed(record.employeeName);
  const assignedContractorName =
    extractPersonName(record.assignedContractorId) ||
    extractPersonName(record.assignedContractor) ||
    extractPersonName(record.contractor) ||
    trimmed(record.assignedContractorName) ||
    trimmed(record.contractorName);
  const assignedVendorName =
    extractPersonName(record.assignedVendorId) ||
    extractPersonName(record.assignedVendor) ||
    extractPersonName(record.vendor) ||
    trimmed(record.assignedVendorName) ||
    trimmed(record.vendorName);

  const customerObj =
    asRecord(record.customer) ??
    asRecord(record.customerId) ??
    asRecord(record.customerSnapshot) ??
    asRecord(record.client) ??
    asRecord(record.user);

  const customerId =
    crmIdOf(record.customerId) ||
    crmIdOf(record.customer) ||
    crmIdOf(record.client) ||
    crmIdOf(record.user) ||
    crmIdOf(asRecord(record.customerSnapshot)?._id || asRecord(record.customerSnapshot)?.id) ||
    (record.subjectKind === "customer" ? crmIdOf(record.subjectId) : undefined);

  const customerName =
    extractPersonName(customerObj) ||
    extractPersonName(record.customerId) ||
    extractPersonName(record.customer) ||
    extractPersonName(record.customerSnapshot) ||
    extractPersonName(record.client) ||
    extractPersonName(record.user) ||
    trimmed(record.customerName) ||
    (record.subjectKind === "customer"
      ? extractPersonName(record.subject) || trimmed(record.subjectName)
      : "") ||
    undefined;

  return {
    id,
    customerId: customerId || undefined,
    customerName: customerName || undefined,
    subjectKind: trimmed(record.subjectKind) as PortalReminder["subjectKind"],
    subjectId: crmIdOf(record.subjectId) || undefined,
    subjectLabel: trimmed(record.subjectLabel) || undefined,
    title: trimmed(record.title) || "Reminder",
    note: trimmed(record.note) || trimmed(record.notes) || trimmed(record.description),
    dueAt: toIsoString(record.dueAt) || toIsoString(record.dueDate) || toIsoString(record.date) || toIsoString(record.createdAt),
    assignedEmployeeId: crmIdOf(record.assignedEmployeeId) || crmIdOf(record.employeeId) || undefined,
    assignedEmployeeName: assignedEmployeeName || undefined,
    assignedContractorId: crmIdOf(record.assignedContractorId) || crmIdOf(record.contractorId) || undefined,
    assignedContractorName: assignedContractorName || undefined,
    assignedVendorId: crmIdOf(record.assignedVendorId) || crmIdOf(record.vendorId) || undefined,
    assignedVendorName: assignedVendorName || undefined,
    status: trimmed(record.status) === "done" ? "done" : "open",
    isArchived: Boolean(record.isArchived ?? record.isArchieved),
    createdAt: toIsoString(record.createdAt),
  };
}

export function mapChatAttachment(raw: unknown, index: number): ChatAttachment | null {
  const record = asRecord(raw);
  if (!record) return null;
  const url = trimmed(record.url);
  if (!url) return null;
  return {
    id: trimmed(record.id) || `att_${index + 1}`,
    name: trimmed(record.name) || `Attachment ${index + 1}`,
    url,
    type: trimmed(record.type) || "application/octet-stream",
  };
}

export function mapChatMessage(raw: unknown): ChatMessage | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = crmIdOf(record);
  const rawStatus = trimmed(record.status);
  const status =
    rawStatus === "pending" ||
    rawStatus === "sent" ||
    rawStatus === "delivered" ||
    rawStatus === "read" ||
    rawStatus === "failed"
      ? rawStatus
      : undefined;
  return {
    id: id || `msg_${Math.random().toString(36).slice(2, 10)}`,
    from:
      trimmed(record.from) === "customer"
        ? "customer"
        : trimmed(record.from) === "admin"
          ? "admin"
          : "provider",
    text: trimmed(record.text),
    at: toIsoString(record.at) || toIsoString(record.createdAt),
    attachments: asArray(record.attachments)
      .map((entry, index) => mapChatAttachment(entry, index))
      .filter((item): item is ChatAttachment => Boolean(item)),
    status,
    isRead: booleanValue(record.isRead, Boolean(record.readAt)),
    readAt: toIsoString(record.readAt) || undefined,
    deliveredAt: toIsoString(record.deliveredAt) || undefined,
  };
}

export function mapChatThread(raw: unknown): ChatThread | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  if (!id) return null;

  const cust = asRecord(record.customerId);
  const customerAvatar =
    trimmed(record.customerAvatar) ||
    trimmed(cust?.avatarUrl) ||
    trimmed(cust?.avatar) ||
    undefined;

  const prov = asRecord(record.providerId);
  const providerName =
    trimmed(record.providerName) ||
    trimmed(prov?.companyName) ||
    trimmed(prov?.name) ||
    trimmed(prov?.businessName) ||
    undefined;
  const providerAvatar =
    trimmed(record.providerAvatar) ||
    trimmed(prov?.avatarUrl) ||
    trimmed(prov?.avatar) ||
    trimmed(prov?.logo) ||
    undefined;
  const providerPhone =
    trimmed(record.providerPhone) ||
    trimmed(prov?.phone) ||
    undefined;
  const providerSlug =
    trimmed(record.providerSlug) ||
    trimmed(prov?.slug) ||
    undefined;

  return {
    id,
    providerId: crmIdOf(record.providerId),
    providerUserId:
      crmIdOf(record.providerUserId) ||
      crmIdOf(prov?.userId) ||
      undefined,
    providerName,
    providerAvatar,
    providerPhone,
    providerSlug,
    customerId: crmIdOf(record.customerId) || undefined,
    customerUserId: crmIdOf(record.customerUserId) || undefined,
    customerName: trimmed(record.customerName) || trimmed(cust?.name) || "Customer",
    customerEmail: trimmed(record.customerEmail) || trimmed(cust?.email),
    customerPhone: trimmed(record.customerPhone) || trimmed(cust?.phone) || undefined,
    customerAvatar,
    requestId: crmIdOf(record.requestId) || undefined,
    requestMeta: asRecord(record.requestMeta)
      ? {
          id: crmIdOf(asRecord(record.requestMeta)?.id) || undefined,
          number: trimmed(asRecord(record.requestMeta)?.number) || undefined,
          serviceName:
            trimmed(asRecord(record.requestMeta)?.serviceName) || undefined,
          status: trimmed(asRecord(record.requestMeta)?.status) || undefined,
          source: trimmed(asRecord(record.requestMeta)?.source) || undefined,
        }
      : undefined,
    unreadForProvider: Math.max(0, numberValue(record.unreadForProvider)),
    unreadForCustomer: Math.max(0, numberValue(record.unreadForCustomer)),
    unreadForAdmin: Math.max(0, numberValue(record.unreadForAdmin)),
    isOnline: booleanValue(
      record.isOnline ??
        asRecord(asRecord(record.presence)?.provider)?.isOnline ??
        asRecord(asRecord(record.presence)?.customer)?.isOnline ??
        record.supportOnline,
      false,
    ),
    presence: asRecord(record.presence)
      ? {
          customer: {
            isOnline: Boolean(asRecord(asRecord(record.presence)?.customer)?.isOnline),
            lastSeen: toIsoString(asRecord(asRecord(record.presence)?.customer)?.lastSeen) || undefined,
          },
          provider: {
            isOnline: Boolean(asRecord(asRecord(record.presence)?.provider)?.isOnline),
            lastSeen: toIsoString(asRecord(asRecord(record.presence)?.provider)?.lastSeen) || undefined,
          },
        }
      : undefined,
    lastSeen: toIsoString(record.lastSeen) || undefined,
    lastActiveAt: toIsoString(record.lastActiveAt) || undefined,
    messages: asArray(record.messages)
      .map(mapChatMessage)
      .filter((item): item is ChatMessage => Boolean(item)),
    updatedAt: toIsoString(record.updatedAt) || toIsoString(record.createdAt),
  };
}

/** Stable thread id for customer/provider ↔ admin DM in message lists. */
export const ADMIN_DIRECT_THREAD_ID = "admin-direct";

/**
 * Map AdminDirectChat payload into a ChatThread shape for portal/customer UIs.
 * Peer messages (`from: user`) become customer or provider based on viewer role.
 */
export function mapAdminDirectChat(
  raw: unknown,
  viewer: "customer" | "provider",
): ChatThread | null {
  const record = asRecord(raw);
  if (!record) return null;

  const unreadPeer = Math.max(0, numberValue(record.unreadForPeer));
  const peerFrom: ChatMessage["from"] =
    viewer === "provider" ? "provider" : "customer";

  const messages = asArray(record.messages)
    .map((entry) => {
      const msgRecord = asRecord(entry);
      if (!msgRecord) return null;
      const fromRaw = trimmed(msgRecord.from);
      const normalizedFrom: ChatMessage["from"] =
        fromRaw === "admin" ? "admin" : fromRaw === "user" ? peerFrom : peerFrom;
      const mapped = mapChatMessage({ ...msgRecord, from: normalizedFrom });
      return mapped;
    })
    .filter((item): item is ChatMessage => Boolean(item));

  const lastAt =
    toIsoString(record.lastMessageAt) ||
    messages.at(-1)?.at ||
    toIsoString(record.updatedAt) ||
    new Date().toISOString();

  return {
    id: ADMIN_DIRECT_THREAD_ID,
    providerId: viewer === "customer" ? "platform-support" : "",
    providerName: viewer === "customer" ? "Platform Support" : undefined,
    customerName: viewer === "provider" ? "Platform Support" : "You",
    customerEmail: "",
    unreadForProvider: viewer === "provider" ? unreadPeer : 0,
    unreadForCustomer: viewer === "customer" ? unreadPeer : 0,
    unreadForAdmin: Math.max(0, numberValue(record.unreadForAdmin)),
    isOnline: Boolean(record.supportOnline ?? record.isOnline),
    messages,
    updatedAt: lastAt,
  };
}

export function mapScheduleEvent(raw: unknown): PortalCalendarEvent | null {
  const record = asRecord(raw);
  if (!record) return null;

  const id = crmIdOf(record);
  const kindRaw = trimmed(record.kind).toLowerCase();
  const jobObj = asRecord(record.job);
  const estimateObj = asRecord(record.estimate);
  const requestObj = asRecord(record.request);
  const invoiceObj = asRecord(record.invoice);
  const taskObj = asRecord(record.task);

  const hasFixedIndicator =
    Boolean(record.serviceId) ||
    Boolean(record.fixedServiceId) ||
    Boolean(record.isFixedService) ||
    Boolean(requestObj?.serviceId) ||
    Boolean(requestObj?.fixedServiceId) ||
    Boolean(requestObj?.isFixedService) ||
    trimmed(record.source) === "fixed_service_view" ||
    trimmed(record.source) === "order" ||
    trimmed(requestObj?.source) === "fixed_service_view" ||
    trimmed(requestObj?.source) === "order" ||
    String(record.title || "").toLowerCase().includes("fixed") ||
    String(record.detail || "").toLowerCase().includes("fixed");

  const kind: PortalEventKind =
    kindRaw === "estimate" ||
    kindRaw === "invoice" ||
    kindRaw === "payment" ||
    kindRaw === "task" ||
    kindRaw === "visit"
      ? (kindRaw as PortalEventKind)
      : kindRaw === "request"
        ? (hasFixedIndicator ? "fixed_service" : "request")
        : kindRaw === "fixed_service" || kindRaw === "service" || kindRaw === "order" || hasFixedIndicator
          ? "fixed_service"
          : "job";
  const recordId = crmIdOf(record.recordId);
  const dueDate = toDateOnly(record.dueDate || record.dueAt) || undefined;
  const employeeObj = asRecord(record.employee) ?? asRecord(record.employeeId);
  const contractorObj = asRecord(record.contractor) ?? asRecord(record.contractorId);

  const customerObj =
    asRecord(record.customer) ??
    asRecord(record.customerId) ??
    asRecord(record.customerSnapshot) ??
    asRecord(record.client) ??
    asRecord(record.user) ??
    asRecord(jobObj?.customer) ??
    asRecord(jobObj?.customerId) ??
    asRecord(jobObj?.customerSnapshot) ??
    asRecord(estimateObj?.customer) ??
    asRecord(estimateObj?.customerId) ??
    asRecord(estimateObj?.customerSnapshot) ??
    asRecord(requestObj?.customer) ??
    asRecord(requestObj?.customerId) ??
    asRecord(requestObj?.customerSnapshot) ??
    asRecord(invoiceObj?.customer) ??
    asRecord(invoiceObj?.customerId) ??
    asRecord(invoiceObj?.customerSnapshot) ??
    asRecord(taskObj?.customer) ??
    asRecord(taskObj?.customerId) ??
    asRecord(taskObj?.customerSnapshot);

  const employeeNameFromObj = employeeObj
    ? trimmed(employeeObj.name) || `${trimmed(employeeObj.firstName)} ${trimmed(employeeObj.lastName)}`.trim()
    : "";
  const contractorNameFromObj = contractorObj
    ? trimmed(contractorObj.companyName) ||
      trimmed(contractorObj.name) ||
      `${trimmed(contractorObj.firstName)} ${trimmed(contractorObj.lastName)}`.trim()
    : "";
  const customerNameFromObj = customerObj
    ? trimmed(customerObj.displayName) ||
      trimmed(customerObj.name) ||
      trimmed(customerObj.companyName) ||
      `${trimmed(customerObj.firstName)} ${trimmed(customerObj.lastName)}`.trim()
    : "";

  const technicianName =
    employeeNameFromObj ||
    contractorNameFromObj ||
    trimmed(record.technicianName) ||
    trimmed(record.employeeName) ||
    trimmed(record.contractorName) ||
    undefined;

  const customerName =
    customerNameFromObj ||
    trimmed(record.customerName) ||
    trimmed(jobObj?.customerName) ||
    trimmed(estimateObj?.customerName) ||
    trimmed(requestObj?.customerName) ||
    trimmed(invoiceObj?.customerName) ||
    trimmed(taskObj?.customerName) ||
    undefined;

  const notes =
    trimmed(record.notes) ||
    trimmed(record.description) ||
    trimmed(record.instructions) ||
    trimmed(record.instruction) ||
    trimmed(jobObj?.notes) ||
    trimmed(jobObj?.description) ||
    trimmed(estimateObj?.notes) ||
    trimmed(estimateObj?.description) ||
    trimmed(requestObj?.notes) ||
    trimmed(requestObj?.description) ||
    trimmed(invoiceObj?.notes) ||
    trimmed(taskObj?.notes) ||
    trimmed(record.jobNotes) ||
    trimmed(record.estimateNotes) ||
    trimmed(record.requestNotes) ||
    undefined;

  // ── Site / service address ───────────────────────────────────────────────
  // Try top-level address fields, then nested job/estimate location objects
  const addrSource =
    asRecord(record.address) ??
    asRecord(record.location) ??
    asRecord(record.serviceAddress) ??
    asRecord(jobObj?.address) ??
    asRecord(jobObj?.location) ??
    asRecord(estimateObj?.address) ??
    asRecord(estimateObj?.location) ??
    asRecord(requestObj?.address) ??
    asRecord(requestObj?.location) ??
    asRecord(invoiceObj?.address) ??
    asRecord(taskObj?.location) ??
    asRecord(taskObj?.address) ??
    null;

  let serviceAddress: string | undefined;
  if (addrSource) {
    const street = trimmed(addrSource.address) || trimmed(addrSource.street);
    const city = trimmed(addrSource.city);
    const state = trimmed(addrSource.state);
    const zip = trimmed(addrSource.zip);
    const parts = [street, city && state ? `${city}, ${state}` : city || state, zip].filter(Boolean);
    serviceAddress = parts.length ? parts.join(" ") : undefined;
  }
  // Fallback: plain string address fields
  if (!serviceAddress) {
    serviceAddress =
      trimmed(record.serviceAddress) ||
      trimmed(record.address) ||
      trimmed(record.location) ||
      trimmed(jobObj?.serviceAddress) ||
      trimmed(estimateObj?.serviceAddress) ||
      trimmed(invoiceObj?.serviceAddress) ||
      trimmed(invoiceObj?.address) ||
      trimmed(taskObj?.location) ||
      trimmed(taskObj?.address) ||
      undefined;
  }

  // ── Price ────────────────────────────────────────────────────────────────
  const rawPrice =
    record.totalAmount ?? record.total ?? record.price ?? record.amount ??
    record.totalPrice ?? record.grandTotal ??
    jobObj?.totalAmount ?? jobObj?.total ?? jobObj?.price ??
    estimateObj?.totalAmount ?? estimateObj?.total ?? estimateObj?.price ??
    invoiceObj?.totalAmount ?? invoiceObj?.total ?? invoiceObj?.price ?? invoiceObj?.balance;

  let price: string | undefined;
  if (rawPrice != null) {
    const num = Number(rawPrice);
    if (!Number.isNaN(num) && num > 0) {
      price = `$${num.toFixed(2)}`;
    }
  }

  // ── Category ─────────────────────────────────────────────────────────────
  const category =
    trimmed(record.category) ||
    trimmed(record.serviceCategory) ||
    trimmed(record.serviceName) ||
    trimmed(record.serviceType) ||
    trimmed(jobObj?.category) ||
    trimmed(jobObj?.serviceCategory) ||
    trimmed(jobObj?.serviceName) ||
    trimmed(estimateObj?.category) ||
    trimmed(estimateObj?.serviceCategory) ||
    trimmed(requestObj?.category) ||
    trimmed(requestObj?.serviceCategory) ||
    trimmed(invoiceObj?.category) ||
    trimmed(taskObj?.category) ||
    (kind === "invoice" ? (trimmed(record.status) ? `Invoice · ${trimmed(record.status)}` : "Invoice") : undefined) ||
    (kind === "task" ? (trimmed(taskObj?.priority) ? `Task · ${trimmed(taskObj?.priority)}` : "Task") : undefined) ||
    undefined;

  const rawTitle = trimmed(record.title) || "Scheduled item";
  let title = rawTitle;
  let detail = trimmed(record.detail);

  if (rawTitle.includes(" · ")) {
    const parts = rawTitle.split(" · ");
    title = parts[0].trim();
    if (!detail || detail === rawTitle) {
      detail = parts.slice(1).join(" · ").trim();
    }
  } else if (!detail) {
    detail = rawTitle;
  }

  return {
    id: id || `cal_${recordId || Math.random().toString(36).slice(2, 8)}`,
    kind,
    recordId,
    title,
    detail,
    customerName,
    technicianName,
    notes,
    date: toDateOnly(record.date) || undefined,
    endDate: toDateOnly(record.endDate) || undefined,
    dueDate,
    timeWindow: mapEventTimeWindow(record.timeWindow),
    startMinutes: numberValue(record.startMinutes, 0) || undefined,
    endMinutes: numberValue(record.endMinutes, 0) || undefined,
    employeeId: crmIdOf(record.employeeId) || crmIdOf(record.contractorId) || undefined,
    href: makeHref(kind, recordId),
    status: trimmed(record.status) || "scheduled",
    serviceAddress,
    price,
    category,
    source: trimmed(record.source) || undefined,
    enriched: record.enriched === true || undefined,
    stageId: crmIdOf(record.stageId) || undefined,
  };
}

export function mapInboxSummary(raw: unknown): CrmInboxSummary {
  const root = asRecord(raw) ?? {};
  const data = asRecord(root.data) ?? root;
  const newLeads = Math.max(
    0,
    numberValue(data.newLeadsCount ?? data.unseenLeadsCount ?? data.unseenCount ?? data.newLeads, 0),
  );
  const activeLeads = Math.max(
    0,
    numberValue(data.activeLeadsCount ?? data.activeCount ?? data.activeLeads, 0),
  );
  const convertedLeads = Math.max(
    0,
    numberValue(data.convertedLeadsCount ?? data.convertedCount ?? data.convertedLeads, 0),
  );
  const unreadChats = Math.max(
    0,
    numberValue(data.unreadMessagesCount ?? data.unreadChats, 0),
  );
  const pendingOrders = Math.max(0, numberValue(data.pendingOrders, 0));
  const pendingEstimates = Math.max(0, numberValue(data.pendingEstimates, 0));
  return {
    newLeads,
    activeLeads,
    convertedLeads,
    unreadChats,
    pendingOrders,
    pendingEstimates,
    total: Math.max(
      0,
      numberValue(
        data.totalActiveLeads ?? data.total,
        newLeads + activeLeads + unreadChats + pendingOrders + pendingEstimates,
      ),
    ),
  };
}

export function mapCrmList<T>(
  response: unknown,
  mapper: (value: unknown) => T | null,
): CrmListResponse<T> {
  const items = getListPayload(response)
    .map(mapper)
    .filter((item): item is T => Boolean(item));
  const pagination = getPagination(response, items.length);
  return {
    items,
    ...pagination,
  };
}

export function mapCrmEntity<T>(
  response: unknown,
  mapper: (value: unknown) => T | null,
): T | null {
  return mapper(getEntityPayload(response));
}

export function mapInvoiceWithPayments(response: unknown): {
  invoice: Invoice | null;
  payments: Payment[];
} {
  let data = asRecord(response);
  if (data && "data" in data) {
    data = asRecord(data.data);
  }
  const payload = data ?? {};
  
  const invoice = mapInvoice(payload.invoice ?? payload);
  const payments = asArray(payload.payments)
    .map(mapPayment)
    .filter((item): item is Payment => Boolean(item));

  return { invoice, payments };
}

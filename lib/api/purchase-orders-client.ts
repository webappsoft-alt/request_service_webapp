import { providerCrmApi } from "@/components/api/ApiRoutesFile";
import { deleteData, getData, patchData, postData } from "@/components/api/apiFuntions";

/** Vendor purchase orders, vendor ledger, job costing and Money → Expenses (Pro portal). */

export type PoStatus =
  | "draft"
  | "sent"
  | "partially_received"
  | "received"
  | "partially_paid"
  | "paid"
  | "cancelled";

export type PoPaymentMethod = "cash" | "check" | "card" | "ach" | "wire" | "other";

export type PoLine = {
  _id?: string;
  id?: string;
  itemName: string;
  sku: string;
  unit: string;
  qtyOrdered: number;
  qtyReceived: number;
  unitCost: number;
  total: number;
  sourceLineId?: string;
};

export type PoReceipt = {
  _id: string;
  receivedAt: string;
  lines: { lineId: string; itemName: string; qty: number; unitCost: number }[];
  value: number;
  billNumber: string;
  attachmentUrl: string;
  note: string;
  recordedBy: string;
};

export type PoPayment = {
  _id: string;
  amount: number;
  paidAt: string;
  method: PoPaymentMethod;
  reference: string;
  note: string;
  balanceAfter: number;
  recordedBy: string;
  /** Uploaded payment receipt (optional). */
  attachmentUrl?: string;
};

export type PoTimelineEntry = {
  _id: string;
  at: string;
  type: string;
  message: string;
  actor: string;
  emailStatus?: "" | "sent" | "failed" | "skipped";
};

export type PurchaseOrder = {
  id: string;
  number: string;
  title: string;
  status: PoStatus;
  receiptStatus: "none" | "partial" | "full";
  paymentStatus: "unpaid" | "partial" | "paid";
  vendorId: string;
  vendorName: string;
  vendorEmail: string;
  items: PoLine[];
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
  receivedValue: number;
  amountPaid: number;
  balanceDue: number;
  jobId: string | null;
  jobNumber: string;
  estimateId: string | null;
  estimateNumber: string;
  changeOrderId: string | null;
  changeOrderNumber: string;
  supplierBillNumber: string;
  receiptUrl: string;
  expectedDeliveryDate: string | null;
  deliveryAddress: string;
  notes: string;
  sentAt: string | null;
  receivedAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancelReason: string;
  receipts: PoReceipt[];
  payments: PoPayment[];
  timeline: PoTimelineEntry[];
  createdAt: string;
  updatedAt: string;
};

export type PoLineInput = {
  id?: string;
  itemName: string;
  sku?: string;
  unit?: string;
  qtyOrdered: number;
  unitCost: number;
  sourceLineId?: string;
};

export type PoInput = {
  vendorId?: string;
  title?: string;
  items?: PoLineInput[];
  tax?: number;
  shipping?: number;
  discount?: number;
  jobId?: string | null;
  estimateId?: string | null;
  changeOrderId?: string | null;
  expectedDeliveryDate?: string | null;
  deliveryAddress?: string;
  notes?: string;
  supplierBillNumber?: string;
  send?: boolean;
  email?: boolean;
  notifyVendor?: boolean;
};

type Envelope<T> = { success?: boolean; data: T };
type ListEnvelope<T> = {
  data: T[];
  pagination?: { page: number; limit: number; total: number; pages: number };
};

const quiet = { silent: true, force: true } as const;

/** Mongo-ish JSON → stable ids on nested rows (`_id` → `id`). */
function normalizePo(raw: PurchaseOrder & { _id?: string }): PurchaseOrder {
  const id = (value: { _id?: string; id?: string }) => String(value.id || value._id || "");
  return {
    ...raw,
    id: String(raw.id || raw._id || ""),
    vendorId: String(raw.vendorId || ""),
    jobId: raw.jobId ? String(raw.jobId) : null,
    estimateId: raw.estimateId ? String(raw.estimateId) : null,
    changeOrderId: raw.changeOrderId ? String(raw.changeOrderId) : null,
    items: (raw.items || []).map((line) => ({ ...line, id: id(line) })),
    receipts: raw.receipts || [],
    payments: raw.payments || [],
    timeline: raw.timeline || [],
  };
}

export async function listPurchaseOrders(query: {
  vendorId?: string;
  jobId?: string;
  estimateId?: string;
  changeOrderId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const res = await getData<ListEnvelope<PurchaseOrder>>(providerCrmApi.purchaseOrders, query, quiet);
  return {
    items: (res.data || []).map(normalizePo),
    total: res.pagination?.total ?? 0,
    pages: res.pagination?.pages ?? 1,
  };
}

export async function getPurchaseOrder(id: string) {
  const res = await getData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrder(id), undefined, quiet);
  return normalizePo(res.data);
}

export async function createPurchaseOrder(input: PoInput) {
  const res = await postData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrders, input, { silent: true });
  return normalizePo(res.data);
}

export async function updatePurchaseOrder(id: string, input: PoInput) {
  const res = await patchData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrder(id), input, { silent: true });
  return normalizePo(res.data);
}

export async function deletePurchaseOrder(id: string) {
  await deleteData(providerCrmApi.purchaseOrder(id), { silent: true });
}

export async function sendPurchaseOrder(id: string, email: boolean) {
  const res = await postData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrderAction(id, "send"), { email }, { silent: true });
  return normalizePo(res.data);
}

export async function emailPurchaseOrder(id: string) {
  const res = await postData<Envelope<{ po: PurchaseOrder; emailStatus: string }>>(
    providerCrmApi.purchaseOrderAction(id, "email"),
    {},
    { silent: true },
  );
  return { po: normalizePo(res.data.po), emailStatus: res.data.emailStatus };
}

export async function receivePurchaseOrder(
  id: string,
  input: {
    all?: boolean;
    lines?: { lineId: string; qty: number }[];
    receivedAt?: string;
    billNumber?: string;
    attachmentUrl?: string;
    note?: string;
  },
) {
  const res = await postData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrderAction(id, "receive"), input, { silent: true });
  return normalizePo(res.data);
}

export async function recordPurchaseOrderPayment(
  id: string,
  input: {
    amount: number;
    paidAt?: string;
    method: PoPaymentMethod;
    reference?: string;
    note?: string;
    idempotencyKey: string;
    notifyVendor?: boolean;
    /** Uploaded payment receipt / remittance. */
    attachmentUrl?: string;
  },
) {
  const res = await postData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrderAction(id, "payments"), input, { silent: true });
  return normalizePo(res.data);
}

export async function cancelPurchaseOrder(id: string, input: { reason?: string; notifyVendor?: boolean }) {
  const res = await postData<Envelope<PurchaseOrder>>(providerCrmApi.purchaseOrderAction(id, "cancel"), input, { silent: true });
  return normalizePo(res.data);
}

// ------------------------------------------
// From job / estimate / change order materials
// ------------------------------------------

export type PoSourceType = "job" | "estimate" | "change_order";

export type SourceMaterialLine = {
  lineId: string;
  itemName: string;
  kind: string;
  unit: string;
  quantity: number;
  /** Your cost per unit from the estimate; null when none was entered. */
  unitCost: number | null;
  /** Customer price per unit (reference only). */
  unitPrice?: number;
  section: string;
  orderedQty: number;
  purchaseOrders: { id: string; number: string; vendorId: string; vendorName: string; status: PoStatus; qty: number }[];
};

export async function getSourceMaterials(sourceType: PoSourceType, sourceId: string, changeOrderId?: string) {
  const res = await getData<Envelope<{ label: string; lines: SourceMaterialLine[] }>>(
    providerCrmApi.purchaseOrderSourceMaterials,
    { sourceType, sourceId, ...(changeOrderId ? { changeOrderId } : {}) },
    quiet,
  );
  return res.data;
}

export async function createPurchaseOrdersFromSource(input: {
  sourceType: PoSourceType;
  sourceId: string;
  changeOrderId?: string;
  send?: boolean;
  email?: boolean;
  groups: {
    vendorId: string;
    expectedDeliveryDate?: string | null;
    notes?: string;
    lines: { sourceLineId: string; itemName: string; qty: number; unitCost: number; unit?: string }[];
  }[];
}) {
  const res = await postData<Envelope<PurchaseOrder[]>>(providerCrmApi.purchaseOrdersFromSource, input, { silent: true });
  return (res.data || []).map(normalizePo);
}

// ------------------------------------------
// Job costing / vendor ledger
// ------------------------------------------

export type JobCosting = {
  jobId: string;
  revenue: number;
  revenueBreakdown: { items: number; changeOrders: number };
  materials: { ordered: number; received: number; paid: number; balance: number; drafts: number };
  labour: { technicians: number; contractors: number; total: number; paidOut: number };
  net: number;
  margin: number | null;
  purchaseOrders: Pick<
    PurchaseOrder,
    | "id"
    | "number"
    | "title"
    | "status"
    | "vendorId"
    | "vendorName"
    | "total"
    | "receivedValue"
    | "amountPaid"
    | "balanceDue"
    | "changeOrderId"
    | "changeOrderNumber"
    | "sentAt"
    | "createdAt"
    | "expectedDeliveryDate"
  >[];
};

export async function getJobCosting(jobId: string) {
  const res = await getData<Envelope<JobCosting>>(providerCrmApi.jobCosting(jobId), undefined, quiet);
  return res.data;
}

export type VendorLedger = {
  vendorId: string;
  totals: { purchased: number; received: number; paid: number; balanceDue: number; openOrders: number; orders: number; drafts?: number };
  purchaseOrders: (PurchaseOrder & { receiptCount: number })[];
  items: {
    poId: string;
    poNumber: string;
    poStatus: PoStatus;
    orderedAt: string;
    itemName: string;
    sku: string;
    unit: string;
    qtyOrdered: number;
    qtyReceived: number;
    unitCost: number;
    total: number;
    lastReceivedAt: string | null;
    billNumbers: string[];
    /** Bill / delivery-slip files uploaded when this line was received. */
    attachments?: string[];
    jobId: string | null;
    jobNumber: string;
  }[];
  payments: {
    id: string;
    poId: string;
    poNumber: string;
    amount: number;
    paidAt: string;
    method: PoPaymentMethod;
    reference: string;
    note: string;
    balanceAfter: number;
    recordedBy: string;
    attachmentUrl?: string;
  }[];
  /** Items ordered from this vendor before (sent orders), with average and last unit cost. */
  catalog?: VendorCatalogItem[];
  /** Bills uploaded on Receive and receipts uploaded on Record payment. */
  documents?: VendorDocument[];
  legacyOrders: { id: string; number: string; amount: number; status: string; description: string; issuedAt: string; jobId: string | null }[];
};

export type VendorCatalogItem = {
  key: string;
  itemName: string;
  sku: string;
  unit: string;
  orders: number;
  qtyOrdered: number;
  qtyReceived: number;
  spend: number;
  avgUnitCost: number;
  lastUnitCost: number;
  lastOrderedAt: string | null;
  lastPoId: string | null;
  lastPoNumber: string;
};

export type VendorDocument = {
  id: string;
  kind: "bill" | "payment";
  poId: string;
  poNumber: string;
  at: string;
  amount: number;
  reference: string;
  url: string;
};

export async function getVendorLedger(vendorId: string) {
  const res = await getData<Envelope<VendorLedger>>(providerCrmApi.vendorLedger(vendorId), undefined, quiet);
  return { ...res.data, purchaseOrders: res.data.purchaseOrders.map((po) => ({ ...normalizePo(po), receiptCount: po.receiptCount })) };
}

// ------------------------------------------
// Expenses
// ------------------------------------------

export const EXPENSE_CATEGORIES = [
  "Materials / Vendor",
  "Equipment",
  "Fuel & Vehicle",
  "Permits & Fees",
  "Tools",
  "Office & Software",
  "Insurance",
  "Rent & Utilities",
  "Marketing",
  "Other",
] as const;

export type Expense = {
  id: string;
  source: "purchase_order" | "manual";
  category: string;
  description: string;
  amount: number;
  amountPaid: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  date: string;
  vendorId: string | null;
  vendorName: string;
  purchaseOrderId: string | null;
  poNumber: string;
  jobId: string | null;
  jobNumber: string;
  changeOrderNumber: string;
  paymentMethod: string;
  reference: string;
  notes: string;
};

export type ExpenseQuery = {
  vendorId?: string;
  jobId?: string;
  poNumber?: string;
  jobNumber?: string;
  paymentStatus?: "unpaid" | "partial" | "paid";
  source?: "purchase_order" | "manual";
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
};

export async function listExpenses(query: ExpenseQuery) {
  const clean = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ""));
  const res = await getData<ListEnvelope<Expense> & { totals: { amount: number; paid: number; unpaid: number } }>(
    providerCrmApi.expenses,
    clean,
    quiet,
  );
  return {
    items: (res.data || []).map((row) => ({
      ...row,
      vendorId: row.vendorId ? String(row.vendorId) : null,
      purchaseOrderId: row.purchaseOrderId ? String(row.purchaseOrderId) : null,
      jobId: row.jobId ? String(row.jobId) : null,
    })),
    totals: res.totals,
    total: res.pagination?.total ?? 0,
    pages: res.pagination?.pages ?? 1,
  };
}

export type ExpenseAnalytics = {
  monthly: { month: string; vendor: number; payouts: number; other: number; total: number }[];
  totals: { vendor: number; payouts: number; other: number; total: number };
  payables: { balance: number; orders: number };
  topVendors: { vendorId: string; name: string; total: number; paid: number; balance: number; orders: number }[];
};

export async function getExpenseAnalytics(query: { from?: string; to?: string; vendorId?: string; jobId?: string }) {
  const clean = Object.fromEntries(Object.entries(query).filter(([, value]) => value));
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    tz = undefined;
  }
  const res = await getData<Envelope<ExpenseAnalytics>>(providerCrmApi.expenseAnalytics, { ...clean, ...(tz ? { tz } : {}) }, quiet);
  return res.data;
}

export type ExpenseInput = {
  category?: string;
  description?: string;
  amount?: number;
  paid?: boolean;
  date?: string;
  vendorId?: string | null;
  jobId?: string | null;
  paymentMethod?: string;
  reference?: string;
  notes?: string;
};

export async function createExpense(input: ExpenseInput) {
  const res = await postData<Envelope<Expense>>(providerCrmApi.expenses, input, { silent: true });
  return res.data;
}

export async function updateExpense(id: string, input: ExpenseInput) {
  const res = await patchData<Envelope<Expense>>(providerCrmApi.expense(id), input, { silent: true });
  return res.data;
}

export async function deleteExpense(id: string) {
  await deleteData(providerCrmApi.expense(id), { silent: true });
}

// ------------------------------------------
// Labels
// ------------------------------------------

export const PO_STATUS_LABEL: Record<PoStatus, string> = {
  draft: "Draft",
  sent: "Ordered",
  partially_received: "Partly received",
  received: "Received",
  partially_paid: "Partly paid",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const PO_STATUS_TONE: Record<PoStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  partially_received: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  received: "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  partially_paid: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
  paid: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  cancelled: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
};

export const PAYMENT_METHOD_LABEL: Record<PoPaymentMethod, string> = {
  cash: "Cash",
  check: "Check",
  card: "Card",
  ach: "ACH / bank transfer",
  wire: "Wire",
  other: "Other",
};

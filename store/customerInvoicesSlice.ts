import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { getData, postData } from "@/components/api/sliceHttp";
import { userApi } from "@/components/api/ApiRoutesFile";
import type { RootState } from "@/store";
import type { Payment } from "@/lib/types";

export type CustomerInvoiceItem = {
  id?: string;
  description: string;
  kind: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  total: number;
};

export type CustomerInvoicePayment = {
  id: string;
  amount: number;
  method: string;
  status: string;
  paidAt: string | null;
  dueAt?: string | null;
  createdAt?: string | null;
  notes?: string;
  transactionReference?: string;
  proofUrl?: string;
};

export type CustomerInvoice = {
  id: string;
  number: string;
  status: string;
  issuedAt: string | null;
  dueAt: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  notes: string;
  jobId: string | null;
  jobNumber: string | null;
  /** "change_order" = separate invoice for one job change order. */
  invoiceType?: "standard" | "change_order";
  changeOrderId?: string | null;
  changeOrderNumber?: string;
  changeOrderTitle?: string;
  items: CustomerInvoiceItem[];
  payments?: CustomerInvoicePayment[];
  createdAt?: string;
  updatedAt?: string;
  provider?: {
    id?: string;
    companyName?: string;
    slug?: string;
    phone?: string;
    email?: string;
  } | null;
};

export const CUSTOMER_INVOICES_PAGE_LIMIT = 10;

export type CustomerInvoicesPagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type CustomerInvoicesQuery = { page?: number; limit?: number; search?: string };

/** Cache key of one list request: "all" (no page) or one page + search. */
export function customerInvoicesKey(arg?: CustomerInvoicesQuery | void) {
  if (!arg || arg.page == null) return "all";
  return JSON.stringify({
    page: Math.max(1, Number(arg.page) || 1),
    limit: Number(arg.limit) || CUSTOMER_INVOICES_PAGE_LIMIT,
    search: String(arg.search || "").trim(),
  });
}

/** One server page of the Invoices table. */
export type CustomerInvoicesPage = {
  items: CustomerInvoice[];
  pagination: CustomerInvoicesPagination | null;
};

/** Saved pages / searches kept in memory; the oldest is dropped after this. */
const MAX_CACHED_PAGES = 30;

type CustomerInvoicesState = {
  /** Every invoice (dashboard, Billing & payments). The Invoices table uses `pages`. */
  items: CustomerInvoice[];
  loading: boolean;
  loaded: boolean;
  /** Invoices table pages by `customerInvoicesKey`: shown at once on a revisit, then refreshed. */
  pages: Record<string, CustomerInvoicesPage>;
  /** Last page loaded: stays on screen while a page that isn't saved yet loads. */
  lastPageKey: string | null;
  pageError: string | null;
  error: string | null;
  detail: CustomerInvoice | null;
  detailLoading: boolean;
  detailError: string | null;
};

const initialState: CustomerInvoicesState = {
  items: [],
  loading: false,
  loaded: false,
  pages: {},
  lastPageKey: null,
  pageError: null,
  error: null,
  detail: null,
  detailLoading: false,
  detailError: null,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function stringValue(value: unknown, fallback = "") {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}

function numberValue(value: unknown, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function mapInvoice(raw: unknown): CustomerInvoice | null {
  const row = asRecord(raw);
  if (!row) return null;
  const id = stringValue(row.id);
  if (!id) return null;
  const provider = asRecord(row.provider);
  const itemsRaw = Array.isArray(row.items) ? row.items : [];
  return {
    id,
    number: stringValue(row.number) || `INV-${id.slice(-4).toUpperCase()}`,
    status: stringValue(row.status) || "sent",
    issuedAt: stringValue(row.issuedAt) || null,
    dueAt: stringValue(row.dueAt) || null,
    subtotal: numberValue(row.subtotal),
    discount: numberValue(row.discount),
    tax: numberValue(row.tax),
    total: numberValue(row.total),
    amountPaid: numberValue(row.amountPaid),
    balanceDue: numberValue(row.balanceDue),
    notes: stringValue(row.notes),
    jobId: stringValue(row.jobId) || null,
    jobNumber: stringValue(row.jobNumber) || null,
    invoiceType: stringValue(row.invoiceType) === "change_order" ? "change_order" : "standard",
    changeOrderId: stringValue(row.changeOrderId) || null,
    changeOrderNumber: stringValue(row.changeOrderNumber),
    changeOrderTitle: stringValue(row.changeOrderTitle),
    items: itemsRaw.flatMap((item) => {
      const entry = asRecord(item);
      if (!entry) return [];
      const mapped: CustomerInvoiceItem = {
        id: stringValue(entry.id) || undefined,
        description: stringValue(entry.description) || "Line item",
        kind: stringValue(entry.kind) || "labor",
        quantity: numberValue(entry.quantity),
        unitPrice: numberValue(entry.unitPrice),
        taxRate: numberValue(entry.taxRate),
        total: numberValue(entry.total),
      };
      return [mapped];
    }),
    payments: (Array.isArray(row.payments) ? row.payments : []).flatMap(
      (item) => {
        const entry = asRecord(item);
        if (!entry) return [];
        const paymentId = stringValue(entry.id);
        if (!paymentId) return [];
        const mapped: CustomerInvoicePayment = {
          id: paymentId,
          amount: numberValue(entry.amount),
          method: stringValue(entry.method) || "check",
          status: stringValue(entry.status) || "succeeded",
          paidAt: stringValue(entry.paidAt) || null,
          dueAt: stringValue(entry.dueAt) || stringValue(entry.paidAt) || null,
          createdAt: stringValue(entry.createdAt) || null,
          notes: stringValue(entry.notes),
          transactionReference: stringValue(entry.transactionReference),
          proofUrl: stringValue(entry.proofUrl),
        };
        return [mapped];
      },
    ),
    createdAt: stringValue(row.createdAt) || undefined,
    updatedAt: stringValue(row.updatedAt) || undefined,
    provider: provider
      ? {
          id: stringValue(provider.id),
          companyName: stringValue(provider.companyName),
          slug: stringValue(provider.slug),
          phone: stringValue(provider.phone),
          email: stringValue(provider.email),
        }
      : null,
  };
}

function mapPayment(raw: unknown): CustomerInvoicePayment | null {
  const entry = asRecord(raw);
  if (!entry) return null;
  const paymentId = stringValue(entry.id) || stringValue(entry._id);
  if (!paymentId) return null;
  const methodRaw = stringValue(entry.method).toLowerCase();
  const method =
    methodRaw === "card" || methodRaw === "ach" || methodRaw === "cash"
      ? methodRaw
      : methodRaw || "check";
  const statusRaw = stringValue(entry.status).toLowerCase();
  const status =
    statusRaw === "pending" ||
    statusRaw === "processing" ||
    statusRaw === "failed" ||
    statusRaw === "refunded"
      ? statusRaw
      : statusRaw || "succeeded";
  return {
    id: paymentId,
    amount: numberValue(entry.amount),
    method,
    status,
    paidAt: stringValue(entry.paidAt) || null,
    createdAt: stringValue(entry.createdAt) || null,
    notes: stringValue(entry.notes) || undefined,
    transactionReference: stringValue(entry.transactionReference) || undefined,
    proofUrl: stringValue(entry.proofUrl) || undefined,
  };
}

export const fetchCustomerInvoices = createAsyncThunk(
  "customerInvoices/fetchList",
  async (arg: CustomerInvoicesQuery | void, { rejectWithValue }) => {
    try {
      const params =
        arg && arg.page != null
          ? {
              page: Math.max(1, Number(arg.page) || 1),
              limit: Number(arg.limit) || CUSTOMER_INVOICES_PAGE_LIMIT,
              search: String(arg.search || "").trim() || undefined,
            }
          : undefined;
      // force: bypass the 45s GET cache so every tab visit refreshes in the background.
      const response = await getData(userApi.invoices, params, { force: true, silent: true });
      const root = asRecord(response);
      const data = asRecord(root?.data) ?? root;
      const listRaw = Array.isArray(data?.invoices) ? data.invoices : [];
      const items = listRaw
        .map(mapInvoice)
        .filter((item): item is CustomerInvoice => Boolean(item));
      const page = asRecord(data?.pagination);
      const pagination: CustomerInvoicesPagination | null = page
        ? {
            page: Number(page.page) || 1,
            limit: Number(page.limit) || CUSTOMER_INVOICES_PAGE_LIMIT,
            total: Number(page.total) || 0,
            totalPages: Math.max(1, Number(page.totalPages) || 1),
          }
        : null;
      return { items, pagination };
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err) || "Could not load invoices.",
      );
    }
  },
);

export const fetchCustomerInvoiceDetail = createAsyncThunk(
  "customerInvoices/fetchDetail",
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await getData(userApi.invoice(id));
      const root = asRecord(response);
      const data = asRecord(root?.data) ?? root;
      const invoice = mapInvoice(data?.invoice ?? data);
      if (!invoice) {
        return rejectWithValue("Invoice not found.");
      }
      return invoice;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err) || "Could not load invoice.",
      );
    }
  },
);

export const recordCustomerInvoicePayment = createAsyncThunk(
  "customerInvoices/recordPayment",
  async (
    { invoiceId, payment }: { invoiceId: string; payment: Partial<Payment> },
    { rejectWithValue }
  ) => {
    try {
      const response = await postData(userApi.recordInvoicePayment(invoiceId), payment);
      const root = asRecord(response);
      const data = asRecord(root?.data) ?? root;
      const savedPayment = mapPayment(data?.payment ?? data);
      if (!savedPayment) throw new Error("Invalid payment response");
      return {
        invoiceId,
        payment: savedPayment,
        invoice: mapInvoice(data?.invoice),
      };
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err) || "Failed to record payment",
      );
    }
  },
);

const customerInvoicesSlice = createSlice({
  name: "customerInvoices",
  initialState,
  reducers: {
    clearCustomerInvoices(state) {
      Object.assign(state, initialState);
    },
    clearCustomerInvoiceDetail(state) {
      state.detail = null;
      state.detailError = null;
      state.detailLoading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomerInvoices.pending, (state, action) => {
        if (customerInvoicesKey(action.meta.arg) !== "all") {
          state.pageError = null;
          return;
        }
        state.loading = !state.loaded;
        state.error = null;
      })
      .addCase(fetchCustomerInvoices.fulfilled, (state, action) => {
        const key = customerInvoicesKey(action.meta.arg);
        if (key !== "all") {
          // Re-added at the end, so the first key is always the oldest.
          delete state.pages[key];
          state.pages[key] = action.payload;
          state.lastPageKey = key;
          const keys = Object.keys(state.pages);
          if (keys.length > MAX_CACHED_PAGES) delete state.pages[keys[0]];
          return;
        }
        state.loading = false;
        state.loaded = true;
        state.items = action.payload.items;
      })
      .addCase(fetchCustomerInvoices.rejected, (state, action) => {
        const message =
          typeof action.payload === "string"
            ? action.payload
            : "Could not load invoices.";
        if (customerInvoicesKey(action.meta.arg) !== "all") {
          // Saved pages stay on screen when a refresh fails.
          state.pageError = message;
          return;
        }
        state.loading = false;
        state.loaded = true;
        state.error = message;
      })
      .addCase(fetchCustomerInvoiceDetail.pending, (state) => {
        state.detailLoading = !state.detail;
        state.detailError = null;
      })
      .addCase(fetchCustomerInvoiceDetail.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.detail = action.payload;
      })
      .addCase(fetchCustomerInvoiceDetail.rejected, (state, action) => {
        state.detailLoading = false;
        state.detail = null;
        state.detailError =
          typeof action.payload === "string"
            ? action.payload
            : "Could not load invoice.";
      })
      .addCase(recordCustomerInvoicePayment.fulfilled, (state, action) => {
        const { invoice, payment } = action.payload;
        if (state.detail && state.detail.id === invoice?.id) {
          state.detail = {
            ...state.detail,
            ...invoice,
            payments: [payment, ...(state.detail.payments || [])],
          };
        }
        if (!invoice) return;
        // Same invoice in the full list and in every saved table page.
        for (const list of [state.items, ...Object.values(state.pages).map((page) => page.items)]) {
          const index = list.findIndex((item) => item.id === invoice.id);
          if (index !== -1) list[index] = { ...list[index], ...invoice };
        }
      });
  },
});

export const { clearCustomerInvoices, clearCustomerInvoiceDetail } =
  customerInvoicesSlice.actions;

export const selectCustomerInvoices = (state: RootState) =>
  state.customerInvoices?.items ?? [];
/** The saved page for this page/search, or null when it was never loaded. */
export const selectCustomerInvoicesPage =
  (arg: CustomerInvoicesQuery) => (state: RootState) =>
    state.customerInvoices?.pages?.[customerInvoicesKey(arg)] ?? null;
export const selectCustomerInvoicesLastPage = (state: RootState) =>
  state.customerInvoices?.pages?.[state.customerInvoices.lastPageKey ?? ""] ?? null;
export const selectCustomerInvoicesPageError = (state: RootState) =>
  state.customerInvoices?.pageError ?? null;
export const selectCustomerInvoicesLoading = (state: RootState) =>
  Boolean(state.customerInvoices?.loading);
export const selectCustomerInvoiceDetail = (state: RootState) =>
  state.customerInvoices?.detail ?? null;
export const selectCustomerInvoiceDetailLoading = (state: RootState) =>
  Boolean(state.customerInvoices?.detailLoading);
export const selectCustomerInvoiceDetailError = (state: RootState) =>
  state.customerInvoices?.detailError ?? null;

export default customerInvoicesSlice.reducer;

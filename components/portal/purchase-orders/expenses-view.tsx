"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Loader2, Pencil, Plus, Table2, BarChart3, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PortalPage } from "@/components/portal/portal-page";
import { PortalPagination } from "@/components/portal/portal-pagination";
import {
  CrmEntityPicker,
  FieldBlock,
  MoneyTile,
  PaymentStatusBadge,
  round2,
  toDateInput,
  todayInput,
} from "@/components/portal/purchase-orders/po-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CenteredSpinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  createExpense,
  deleteExpense,
  EXPENSE_CATEGORIES,
  getExpenseAnalytics,
  listExpenses,
  updateExpense,
  type Expense,
  type ExpenseAnalytics,
  type ExpenseQuery,
} from "@/lib/api/purchase-orders-client";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Money → Expenses: what the business spends — vendor purchase orders (auto-synced), crew payouts
 * (contractor + technician payments) and manual expenses — with a monthly trend, top vendors and a
 * filterable ledger.
 *
 * Chart colours: categorical slots 1–3 of the validated palette (light / dark steps). Their contrast
 * on white is under 3:1 for slots 2–3, so every chart has a legend, a hover readout and a table view.
 */
const SERIES = [
  { key: "vendor", label: "Vendors & materials", swatch: "bg-[#257de0] dark:bg-[#338ced]" },
  { key: "payouts", label: "Crew payouts", swatch: "bg-[#f47230] dark:bg-[#e76624]" },
  { key: "other", label: "Other expenses", swatch: "bg-[#00b894] dark:bg-[#00a888]" },
] as const;
const PAID_SWATCH = "bg-[#257de0] dark:bg-[#338ced]";
const BALANCE_SWATCH = "bg-[#f47230] dark:bg-[#e76624]";

const PAGE_SIZE = 20;

function monthLabel(key: string, long = false) {
  const [y, m] = key.split("-").map(Number);
  if (!y || !m) return key;
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", long ? { month: "long", year: "numeric" } : { month: "short" });
}

function compactMoney(value: number) {
  if (Math.abs(value) >= 1000) {
    return `$${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
  }
  return `$${Math.round(value)}`;
}

/** 1 / 2 / 2.5 / 5 × 10^n step so the y-axis has 3–5 round ticks. */
function niceMax(value: number) {
  if (value <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  for (const f of [1, 2, 2.5, 5, 10]) {
    if (f * exp >= value) return f * exp;
  }
  return 10 * exp;
}

function useDebounced<T>(value: T, ms = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

function Legend({ items }: { items: { label: string; swatch: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-sm", item.swatch)} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function ChartCard({
  title,
  subtitle,
  legend,
  asTable,
  onToggleTable,
  children,
}: {
  title: string;
  subtitle?: string;
  legend?: ReactNode;
  asTable: boolean;
  onToggleTable: () => void;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-border-soft bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold">{title}</h2>
          {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 px-2 text-xs"
          onClick={onToggleTable}
          aria-pressed={asTable}
        >
          {asTable ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}
          {asTable ? "Chart" : "Table"}
        </Button>
      </div>
      {legend ? <div className="mt-2">{legend}</div> : null}
      <div className="mt-3 min-h-0 flex-1">{children}</div>
    </section>
  );
}

function MonthlyTrendChart({ data }: { data: ExpenseAnalytics["monthly"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((m) => m.total)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const peak = data.reduce((best, m, i) => (m.total > (data[best]?.total ?? 0) ? i : best), 0);
  const hovered = hover !== null ? data[hover] : null;

  if (!data.some((m) => m.total > 0)) {
    return <p className="py-14 text-center text-sm text-muted-foreground">No expenses in this period.</p>;
  }

  return (
    <div className="relative" data-testid="exp-monthly-chart">
      <div className="grid grid-cols-[2.75rem_1fr] gap-2">
        {/* y-axis ticks */}
        <div className="relative h-52 text-right text-[10px] text-muted-foreground tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
              {compactMoney(t)}
            </span>
          ))}
        </div>
        <div className="relative h-52">
          {ticks.map((t) => (
            <div
              key={t}
              className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-[#c2c2c2] dark:bg-[#474747]" : "bg-[#e7e7e7] dark:bg-[#303030]")}
              style={{ bottom: `${(t / max) * 100}%` }}
              aria-hidden
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px] sm:gap-1" onMouseLeave={() => setHover(null)}>
            {data.map((m, i) => (
              <button
                key={m.month}
                type="button"
                className={cn(
                  "relative flex h-full min-w-0 flex-1 flex-col justify-end rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  hover === i && "bg-muted/60",
                )}
                aria-label={`${monthLabel(m.month, true)}: ${formatMoney(m.total)} total — ${SERIES.map((s) => `${s.label} ${formatMoney(m[s.key])}`).join(", ")}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                {/* stacked segments, bottom-up, 2px surface gap between fills */}
                <span className="mx-auto flex w-full max-w-7 flex-col-reverse gap-[2px]" style={{ height: `${(m.total / max) * 100}%` }}>
                  {SERIES.map((s, si) => {
                    const v = m[s.key];
                    if (v <= 0) return null;
                    const isTop = SERIES.slice(si + 1).every((later) => m[later.key] <= 0);
                    return (
                      <span
                        key={s.key}
                        className={cn("block w-full", s.swatch, isTop && "rounded-t-[4px]")}
                        style={{ flexGrow: v, flexBasis: 0, minHeight: 2 }}
                      />
                    );
                  })}
                </span>
                {i === peak && m.total > 0 && hover === null ? (
                  <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[10px] font-semibold whitespace-nowrap text-foreground tabular-nums"
                    style={{ bottom: `calc(${(m.total / max) * 100}% + 2px)` }}
                  >
                    {compactMoney(m.total)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* x-axis */}
      <div className="ml-[3.25rem] mt-1 flex gap-[2px] sm:gap-1">
        {data.map((m, i) => (
          <span
            key={m.month}
            className={cn(
              "min-w-0 flex-1 truncate text-center text-[10px] text-muted-foreground",
              // On narrow screens label every other month.
              data.length > 6 && i % 2 === 1 && "max-sm:invisible",
            )}
          >
            {monthLabel(m.month)}
          </span>
        ))}
      </div>
      {hovered ? (
        <div
          className="pointer-events-none absolute top-0 z-10 w-48 rounded-md border border-border bg-popover p-2.5 text-xs shadow-md"
          style={{
            left: `calc(3.25rem + (100% - 3.25rem) * ${(hover! + 0.5) / data.length})`,
            transform: hover! > data.length / 2 ? "translateX(-100%)" : undefined,
          }}
          role="status"
        >
          <p className="font-semibold">{monthLabel(hovered.month, true)}</p>
          <ul className="mt-1 space-y-0.5">
            {SERIES.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className={cn("size-2 rounded-sm", s.swatch)} aria-hidden />
                  {s.label}
                </span>
                <span className="tabular-nums">{formatMoney(hovered[s.key])}</span>
              </li>
            ))}
            <li className="flex justify-between gap-2 border-t border-border-soft pt-1 font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(hovered.total)}</span>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function MonthlyTable({ data }: { data: ExpenseAnalytics["monthly"] }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-card text-muted-foreground">
          <tr className="text-left">
            <th className="py-1.5 font-semibold">Month</th>
            {SERIES.map((s) => (
              <th key={s.key} className="py-1.5 text-right font-semibold">{s.label}</th>
            ))}
            <th className="py-1.5 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-soft tabular-nums">
          {data.map((m) => (
            <tr key={m.month}>
              <td className="py-1.5">{monthLabel(m.month, true)}</td>
              {SERIES.map((s) => (
                <td key={s.key} className="py-1.5 text-right">{formatMoney(m[s.key])}</td>
              ))}
              <td className="py-1.5 text-right font-semibold">{formatMoney(m.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopVendorsChart({ data }: { data: ExpenseAnalytics["topVendors"] }) {
  const [hover, setHover] = useState<string | null>(null);
  if (!data.length) {
    return <p className="py-14 text-center text-sm text-muted-foreground">No vendor purchase orders yet.</p>;
  }
  const max = Math.max(1, ...data.map((v) => v.total));
  return (
    <ul className="space-y-2.5" data-testid="exp-top-vendors">
      {data.map((v) => {
        const paidPct = (Math.min(v.paid, v.total) / max) * 100;
        const balPct = (Math.max(0, v.balance) / max) * 100;
        return (
          <li
            key={v.vendorId}
            className="relative"
            onMouseEnter={() => setHover(v.vendorId)}
            onMouseLeave={() => setHover(null)}
          >
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <Link href={`/pro/dashboard/vendors/${v.vendorId}?tab=purchase-orders`} className="min-w-0 truncate font-medium hover:underline">
                {v.name || "Vendor"}
              </Link>
              <span className="shrink-0 font-semibold tabular-nums">{formatMoney(v.total)}</span>
            </div>
            <div
              className="mt-1 flex h-2.5 gap-[2px]"
              role="img"
              aria-label={`${v.name}: ${formatMoney(v.total)} purchased, ${formatMoney(v.paid)} paid, ${formatMoney(v.balance)} due`}
            >
              {paidPct > 0 ? (
                <span className={cn("h-full rounded-l-[4px]", PAID_SWATCH, balPct <= 0 && "rounded-r-[4px]")} style={{ width: `${paidPct}%` }} />
              ) : null}
              {balPct > 0 ? (
                <span className={cn("h-full rounded-r-[4px]", BALANCE_SWATCH, paidPct <= 0 && "rounded-l-[4px]")} style={{ width: `${balPct}%` }} />
              ) : null}
            </div>
            {hover === v.vendorId ? (
              <div className="pointer-events-none absolute top-full right-0 z-10 mt-1 w-52 rounded-md border border-border bg-popover p-2.5 text-xs shadow-md">
                <p className="font-semibold">{v.name}</p>
                <p className="mt-1 flex justify-between"><span className="text-muted-foreground">Purchased</span><span className="tabular-nums">{formatMoney(v.total)}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Paid</span><span className="tabular-nums">{formatMoney(v.paid)}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Balance due</span><span className="tabular-nums">{formatMoney(v.balance)}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Orders</span><span className="tabular-nums">{v.orders}</span></p>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function TopVendorsTable({ data }: { data: ExpenseAnalytics["topVendors"] }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-card text-muted-foreground">
          <tr className="text-left">
            <th className="py-1.5 font-semibold">Vendor</th>
            <th className="py-1.5 text-right font-semibold">Purchased</th>
            <th className="py-1.5 text-right font-semibold">Paid</th>
            <th className="py-1.5 text-right font-semibold">Due</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-soft tabular-nums">
          {data.map((v) => (
            <tr key={v.vendorId}>
              <td className="py-1.5">
                <Link href={`/pro/dashboard/vendors/${v.vendorId}?tab=purchase-orders`} className="hover:underline">
                  {v.name}
                </Link>
              </td>
              <td className="py-1.5 text-right">{formatMoney(v.total)}</td>
              <td className="py-1.5 text-right">{formatMoney(v.paid)}</td>
              <td className="py-1.5 text-right">{formatMoney(v.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LinkBadge({ href, children, title }: { href: string; children: ReactNode; title?: string }) {
  return (
    <Link
      href={href}
      title={title}
      className="inline-flex h-5 max-w-[11rem] items-center truncate rounded-full bg-secondary px-2 text-[11px] font-semibold text-secondary-foreground hover:bg-primary/10 hover:text-primary"
    >
      {children}
    </Link>
  );
}

function ExpenseLinks({ row }: { row: Expense }) {
  return (
    <div className="flex flex-wrap gap-1">
      {row.vendorId ? (
        <LinkBadge href={`/pro/dashboard/vendors/${row.vendorId}?tab=purchase-orders`} title="Open vendor">
          {row.vendorName || "Vendor"}
        </LinkBadge>
      ) : null}
      {row.purchaseOrderId ? (
        <LinkBadge href={`/pro/dashboard/purchase-orders/${row.purchaseOrderId}`} title="Open purchase order">
          {row.poNumber || "PO"}
        </LinkBadge>
      ) : null}
      {row.jobId ? (
        <LinkBadge href={`/pro/dashboard/jobs/${row.jobId}?tab=costing`} title="Open job costing">
          {row.jobNumber || "Job"}
          {row.changeOrderNumber ? ` · CO ${row.changeOrderNumber}` : ""}
        </LinkBadge>
      ) : null}
    </div>
  );
}

type Filters = {
  vendor: { id: string; label: string };
  poNumber: string;
  jobNumber: string;
  paymentStatus: "" | "unpaid" | "partial" | "paid";
  source: "" | "purchase_order" | "manual";
  from: string;
  to: string;
};

const EMPTY_FILTERS: Filters = {
  vendor: { id: "", label: "" },
  poNumber: "",
  jobNumber: "",
  paymentStatus: "",
  source: "",
  from: "",
  to: "",
};

export function ExpensesView() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [analytics, setAnalytics] = useState<ExpenseAnalytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [list, setList] = useState<Awaited<ReturnType<typeof listExpenses>> | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [trendTable, setTrendTable] = useState(false);
  const [vendorTable, setVendorTable] = useState(false);
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const poNumber = useDebounced(filters.poNumber.trim());
  const jobNumber = useDebounced(filters.jobNumber.trim());
  const badRange = Boolean(filters.from && filters.to && filters.from > filters.to);

  // Analytics follow the date range + vendor only (PO # / job # / status narrow the ledger below).
  useEffect(() => {
    if (badRange) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await getExpenseAnalytics({ from: filters.from, to: filters.to, vendorId: filters.vendor.id });
        if (!cancelled) {
          setAnalytics(data);
          setAnalyticsError("");
        }
      } catch (err) {
        if (!cancelled) setAnalyticsError(extractErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters.from, filters.to, filters.vendor.id, badRange, reloadKey]);

  const query = useMemo<ExpenseQuery>(
    () => ({
      vendorId: filters.vendor.id || undefined,
      poNumber: poNumber || undefined,
      jobNumber: jobNumber || undefined,
      paymentStatus: filters.paymentStatus || undefined,
      source: filters.source || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      page,
      limit: PAGE_SIZE,
    }),
    [filters.vendor.id, poNumber, jobNumber, filters.paymentStatus, filters.source, filters.from, filters.to, page],
  );

  useEffect(() => {
    if (badRange) return;
    let cancelled = false;
    setListLoading(true);
    void (async () => {
      try {
        const data = await listExpenses(query);
        if (!cancelled) {
          setList(data);
          setListError("");
        }
      } catch (err) {
        if (!cancelled) setListError(extractErrorMessage(err));
      } finally {
        if (!cancelled) setListLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query, badRange, reloadKey]);

  const patch = useCallback((next: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
  }, []);

  const active =
    Boolean(filters.vendor.id) ||
    Boolean(filters.poNumber) ||
    Boolean(filters.jobNumber) ||
    Boolean(filters.paymentStatus) ||
    Boolean(filters.source) ||
    Boolean(filters.from) ||
    Boolean(filters.to);

  const totals = analytics?.totals;
  const rangeLabel = filters.from || filters.to ? "Selected dates" : "Last 12 months";

  return (
    <PortalPage
      eyebrow="Money"
      title="Expenses"
      description="Vendor purchase orders, crew payouts and other business costs in one place."
      actions={
        <Button size="sm" onClick={() => setEditing("new")} data-testid="exp-add">
          <Plus className="size-3.5" /> Add expense
        </Button>
      }
    >
      {/* Filters — one row above the charts */}
      <section className="rounded-xl border border-border-soft bg-card p-3 sm:p-4" aria-label="Filters">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-[minmax(12rem,1.4fr)_repeat(6,minmax(0,1fr))]">
          <FieldBlock label="Vendor" htmlFor="exp-vendor" className="col-span-2 md:col-span-2 xl:col-span-1">
            <CrmEntityPicker
              kind="vendor"
              id="exp-vendor"
              value={filters.vendor.id}
              selectedLabel={filters.vendor.label}
              allowClear
              clearLabel="All vendors"
              placeholder="All vendors"
              onChange={(id, label) => patch({ vendor: { id, label: id ? label : "" } })}
            />
          </FieldBlock>
          <FieldBlock label="PO #" htmlFor="exp-po">
            <Input id="exp-po" placeholder="PO-1001" value={filters.poNumber} onChange={(e) => patch({ poNumber: e.target.value })} />
          </FieldBlock>
          <FieldBlock label="Job #" htmlFor="exp-job">
            <Input id="exp-job" placeholder="Job number" value={filters.jobNumber} onChange={(e) => patch({ jobNumber: e.target.value })} />
          </FieldBlock>
          <FieldBlock label="Payment" htmlFor="exp-status">
            <NativeSelect
              id="exp-status"
              className="w-full"
              value={filters.paymentStatus}
              onChange={(e) => patch({ paymentStatus: e.target.value as Filters["paymentStatus"] })}
            >
              <option value="">Any</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partly paid</option>
              <option value="paid">Paid</option>
            </NativeSelect>
          </FieldBlock>
          <FieldBlock label="Type" htmlFor="exp-source">
            <NativeSelect
              id="exp-source"
              className="w-full"
              value={filters.source}
              onChange={(e) => patch({ source: e.target.value as Filters["source"] })}
            >
              <option value="">All</option>
              <option value="purchase_order">Purchase orders</option>
              <option value="manual">Other expenses</option>
            </NativeSelect>
          </FieldBlock>
          <FieldBlock label="From" htmlFor="exp-from">
            <Input id="exp-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => patch({ from: e.target.value })} />
          </FieldBlock>
          <FieldBlock label="To" htmlFor="exp-to">
            <Input id="exp-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => patch({ to: e.target.value })} />
          </FieldBlock>
        </div>
        {badRange || active ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {badRange ? <p className="text-xs text-destructive">“From” must be on or before “To”.</p> : <span />}
            {active ? (
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }}>
                <X className="size-3.5" /> Clear filters
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* KPI tiles */}
      {analyticsError ? (
        <p className="rounded-md border border-border-soft bg-card p-4 text-sm text-destructive">{analyticsError}</p>
      ) : !analytics ? (
        <div className="rounded-xl border border-border-soft bg-card">
          <CenteredSpinner label="Loading expense analytics" className="min-h-[12rem]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="exp-kpis">
            <MoneyTile label="Total spend" value={totals!.total} hint={rangeLabel} />
            <MoneyTile label="Vendors & materials" value={totals!.vendor} hint="Purchase orders" />
            <MoneyTile
              label="Crew payouts"
              value={totals!.payouts}
              hint={filters.vendor.id ? "Not shown for a vendor" : "Contractors & technicians"}
            />
            <MoneyTile label="Other expenses" value={totals!.other} hint="Added by hand" />
            <MoneyTile
              label="Owed to vendors"
              value={analytics.payables.balance}
              tone={analytics.payables.balance > 0 ? "warn" : "default"}
              hint={`${analytics.payables.orders} open order${analytics.payables.orders === 1 ? "" : "s"}`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <ChartCard
              title="Monthly expenses"
              subtitle={`${rangeLabel} · by month`}
              legend={<Legend items={SERIES.map((s) => ({ label: s.label, swatch: s.swatch }))} />}
              asTable={trendTable}
              onToggleTable={() => setTrendTable((v) => !v)}
            >
              {trendTable ? <MonthlyTable data={analytics.monthly} /> : <MonthlyTrendChart data={analytics.monthly} />}
            </ChartCard>
            <ChartCard
              title="Top vendors"
              subtitle="All-time ordered value (drafts and cancelled excluded)"
              legend={<Legend items={[{ label: "Paid", swatch: PAID_SWATCH }, { label: "Balance due", swatch: BALANCE_SWATCH }]} />}
              asTable={vendorTable}
              onToggleTable={() => setVendorTable((v) => !v)}
            >
              {vendorTable ? <TopVendorsTable data={analytics.topVendors} /> : <TopVendorsChart data={analytics.topVendors} />}
            </ChartCard>
          </div>
        </>
      )}

      {/* Ledger */}
      <section className="rounded-xl border border-border-soft bg-card" data-testid="exp-table">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft px-4 py-3">
          <div>
            <h2 className="text-sm font-bold">Expense ledger</h2>
            <p className="text-xs text-muted-foreground">Purchase orders update here on their own when items arrive or you pay.</p>
          </div>
          {list ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatMoney(list.totals?.amount ?? 0)} · {formatMoney(list.totals?.paid ?? 0)} paid ·{" "}
              <span className={cn((list.totals?.unpaid ?? 0) > 0 && "font-semibold text-amber-700 dark:text-amber-400")}>
                {formatMoney(list.totals?.unpaid ?? 0)} unpaid
              </span>
            </p>
          ) : null}
        </div>

        {listError ? (
          <p className="px-4 py-8 text-center text-sm text-destructive">{listError}</p>
        ) : !list ? (
          <CenteredSpinner label="Loading expenses" className="min-h-[10rem]" />
        ) : !list.items.length ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {active ? "No expenses match these filters." : "No expenses yet. Purchase orders appear here once items arrive or you pay a vendor."}
          </p>
        ) : (
          <div className={cn(listLoading && "opacity-60 transition-opacity")}>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr className="text-left">
                    <th className="px-4 py-2 font-semibold">Date</th>
                    <th className="px-4 py-2 font-semibold">Expense</th>
                    <th className="px-4 py-2 font-semibold">Linked to</th>
                    <th className="px-4 py-2 text-right font-semibold">Amount</th>
                    <th className="px-4 py-2 text-right font-semibold">Paid</th>
                    <th className="px-4 py-2 font-semibold">Status</th>
                    <th className="px-4 py-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {list.items.map((row) => (
                    <tr key={row.id} className="align-top" data-testid="exp-row">
                      <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">{formatDate(row.date)}</td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium">{row.description || row.category}</p>
                        <p className="text-xs text-muted-foreground">{row.category}{row.source === "manual" ? " · added by hand" : ""}</p>
                      </td>
                      <td className="px-4 py-2.5"><ExpenseLinks row={row} /></td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatMoney(row.amount)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(row.amountPaid)}</td>
                      <td className="px-4 py-2.5"><PaymentStatusBadge status={row.paymentStatus} /></td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {row.source === "manual" ? (
                          <>
                            <Button variant="ghost" size="icon" className="size-7" aria-label="Edit expense" onClick={() => setEditing(row)}>
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Delete expense" onClick={() => setDeleting(row)}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile cards */}
            <ul className="divide-y divide-border-soft md:hidden">
              {list.items.map((row) => (
                <li key={row.id} className="space-y-1.5 px-4 py-3" data-testid="exp-card">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{row.description || row.category}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(row.date)} · {row.category}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatMoney(row.amount)}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">{formatMoney(row.amountPaid)} paid</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <PaymentStatusBadge status={row.paymentStatus} />
                      <ExpenseLinks row={row} />
                    </div>
                    {row.source === "manual" ? (
                      <div className="flex">
                        <Button variant="ghost" size="icon" className="size-8" aria-label="Edit expense" onClick={() => setEditing(row)}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="size-8 text-destructive" aria-label="Delete expense" onClick={() => setDeleting(row)}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            <div className="px-4 pb-3">
              <PortalPagination page={page} pageSize={PAGE_SIZE} total={list.total} totalPages={list.pages} onPageChange={setPage} itemName="expenses" />
            </div>
          </div>
        )}
      </section>

      {editing ? (
        <ExpenseDialog
          expense={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setReloadKey((k) => k + 1);
          }}
        />
      ) : null}
      {deleting ? (
        <DeleteExpenseDialog
          expense={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            setReloadKey((k) => k + 1);
          }}
        />
      ) : null}
    </PortalPage>
  );
}

function ExpenseDialog({ expense, onClose, onSaved }: { expense: Expense | null; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = useState(expense?.category || "Other");
  const [description, setDescription] = useState(expense?.description || "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [paid, setPaid] = useState(expense ? expense.paymentStatus === "paid" : true);
  const [date, setDate] = useState(expense ? toDateInput(expense.date) : todayInput());
  const [vendor, setVendor] = useState({ id: expense?.vendorId || "", label: expense?.vendorName || "" });
  const [job, setJob] = useState({ id: expense?.jobId || "", label: expense?.jobNumber || "" });
  const [reference, setReference] = useState(expense?.reference || "");
  const [notes, setNotes] = useState(expense?.notes || "");
  const [saving, setSaving] = useState(false);

  async function save() {
    const value = round2(Number(amount));
    if (!(value > 0)) {
      toast.error("Enter an amount above $0.");
      return;
    }
    if (!date) {
      toast.error("Pick the expense date.");
      return;
    }
    setSaving(true);
    try {
      const input = {
        category,
        description: description.trim(),
        amount: value,
        paid,
        date,
        vendorId: vendor.id || null,
        jobId: job.id || null,
        reference: reference.trim(),
        notes: notes.trim(),
      };
      if (expense) await updateExpense(expense.id, input);
      else await createExpense(input);
      toast.success(expense ? "Expense updated." : "Expense added.");
      onSaved();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (!next && !saving ? onClose() : null)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg" data-testid="exp-dialog">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit expense" : "Add expense"}</DialogTitle>
          <DialogDescription>
            For costs that aren&apos;t a vendor purchase order — fuel, permits, tools, software and so on.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldBlock label="Amount" htmlFor="exp-amount">
            <Input id="exp-amount" type="number" min={0} step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Date" htmlFor="exp-date">
            <Input id="exp-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Category" htmlFor="exp-category">
            <NativeSelect id="exp-category" className="w-full" value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </NativeSelect>
          </FieldBlock>
          <FieldBlock label="Paid?" htmlFor="exp-paid">
            <NativeSelect id="exp-paid" className="w-full" value={paid ? "yes" : "no"} onChange={(e) => setPaid(e.target.value === "yes")}>
              <option value="yes">Paid</option>
              <option value="no">Not paid yet</option>
            </NativeSelect>
          </FieldBlock>
          <FieldBlock label="Description" htmlFor="exp-desc" className="sm:col-span-2">
            <Input id="exp-desc" maxLength={500} placeholder="e.g. Truck fuel, city permit" value={description} onChange={(e) => setDescription(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Vendor (optional)" htmlFor="exp-dlg-vendor">
            <CrmEntityPicker kind="vendor" id="exp-dlg-vendor" value={vendor.id} selectedLabel={vendor.label} allowClear onChange={(id, label) => setVendor({ id, label: id ? label : "" })} />
          </FieldBlock>
          <FieldBlock label="Job (optional)" htmlFor="exp-dlg-job">
            <CrmEntityPicker kind="job" id="exp-dlg-job" value={job.id} selectedLabel={job.label} allowClear onChange={(id, label) => setJob({ id, label: id ? label : "" })} />
          </FieldBlock>
          <FieldBlock label="Reference / receipt #" htmlFor="exp-ref" className="sm:col-span-2">
            <Input id="exp-ref" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Notes" htmlFor="exp-notes" className="sm:col-span-2">
            <Textarea id="exp-notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FieldBlock>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" disabled={saving} onClick={() => void save()} data-testid="exp-save">
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {expense ? "Save changes" : "Add expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteExpenseDialog({ expense, onClose, onDeleted }: { expense: Expense; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try {
      await deleteExpense(expense.id);
      toast.success("Expense deleted.");
      onDeleted();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(next) => (!next && !busy ? onClose() : null)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete this expense?</DialogTitle>
          <DialogDescription>
            {expense.description || expense.category} · {formatMoney(expense.amount)} on {formatDate(expense.date)}. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={onClose}>
            Keep it
          </Button>
          <Button variant="destructive" size="sm" disabled={busy} onClick={() => void confirm()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

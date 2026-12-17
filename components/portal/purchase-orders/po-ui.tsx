"use client";

import type { ReactNode } from "react";
import { PaginatedEntitySelect } from "@/components/portal/paginated-entity-select";
import { usePaginatedCrmOptions } from "@/components/portal/use-paginated-crm-options";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/format";
import { PO_STATUS_LABEL, PO_STATUS_TONE, type PoStatus } from "@/lib/api/purchase-orders-client";
import { cn } from "@/lib/utils";

/** Shared bits for purchase orders, vendor ledger, job costing and expenses. */

export function PoStatusBadge({ status, className }: { status: PoStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold whitespace-nowrap",
        PO_STATUS_TONE[status] ?? PO_STATUS_TONE.draft,
        className,
      )}
    >
      {PO_STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: "unpaid" | "partial" | "paid" }) {
  const tone =
    status === "paid"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
      : status === "partial"
        ? "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300"
        : "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300";
  return (
    <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold", tone)}>
      {status === "paid" ? "Paid" : status === "partial" ? "Partly paid" : "Unpaid"}
    </span>
  );
}

export function MoneyTile({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: number;
  hint?: ReactNode;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border-soft bg-card p-3 sm:p-4">
      <p className="truncate text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">{label}</p>
      <p
        className={cn(
          "mt-1 truncate text-lg font-bold tabular-nums sm:text-xl",
          tone === "good" && "text-emerald-700 dark:text-emerald-400",
          tone === "warn" && "text-amber-700 dark:text-amber-400",
          tone === "bad" && "text-rose-700 dark:text-rose-400",
        )}
      >
        {formatMoney(value)}
      </p>
      {hint ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function FieldBlock({
  label,
  htmlFor,
  children,
  className,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
  hint?: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs font-semibold text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Vendor / job dropdown with search + infinite scroll (same loader as the rest of the portal). */
export function CrmEntityPicker({
  kind,
  id,
  value,
  selectedLabel,
  onChange,
  placeholder,
  disabled,
  allowClear,
  clearLabel,
}: {
  kind: "vendor" | "job";
  id?: string;
  value: string;
  selectedLabel?: string;
  onChange: (id: string, label: string) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  /** Label of the empty choice when allowClear (default "None" / "No job"). */
  clearLabel?: string;
}) {
  const options = usePaginatedCrmOptions(kind, !disabled);
  const list = allowClear ? [{ id: "", label: clearLabel ?? (kind === "job" ? "No job" : "None") }, ...options.options] : options.options;
  return (
    <PaginatedEntitySelect
      id={id}
      value={value}
      options={list}
      selectedLabel={selectedLabel}
      placeholder={placeholder ?? (kind === "vendor" ? "Select vendor" : "Select job")}
      loading={options.loading}
      loadingMore={options.loadingMore}
      hasMore={options.hasMore}
      onLoadMore={options.loadMore}
      disabled={disabled}
      searchable
      searchValue={options.search}
      onSearchChange={options.setSearch}
      searchPlaceholder={kind === "vendor" ? "Search vendors…" : "Search jobs…"}
      onChange={(next, option) => onChange(next, option?.label ?? "")}
    />
  );
}

/** Random key for one "Record payment" submit (a retry of the same submit is one payment). */
export function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const round2 = (value: number) => Math.round((Number(value) || 0) * 100) / 100;

/** PO quantities keep up to 4 decimals (the API refuses more); money keeps 2. */
export const roundQty = (value: number) => Math.round((Number(value) || 0) * 10000) / 10000;

/** Why a typed quantity can't be used as it is ("" = fine). Never rounded without telling the Pro. */
export function qtyProblem(value: string | number) {
  const qty = Number(value);
  if (!(qty > 0)) return "needs a quantity above 0";
  return Math.abs(qty - roundQty(qty)) > 1e-9 ? "can have up to 4 decimal places in its quantity" : "";
}

/** yyyy-mm-dd for <input type="date"> from an ISO date (local day). */
export function toDateInput(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayInput() {
  return toDateInput(new Date().toISOString());
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { FieldBlock, qtyProblem, round2, roundQty } from "@/components/portal/purchase-orders/po-ui";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CenteredSpinner } from "@/components/ui/spinner";
import { queryVendors } from "@/lib/api/crm-client";
import {
  createPurchaseOrdersFromSource,
  getSourceMaterials,
  type PoSourceType,
  type PurchaseOrder,
  type SourceMaterialLine,
} from "@/lib/api/purchase-orders-client";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type Row = {
  line: SourceMaterialLine;
  picked: boolean;
  qty: string;
  unitCost: string;
  /** Qty / cost inputs shown (they start as text when the record already has them). */
  editing: boolean;
  /** This line's vendor ("" = none yet). The top "Vendor for all lines" only bulk-sets it. */
  vendorId: string;
};

type VendorOption = { id: string; name: string; trade: string; email: string };

// Words that say nothing about a trade ("Plumbing supply" → "plumbing").
const GENERIC = new Set(["supply", "supplies", "supplier", "parts", "part", "and", "the", "wholesale", "store", "shop", "services", "service", "general", "materials", "material", "rental", "rentals", "equipment", "company", "inc", "llc"]);
const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !GENERIC.has(word));

/** A vendor is recommended for a line when its category / subcategory shares a trade word with the
 *  line's section (e.g. PLUMBING) or the item name. */
function matchesTrade(vendor: VendorOption, context: string) {
  const tradeWords = words(vendor.trade);
  if (!tradeWords.length) return false;
  const ctx = new Set(words(context));
  return tradeWords.some((word) => ctx.has(word) || [...ctx].some((c) => c.startsWith(word) || word.startsWith(c)));
}

async function loadAllVendors(): Promise<VendorOption[]> {
  const out: VendorOption[] = [];
  for (let page = 1; page <= 5; page++) {
    const result = await queryVendors({ page, limit: 100, status: "active", silent: true, force: true });
    for (const vendor of result.items) {
      out.push({
        id: vendor.id,
        name: vendor.name,
        trade: [vendor.category, vendor.subcategory].filter(Boolean).join(" · "),
        email: vendor.email || "",
      });
    }
    if (page >= (result.totalPages || 1)) break;
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const ADD_VENDOR = "__add_vendor";
/** Vendors page; `?add=1` opens its Add vendor form. */
const VENDORS_ADD_HREF = "/pro/dashboard/vendors?add=1";

/** Vendor dropdown (app Select): vendors matching the line's trade come first, marked "Recommended". */
function VendorSelect({
  id,
  value,
  onChange,
  vendors,
  context,
  placeholder,
  ariaLabel,
  onAddVendor,
}: {
  id?: string;
  value: string;
  onChange: (id: string) => void;
  vendors: VendorOption[];
  context: string;
  placeholder: string;
  ariaLabel?: string;
  /** Last option: "Add vendor" (leaves the dialog for the Vendors page). */
  onAddVendor?: () => void;
}) {
  const recommended = vendors.filter((vendor) => matchesTrade(vendor, context));
  const ordered = [...recommended, ...vendors.filter((vendor) => !recommended.includes(vendor))];
  const selected = vendors.find((vendor) => vendor.id === value);
  return (
    <Select
      value={selected ? value : ""}
      onValueChange={(next) => {
        if (next === ADD_VENDOR) {
          onAddVendor?.();
          return;
        }
        onChange(next);
      }}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} className="w-full">
        <SelectValue placeholder={placeholder}>{selected?.name}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="z-[100] w-[var(--radix-select-trigger-width)]">
        {ordered.map((vendor) => (
          <SelectItem key={vendor.id} value={vendor.id}>
            <span className="truncate">{vendor.name}</span>
            {vendor.trade ? <span className="text-xs text-muted-foreground">{vendor.trade}</span> : null}
            {recommended.includes(vendor) ? (
              <span className="rounded-full bg-emerald-50 px-1.5 py-px text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                Recommended
              </span>
            ) : null}
          </SelectItem>
        ))}
        {!ordered.length ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">No vendors yet.</p>
        ) : null}
        {onAddVendor ? (
          <>
            <SelectSeparator />
            <SelectItem value={ADD_VENDOR} className="font-medium text-primary">
              <Plus className="size-3.5 text-primary" aria-hidden />
              Add vendor
            </SelectItem>
          </>
        ) : null}
      </SelectContent>
    </Select>
  );
}

/** Capitalise each word but keep acronyms ("HVAC" stays "HVAC", "vanity" → "Vanity"). */
const titleCase = (text: string) =>
  text.replace(/[A-Za-z]+/g, (word) =>
    word.length <= 4 && word === word.toUpperCase() ? word : word[0].toUpperCase() + word.slice(1).toLowerCase(),
  );

/**
 * "Order materials": the material / equipment lines of a job, estimate or approved change order.
 * Qty and your unit cost come from the record (edit only if needed); each line goes to the vendor
 * for all lines or its own vendor. One PO per vendor is created, linked to the record.
 */
export function PoFromMaterialsDialog({
  open,
  onOpenChange,
  sourceType,
  sourceId,
  changeOrderId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceType: PoSourceType;
  sourceId: string;
  changeOrderId?: string;
  onCreated?: (pos: PurchaseOrder[]) => void;
}) {
  const [label, setLabel] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [vendors, setVendors] = useState<VendorOption[] | null>(null);
  const [error, setError] = useState("");
  const [expected, setExpected] = useState("");
  const [saving, setSaving] = useState<"" | "draft" | "send">("");
  const [created, setCreated] = useState<PurchaseOrder[]>([]);
  const [createdMode, setCreatedMode] = useState<"draft" | "send">("draft");
  const router = useRouter();

  /** "Add vendor": close without creating anything, then open Vendors with its add form. */
  function goToAddVendor() {
    if (saving) return;
    onOpenChange(false);
    router.push(VENDORS_ADD_HREF);
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRows(null);
    setError("");
    setCreated([]);
    setExpected("");
    void (async () => {
      try {
        const [data, list] = await Promise.all([getSourceMaterials(sourceType, sourceId, changeOrderId), loadAllVendors()]);
        if (cancelled) return;
        setLabel(data.label);
        setVendors(list);
        setRows(
          data.lines.map((line) => {
            const remaining = roundQty(Math.max(0, line.quantity - line.orderedQty));
            const hasCost = line.unitCost !== null && line.unitCost > 0;
            return {
              line,
              picked: remaining > 0,
              qty: String(remaining),
              unitCost: hasCost ? String(line.unitCost) : "",
              editing: !hasCost,
              vendorId: "",
            };
          }),
        );
      } catch (err) {
        if (!cancelled) setError(extractErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, sourceType, sourceId, changeOrderId]);

  const vendorById = useMemo(() => new Map((vendors || []).map((vendor) => [vendor.id, vendor])), [vendors]);
  const leftOf = (row: Row) => roundQty(Math.max(0, row.line.quantity - row.line.orderedQty));
  const picked = useMemo(
    () => (rows || []).filter((row) => row.picked && roundQty(Math.max(0, row.line.quantity - row.line.orderedQty)) > 0),
    [rows],
  );
  const allOrdered = Boolean(rows?.length) && rows!.every((row) => leftOf(row) <= 0);
  /** Top selector value: the vendor every ticked line shares, or "" when none / mixed. */
  const pickedVendorIds = useMemo(() => [...new Set(picked.map((row) => row.vendorId))], [picked]);
  const bulkVendorId = pickedVendorIds.length === 1 ? pickedVendorIds[0] : "";
  const mixedVendors = pickedVendorIds.length > 1;
  const allContext = useMemo(() => (rows || []).map((row) => `${row.line.section} ${row.line.itemName}`).join(" "), [rows]);

  const groups = useMemo(() => {
    const map = new Map<string, { vendorId: string; name: string; rows: Row[]; total: number }>();
    for (const row of picked) {
      const id = row.vendorId;
      const key = id || "__none__";
      if (!map.has(key)) map.set(key, { vendorId: id, name: id ? vendorById.get(id)?.name || "Vendor" : "", rows: [], total: 0 });
      const group = map.get(key)!;
      group.rows.push(row);
      group.total += (Number(row.qty) || 0) * (Number(row.unitCost) || 0);
    }
    return [...map.values()];
  }, [picked, vendorById]);
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const unassigned = groups.find((group) => !group.vendorId);
  const ready = groups.filter((group) => group.vendorId);

  function update(lineId: string, patch: Partial<Row>) {
    setRows((current) => (current || []).map((row) => (row.line.lineId === lineId ? { ...row, ...patch } : row)));
  }

  /** "Vendor for all lines": set this vendor on every ticked line (overwrites per-line picks). */
  function applyVendorToPicked(id: string) {
    if (!picked.length) {
      toast.error("Tick the lines to order first.");
      return;
    }
    const ids = new Set(picked.map((row) => row.line.lineId));
    setRows((current) => (current || []).map((row) => (ids.has(row.line.lineId) ? { ...row, vendorId: id } : row)));
  }

  /** Ticking a line with no vendor gives it the vendor the other ticked lines share. */
  function toggleLine(row: Row, checked: boolean) {
    update(row.line.lineId, checked && !row.vendorId && bulkVendorId ? { picked: true, vendorId: bulkVendorId } : { picked: checked });
  }

  async function submit(mode: "draft" | "send") {
    if (!picked.length) {
      toast.error("Tick at least one material line.");
      return;
    }
    if (unassigned) {
      toast.error(`${unassigned.rows.length} ticked line${unassigned.rows.length === 1 ? " has" : "s have"} no vendor. Pick one on the line, or use Vendor for all lines.`);
      return;
    }
    const wrong = picked.find((row) => qtyProblem(row.qty));
    if (wrong) {
      toast.error(`"${wrong.line.itemName}" ${qtyProblem(wrong.qty)}.`);
      return;
    }
    const over = picked.find((row) => (Number(row.qty) || 0) > leftOf(row) + 1e-9);
    if (over) {
      toast.error(`Only ${leftOf(over)} ${over.line.unit} of "${over.line.itemName}" is left to order.`);
      return;
    }
    setSaving(mode);
    try {
      const pos = await createPurchaseOrdersFromSource({
        sourceType,
        sourceId,
        ...(changeOrderId ? { changeOrderId } : {}),
        send: mode === "send",
        email: true,
        groups: groups.map((group) => ({
          vendorId: group.vendorId,
          expectedDeliveryDate: expected || null,
          lines: group.rows.map((row) => ({
            sourceLineId: row.line.lineId,
            itemName: row.line.itemName,
            unit: row.line.unit || "ea",
            qty: Number(row.qty) || 0,
            unitCost: round2(Number(row.unitCost) || 0),
          })),
        })),
      });
      setCreatedMode(mode);
      setCreated(pos);
      const noEmail = mode === "send" ? groups.filter((group) => !vendorById.get(group.vendorId)?.email).length : 0;
      toast.success(
        pos.length === 1
          ? `${pos[0].number} ${mode === "send" ? (noEmail ? "created as ordered (vendor has no email)" : "created and sent to the vendor") : "saved as draft"}.`
          : `${pos.length} purchase orders ${mode === "send" ? "created and sent" : "saved as drafts"}.`,
      );
      onCreated?.(pos);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving("");
    }
  }

  const summary = allOrdered
    ? "Every material on this record is already on a purchase order."
    : !picked.length
    ? "Tick the lines to order."
    : unassigned && !ready.length
      ? "Pick a vendor to see the purchase orders."
      : ready.length === 1
        ? `Creates 1 PO for ${ready[0].name}`
        : `Creates ${ready.length} POs: ${ready.map((group) => `1 for ${group.name}`).join(", ")}`;

  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? null : onOpenChange(next))}>
      <DialogContent
        className={cn("max-h-[92vh] overflow-y-auto", created.length ? "sm:max-w-md" : "sm:max-w-3xl")}
        data-testid="po-from-materials"
      >
        <DialogHeader className={created.length ? "sr-only" : undefined}>
          <DialogTitle>Order materials{label ? ` · ${label}` : ""}</DialogTitle>
          <DialogDescription>
            Choose who supplies each item. One purchase order is made per vendor and linked here.
          </DialogDescription>
        </DialogHeader>

        {created.length ? (
          <div className="space-y-4" data-testid="pom-done">
            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              <CheckCircle2 className="size-10 text-emerald-600" aria-hidden />
              <p className="text-base font-semibold">
                {created.length === 1 ? "Purchase order" : `${created.length} purchase orders`}{" "}
                {createdMode === "send" ? "created & sent" : "saved as draft"}
              </p>
              <p className="text-xs text-muted-foreground">
                {createdMode === "send"
                  ? "Marked as ordered and emailed to vendors that have an email on file."
                  : "Nothing was emailed. Send it from the purchase order when you are ready."}
              </p>
            </div>
            <ul className="divide-y divide-border-soft rounded-md border border-border-soft">
              {created.map((po) => (
                <li key={po.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block font-semibold">{po.number}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {po.vendorName} · {formatMoney(po.total)}
                    </span>
                  </span>
                  <Button asChild variant="outline" size="sm" className="h-8 shrink-0">
                    <Link href={`/pro/dashboard/purchase-orders/${po.id}`}>View PO</Link>
                  </Button>
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button className="w-full sm:w-auto" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !rows || !vendors ? (
          <CenteredSpinner label="Loading materials" className="min-h-[10rem]" />
        ) : !rows.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            There are no material or equipment lines here. Add materials first, or create a blank purchase order from the vendor.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 items-start gap-4 rounded-lg border border-border-soft bg-muted/20 p-3 sm:grid-cols-2 sm:p-4">
              <FieldBlock
                label="Vendor for all lines"
                htmlFor="pom-vendor"
                hint={
                  vendors.length ? (
                    mixedVendors
                      ? "Lines use different vendors. Pick one here to set it on every ticked line."
                      : "Sets the vendor on every ticked line. You can change any line below."
                  ) : (
                    <>
                      No vendors yet.{" "}
                      <button
                        type="button"
                        onClick={goToAddVendor}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        Add a vendor
                      </button>
                    </>
                  )
                }
              >
                <VendorSelect
                  id="pom-vendor"
                  value={bulkVendorId}
                  onChange={applyVendorToPicked}
                  vendors={vendors}
                  context={allContext}
                  placeholder={!vendors.length ? "No vendors yet" : mixedVendors ? "Mixed vendors" : "Select vendor"}
                  onAddVendor={goToAddVendor}
                />
              </FieldBlock>
              <FieldBlock label="Needed by (optional)" htmlFor="pom-date">
                <Input id="pom-date" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
              </FieldBlock>
            </div>
            <div className="space-y-3">
              {rows.map((row) => {
                const lineTotal = (Number(row.qty) || 0) * (Number(row.unitCost) || 0);
                const remaining = leftOf(row);
                const full = remaining <= 0;
                const active = row.picked && !full;
                const overQty = active && (Number(row.qty) || 0) > remaining + 0.0001;
                const noCostHint = active && row.editing && !row.unitCost && row.line.unitPrice;
                return (
                  <div
                    key={row.line.lineId}
                    className={cn(
                      "rounded-lg border border-border-soft p-3 transition-colors sm:p-4",
                      active ? "bg-card" : "bg-muted/30",
                    )}
                    data-testid="pom-line"
                  >
                    {/* Title + details on the left, the line amount on the right. */}
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                        aria-label={`Order ${row.line.itemName}`}
                        disabled={full}
                        checked={active}
                        onChange={(e) => toggleLine(row, e.target.checked)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium leading-5">
                          {row.line.itemName}
                          {full ? (
                            <span
                              className="rounded-full bg-emerald-50 px-2 py-px text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              data-testid="pom-fully-ordered"
                            >
                              Fully ordered
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {row.line.section ? `${titleCase(row.line.section)} · ` : ""}
                          {row.line.kind === "equipment" ? "Equipment" : "Material"} · needs {row.line.quantity} {row.line.unit}
                          {row.line.purchaseOrders.length
                            ? ` · already on ${row.line.purchaseOrders.map((po) => `${po.number} (${po.qty}, ${po.vendorName})`).join(", ")}${remaining > 0 ? ` · ${remaining} left` : ""}`
                            : ""}
                        </p>
                      </div>
                      {active ? (
                        <p className="shrink-0 text-sm font-semibold leading-5 tabular-nums">{formatMoney(lineTotal)}</p>
                      ) : null}
                    </div>

                    {active ? (
                      <div className="mt-3 sm:pl-7">
                        {/* Mobile: Qty + cost side by side, Vendor full width. Desktop: one row. */}
                        <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[6.5rem_8.5rem_minmax(0,1fr)]">
                          {row.editing ? (
                            <>
                              <FieldBlock label="Qty">
                                <Input
                                  aria-label={`Quantity for ${row.line.itemName}`}
                                  type="number"
                                  min={0}
                                  max={remaining}
                                  step="any"
                                  inputMode="decimal"
                                  value={row.qty}
                                  onChange={(e) => update(row.line.lineId, { qty: e.target.value })}
                                />
                              </FieldBlock>
                              <FieldBlock label="Your unit cost">
                                <Input
                                  aria-label={`Unit cost for ${row.line.itemName}`}
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  inputMode="decimal"
                                  placeholder="0.00"
                                  value={row.unitCost}
                                  onChange={(e) => update(row.line.lineId, { unitCost: e.target.value })}
                                />
                              </FieldBlock>
                            </>
                          ) : (
                            <FieldBlock label="Qty × your cost" className="col-span-2">
                              <div className="flex h-9 items-center gap-2 text-sm" data-testid="pom-qty-cost">
                                <span className="tabular-nums">
                                  {row.qty} {row.line.unit} × {formatMoney(Number(row.unitCost) || 0)}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => update(row.line.lineId, { editing: true })}
                                  aria-label={`Change quantity or cost for ${row.line.itemName}`}
                                >
                                  <Pencil className="size-3" /> Change
                                </Button>
                              </div>
                            </FieldBlock>
                          )}
                          <FieldBlock label="Vendor" className="col-span-2 sm:col-span-1">
                            <VendorSelect
                              ariaLabel={`Vendor for ${row.line.itemName}`}
                              value={row.vendorId}
                              onChange={(id) => update(row.line.lineId, { vendorId: id })}
                              vendors={vendors}
                              context={`${row.line.section} ${row.line.itemName}`}
                              placeholder={vendors.length ? "Select vendor" : "No vendors yet"}
                              onAddVendor={goToAddVendor}
                            />
                          </FieldBlock>
                        </div>
                        {noCostHint ? (
                          <p className="mt-2 text-[11px] text-muted-foreground">
                            No cost on the estimate — customer price is {formatMoney(row.line.unitPrice!)}/{row.line.unit}.
                          </p>
                        ) : null}
                        {overQty ? (
                          <p className="mt-2 text-xs font-medium text-destructive">
                            Only {remaining} {row.line.unit} left to order on this line.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="space-y-1 rounded-lg border border-border-soft bg-secondary/40 px-3 py-2.5 text-sm sm:px-4" data-testid="pom-summary">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{summary}</span>
                <span className="font-semibold">
                  Total <span className="tabular-nums">{formatMoney(total)}</span>
                </span>
              </div>
              {ready.length > 1 || (ready.length === 1 && groups.length === 1) ? (
                <ul className="text-xs text-muted-foreground">
                  {ready.map((group) => (
                    <li key={group.vendorId}>
                      {group.name}: {group.rows.length} line{group.rows.length === 1 ? "" : "s"} · {formatMoney(group.total)}
                      {vendorById.get(group.vendorId)?.email ? "" : " · no email on file (won't be emailed)"}
                    </li>
                  ))}
                </ul>
              ) : null}
              {unassigned && ready.length ? (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {unassigned.rows.length} ticked line{unassigned.rows.length === 1 ? " has" : "s have"} no vendor yet.
                </p>
              ) : null}
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" size="sm" disabled={Boolean(saving)} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button variant="outline" size="sm" disabled={Boolean(saving) || allOrdered} onClick={() => void submit("draft")} data-testid="pom-draft">
                {saving === "draft" ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save as Draft
              </Button>
              <Button size="sm" disabled={Boolean(saving) || allOrdered} onClick={() => void submit("send")} data-testid="pom-send">
                {saving === "send" ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create &amp; Send PO
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Self-contained "Order materials" button + dialog (estimate summary, anywhere a record id is known). */
export function OrderMaterialsButton({
  sourceType,
  sourceId,
  changeOrderId,
  className,
  label = "Order materials",
}: {
  sourceType: PoSourceType;
  sourceId: string;
  changeOrderId?: string;
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" className={cn("h-8", className)} onClick={() => setOpen(true)} data-testid="order-materials">
        {label}
      </Button>
      {open ? (
        <PoFromMaterialsDialog
          open
          onOpenChange={setOpen}
          sourceType={sourceType}
          sourceId={sourceId}
          changeOrderId={changeOrderId}
        />
      ) : null}
    </>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { CrmEntityPicker, FieldBlock, qtyProblem, round2, toDateInput } from "@/components/portal/purchase-orders/po-ui";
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
import { Textarea } from "@/components/ui/textarea";
import {
  createPurchaseOrder,
  updatePurchaseOrder,
  type PoInput,
  type PurchaseOrder,
} from "@/lib/api/purchase-orders-client";
import { formatMoney } from "@/lib/format";

type DraftLine = {
  key: string;
  id?: string;
  itemName: string;
  sku: string;
  unit: string;
  qtyOrdered: string;
  unitCost: string;
  qtyReceived: number;
  sourceLineId?: string;
};

const blankLine = (): DraftLine => ({
  key: Math.random().toString(36).slice(2),
  itemName: "",
  sku: "",
  unit: "ea",
  qtyOrdered: "1",
  unitCost: "",
  qtyReceived: 0,
});

/**
 * Create or edit a purchase order. Create: "Save as Draft" (no email) or "Create & Send PO" (Ordered +
 * itemized email to the vendor when it has an email; logged on the timeline). Edit of an ordered
 * PO emails the vendor the new version (checkbox, on by default).
 */
export function PoEditorDialog({
  open,
  onOpenChange,
  po,
  defaults,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Existing PO = edit mode. */
  po?: PurchaseOrder | null;
  /** Create mode prefill (vendor page → vendor fixed; job page → job fixed). */
  defaults?: {
    vendorId?: string;
    vendorName?: string;
    jobId?: string;
    jobNumber?: string;
    lockVendor?: boolean;
    title?: string;
    /** Prefilled lines (vendor catalog → Reorder). Pass a stable array (state / memo). */
    lines?: { itemName: string; sku?: string; unit?: string; qty?: number; unitCost?: number }[];
  };
  onSaved: (po: PurchaseOrder) => void;
}) {
  const editing = Boolean(po);
  const [vendor, setVendor] = useState({ id: "", label: "" });
  const [job, setJob] = useState({ id: "", label: "" });
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([blankLine()]);
  const [tax, setTax] = useState("");
  const [shipping, setShipping] = useState("");
  const [discount, setDiscount] = useState("");
  const [expected, setExpected] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [notifyVendor, setNotifyVendor] = useState(true);
  const [saving, setSaving] = useState<"" | "draft" | "send">("");

  useEffect(() => {
    if (!open) return;
    if (po) {
      setVendor({ id: po.vendorId, label: po.vendorName });
      setJob({ id: po.jobId || "", label: po.jobNumber || "" });
      setTitle(po.title || "");
      setLines(
        po.items.map((line) => ({
          key: line.id || Math.random().toString(36).slice(2),
          id: line.id,
          itemName: line.itemName,
          sku: line.sku || "",
          unit: line.unit || "ea",
          qtyOrdered: String(line.qtyOrdered),
          unitCost: String(line.unitCost),
          qtyReceived: line.qtyReceived || 0,
          sourceLineId: line.sourceLineId,
        })),
      );
      setTax(po.tax ? String(po.tax) : "");
      setShipping(po.shipping ? String(po.shipping) : "");
      setDiscount(po.discount ? String(po.discount) : "");
      setExpected(toDateInput(po.expectedDeliveryDate));
      setDeliveryAddress(po.deliveryAddress || "");
      setNotes(po.notes || "");
    } else {
      setVendor({ id: defaults?.vendorId || "", label: defaults?.vendorName || "" });
      setJob({ id: defaults?.jobId || "", label: defaults?.jobNumber || "" });
      setTitle(defaults?.title || "");
      setLines(
        defaults?.lines?.length
          ? defaults.lines.map((line) => ({
              ...blankLine(),
              itemName: line.itemName,
              sku: line.sku || "",
              unit: line.unit || "ea",
              qtyOrdered: String(line.qty ?? 1),
              unitCost: line.unitCost ? String(line.unitCost) : "",
            }))
          : [blankLine()],
      );
      setTax("");
      setShipping("");
      setDiscount("");
      setExpected("");
      setDeliveryAddress("");
      setNotes("");
    }
    setNotifyVendor(true);
    setSaving("");
  }, [open, po, defaults?.vendorId, defaults?.vendorName, defaults?.jobId, defaults?.jobNumber, defaults?.title, defaults?.lines]);

  const totals = useMemo(() => {
    // Each line is rounded to cents first, as the saved PO does.
    const subtotal = lines.reduce((sum, line) => sum + round2((Number(line.qtyOrdered) || 0) * (Number(line.unitCost) || 0)), 0);
    const total = Math.max(0, subtotal + (Number(tax) || 0) + (Number(shipping) || 0) - (Number(discount) || 0));
    return { subtotal: round2(subtotal), total: round2(total) };
  }, [lines, tax, shipping, discount]);

  function updateLine(key: string, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  async function save(mode: "draft" | "send") {
    if (saving) return;
    if (!vendor.id) {
      toast.error("Pick a vendor.");
      return;
    }
    const items = lines
      .filter((line) => line.itemName.trim())
      .map((line) => ({
        ...(line.id ? { id: line.id } : {}),
        itemName: line.itemName.trim(),
        sku: line.sku.trim(),
        unit: line.unit.trim() || "ea",
        qtyOrdered: Number(line.qtyOrdered) || 0,
        unitCost: round2(Number(line.unitCost) || 0),
        sourceLineId: line.sourceLineId || "",
      }));
    if (!items.length) {
      toast.error("Each item needs a name and a quantity above 0.");
      return;
    }
    const wrong = items.find((item) => qtyProblem(item.qtyOrdered));
    if (wrong) {
      toast.error(`"${wrong.itemName}" ${qtyProblem(wrong.qtyOrdered)}.`);
      return;
    }
    const bad = lines.find((line) => line.qtyReceived > 0 && (Number(line.qtyOrdered) || 0) < line.qtyReceived);
    if (bad) {
      toast.error(`"${bad.itemName}" already has ${bad.qtyReceived} received — order at least that many.`);
      return;
    }
    const body: PoInput = {
      title: title.trim(),
      items,
      tax: round2(Number(tax) || 0),
      shipping: round2(Number(shipping) || 0),
      discount: round2(Number(discount) || 0),
      jobId: job.id || null,
      expectedDeliveryDate: expected || null,
      deliveryAddress: deliveryAddress.trim(),
      notes: notes.trim(),
    };
    setSaving(mode);
    try {
      const saved = editing && po
        ? await updatePurchaseOrder(po.id, {
            ...body,
            ...(po.status === "draft" ? { vendorId: vendor.id } : {}),
            notifyVendor: Boolean(po.sentAt) && notifyVendor,
          })
        : await createPurchaseOrder({ ...body, vendorId: vendor.id, send: mode === "send", email: true });
      if (!editing) {
        toast.success(
          mode === "send"
            ? saved.vendorEmail
              ? `${saved.number} created as Ordered and emailed to ${saved.vendorEmail}.`
              : `${saved.number} created as Ordered. The vendor has no email on file, so nothing was sent.`
            : `${saved.number} saved as draft.`,
        );
      } else {
        toast.success(`${saved.number} updated.`);
      }
      onSaved(saved);
      onOpenChange(false);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSaving("");
    }
  }

  const vendorLocked = Boolean(defaults?.lockVendor) || (editing && po?.status !== "draft");

  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? null : onOpenChange(next))}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl" data-testid="po-editor">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${po?.number}` : "New purchase order"}</DialogTitle>
          <DialogDescription>
            {editing && po?.sentAt
              ? "The vendor already has this order. Saving can email them the updated version."
              : "Items, quantities and costs to order from the vendor."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldBlock label="Vendor" htmlFor="po-vendor">
            <CrmEntityPicker
              kind="vendor"
              id="po-vendor"
              value={vendor.id}
              selectedLabel={vendor.label}
              disabled={vendorLocked}
              onChange={(id, label) => setVendor({ id, label })}
            />
          </FieldBlock>
          <FieldBlock label="Job (optional)" htmlFor="po-job">
            <CrmEntityPicker
              kind="job"
              id="po-job"
              value={job.id}
              selectedLabel={job.label}
              allowClear
              onChange={(id, label) => setJob({ id, label: id ? label : "" })}
            />
          </FieldBlock>
          <FieldBlock label="Title (optional)" htmlFor="po-title" className="sm:col-span-2">
            <Input id="po-title" value={title} maxLength={200} placeholder="e.g. Rough-in materials" onChange={(e) => setTitle(e.target.value)} />
          </FieldBlock>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Items</p>
          {lines.map((line, index) => {
            const lineTotal = (Number(line.qtyOrdered) || 0) * (Number(line.unitCost) || 0);
            return (
              <div key={line.key} className="grid grid-cols-6 gap-2 rounded-md border border-border-soft p-2 sm:grid-cols-12" data-testid="po-line">
                <Input
                  aria-label={`Item ${index + 1} name`}
                  className="col-span-6 sm:col-span-4"
                  placeholder="Item"
                  value={line.itemName}
                  onChange={(e) => updateLine(line.key, { itemName: e.target.value })}
                />
                <Input
                  aria-label={`Item ${index + 1} SKU`}
                  className="col-span-3 sm:col-span-2"
                  placeholder="SKU"
                  value={line.sku}
                  onChange={(e) => updateLine(line.key, { sku: e.target.value })}
                />
                <Input
                  aria-label={`Item ${index + 1} unit`}
                  className="col-span-3 sm:col-span-1"
                  placeholder="ea"
                  value={line.unit}
                  onChange={(e) => updateLine(line.key, { unit: e.target.value })}
                />
                <Input
                  aria-label={`Item ${index + 1} quantity`}
                  className="col-span-2 sm:col-span-1"
                  type="number"
                  min={line.qtyReceived || 0}
                  step="any"
                  inputMode="decimal"
                  value={line.qtyOrdered}
                  onChange={(e) => updateLine(line.key, { qtyOrdered: e.target.value })}
                />
                <Input
                  aria-label={`Item ${index + 1} unit cost`}
                  className="col-span-2 sm:col-span-2"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  placeholder="Unit cost"
                  value={line.unitCost}
                  onChange={(e) => updateLine(line.key, { unitCost: e.target.value })}
                />
                <div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-2">
                  <span className="truncate text-sm font-semibold tabular-nums">{formatMoney(lineTotal)}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0"
                    aria-label={`Remove item ${index + 1}`}
                    disabled={lines.length === 1 || line.qtyReceived > 0}
                    onClick={() => setLines((current) => current.filter((row) => row.key !== line.key))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                {line.qtyReceived > 0 ? (
                  <p className="col-span-6 text-[11px] text-muted-foreground sm:col-span-12">
                    {line.qtyReceived} already received.
                  </p>
                ) : null}
              </div>
            );
          })}
          <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => setLines((current) => [...current, blankLine()])}>
            <Plus className="size-3.5" /> Add item
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <FieldBlock label="Tax" htmlFor="po-tax">
            <Input id="po-tax" type="number" min={0} step="0.01" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Shipping" htmlFor="po-shipping">
            <Input id="po-shipping" type="number" min={0} step="0.01" inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Discount" htmlFor="po-discount">
            <Input id="po-discount" type="number" min={0} step="0.01" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Needed by" htmlFor="po-expected">
            <Input id="po-expected" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Deliver to" htmlFor="po-deliver" className="col-span-2 sm:col-span-4">
            <Input id="po-deliver" value={deliveryAddress} maxLength={500} placeholder="Job site or shop address" onChange={(e) => setDeliveryAddress(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Notes for the vendor" htmlFor="po-notes" className="col-span-2 sm:col-span-4">
            <Textarea id="po-notes" rows={2} value={notes} maxLength={4000} onChange={(e) => setNotes(e.target.value)} />
          </FieldBlock>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-secondary/40 px-3 py-2 text-sm">
          <span className="text-muted-foreground">
            Subtotal <span className="font-semibold text-foreground tabular-nums">{formatMoney(totals.subtotal)}</span>
          </span>
          <span className="font-semibold">
            Total <span className="tabular-nums" data-testid="po-editor-total">{formatMoney(totals.total)}</span>
          </span>
        </div>

        {editing && po?.sentAt ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={notifyVendor} onChange={(e) => setNotifyVendor(e.target.checked)} />
            Email the updated purchase order to the vendor
          </label>
        ) : null}

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" disabled={Boolean(saving)} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {editing ? (
            <Button size="sm" disabled={Boolean(saving)} onClick={() => void save("draft")}>
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Save changes
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" disabled={Boolean(saving)} onClick={() => void save("draft")}>
                {saving === "draft" ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save as Draft
              </Button>
              <Button size="sm" disabled={Boolean(saving)} onClick={() => void save("send")} data-testid="po-create-send">
                {saving === "send" ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create &amp; Send PO
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

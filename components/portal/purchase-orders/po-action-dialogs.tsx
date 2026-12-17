"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { ATTACHMENT_ACCEPT_ATTRIBUTE, extractUploadedUrl, uploadAnyFile } from "@/components/api/uploadFile";
import { FieldBlock, newIdempotencyKey, qtyProblem, round2, roundQty, todayInput } from "@/components/portal/purchase-orders/po-ui";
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
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelPurchaseOrder,
  PAYMENT_METHOD_LABEL,
  receivePurchaseOrder,
  recordPurchaseOrderPayment,
  type PoPaymentMethod,
  type PurchaseOrder,
} from "@/lib/api/purchase-orders-client";
import { formatMoney } from "@/lib/format";

/** A date input value (yyyy-mm-dd) as noon local time, so the stored day never shifts by timezone. */
function dayToIso(day: string) {
  return day ? new Date(`${day}T12:00:00`).toISOString() : undefined;
}

// ------------------------------------------
// Receive items
// ------------------------------------------

export function PoReceiveDialog({
  open,
  onOpenChange,
  po,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  po: PurchaseOrder;
  onSaved: (po: PurchaseOrder) => void;
}) {
  const openLines = useMemo(
    () => po.items.filter((line) => roundQty(line.qtyOrdered - (line.qtyReceived || 0)) > 0),
    [po.items],
  );
  const [qty, setQty] = useState<Record<string, string>>({});
  const [day, setDay] = useState(todayInput());
  const [billNumber, setBillNumber] = useState("");
  const [note, setNote] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQty(Object.fromEntries(openLines.map((line) => [line.id as string, String(roundQty(line.qtyOrdered - (line.qtyReceived || 0)))])));
    setDay(todayInput());
    setBillNumber(po.supplierBillNumber || "");
    setNote("");
    setFileUrl("");
  }, [open, openLines, po.supplierBillNumber]);

  async function upload(file: File) {
    setUploading(true);
    try {
      const response = await uploadAnyFile(file);
      const url = extractUploadedUrl(response.data);
      if (!url) throw new Error("Upload failed.");
      setFileUrl(url);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    const typed = (line: (typeof openLines)[number]) => Number(qty[line.id as string]) || 0;
    const wrong = openLines.find((line) => typed(line) > 0 && qtyProblem(typed(line)));
    if (wrong) {
      toast.error(`"${wrong.itemName}" ${qtyProblem(typed(wrong))}.`);
      return;
    }
    const lines = openLines
      .map((line) => ({ lineId: line.id as string, qty: typed(line) }))
      .filter((row) => row.qty > 0);
    if (!lines.length) {
      toast.error("Enter a quantity received for at least one item.");
      return;
    }
    setSaving(true);
    try {
      const saved = await receivePurchaseOrder(po.id, {
        lines,
        receivedAt: dayToIso(day),
        billNumber: billNumber.trim(),
        attachmentUrl: fileUrl,
        note: note.trim(),
      });
      toast.success(saved.receiptStatus === "full" ? "All items received." : "Items received.");
      onSaved(saved);
      onOpenChange(false);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? null : onOpenChange(next))}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl" data-testid="po-receive-dialog">
        <DialogHeader>
          <DialogTitle>Receive items · {po.number}</DialogTitle>
          <DialogDescription>Enter what arrived. Leave a line at 0 if it hasn&apos;t arrived yet.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {openLines.length ? (
            openLines.map((line) => {
              const open = roundQty(line.qtyOrdered - (line.qtyReceived || 0));
              return (
                <div key={line.id} className="flex items-center gap-3 rounded-md border border-border-soft p-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{line.itemName}</p>
                    <p className="text-xs text-muted-foreground">
                      {line.qtyReceived || 0} of {line.qtyOrdered} {line.unit} received · {open} open
                    </p>
                  </div>
                  <Input
                    aria-label={`Quantity received for ${line.itemName}`}
                    className="w-24"
                    type="number"
                    min={0}
                    max={open}
                    step="any"
                    inputMode="decimal"
                    value={qty[line.id as string] ?? ""}
                    onChange={(e) => setQty((current) => ({ ...current, [line.id as string]: e.target.value }))}
                  />
                </div>
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">Everything on this order was received.</p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldBlock label="Received on" htmlFor="rcv-date">
            <Input id="rcv-date" type="date" value={day} max={todayInput()} onChange={(e) => setDay(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Supplier bill / invoice #" htmlFor="rcv-bill">
            <Input id="rcv-bill" value={billNumber} maxLength={80} onChange={(e) => setBillNumber(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Bill or receipt file (optional)" className="sm:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm" className="h-8" disabled={uploading}>
                <label className="cursor-pointer">
                  {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />}
                  {fileUrl ? "Replace file" : "Attach file"}
                  <input
                    type="file"
                    className="sr-only"
                    accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
                    data-testid="rcv-file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void upload(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </Button>
              {fileUrl ? (
                <a href={fileUrl} target="_blank" rel="noreferrer" className="truncate text-xs text-primary underline">
                  File attached
                </a>
              ) : null}
            </div>
          </FieldBlock>
          <FieldBlock label="Note" htmlFor="rcv-note" className="sm:col-span-2">
            <Textarea id="rcv-note" rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          </FieldBlock>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" disabled={saving || uploading || !openLines.length} onClick={() => void save()}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "Attach file" button for a bill / receipt; uploads at once and hands back the URL. */
function AttachFileField({
  label,
  url,
  onUrl,
  onUploading,
  testId,
}: {
  label: string;
  url: string;
  onUrl: (url: string) => void;
  onUploading?: (busy: boolean) => void;
  testId?: string;
}) {
  const [uploading, setUploading] = useState(false);
  async function upload(file: File) {
    setUploading(true);
    onUploading?.(true);
    try {
      const response = await uploadAnyFile(file);
      const next = extractUploadedUrl(response.data);
      if (!next) throw new Error("Upload failed.");
      onUrl(next);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setUploading(false);
      onUploading?.(false);
    }
  }
  return (
    <FieldBlock label={label} className="col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm" className="h-8" disabled={uploading}>
          <label className="cursor-pointer">
            {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />}
            {url ? "Replace file" : "Attach file"}
            <input
              type="file"
              className="sr-only"
              accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
              data-testid={testId}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
                e.target.value = "";
              }}
            />
          </label>
        </Button>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="truncate text-xs text-primary underline">
            File attached
          </a>
        ) : null}
      </div>
    </FieldBlock>
  );
}

// ------------------------------------------
// Record payment
// ------------------------------------------

export function PoPaymentDialog({
  open,
  onOpenChange,
  po,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  po: PurchaseOrder;
  onSaved: (po: PurchaseOrder) => void;
}) {
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(todayInput());
  const [method, setMethod] = useState<PoPaymentMethod>("check");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [notifyVendor, setNotifyVendor] = useState(false);
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(po.balanceDue ? String(po.balanceDue) : "");
    setDay(todayInput());
    setMethod("check");
    setReference("");
    setNote("");
    setNotifyVendor(Boolean(po.vendorEmail));
    setKey(newIdempotencyKey());
    setFileUrl("");
  }, [open, po.balanceDue, po.vendorEmail]);

  const value = round2(Number(amount) || 0);
  const after = round2(Math.max(0, po.balanceDue - value));

  async function save() {
    if (!(value > 0)) {
      toast.error("Enter a payment amount greater than $0.");
      return;
    }
    if (value > po.balanceDue + 0.005) {
      toast.error(`The balance due is ${formatMoney(po.balanceDue)}.`);
      return;
    }
    setSaving(true);
    try {
      const saved = await recordPurchaseOrderPayment(po.id, {
        amount: value,
        paidAt: dayToIso(day),
        method,
        reference: reference.trim(),
        note: note.trim(),
        idempotencyKey: key,
        notifyVendor,
        attachmentUrl: fileUrl,
      });
      toast.success(saved.paymentStatus === "paid" ? `${po.number} is paid in full.` : `Payment recorded. ${formatMoney(saved.balanceDue)} still due.`);
      onSaved(saved);
      onOpenChange(false);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? null : onOpenChange(next))}>
      <DialogContent className="sm:max-w-md" data-testid="po-payment-dialog">
        <DialogHeader>
          <DialogTitle>Record payment · {po.number}</DialogTitle>
          <DialogDescription>
            Total {formatMoney(po.total)} · paid {formatMoney(po.amountPaid)} · due {formatMoney(po.balanceDue)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <FieldBlock label="Amount" htmlFor="pay-amount" className="col-span-2 sm:col-span-1">
            <Input
              id="pay-amount"
              type="number"
              min={0.01}
              max={po.balanceDue}
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FieldBlock>
          <FieldBlock label="Paid on" htmlFor="pay-date" className="col-span-2 sm:col-span-1">
            <Input id="pay-date" type="date" value={day} max={todayInput()} onChange={(e) => setDay(e.target.value)} />
          </FieldBlock>
          <FieldBlock label="Method" htmlFor="pay-method" className="col-span-2 sm:col-span-1">
            <OptionSelect
              id="pay-method"
              value={method}
              onValueChange={(next) => setMethod(next as PoPaymentMethod)}
              options={(Object.keys(PAYMENT_METHOD_LABEL) as PoPaymentMethod[]).map((key) => ({
                value: key,
                label: PAYMENT_METHOD_LABEL[key],
              }))}
            />
          </FieldBlock>
          <FieldBlock label="Reference #" htmlFor="pay-ref" className="col-span-2 sm:col-span-1">
            <Input id="pay-ref" value={reference} maxLength={120} placeholder="Check # / transaction ID" onChange={(e) => setReference(e.target.value)} />
          </FieldBlock>
          <AttachFileField label="Payment receipt (optional)" url={fileUrl} onUrl={setFileUrl} onUploading={setUploading} testId="pay-file" />
          <FieldBlock label="Note" htmlFor="pay-note" className="col-span-2">
            <Textarea id="pay-note" rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          </FieldBlock>
        </div>
        <p className="rounded-md bg-secondary/40 px-3 py-2 text-sm">
          Balance after this payment: <span className="font-semibold tabular-nums">{formatMoney(after)}</span>
          {after === 0 && value > 0 ? <span className="ml-1 text-emerald-700 dark:text-emerald-400">(paid in full)</span> : null}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={notifyVendor}
            disabled={!po.vendorEmail}
            onChange={(e) => setNotifyVendor(e.target.checked)}
          />
          {po.vendorEmail ? `Email a payment notice to ${po.vendorEmail}` : "Vendor has no email on file"}
        </label>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" disabled={saving || uploading} onClick={() => void save()}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------
// Cancel
// ------------------------------------------

export function PoCancelDialog({
  open,
  onOpenChange,
  po,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  po: PurchaseOrder;
  onSaved: (po: PurchaseOrder) => void;
}) {
  const [reason, setReason] = useState("");
  const [notifyVendor, setNotifyVendor] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setNotifyVendor(true);
    }
  }, [open]);

  async function save() {
    setSaving(true);
    try {
      const saved = await cancelPurchaseOrder(po.id, { reason: reason.trim(), notifyVendor: Boolean(po.sentAt) && notifyVendor });
      toast.success(`${po.number} cancelled.`);
      onSaved(saved);
      onOpenChange(false);
    } catch (error) {
      toast.error(extractErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? null : onOpenChange(next))}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel {po.number}?</DialogTitle>
          <DialogDescription>Nothing was received or paid on this order yet, so it can be cancelled.</DialogDescription>
        </DialogHeader>
        <FieldBlock label="Reason (optional)" htmlFor="po-cancel-reason">
          <Textarea id="po-cancel-reason" rows={2} value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} />
        </FieldBlock>
        {po.sentAt ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={notifyVendor} onChange={(e) => setNotifyVendor(e.target.checked)} />
            Email the cancellation to the vendor
          </label>
        ) : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={() => onOpenChange(false)}>
            Keep order
          </Button>
          <Button variant="destructive" size="sm" disabled={saving} onClick={() => void save()}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Cancel order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

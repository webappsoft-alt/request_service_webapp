"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  MailWarning,
  PackageCheck,
  Pencil,
  Send,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PoCancelDialog, PoPaymentDialog, PoReceiveDialog } from "@/components/portal/purchase-orders/po-action-dialogs";
import { PoEditorDialog } from "@/components/portal/purchase-orders/po-editor-dialog";
import { MoneyTile, PoStatusBadge } from "@/components/portal/purchase-orders/po-ui";
import { FileBadge } from "@/components/portal/purchase-orders/vendor-purchasing";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CenteredSpinner } from "@/components/ui/spinner";
import {
  deletePurchaseOrder,
  emailPurchaseOrder,
  getPurchaseOrder,
  PAYMENT_METHOD_LABEL,
  sendPurchaseOrder,
  type PurchaseOrder,
} from "@/lib/api/purchase-orders-client";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PurchaseOrderDetailView({ id }: { id: string }) {
  const router = useRouter();
  const [po, setPo] = useState<PurchaseOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "send" | "order" | "email" | "delete">("");
  const [dialog, setDialog] = useState<"" | "edit" | "receive" | "pay" | "cancel">("");

  const load = useCallback(async () => {
    try {
      setPo(await getPurchaseOrder(id));
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!po) {
    return error ? (
      <div className="rounded-md border border-border-soft bg-card p-6">
        <h1 className="text-lg font-semibold">{error}</h1>
        <Button asChild size="sm" className="mt-4 h-8">
          <Link href="/pro/dashboard/vendors">Back to vendors</Link>
        </Button>
      </div>
    ) : (
      <div className="rounded-md border border-border-soft bg-card">
        <CenteredSpinner label="Loading purchase order" className="min-h-[22rem]" />
      </div>
    );
  }

  const cancelled = po.status === "cancelled";
  const canReceive = Boolean(po.sentAt) && !cancelled && po.receiptStatus !== "full";
  const canPay = Boolean(po.sentAt) && !cancelled && po.balanceDue > 0;
  const canEdit = !cancelled && po.status !== "paid";
  const canCancel = !cancelled && !po.receipts.length && !po.payments.length;

  async function markOrdered(email: boolean) {
    if (!po) return;
    setBusy(email ? "send" : "order");
    try {
      const next = await sendPurchaseOrder(po.id, email);
      setPo(next);
      const last = next.timeline.at(-1);
      if (email && last?.emailStatus && last.emailStatus !== "sent") toast.warning(last.message);
      else toast.success(email ? `${po.number} emailed to the vendor.` : `${po.number} marked as ordered.`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy("");
    }
  }

  async function resend() {
    if (!po) return;
    setBusy("email");
    try {
      const { po: next, emailStatus } = await emailPurchaseOrder(po.id);
      setPo(next);
      if (emailStatus === "sent") toast.success("Emailed the vendor.");
      else toast.warning(next.timeline.at(-1)?.message || "Email not sent.");
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    if (!po) return;
    setBusy("delete");
    try {
      await deletePurchaseOrder(po.id);
      toast.success(`${po.number} deleted.`);
      router.push(`/pro/dashboard/vendors/${po.vendorId}?tab=purchase-orders`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
      setBusy("");
    }
  }

  const receiptPct = po.total > 0 ? Math.min(100, Math.round((po.receivedValue / po.total) * 100)) : 0;
  const paidPct = po.total > 0 ? Math.min(100, Math.round((po.amountPaid / po.total) * 100)) : 0;

  return (
    <div className="space-y-4" data-testid="po-detail">
      <div className="rounded-md border border-border-soft bg-card p-4 sm:p-5">
        <Link
          href={`/pro/dashboard/vendors/${po.vendorId}?tab=purchase-orders`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {po.vendorName || "Vendor"}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold sm:text-2xl" data-testid="po-number">
                {po.number}
              </h1>
              <PoStatusBadge status={po.status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {po.title || "Purchase order"} ·{" "}
              <Link href={`/pro/dashboard/vendors/${po.vendorId}`} className="font-medium text-foreground hover:underline">
                {po.vendorName}
              </Link>
              {po.vendorEmail ? <span className="hidden sm:inline"> ({po.vendorEmail})</span> : null}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
              {po.jobId ? (
                <Link href={`/pro/dashboard/jobs/${po.jobId}?tab=costing`} className="rounded-full bg-secondary px-2 py-0.5 font-medium hover:underline">
                  Job {po.jobNumber}
                </Link>
              ) : null}
              {po.changeOrderNumber ? (
                <Link href={po.jobId ? `/pro/dashboard/jobs/${po.jobId}?tab=change-orders` : "#"} className="rounded-full bg-secondary px-2 py-0.5 font-medium hover:underline">
                  Change order {po.changeOrderNumber}
                </Link>
              ) : null}
              {po.estimateNumber ? <span className="rounded-full bg-secondary px-2 py-0.5 font-medium">Estimate {po.estimateNumber}</span> : null}
              {po.expectedDeliveryDate ? <span className="rounded-full bg-secondary px-2 py-0.5">Needed by {formatDate(po.expectedDeliveryDate)}</span> : null}
              {po.supplierBillNumber ? <span className="rounded-full bg-secondary px-2 py-0.5">Bill {po.supplierBillNumber}</span> : null}
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
            {!po.sentAt && !cancelled ? (
              <>
                <Button size="sm" className="h-8" disabled={Boolean(busy)} onClick={() => void markOrdered(true)} data-testid="po-send">
                  {busy === "send" ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                  Email to vendor
                </Button>
                <Button variant="outline" size="sm" className="h-8" disabled={Boolean(busy)} onClick={() => void markOrdered(false)}>
                  {busy === "order" ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                  Mark ordered
                </Button>
              </>
            ) : null}
            {canReceive ? (
              <Button size="sm" className="h-8" onClick={() => setDialog("receive")} data-testid="po-receive">
                <PackageCheck className="size-3.5" /> Receive items
              </Button>
            ) : null}
            {canPay ? (
              <Button size="sm" variant={canReceive ? "outline" : "default"} className="h-8" onClick={() => setDialog("pay")} data-testid="po-pay">
                <Wallet className="size-3.5" /> Record payment
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8" disabled={Boolean(busy)}>
                  More
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {canEdit ? (
                  <DropdownMenuItem onSelect={() => setDialog("edit")}>
                    <Pencil className="size-3.5" /> Edit order
                  </DropdownMenuItem>
                ) : null}
                {po.sentAt ? (
                  <DropdownMenuItem onSelect={() => void resend()}>
                    <Mail className="size-3.5" /> Email vendor again
                  </DropdownMenuItem>
                ) : null}
                {canCancel ? (
                  <DropdownMenuItem onSelect={() => setDialog("cancel")}>
                    <XCircle className="size-3.5" /> Cancel order
                  </DropdownMenuItem>
                ) : null}
                {po.status === "draft" ? (
                  <DropdownMenuItem onSelect={() => void remove()} className="text-destructive">
                    <Trash2 className="size-3.5" /> Delete draft
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MoneyTile label="Order total" value={po.total} hint={`${po.items.length} item${po.items.length === 1 ? "" : "s"}`} />
        <MoneyTile label="Received" value={po.receivedValue} hint={`${receiptPct}% of the order`} />
        <MoneyTile label="Paid" value={po.amountPaid} hint={`${paidPct}% of the order`} tone={po.amountPaid > 0 ? "good" : "default"} />
        <MoneyTile label="Balance due" value={po.balanceDue} tone={po.balanceDue > 0 && !cancelled ? "warn" : "default"} hint={cancelled ? "Cancelled" : po.balanceDue === 0 && po.total > 0 ? "Nothing owed" : undefined} />
      </div>

      <section className="rounded-md border border-border-soft bg-card">
        <h2 className="border-b border-border-soft px-4 py-3 text-sm font-bold">Items</h2>
        {/* Phones: one card per line + totals (the table needs ~560px). */}
        <ul className="divide-y divide-border-soft sm:hidden">
          {po.items.map((line) => {
            const full = (line.qtyReceived || 0) >= line.qtyOrdered;
            return (
              <li key={line.id} className="px-4 py-2.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-medium">{line.itemName}</p>
                  <p className="shrink-0 font-semibold tabular-nums">{formatMoney(line.total)}</p>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {line.qtyOrdered} {line.unit} × {formatMoney(line.unitCost)} ·{" "}
                  <span className={cn(full ? "text-emerald-700 dark:text-emerald-400" : line.qtyReceived ? "text-amber-700 dark:text-amber-400" : "")}>
                    {line.qtyReceived || 0} received
                  </span>
                  {line.sku ? ` · SKU ${line.sku}` : ""}
                </p>
              </li>
            );
          })}
          <li className="space-y-1 px-4 py-2.5 text-sm tabular-nums">
            {[
              { label: "Subtotal", value: po.subtotal, show: true },
              { label: "Tax", value: po.tax, show: Boolean(po.tax) },
              { label: "Shipping", value: po.shipping, show: Boolean(po.shipping) },
              { label: "Discount", value: -po.discount, show: Boolean(po.discount) },
            ]
              .filter((row) => row.show)
              .map((row) => (
                <p key={row.label} className="flex justify-between text-muted-foreground">
                  <span>{row.label}</span>
                  <span>{row.value < 0 ? `−${formatMoney(-row.value)}` : formatMoney(row.value)}</span>
                </p>
              ))}
            <p className="flex justify-between font-bold">
              <span>Total</span>
              <span>{formatMoney(po.total)}</span>
            </p>
          </li>
        </ul>
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-[11px] tracking-wider text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-2 font-semibold">Item</th>
                <th className="px-2 py-2 text-right font-semibold">Ordered</th>
                <th className="px-2 py-2 text-right font-semibold">Received</th>
                <th className="px-2 py-2 text-right font-semibold">Unit cost</th>
                <th className="px-4 py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {po.items.map((line) => {
                const full = (line.qtyReceived || 0) >= line.qtyOrdered;
                return (
                  <tr key={line.id} className="border-t border-border-soft">
                    <td className="px-4 py-2">
                      <p className="font-medium">{line.itemName}</p>
                      {line.sku ? <p className="text-xs text-muted-foreground">SKU {line.sku}</p> : null}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">
                      {line.qtyOrdered} {line.unit}
                    </td>
                    <td className={cn("px-2 py-2 text-right tabular-nums", full ? "text-emerald-700 dark:text-emerald-400" : line.qtyReceived ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
                      {line.qtyReceived || 0}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatMoney(line.unitCost)}</td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums">{formatMoney(line.total)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="text-sm">
              <tr className="border-t border-border-soft">
                <td colSpan={4} className="px-4 py-1.5 text-right text-muted-foreground">Subtotal</td>
                <td className="px-4 py-1.5 text-right tabular-nums">{formatMoney(po.subtotal)}</td>
              </tr>
              {po.tax ? (
                <tr>
                  <td colSpan={4} className="px-4 py-1 text-right text-muted-foreground">Tax</td>
                  <td className="px-4 py-1 text-right tabular-nums">{formatMoney(po.tax)}</td>
                </tr>
              ) : null}
              {po.shipping ? (
                <tr>
                  <td colSpan={4} className="px-4 py-1 text-right text-muted-foreground">Shipping</td>
                  <td className="px-4 py-1 text-right tabular-nums">{formatMoney(po.shipping)}</td>
                </tr>
              ) : null}
              {po.discount ? (
                <tr>
                  <td colSpan={4} className="px-4 py-1 text-right text-muted-foreground">Discount</td>
                  <td className="px-4 py-1 text-right tabular-nums">−{formatMoney(po.discount)}</td>
                </tr>
              ) : null}
              <tr>
                <td colSpan={4} className="px-4 py-2 text-right font-bold">Total</td>
                <td className="px-4 py-2 text-right font-bold tabular-nums" data-testid="po-total">{formatMoney(po.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {po.notes ? <p className="border-t border-border-soft px-4 py-3 text-sm text-muted-foreground">Notes: {po.notes}</p> : null}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-md border border-border-soft bg-card">
          <h2 className="border-b border-border-soft px-4 py-3 text-sm font-bold">Deliveries ({po.receipts.length})</h2>
          {po.receipts.length ? (
            <ul className="divide-y divide-border-soft">
              {[...po.receipts].reverse().map((receipt) => (
                <li key={receipt._id} className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{formatDate(receipt.receivedAt)}</span>
                    <span className="tabular-nums">{formatMoney(receipt.value)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {receipt.lines.map((line) => `${line.qty} × ${line.itemName}`).join(", ")}
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {receipt.billNumber ? <span>Bill {receipt.billNumber}</span> : null}
                    {receipt.attachmentUrl ? (
                      <FileBadge href={receipt.attachmentUrl} label="View bill" />
                    ) : null}
                    {receipt.note ? <span>{receipt.note}</span> : null}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-muted-foreground">Nothing received yet.</p>
          )}
        </section>

        <section className="rounded-md border border-border-soft bg-card">
          <h2 className="border-b border-border-soft px-4 py-3 text-sm font-bold">Payments ({po.payments.length})</h2>
          {po.payments.length ? (
            <ul className="divide-y divide-border-soft" data-testid="po-payments">
              {[...po.payments].reverse().map((payment) => (
                <li key={payment._id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">{formatDate(payment.paidAt)}</p>
                    <p className="text-xs text-muted-foreground">
                      {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
                      {payment.reference ? ` · ref ${payment.reference}` : ""}
                      {payment.note ? ` · ${payment.note}` : ""}
                    </p>
                    {payment.attachmentUrl ? (
                      <div className="mt-1">
                        <FileBadge href={payment.attachmentUrl} label="View receipt" kind="payment" />
                      </div>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold tabular-nums">{formatMoney(payment.amount)}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">Balance {formatMoney(payment.balanceAfter)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-muted-foreground">No payments yet.</p>
          )}
        </section>
      </div>

      <section className="rounded-md border border-border-soft bg-card">
        <h2 className="border-b border-border-soft px-4 py-3 text-sm font-bold">Timeline</h2>
        <ol className="divide-y divide-border-soft" data-testid="po-timeline">
          {[...po.timeline].reverse().map((entry) => (
            <li key={entry._id} className="flex gap-3 px-4 py-2.5 text-sm">
              {entry.type === "email" ? (
                entry.emailStatus === "sent" ? (
                  <Mail className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="Email sent" />
                ) : (
                  <MailWarning className="mt-0.5 size-4 shrink-0 text-amber-600" aria-label="Email not sent" />
                )
              ) : (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary/60" aria-hidden />
              )}
              <div className="min-w-0">
                <p>{entry.message}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(entry.at)}
                  {entry.actor ? ` · ${entry.actor}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <PoEditorDialog open={dialog === "edit"} onOpenChange={(open) => setDialog(open ? "edit" : "")} po={po} onSaved={setPo} />
      <PoReceiveDialog open={dialog === "receive"} onOpenChange={(open) => setDialog(open ? "receive" : "")} po={po} onSaved={setPo} />
      <PoPaymentDialog open={dialog === "pay"} onOpenChange={(open) => setDialog(open ? "pay" : "")} po={po} onSaved={setPo} />
      <PoCancelDialog open={dialog === "cancel"} onOpenChange={(open) => setDialog(open ? "cancel" : "")} po={po} onSaved={setPo} />
    </div>
  );
}

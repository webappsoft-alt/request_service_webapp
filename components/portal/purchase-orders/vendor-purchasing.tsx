"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Plus, Receipt, RotateCcw } from "lucide-react";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PoEditorDialog } from "@/components/portal/purchase-orders/po-editor-dialog";
import { MoneyTile, PoStatusBadge } from "@/components/portal/purchase-orders/po-ui";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { getVendorLedger, PAYMENT_METHOD_LABEL, type VendorCatalogItem, type VendorLedger } from "@/lib/api/purchase-orders-client";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export type VendorPurchasingView = "orders" | "items" | "payments" | "catalog" | "documents";

/** Small link chip to an uploaded bill / receipt (opens in a new tab). */
export function FileBadge({ href, label, kind = "bill" }: { href: string; label: string; kind?: "bill" | "payment" }) {
  const Icon = kind === "payment" ? Receipt : FileText;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-5 items-center gap-1 rounded-full bg-sky-50 px-2 text-[11px] font-semibold whitespace-nowrap text-sky-800 hover:bg-sky-100 hover:underline dark:bg-sky-500/15 dark:text-sky-300"
      data-testid="file-badge"
    >
      <Icon className="size-3" aria-hidden />
      {label}
    </a>
  );
}

/**
 * Vendor file → Purchase orders / Items & deliveries / Payments / Inventory (catalog of items ordered
 * before, with Reorder) / Attachments (PO bills + payment receipts). One ledger request feeds all
 * views and the totals strip (purchased, paid, balance due).
 */
export function VendorPurchasing({
  vendorId,
  vendorName,
  view,
}: {
  vendorId: string;
  vendorName: string;
  view: VendorPurchasingView;
}) {
  const router = useRouter();
  const [ledger, setLedger] = useState<VendorLedger | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  /** Lines for "Reorder" (null = blank new PO). Kept in state so the editor gets a stable array. */
  const [reorderLines, setReorderLines] = useState<VendorCatalogItem[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const reorderDefaults = useMemo(
    () => ({
      vendorId,
      vendorName,
      lockVendor: true,
      title: reorderLines?.length ? "Reorder" : undefined,
      lines: reorderLines?.map((item) => ({ itemName: item.itemName, sku: item.sku, unit: item.unit, qty: 1, unitCost: item.lastUnitCost || item.avgUnitCost })),
    }),
    [vendorId, vendorName, reorderLines],
  );
  function startReorder(items: VendorCatalogItem[] | null) {
    setReorderLines(items);
    setCreating(true);
  }

  const load = useCallback(async () => {
    try {
      setLedger(await getVendorLedger(vendorId));
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [vendorId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!ledger) {
    return error ? (
      <p className="rounded-md border border-border-soft bg-card p-6 text-sm text-destructive">{error}</p>
    ) : (
      <div className="rounded-md border border-border-soft bg-card">
        <CenteredSpinner label="Loading purchasing history" className="min-h-[14rem]" />
      </div>
    );
  }

  const { totals } = ledger;
  const catalog = ledger.catalog || [];
  const documents = ledger.documents || [];
  const billsForPo = (poId: string) => documents.filter((doc) => doc.kind === "bill" && doc.poId === poId);

  return (
    <div className="space-y-4" data-testid="vendor-purchasing">
      <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", view === "documents" && "hidden")}>
        <MoneyTile label="Total purchased" value={totals.purchased} hint={`${totals.orders} order${totals.orders === 1 ? "" : "s"}${totals.drafts ? ` · ${totals.drafts} draft${totals.drafts === 1 ? "" : "s"}` : ""}`} />
        <MoneyTile label="Received" value={totals.received} />
        <MoneyTile label="Total paid" value={totals.paid} tone={totals.paid > 0 ? "good" : "default"} />
        <MoneyTile
          label="Balance due"
          value={totals.balanceDue}
          tone={totals.balanceDue > 0 ? "warn" : "default"}
          hint={totals.openOrders ? `${totals.openOrders} open order${totals.openOrders === 1 ? "" : "s"}` : "Nothing owed"}
        />
      </div>

      {view === "orders" ? (
        <section className="rounded-md border border-border-soft bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft px-4 py-3">
            <div>
              <h2 className="text-sm font-bold">Purchase orders</h2>
              <p className="text-xs text-muted-foreground">Open one to receive items, pay it, or email the vendor.</p>
            </div>
            <Button size="sm" className="h-8" onClick={() => startReorder(null)} data-testid="vendor-new-po">
              <Plus className="size-3.5" /> New purchase order
            </Button>
          </div>
          {ledger.purchaseOrders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-[11px] tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-2 font-semibold">PO</th>
                    <th className="px-2 py-2 font-semibold">Status</th>
                    <th className="px-2 py-2 font-semibold">Linked to</th>
                    <th className="px-2 py-2 font-semibold">Date</th>
                    <th className="px-2 py-2 text-right font-semibold">Total</th>
                    <th className="px-2 py-2 text-right font-semibold">Paid</th>
                    <th className="px-4 py-2 text-right font-semibold">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.purchaseOrders.map((po) => (
                    <tr
                      key={po.id}
                      className="cursor-pointer border-t border-border-soft hover:bg-muted/40"
                      onClick={() => router.push(`/pro/dashboard/purchase-orders/${po.id}`)}
                    >
                      <td className="px-4 py-2">
                        <Link href={`/pro/dashboard/purchase-orders/${po.id}`} className="font-semibold text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
                          {po.number}
                        </Link>
                        <p className="max-w-[16rem] truncate text-xs text-muted-foreground">
                          {po.title || po.items.map((line) => line.itemName).join(", ")}
                        </p>
                      </td>
                      <td className="px-2 py-2">
                        <PoStatusBadge status={po.status} />
                      </td>
                      <td className="px-2 py-2 text-xs">
                        {po.jobId ? (
                          <Link href={`/pro/dashboard/jobs/${po.jobId}?tab=costing`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                            {po.jobNumber}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                        {po.changeOrderNumber ? <span className="block text-muted-foreground">CO {po.changeOrderNumber}</span> : null}
                      </td>
                      <td className="px-2 py-2 text-xs whitespace-nowrap">{formatDate(po.sentAt || po.createdAt)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatMoney(po.total)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatMoney(po.amountPaid)}</td>
                      <td className={cn("px-4 py-2 text-right font-semibold tabular-nums", po.balanceDue > 0 && po.status !== "cancelled" && po.status !== "draft" && "text-amber-700 dark:text-amber-400")}>
                        {po.status === "cancelled" ? "—" : formatMoney(po.balanceDue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No purchase orders with {vendorName} yet.</p>
          )}
          {ledger.legacyOrders.length ? (
            <div className="border-t border-border-soft px-4 py-3">
              <p className="text-xs font-semibold text-muted-foreground">Earlier orders (before purchase order tracking — not counted in the totals)</p>
              <ul className="mt-2 space-y-1 text-sm">
                {ledger.legacyOrders.map((order) => (
                  <li key={order.id} className="flex flex-wrap justify-between gap-2">
                    <span>
                      <span className="font-medium">{order.number}</span> · {order.description}
                      <span className="text-xs text-muted-foreground"> · {order.status.replace(/_/g, " ")} · {formatDate(order.issuedAt)}</span>
                    </span>
                    <span className="tabular-nums">{formatMoney(order.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {view === "items" ? (
        <section className="rounded-md border border-border-soft bg-card">
          <div className="border-b border-border-soft px-4 py-3">
            <h2 className="text-sm font-bold">Items &amp; deliveries</h2>
            <p className="text-xs text-muted-foreground">Everything ordered from this vendor, newest first.</p>
          </div>
          {ledger.items.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead className="text-left text-[11px] tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Item</th>
                    <th className="px-2 py-2 font-semibold">PO</th>
                    <th className="px-2 py-2 text-right font-semibold">Ordered</th>
                    <th className="px-2 py-2 text-right font-semibold">Received</th>
                    <th className="px-2 py-2 text-right font-semibold">Unit cost</th>
                    <th className="px-2 py-2 font-semibold">Delivered</th>
                    <th className="px-4 py-2 font-semibold">Bill</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.items.map((item, index) => (
                    <tr key={`${item.poId}-${index}`} className="border-t border-border-soft">
                      <td className="px-4 py-2">
                        <p className="font-medium">{item.itemName}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.sku ? `SKU ${item.sku} · ` : ""}
                          {formatDate(item.orderedAt)}
                          {item.jobNumber ? ` · ${item.jobNumber}` : ""}
                        </p>
                      </td>
                      <td className="px-2 py-2 text-xs">
                        <Link href={`/pro/dashboard/purchase-orders/${item.poId}`} className="font-semibold text-primary hover:underline">
                          {item.poNumber}
                        </Link>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {item.qtyOrdered} {item.unit}
                      </td>
                      <td className={cn("px-2 py-2 text-right tabular-nums", item.qtyReceived >= item.qtyOrdered ? "text-emerald-700 dark:text-emerald-400" : item.qtyReceived ? "text-amber-700" : "text-muted-foreground")}>
                        {item.qtyReceived}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatMoney(item.unitCost)}</td>
                      <td className="px-2 py-2 text-xs whitespace-nowrap">{item.lastReceivedAt ? formatDate(item.lastReceivedAt) : "—"}</td>
                      <td className="px-4 py-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1">
                          {item.billNumbers.length ? <span>{item.billNumbers.join(", ")}</span> : null}
                          {(item.attachments || []).map((url, i) => (
                            <FileBadge key={url} href={url} label={(item.attachments || []).length > 1 ? `View bill ${i + 1}` : "View bill"} />
                          ))}
                          {!item.billNumbers.length && !(item.attachments || []).length ? "—" : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No items ordered yet.</p>
          )}
        </section>
      ) : null}

      {view === "payments" ? (
        <section className="rounded-md border border-border-soft bg-card">
          <div className="border-b border-border-soft px-4 py-3">
            <h2 className="text-sm font-bold">Payments</h2>
            <p className="text-xs text-muted-foreground">Every full or partial payment to this vendor.</p>
          </div>
          {ledger.payments.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm" data-testid="vendor-payments">
                <thead className="text-left text-[11px] tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Date</th>
                    <th className="px-2 py-2 font-semibold">PO</th>
                    <th className="px-2 py-2 font-semibold">Method</th>
                    <th className="px-2 py-2 font-semibold">Reference</th>
                    <th className="px-2 py-2 font-semibold">Receipt / bill</th>
                    <th className="px-2 py-2 text-right font-semibold">Amount</th>
                    <th className="px-4 py-2 text-right font-semibold">Balance after</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.payments.map((payment) => (
                    <tr key={payment.id} className="border-t border-border-soft">
                      <td className="px-4 py-2 whitespace-nowrap">{formatDate(payment.paidAt)}</td>
                      <td className="px-2 py-2 text-xs">
                        <Link href={`/pro/dashboard/purchase-orders/${payment.poId}`} className="font-semibold text-primary hover:underline">
                          {payment.poNumber}
                        </Link>
                      </td>
                      <td className="px-2 py-2 text-xs">{PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}</td>
                      <td className="px-2 py-2 text-xs">{payment.reference || "—"}</td>
                      <td className="px-2 py-2 text-xs">
                        <div className="flex flex-wrap gap-1">
                          {payment.attachmentUrl ? <FileBadge href={payment.attachmentUrl} label="View receipt" kind="payment" /> : null}
                          {billsForPo(payment.poId).map((doc, i, all) => (
                            <FileBadge key={doc.id} href={doc.url} label={all.length > 1 ? `View bill ${i + 1}` : "View bill"} />
                          ))}
                          {!payment.attachmentUrl && !billsForPo(payment.poId).length ? <span className="text-muted-foreground">—</span> : null}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums">{formatMoney(payment.amount)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatMoney(payment.balanceAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No payments to this vendor yet.</p>
          )}
        </section>
      ) : null}

      {view === "catalog" ? (
        <section className="rounded-md border border-border-soft bg-card" data-testid="vendor-catalog">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft px-4 py-3">
            <div>
              <h2 className="text-sm font-bold">Items you buy from {vendorName}</h2>
              <p className="text-xs text-muted-foreground">
                Built from your purchase orders (drafts and cancelled orders left out). Prices are what you paid.
              </p>
            </div>
            <Button
              size="sm"
              className="h-8"
              disabled={!picked.size}
              onClick={() => startReorder(catalog.filter((item) => picked.has(item.key)))}
              data-testid="catalog-reorder-selected"
            >
              <RotateCcw className="size-3.5" /> Reorder{picked.size ? ` (${picked.size})` : ""}
            </Button>
          </div>
          {catalog.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-[11px] tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="w-8 px-4 py-2" aria-label="Select" />
                    <th className="px-2 py-2 font-semibold">Item</th>
                    <th className="px-2 py-2 text-right font-semibold">Orders</th>
                    <th className="px-2 py-2 text-right font-semibold">Qty bought</th>
                    <th className="px-2 py-2 text-right font-semibold">Avg unit cost</th>
                    <th className="px-2 py-2 text-right font-semibold">Last cost</th>
                    <th className="px-2 py-2 font-semibold">Last ordered</th>
                    <th className="px-4 py-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {catalog.map((item) => (
                    <tr key={item.key} className="border-t border-border-soft" data-testid="catalog-row">
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          aria-label={`Select ${item.itemName}`}
                          checked={picked.has(item.key)}
                          onChange={(e) =>
                            setPicked((current) => {
                              const next = new Set(current);
                              if (e.target.checked) next.add(item.key);
                              else next.delete(item.key);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-2">
                        <p className="font-medium">{item.itemName}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.sku ? `SKU ${item.sku} · ` : ""}per {item.unit}
                        </p>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{item.orders}</td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {item.qtyOrdered} {item.unit}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums">{formatMoney(item.avgUnitCost)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatMoney(item.lastUnitCost)}</td>
                      <td className="px-2 py-2 text-xs whitespace-nowrap">
                        {item.lastOrderedAt ? formatDate(item.lastOrderedAt) : "—"}
                        {item.lastPoId ? (
                          <>
                            {" · "}
                            <Link href={`/pro/dashboard/purchase-orders/${item.lastPoId}`} className="font-semibold text-primary hover:underline">
                              {item.lastPoNumber}
                            </Link>
                          </>
                        ) : null}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => startReorder([item])} data-testid="catalog-reorder">
                          <RotateCcw className="size-3" /> Reorder
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              Nothing ordered from {vendorName} yet. Items show here once a purchase order is sent.
            </p>
          )}
        </section>
      ) : null}

      {view === "documents" ? (
        <section className="rounded-md border border-border-soft bg-card" data-testid="vendor-documents">
          <div className="border-b border-border-soft px-4 py-3">
            <h2 className="text-sm font-bold">Purchase order bills &amp; receipts</h2>
            <p className="text-xs text-muted-foreground">Added on their own when you attach a file on Receive items or Record payment.</p>
          </div>
          {documents.length ? (
            <ul className="divide-y divide-border-soft">
              {documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm" data-testid="vendor-document">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {doc.kind === "payment" ? "Payment receipt" : "Supplier bill"}
                      {doc.reference ? <span className="text-muted-foreground"> · {doc.reference}</span> : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <Link href={`/pro/dashboard/purchase-orders/${doc.poId}`} className="font-semibold text-primary hover:underline">
                        {doc.poNumber}
                      </Link>{" "}
                      · {formatDate(doc.at)} · <span className="tabular-nums">{formatMoney(doc.amount)}</span>
                    </p>
                  </div>
                  <FileBadge href={doc.url} label={doc.kind === "payment" ? "View receipt" : "View bill"} kind={doc.kind} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              No bills or receipts yet. Attach one when you receive items or record a payment on a purchase order.
            </p>
          )}
        </section>
      ) : null}

      <PoEditorDialog
        open={creating}
        onOpenChange={setCreating}
        defaults={reorderDefaults}
        onSaved={(po) => router.push(`/pro/dashboard/purchase-orders/${po.id}`)}
      />
    </div>
  );
}

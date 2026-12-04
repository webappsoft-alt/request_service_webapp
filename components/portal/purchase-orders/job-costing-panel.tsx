"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PackagePlus, Plus } from "lucide-react";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PoEditorDialog } from "@/components/portal/purchase-orders/po-editor-dialog";
import { PoFromMaterialsDialog } from "@/components/portal/purchase-orders/po-from-materials-dialog";
import { MoneyTile, PoStatusBadge } from "@/components/portal/purchase-orders/po-ui";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { getJobCosting, type JobCosting } from "@/lib/api/purchase-orders-client";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Job → Costing & POs: revenue vs vendor materials vs labour (crew pay earned + fixed contractor
 * terms) and net profit, plus the job's purchase orders and "Order materials".
 */
export function JobCostingPanel({ jobId, jobNumber, locked = false }: { jobId: string; jobNumber: string; locked?: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<JobCosting | null>(null);
  const [error, setError] = useState("");
  const [fromMaterials, setFromMaterials] = useState(false);
  const [blank, setBlank] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getJobCosting(jobId));
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return error ? (
      <p className="rounded-md border border-border-soft bg-card p-6 text-sm text-destructive">{error}</p>
    ) : (
      <div className="rounded-md border border-border-soft bg-card">
        <CenteredSpinner label="Loading job costing" className="min-h-[14rem]" />
      </div>
    );
  }

  const costs = data.materials.ordered + data.labour.total;
  const bar = (value: number) => (data.revenue > 0 ? Math.min(100, Math.max(0, (value / data.revenue) * 100)) : 0);

  return (
    <div className="space-y-4" data-testid="job-costing">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MoneyTile
          label="Revenue"
          value={data.revenue}
          hint={data.revenueBreakdown.changeOrders ? `incl. ${formatMoney(data.revenueBreakdown.changeOrders)} change orders` : "Job line items"}
        />
        <MoneyTile
          label="Vendor materials"
          value={data.materials.ordered}
          hint={`${formatMoney(data.materials.paid)} paid · ${formatMoney(data.materials.balance)} due`}
        />
        <MoneyTile
          label="Labour & contractors"
          value={data.labour.total}
          hint={`${formatMoney(data.labour.paidOut)} paid out`}
        />
        <MoneyTile
          label="Net profit"
          value={data.net}
          tone={data.net < 0 ? "bad" : data.net > 0 ? "good" : "default"}
          hint={data.margin === null ? "No revenue yet" : `${data.margin}% margin`}
        />
      </div>

      <section className="rounded-md border border-border-soft bg-card p-4">
        <p className="text-sm font-bold">Where the money goes</p>
        <p className="text-xs text-muted-foreground">
          Revenue − vendor materials (ordered POs) − labour (crew pay earned on this job + fixed contractor terms).
        </p>
        <div className="mt-3 space-y-2 text-xs">
          {[
            { label: "Vendor materials", value: data.materials.ordered, className: "bg-sky-600" },
            { label: "Technicians", value: data.labour.technicians, className: "bg-indigo-600" },
            { label: "Contractors", value: data.labour.contractors, className: "bg-violet-600" },
            { label: "Profit", value: Math.max(0, data.net), className: "bg-emerald-600" },
          ].map((row) => (
            <div key={row.label} className="grid grid-cols-[7.5rem_1fr_5.5rem] items-center gap-2">
              <span className="truncate text-muted-foreground">{row.label}</span>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${row.label} ${formatMoney(row.value)}`}>
                <div className={cn("h-full rounded-full", row.className)} style={{ width: `${bar(row.value)}%` }} />
              </div>
              <span className="text-right font-semibold tabular-nums">{formatMoney(row.value)}</span>
            </div>
          ))}
        </div>
        {costs > data.revenue && data.revenue > 0 ? (
          <p className="mt-3 text-xs font-medium text-rose-700 dark:text-rose-400">Costs are above revenue on this job.</p>
        ) : null}
        {data.materials.drafts ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {formatMoney(data.materials.drafts)} in draft purchase orders isn&apos;t counted until it is ordered.
          </p>
        ) : null}
      </section>

      <section className="rounded-md border border-border-soft bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft px-4 py-3">
          <div>
            <h2 className="text-sm font-bold">Vendor purchase orders</h2>
            <p className="text-xs text-muted-foreground">Materials ordered for {jobNumber}.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="h-8" disabled={locked} onClick={() => setFromMaterials(true)} data-testid="job-po-from-materials">
              <PackagePlus className="size-3.5" /> Order materials
            </Button>
            <Button variant="outline" size="sm" className="h-8" disabled={locked} onClick={() => setBlank(true)}>
              <Plus className="size-3.5" /> Blank PO
            </Button>
          </div>
        </div>
        {data.purchaseOrders.length ? (
          <ul className="divide-y divide-border-soft">
            {data.purchaseOrders.map((po) => (
              <li key={po.id}>
                <Link
                  href={`/pro/dashboard/purchase-orders/${po.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-muted/40"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-primary">{po.number}</span>{" "}
                    <span className="text-muted-foreground">· {po.vendorName}</span>
                    {po.changeOrderNumber ? <span className="text-muted-foreground"> · CO {po.changeOrderNumber}</span> : null}
                    <span className="block text-xs text-muted-foreground">
                      {po.title || "Purchase order"} · {formatDate(po.sentAt || po.createdAt)}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <PoStatusBadge status={po.status} />
                    <span className="text-right">
                      <span className="block font-semibold tabular-nums">{formatMoney(po.total)}</span>
                      {po.status !== "cancelled" && po.balanceDue > 0 ? (
                        <span className="block text-xs text-amber-700 tabular-nums dark:text-amber-400">{formatMoney(po.balanceDue)} due</span>
                      ) : null}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No purchase orders yet. Use “Order materials” to order this job&apos;s material lines from a vendor.
          </p>
        )}
      </section>

      <PoFromMaterialsDialog
        open={fromMaterials}
        onOpenChange={(open) => {
          setFromMaterials(open);
          if (!open) void load();
        }}
        sourceType="job"
        sourceId={jobId}
      />
      <PoEditorDialog
        open={blank}
        onOpenChange={setBlank}
        defaults={{ jobId, jobNumber }}
        onSaved={(po) => router.push(`/pro/dashboard/purchase-orders/${po.id}`)}
      />
    </div>
  );
}

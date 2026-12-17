"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { COVERAGE, WarrantyDialog, labelOf } from "@/components/account/customer-home-dialogs";
import { useConfirmRemove } from "@/components/account/use-confirm-remove";
import { useCustomerHome } from "@/components/account/use-customer-home";
import { usePaged } from "@/components/account/use-customer-orders";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { Button } from "@/components/ui/button";
import type { CustomerHome, HomeEquipment, HomeWarranty, ProHomeWarranty, WarrantyType } from "@/lib/api/customer-portal";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const WARRANTY_TYPES: Record<WarrantyType, string> = {
  labor: "Labor",
  product: "Product / equipment",
  both: "Parts & labor",
  general: "General",
};

const DAY = 24 * 60 * 60 * 1000;

/** Covered through the whole last day. */
function endText(endsAt?: string | null) {
  if (!endsAt) return { label: "No end date", tone: "text-muted-foreground" };
  const left = new Date(endsAt).getTime() + DAY - Date.now();
  if (left < 0) return { label: `Ended ${formatShortDate(endsAt)}`, tone: "text-destructive" };
  if (left < 60 * DAY) return { label: `Ends ${formatShortDate(endsAt)}`, tone: "text-amber-600 dark:text-amber-400" };
  return { label: `Until ${formatShortDate(endsAt)}`, tone: "text-foreground" };
}

/** Every warranty of one equipment item: labor, product, and the older single "warranty until" date. */
export function EquipmentWarrantyLines({ item, home }: { item: HomeEquipment; home: CustomerHome }) {
  const linked = (row: { equipmentId?: string | null }) => Boolean(item._id) && row.equipmentId === item._id;
  const lines = [
    ...(home.proWarranties || []).filter((row) => linked(row) && !row.hidden),
    ...home.warranties.filter(linked),
  ].map((row) => ({ label: WARRANTY_TYPES[row.type || "general"], endsAt: row.endsAt }));
  if (item.warrantyUntil) lines.push({ label: lines.length ? WARRANTY_TYPES.general : "", endsAt: item.warrantyUntil });
  if (!lines.length) return <span className="text-muted-foreground">None</span>;
  return (
    <span className="grid gap-0.5">
      {lines.map((line, i) => {
        const end = endText(line.endsAt);
        return (
          <span key={i} className="whitespace-nowrap">
            {line.label ? <span className="text-muted-foreground">{line.label}: </span> : null}
            <span className={end.tone}>{end.label}</span>
          </span>
        );
      })}
    </span>
  );
}

type Row = { key: string; title: string; covers: string; equipment: string; from: string; endsAt?: string | null; notes?: string } & (
  | { kind: "own"; index: number }
  | { kind: "pro"; entry: ProHomeWarranty }
  | { kind: "equipment" }
);

function warrantyRows(home: CustomerHome | null, showHidden: boolean): Row[] {
  if (!home) return [];
  const equipmentName = (id?: string | null) => home.equipment.find((item) => item._id && item._id === id)?.name || "";
  const end = (row: Row) => (row.endsAt ? new Date(row.endsAt).getTime() : Infinity);
  const tracked: Row[] = [
    ...home.warranties.map((item, index) => ({
      kind: "own" as const,
      key: item._id || String(index),
      index,
      title: item.title,
      covers: labelOf(COVERAGE, item.coverage || "other"),
      equipment: equipmentName(item.equipmentId),
      from: item.providerName || "",
      endsAt: item.endsAt,
      notes: item.notes,
    })),
    ...(home.proWarranties || [])
      .filter((entry) => showHidden || !entry.hidden)
      .map((entry) => ({
        kind: "pro" as const,
        key: entry.id,
        entry,
        title: entry.title,
        covers: WARRANTY_TYPES[entry.type],
        equipment: equipmentName(entry.equipmentId) || entry.equipmentName,
        from: `Added by ${entry.addedBy.companyName}`,
        endsAt: entry.endsAt,
        notes: entry.notes,
      })),
  ];
  return [
    ...tracked.sort((a, b) => end(a) - end(b)),
    ...home.equipment
      .filter((item) => item.warrantyUntil)
      .map((item) => ({
        kind: "equipment" as const,
        key: `eq-${item._id || item.name}`,
        title: item.name,
        covers: WARRANTY_TYPES.general,
        equipment: "",
        from: "Date on the equipment",
        endsAt: item.warrantyUntil,
      })),
  ];
}

/**
 * All warranties in one table: the customer's own (edit / remove), what Pros added after a job
 * (hide only) and the single dates kept on equipment. Used by My home and the Service history
 * window; `frame` puts the Add button and the list in that page's card or window.
 */
export function CustomerWarranties({ frame }: { frame: (action: ReactNode, body: ReactNode) => ReactNode }) {
  const { home, error, saving, saveSection, setHidden } = useCustomerHome();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const confirmRemove = useConfirmRemove();
  const warranties = home?.warranties || [];
  const hiddenCount = (home?.proWarranties || []).filter((entry) => entry.hidden).length;
  const rows = useMemo(() => warrantyRows(home, showHidden), [home, showHidden]);
  const paged = usePaged(rows);

  async function save(value: HomeWarranty) {
    const list = [...warranties];
    if (typeof editing === "number") list[editing] = value;
    else list.push(value);
    if (await saveSection("warranties", list)) setEditing(null);
  }
  function remove(index: number) {
    confirmRemove.ask({
      title: "Remove this warranty?",
      description: `“${warranties[index]?.title || "This warranty"}” will be removed from your warranties.`,
      action: () => saveSection("warranties", warranties.filter((_, i) => i !== index), "Removed"),
    });
  }

  const action = (
    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditing("new")} disabled={!home}>
      <Plus className="size-3.5" /> Add warranty
    </Button>
  );

  const body = error ? (
    <p className="text-sm text-destructive">{error}</p>
  ) : !home ? (
    <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> Loading…
    </p>
  ) : (
    <>
      {rows.length ? (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-input text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Warranty</th>
                <th className="px-2 py-2 font-medium">Covers</th>
                <th className="px-2 py-2 font-medium">From</th>
                <th className="px-2 py-2 font-medium">Ends</th>
                <th className="py-2 pl-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-input">
              {paged.pageItems.map((row) => {
                const end = endText(row.endsAt);
                const hidden = row.kind === "pro" && row.entry.hidden;
                return (
                  <tr key={row.key} className={cn(hidden && "opacity-60")}>
                    <td className="max-w-64 py-2.5 pr-2">
                      <span className="block font-medium break-words">{row.title}</span>
                      {row.equipment ? <span className="block text-xs text-muted-foreground">{row.equipment}</span> : null}
                      {row.notes ? <span className="block text-xs break-words text-muted-foreground">{row.notes}</span> : null}
                    </td>
                    <td className="px-2 py-2.5">{row.covers}</td>
                    <td className="px-2 py-2.5 text-muted-foreground">{row.from || "—"}</td>
                    <td className={cn("px-2 py-2.5 whitespace-nowrap", end.tone)}>{end.label}</td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      {row.kind === "own" ? (
                        <>
                          <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${row.title}`} onClick={() => setEditing(row.index)}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${row.title}`}
                            disabled={saving}
                            onClick={() => remove(row.index)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      ) : row.kind === "pro" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          aria-label={`${hidden ? "Show" : "Hide"} ${row.title}`}
                          disabled={saving}
                          onClick={() => void setHidden(row.entry.id, !hidden)}
                        >
                          {hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                          {hidden ? "Show" : "Hide"}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <PortalPagination className="px-0" page={paged.page} pageSize={paged.pageSize} total={paged.total} onPageChange={paged.setPage} itemName="warranties" />
        </div>
      ) : (
        <p className="py-2 text-sm text-muted-foreground">No warranties yet. Add a labor or product warranty to keep track of when it ends.</p>
      )}
      {hiddenCount ? (
        <Button size="sm" variant="ghost" className="-ml-2 h-7 px-2 text-xs" aria-expanded={showHidden} onClick={() => setShowHidden((open) => !open)}>
          {showHidden ? "Don't show hidden" : `Show hidden (${hiddenCount})`}
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      {frame(action, body)}
      {editing !== null ? (
        <WarrantyDialog
          key={String(editing)}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={typeof editing === "number" ? warranties[editing] : { title: "" }}
          equipment={home?.equipment || []}
          saving={saving}
          onSave={(value) => void save(value)}
        />
      ) : null}
      {confirmRemove.dialog}
    </>
  );
}

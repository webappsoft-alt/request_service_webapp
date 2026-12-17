"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { AssignPropertyDialog, COVERAGE, WarrantyDialog, labelOf } from "@/components/account/customer-home-dialogs";
import {
  editedRows, homeForm, inProperty, knownProperty, linkedEquipmentName, propertyName, recordProperty,
  sourceWork, warrantyEnd, type HomeAssignment, type HomeForm,
} from "@/components/account/customer-home-records";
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

export function SourceWorkLink({ entry }: { entry: { orderId?: string | null; jobId?: string | null } }) {
  const work = sourceWork(entry);
  if (!work) return null;
  return work.href ? (
    <Link href={work.href} className="block text-xs text-primary hover:underline" title={work.id}>{work.label}</Link>
  ) : <span className="block text-xs text-muted-foreground">{work.label}</span>;
}

/** Every warranty of one equipment item: labor, product, and the older single "warranty until" date. */
export function EquipmentWarrantyLines({ item, home }: { item: HomeEquipment; home: CustomerHome }) {
  const scope = recordProperty(home, item);
  const linked = (row: HomeWarranty | ProHomeWarranty) => Boolean(item._id) && row.equipmentId === item._id && inProperty(home, row, scope);
  const lines = [
    ...(home.proWarranties || []).filter((row) => linked(row) && !row.hidden),
    ...home.warranties.filter(linked),
  ].map((row) => ({ label: WARRANTY_TYPES[row.type || "general"], endsAt: row.endsAt }));
  if (item.warrantyUntil) lines.push({ label: lines.length ? WARRANTY_TYPES.general : "", endsAt: item.warrantyUntil });
  if (!lines.length) return <span className="text-muted-foreground">None</span>;
  return (
    <span className="grid gap-0.5">
      {lines.map((line, i) => {
        const end = warrantyEnd(line.endsAt);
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

type Row = { key: string; title: string; covers: string; equipment: string; from: string; startsAt?: string | null; endsAt?: string | null; notes?: string } & (
  | { kind: "own"; entry: HomeWarranty }
  | { kind: "pro"; entry: ProHomeWarranty }
  | { kind: "equipment"; entry: HomeEquipment }
);

function warrantyRows(home: CustomerHome | null, showHidden: boolean, propertyId?: string | null): Row[] {
  if (!home) return [];
  const end = (row: Row) => (row.endsAt ? new Date(row.endsAt).getTime() : Infinity);
  const tracked: Row[] = [
    ...home.warranties.filter((item) => inProperty(home, item, propertyId)).map((item, index) => ({
      kind: "own" as const,
      key: `own-${item._id || index}`,
      entry: item,
      title: item.title,
      covers: labelOf(COVERAGE, item.coverage || "other"),
      equipment: linkedEquipmentName(home.equipment, item),
      from: item.providerName || "",
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      notes: item.notes,
    })),
    ...(home.proWarranties || [])
      .filter((entry) => inProperty(home, entry, propertyId) && (showHidden || !entry.hidden))
      .map((entry) => ({
        kind: "pro" as const,
        key: entry.id,
        entry,
        title: entry.title,
        covers: WARRANTY_TYPES[entry.type],
        equipment: linkedEquipmentName(home.equipment, entry),
        from: `Added by ${entry.addedBy.companyName}`,
        startsAt: entry.startsAt,
        endsAt: entry.endsAt,
        notes: entry.notes,
      })),
  ];
  return [
    ...tracked.sort((a, b) => end(a) - end(b)),
    ...home.equipment
      .filter((item) => item.warrantyUntil && inProperty(home, item, propertyId))
      .map((item) => ({
        kind: "equipment" as const,
        entry: item,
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
 * (hide / file unassigned entries only) and the single dates kept on equipment. My home passes
 * an explicit property or null; Service history omits the scope to show the whole account.
 */
export function CustomerWarranties({ frame, propertyId }: { frame: (action: ReactNode, body: ReactNode) => ReactNode; propertyId?: string | null }) {
  const { home, error, saving, saveSection, setHidden, assignProperty } = useCustomerHome();
  const [editing, setEditing] = useState<HomeForm<HomeWarranty> | null>(null);
  const [assignment, setAssignment] = useState<HomeAssignment | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const confirmRemove = useConfirmRemove();
  const hiddenCount = home?.proWarranties?.filter((entry) => entry.hidden && inProperty(home, entry, propertyId)).length || 0;
  const rows = useMemo(() => warrantyRows(home, showHidden, propertyId), [home, showHidden, propertyId]);
  const paged = usePaged(rows);

  function edit(entry?: HomeWarranty) {
    if (home) setEditing(homeForm(home.warranties, entry, { title: "", propertyId: propertyId ?? null }));
  }
  async function save(value: HomeWarranty) {
    if (editing && await saveSection("warranties", editedRows(editing, value), "Saved", editing.baseline)) setEditing(null);
  }
  function remove(entry: HomeWarranty) {
    if (!home) return;
    const baseline = home.warranties;
    confirmRemove.ask({
      title: "Remove this warranty?",
      description: `“${entry.title}” will be removed from your warranties.`,
      action: () => saveSection("warranties", baseline.filter((row) => row !== entry), "Removed", baseline),
    });
  }
  function assign(row: Exclude<Row, { kind: "equipment" }>) {
    if (!home) return;
    const baseline = home.warranties;
    setAssignment({
      name: row.title, subject: { kind: "entry", entry: row.entry },
      save: row.kind === "pro" ? (id) => assignProperty(row.entry.id, id)
        : (id) => saveSection("warranties", baseline.map((item) => item === row.entry ? { ...item, propertyId: id } : item), "Assigned", baseline),
    });
  }

  const action = (
    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => edit()} disabled={!home || saving}>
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
                <th className="px-2 py-2 font-medium">Coverage period</th>
                <th className="py-2 pl-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-input">
              {paged.pageItems.map((row) => {
                const end = warrantyEnd(row.endsAt);
                const hidden = row.kind === "pro" && row.entry.hidden;
                const location = recordProperty(home, row.entry);
                const property = home.properties.find((item) => item._id && item._id === location);
                return (
                  <tr key={row.key} className={cn(hidden && "opacity-60")}>
                    <td className="max-w-64 py-2.5 pr-2">
                      <span className="block font-medium break-words">{row.title}</span>
                      {propertyId === undefined ? <span className="block text-xs text-muted-foreground">{property ? propertyName(property) : "Unassigned"}</span> : null}
                      {row.equipment ? <span className="block text-xs text-muted-foreground">{row.equipment}</span> : null}
                      {!location && row.kind === "pro" && knownProperty(home.properties, row.entry.propertyId) ? (
                        <span className="block text-xs text-muted-foreground">The equipment and issued property differ. Ask the issuing pro to correct the link.</span>
                      ) : null}
                      {row.notes ? <span className="block text-xs break-words text-muted-foreground">{row.notes}</span> : null}
                    </td>
                    <td className="px-2 py-2.5">{row.covers}</td>
                    <td className="px-2 py-2.5 text-muted-foreground">
                      {row.from || "—"}
                      {row.kind === "pro" && row.entry.createdAt ? <span className="block text-xs">Added {formatShortDate(row.entry.createdAt)}</span> : null}
                      {row.kind !== "equipment" ? <SourceWorkLink entry={row.entry} /> : null}
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap">
                      {row.startsAt ? <span className="block text-xs text-muted-foreground">Starts {formatShortDate(row.startsAt)}</span> : null}
                      <span className={end.tone}>{end.label}</span>
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      {!location && row.kind !== "equipment" && (row.kind === "own" || !knownProperty(home.properties, row.entry.propertyId)) ? (
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" aria-label={`Assign property for ${row.title}`}
                          disabled={saving} onClick={() => assign(row)}>Assign property</Button>
                      ) : null}
                      {row.kind === "own" ? (
                        <>
                          <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${row.title}`} onClick={() => edit(row.entry)}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${row.title}`}
                            disabled={saving}
                            onClick={() => remove(row.entry)}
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
      {editing && home ? (
        <WarrantyDialog
          key={editing.initial._id || "new"}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.initial}
          home={home}
          chooseProperty={propertyId === undefined && !editing.original}
          saving={saving}
          onSave={(value) => void save(value)}
        />
      ) : null}
      {assignment && home ? <AssignPropertyDialog home={home} assignment={assignment} saving={saving} onClose={() => setAssignment(null)} /> : null}
      {confirmRemove.dialog}
    </>
  );
}

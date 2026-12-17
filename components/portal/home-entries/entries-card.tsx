"use client";

import { useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { DeleteConfirmDialog } from "@/components/portal/delete-confirm-dialog";
import {
  AddEntryButtons,
  HomeEntryDraftsEditor,
  VARIANT_LABEL,
  VariantIcon,
  draftFrom,
  draftToInput,
  draftsValid,
  entryDates,
  newDraft,
  useWorkEquipment,
  variantOf,
  type EntryDraft,
} from "@/components/portal/home-entries/drafts-editor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  createHomeEntry,
  listHomeEntries,
  recordNoLaborWarranty,
  removeHomeEntry,
  updateHomeEntry,
  type HomeEntry,
  type HomeEntryList,
  type HomeEntryRef,
  type HomeEntryWork,
} from "@/lib/api/home-entries";
import { invalidateCached, useCachedResource } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

/** Reload every page showing entries (a job's entries also show on its invoice). */
export const refreshHomeEntries = () => invalidateCached("home-entries:");

/**
 * Pro: warranties and reminders for the customer's My home, on a completed job or order and on its
 * invoice until that is paid in full. Not shown before the work is complete, nor afterwards when
 * none were added. `version` = the record's status, so the card reloads when it changes.
 */
export function HomeEntriesCard({ workRef, version = "", className }: { workRef: HomeEntryRef; version?: string; className?: string }) {
  const { data } = useCachedResource<HomeEntryList>(
    `home-entries:${Object.entries(workRef)[0].join(":")}:${version}`,
    () => listHomeEntries(workRef),
    { errorText: extractErrorMessage },
  );
  const [form, setForm] = useState<{ draft: EntryDraft; id?: string } | null>(null);
  const [removing, setRemoving] = useState<HomeEntry | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data?.work) return null;
  const { items, work, laborDecision } = data;
  const { open, message } = data.window;
  if (!open && !items.length && !laborDecision) return null;

  async function recordNone() {
    if (!work || busy) return;
    setBusy(true);
    try {
      await recordNoLaborWarranty(work);
      toast.success("Recorded: no labor warranty applies.");
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
      refreshHomeEntries();
    }
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await removeHomeEntry(removing.id);
      toast.success("Removed from the customer's My home.");
      setRemoving(null);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
      refreshHomeEntries();
    }
  }

  return (
    <section className={cn("overflow-hidden rounded-md border border-border-soft bg-card print:hidden", className)}>
      <div className="border-b border-border-soft px-4 py-3">
        <h2 className="text-sm font-semibold">Warranties &amp; reminders</h2>
        <p className="mt-1 text-sm">
          {laborDecision === "issued" ? "Labor warranty issued." : laborDecision === "not_applicable" ? "No labor warranty applies." :
            data.needsLaborDecision ? "Before issuing the original invoice, add a labor warranty or record that none applies." : "No labor warranty decision on record."}
        </p>
        <p className="text-xs text-muted-foreground">
          {open ? "Equipment warranties and reminders are optional. Published entries appear in the customer's My home." : message}
        </p>
      </div>
      {items.length ? (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-border-soft text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 pl-4 font-medium">What</th>
                <th className="px-2 py-2 font-medium">Equipment</th>
                <th className="px-2 py-2 font-medium">Dates</th>
                <th className="py-2 pr-4 pl-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-soft">
              {items.map((entry) => {
                const variant = variantOf(entry);
                return (
                  <tr key={entry.id}>
                    <td className="max-w-64 py-2.5 pr-2 pl-4">
                      <span className="flex items-start gap-2">
                        <VariantIcon variant={variant} className="mt-0.5" />
                        <span className="min-w-0">
                          <span className="block font-medium break-words">{entry.title}</span>
                          {entry.title !== VARIANT_LABEL[variant] ? (
                            <span className="block text-xs text-muted-foreground">{VARIANT_LABEL[variant]}</span>
                          ) : null}
                          {entry.notes ? <span className="block text-xs break-words text-muted-foreground">{entry.notes}</span> : null}
                        </span>
                      </span>
                    </td>
                    <td className="px-2 py-2.5">{entry.equipmentName || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-2 py-2.5 whitespace-nowrap">{entryDates(entry)}</td>
                    <td className="py-2.5 pr-4 pl-2 text-right whitespace-nowrap">
                      {open ? (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            aria-label={`Edit ${entry.title}`}
                            onClick={() => setForm({ draft: draftFrom(entry), id: entry.id })}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${entry.title}`}
                            onClick={() => setRemoving(entry)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {open ? (
        <div className={cn("flex flex-wrap gap-2 px-4 py-3", items.length && "border-t border-border-soft")}>
          <AddEntryButtons disabled={busy} onAdd={(variant) => setForm({ draft: newDraft(variant) })} />
          {!laborDecision ? (
            <Button type="button" size="sm" variant="outline" className="h-8" disabled={busy} onClick={() => void recordNone()}>
              Record no labor warranty applies
            </Button>
          ) : null}
        </div>
      ) : null}

      {form ? <EntryDialog key={form.draft.key} work={work} initial={form.draft} id={form.id} onClose={() => setForm(null)} /> : null}
      <DeleteConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(next) => !next && setRemoving(null)}
        title="Remove this?"
        description={`“${removing?.title || ""}” will no longer show in the customer's My home.`}
        confirmLabel="Remove"
        loadingLabel="Removing…"
        loading={busy}
        onConfirm={remove}
      />
    </section>
  );
}

function EntryDialog({ work, initial, id, onClose }: { work: HomeEntryWork; initial: EntryDraft; id?: string; onClose: () => void }) {
  const equipment = useWorkEquipment(work);
  const [draft, setDraft] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const label = VARIANT_LABEL[draft.variant].toLowerCase();

  async function save() {
    setTouched(true);
    if (!draftsValid([draft])) return;
    setSaving(true);
    try {
      const input = draftToInput(draft, equipment);
      if (id) await updateHomeEntry(id, input);
      else await createHomeEntry(work, input);
      toast.success(id ? "Saved." : "Added to the customer's My home.");
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
      refreshHomeEntries();
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{id ? `Edit ${label}` : `Add a ${label}`}</DialogTitle>
          <DialogDescription>The customer sees it in My home, marked as added by your company.</DialogDescription>
        </DialogHeader>
        <HomeEntryDraftsEditor single work={work} drafts={[draft]} onChange={([next]) => setDraft(next)} disabled={saving} showErrors={touched} />
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={saving} onClick={() => void save()}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {id ? "Save" : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

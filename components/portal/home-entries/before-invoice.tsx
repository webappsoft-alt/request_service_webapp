"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import {
  HomeEntryDraftsEditor,
  draftToInput,
  draftsValid,
  useWorkEquipment,
  type EntryDraft,
} from "@/components/portal/home-entries/drafts-editor";
import { refreshHomeEntries } from "@/components/portal/home-entries/entries-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createHomeEntry, listHomeEntries, type HomeEntryRef, type HomeEntryWork } from "@/lib/api/home-entries";

type Step = "convert" | "send";
type Ask = { work: HomeEntryWork; step: Step; resolve: (goOn: boolean) => void };

/** Set while BeforeInvoicePrompt is mounted. */
let showPrompt: ((ask: Ask) => void) | null = null;
/** How long to wait for the list before letting the invoice go on without asking. */
const WAIT_MS = 4000;

const skipKey = (work: HomeEntryWork) => `home-entries-skipped:${work.jobId || work.orderId}`;
function wasSkipped(work: HomeEntryWork) {
  try {
    return sessionStorage.getItem(skipKey(work)) === "1";
  } catch {
    return false;
  }
}

/**
 * Call before converting to an invoice or sending one. Asks the Pro whether to add a warranty or
 * reminder, only when the work is complete, none were added and they haven't skipped it already.
 * Resolves false only when the Pro closes the window (then nothing happens). Any problem here
 * resolves true, so it never stops an invoice.
 */
export async function askBeforeInvoice(ref: HomeEntryRef, step: Step): Promise<boolean> {
  if (!showPrompt) return true;
  try {
    const slow = new Promise<null>((resolve) => setTimeout(() => resolve(null), WAIT_MS));
    const list = await Promise.race([listHomeEntries(ref), slow]);
    if (!list?.work || !list.window.open || list.items.length || wasSkipped(list.work)) return true;
    const { work } = list;
    return await new Promise<boolean>((resolve) => {
      if (showPrompt) showPrompt({ work, step, resolve });
      else resolve(true);
    });
  } catch {
    return true;
  }
}

/** Mounted once in the Pro portal; askBeforeInvoice() opens it. */
export function BeforeInvoicePrompt() {
  const [ask, setAsk] = useState<Ask | null>(null);
  useEffect(() => {
    showPrompt = setAsk;
    return () => {
      showPrompt = null;
    };
  }, []);
  if (!ask) return null;
  return (
    <PromptDialog
      key={ask.work.jobId || ask.work.orderId}
      ask={ask}
      onDone={(goOn) => {
        setAsk(null);
        ask.resolve(goOn);
      }}
    />
  );
}

function PromptDialog({ ask, onDone }: { ask: Ask; onDone: (goOn: boolean) => void }) {
  const { work, step } = ask;
  const equipment = useWorkEquipment(work);
  const [drafts, setDrafts] = useState<EntryDraft[]>([]);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const next = step === "convert" ? "create invoice" : "send invoice";

  function skip() {
    try {
      sessionStorage.setItem(skipKey(work), "1");
    } catch {
      /* asked again next time */
    }
    onDone(true);
  }

  async function save() {
    setTouched(true);
    if (!draftsValid(drafts)) return;
    setSaving(true);
    let left = drafts;
    try {
      for (const draft of drafts) {
        await createHomeEntry(work, draftToInput(draft, equipment));
        left = left.filter((row) => row.key !== draft.key);
      }
      toast.success("Added to the customer's My home.");
      onDone(true);
    } catch (err) {
      // What was saved leaves the form, so trying again can't add it twice.
      setDrafts(left);
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
      refreshHomeEntries();
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onDone(false)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add a warranty or reminder first?</DialogTitle>
          <DialogDescription>
            Nothing is added for this {work.jobId ? "job" : "order"} yet. It&apos;s optional, and you can still add them until the invoice is paid.
          </DialogDescription>
        </DialogHeader>
        <HomeEntryDraftsEditor work={work} drafts={drafts} onChange={setDrafts} disabled={saving} showErrors={touched} />
        <DialogFooter className="gap-2">
          <Button type="button" variant={drafts.length ? "outline" : "default"} disabled={saving} onClick={skip}>
            Skip and {next}
          </Button>
          {drafts.length ? (
            <Button type="button" disabled={saving} onClick={() => void save()}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save and {next}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import {
  HomeEntryDraftsEditor,
  draftToInput,
  draftsValid,
  newDraft,
  useWorkEquipment,
} from "@/components/portal/home-entries/drafts-editor";
import { refreshHomeEntries } from "@/components/portal/home-entries/entries-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  createHomeEntry,
  listHomeEntries,
  recordNoLaborWarranty,
  setLaborDecisionHandler,
  type HomeEntryRef,
  type HomeEntryWork,
} from "@/lib/api/home-entries";

/** convert: creating a draft (may skip). send / pay: the API refused to issue the original invoice without a decision. */
type Step = "convert" | "send" | "pay";
type Ask = { work: HomeEntryWork; step: Step; resolve: (goOn: boolean) => void };

/** Set while BeforeInvoicePrompt is mounted. */
let showPrompt: ((ask: Ask) => void) | null = null;

/**
 * The server decides whether this original needs a decision. A draft can always wait until Send.
 * If this optional preflight isn't available, the issuance endpoint still enforces the rule.
 */
export async function askBeforeInvoice(ref: HomeEntryRef, step: Step): Promise<boolean> {
  if (!showPrompt) return true;
  try {
    const list = await listHomeEntries(ref);
    if (!list?.work || !list.needsLaborDecision) return true;
    const { work } = list;
    return await new Promise<boolean>((resolve) => {
      if (showPrompt) showPrompt({ work, step, resolve });
      else resolve(true);
    });
  } catch {
    return true;
  }
}

/**
 * The API said this invoice needs the decision (an older draft, a skipped or failed preflight, or a
 * payment on a draft). Always asks, whatever the preflight thought; false if it can't or the Pro cancels.
 */
async function askAfterRefusal(invoiceId: string, step: "send" | "pay"): Promise<boolean> {
  let work: HomeEntryWork | null = null;
  try {
    work = (await listHomeEntries({ invoiceId })).work;
  } catch (err) {
    toast.error(extractErrorMessage(err));
    return false;
  }
  if (!work || !showPrompt) return false;
  const found = work;
  return new Promise<boolean>((resolve) => {
    if (showPrompt) showPrompt({ work: found, step, resolve });
    else resolve(false);
  });
}

/** Mounted once in the Pro portal; askBeforeInvoice() and a refused send / payment open it. */
export function BeforeInvoicePrompt() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const active = useRef<Ask | null>(null);
  useEffect(() => {
    showPrompt = (request) => {
      if (active.current) return request.resolve(false);
      active.current = request;
      setAsk(request);
    };
    setLaborDecisionHandler(askAfterRefusal);
    return () => {
      active.current?.resolve(false);
      active.current = null;
      showPrompt = null;
      setLaborDecisionHandler(null);
    };
  }, []);
  if (!ask) return null;
  return (
    <PromptDialog
      key={ask.work.jobId || ask.work.orderId}
      ask={ask}
      onDone={(goOn) => {
        active.current = null;
        setAsk(null);
        ask.resolve(goOn);
      }}
    />
  );
}

function PromptDialog({ ask, onDone }: { ask: Ask; onDone: (goOn: boolean) => void }) {
  const { work, step } = ask;
  const equipment = useWorkEquipment(work);
  const [choice, setChoice] = useState<"issued" | "not_applicable" | null>(null);
  const [draft, setDraft] = useState(() => newDraft("labor"));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!choice || saving) return;
    setTouched(true);
    if (choice === "issued" && !draftsValid([draft])) return;
    setSaving(true);
    try {
      if (choice === "issued") await createHomeEntry(work, draftToInput(draft, equipment));
      else await recordNoLaborWarranty(work);
      toast.success(choice === "issued" ? "Labor warranty added to the customer's My home." : "No labor warranty recorded for this work.");
      onDone(true);
    } catch (err) {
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
          <DialogTitle>Does this work have a labor warranty?</DialogTitle>
          <DialogDescription>
            Record your decision for this {work.jobId ? "job" : "order"} before {step === "pay" ? "recording a payment on its draft original invoice" : "issuing its original invoice"}. Equipment warranties and reminders are separate and optional.
          </DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2" disabled={saving}>
          <legend className="sr-only">Labor coverage</legend>
          <label className="flex items-center gap-2"><input type="radio" name="labor-decision" checked={choice === "issued"} onChange={() => setChoice("issued")} /> Issue a labor warranty</label>
          <label className="flex items-center gap-2"><input type="radio" name="labor-decision" checked={choice === "not_applicable"} onChange={() => setChoice("not_applicable")} /> No labor warranty applies</label>
        </fieldset>
        {choice === "issued" ? (
          <HomeEntryDraftsEditor single work={work} drafts={[draft]} onChange={([next]) => setDraft(next)} disabled={saving} showErrors={touched} />
        ) : null}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={() => onDone(step === "convert")}>
            {step === "convert" ? "Create draft only" : "Cancel"}
          </Button>
          <Button type="button" disabled={!choice || saving} onClick={() => void save()}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {step === "convert" ? "Save and create draft" : step === "pay" ? "Save and record payment" : "Save and issue invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

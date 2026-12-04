"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/apiFuntions";
import { PaginatedEntitySelect } from "@/components/portal/paginated-entity-select";
import { usePaginatedCrmOptions } from "@/components/portal/use-paginated-crm-options";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { assignEstimateV2Crew, type EstimateV2Opportunity } from "@/lib/api/estimate-v2-client";
import { ADD_CONTRACTOR_HREF, ADD_TECHNICIAN_HREF } from "@/lib/crew-links";

export type EstimateCrewMode = "technician" | "contractor";

/**
 * + Add technician / + Add contractor on the estimate page, and Change on a crew card (swaps that
 * one person in place). An estimate holds several of each, like a job. Open site visits carry one
 * person — the lead technician / primary contractor — so the "also assign visits" option shows
 * only when that one changes.
 * Was: one technician and one contractor; Assign / Change always replaced them.
 */
export function EstimateCrewDialog({
  open,
  onOpenChange,
  mode,
  opportunity,
  currentId,
  currentLabel,
  crewIds = [],
  leadId = "",
  openVisitCount,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: EstimateCrewMode;
  opportunity: EstimateV2Opportunity;
  /** The person being changed (Change on a card); "" adds a new person. */
  currentId: string;
  currentLabel: string;
  /** Everyone already on the estimate in this role (left out of the list). */
  crewIds?: string[];
  /** Lead technician / primary contractor now ("" when nobody). */
  leadId?: string;
  /** Scheduled / rescheduled visits that would follow the new assignment. */
  openVisitCount: number;
  onSaved: (opportunity: EstimateV2Opportunity) => void;
}) {
  const paging = usePaginatedCrmOptions(open ? (mode === "technician" ? "employee" : "contractor") : null, open);
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [applyToVisits, setApplyToVisits] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValue(currentId);
    setLabel(currentLabel);
    setApplyToVisits(true);
    setSaving(false);
  }, [open, currentId, currentLabel]);

  const noun = mode === "technician" ? "technician" : "contractor";
  const changing = Boolean(currentId);
  // Visits follow the lead / primary: shown when this sets the first person or changes the lead.
  const touchesLead = changing ? currentId === leadId : !leadId;
  const showVisitOption = openVisitCount > 0 && touchesLead;
  const options = paging.options.filter((option) => option.id === currentId || !crewIds.includes(option.id));

  async function save() {
    if (saving || !value) return;
    setSaving(true);
    try {
      const role = mode === "technician" ? "Employee" : "Contractor";
      const updated = await assignEstimateV2Crew(opportunity.id, {
        ...(changing
          ? { [`replace${role}Id`]: currentId, [mode === "technician" ? "employeeId" : "contractorId"]: value }
          : { [`add${role}Id`]: value }),
        applyToVisits: showVisitOption && applyToVisits,
      });
      toast.success(
        changing
          ? `${label || `The ${noun}`} replaces ${currentLabel || `the ${noun}`} on ${opportunity.number || "this estimate"}.`
          : `${label || `The ${noun}`} added to ${opportunity.number || "this estimate"}.`,
      );
      onSaved(updated);
      onOpenChange(false);
    } catch (error) {
      toast.error(extractErrorMessage(error) || `Could not assign the ${noun}.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md" data-lenis-prevent>
        <DialogHeader>
          <DialogTitle>
            {changing ? `Change ${noun}` : `Add ${noun}`} · {opportunity.number}
          </DialogTitle>
          <DialogDescription>
            {changing
              ? `Choose who replaces ${currentLabel || `this ${noun}`}. Everyone else on the estimate stays.`
              : mode === "technician"
                ? "Add a technician to this estimate's crew. The whole crew carries over to the job."
                : "Add a contractor to this estimate. On-stop or uninsured contractors can't be assigned."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <FieldLabel htmlFor="estimate-crew-person">{mode === "technician" ? "Technician" : "Contractor"}</FieldLabel>
            <PaginatedEntitySelect
              id="estimate-crew-person"
              value={value}
              selectedLabel={label}
              // People already on the estimate are left out (Remove is on their card).
              options={options}
              placeholder={mode === "technician" ? "Select technician" : "Select contractor"}
              emptyLabel={
                paging.search
                  ? mode === "technician" ? "No team members match." : "No contractors match."
                  : mode === "technician" ? "No technicians yet. Add one to assign them." : "No contractors yet. Add one to assign them."
              }
              addLabel={mode === "technician" ? "Add technician" : "Add contractor"}
              addPlacement="top"
              onAdd={() => window.location.assign(mode === "technician" ? ADD_TECHNICIAN_HREF : ADD_CONTRACTOR_HREF)}
              loading={paging.loading}
              loadingMore={paging.loadingMore}
              hasMore={paging.hasMore}
              onLoadMore={paging.loadMore}
              searchable
              searchValue={paging.search}
              onSearchChange={paging.setSearch}
              searchPlaceholder={mode === "technician" ? "Search team…" : "Search contractors…"}
              onChange={(id, option) => {
                setValue(id);
                setLabel(id ? option?.label || "" : "");
              }}
            />
          </Field>
          {showVisitOption ? (
            <label className="flex items-start gap-2.5 text-sm">
              <Checkbox
                checked={applyToVisits}
                onCheckedChange={(checked) => setApplyToVisits(checked === true)}
                className="mt-0.5"
              />
              <span>
                Also assign {openVisitCount === 1 ? "the open site visit" : `all ${openVisitCount} open site visits`}
                <span className="block text-xs text-muted-foreground">Their Schedule entries move to this {noun}.</span>
              </span>
            </label>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving || !value || value === currentId}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

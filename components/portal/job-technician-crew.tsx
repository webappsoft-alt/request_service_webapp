"use client";

import { useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/apiFuntions";
import { PaginatedEntitySelect } from "@/components/portal/paginated-entity-select";
import { usePaginatedCrmOptions } from "@/components/portal/use-paginated-crm-options";
import { TechChatButton } from "@/components/tech-chat/tech-chat-button";
import { CrewMemberCard } from "@/components/portal/crew-member-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { employeeName, type PortalEmployee } from "@/lib/data/portal";
import type { Job } from "@/lib/types";
import { useAppDispatch } from "@/store/hooks";
import { fetchJobDetail, updateJobRecord } from "@/store/jobsSlice";
import { ADD_TECHNICIAN_HREF } from "@/lib/crew-links";

/**
 * More than one technician on a job: everyone besides the lead (the person on the calendar row),
 * each as a crew card with Chat · Change · Remove. The header's "+ Add technician" opens the add
 * dialog (appends). The server refuses someone already booked at the job's calendar time.
 * Previous: name chips with Chat / remove only, and an "Add technician" link in the card.
 */
export function JobTechnicianCrew({
  job,
  leadId,
  employees,
  locked = false,
  lockedHint,
  lockedIds = {},
  onChanged,
  addOpen,
  onAddOpenChange,
}: {
  job: Job;
  /** The lead technician (shown in the card above). */
  leadId: string;
  employees: PortalEmployee[];
  locked?: boolean;
  lockedHint?: string;
  /** Per technician: why they can't be removed right now (e.g. clocked in). Adding is unaffected. */
  lockedIds?: Record<string, string>;
  onChanged?: () => void;
  /** Optional: the job header's "Add technician" opens the same add dialog (appends, never replaces). */
  addOpen?: boolean;
  onAddOpenChange?: (open: boolean) => void;
}) {
  const dispatch = useAppDispatch();
  const crewIds = Array.from(new Set([leadId, ...(job.assignedEmployeeIds || [])].filter(Boolean)));
  const others = crewIds.filter((id) => id !== leadId);
  const [addingLocal, setAddingLocal] = useState(false);
  const adding = addOpen ?? addingLocal;
  const setAdding = (open: boolean) => (onAddOpenChange ? onAddOpenChange(open) : setAddingLocal(open));
  const [removing, setRemoving] = useState<string | null>(null);
  /** Change on a card: the technician being replaced (keeps their place in the crew). */
  const [replacing, setReplacing] = useState<string | null>(null);
  const nameOf = (id: string) => {
    const member = employees.find((item) => item.id === id);
    // Previous: "Technician" whenever the team list wasn't loaded — the job carries the real names.
    return member ? employeeName(member) : job.assignedEmployeeNames?.[id] || "Technician";
  };
  const tradeOf = (id: string) =>
    employees.find((item) => item.id === id)?.trade || job.assignedEmployeeTrades?.[id] || "";

  async function saveCrew(nextIds: string[]) {
    await dispatch(
      updateJobRecord({
        id: job.id,
        employees,
        // Lead stays first; jobPayload sends the whole list when it includes the lead.
        job: { ...job, assignedEmployeeId: nextIds[0] || "", assignedEmployeeIds: nextIds },
      }),
    ).unwrap();
    void dispatch(fetchJobDetail(job.id));
    onChanged?.();
  }

  async function remove(id: string) {
    if (removing) return;
    if (!window.confirm(`Remove ${nameOf(id)} from ${job.number || "this job"}?`)) return;
    setRemoving(id);
    try {
      await saveCrew(crewIds.filter((item) => item !== id));
      toast.success(`${nameOf(id)} removed from ${job.number || "this job"}.`);
    } catch (error) {
      toast.error(typeof error === "string" ? error : extractErrorMessage(error) || "Could not remove the technician.");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <>
      {others.length ? (
        <div className="space-y-2">
          {others.map((id) => (
            <CrewMemberCard
              key={id}
              kind="technician"
              badge="Technician"
              name={nameOf(id)}
              href={`/pro/dashboard/team/${id}`}
              trade={tradeOf(id)}
              chat={
                <TechChatButton
                  side="provider"
                  contextType="job"
                  contextId={job.id}
                  employeeId={id}
                  label="Chat"
                  variant="default"
                  className="h-8"
                />
              }
              disabled={locked || Boolean(lockedIds[id])}
              lockHint={locked ? lockedHint : lockedIds[id]}
              removing={removing === id}
              onChange={() => setReplacing(id)}
              onRemove={() => void remove(id)}
            />
          ))}
        </div>
      ) : null}
      {adding ? (
        <AddTechnicianDialog
          job={job}
          exclude={crewIds}
          onClose={() => setAdding(false)}
          onAdd={async (id) => {
            await saveCrew([...crewIds, id]);
            toast.success(`${nameOf(id)} added to ${job.number || "this job"}.`);
          }}
        />
      ) : null}
      {replacing ? (
        <AddTechnicianDialog
          job={job}
          exclude={crewIds}
          replacingName={nameOf(replacing)}
          onClose={() => setReplacing(null)}
          onAdd={async (id) => {
            const before = nameOf(replacing);
            await saveCrew(crewIds.map((item) => (item === replacing ? id : item)));
            toast.success(`${nameOf(id)} replaces ${before} on ${job.number || "this job"}.`);
          }}
        />
      ) : null}
    </>
  );
}

function AddTechnicianDialog({
  job,
  exclude,
  replacingName,
  onClose,
  onAdd,
}: {
  job: Job;
  exclude: string[];
  /** Change: the picked technician takes this person's place. */
  replacingName?: string;
  onClose: () => void;
  onAdd: (employeeId: string) => Promise<void>;
}) {
  const paging = usePaginatedCrmOptions("employee", true);
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!value || saving) return;
    setSaving(true);
    try {
      await onAdd(value);
      onClose();
    } catch (error) {
      toast.error(typeof error === "string" ? error : extractErrorMessage(error) || "Could not add the technician.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className="sm:max-w-md" data-lenis-prevent>
        <DialogHeader>
          <DialogTitle>
            {replacingName ? "Change technician" : "Add technician"} · {job.number}
          </DialogTitle>
          <DialogDescription>
            {replacingName
              ? `Choose who replaces ${replacingName}. The rest of the crew stays.`
              : "They join the job alongside the current crew and see it on their schedule."}{" "}
            Someone already booked at the job&apos;s time can&apos;t be added.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="job-add-technician">Technician</FieldLabel>
          <PaginatedEntitySelect
            id="job-add-technician"
            value={value}
            selectedLabel={label}
            options={paging.options.filter((option) => !exclude.includes(option.id))}
            placeholder="Select technician"
            emptyLabel={paging.search ? "No team members match." : "No other technicians yet. Add one to assign them."}
            addLabel="Add technician"
            addPlacement="top"
            onAdd={() => window.location.assign(ADD_TECHNICIAN_HREF)}
            loading={paging.loading}
            loadingMore={paging.loadingMore}
            hasMore={paging.hasMore}
            onLoadMore={paging.loadMore}
            searchable
            searchValue={paging.search}
            onSearchChange={paging.setSearch}
            searchPlaceholder="Search team…"
            onChange={(id, option) => {
              setValue(id);
              setLabel(option?.label || "");
            }}
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!value || saving}>
            {saving ? "Saving…" : replacingName ? "Change technician" : "Add technician"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { MoreActionsMenuContent } from "@/components/portal/mobile-actions-menu";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { TimeTrackingPanel } from "@/components/time-tracking/time-tracking-panel";
import { TimeStat } from "@/components/time-tracking/time-tracking-ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getContractorLedger, type ContractorPayRow, type ContractorPayTotals } from "@/lib/api/contractor-portal-client";
import { formatDuration, formatHours } from "@/lib/time-tracking";
import Link from "next/link";
import { trackingHref } from "@/lib/tracking";
import {
  ChevronDown,
  Eye,
  FileText,
  Film,
  ImageIcon,
  Loader2,
  Music,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toastApiError } from "@/components/api/toast-api-error";
import {
  ATTACHMENT_ACCEPT_ATTRIBUTE,
  extractUploadedUrl,
  uploadAnyFile,
  validateAttachmentFile,
} from "@/components/api/uploadFile";
import { AssignEventDialog } from "@/components/portal/assign-event-dialog";
import {
  CreateReminderDialog,
  CreateTaskDialog,
} from "@/components/portal/create-person-dialogs";
import { CreateNoteDialogForSubject, NotesPanel } from "@/components/portal/notes-panel";
import { DeleteConfirmDialog } from "@/components/portal/delete-confirm-dialog";
import { EventCalendar, EventCalendarSkeleton, type CalendarMove } from "@/components/portal/event-calendar";
import { PortalDataTable } from "@/components/portal/portal-data-table";
import { RecordWorkspace } from "@/components/portal/record-workspace";
import { ReminderStatusSelect } from "@/components/portal/reminder-status-select";
import { StatusPill } from "@/components/portal/status-pill";
import { FileNotices } from "@/components/portal/task-banner";
import { useCrmApiData } from "@/components/portal/use-crm-api-data";
import { useCrmDirectory } from "@/components/portal/use-crm-directory";
import { EmployeeAvailabilityTab } from "@/components/portal/views/employee-detail-view";
import { usePortalCrew } from "@/components/portal/use-portal-crew";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { CenteredSpinner } from "@/components/ui/spinner";
import {
  contractorAsEmployee,
  crmReminderStatusLabel,
  crmStatusLabel,
  crmTaskStatusLabel,
  type PortalContractor,
  type PortalReminder,
  type PortalTask,
} from "@/lib/data/crm-people";
import {
  calendarEventKindLabel,
  estimateCustomerName,
  estimateStatusLabel,
  estimateStatusTone,
  formatClock,
  jobStatusLabel,
  jobStatusTone,
  timeWindowLabel,
  windowFromMinutes,
  type PortalCalendarEvent,
  type PortalEmployeeWorkingHours,
} from "@/lib/data/portal";
import { formatDate, formatDueAt, formatMoney } from "@/lib/format";
import { AuthPhoneInput } from "@/components/auth/auth-phone-input";
import { PasswordInput } from "@/components/auth/password-input";
import { PersonAddressFields } from "@/components/shared/person-address-fields";
import { setContractorPortalAccess } from "@/lib/api/contractor-portal-client";
import { contractorPaths } from "@/lib/contractor-paths";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  addContractorMemberAttachment,
  bindContractorDetail,
  clearContractorDetail,
  contractorsTabFilterKey,
  deleteContractorRecord,
  deleteContractorReminder,
  fetchContractorDetail,
  fetchContractorEstimates,
  fetchContractorJobs,
  fetchContractorReminders,
  fetchContractorSchedule,
  fetchContractorTasks,
  patchContractorReminderStatus,
  removeContractorMemberAttachment,
  selectContractorsTabRows,
  selectContractorsTabShowLoader,
  updateContractorRecord,
  upsertContractorReminder,
  upsertContractorTask,
} from "@/store/contractorsSlice";

function insuranceDateInput(value?: string) {
  if (!value) return "";
  return value.slice(0, 10);
}

function insuranceApiValue(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes("T")) return trimmed;
  return `${trimmed}T00:00:00.000Z`;
}

function isInsuranceExpired(contractor: PortalContractor) {
  // Not on file yet (streamlined create) — matches the API, which doesn't block dispatch.
  if (!contractor.insuranceExpires) return false;
  const expires = contractor.insuranceExpires.slice(0, 10);
  return expires < new Date().toISOString().slice(0, 10);
}

export function ContractorDetailView({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { employees, events, assign, employeeLabel } = usePortalCrew();
  const crm = useCrmApiData();
  const sliceItems = useAppSelector((state) => state.contractors?.items ?? []);
  const detail = useAppSelector((state) => state.contractors?.detail ?? null);
  const detailLoading = useAppSelector((state) => Boolean(state.contractors?.detailLoading));
  const detailError = useAppSelector((state) => state.contractors?.detailError ?? null);
  const contractor =
    (detail?.id === id ? detail : null) ?? sliceItems.find((item) => item.id === id);
  const [editing, setEditing] = useState<PortalCalendarEvent | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [settingsActions, setSettingsActions] = useState<{
    saving: boolean;
    save: () => void;
  } | null>(null);
  const [complianceActions, setComplianceActions] = useState<{
    saving: boolean;
    save: () => void;
  } | null>(null);
  const [payActions, setPayActions] = useState<{
    saving: boolean;
    save: () => void;
  } | null>(null);
  const [availabilityActions, setAvailabilityActions] = useState<{
    saving: boolean;
    save: () => void;
  } | null>(null);

  const onSettingsActionsChange = useCallback(
    (actions: { saving: boolean; save: () => void } | null) => {
      setSettingsActions(actions);
    },
    [],
  );
  const onComplianceActionsChange = useCallback(
    (actions: { saving: boolean; save: () => void } | null) => {
      setComplianceActions(actions);
    },
    [],
  );
  const onPayActionsChange = useCallback(
    (actions: { saving: boolean; save: () => void } | null) => {
      setPayActions(actions);
    },
    [],
  );
  const onAvailabilityActionsChange = useCallback(
    (actions: { saving: boolean; save: () => void } | null) => {
      setAvailabilityActions(actions);
    },
    [],
  );

  useEffect(() => {
    if (!crm.enabled) return;
    void crm.ensureLoaded();
  }, [crm.enabled, crm.ensureLoaded]);

  useEffect(() => {
    dispatch(bindContractorDetail(id));
    void dispatch(fetchContractorDetail(id));
    return () => {
      dispatch(clearContractorDetail());
    };
  }, [dispatch, id]);

  async function saveContractor(patch: Partial<PortalContractor>) {
    const result = await dispatch(updateContractorRecord({ id, patch }));
    if (updateContractorRecord.rejected.match(result)) {
      throw new Error(result.payload || "Could not save contractor.");
    }
    return result.payload;
  }

  async function confirmRemove() {
    if (!contractor || removing) return;
    setRemoving(true);
    try {
      await dispatch(deleteContractorRecord(contractor.id)).unwrap();
      toast.success(`${contractor.companyName || "Contractor"} archived.`);
      setRemoveOpen(false);
      router.push("/pro/dashboard/contractors");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : typeof error === "string"
            ? error
            : "Could not remove this contractor.",
      );
    } finally {
      setRemoving(false);
    }
  }

  if (!contractor) {
    if (detailLoading) {
      return (
        <div className="rounded-md border border-border-soft bg-card" aria-busy="true">
          <CenteredSpinner label="Loading contractor" className="min-h-[22rem]" />
        </div>
      );
    }
    return (
      <div className="rounded-md border border-border-soft bg-card p-6">
        <h1 className="text-lg font-semibold">{detailError || "Contractor not found"}</h1>
        <Button asChild className="mt-4 h-8" size="sm">
          <Link href="/pro/dashboard/contractors">Back to contractors</Link>
        </Button>
      </div>
    );
  }

  const expired = isInsuranceExpired(contractor);
  const asEmployee = contractorAsEmployee(contractor);
  const partner = contractor;

  function moveEvent(event: PortalCalendarEvent, move: CalendarMove) {
    assign({
      kind: event.kind,
      recordId: event.recordId,
      date: move.date,
      endDate: move.endDate,
      startMinutes: move.startMinutes,
      endMinutes: move.endMinutes,
      timeWindow: windowFromMinutes(move.startMinutes, move.endMinutes) || event.timeWindow,
      employeeId: partner.id,
    });
    void dispatch(fetchContractorSchedule({ contractorId: partner.id, force: true }));
  }

  return (
    <>
      <RecordWorkspace
        href={`/pro/dashboard/contractors/${contractor.id}`}
        label={`${contractor.companyName} · ${contractor.number}`}
        kind="contractor"
        tabs={[
          { id: "settings", label: "Settings" },
          { id: "compliance", label: "Compliance" },
          { id: "pay", label: "Pay rate" },
          { id: "time", label: "Time tracking" },
          { id: "availability", label: "Availability" },
          { id: "schedule", label: "Schedule" },
          { id: "jobs", label: "Jobs" },
          { id: "estimates", label: "Estimates" },
          { id: "tasks", label: "Tasks" },
          { id: "reminders", label: "Reminders" },
          { id: "notes", label: "Notes" },
          { id: "attachments", label: "Attachments" },
        ]}
        subnavTabs={[
          "settings",
          "compliance",
          "pay",
          "availability",
          "reminders",
          "notes",
          "attachments",
        ]}
        subnav={(activeTab) => {
          if (activeTab === "settings") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Contractor settings</p>
                  <p className="text-xs text-muted-foreground">
                    Outside crew you send to a job. Contact and company live here.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="h-8 shrink-0"
                  disabled={!settingsActions || settingsActions.saving}
                  onClick={() => settingsActions?.save()}
                >
                  {settingsActions?.saving ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save settings"
                  )}
                </Button>
              </div>
            );
          }
          if (activeTab === "compliance") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Compliance</p>
                  <p className="text-xs text-muted-foreground">
                    License and insurance required before they go on a customer site.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="h-8 shrink-0"
                  disabled={!complianceActions || complianceActions.saving}
                  onClick={() => complianceActions?.save()}
                >
                  {complianceActions?.saving ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save compliance"
                  )}
                </Button>
              </div>
            );
          }
          if (activeTab === "pay") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Pay rate</p>
                  <p className="text-xs text-muted-foreground">
                    Default terms when this contractor is put on a job. Each job can set its own.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="h-8 shrink-0"
                  disabled={!payActions || payActions.saving}
                  onClick={() => payActions?.save()}
                >
                  {payActions?.saving ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save rates"
                  )}
                </Button>
              </div>
            );
          }
          if (activeTab === "availability") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Availability</p>
                  <p className="text-xs text-muted-foreground">
                    Working hours used when assigning this contractor on the calendar.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="h-8 shrink-0"
                  disabled={!availabilityActions || availabilityActions.saving}
                  onClick={() => availabilityActions?.save()}
                >
                  {availabilityActions?.saving ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save hours"
                  )}
                </Button>
              </div>
            );
          }
          if (activeTab === "reminders") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Reminders</p>
                  <p className="text-xs text-muted-foreground">
                    Follow-ups linked to this contractor.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="h-8 shrink-0"
                  onClick={() => setReminderOpen(true)}
                >
                  + Set reminder
                </Button>
              </div>
            );
          }
          if (activeTab === "notes") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Notes</p>
                  <p className="text-xs text-muted-foreground">
                    Desk notes stay with this contractor.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="h-8 shrink-0"
                  onClick={() => setNoteOpen(true)}
                >
                  + Add note
                </Button>
              </div>
            );
          }
          if (activeTab === "attachments") {
            return (
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">Attachments</p>
                  <p className="text-xs text-muted-foreground">
                    W-9, COI, licenses, and trade documents for this contractor.
                  </p>
                </div>
              </div>
            );
          }
          return null;
        }}
        badge={
          <>
            <StatusPill label={contractor.trade} />
            <StatusPill
              label={crmStatusLabel(contractor.status)}
              tone={contractor.status === "active" ? "success" : "neutral"}
            />
            {expired ? (
              <StatusPill label="Insurance expired" className="bg-red-50 text-red-800" />
            ) : contractor.insuranceExpires ? (
              <StatusPill label="Insurance valid" tone="success" />
            ) : (
              <StatusPill label="Insurance not on file" />
            )}
          </>
        }
        notice={
          expired ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              Insurance expired on {formatDate(contractor.insuranceExpires.slice(0, 10))}. New
              dispatches are locked.
            </div>
          ) : null
        }
        actions={
          <>
            <Button
              size="sm"
              className="h-8"
              disabled={expired}
              title={expired ? "Cannot assign contractor with expired insurance" : undefined}
              onClick={() => setAssignOpen(true)}
            >
              Assign job
            </Button>
            <Button variant="outline" size="sm" className="h-8" asChild>
              <Link href={trackingHref({ id: contractor.id, participantType: "contractor" })}>Location history</Link>
            </Button>
            <Button variant="outline" size="sm" className="h-8" asChild>
              <Link href="/pro/dashboard/timesheets">Timesheets</Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8">
                  More actions
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <MoreActionsMenuContent align="end" className="min-w-44">
                <DropdownMenuItem onSelect={() => setTaskOpen(true)}>Create task</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setNoteOpen(true)}>Add note</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setReminderOpen(true)}>Set reminder</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setRemoveOpen(true)}>Remove</DropdownMenuItem>
              </MoreActionsMenuContent>
            </DropdownMenu>
          </>
        }
      >
        {(tab) => {
          switch (tab) {
            case "settings":
              return (
                <ContractorSettingsTab
                  contractor={contractor}
                  onSave={saveContractor}
                  hideHeader
                  onActionsChange={onSettingsActionsChange}
                />
              );
            case "compliance":
              return (
                <ContractorComplianceTab
                  contractor={contractor}
                  onSave={saveContractor}
                  hideHeader
                  onActionsChange={onComplianceActionsChange}
                />
              );
            case "pay":
              return (
                <ContractorPayTab
                  contractor={contractor}
                  onSave={saveContractor}
                  hideHeader
                  onActionsChange={onPayActionsChange}
                />
              );
            case "time":
              return (
                <TimeTrackingPanel
                  scopeKey={`contractor:${contractor.id}`}
                  contractor={{ id: contractor.id, name: contractorDisplayName(contractor) }}
                  payRate={contractor.hourlyRate ?? 0}
                  defaultRange={{ preset: "week" }}
                  canPay
                  allowStop
                  hrefFor={(kind, recordId) =>
                    kind === "order" ? `/pro/dashboard/orders/${recordId}` : kind === "job" ? `/pro/dashboard/jobs/${recordId}` : `/pro/dashboard/estimates/${recordId}`
                  }
                  header={
                    <div>
                      <p className="text-sm font-bold text-foreground">Time tracking</p>
                      <p className="text-xs text-muted-foreground">
                        Clock-in / clock-out sessions recorded by {contractorDisplayName(contractor)}, with pay earned, paid and
                        remaining. Jobs can be paid once their completed work is approved.
                      </p>
                    </div>
                  }
                />
              );
            case "availability":
              return (
                <EmployeeAvailabilityTab
                  employee={asEmployee}
                  description="Working hours used when assigning this contractor on the calendar."
                  hideHeader
                  onActionsChange={onAvailabilityActionsChange}
                  onSave={async (patch) => {
                    if (!patch.workingHours) return;
                    await saveContractor({ workingHours: patch.workingHours });
                  }}
                />
              );
            case "schedule":
              return (
                <ContractorScheduleTab
                  contractor={contractor}
                  onOpen={setEditing}
                  onMove={moveEvent}
                  employeeLabel={employeeLabel}
                />
              );
            case "jobs":
              return <ContractorJobsTab contractorId={contractor.id} />;
            case "estimates":
              return (
                <ContractorEstimatesTab contractorId={contractor.id} />
              );
            case "tasks":
              return <ContractorTasksTab contractorId={contractor.id} />;
            case "reminders":
              return <ContractorRemindersTab contractorId={contractor.id} />;
            case "notes":
              return (
                <NotesPanel
                  kind="contractor"
                  id={contractor.id}
                  showAddInToolbar={false}
                  empty="Add the first note on this contractor."
                />
              );
            case "attachments":
              return <ContractorAttachmentsTab contractor={contractor} hideHeader />;
            default:
              return (
                <ContractorSettingsTab
                  contractor={contractor}
                  onSave={saveContractor}
                  hideHeader
                  onActionsChange={onSettingsActionsChange}
                />
              );
          }
        }}
      </RecordWorkspace>
      <CreateReminderDialog
        open={reminderOpen}
        onOpenChange={setReminderOpen}
        subjectKind="contractor"
        subjectId={contractor.id}
        onCreated={(item) => {
          dispatch(upsertContractorReminder({ contractorId: contractor.id, item }));
          void dispatch(fetchContractorReminders({ contractorId: contractor.id, force: true }));
          if (crm.enabled) crm.addReminder(item);
        }}
      />
      <CreateTaskDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        subjectKind="contractor"
        subjectId={contractor.id}
        onCreated={(item) => {
          dispatch(upsertContractorTask({ contractorId: contractor.id, item }));
          void dispatch(fetchContractorTasks({ contractorId: contractor.id, force: true }));
          if (crm.enabled) crm.addTask(item);
        }}
      />
      <CreateNoteDialogForSubject
        open={noteOpen}
        onOpenChange={setNoteOpen}
        subjectKind="contractor"
        subjectId={contractor.id}
      />
      <AssignEventDialog
        open={Boolean(editing) || assignOpen}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setAssignOpen(false);
          }
        }}
        event={editing}
        events={events}
        employees={employees}
        defaultEmployeeId={contractor.id}
        onSave={async (assignment) => {
          await assign({
            ...assignment,
            employeeId: assignment.employeeId || contractor.id,
          });
          toast.success("Work assigned.");
          void dispatch(fetchContractorSchedule({ contractorId: contractor.id, force: true }));
          void dispatch(fetchContractorJobs({ contractorId: contractor.id, force: true }));
        }}
      />
      <Dialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Archive contractor</DialogTitle>
            <DialogDescription>
              Are you sure you want to archive {contractor.companyName || "this contractor"}? Their
              status will be set to inactive.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRemoveOpen(false)} disabled={removing}>
              Cancel
            </Button>
            <Button size="sm" variant="destructive" onClick={() => void confirmRemove()} disabled={removing}>
              {removing ? "Removing…" : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ContractorSettingsTab({
  contractor,
  onSave,
  hideHeader = false,
  onActionsChange,
}: {
  contractor: PortalContractor;
  onSave: (patch: Partial<PortalContractor>) => void | Promise<unknown>;
  hideHeader?: boolean;
  onActionsChange?: (actions: { saving: boolean; save: () => void } | null) => void;
}) {
  const [draft, setDraft] = useState(contractor);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(contractor);
  }, [contractor]);

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await Promise.resolve(
        onSave({
          companyName: draft.companyName,
          trade: draft.trade,
          firstName: draft.firstName,
          lastName: draft.lastName,
          email: draft.email,
          phone: draft.phone,
          street: draft.street || "",
          city: draft.city,
          state: draft.state,
          zip: draft.zip,
          latitude: draft.latitude ?? null,
          longitude: draft.longitude ?? null,
          license: draft.license,
        }),
      );
      toast.success("Contractor settings saved.");
    } catch (error) {
      toastApiError(error, "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  const saveRef = useRef(() => {
    void save();
  });
  saveRef.current = () => {
    void save();
  };
  const saveStable = useCallback(() => {
    saveRef.current();
  }, []);

  useEffect(() => {
    if (!onActionsChange) return;
    onActionsChange({ saving, save: saveStable });
  }, [onActionsChange, saving, saveStable]);

  useEffect(() => {
    if (!onActionsChange) return;
    return () => onActionsChange(null);
  }, [onActionsChange]);

  return (
    <div className="space-y-4">
      {hideHeader ? null : (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Contractor settings</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Outside crew you send to a job. Contact and company live here.
            </p>
          </div>
          <Button size="sm" className="h-8" disabled={saving} onClick={() => void save()}>
            {saving ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Saving…
              </>
            ) : (
              "Save settings"
            )}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 rounded-md bg-secondary/40 p-4 sm:p-5 sm:grid-cols-2">
        <Field label="Company">
          <Input
            value={draft.companyName}
            onChange={(event) => setDraft({ ...draft, companyName: event.target.value })}
          />
        </Field>
        <Field label="Trade">
          <Input
            value={draft.trade}
            onChange={(event) => setDraft({ ...draft, trade: event.target.value })}
          />
        </Field>
        <Field label="First name">
          <Input
            value={draft.firstName}
            onChange={(event) => setDraft({ ...draft, firstName: event.target.value })}
          />
        </Field>
        <Field label="Last name">
          <Input
            value={draft.lastName}
            onChange={(event) => setDraft({ ...draft, lastName: event.target.value })}
          />
        </Field>
        <Field label="Email">
          <Input
            value={draft.email}
            onChange={(event) => setDraft({ ...draft, email: event.target.value })}
          />
        </Field>
        <Field label="Phone">
          <AuthPhoneInput
            value={draft.phone}
            onChange={(phone) => setDraft({ ...draft, phone })}
            placeholder="(555) 123-4567"
          />
        </Field>
        <Field label="License">
          <Input
            value={draft.license}
            onChange={(event) => setDraft({ ...draft, license: event.target.value })}
          />
        </Field>
      </div>
      <PersonAddressFields
        idPrefix={`con-${contractor.id}-address`}
        value={{
          street: draft.street || "",
          city: draft.city || "",
          state: draft.state || "",
          zip: draft.zip || "",
          latitude: draft.latitude ?? null,
          longitude: draft.longitude ?? null,
        }}
        onChange={(address) => setDraft({ ...draft, ...address })}
      />
      <ContractorLoginCard contractor={contractor} />
    </div>
  );
}

/** Contractor portal sign-in: their email is the username; the office sets the password. */
function ContractorLoginCard({ contractor }: { contractor: PortalContractor }) {
  const dispatch = useAppDispatch();
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState(contractor.username || "");
  const [busy, setBusy] = useState<"save" | "disable" | null>(null);
  const active = Boolean(contractor.hasPortalAccess);
  const email = String(contractor.email || "").trim();
  const suggestedUsername =
    [contractor.firstName, contractor.lastName]
      .map((part) => String(part || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, ""))
      .filter(Boolean)
      .join(".") ||
    String(contractor.companyName || "contractor").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
    "contractor";

  async function saveLogin() {
    if (busy) return;
    if (!email) {
      toast.error("Add the contractor's email in Settings first — it is their sign-in.");
      return;
    }
    if (password && password.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    const nextUsername = username.trim().toLowerCase();
    if (nextUsername && !/^[a-z0-9._-]{3,30}$/.test(nextUsername)) {
      toast.error("Username must be 3-30 characters: letters, numbers, dot, underscore, or dash.");
      return;
    }
    if (!active && !password) {
      toast.error("Set a password to give them portal access.");
      return;
    }
    setBusy("save");
    try {
      const saved = (await setContractorPortalAccess(contractor.id, {
        enabled: true,
        username: nextUsername,
        ...(password ? { password } : {}),
      })) as { username?: string } | null;
      // An outdated API silently drops the username — never report success in that case.
      if (String(saved?.username || "").toLowerCase() !== nextUsername) {
        await dispatch(fetchContractorDetail(contractor.id));
        toast.error("The username was not saved.", {
          description: "The server did not store it — restart the backend and click Update login again.",
        });
        return;
      }
      await dispatch(fetchContractorDetail(contractor.id));
      setPassword("");
      toast.success(active ? "Login updated." : "Portal access turned on.", {
        description: `They sign in at ${contractorPaths.login} with ${email}${nextUsername ? ` or @${nextUsername}` : ""}.`,
      });
    } catch (error) {
      toast.error(typeof error === "string" ? error : error instanceof Error ? error.message : "Could not update the login.");
    } finally {
      setBusy(null);
    }
  }

  async function disableLogin() {
    if (busy) return;
    setBusy("disable");
    try {
      await setContractorPortalAccess(contractor.id, { enabled: false });
      await dispatch(fetchContractorDetail(contractor.id));
      toast.success("Portal access turned off. They can no longer sign in.");
    } catch (error) {
      toast.error(typeof error === "string" ? error : "Could not turn off portal access.");
    } finally {
      setBusy(null);
    }
  }

  const signIn = contractor.username ? `@${contractor.username} or ${email}` : email;

  // Same layout as the employee "Technician portal login" card.
  return (
    <div className="rounded-md border border-border-soft p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-foreground">Contractor portal login</p>
          <p className="text-xs text-muted-foreground">
            {active
              ? `Signs in at ${contractorPaths.login} as ${signIn}. They only see their assigned jobs and submit completion.`
              : "Create a username and password so this contractor can see their assigned jobs and submit completion."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {active ? (
            <button
              type="button"
              className="text-xs font-medium text-destructive hover:underline disabled:opacity-50"
              disabled={Boolean(busy)}
              onClick={() => void disableLogin()}
            >
              {busy === "disable" ? "Disabling…" : "Disable login"}
            </button>
          ) : null}
          <StatusPill label={active ? "Login enabled" : "No login"} tone={active ? "success" : "neutral"} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Username">
          <Input
            value={username}
            autoComplete="off"
            autoCapitalize="none"
            placeholder={`e.g. ${suggestedUsername}`}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
          />
        </Field>
        <Field label={active ? "New password (leave blank to keep)" : "Password"}>
          <PasswordInput
            value={password}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button size="sm" className="h-9" disabled={Boolean(busy)} onClick={() => void saveLogin()}>
          {busy === "save" ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {active ? "Update login" : "Create login"}
        </Button>
      </div>
    </div>
  );
}


function ContractorComplianceTab({
  contractor,
  onSave,
  hideHeader = false,
  onActionsChange,
}: {
  contractor: PortalContractor;
  onSave: (patch: Partial<PortalContractor>) => void | Promise<unknown>;
  hideHeader?: boolean;
  onActionsChange?: (actions: { saving: boolean; save: () => void } | null) => void;
}) {
  const [draft, setDraft] = useState({
    license: contractor.license,
    insuranceExpires: insuranceDateInput(contractor.insuranceExpires),
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft({
      license: contractor.license,
      insuranceExpires: insuranceDateInput(contractor.insuranceExpires),
    });
  }, [contractor.id, contractor.license, contractor.insuranceExpires]);

  const expired = isInsuranceExpired(contractor);

  async function save() {
    if (saving) return;
    const insuranceExpires = insuranceApiValue(draft.insuranceExpires);
    if (!insuranceExpires) {
      toast.error("Insurance expiration date is required.");
      return;
    }
    setSaving(true);
    try {
      await Promise.resolve(
        onSave({
          license: draft.license,
          insuranceExpires,
        }),
      );
      toast.success("Compliance saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save compliance.");
    } finally {
      setSaving(false);
    }
  }

  const saveRef = useRef(() => {
    void save();
  });
  saveRef.current = () => {
    void save();
  };
  const saveStable = useCallback(() => {
    saveRef.current();
  }, []);

  useEffect(() => {
    if (!onActionsChange) return;
    onActionsChange({ saving, save: saveStable });
  }, [onActionsChange, saving, saveStable]);

  useEffect(() => {
    if (!onActionsChange) return;
    return () => onActionsChange(null);
  }, [onActionsChange]);

  return (
    <div className="space-y-4">
      {hideHeader ? null : (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Compliance</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              License and insurance required before they go on a customer site.
            </p>
          </div>
          <Button size="sm" className="h-8" disabled={saving} onClick={() => void save()}>
            {saving ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Saving…
              </>
            ) : (
              "Save compliance"
            )}
          </Button>
        </div>
      )}
      {expired ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          Insurance expired on {formatDate(contractor.insuranceExpires.slice(0, 10))}. New dispatches
          are locked.
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 rounded-md bg-secondary/40 p-4 sm:p-5 sm:grid-cols-2">
        <Field label="License">
          <Input
            value={draft.license}
            onChange={(event) => setDraft({ ...draft, license: event.target.value })}
          />
        </Field>
        <Field label="Insurance expires">
          <Input
            type="date"
            value={draft.insuranceExpires}
            onChange={(event) => setDraft({ ...draft, insuranceExpires: event.target.value })}
          />
        </Field>
      </div>
    </div>
  );
}

function ContractorPayTab({
  contractor,
  onSave,
  hideHeader = false,
  onActionsChange,
}: {
  contractor: PortalContractor;
  onSave: (patch: Partial<PortalContractor>) => void | Promise<unknown>;
  hideHeader?: boolean;
  onActionsChange?: (actions: { saving: boolean; save: () => void } | null) => void;
}) {
  const [pay, setPay] = useState({
    hourlyRate: contractor.hourlyRate ?? 0,
    overtimeRate: contractor.overtimeRate ?? 0,
    travelRate: contractor.travelRate ?? 0,
    payType: contractor.payType ?? "hourly",
    fixedRate: contractor.fixedRate ?? 0,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPay({
      hourlyRate: contractor.hourlyRate ?? 0,
      overtimeRate: contractor.overtimeRate ?? 0,
      travelRate: contractor.travelRate ?? 0,
      payType: contractor.payType ?? "hourly",
      fixedRate: contractor.fixedRate ?? 0,
    });
  }, [
    contractor.id,
    contractor.hourlyRate,
    contractor.overtimeRate,
    contractor.travelRate,
    contractor.payType,
    contractor.fixedRate,
  ]);

  const weekHours = useMemo(() => {
    const hours = contractor.workingHours ?? [];
    return hours.reduce((total, day: PortalEmployeeWorkingHours) => {
      if (!day.active) return total;
      return total + Math.max(0, day.endMinutes - day.startMinutes) / 60;
    }, 0);
  }, [contractor.workingHours]);

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await Promise.resolve(onSave(pay));
      toast.success("Pay rate saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save pay rate.");
    } finally {
      setSaving(false);
    }
  }

  const saveRef = useRef(() => {
    void save();
  });
  saveRef.current = () => {
    void save();
  };
  const saveStable = useCallback(() => {
    saveRef.current();
  }, []);

  useEffect(() => {
    if (!onActionsChange) return;
    onActionsChange({ saving, save: saveStable });
  }, [onActionsChange, saving, saveStable]);

  useEffect(() => {
    if (!onActionsChange) return;
    return () => onActionsChange(null);
  }, [onActionsChange]);

  return (
    <div className="space-y-4">
      {hideHeader ? null : (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Per hour price</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Quoted hourly rate for this contractor on jobs and estimates.
            </p>
          </div>
          <Button size="sm" className="h-8" disabled={saving} onClick={() => void save()}>
            {saving ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Saving…
              </>
            ) : (
              "Save rates"
            )}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 rounded-md bg-secondary/40 p-4 sm:p-5 sm:grid-cols-3">
        <Field label="Hourly rate">
          <Input
            type="number"
            min="0"
            step="0.5"
            value={pay.hourlyRate || ""}
            placeholder="0"
            onChange={(event) => setPay({ ...pay, hourlyRate: Number(event.target.value) || 0 })}
          />
        </Field>
        <Field label="Overtime rate">
          <Input
            type="number"
            min="0"
            step="0.5"
            value={pay.overtimeRate || ""}
            placeholder="0"
            onChange={(event) => setPay({ ...pay, overtimeRate: Number(event.target.value) || 0 })}
          />
        </Field>
        <Field label="Travel / trip">
          <Input
            type="number"
            min="0"
            step="0.5"
            value={pay.travelRate || ""}
            placeholder="0"
            onChange={(event) => setPay({ ...pay, travelRate: Number(event.target.value) || 0 })}
          />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <PayStat label="Straight time" value={formatMoney(pay.hourlyRate)} hint="Per hour" />
        <PayStat label="Typical week" value={`${weekHours} hrs`} hint="From availability" />
        <PayStat
          label="Weekly labor"
          value={formatMoney(pay.hourlyRate * weekHours)}
          hint="Hours × rate"
        />
      </div>
      <ContractorTrackedTotals contractorId={contractor.id} hourlyRate={pay.hourlyRate} />
    </div>
  );
}

/** Pay rate tab: all-time hours and earnings, like the employee pay tab. */
function ContractorTrackedTotals({ contractorId, hourlyRate }: { contractorId: string; hourlyRate: number }) {
  const [data, setData] = useState<{ rows: ContractorPayRow[]; totals: ContractorPayTotals } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getContractorLedger(contractorId)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        // Totals are supplementary; the rate form still works.
      });
    return () => {
      cancelled = true;
    };
  }, [contractorId]);

  const seconds = Math.round((data?.rows ?? []).reduce((sum, row) => sum + row.hours, 0) * 3600);
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Tracked time &amp; earnings (all time)</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <TimeStat label="Hours worked" value={formatHours(seconds)} hint={formatDuration(seconds)} accent />
        <TimeStat
          label="Total earned"
          value={formatMoney(data?.totals.earned ?? 0)}
          hint="Hourly time + fixed contracts + change orders"
          accent
        />
        <TimeStat label="Paid" value={formatMoney(data?.totals.paid ?? 0)} hint={`${(data?.rows ?? []).length} jobs`} />
        <TimeStat
          label="Remaining"
          value={formatMoney(data?.totals.balance ?? 0)}
          hint={`${formatMoney(data?.totals.payable ?? 0)} ready to pay · ${formatMoney(hourlyRate)}/hr`}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        A new rate applies to new job assignments; jobs already assigned keep the terms they were assigned with.
      </p>
    </div>
  );
}

function ContractorScheduleTab({
  contractor,
  onOpen,
  onMove,
  employeeLabel,
}: {
  contractor: PortalContractor;
  onOpen: (event: PortalCalendarEvent) => void;
  onMove: (event: PortalCalendarEvent, move: CalendarMove) => void;
  employeeLabel: (id?: string) => string;
}) {
  const dispatch = useAppDispatch();
  const filterKey = contractorsTabFilterKey({});
  const tab = useAppSelector((state) => state.contractors?.schedule);
  const { events } = usePortalCrew();
  const asEmployee = contractorAsEmployee(contractor);

  useEffect(() => {
    void dispatch(fetchContractorSchedule({ contractorId: contractor.id, force: true }));
  }, [dispatch, contractor.id]);

  const apiRows = selectContractorsTabRows(tab, contractor.id, filterKey, []);
  const fallback = events.filter((item) => item.employeeId === contractor.id);
  const assigned = (apiRows.length ? apiRows : fallback).map((item) => ({
    ...item,
    employeeId: item.employeeId || contractor.id,
  }));
  const listLoading = selectContractorsTabShowLoader(tab, contractor.id, filterKey);

  if (listLoading) {
    return <EventCalendarSkeleton />;
  }

  return (
    <div className="space-y-4">
      <EventCalendar
        events={assigned}
        employees={[asEmployee]}
        employeeLabel={employeeLabel}
        initialEmployeeId={contractor.id}
        lockEmployeeId={contractor.id}
        onMove={onMove}
        onEventOpen={onOpen}
      />
      <PortalDataTable
        filename="contractor-schedule"
        countLabel="Assignments"
        searchPlaceholder="Search assignments"
        empty="Nothing assigned yet. Use Assign job to put them on a visit."
        rows={assigned}
        rowKey={(row) => row.id}
        columns={[
          {
            id: "title",
            header: "Work",
            sortValue: (row) => row.title,
            searchValue: (row) => `${row.title} ${row.detail}`,
            exportValue: (row) => row.title,
            cell: (row) => (
              <div>
                <p className="font-medium">{row.title}</p>
                <p className="text-xs text-muted-foreground">{row.detail}</p>
              </div>
            ),
          },
          {
            id: "kind",
            header: "Type",
            sortValue: (row) => row.kind,
            searchValue: (row) => calendarEventKindLabel(row.kind),
            exportValue: (row) => calendarEventKindLabel(row.kind),
            cell: (row) => calendarEventKindLabel(row.kind),
          },
          {
            id: "date",
            header: "Date",
            sortValue: (row) => row.date ?? "",
            searchValue: (row) => (row.date ? formatDate(row.date) : ""),
            exportValue: (row) => (row.date ? formatDate(row.date) : ""),
            cell: (row) => (row.date ? formatDate(row.date) : "—"),
          },
          {
            id: "window",
            header: "Window",
            sortValue: (row) => row.timeWindow,
            searchValue: (row) => timeWindowLabel(row.timeWindow),
            exportValue: (row) => timeWindowLabel(row.timeWindow),
            cell: (row) =>
              row.startMinutes != null && row.endMinutes != null
                ? `${formatClock(row.startMinutes)}–${formatClock(row.endMinutes)}`
                : timeWindowLabel(row.timeWindow),
          },
        ]}
        actions={(row) => [
          { label: "Open", href: row.href },
          { label: "Reassign", onSelect: () => onOpen(row) },
        ]}
      />
    </div>
  );
}

function contractorDisplayName(row: Pick<PortalContractor, "companyName" | "firstName" | "lastName">) {
  return row.companyName || `${row.firstName || ""} ${row.lastName || ""}`.trim() || "Contractor";
}

function contractorWindow(start?: string | null, end?: string | null) {
  if (!start) return "";
  const fmt = (value: string) =>
    new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return end ? `${fmt(start)} → ${fmt(end)}` : fmt(start);
}

function WorkStatePill({ pay }: { pay?: ContractorPayRow }) {
  if (!pay) return <span className="text-xs text-muted-foreground">—</span>;
  if (pay.earned > 0 && pay.balance <= 0) return <StatusPill tone="success" label="Paid" />;
  if (pay.paid > 0) return <StatusPill tone="primary" label="Partly paid" />;
  if (pay.approved) return <StatusPill tone="warning" label="Ready to pay" />;
  if (pay.completion === "pending_pro_approval") return <StatusPill tone="warning" label="Awaiting review" />;
  if (pay.completion === "rejected") return <StatusPill tone="danger" label="Re-work" />;
  return <StatusPill label="In progress" />;
}

function ContractorJobsTab({ contractorId }: { contractorId: string }) {
  const dispatch = useAppDispatch();
  const filterKey = contractorsTabFilterKey({});
  const tab = useAppSelector((state) => state.contractors?.jobs);
  const [payByJob, setPayByJob] = useState<Map<string, ContractorPayRow>>(() => new Map());

  useEffect(() => {
    void dispatch(fetchContractorJobs({ contractorId, force: true }));
  }, [dispatch, contractorId]);

  useEffect(() => {
    let cancelled = false;
    getContractorLedger(contractorId)
      .then(({ rows }) => {
        if (!cancelled) setPayByJob(new Map(rows.map((row) => [row.jobId, row])));
      })
      .catch(() => {
        // Pay columns stay empty; the job list still renders.
      });
    return () => {
      cancelled = true;
    };
  }, [contractorId]);

  const rows = selectContractorsTabRows(tab, contractorId, filterKey, []);
  const listLoading = selectContractorsTabShowLoader(tab, contractorId, filterKey);
  const termsOf = (row: (typeof rows)[number]) => row.crewContractors?.find((item) => item.contractorId === contractorId);
  const siteOf = (row: (typeof rows)[number]) =>
    [row.address?.street, row.address?.city, [row.address?.state, row.address?.zip].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", ");

  return (
    <PortalDataTable
      filename="contractor-jobs"
      countLabel="Jobs"
      searchPlaceholder="Search jobs"
      loading={listLoading}
      empty="No jobs for this contractor yet. Assign one from a job's Assign contractor button."
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => `/pro/dashboard/jobs/${row.id}`}
      columns={[
        {
          id: "number",
          header: "Job #",
          sortValue: (row) => row.number,
          searchValue: (row) => `${row.number} ${row.title || ""} ${termsOf(row)?.title || ""} ${row.customerName || ""}`,
          exportValue: (row) => row.number,
          cell: (row) => (
            <div className="min-w-0">
              <Link href={`/pro/dashboard/jobs/${row.id}`} className="font-semibold text-primary hover:underline">
                {row.number || row.id}
              </Link>
              <p className="truncate text-xs text-muted-foreground">{row.title || "—"}</p>
            </div>
          ),
        },
        {
          id: "scope",
          header: "Contractor scope",
          className: "w-64 min-w-56 max-w-72 whitespace-normal",
          exportValue: (row) => termsOf(row)?.title || "",
          cell: (row) => {
            const terms = termsOf(row);
            return terms ? (
              <div className="max-w-72 min-w-0 whitespace-normal">
                <p className="truncate text-sm font-medium">{terms.title || "—"}</p>
                {terms.instructions ? (
                  <p className="line-clamp-2 text-xs break-words text-muted-foreground" title={terms.instructions}>
                    {terms.instructions}
                  </p>
                ) : null}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            );
          },
        },
        {
          id: "customer",
          header: "Customer / site",
          className: "min-w-48",
          sortValue: (row) => row.customerName || "",
          exportValue: (row) => [row.customerName, siteOf(row)].filter(Boolean).join(" · "),
          cell: (row) => (
            <div className="min-w-0">
              <p className="truncate text-sm">{row.customerName || "—"}</p>
              {siteOf(row) ? <p className="line-clamp-1 text-xs text-muted-foreground">{siteOf(row)}</p> : null}
            </div>
          ),
        },
        {
          id: "when",
          header: "When",
          sortValue: (row) => termsOf(row)?.startAt || row.scheduledAt || "",
          exportValue: (row) => contractorWindow(termsOf(row)?.startAt, termsOf(row)?.endAt) || (row.scheduledAt ? formatDate(row.scheduledAt) : ""),
          cell: (row) => (
            <span className="text-xs">
              {contractorWindow(termsOf(row)?.startAt, termsOf(row)?.endAt) || (row.scheduledAt ? formatDate(row.scheduledAt) : "Not scheduled")}
            </span>
          ),
        },
        {
          id: "terms",
          header: "Pay terms",
          exportValue: (row) => {
            const pay = payByJob.get(row.id);
            return pay ? (pay.payType === "fixed" ? `Fixed ${pay.payRate}` : `${pay.payRate}/hr`) : "";
          },
          cell: (row) => {
            const pay = payByJob.get(row.id);
            const terms = termsOf(row);
            const type = pay?.payType || terms?.payType;
            const rate = pay?.payRate ?? terms?.payRate ?? 0;
            if (!type) return <span className="text-xs text-muted-foreground">—</span>;
            return (
              <div className="text-xs">
                <p>{type === "fixed" ? `Fixed ${formatMoney(rate)}` : `${formatMoney(rate)}/hr`}</p>
                {pay && type === "hourly" ? <p className="text-muted-foreground">{pay.hours} h logged</p> : null}
              </div>
            );
          },
        },
        {
          id: "earned",
          header: "Earned",
          className: "text-right",
          sortValue: (row) => payByJob.get(row.id)?.earned ?? 0,
          exportValue: (row) => (payByJob.get(row.id)?.earned ?? 0).toFixed(2),
          cell: (row) => <span className="tabular-nums">{formatMoney(payByJob.get(row.id)?.earned ?? 0)}</span>,
        },
        {
          id: "balance",
          header: "Balance",
          className: "text-right",
          sortValue: (row) => payByJob.get(row.id)?.balance ?? 0,
          exportValue: (row) => (payByJob.get(row.id)?.balance ?? 0).toFixed(2),
          cell: (row) => {
            const pay = payByJob.get(row.id);
            return (
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatMoney(pay?.balance ?? 0)}</p>
                {pay?.paid ? <p className="text-xs text-muted-foreground">{formatMoney(pay.paid)} paid</p> : null}
              </div>
            );
          },
        },
        {
          id: "work",
          header: "Work / pay",
          exportValue: (row) => payByJob.get(row.id)?.completion || "",
          cell: (row) => <WorkStatePill pay={payByJob.get(row.id)} />,
        },
        {
          id: "status",
          header: "Job status",
          sortValue: (row) => row.status || "",
          exportValue: (row) => jobStatusLabel(row.status),
          cell: (row) => <StatusPill label={jobStatusLabel(row.status)} className={jobStatusTone(row.status)} />,
        },
      ]}
    />
  );
}

function ContractorEstimatesTab({
  contractorId,
}: {
  contractorId: string;
}) {
  const dispatch = useAppDispatch();
  const filterKey = contractorsTabFilterKey({});
  const tab = useAppSelector((state) => state.contractors?.estimates);

  useEffect(() => {
    void dispatch(fetchContractorEstimates({ contractorId, force: true }));
  }, [dispatch, contractorId]);

  const rows = selectContractorsTabRows(tab, contractorId, filterKey, []);
  // Names for the customers of the rows on screen (looked up by id).
  const { customers } = useCrmDirectory({ customerIds: rows.map((row) => row.customerId) });
  const listLoading = selectContractorsTabShowLoader(tab, contractorId, filterKey);

  return (
    <PortalDataTable
      filename="contractor-estimates"
      countLabel="Estimates"
      searchPlaceholder="Search estimates"
      loading={listLoading}
      empty="No estimate visits assigned to this contractor yet."
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => `/pro/dashboard/new-estimate/${row.id}`}
      columns={[
        {
          id: "number",
          header: "Quote #",
          sortValue: (row) => row.number,
          searchValue: (row) => row.number,
          exportValue: (row) => row.number,
          cell: (row) => (
            <Link
              href={`/pro/dashboard/new-estimate/${row.id}`}
              className="font-semibold text-primary hover:underline"
            >
              {row.number}
            </Link>
          ),
        },
        {
          id: "customer",
          header: "Customer",
          sortValue: (row) => estimateCustomerName(row, customers),
          searchValue: (row) => estimateCustomerName(row, customers),
          exportValue: (row) => estimateCustomerName(row, customers),
          cell: (row) => estimateCustomerName(row, customers),
        },
        {
          id: "status",
          header: "Status",
          sortValue: (row) => row.status,
          searchValue: (row) => estimateStatusLabel(row.status),
          exportValue: (row) => estimateStatusLabel(row.status),
          cell: (row) => (
            <StatusPill label={estimateStatusLabel(row.status)} className={estimateStatusTone(row.status)} />
          ),
        },
      ]}
    />
  );
}

function ContractorTasksTab({ contractorId }: { contractorId: string }) {
  const dispatch = useAppDispatch();
  const filterKey = contractorsTabFilterKey({});
  const tab = useAppSelector((state) => state.contractors?.tasks);

  useEffect(() => {
    void dispatch(fetchContractorTasks({ contractorId, force: true }));
  }, [dispatch, contractorId]);

  const rows = selectContractorsTabRows(tab, contractorId, filterKey, []);
  const listLoading = selectContractorsTabShowLoader(tab, contractorId, filterKey);

  return (
    <PortalDataTable
      filename="contractor-tasks"
      countLabel="Tasks"
      searchPlaceholder="Search tasks"
      loading={listLoading}
      empty="No tasks for this contractor yet. Create one from More actions."
      rows={rows}
      rowKey={(row) => row.id}
      rowHref={(row) => `/pro/dashboard/tasks/${row.id}`}
      columns={[
        {
          id: "number",
          header: "Task",
          sortValue: (row: PortalTask) => row.number || row.title,
          searchValue: (row: PortalTask) => `${row.number ?? ""} ${row.title ?? ""}`,
          exportValue: (row: PortalTask) => row.number || row.id,
          cell: (row: PortalTask) => (
            <div>
              <Link
                href={`/pro/dashboard/tasks/${row.id}`}
                className="font-semibold text-primary hover:underline"
              >
                {row.number || row.id}
              </Link>
              {row.title ? <p className="text-xs text-muted-foreground">{row.title}</p> : null}
            </div>
          ),
        },
        {
          id: "due",
          header: "Due",
          sortValue: (row: PortalTask) => row.dueAt ?? "",
          searchValue: (row: PortalTask) => (row.dueAt ? formatDueAt(row) : ""),
          exportValue: (row: PortalTask) => (row.dueAt ? formatDueAt(row) : ""),
          cell: (row: PortalTask) => (row.dueAt ? formatDueAt(row) : "—"),
        },
        {
          id: "status",
          header: "Status",
          sortValue: (row: PortalTask) => row.status,
          searchValue: (row: PortalTask) => crmTaskStatusLabel(row.status),
          exportValue: (row: PortalTask) => row.status,
          cell: (row: PortalTask) => <StatusPill label={crmTaskStatusLabel(row.status)} />,
        },
      ]}
    />
  );
}

function ContractorRemindersTab({
  contractorId,
}: {
  contractorId: string;
}) {
  const dispatch = useAppDispatch();
  const crm = useCrmApiData();
  const filterKey = contractorsTabFilterKey({});
  const tab = useAppSelector((state) => state.contractors?.reminders);
  const [editing, setEditing] = useState<PortalReminder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortalReminder | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyReminderId, setBusyReminderId] = useState<string | null>(null);

  useEffect(() => {
    if (!contractorId) return;
    void dispatch(fetchContractorReminders({ contractorId, force: true }));
  }, [dispatch, contractorId]);

  const rows = selectContractorsTabRows(tab, contractorId, filterKey, []);
  const listLoading = selectContractorsTabShowLoader(tab, contractorId, filterKey);

  async function setReminderStatus(item: PortalReminder, nextStatus: PortalReminder["status"]) {
    if (item.status === nextStatus || busyReminderId === item.id) return;
    setBusyReminderId(item.id);
    try {
      const result = await dispatch(
        patchContractorReminderStatus({ id: item.id, status: nextStatus, contractorId }),
      );
      if (patchContractorReminderStatus.rejected.match(result)) {
        toast.error(
          typeof result.payload === "string" ? result.payload : "Could not update reminder.",
        );
        return;
      }
      if (patchContractorReminderStatus.fulfilled.match(result)) {
        crm.patchReminder(item.id, result.payload ?? { status: nextStatus });
      }
    } finally {
      setBusyReminderId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const result = await dispatch(
        deleteContractorReminder({ id: deleteTarget.id, contractorId }),
      );
      if (deleteContractorReminder.rejected.match(result)) {
        toast.error(
          typeof result.payload === "string" ? result.payload : "Could not delete this reminder.",
        );
        return;
      }
      crm.removeReminder(deleteTarget.id);
      toast.success("Reminder removed.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-3">
      <PortalDataTable
        filename="contractor-reminders"
        countLabel="Reminders"
        searchPlaceholder="Search reminders"
        loading={listLoading}
        busyRowIds={busyReminderId ? [busyReminderId] : []}
        empty="No reminders yet. Set a reminder to follow up on this contractor."
        rows={rows}
        rowKey={(row) => row.id}
        rowHref={(row) => `/pro/dashboard/reminders/${row.id}`}
        columns={[
          {
            id: "reminder",
            header: "Reminder",
            sortValue: (row) => row.title,
            searchValue: (row) => `${row.title} ${row.note}`,
            exportValue: (row) => row.title,
            cell: (row) => (
              <div className="min-w-0">
                <Link
                  href={`/pro/dashboard/reminders/${row.id}`}
                  className="font-medium text-primary hover:underline"
                  onClick={(event) => event.stopPropagation()}
                >
                  {row.title}
                </Link>
                {row.note ? (
                  <p className="truncate text-xs text-muted-foreground">{row.note}</p>
                ) : null}
              </div>
            ),
          },
          {
            id: "due",
            header: "Due",
            sortValue: (row) => row.dueAt,
            searchValue: (row) => formatDueAt(row),
            exportValue: (row) => formatDueAt(row),
            cell: (row) => formatDueAt(row),
          },
          {
            id: "status",
            header: "Status",
            sortValue: (row) => row.status,
            searchValue: (row) => crmReminderStatusLabel(row.status),
            exportValue: (row) => crmReminderStatusLabel(row.status),
            cell: (row) => (
              <ReminderStatusSelect
                value={row.status}
                disabled={busyReminderId === row.id}
                onChange={(next) => void setReminderStatus(row, next)}
              />
            ),
          },
        ]}
        actions={(row) => [
          { label: "Open", href: `/pro/dashboard/reminders/${row.id}` },
          { label: "Edit", onSelect: () => setEditing(row) },
          {
            label: "Delete",
            variant: "destructive",
            onSelect: () => setDeleteTarget(row),
          },
        ]}
      />
      <CreateReminderDialog
        open={Boolean(editing)}
        reminder={editing}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
        subjectKind="contractor"
        subjectId={contractorId}
        onCreated={(item) => {
          dispatch(upsertContractorReminder({ contractorId, item }));
          void dispatch(fetchContractorReminders({ contractorId, force: true }));
          if (crm.enabled) crm.addReminder(item);
        }}
      />
      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
        title="Delete reminder?"
        description={
          deleteTarget
            ? `This will permanently remove “${deleteTarget.title}”.`
            : "This will permanently remove this reminder."
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function stamp(value: string) {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ContractorAttachmentsTab({
  contractor,
  hideHeader = false,
}: {
  contractor: PortalContractor;
  hideHeader?: boolean;
}) {
  const dispatch = useAppDispatch();
  const detail = useAppSelector((state) => state.contractors?.detail ?? null);
  const [over, setOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const liveContractor = detail?.id === contractor.id ? detail : contractor;
  const attachments = (liveContractor.attachments ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    type: item.fileType || "application/octet-stream",
    size: item.sizeBytes ?? 0,
    dataUrl: item.url,
    addedAt: item.uploadedAt || "",
  }));

  async function readFiles(list: FileList | File[]) {
    if (uploading) return;
    const files = Array.from(list);
    if (!files.length) return;

    for (const fileItem of files) {
      const check = validateAttachmentFile(fileItem);
      if (!check.valid) {
        toast.error(check.error);
        return;
      }
    }

    setUploading(true);
    try {
      for (const fileItem of files) {
        const response = await uploadAnyFile(fileItem);
        const url = extractUploadedUrl(response.data);
        if (!url) throw new Error(`Could not upload ${fileItem.name}.`);

        const result = await dispatch(
          addContractorMemberAttachment({
            id: contractor.id,
            attachment: {
              name: fileItem.name,
              url,
              fileType: fileItem.type || "application/octet-stream",
              sizeBytes: fileItem.size,
              category: "other",
            },
          }),
        );
        if (addContractorMemberAttachment.rejected.match(result)) {
          throw new Error(
            typeof result.payload === "string"
              ? result.payload
              : `Could not attach ${fileItem.name}.`,
          );
        }
        toast.success(`${fileItem.name} attached.`);
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : error && typeof error === "object" && "message" in error
            ? String((error as { message?: unknown }).message || "").trim()
            : "";
      toast.error(message || "Could not upload that file.");
    } finally {
      setUploading(false);
    }
  }

  async function removeAttachment(id: string, name: string) {
    if (deletingId) return;
    setDeletingId(id);
    try {
      const result = await dispatch(
        removeContractorMemberAttachment({ id: contractor.id, attachmentId: id }),
      );
      if (removeContractorMemberAttachment.rejected.match(result)) {
        throw new Error(
          typeof result.payload === "string" ? result.payload : "Could not remove attachment.",
        );
      }
      toast.success(`${name} removed.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove attachment.");
    } finally {
      setDeletingId(null);
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setOver(false);
    if (event.dataTransfer.files.length) void readFiles(event.dataTransfer.files);
  }

  return (
    <div>
      {hideHeader ? null : (
        <>
          <h2 className="text-sm font-semibold">Attachments</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            W-9, COI, licenses, and trade documents for this contractor.
          </p>
        </>
      )}
      <label
        className={cn(
          "mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-10 text-center",
          over ? "border-primary bg-secondary" : "border-border-soft bg-secondary/40",
          uploading && "pointer-events-none opacity-60",
          hideHeader && "mt-0",
        )}
        onDragEnter={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        {uploading ? (
          <Loader2 className="size-6 animate-spin text-primary" />
        ) : (
          <Upload className="size-6 text-primary" />
        )}
        <p className="text-sm font-medium">
          {uploading ? "Uploading files…" : "Drop files here or browse"}
        </p>
        <p className="text-xs text-muted-foreground">Images, PDF, Video, and Audio up to 500 MB</p>
        <input
          className="sr-only"
          type="file"
          multiple
          accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
          disabled={uploading}
          onChange={(event) => {
            if (event.target.files?.length) void readFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {attachments.length ? (
        <ul className="mt-4 divide-y divide-border-soft overflow-hidden rounded-md border border-border-soft">
          {attachments.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-3 py-3">
              <span className="flex size-9 items-center justify-center rounded-md bg-secondary text-primary">
                {item.type.startsWith("image/") ? (
                  <ImageIcon className="size-4" />
                ) : item.type.startsWith("video/") ? (
                  <Film className="size-4" />
                ) : item.type.startsWith("audio/") ? (
                  <Music className="size-4" />
                ) : (
                  <FileText className="size-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <a
                  href={item.dataUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-sm font-medium hover:text-primary hover:underline"
                >
                  {item.name}
                </a>
                <p className="text-xs text-muted-foreground">
                  {item.addedAt ? stamp(item.addedAt) : fileSize(item.size)}
                </p>
              </div>
              <Button size="sm" variant="outline" className="h-8 border-border-soft" asChild>
                <a
                  href={item.dataUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Preview ${item.name} in a new tab`}
                >
                  <Eye className="size-3.5" />
                  Preview
                </a>
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Delete ${item.name}`}
                disabled={deletingId === item.id || uploading}
                onClick={() => void removeAttachment(item.id, item.name)}
              >
                {deletingId === item.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 />}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">No documents yet for this contractor.</p>
      )}
    </div>
  );
}

function PayStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-md border border-border-soft bg-secondary/40 px-4 py-3">
      <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-1.5 text-sm", className)}>
      <span className="font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

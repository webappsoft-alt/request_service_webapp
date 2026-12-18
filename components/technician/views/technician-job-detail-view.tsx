"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock3, FilePlus2, House, Lock, Mail, Phone } from "lucide-react";
import { CrewHomeInfoPanel } from "@/components/portal/crew-home-info-panel";
import { ChangeOrderRequestDialog } from "@/components/contractor/change-order-request-dialog";
import { RequestStatusPill } from "@/components/contractor/contractor-ui";
import {
  acceptTechnicianChangeOrder,
  mapChangeRequest,
  mapJobChangeOrders,
  submitTechnicianChangeRequest,
} from "@/lib/api/contractor-portal-client";
import { FieldExtraWork } from "@/components/contractor/field-change-orders";
import { SectionedLineItemsEditor } from "@/components/portal/estimate-v2/sectioned-line-items-editor";
import { LineItemsTotals, type CostingNoun } from "@/components/portal/job-costing";
import { PortalPage } from "@/components/portal/portal-page";
import { TechChatButton } from "@/components/tech-chat/tech-chat-button";
import { RecordWorkspace } from "@/components/portal/record-workspace";
import { jobCostMix, type JobCostLine } from "@/components/portal/use-job-costing";
import {
  ClockControl,
  DetailCard,
  EmptyNote,
  EstimateStatusPill,
  JobStatusPill,
  KeyValue,
  LocationBlock,
  customerName,
} from "@/components/technician/tech-ui";
import { TimeTrackingPanel } from "@/components/time-tracking/time-tracking-panel";
import {
  TechCompleteJobDialog,
  TechCompletionBanner,
  ClockInFirstNote,
  TechJobTimeLog,
  completionState,
} from "@/components/technician/tech-job-completion";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import type { TechLineItem } from "@/lib/api/technician-client";
import { formatClock } from "@/lib/data/portal";
import { mapSuggestions } from "@/lib/api/home-entries";
import { formatDate, formatMoney } from "@/lib/format";
import { technicianPaths } from "@/lib/technician-paths";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchTechJob } from "@/store/technicianSlice";
import { FieldNotesPanel } from "@/components/field-notes/field-notes-panel";
import { StageProgressPanel } from "@/components/field-notes/stage-progress-panel";
import {
  addTechnicianNote,
  deleteTechnicianStageNote,
  editTechnicianStageNote,
  listTechnicianNotes,
  listTechnicianStages,
  updateTechnicianStage,
} from "@/lib/api/technician-client";

// Same as the API (utils/jobClockPolicy.js) and the contractor portal: no new clock-in or field
// change request once the job is completed. Previous (P01): ["cancelled", "paid", "invoiced"].
const CLOSED_STATUSES = ["completed", "invoiced", "paid", "cancelled"];

const noop = () => undefined;

function toCostLine(item: TechLineItem, index: number): JobCostLine {
  const kind = item.kind === "labor" ? "labor" : item.kind === "equipment" ? "equipment" : "materials";
  return {
    id: item.id || `line_${index}`,
    description: item.description,
    kind,
    quantity: item.quantity,
    unit: item.unit || (kind === "labor" ? "hr" : "ea"),
    unitPrice: item.unitPrice,
    images: item.images,
    section: item.section,
  };
}

/** Read-only Labour & Material — same sectioned table and totals box as the Pro portal. */
export function TechLabourMaterial({
  items,
  noun,
  tax = 0,
  total,
}: {
  items: TechLineItem[];
  noun: CostingNoun;
  tax?: number;
  /** Server total when known; otherwise subtotal + tax. */
  total?: number;
}) {
  const lines = useMemo(() => items.map(toCostLine), [items]);
  const mix = useMemo(() => jobCostMix(lines), [lines]);
  if (!lines.length) return <EmptyNote>No labour or material lines yet.</EmptyNote>;
  const subtotal = mix.labor + mix.materials + mix.equipment;
  return (
    <div>
      <SectionedLineItemsEditor lines={lines} onChange={noop} locked />
      <LineItemsTotals
        labor={mix.labor}
        materials={mix.materials + mix.equipment}
        subtotal={subtotal}
        tax={tax}
        total={total ?? subtotal + tax}
        noun={noun}
      />
    </div>
  );
}

/** Label / value pair for the RecordWorkspace meta bar (matches Pro record pages). */
export function MetaItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </span>
  );
}

export function TabHeading({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-bold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function personName(row: Record<string, unknown>) {
  return (
    String(row.companyName || "").trim() ||
    `${row.firstName || ""} ${row.lastName || ""}`.trim() ||
    "—"
  );
}

export function TechnicianJobDetailView({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector((state) => state.technician.jobDetails[id]);
  const version = useAppSelector((state) => state.technician.versions.jobs);
  const timeVersion = useAppSelector((state) => state.timeTracking.version);
  const paymentVersion = useAppSelector((state) => state.timeTracking.paymentVersion);
  useEffect(() => {
    void dispatch(fetchTechJob(id));
  }, [dispatch, id, version, timeVersion, paymentVersion]);

  const data = entry?.data;
  const items = useMemo(() => data?.job.items ?? [], [data]);
  const [changeOpen, setChangeOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  // Set on submit to the completion id the page showed then ("" = none): until the refetch brings
  // the new submission, the page already treats it as pending, so Mark complete can't be pressed twice.
  const [submittedOver, setSubmittedOver] = useState<string | null>(null);

  if (!data) {
    if (!entry || entry.loading) {
      return (
        <div className="rounded-md border border-input bg-card">
          <CenteredSpinner label="Loading job" className="min-h-[22rem]" />
        </div>
      );
    }
    return (
      <PortalPage eyebrow="Technician / Jobs" title="Job not available">
        <EmptyNote>{entry.error || "This job is not assigned to you."}</EmptyNote>
        <Button asChild size="sm" className="h-8 w-fit">
          <Link href={technicianPaths.jobs}>Back to my jobs</Link>
        </Button>
      </PortalPage>
    );
  }

  const { job, schedule } = data;
  const customer = job.customerId;
  const snapshot = (job.customerSnapshot || {}) as Record<string, unknown>;
  const estimate = (job.estimateId || null) as Record<string, unknown> | null;
  const name = customerName(customer, snapshot);
  const phone = customer?.phone || String(snapshot.phone || "");
  const email = customer?.email || String(snapshot.email || "");
  const location =
    job.location && (job.location.address || job.location.city || (job.location.coordinates?.some(Boolean) ?? false))
      ? job.location
      : (snapshot.address as Record<string, unknown>) || null;
  const closed = CLOSED_STATUSES.includes(job.status);
  const changeOrders = job.changeOrders || [];
  const changeRequests = data.changeRequests.map(mapChangeRequest);
  // Extras this technician asked for (customer change orders stay in "Estimate & changes").
  const fieldOrders = mapJobChangeOrders(changeOrders).filter((order) => order.requestedByMe);
  const awaitingMe = fieldOrders.filter((order) => order.requestedByMe && order.acceptance === "pending").length;
  const jobTax = Number(job.tax) || 0;
  const jobTotal = Number(job.total) || undefined;
  // Clock-in locks once completion is submitted (pending) or approved; a rejection (re-work) opens it.
  const completionLock =
    job.completion?.status === "pending_pro_approval"
      ? "You marked this job complete. Clock-in is locked while the office reviews it."
      : job.completion?.status === "approved" || job.completion?.status === "accepted"
        ? "The office approved your completed work. Clock-in is closed for this job."
        : "";
  // This job only (the response can include the running session on another record).
  const jobEntries = data.timeEntries.filter((entry) => !entry.job || entry.job.id === job.id);
  const completion =
    submittedOver !== null && (job.completion?.id ?? "") === submittedOver
      ? {
          id: "submitting",
          status: "pending_pro_approval",
          reviewNote: "",
          submittedAt: new Date().toISOString(),
          reviewedAt: null,
        }
      : job.completion;
  // Older API without hasClockedIn: this technician's own sessions on the job.
  const hasClockedIn = job.hasClockedIn ?? jobEntries.length > 0;
  const {
    canComplete,
    needsClockIn,
    label: completeLabel,
    reason: completeReason,
  } = completionState(job.status, completion, hasClockedIn);

  const tabs = [
    { id: "summary", label: "Summary" },
    { id: "materials", label: `Labour & Material (${items.length})${awaitingMe ? " · accept" : ""}` },
    { id: "time", label: "My time & pay", icon: Clock3 },
    // Customer's own My home details (read only).
    { id: "home", label: "Home info", icon: House },
    { id: "notes", label: "Notes" },
    ...(estimate || changeOrders.length ? [{ id: "estimates", label: "Estimate & changes" }] : []),
  ];

  return (
    <div className="overflow-hidden rounded-md border border-input">
      <RecordWorkspace
        href={technicianPaths.job(job.id)}
        label={`${job.number}${job.title ? ` · ${job.title}` : ""}`}
        backHref={technicianPaths.jobs}
        backLabel="Back to my jobs"
        kind="job"
        trackOpen={false}
        badge={<JobStatusPill status={job.status} />}
        actions={
          <>
            <Button
              size="sm"
              className="h-8 bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={!canComplete}
              aria-disabled={!canComplete}
              title={canComplete ? "Send proof photos to the office to close this job" : completeReason}
              onClick={() => canComplete && setCompleteOpen(true)}
            >
              {needsClockIn ? <Lock className="size-3.5" /> : <CheckCircle2 className="size-3.5" />} {completeLabel}
            </Button>
            <TechChatButton side="technician" contextType="job" contextId={job.id} label="Chat with office" className="h-8" />
            <Button size="sm" variant="outline" className="h-8" disabled={closed} onClick={() => setChangeOpen(true)}>
              <FilePlus2 className="size-3.5" /> Request scope change
            </Button>
            {/* Previous: a "My jobs" text button here — now the icon back arrow left of the title (backHref). */}
          </>
        }
        metaBar={
          <>
            <MetaItem label="Customer" value={name} />
            <MetaItem label="Scheduled" value={job.scheduledAt ? formatDate(job.scheduledAt) : "Not scheduled"} />
            <MetaItem label="Due" value={job.dueAt ? formatDate(job.dueAt) : "—"} />
          </>
        }
        tabs={tabs}
        subnavTabs={["materials", "time"]}
        subnav={(tab) =>
          tab === "materials" ? (
            <TabHeading title="Labour & Material" hint="Materials and labour for this job. Read only." />
          ) : (
            <TabHeading title="My time on this job" hint="Every clock-in starts a new session — hours, pay and payouts for this job." />
          )
        }
      >
        {(tab) => {
          if (tab === "materials") {
            return (
              <div className="space-y-4">
                <TechLabourMaterial items={items} noun="job" tax={jobTax} total={jobTotal} />
                <FieldExtraWork
                  orders={fieldOrders}
                  onAccept={async (order) => {
                    await acceptTechnicianChangeOrder(job.id, order.id);
                    await dispatch(fetchTechJob(job.id));
                  }}
                />
                {changeRequests.length ? (
                  <DetailCard title="My change order requests">
                    <ul className="divide-y divide-border-soft">
                      {changeRequests.map((request) => (
                        <li key={request.id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-2 text-sm">{request.description}</p>
                            <RequestStatusPill status={request.status} type="change_order" />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {request.reason ? `${request.reason} · ` : ""}{formatDate(request.createdAt)}
                            {request.changeOrderNumber ? ` · ${request.changeOrderNumber}` : ""}
                            {request.reviewNote ? ` · Office: ${request.reviewNote}` : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </DetailCard>
                ) : null}
              </div>
            );
          }
          if (tab === "time") {
            return (
              <TimeTrackingPanel
                scopeKey={`tech:job:${job.id}`}
                technician
                jobId={job.id}
                defaultRange={{ preset: "all" }}
                defaultView="sessions"
                hrefFor={(kind, recordId) => (kind === "order" ? `/technical/orders/${recordId}` : kind === "job" ? technicianPaths.job(recordId) : technicianPaths.estimate(recordId))}
              />
            );
          }
          if (tab === "home") {
            return <CrewHomeInfoPanel kind="job" id={job.id} />;
          }
          if (tab === "notes") {
            return (
              <FieldNotesPanel
                noun="job"
                recordKey={job.id}
                load={() => listTechnicianNotes("job", job.id)}
                add={(input) => addTechnicianNote("job", job.id, input)}
              />
            );
          }
          if (tab === "estimates") {
            return (
              <div className="space-y-3">
                {estimate ? (
                  <DetailCard title="Original estimate">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <KeyValue label="Estimate #" value={String(estimate.number || "—")} />
                      <KeyValue label="Title" value={String(estimate.title || "—")} />
                      <KeyValue label="Status" value={estimate.status ? <EstimateStatusPill status={String(estimate.status)} /> : "—"} />
                      <KeyValue label="Total" value={formatMoney(Number(estimate.total) || 0)} />
                    </div>
                    {(estimate.siteVisit as Record<string, unknown> | undefined)?.findings ? (
                      <p className="mt-3 text-sm">
                        <span className="font-semibold">Site findings: </span>
                        {String((estimate.siteVisit as Record<string, unknown>).findings)}
                      </p>
                    ) : null}
                  </DetailCard>
                ) : null}
                {changeOrders.length ? (
                  <DetailCard title="Approved change orders">
                    <ul className="space-y-2 text-sm">
                      {changeOrders.filter((co) => co.status === "approved" && !co.requestedByMe).map((co) => (
                        <li key={String(co.id || co._id)} className="flex justify-between gap-2">
                          <span>
                            <span className="font-medium">{String(co.number || "")}</span> {String(co.title || "")}
                          </span>
                          <span className="tabular-nums">{formatMoney(Number(co.amount) || 0)}</span>
                        </li>
                      ))}
                    </ul>
                  </DetailCard>
                ) : null}
              </div>
            );
          }
          return (
            <div className="space-y-3">
              <TechCompletionBanner completion={completion} />
              {needsClockIn ? <ClockInFirstNote /> : null}
              <ClockControl
                target={{ kind: "job", id: job.id }}
                site={{ location, record: { recordType: "job", recordNumber: job.number, customerName: name } }}
                disabled={closed || Boolean(completionLock)}
                disabledReason={closed ? `This job is ${job.status}; clocking in is closed.` : completionLock || undefined}
                history={jobEntries}
              />
              <StageProgressPanel
                recordKey={job.id}
                load={() => listTechnicianStages("job", job.id)}
                update={(stageId, input) => updateTechnicianStage("job", job.id, stageId, input)}
                editNote={(noteId, content) => editTechnicianStageNote("job", job.id, noteId, content)}
                deleteNote={(noteId) => deleteTechnicianStageNote("job", job.id, noteId)}
              />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                <DetailCard title="Customer">
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">{name}</p>
                    {phone ? (
                      <a href={`tel:${phone}`} className="flex items-center gap-2 text-sm text-primary hover:underline">
                        <Phone className="size-3.5" aria-hidden /> {phone}
                      </a>
                    ) : null}
                    {email ? (
                      <a href={`mailto:${email}`} className="flex items-center gap-2 text-sm text-primary hover:underline">
                        <Mail className="size-3.5" aria-hidden /> {email}
                      </a>
                    ) : null}
                  </div>
                </DetailCard>
                <DetailCard title="Job address" className="lg:col-span-2">
                  <LocationBlock location={location} record={{ recordType: "job", recordNumber: job.number, customerName: name }} />
                </DetailCard>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                <DetailCard title="Job information" className="lg:col-span-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <KeyValue label="Status" value={<JobStatusPill status={job.status} />} />
                    <KeyValue label="Scheduled" value={job.scheduledAt ? formatDate(job.scheduledAt) : "Not scheduled"} />
                    <KeyValue label="Due" value={job.dueAt ? formatDate(job.dueAt) : "—"} />
                  </div>
                  {job.notes ? (
                    <div className="mt-3">
                      <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Job details</p>
                      <div className="mt-1 text-sm whitespace-pre-wrap">{String(job.notes).replace(/<[^>]+>/g, "")}</div>
                    </div>
                  ) : null}
                </DetailCard>
                <DetailCard title="Crew">
                  <div className="space-y-2 text-sm">
                    {(job.assignedEmployees || []).map((row) => (
                      <p key={String(row.id || row._id)}>
                        {personName(row)} <span className="text-xs text-muted-foreground">· {String(row.role || "technician")}</span>
                      </p>
                    ))}
                    {(job.assignedContractors || []).map((row) => (
                      <p key={String(row.id || row._id)}>
                        {personName(row)} <span className="text-xs text-muted-foreground">· contractor</span>
                      </p>
                    ))}
                    {!(job.assignedEmployees || []).length && !(job.assignedContractors || []).length ? (
                      <p className="text-muted-foreground">No crew listed.</p>
                    ) : null}
                  </div>
                </DetailCard>
              </div>
              <TechJobTimeLog entries={jobEntries} />
              <DetailCard title="Schedule">
                {schedule.length ? (
                  <ul className="divide-y divide-border-soft text-sm">
                    {schedule.map((row) => (
                      <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium">
                          {formatDate(row.date)}
                          {row.endDate && row.endDate !== row.date ? ` – ${formatDate(row.endDate)}` : ""}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {formatClock(row.startMinutes)}–{formatClock(row.endMinutes)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No calendar visit booked for you on this job yet.</p>
                )}
              </DetailCard>
            </div>
          );
        }}
      </RecordWorkspace>
      <ChangeOrderRequestDialog
        job={job}
        open={changeOpen}
        onOpenChange={setChangeOpen}
        submit={async (input) => {
          await submitTechnicianChangeRequest(job.id, input);
          await dispatch(fetchTechJob(job.id));
        }}
      />
      <TechCompleteJobDialog
        job={job}
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        suggested={job.completion?.status === "rejected" ? mapSuggestions((data.completions[0] as { homeEntries?: unknown } | undefined)?.homeEntries) : undefined}
        onSubmitted={() => {
          setSubmittedOver(job.completion?.id ?? "");
          void dispatch(fetchTechJob(job.id));
        }}
      />
    </div>
  );
}

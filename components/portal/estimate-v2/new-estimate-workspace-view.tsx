/* eslint-disable react-hooks/preserve-manual-memoization */
"use client";

import { OrderMaterialsButton, PoFromMaterialsDialog } from "@/components/portal/purchase-orders/po-from-materials-dialog";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AiGeneratedBadge, isAiGenerated } from "@/components/portal/estimate-v2/ai-generated-badge";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CheckCircle2, ChevronDown, ChevronUp, Handshake, HardHat, LayoutTemplate, Link2, MapPin, Plus, Presentation, Printer, Route, FileText, ExternalLink, History, MessageSquareText, PackagePlus, UserRound } from "lucide-react";
import { ProjectLifecycleNav, projectNavGroups } from "@/components/portal/estimate-v2/project-lifecycle-nav";
import { ApprovalStatus, isProjectPanelView, ProjectPanel, projectFiles, useProjectData } from "@/components/portal/estimate-v2/project-panels";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePortalWorkspace } from "@/components/portal/use-portal-workspace";
import { RouteLocationMapDialog } from "@/components/portal/route-location-map-dialog";
import { defaultAddressFirst, locationCoords, locationText } from "@/components/portal/location-cell";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MobileActionsMenu, MoreActionsMenuContent } from "@/components/portal/mobile-actions-menu";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuoteAnswersAccordion } from "@/components/portal/quote-answers-card";
import { PortalPage } from "@/components/portal/portal-page";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortalCrew } from "@/components/portal/use-portal-crew";
import {
  createEmptyLine,
} from "@/components/portal/line-items-editor";
import { SendApprovalDialog } from "@/components/portal/send-approval-dialog";
import {
  shareUrlFor,
  type EstimateApproval,
  type EstimateShareSnapshot,
} from "@/components/portal/use-estimate-share";
import { SiteVisitsPanel } from "@/components/portal/estimate-v2/site-visits-panel";
import { EstimateCrewDialog, type EstimateCrewMode } from "@/components/portal/estimate-v2/estimate-crew-dialog";
import type { EstimateCrewMember } from "@/lib/api/estimate-v2-client";
import { CrewMemberCard } from "@/components/portal/crew-member-card";
import { useCrmDirectory } from "@/components/portal/use-crm-directory";
import { TechChatButton } from "@/components/tech-chat/tech-chat-button";
import { extractErrorMessage } from "@/components/api/apiFuntions";
import { ExistingInformationPanel } from "@/components/portal/estimate-v2/existing-information-panel";
import { SectionedLineItemsEditor } from "@/components/portal/estimate-v2/sectioned-line-items-editor";
import { FetchHomeDepotCostsButton } from "@/components/portal/estimate-v2/fetch-home-depot-costs-button";
import {
  applyCostPatches,
  fetchHomeDepotCosts,
  type MaterialPricingContext,
} from "@/lib/api/material-pricing-client";
import { EstimateStartDialog, SaveTemplatePrompt } from "@/components/portal/estimate-v2/estimate-template-dialogs";
import {
  findTemplateCategory,
  getEstimateTemplateCatalog,
  linesToTemplateItems,
  saveCustomEstimateTemplate,
  templateItemsToLines,
  templateSignature,
  type EstimateTemplate,
  type EstimateTemplateCategory,
} from "@/lib/api/estimate-templates-client";
import { workItemsToJobCostLines } from "@/components/portal/estimate-v2/work-items-editor";
import {
  jobCostMix,
  lineTotal,
  type JobCostLine,
} from "@/components/portal/use-job-costing";
import { EstimatePdfDocument } from "@/components/estimate/estimate-pdf";
import { PrintPortal } from "@/components/print/print-portal";
import {
  buildEstimate,
  linesToEstimateItems,
  todayISO,
} from "@/components/portal/work-builders";
import {
  estimateStatusLabel,
  estimateStatusToneDistinct,
  opportunityStatusForEstimateStatus,
  opportunityStatusLabel,
  opportunityStatusTone,
} from "@/lib/data/estimate-v2-status";
import {
  getEstimateV2OpportunityBundle,
  getOpportunityByEstimateId,
  updateEstimateV2Opportunity,
  assignEstimateV2Crew,
  createEstimateV2SiteAssessment,
  createEstimateV2Estimate,
  resolveEstimateV2Acceptance,
  type AssessmentWorkItem,
  type EstimateV2Opportunity,
  type EstimateV2SiteAssessment,
  type OpportunityAttachment,
  type OpportunityMeasurement,
  type PrepChoice,
} from "@/lib/api/estimate-v2-client";
import {
  finalizeEstimate,
  getEstimate,
  getInvoice,
  shareEstimate,
  updateEstimate,
} from "@/lib/api/crm-client";
import { formatDateTime, formatDate, formatMoney, visitWallClock } from "@/lib/format";
import { lineExtras, optionExtras } from "@/lib/estimate-line-extras";
import type { Estimate, EstimateChangeRequest, EstimateCustomerUpdate, Invoice } from "@/lib/types";
import { cn } from "@/lib/utils";
import { NotesPanel } from "@/components/portal/notes-panel";
import { RenderWhenVisible } from "@/components/shared/render-when-visible";
import {
  ProjectStagesDialog,
  ProjectStagesPrompt,
  ProjectStagesSummary,
  STAGES_SUMMARY_ID,
  SectionStageButton,
  shouldAskStages,
  stagesNeedDates,
} from "@/components/portal/estimate-v2/project-stages";
import { fetchTaxRatePercent, formatTaxRatePercent } from "@/lib/tax/state-tax";
import {
  employeeName,
  estimateCanShare,
  invoiceIsUnpaid,
  invoiceStatusLabel,
  invoiceStatusTone,
} from "@/lib/data/portal";
import { stripChangeRequestLinesFromNotes } from "@/lib/data/estimate-change-requests";
import { LinkedCallButton, withoutCallTranscript } from "@/components/ai-calling/linked-call-button";

const PREP_OPTIONS = [
  {
    id: "schedule_assessment" as const,
    title: "Schedule site assessment",
    body: "Someone needs to visit before pricing.",
  },
  {
    id: "have_information" as const,
    title: "I already have the information",
    body: "Skip the visit — enter photos, notes, and work items you already have.",
  },
  {
    id: "create_now" as const,
    title: "Create estimate now",
    body: "On-site or ready to price immediately.",
  },
] as const;

/** Sidebar id of the "Notes & updates" shortcut (scrolls Summary; never a centre view). */
const NOTES_VIEW = "notes";
/** Client: the estimate status shows in the banner at the top, not in the sidebar header (kept switchable). */
const SHOW_SIDEBAR_STATUS: boolean = false;
const RAIL_CARD =
  "rounded-2xl border border-[#94a3b8] dark:border-border bg-white dark:bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
const ACTIVITY_PREVIEW_COUNT = 4;
const MAIN_CARD =
  "rounded-2xl border border-[#94a3b8] dark:border-border bg-white dark:bg-card p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

type AppliedTemplate = {
  id: string;
  source: EstimateTemplate["source"];
  name: string;
  categoryKey: string;
  subcategoryName: string;
  /** Scope + lines right after loading — any difference means the provider edited it. */
  signature: string;
};

type TemplateMemory = { applied: AppliedTemplate | null; prompted: string };

/** Per-estimate template state, kept in this browser so reloads don't re-prompt. */
/** Estimate statuses where nothing can change any more (see estimateClosed). Backend: estimates/service.js CLOSED_ESTIMATE_STATUSES. */
const CLOSED_ESTIMATE_STATUSES = new Set(["converted_to_job", "rejected", "expired"]);

function templateMemoryKey(opportunityId: string) {
  return `rs:estimate-template:${opportunityId}`;
}

function readTemplateMemory(opportunityId: string): TemplateMemory {
  try {
    const raw = window.localStorage.getItem(templateMemoryKey(opportunityId));
    const parsed = raw ? (JSON.parse(raw) as Partial<TemplateMemory>) : {};
    return { applied: parsed.applied || null, prompted: String(parsed.prompted || "") };
  } catch {
    return { applied: null, prompted: "" };
  }
}

function writeTemplateMemory(opportunityId: string, memory: TemplateMemory) {
  try {
    window.localStorage.setItem(templateMemoryKey(opportunityId), JSON.stringify(memory));
  } catch {
    /* storage unavailable — prompts may repeat, nothing else breaks */
  }
}

/** Everything the provider types into the estimate sheet (auto-saved so leaving the page loses nothing). */
type SheetDraft = {
  scopeOfWork: string;
  terms: string;
  discount: number;
  lines: JobCostLine[];
  prepFindings: string;
  prepMeasurements: OpportunityMeasurement[];
  prepWorkItems: AssessmentWorkItem[];
};

type StoredSheetDraft = { base: string; sheet: SheetDraft; savedAt: string };

function sheetDraftKey(opportunityId: string) {
  return `rs:estimate-draft:${opportunityId}`;
}

/** Content-only fingerprint — row ids are regenerated on every load, so they are ignored. */
function sheetSignature(sheet: SheetDraft) {
  const withoutId = <T extends { id?: string }>(rows: T[]) => rows.map((row) => {
    const rest: Partial<T> = { ...row };
    delete rest.id;
    return rest;
  });
  return JSON.stringify({
    ...sheet,
    discount: Number(sheet.discount) || 0,
    lines: withoutId(sheet.lines),
    prepMeasurements: withoutId(sheet.prepMeasurements),
    prepWorkItems: withoutId(sheet.prepWorkItems),
  });
}

function readSheetDraft(opportunityId: string): StoredSheetDraft | null {
  try {
    const raw = window.localStorage.getItem(sheetDraftKey(opportunityId));
    const parsed = raw ? (JSON.parse(raw) as StoredSheetDraft) : null;
    return parsed?.sheet && Array.isArray(parsed.sheet.lines) ? parsed : null;
  } catch {
    return null;
  }
}

function writeSheetDraft(opportunityId: string, draft: StoredSheetDraft | null) {
  try {
    if (draft) window.localStorage.setItem(sheetDraftKey(opportunityId), JSON.stringify(draft));
    else window.localStorage.removeItem(sheetDraftKey(opportunityId));
  } catch {
    /* storage unavailable — the sheet just isn't kept across pages */
  }
}

function isEstimateLocked(estimate: Estimate | null) {
  return (
    estimate?.status === "accepted" ||
    estimate?.status === "converted_to_job" ||
    estimate?.status === "rejected" ||
    estimate?.status === "expired"
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
      {children}
    </h2>
  );
}

function ChangeRequestsRail({
  status,
  changeRequests,
  customerUpdates,
}: {
  status?: string;
  changeRequests: EstimateChangeRequest[];
  customerUpdates: EstimateCustomerUpdate[];
}) {
  const sorted = [...changeRequests].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
  if (!sorted.length && !customerUpdates.length) return null;

  const openCount = sorted.filter((row) => !row.addressedAt).length;
  const waiting = status === "changes_requested" || openCount > 0;
  const latest = sorted[0];
  const older = sorted.slice(1);
  const latestUpdate = [...customerUpdates].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  )[0];

  return (
    <div
      className={cn(
        RAIL_CARD,
        waiting
          ? "border-fuchsia-300 bg-fuchsia-50/80"
          : "border-emerald-300 bg-emerald-50/70",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <SectionLabel>
          {waiting ? "Customer requested changes" : "Changes addressed"}
        </SectionLabel>
        {!waiting ? (
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
        ) : null}
      </div>
      <p
        className={cn(
          "mt-2 text-xs leading-relaxed",
          waiting ? "text-fuchsia-900/80" : "text-emerald-900/80",
        )}
      >
        {waiting
          ? "Revise the estimate, then use Preview & send update. The customer will see what changed on the same link."
          : "You sent an update for these requests. New asks from the customer will show here again."}
      </p>

      {latest ? (
        <div
          className={cn(
            "mt-3 rounded-lg border bg-white dark:bg-card p-2.5",
            waiting ? "border-fuchsia-200 dark:border-fuchsia-900/60" : "border-emerald-200 dark:border-emerald-900/60",
          )}
        >
          <div className="flex items-start gap-2">
            {waiting ? null : (
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
            )}
            <div className="min-w-0">
              <p className="text-sm leading-snug text-slate-800">{latest.reason}</p>
              <p className="mt-1 text-[11px] text-slate-500">
                {formatDate(latest.at)}
                {waiting ? " · Latest" : " · Done"}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {older.length ? (
        <ul className="mt-2 max-h-28 space-y-1.5 overflow-y-auto pr-0.5">
          {older.map((row, index) => (
            <li
              key={row.id || `${row.at}-${index}`}
              className="flex items-start gap-1.5 rounded-md bg-white/80 px-2 py-1.5"
            >
              {row.addressedAt || !waiting ? (
                <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-emerald-600" />
              ) : (
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-fuchsia-400" />
              )}
              <div className="min-w-0">
                <p className="line-clamp-2 text-xs leading-snug text-slate-700">
                  {row.reason}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">{formatDateTime(row.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {sorted.length > 1 ? (
        <p className="mt-1.5 text-[10px] text-slate-500">
          {sorted.length} requests · newest first
        </p>
      ) : null}

      {latestUpdate && !waiting ? (
        <p className="mt-2 text-[11px] leading-relaxed text-emerald-900/80">
          Last sent: {latestUpdate.summary}
        </p>
      ) : null}
    </div>
  );
}

function customerNameFromOpportunity(opportunity: EstimateV2Opportunity) {
  const c = opportunity.customerId;
  if (!c || typeof c === "string") return "Customer";
  const company = String(c.companyName || "").trim();
  if (company) return company;
  return [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.email || "Customer";
}

function customerContactFromOpportunity(opportunity: EstimateV2Opportunity) {
  const c = opportunity.customerId;
  if (!c || typeof c === "string") return undefined;
  const email = String(c.email || "").trim();
  const phone = String(c.phone || "").trim();
  if (!email && !phone) return undefined;
  return { email, phone };
}

function customerIdOf(opportunity: EstimateV2Opportunity) {
  const c = opportunity.customerId;
  if (!c) return "";
  if (typeof c === "string") return c;
  return String(c.id || c._id || "");
}

const isObjectId = (value: unknown) => /^[a-f0-9]{24}$/i.test(String(value || ""));

/**
 * Job context for Home Depot costs: the property ZIP (the server falls back to the customer's
 * address, then the Pro's ZIP), and the trade (template category / sub-service).
 */
function materialPricingContextOf(
  opportunity: EstimateV2Opportunity,
  trade?: { categoryKey?: string; subcategoryName?: string },
): MaterialPricingContext {
  const customerId = customerIdOf(opportunity);
  const addressId = opportunity.propertyAddress?.addressId;
  return {
    jobSiteZip: String(opportunity.propertyAddress?.zip || "").trim().slice(0, 10),
    ...(isObjectId(customerId) ? { customerId } : {}),
    ...(isObjectId(addressId) ? { addressId: String(addressId) } : {}),
    categoryKey: trade?.categoryKey || "",
    categoryName: String(opportunity.categoryName || "").slice(0, 120),
    subcategoryName: String(trade?.subcategoryName || opportunity.subcategoryName || "").slice(0, 200),
  };
}

function propertyLine(opportunity: EstimateV2Opportunity) {
  const p = opportunity.propertyAddress || {};
  return [p.address || p.street, p.city, p.state, p.zip].filter(Boolean).join(", ") || "—";
}

function estimateItemKind(type: string | undefined): JobCostLine["kind"] {
  const raw = String(type || "labor").toLowerCase();
  if (raw === "equipment") return "equipment";
  if (raw === "material" || raw === "materials") return "materials";
  return "labor";
}

/** Stamp workspace section/images onto saved estimate items for the send preview. */
function withWorkspaceLineMeta(estimate: Estimate, lines: JobCostLine[]): Estimate {
  return {
    ...estimate,
    items: estimate.items.map((item) => {
      const match =
        lines.find((line) => line.id === item.id) ||
        lines.find(
          (line) =>
            (line.description || "").trim() === (item.description || "").trim() &&
            line.kind === estimateItemKind(item.type),
        );
      if (!match) return item;
      const section = String(match.section || item.section || "").trim();
      const images =
        match.kind === "materials"
          ? (match.images || item.images || []).filter((src) => Boolean(String(src || "").trim()))
          : item.images;
      return {
        ...item,
        ...(section ? { section } : { section: undefined }),
        ...(images?.length ? { images } : {}),
      };
    }),
  };
}

function estimateToLines(estimate: Estimate | null): JobCostLine[] {
  if (!estimate?.items?.length) return [createEmptyLine("labor")];
  return estimate.items.map((item) => {
    const kind = estimateItemKind(item.type);
    return {
      id: item.id || `line_${Math.random().toString(36).slice(2)}`,
      description: item.description || "",
      kind,
      quantity: Number(item.quantity) || 1,
      unit: item.unit || (kind === "labor" ? "hr" : "ea"),
      unitPrice: Number(item.unitPrice) || 0,
      ...(kind === "materials"
        ? { images: Array.isArray(item.images) ? item.images : [] }
        : {}),
      ...(String(item.section || "").trim()
        ? { section: String(item.section).trim() }
        : {}),
      ...lineExtras(item),
    };
  });
}

/** Combine opportunity + visit work items into starting estimate lines. */
function collectStartingLines(data: EstimateV2Opportunity): JobCostLine[] {
  const fromVisits = (data.siteAssessments || [])
    .filter((visit) => !["cancelled", "no_show"].includes(visit.status))
    .flatMap((visit) => workItemsToJobCostLines(visit.workItems || []));
  const fromOpportunity = workItemsToJobCostLines(data.workItems || []);
  return [...fromVisits, ...fromOpportunity];
}

/** Lines worth saving: anything with a description or a price. */
function filledSheetLines(lines: JobCostLine[]) {
  return lines.filter((line) => line.description.trim() || Number(line.unitPrice) > 0);
}

/** Estimate part of the sheet only (scope, terms, discount, line items). */
function estimateSheetSignature(sheet: SheetDraft) {
  return JSON.stringify(JSON.parse(sheetSignature(sheet)), ["scopeOfWork", "terms", "discount", "lines", "description", "kind", "quantity", "unit", "unitPrice", "images", "section", "unitCost", "profitPercent", "costSource", "costSku", "costZip", "costFetchedAt", "optional", "optionGroup"]);
}

/** Existing-information part of the sheet only. */
function prepSheetSignature(sheet: SheetDraft) {
  const parsed = JSON.parse(sheetSignature(sheet)) as Record<string, unknown>;
  return JSON.stringify([parsed.prepFindings, parsed.prepMeasurements, parsed.prepWorkItems]);
}

/**
 * Create the draft estimate if needed, then save scope, terms, discount and lines to it.
 * Shared by Save draft / Build / Send and the background auto-save.
 */
async function persistEstimateSheet(input: {
  opportunity: EstimateV2Opportunity;
  current: Estimate | null;
  sheet: SheetDraft;
  taxRatePercent: number;
}): Promise<Estimate> {
  const { opportunity, sheet, taxRatePercent } = input;
  const filledLines = filledSheetLines(sheet.lines);
  let current = input.current;
  if (!current?.id) {
    const created = await createEstimateV2Estimate(opportunity.id, {
      title: opportunity.title,
      notes: sheet.scopeOfWork || opportunity.description || "",
      terms: sheet.terms,
      discount: Number(sheet.discount) || 0,
      customerId: customerIdOf(opportunity),
      propertyAddress: opportunity.propertyAddress,
      // Send the labour / material lines with the create itself so the new
      // estimate never starts empty (the update below re-saves the full draft).
      items: filledLines.map((line) => ({
        description: line.description.trim() || (line.kind === "labor" ? "Labour" : "Item"),
        kind:
          line.kind === "materials"
            ? ("material" as const)
            : line.kind === "equipment"
              ? ("equipment" as const)
              : ("labor" as const),
        quantity: Math.max(0.01, Number(line.quantity) || 1),
        unitPrice: Math.max(0, Number(line.unitPrice) || 0),
        taxRate: taxRatePercent,
        ...(line.images?.length ? { images: line.images } : {}),
        ...(line.section ? { section: line.section } : {}),
      })),
    });
    current = created.estimate;
  }
  if (!current?.id) throw new Error("Estimate missing.");

  const filled = filledLines.length ? filledLines : [createEmptyLine("labor")];
  const draft = buildEstimate({
    id: current.id,
    number: current.number,
    title: opportunity.title,
    providerId: current.providerId,
    customerId: customerIdOf(opportunity) || current.customerId,
    customerName: customerNameFromOpportunity(opportunity),
    address: {
      id: opportunity.propertyAddress?.addressId || current.propertyAddress?.id || `addr_${current.id}`,
      address: opportunity.propertyAddress?.address || opportunity.propertyAddress?.street || "",
      street: opportunity.propertyAddress?.street || opportunity.propertyAddress?.address || "",
      city: opportunity.propertyAddress?.city || "",
      state: opportunity.propertyAddress?.state || "",
      zip: opportunity.propertyAddress?.zip || "",
      country: "US",
      lat: opportunity.propertyAddress?.lat ?? null,
      lng: opportunity.propertyAddress?.lng ?? null,
      latitude: opportunity.propertyAddress?.lat ?? null,
      longitude: opportunity.propertyAddress?.lng ?? null,
    },
    // Built ("Ready to send") but never sent: an edit takes it back to Draft, so it is built again
    // before sending. Sent before (share link): stays as it was — the server moves it to "Ready to
    // send" until the update is sent (E2E-002). Previous: `current.status === "draft" ? "draft" : current.status`.
    status: isBuiltNeverSent(current) ? "draft" : current.status,
    issuedAt: current.issuedAt || todayISO(),
    notes: sheet.scopeOfWork,
    terms: sheet.terms,
    lines: filled,
    taxRatePercent,
  });

  const saved = await updateEstimate(current.id, {
    ...draft,
    discount: Number(sheet.discount) || 0,
    items: linesToEstimateItems(current.id, filled, taxRatePercent),
  });
  return saved || draft;
}

/**
 * Background saves still running per opportunity — they finish after the page is left,
 * and the next load / explicit save waits for them (so a draft is never created twice).
 */
const pendingSheetSaves = new Map<string, Promise<unknown>>();

function queueSheetSave<T>(opportunityId: string, task: () => Promise<T>): Promise<T> {
  const previous = pendingSheetSaves.get(opportunityId) || Promise.resolve();
  const run = previous.catch(() => undefined).then(task);
  const tracked = run.catch(() => undefined);
  pendingSheetSaves.set(opportunityId, tracked);
  void tracked.then(() => {
    if (pendingSheetSaves.get(opportunityId) === tracked) pendingSheetSaves.delete(opportunityId);
  });
  return run;
}

/** Register an explicit save so background saves queue behind it. */
function trackSheetSave(opportunityId: string, task: Promise<unknown>) {
  const tracked = task.catch(() => undefined);
  pendingSheetSaves.set(opportunityId, tracked);
  void tracked.then(() => {
    if (pendingSheetSaves.get(opportunityId) === tracked) pendingSheetSaves.delete(opportunityId);
  });
}

/** Built with "Build estimate" (status finalized = "Ready to send") and never shared with the customer. */
function isBuiltNeverSent(estimate: Estimate | null) {
  return estimate?.status === "finalized" && !String(estimate.shareToken || "").trim();
}

/**
 * Auto-save goes to the server only for drafts — a sent estimate is never changed silently.
 * A built estimate the customer never got is auto-saved too: the edit takes it back to Draft.
 */
function canAutoSaveToServer(estimate: Estimate | null) {
  return !estimate?.id || estimate.status === "draft" || isBuiltNeverSent(estimate);
}

export function NewEstimateWorkspaceView({ opportunityId }: { opportunityId: string }) {
  const router = useRouter();
  const { employees } = usePortalCrew();
  const { provider } = usePortalWorkspace();
  const estimateSectionRef = useRef<HTMLDivElement>(null);
  /** "Notes & updates" card on Summary (sidebar shortcut scrolls to it). */
  const notesSectionRef = useRef<HTMLDivElement>(null);

  const [mapOpen, setMapOpen] = useState(false);
  const [opportunity, setOpportunity] = useState<EstimateV2Opportunity | null>(null);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [loading, setLoading] = useState(true);
  /** Document being printed in place (any status, straight from the editor — nothing is saved or sent). */
  const [printJob, setPrintJob] = useState<{
    snapshot: EstimateShareSnapshot;
    approval?: EstimateApproval;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [stagesOpen, setStagesOpen] = useState(false);
  /** Stages dialog opened by Preview & send for the missing start date: sending continues once it's set. */
  const [sendAfterDates, setSendAfterDates] = useState(false);
  /** Stages saved by the dialog, read when it closes (state updates land a render later). */
  const savedStagesRef = useRef<Estimate["stages"] | null>(null);
  const [acceptStep, setAcceptStep] = useState<"choose" | "job" | "invoice">("choose");
  const [jobStartAt, setJobStartAt] = useState("");
  const [jobDueAt, setJobDueAt] = useState("");
  const [invoiceDueAt, setInvoiceDueAt] = useState("");
  const [sendEstimate, setSendEstimate] = useState<Estimate | null>(null);
  useEffect(() => {
    if (!acceptOpen) {
      setAcceptStep("choose");
      return;
    }
    const today = todayISO();
    setJobStartAt(today);
    setJobDueAt(today);
    const invoiceDue = new Date(`${today}T12:00:00`);
    invoiceDue.setDate(invoiceDue.getDate() + 14);
    setInvoiceDueAt(invoiceDue.toISOString().slice(0, 10));
    setAcceptStep(estimate?.invoiceId ? "job" : "choose");
  }, [acceptOpen, estimate?.invoiceId]);

  /** The invoice made from this estimate (directly, or later from its job), for its status line. */
  const [linkedInvoice, setLinkedInvoice] = useState<Invoice | null>(null);
  useEffect(() => {
    const invoiceId = estimate?.invoiceId;
    if (!invoiceId) {
      setLinkedInvoice(null);
      return;
    }
    let cancelled = false;
    void getInvoice(invoiceId)
      .then((invoice) => {
        if (!cancelled) setLinkedInvoice(invoice);
      })
      .catch(() => {
        if (!cancelled) setLinkedInvoice(null);
      });
    return () => {
      cancelled = true;
    };
  }, [estimate?.invoiceId]);

  const [scopeOfWork, setScopeOfWork] = useState("");
  const [terms, setTerms] = useState("Proposal valid for 30 calendar days from issue date.");
  const [discount, setDiscount] = useState(0);
  const [lines, setLines] = useState<JobCostLine[]>([createEmptyLine("labor")]);
  /** Line sections in first-seen order ("" = General) — the default project stages. */
  const lineSections = useMemo(() => {
    const seen: string[] = [];
    for (const line of lines) {
      const key = String(line.section || "").trim();
      if (!seen.includes(key)) seen.push(key);
    }
    return seen;
  }, [lines]);
  /** Sections with line items but no schedule (stage time) yet: a one-time, optional reminder on send (client). */
  const unscheduledSections = useMemo(() => {
    const stageSections = new Set((estimate?.stages || []).map((stage) => String(stage.section || "").trim()));
    const missing: string[] = [];
    for (const line of lines) {
      if (!line.description.trim()) continue;
      const key = String(line.section || "").trim();
      const label = key || "General";
      if (!stageSections.has(key) && !missing.includes(label)) missing.push(label);
    }
    return missing;
  }, [lines, estimate?.stages]);
  const [taxRatePercent, setTaxRatePercent] = useState(0);
  /**
   * The tax rate loads in the background (GET /tax-rate) so it never holds up the page.
   * Saves wait on this promise; print / preview stay disabled until `taxRateReady`.
   */
  const taxRatePromiseRef = useRef<Promise<number>>(Promise.resolve(0));
  const [taxRateReady, setTaxRateReady] = useState(false);
  /** State the loaded rate belongs to, and whether it has arrived (read inside load). */
  const taxRateStateRef = useRef("");
  const taxRateReadyRef = useRef(false);
  useEffect(() => {
    taxRateReadyRef.current = taxRateReady;
  }, [taxRateReady]);
  const [followUpAt, setFollowUpAt] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [prepFindings, setPrepFindings] = useState("");
  const [prepMeasurements, setPrepMeasurements] = useState<OpportunityMeasurement[]>([]);
  const [prepAttachments, setPrepAttachments] = useState<OpportunityAttachment[]>([]);
  const [prepWorkItems, setPrepWorkItems] = useState<AssessmentWorkItem[]>([]);
  const prepInfoRef = useRef<HTMLDivElement>(null);
  /** When Existing info / Site visits is expanded, hide the estimate builder underneath. */
  const [prepPanelOpen, setPrepPanelOpen] = useState(false);
  const [activityExpanded, setActivityExpanded] = useState(false);

  /**
   * Last copy of the sheet the server has (null while loading or when locked).
   * `saved` is what the background auto-save compares against.
   */
  const sheetBaseRef = useRef<{ id: string; base: string; saved: SheetDraft } | null>(null);
  /** Latest values the async auto-save needs (it runs after renders and after leaving the page). */
  const autoSaveCtx = useRef<{ opportunity: EstimateV2Opportunity | null; estimate: Estimate | null; taxRatePercent: number }>({
    opportunity: null,
    estimate: null,
    taxRatePercent: 0,
  });
  /** Edits not yet sent to the server, and the timer that sends them. */
  const unsavedSheetRef = useRef<SheetDraft | null>(null);
  const autoSaveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  /** "unsaved": edits to a sent estimate (never auto-saved) wait for "Save changes". */
  const [autoSaveState, setAutoSaveState] = useState<"idle" | "saving" | "saved" | "error" | "unsaved">("idle");
  /** Draft the background auto-save created this visit (Build estimate then says "created", not "built"). */
  const [autoCreatedEstimateId, setAutoCreatedEstimateId] = useState<string | null>(null);
  // Previous: userSavedEstimateId (Preview & send after "Save draft"). Now Preview & send follows the
  // status: it shows once the estimate is built ("Ready to send") or sent.
  /** "Is this a multi-day project?" — only after Build estimate / Preview & send; `then` continues that action. */
  const [stagePrompt, setStagePrompt] = useState<{ then?: () => void } | null>(null);

  // The auto-save decides from the estimate's status (draft / built-never-sent → saved; sent → never
  // silently). Keep its copy current after every change (share link, send, build), so an edit right
  // after sharing can't be saved against the older status.
  useEffect(() => {
    if (estimate?.id) autoSaveCtx.current = { ...autoSaveCtx.current, estimate };
  }, [estimate]);

  /** Send pending edits now: creates the draft estimate when needed and saves every line. */
  const flushSheetAutoSave = useCallback(() => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const target = sheetBaseRef.current;
    const sheet = unsavedSheetRef.current;
    const { opportunity: opp } = autoSaveCtx.current;
    if (!target || !sheet || !opp || opp.id !== target.id) return;
    unsavedSheetRef.current = null;
    const estimateChanged = estimateSheetSignature(sheet) !== estimateSheetSignature(target.saved);
    const prepChanged = prepSheetSignature(sheet) !== prepSheetSignature(target.saved);
    if (!estimateChanged && !prepChanged) return;
    if (mountedRef.current) setAutoSaveState("saving");
    void queueSheetSave(opp.id, async () => {
      if (prepChanged) {
        await updateEstimateV2Opportunity(opp.id, {
          prepFindings: sheet.prepFindings,
          prepMeasurements: sheet.prepMeasurements.filter((item) => String(item.label || "").trim()),
          workItems: sheet.prepWorkItems.filter((item) => String(item.description || "").trim()),
        });
      }
      const current = autoSaveCtx.current.estimate;
      // A blank sheet never creates an estimate on its own.
      const worthCreating = Boolean(current?.id) || filledSheetLines(sheet.lines).length > 0;
      if (estimateChanged && worthCreating && canAutoSaveToServer(current)) {
        const rate = await taxRatePromiseRef.current;
        const saved = await persistEstimateSheet({ opportunity: opp, current, sheet, taxRatePercent: rate });
        autoSaveCtx.current = { ...autoSaveCtx.current, estimate: saved };
        return { saved, created: !current?.id };
      }
      return null;
    })
      .then((result) => {
        if (result && mountedRef.current) {
          const { saved } = result;
          setEstimate(saved);
          if (result.created) {
            setAutoCreatedEstimateId(saved.id);
            setOpportunity((existing) =>
              existing && existing.id === opp.id ? { ...existing, estimates: [saved, ...(existing.estimates || [])] } : existing,
            );
          }
        }
        // Only what was really saved counts as saved. Previous: the whole sheet was marked saved even
        // when the estimate part was skipped (sent estimate), so "Save changes" then saw nothing new
        // and saved nothing while still saying "Estimate saved."
        const base = sheetBaseRef.current;
        const estimateSkipped = estimateChanged && !result;
        if (base && base.id === opp.id) {
          sheetBaseRef.current = estimateSkipped
            ? {
                ...base,
                saved: {
                  ...base.saved,
                  prepFindings: sheet.prepFindings,
                  prepMeasurements: sheet.prepMeasurements,
                  prepWorkItems: sheet.prepWorkItems,
                },
              }
            : { ...base, saved: sheet };
        }
        // Nothing typed since — the browser copy is no longer needed.
        if (!unsavedSheetRef.current) writeSheetDraft(opp.id, null);
        if (mountedRef.current) setAutoSaveState(estimateSkipped && autoSaveCtx.current.estimate?.id ? "unsaved" : "saved");
      })
      .catch(() => {
        // Keep the browser copy; the next edit (or visit) tries again.
        if (mountedRef.current) setAutoSaveState("error");
      });
  }, []);

  // Auto-save: every edit is kept in this browser straight away and sent to the server
  // shortly after typing stops, so switching tabs or pages never loses entered line items.
  useEffect(() => {
    const target = sheetBaseRef.current;
    if (!target) return;
    const sheet: SheetDraft = {
      scopeOfWork,
      terms,
      discount: Number(discount) || 0,
      lines,
      prepFindings,
      prepMeasurements,
      prepWorkItems,
    };
    if (sheetSignature(sheet) === sheetSignature(target.saved)) {
      unsavedSheetRef.current = null;
      writeSheetDraft(target.id, null);
      return;
    }
    writeSheetDraft(target.id, { base: target.base, sheet, savedAt: new Date().toISOString() });
    unsavedSheetRef.current = sheet;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(flushSheetAutoSave, 1200);
  }, [scopeOfWork, terms, discount, lines, prepFindings, prepMeasurements, prepWorkItems, flushSheetAutoSave]);

  // Leaving the page (sidebar, tab, another record) saves whatever is still pending.
  useEffect(() => {
    mountedRef.current = true;
    const onHide = () => flushSheetAutoSave();
    // Switching to another browser tab saves too (not only leaving the page).
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushSheetAutoSave();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      mountedRef.current = false;
      flushSheetAutoSave();
    };
  }, [flushSheetAutoSave]);

  /** Saved to the server explicitly — drop the browser copy and any pending auto-save. */
  const clearSheetDraft = useCallback(() => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    unsavedSheetRef.current = null;
    if (sheetBaseRef.current) writeSheetDraft(sheetBaseRef.current.id, null);
    sheetBaseRef.current = null;
  }, []);

  // Ready-made templates: start choice, applied template, and the "save as template" prompt.
  const [templateCatalog, setTemplateCatalog] = useState<EstimateTemplateCategory[] | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [startOnTemplates, setStartOnTemplates] = useState(false);
  const [templateMemory, setTemplateMemory] = useState<TemplateMemory>(() => readTemplateMemory(opportunityId));
  const [savePrompt, setSavePrompt] = useState<{ mode: "edited" | "manual"; signature: string } | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const afterPromptRef = useRef<(() => void) | null>(null);
  const startParamHandled = useRef(false);

  const refreshTemplateCatalog = useCallback((force = false) => {
    getEstimateTemplateCatalog({ force })
      .then(setTemplateCatalog)
      .catch(() => setTemplateCatalog([]));
  }, []);

  // Only the template dialogs use the catalog: load it once the estimate is on screen, or right
  // away when the page opens straight into the template choice (?start=1).
  const catalogRequested = useRef(false);
  useEffect(() => {
    if (catalogRequested.current) return;
    if (loading && new URLSearchParams(window.location.search).get("start") !== "1") return;
    catalogRequested.current = true;
    refreshTemplateCatalog();
  }, [loading, refreshTemplateCatalog]);

  const rememberTemplate = useCallback(
    (patch: Partial<TemplateMemory>) => {
      setTemplateMemory((current) => {
        const next = { ...current, ...patch };
        writeTemplateMemory(opportunityId, next);
        return next;
      });
    },
    [opportunityId],
  );

  const load = useCallback(async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    if (!silent) setLoading(true);
    /** Leaving for another URL: keep the spinner instead of flashing "Estimate not found". */
    let handingOver = false;
    try {
      let data: EstimateV2Opportunity;
      /** Estimate detail sent along with the opportunity (undefined on an older API). */
      let bundled: { estimate?: Estimate } = {};
      // A save started just before leaving the page must land before we read it back.
      await pendingSheetSaves.get(opportunityId);
      try {
        const bundle = await getEstimateV2OpportunityBundle(opportunityId, { silent: true });
        data = bundle.opportunity;
        bundled = bundle;
      } catch (lookupError) {
        // Only a missing opportunity falls through to the classic estimate; other failures show as errors.
        if ((lookupError as { response?: { status?: number } } | null)?.response?.status !== 404) throw lookupError;
        // Deep links may still carry a classic Estimate id — resolve to opportunity.
        const byEstimate = await getOpportunityByEstimateId(opportunityId, {
          silent: true,
        }).catch(() => null);
        handingOver = true;
        if (byEstimate?.id && byEstimate.id !== opportunityId) {
          router.replace(`/pro/dashboard/new-estimate/${byEstimate.id}`);
          return;
        }
        // A classic estimate without an opportunity: open it in the classic estimate view.
        router.replace(`/pro/dashboard/estimates/${opportunityId}`);
        return;
      }
      setOpportunity(data);
      autoSaveCtx.current = { ...autoSaveCtx.current, opportunity: data };
      setFollowUpAt(
        data.followUpAt ? new Date(data.followUpAt).toISOString().slice(0, 10) : "",
      );
      setFollowUpNotes(data.followUpNotes || "");
      // Hold off auto-saving until the sheet below is fully loaded.
      sheetBaseRef.current = null;
      const loadedMeasurements: OpportunityMeasurement[] =
        (data.prepMeasurements || []).map((item, index) => ({
          ...item,
          id: item.id || `pm_${index}`,
          label: item.label || "",
          value: item.value || "",
          unit: item.unit || "",
        }));
      setPrepAttachments(
        (data.customerAttachments || []).map((item, index) => ({
          ...item,
          id: item.id || `pa_${index}`,
          name: item.name || "",
          url: item.url,
          type: item.type || "",
          size: item.size || 0,
          addedAt: item.addedAt,
        })),
      );
      const loadedWorkItems: AssessmentWorkItem[] =
        (data.workItems || []).map((item, index) => {
          const typeRaw = String(item.type || "labor").toLowerCase();
          const type =
            typeRaw === "equipment"
              ? ("equipment" as const)
              : typeRaw === "material" || typeRaw === "materials"
                ? ("material" as const)
                : ("labor" as const);
          return {
            ...item,
            id: item.id || `owi_${index}`,
            description: item.description || "",
            type,
            quantity: item.quantity ?? 1,
            unit: item.unit || (type === "labor" ? "hr" : "ea"),
            unitPrice: item.unitPrice ?? null,
          };
        });

      // Tax rate only needs the property City + State (city rate, else state rate): load it in the
      // background, the page doesn't wait. A quiet reload (after a save / send) keeps the rate
      // already loaded for the same city + state.
      const rateState = `${String(data.propertyAddress?.state || "").trim().toUpperCase()}|${String(
        data.propertyAddress?.city || "",
      )
        .trim()
        .toLowerCase()}`;
      const reuseRate = silent && taxRateStateRef.current === rateState && taxRateReadyRef.current;
      taxRateStateRef.current = rateState;
      const ratePromise: Promise<number> = (
        reuseRate ? taxRatePromiseRef.current : fetchTaxRatePercent(data.propertyAddress)
      ).then((rate) => {
        if (taxRatePromiseRef.current === ratePromise) {
          setTaxRatePercent(rate);
          autoSaveCtx.current = { ...autoSaveCtx.current, taxRatePercent: rate };
          setTaxRateReady(true);
        }
        return rate;
      });
      taxRatePromiseRef.current = ratePromise;
      const linked = data.estimates?.[0] || null;
      let loadedScope: string;
      let loadedTerms = "Proposal valid for 30 calendar days from issue date.";
      let loadedDiscount = 0;
      let loadedLines: JobCostLine[];
      let freshEstimate: Estimate | null = null;
      if (linked?.id) {
        freshEstimate =
          (bundled.estimate?.id === linked.id ? bundled.estimate : await getEstimate(linked.id)) || linked;
        setEstimate(freshEstimate);
        // withoutCallTranscript: a visit's findings copied from older AI notes carry the call transcript.
        loadedScope = stripChangeRequestLinesFromNotes(
          freshEstimate.notes || data.description || withoutCallTranscript(data.prepFindings || ""),
        );
        loadedTerms = freshEstimate.terms || loadedTerms;
        loadedDiscount = Number(freshEstimate.discount) || 0;
        const fromEstimate = estimateToLines(freshEstimate);
        const estimateHasContent = fromEstimate.some(
          (line) => line.description.trim() && line.description !== "Labour",
        );
        if (estimateHasContent) {
          loadedLines = fromEstimate;
        } else {
          const fromWork = collectStartingLines(data);
          loadedLines = fromWork.length ? fromWork : [createEmptyLine("labor")];
        }

        // Heal drift: opportunity pipeline status must follow the linked estimate.
        const expected = opportunityStatusForEstimateStatus(freshEstimate.status);
        if (expected && data.status !== expected) {
          try {
            await updateEstimateV2Opportunity(data.id, { status: expected });
            data = { ...data, status: expected };
            setOpportunity(data);
          } catch {
            /* non-blocking */
          }
        }
      } else {
        setEstimate(null);
        loadedScope = data.description || withoutCallTranscript(data.prepFindings || "");
        const fromWork = collectStartingLines(data);
        loadedLines = fromWork.length ? fromWork : [createEmptyLine("labor")];
      }

      // Server copy of the sheet; bring back unsaved edits made on top of exactly this copy.
      const serverSheet: SheetDraft = {
        scopeOfWork: loadedScope,
        terms: loadedTerms,
        discount: loadedDiscount,
        lines: loadedLines,
        prepFindings: data.prepFindings || "",
        prepMeasurements: loadedMeasurements,
        prepWorkItems: loadedWorkItems,
      };
      const base = sheetSignature(serverSheet);
      const stored = readSheetDraft(data.id);
      const editable = !isEstimateLocked(freshEstimate);
      const restored =
        editable && stored && stored.base === base && sheetSignature(stored.sheet) !== base ? stored.sheet : null;
      if (stored && !restored) writeSheetDraft(data.id, null);
      const sheet = restored || serverSheet;
      setScopeOfWork(sheet.scopeOfWork);
      setTerms(sheet.terms);
      setDiscount(Number(sheet.discount) || 0);
      setLines(sheet.lines.length ? sheet.lines : [createEmptyLine("labor")]);
      setPrepFindings(sheet.prepFindings);
      setPrepMeasurements(sheet.prepMeasurements);
      setPrepWorkItems(sheet.prepWorkItems);
      // Edits restored from this browser are saved to the server by the auto-save effect.
      sheetBaseRef.current = editable ? { id: data.id, base, saved: serverSheet } : null;
      autoSaveCtx.current = { ...autoSaveCtx.current, estimate: freshEstimate };

      // New estimate wizard → "Create estimate now" lands here with ?start=1: ask Manual vs Template.
      if (!silent && !startParamHandled.current && new URLSearchParams(window.location.search).get("start") === "1") {
        startParamHandled.current = true;
        window.history.replaceState(window.history.state, "", `/pro/dashboard/new-estimate/${data.id}`);
        if (!isEstimateLocked(freshEstimate)) {
          setStartOnTemplates(false);
          setStartOpen(true);
        }
      }

      // Full load only: open prep path when no estimate yet; never fight silent refreshes.
      if (!silent) {
        const needsPrep =
          data.prepChoice === "have_information" ||
          data.prepChoice === "schedule_assessment";
        const hasEst = Boolean(data.estimates?.[0]?.id);
        // Client: Site visits / Existing information start closed every time the page opens.
        // setPrepPanelOpen(needsPrep && !hasEst);
        void needsPrep;
        void hasEst;
        setPrepPanelOpen(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load estimate.");
    } finally {
      if (!silent && !handingOver) setLoading(false);
    }
  }, [opportunityId, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const visits: EstimateV2SiteAssessment[] = useMemo(
    () => opportunity?.siteAssessments || [],
    [opportunity],
  );

  // Route map tabs: the customer profile address and every technician on an open visit.
  const customerAddresses = useMemo(
    () =>
      defaultAddressFirst(
        opportunity && typeof opportunity.customerId === "object" ? opportunity.customerId.serviceAddresses : [],
      ),
    [opportunity],
  );
  const visitTechnicians = useMemo(() => {
    const seen = new Map<string, string>();
    for (const visit of visits) {
      if (!visit.assignedEmployeeId || visit.status === "cancelled") continue;
      if (!seen.has(visit.assignedEmployeeId)) seen.set(visit.assignedEmployeeId, visit.assignedEmployeeName || "Technician");
    }
    return [...seen].map(([employeeId, name]) => ({ employeeId, name }));
  }, [visits]);

  // Assign technician / Assign contractor: header buttons + crew cards (same as on a job).
  const { contractors } = useCrmDirectory({ customerLookup: false });
  /** Crew dialog: Add (no person) or Change (that person). Was: one technician / one contractor. */
  const [crewEdit, setCrewEdit] = useState<{ mode: EstimateCrewMode; id: string; label: string } | null>(null);
  const setCrewMode = (mode: EstimateCrewMode) => setCrewEdit({ mode, id: "", label: "" });
  /** Id of the crew member being removed. */
  const [removingCrew, setRemovingCrew] = useState<string | null>(null);
  // Accepted estimates keep Assign technician / contractor until they become a job (then the job has the crew).
  /**
   * Closed estimate: converted to a job (incl. completed / paid jobs and invoices), declined,
   * expired, or the opportunity was lost. Nothing on it changes any more — crew, schedule, lines.
   * (Approved but not converted stays schedulable: the work still goes on the calendar first.)
   */
  const estimateClosed =
    opportunity?.status === "lost" ||
    Boolean(estimate?.jobId) ||
    CLOSED_ESTIMATE_STATUSES.has(String(estimate?.status || ""));
  // Was: lost || jobId only — a declined or expired estimate still offered Change / Remove technician.
  const crewLocked = estimateClosed;
  const openVisitCount = visits.filter((visit) => !["completed", "cancelled", "no_show"].includes(visit.status)).length;
  const technicianId = opportunity?.assignedEmployeeId || "";
  const technicianLabel = useMemo(() => {
    if (!technicianId) return "";
    const member = employees.find((item) => item.id === technicianId);
    if (member) return employeeName(member);
    // Server sends the real name with the opportunity (previous: fell back to "Assigned technician"
    // whenever the team list wasn't loaded on this page).
    return (
      opportunity?.assignedEmployeeName ||
      visits.find((visit) => visit.assignedEmployeeId === technicianId)?.assignedEmployeeName ||
      "Assigned technician"
    );
  }, [employees, technicianId, visits, opportunity?.assignedEmployeeName]);
  const contractorId = opportunity?.assignedContractorId || "";
  const contractorLabel = useMemo(() => {
    if (!contractorId) return "";
    const match = contractors.find((item) => item.id === contractorId);
    if (match) return match.companyName || `${match.firstName} ${match.lastName}`.trim();
    return (
      opportunity?.assignedContractorName ||
      visits.find((visit) => visit.assignedContractorId === contractorId)?.assignedContractorName ||
      "Assigned contractor"
    );
  }, [contractorId, contractors, visits, opportunity?.assignedContractorName]);

  /** Next open site visit, for "Scheduled …" on the technician card. */
  const nextVisitAt = useMemo(() => {
    const times = visits
      .filter((visit) => visit.scheduledAt && !["completed", "cancelled", "no_show"].includes(visit.status))
      .map((visit) => String(visit.scheduledAt))
      .sort();
    return times[0] || "";
  }, [visits]);

  /**
   * Everyone on the estimate, in order (first = lead technician / primary contractor). Older
   * servers send only the single assigned id, which becomes a one-person list.
   */
  const technicianCrew = useMemo<EstimateCrewMember[]>(() => {
    const list = opportunity?.assignedEmployees?.length
      ? opportunity.assignedEmployees
      : technicianId
        ? [{ id: technicianId, name: technicianLabel, trade: opportunity?.assignedEmployeeTrade, role: "lead" as const }]
        : [];
    return list.map((member) => {
      const known = employees.find((item) => item.id === member.id);
      return { ...member, name: member.name || (known ? employeeName(known) : "") || "Technician" };
    });
  }, [opportunity?.assignedEmployees, opportunity?.assignedEmployeeTrade, technicianId, technicianLabel, employees]);
  const contractorCrew = useMemo<EstimateCrewMember[]>(() => {
    const list = opportunity?.assignedContractors?.length
      ? opportunity.assignedContractors
      : contractorId
        ? [{ id: contractorId, name: contractorLabel, trade: opportunity?.assignedContractorTrade, role: "primary" as const }]
        : [];
    return list.map((member) => {
      const known = contractors.find((item) => item.id === member.id);
      const knownName = known ? known.companyName || `${known.firstName} ${known.lastName}`.trim() : "";
      return { ...member, name: member.name || knownName || "Contractor" };
    });
  }, [opportunity?.assignedContractors, opportunity?.assignedContractorTrade, contractorId, contractorLabel, contractors]);

  /** Remove on a crew card: takes that one person off (the lead's open visits pass to the next technician). */
  async function removeCrew(mode: EstimateCrewMode, member: EstimateCrewMember) {
    if (!opportunity || removingCrew) return;
    if (!window.confirm(`Remove ${member.name} from ${opportunity.number}?`)) return;
    setRemovingCrew(member.id);
    try {
      const updated = await assignEstimateV2Crew(opportunity.id, {
        ...(mode === "technician" ? { removeEmployeeId: member.id } : { removeContractorId: member.id }),
        applyToVisits: true,
      });
      setOpportunity((prev) => (prev ? { ...prev, ...updated } : updated));
      toast.success(`${member.name} removed from this estimate.`);
    } catch (error) {
      toast.error(extractErrorMessage(error) || `Could not remove the ${mode}.`);
    } finally {
      setRemovingCrew(null);
    }
  }

  const hasCompletedVisit = useMemo(
    () => visits.some((visit) => visit.status === "completed"),
    [visits],
  );

  const visitSupportSummary = useMemo(() => {
    const fromExisting = opportunity?.prepChoice === "have_information";
    const activeVisits = fromExisting
      ? []
      : visits.filter((visit) => !["cancelled", "no_show"].includes(visit.status));
    const visitWorkCount = activeVisits.reduce(
      (sum, visit) =>
        sum +
        (visit.workItems || []).filter((item) => String(item.description || "").trim())
          .length,
      0,
    );
    const oppWorkCount = (opportunity?.workItems || []).filter((item) =>
      String(item.description || "").trim(),
    ).length;
    const photoCount = fromExisting
      ? opportunity?.customerAttachments?.length || 0
      : activeVisits.reduce((sum, visit) => sum + (visit.photos?.length || 0), 0);
    const noteCount = fromExisting
      ? String(opportunity?.prepFindings || "").trim()
        ? 1
        : 0
      : activeVisits.reduce((sum, visit) => {
          const bits = [visit.findings, visit.notes, visit.customerRequirements].filter(
            (value) => String(value || "").trim(),
          );
          return sum + bits.length;
        }, 0);
    const measurements = (
      fromExisting
        ? opportunity?.prepMeasurements || []
        : activeVisits.flatMap((visit) => visit.measurements || [])
    ).filter((item) => String(item.label || "").trim());
    const measurementCount = measurements.length;
    const workItemCount = fromExisting ? oppWorkCount : visitWorkCount + oppWorkCount;
    if (!activeVisits.length && !workItemCount && !measurementCount && !photoCount && !noteCount) {
      return null;
    }
    return {
      visitCount: activeVisits.length,
      photoCount,
      noteCount,
      measurementCount,
      measurements,
      workItemCount,
      fromExistingInformation: fromExisting,
    };
  }, [visits, opportunity]);

  const mix = useMemo(() => jobCostMix(lines), [lines]);
  const subtotal = mix.total;
  const taxAmount = Math.round(subtotal * (taxRatePercent / 100) * 100) / 100;
  const grandTotal = Math.max(0, subtotal - (Number(discount) || 0) + taxAmount);
  const filledLines = useMemo(
    () => lines.filter((line) => line.description.trim() || Number(line.unitPrice) > 0),
    [lines],
  );

  /**
   * Prints the customer-facing document from what is on screen right now — works for drafts
   * and "Ready to send" too (e.g. the customer is standing there). Nothing is saved or sent,
   * and the user stays on this page: the browser's print dialog opens in place.
   */
  /** The customer document from what is on screen (print and the inline Preview). */
  function buildPrintJob() {
    if (!opportunity || !filledLines.length) return null;
    const property = opportunity.propertyAddress;
    const contact = customerContactFromOpportunity(opportunity);
    const companySig = estimate?.companySignature;
    const customerSig = estimate?.signature;
    return {
      snapshot: {
        token: estimate?.shareToken || "",
        estimateId: estimate?.id || opportunity.id,
        number: estimate?.number || "Draft",
        companyName: provider.companyName,
        companyEmail: provider.email,
        companyPhone: provider.phone,
        companyStreet: provider.street,
        companyCity: provider.city,
        companyState: provider.state,
        companyZip: provider.zip,
        logoUrl: provider.logoUrl,
        logoInitials: provider.logoInitials,
        licensed: provider.licensed,
        insured: provider.insured,
        providerEmail: provider.email,
        customerName: customerNameFromOpportunity(opportunity),
        customerEmail: contact?.email || undefined,
        customerPhone: contact?.phone || undefined,
        street: property?.street || property?.address || "",
        city: property?.city || "",
        state: property?.state || "",
        zip: property?.zip || "",
        issuedAt: estimate?.issuedAt || new Date().toISOString(),
        expiresAt: estimate?.expiresAt,
        notes: stripChangeRequestLinesFromNotes(scopeOfWork) || undefined,
        terms: terms.trim() || undefined,
        items: filledLines.map((line) => ({
          description: line.description,
          kind: line.kind,
          quantity: line.quantity,
          unit: line.unit,
          unitPrice: line.unitPrice,
          total: lineTotal(line),
          ...(line.kind === "materials" && line.images?.length ? { images: line.images } : {}),
          ...(line.section ? { section: line.section } : {}),
          // Customer copy: optional flag only (cost / profit stay internal).
          ...optionExtras(line),
        })),
        subtotal,
        discount: Math.max(0, Number(discount) || 0) || undefined,
        tax: taxAmount,
        taxRatePercent,
        total: grandTotal,
        createdAt: new Date().toISOString(),
        status: estimate?.status,
        companySignedBy: companySig?.signedBy || undefined,
        companySignedAt: companySig?.signedAt || undefined,
        companySignatureDataUrl: companySig?.imageBase64 || undefined,
      },
      approval: customerSig
        ? {
            estimateId: estimate?.id || opportunity.id,
            signedBy: customerSig.signedBy,
            signedAt: customerSig.signedAt,
            signatureDataUrl: customerSig.imageBase64 || "",
          }
        : undefined,
    };
  }

  function printEstimate() {
    if (!opportunity) return;
    if (!filledLines.length) {
      toast.error("Add at least one line item to print the estimate.");
      return;
    }
    const job = buildPrintJob();
    if (job) setPrintJob(job);
  }

  /** Site visits only for the assessment path — never when user already has information. */
  const showVisits =
    opportunity?.prepChoice === "schedule_assessment" ||
    (visits.length > 0 &&
      opportunity?.prepChoice !== "have_information" &&
      opportunity?.prepChoice !== "create_now");

  const showPrepInfo = opportunity?.prepChoice === "have_information";

  const activityTimeline = useMemo(() => {
    type TimelineItem = {
      key: string;
      action: string;
      details?: string;
      at: string;
    };
    const items: TimelineItem[] = [];

    for (const [index, item] of (opportunity?.activities || []).entries()) {
      if (!item?.action) continue;
      items.push({
        key: `opp-${item.at || index}-${item.action}`,
        action: item.action,
        details: item.details || undefined,
        at: item.at || "",
      });
    }

    for (const [index, item] of (estimate?.activities || []).entries()) {
      if (!item?.title) continue;
      items.push({
        key: `est-act-${item.id || index}-${item.title}`,
        action: item.title,
        details: item.description || undefined,
        at: item.createdAt || "",
      });
    }

    for (const [index, item] of (estimate?.logs || []).entries()) {
      if (!item?.action) continue;
      // Prefer higher-level activities for share/status noise when both exist.
      if (
        item.action === "Status set" ||
        item.action === "Estimate shared" ||
        item.action === "Updated estimate shared"
      ) {
        continue;
      }
      items.push({
        key: `est-log-${item.id || index}-${item.action}`,
        action: item.action,
        details: item.details || undefined,
        at: item.timestamp || "",
      });
    }

    const seen = new Set<string>();
    return items
      .sort(
        (a, b) =>
          new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime(),
      )
      .filter((item) => {
        const day = String(item.at || "").slice(0, 10);
        const dedupe = `${item.action}|${item.details || ""}|${day}`;
        if (seen.has(dedupe)) return false;
        seen.add(dedupe);
        return true;
      });
  }, [opportunity?.activities, estimate?.activities, estimate?.logs]);

  const informationSourceLabel = useMemo(() => {
    if (!opportunity) return null;
    if (opportunity.prepChoice === "have_information") {
      const when = opportunity.updatedAt || opportunity.createdAt;
      return `Existing information${when ? ` · ${formatDate(when)}` : ""}`;
    }
    const completed = visits.filter((visit) =>
      ["completed", "in_progress"].includes(visit.status),
    );
    const sourceVisit = completed[0] || visits[0];
    if (sourceVisit) {
      const label =
        sourceVisit.visitTypeLabel ||
        `Visit #${sourceVisit.sequenceNumber || 1}`;
      // Booked visits read in the zone they were booked in (matches the Schedule calendar).
      const when = sourceVisit.scheduledAt
        ? visitWallClock(sourceVisit.scheduledAt, sourceVisit.tzOffsetMinutes)
        : sourceVisit.completedAt;
      return `Site assessment · ${label}${when ? ` · ${formatDate(when)}` : ""}`;
    }
    if (opportunity.prepChoice === "create_now") return "Created directly";
    return null;
  }, [opportunity, visits]);

  const canBuildEstimate =
    Boolean(estimate) ||
    opportunity?.prepChoice === "have_information" ||
    opportunity?.prepChoice === "create_now" ||
    hasCompletedVisit ||
    opportunity?.status === "assessment_completed" ||
    opportunity?.status === "estimate_draft" ||
    opportunity?.status === "estimate_sent" ||
    opportunity?.status === "won";

  /** On visit / existing-info paths, hide the estimate while that panel is expanded. */
  const showEstimateSection =
    opportunity?.prepChoice === "create_now" ||
    (!showVisits && !showPrepInfo) ||
    !prepPanelOpen;

  /**
   * Create the estimate if needed — and save the labour / material lines,
   * scope, terms, and discount already entered (same payload as Save draft).
   */
  async function ensureEstimate() {
    if (!opportunity) return null;
    if (estimate?.id) return estimate;
    return saveEstimateDraft({ silent: true });
  }

  const templateCategory = findTemplateCategory(templateCatalog || [], opportunity?.categoryName);
  const hasLineContent = filledLines.some((line) => line.description.trim());
  const fillsPrepWorkItems = opportunity?.prepChoice === "have_information" && prepPanelOpen && !estimate?.id;
  const templateWouldReplace = fillsPrepWorkItems
    ? prepWorkItems.some((item) => String(item.description || "").trim())
    : hasLineContent;

  function openStartDialog(options?: { templatesOnly?: boolean }) {
    if (isEstimateLocked(estimate)) return;
    setStartOnTemplates(Boolean(options?.templatesOnly));
    setStartOpen(true);
  }

  function scrollToEstimate() {
    window.setTimeout(() => {
      estimateSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }


  /** Load a template into the sheet; the provider edits from there. */
  function applyTemplate(template: EstimateTemplate, options?: { quiet?: boolean }) {
    if (!opportunity) return;
    const nextLines = templateItemsToLines(template.items);
    const currentScope = scopeOfWork.trim();
    const defaultScope = [opportunity.description, opportunity.prepFindings].map((value) => String(value || "").trim());
    // Keep a scope the provider wrote; replace an empty one or the copied customer description.
    const nextScope =
      template.scopeOfWork && (!currentScope || defaultScope.includes(currentScope)) ? template.scopeOfWork : scopeOfWork;
    if (fillsPrepWorkItems) {
      setPrepWorkItems(
        template.items.map((item, index) => ({
          id: `tpl_wi_${Date.now().toString(36)}_${index}`,
          description: item.description,
          type: item.kind,
          quantity: item.quantity,
          unit: item.unit || (item.kind === "labor" ? "hr" : "ea"),
          unitPrice: item.unitPrice,
          ...(item.section ? { section: item.section } : {}),
        })),
      );
    } else {
      setLines(nextLines.length ? nextLines : [createEmptyLine("labor")]);
      // Ready-made template → Home Depot cost on its specific material lines for this job's ZIP
      // (Cost only: the template's prices and blank profit % stay). Runs in the background.
      if (nextLines.some((line) => line.kind === "materials")) {
        const context = materialPricingContextOf(opportunity, {
          categoryKey: template.categoryKey,
          subcategoryName: template.subcategoryName,
        });
        void fetchHomeDepotCosts(nextLines, context, { overwrite: false, silent: true })
          .then(({ patches }) => {
            if (!patches.size) return;
            setLines((current) => applyCostPatches(current, patches));
            toast.success(
              `Home Depot cost added to ${patches.size} material line${patches.size === 1 ? "" : "s"} — set your profit % to price them.`,
            );
          })
          .catch(() => undefined);
      }
    }
    setScopeOfWork(nextScope);
    rememberTemplate({
      applied: {
        id: template.id,
        source: template.source,
        name: template.name,
        categoryKey: template.categoryKey,
        subcategoryName: template.subcategoryName,
        signature: templateSignature(nextScope, nextLines),
      },
    });
    if (template.subcategoryName && template.subcategoryName !== opportunity.subcategoryName) {
      setOpportunity((current) => (current ? { ...current, subcategoryName: template.subcategoryName } : current));
      void updateEstimateV2Opportunity(opportunity.id, { subcategoryName: template.subcategoryName }).catch(() => {});
    }
    if (fillsPrepWorkItems) {
      window.setTimeout(() => prepInfoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    } else if (!options?.quiet) {
      scrollToEstimate();
    }
  }

  /**
   * After Save draft / Build / Send: if the sheet was built by hand, or a loaded
   * template was changed, offer to keep it as the provider's own template.
   * `next` runs once the provider answers (or straight away when there is nothing to ask).
   */
  function offerSaveTemplate(next?: () => void) {
    const run = () => next?.();
    if (isEstimateLocked(estimate) || !templateCatalog?.length || !linesToTemplateItems(lines).length) return run();
    const signature = templateSignature(scopeOfWork, lines);
    const applied = templateMemory.applied;
    const mode = applied ? (applied.signature !== signature ? "edited" : null) : "manual";
    if (!mode || templateMemory.prompted === signature) return run();
    afterPromptRef.current = next || null;
    setSavePrompt({ mode, signature });
  }

  function finishSavePrompt() {
    const next = afterPromptRef.current;
    afterPromptRef.current = null;
    setSavePrompt(null);
    next?.();
  }

  async function saveSheetAsTemplate(input: { categoryKey: string; subcategoryName: string; name: string }) {
    if (!savePrompt) return;
    setSavingTemplate(true);
    try {
      const saved = await saveCustomEstimateTemplate({
        ...input,
        scopeOfWork,
        items: linesToTemplateItems(lines),
      });
      rememberTemplate({
        applied: {
          id: saved.id,
          source: "custom",
          name: saved.name,
          categoryKey: saved.categoryKey,
          subcategoryName: saved.subcategoryName,
          signature: savePrompt.signature,
        },
        prompted: savePrompt.signature,
      });
      refreshTemplateCatalog(true);
      toast.success(`Saved "${saved.name}" — future ${saved.subcategoryName} estimates will start from it.`);
      finishSavePrompt();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the template.");
    } finally {
      setSavingTemplate(false);
    }
  }

  async function setPrepChoice(prepChoice: PrepChoice) {
    if (!opportunity) return;
    setSaving(true);
    try {
      await updateEstimateV2Opportunity(opportunity.id, { prepChoice });
      if (prepChoice === "schedule_assessment" && visits.length === 0) {
        const customerDescription = String(opportunity.description || "").trim();
        // Older AI receptionist notes end with the raw call transcript: left out (it's on the call).
        // Previous: String(opportunity.internalNotes || "").trim();
        const officeNotes = withoutCallTranscript(opportunity.internalNotes || "").trim();
        await createEstimateV2SiteAssessment(opportunity.id, {
          status: "scheduled",
          visitType: "initial_assessment",
          instructions: customerDescription || opportunity.title,
          // Copies from estimate create — edits on the visit stay on the assessment only.
          customerRequirements: customerDescription,
          findings: officeNotes || customerDescription,
        });
      }
      await load();
      toast.success("Preparation path updated.");

      if (prepChoice === "create_now") {
        setPrepPanelOpen(false);
        scrollToEstimate();
        openStartDialog();
      } else if (prepChoice === "have_information" || prepChoice === "schedule_assessment") {
        setPrepPanelOpen(true);
        if (prepChoice === "have_information") {
          window.setTimeout(() => {
            prepInfoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 80);
          // Same choice as Create estimate now: blank work items or a ready-made template.
          openStartDialog();
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update preparation path.");
    } finally {
      setSaving(false);
    }
  }

  async function savePrepInfo() {
    if (!opportunity) return;
    setSaving(true);
    try {
      await updateEstimateV2Opportunity(opportunity.id, {
        prepFindings,
        prepMeasurements: prepMeasurements.filter((item) => String(item.label || "").trim()),
        customerAttachments: prepAttachments,
        workItems: prepWorkItems.filter((item) => String(item.description || "").trim()),
      });
      clearSheetDraft();
      await load();
      setPrepPanelOpen(false);
      toast.success("Existing information saved.");
      window.setTimeout(() => {
        estimateSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save information.");
    } finally {
      setSaving(false);
    }
  }

  async function continueToEstimate() {
    if (!opportunity) return;
    setSaving(true);
    try {
      await updateEstimateV2Opportunity(opportunity.id, {
        prepFindings,
        prepMeasurements: prepMeasurements.filter((item) => String(item.label || "").trim()),
        customerAttachments: prepAttachments,
        workItems: prepWorkItems.filter((item) => String(item.description || "").trim()),
      });
      
      const saved = await saveEstimateDraft();
      if (!saved) throw new Error("Could not save estimate.");

      await load();
      window.setTimeout(() => {
        setPrepPanelOpen(false);
        estimateSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not continue to estimate.");
    } finally {
      setSaving(false);
    }
  }

  async function saveEstimateDraft(options?: {
    silent?: boolean;
    /** false: skip the workspace reload afterwards (send reloads once it is done). */
    reload?: boolean;
  }): Promise<Estimate | null> {
    if (!opportunity) return null;
    setSaving(true);
    // This save covers any pending auto-save; the browser copy stays until it succeeds.
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    unsavedSheetRef.current = null;
    try {
      const sheet: SheetDraft = {
        scopeOfWork,
        terms,
        discount: Number(discount) || 0,
        lines,
        prepFindings,
        prepMeasurements,
        prepWorkItems,
      };
      // Wait for a background save so the draft estimate is never created twice.
      await pendingSheetSaves.get(opportunity.id);
      const base = sheetBaseRef.current;
      const known = autoSaveCtx.current.estimate;
      if (
        known?.id &&
        base?.id === opportunity.id &&
        estimateSheetSignature(sheet) === estimateSheetSignature(base.saved)
      ) {
        // Nothing new since the last save (usually the auto-save just sent it).
        setEstimate(known);
        clearSheetDraft();
        setAutoSaveState("saved");
        if (!options?.silent) {
          toast.success(known.status === "draft" ? "Estimate draft saved." : "Estimate saved.");
        }
        if (options?.reload !== false) await load({ silent: true });
        return known;
      }
      const task = persistEstimateSheet({
        opportunity,
        current: autoSaveCtx.current.estimate || estimate,
        sheet,
        taxRatePercent: await taxRatePromiseRef.current,
      });
      trackSheetSave(opportunity.id, task);
      const next = await task;
      autoSaveCtx.current = { ...autoSaveCtx.current, estimate: next };
      setEstimate(next);
      clearSheetDraft();
      setAutoSaveState("saved");
      if (!options?.silent) {
        toast.success(
          next.status === "draft" ? "Estimate draft saved." : "Estimate saved.",
        );
      }
      if (options?.reload !== false) await load({ silent: true });
      return next;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save estimate.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  /**
   * The estimate exactly as it will be sent: the saved record plus what is on the sheet right
   * now (lines, scope, terms, discount). Built locally, so the preview needs no API call.
   * Totals follow the server: discount capped at the subtotal, tax on the full line totals.
   */
  function previewEstimateFromSheet(current: Estimate): Estimate {
    const filled = filledSheetLines(lines);
    const local = buildEstimate({
      id: current.id,
      number: current.number,
      providerId: current.providerId || "",
      customerId: current.customerId || "",
      address: current.propertyAddress,
      status: current.status,
      lines: filled.length ? filled : [createEmptyLine("labor")],
      taxRatePercent,
    });
    const discountValue = Math.min(Math.max(0, Number(discount) || 0), local.subtotal);
    return withWorkspaceLineMeta(
      {
        ...current,
        notes: scopeOfWork,
        terms,
        items: local.items,
        subtotal: local.subtotal,
        tax: local.tax,
        discount: discountValue,
        total: Math.round((local.subtotal - discountValue + local.tax) * 100) / 100,
      },
      lines,
    );
  }

  /** Preview & send: opens straight away from the sheet. Saving / finalizing waits for "Send for approval". */
  function openSendDialog() {
    // The preview shows tax: wait for the rate (it loads in the background, normally well before a click).
    if (!taxRateReady) {
      toast.message("Calculating tax — try again in a moment.");
      return;
    }
    if (estimate?.id) {
      setSendEstimate(previewEstimateFromSheet(estimate));
      setSendOpen(true);
      return;
    }
    // No estimate yet: preview straight from the sheet, no API call (client: "Not now" / Preview & send must
    // just open the dialog). The draft is created by prepareForSend when "Send for approval" is clicked.
    // void ensureEstimate().then((created) => {
    //   if (!created?.id) return;
    //   setSendEstimate(previewEstimateFromSheet(created));
    //   setSendOpen(true);
    // });
    const customerRef = opportunity?.customerId;
    const unsaved = {
      id: "",
      number: "estimate",
      status: "draft",
      providerId: provider?.id || "",
      customerId: typeof customerRef === "string" ? customerRef : String(customerRef?.id || customerRef?._id || ""),
      propertyAddress: opportunity?.propertyAddress,
      items: [],
      subtotal: 0,
      discount: 0,
      tax: 0,
      total: 0,
    } as unknown as Estimate;
    setSendEstimate(previewEstimateFromSheet(unsaved));
    setSendOpen(true);
  }

  /** Runs on "Send for approval": save the sheet, finalize a draft, and return what to share. */
  async function prepareForSend(): Promise<Estimate | null> {
    // A project with stages goes to the customer with its start date (Build estimate doesn't need it).
    if (stagesNeedDates(estimate?.stages)) {
      setSendOpen(false);
      askStartDate();
      return null;
    }
    const saved = await saveEstimateDraft({ silent: true, reload: false });
    if (!saved?.id) return null;
    // A draft is finalized by the share request itself (finalize: true) — no separate update.
    // Keep live workspace sections/images even if an older API omitted them.
    const forSend = withWorkspaceLineMeta(saved, lines);
    setEstimate(forSend);
    setAutoCreatedEstimateId(null);
    return forSend;
  }

  /**
   * Build estimate: save the sheet, then move the draft to "Ready to send" (status finalized — the
   * status the server needs before sending), then offer template + stages.
   * Previous: only saved the draft (status stayed Draft).
   */
  async function buildEstimateNow() {
    const wasNew = !estimate?.id || estimate.id === autoCreatedEstimateId;
    const saved = await saveEstimateDraft({ silent: true, reload: false });
    if (!saved?.id) return;
    let built = saved;
    if (saved.status === "draft" || saved.status === "inspected") {
      setSaving(true);
      try {
        const finalized = await finalizeEstimate(saved.id, saved);
        built = withWorkspaceLineMeta(finalized ? { ...saved, ...finalized } : { ...saved, status: "finalized" }, lines);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not build the estimate.");
        await load({ silent: true });
        return;
      } finally {
        setSaving(false);
      }
    }
    autoSaveCtx.current = { ...autoSaveCtx.current, estimate: built };
    setEstimate(built);
    setAutoCreatedEstimateId(null);
    toast.success(`${built.number || "Estimate"} ${wasNew ? "created" : "built"} — ready to send.`);
    await load({ silent: true });
    offerSaveTemplate(() => askStagesThen(undefined, built));
  }

  /**
   * Scheduled stages already say when the work runs (first stage start → last stage end), so the
   * job takes those dates without asking. Otherwise the Pro picks the start and due dates.
   */
  function convertToJob() {
    const dated = (estimate?.stages || []).filter((stage) => stage.startDate);
    if (dated.length) {
      const start = dated.map((stage) => stage.startDate!.slice(0, 10)).sort()[0];
      const due = dated.map((stage) => (stage.endDate || stage.startDate)!.slice(0, 10)).sort().at(-1)!;
      void handleAcceptance("schedule_later", { start, due });
      return;
    }
    setAcceptStep("job");
    setAcceptOpen(true);
  }

  /** The customer accepted: converting / invoicing are the next steps, sending is secondary. */
  const accepted = estimate?.status === "accepted" || estimate?.status === "converted_to_job";

  const [presentOpen, setPresentOpen] = useState(false);
  /** More actions → Order materials: vendor purchase order(s) from this estimate's material / equipment lines. */
  const [orderMaterialsOpen, setOrderMaterialsOpen] = useState(false);
  /** Centre panel: the estimate sheet, or a details tab from the sidebar ("auto" = sheet, or Preparation when nothing is chosen yet). */
  const [view, setView] = useState("auto");
  /** Job, customer photos and calendar rows: what the sidebar lists and the panels show. */
  const projectData = useProjectData({
    estimateId: estimate?.id,
    jobId: estimate?.jobId,
    requestId: opportunity?.requestId,
  });

  /**
   * Change requests badge (client): blinks while requests arrived after the section was last opened.
   * "Seen" = how many were pending when Change requests was last open, kept per job in this browser.
   */
  const requestsJobId = estimate?.jobId || "";
  const pendingRequests = projectData.jobRequests.pending;
  const [seenRequests, setSeenRequests] = useState<{ jobId: string; seen: number }>({ jobId: "", seen: 0 });
  if (requestsJobId && seenRequests.jobId !== requestsJobId) {
    let stored = 0;
    try {
      stored = Number(window.localStorage.getItem(`rs-seen-requests:${requestsJobId}`)) || 0;
    } catch {
      stored = 0;
    }
    setSeenRequests({ jobId: requestsJobId, seen: stored });
  }
  const seenPendingRequests = seenRequests.jobId === requestsJobId ? seenRequests.seen : 0;
  // Opening Change requests marks what's there as seen; a decision (fewer pending) lowers it too.
  // Only once the counts have loaded (before that they read 0 and would wipe "seen").
  const markRequestsSeen =
    projectData.jobRequestsLoaded &&
    (view === "requests" || pendingRequests < seenPendingRequests) &&
    seenPendingRequests !== pendingRequests;
  if (requestsJobId && seenRequests.jobId === requestsJobId && markRequestsSeen) {
    setSeenRequests({ jobId: requestsJobId, seen: pendingRequests });
  }
  useEffect(() => {
    if (!seenRequests.jobId) return;
    try {
      window.localStorage.setItem(`rs-seen-requests:${seenRequests.jobId}`, String(seenRequests.seen));
    } catch {
      /* private window / blocked storage: the badge just blinks again next visit */
    }
  }, [seenRequests]);

  function saveDraftNow() {
    void saveEstimateDraft().then((saved) => {
      if (saved) offerSaveTemplate();
    });
  }

  function sendNow() {
    // Client: "Set schedule" is optional — a one-time reminder per estimate, never a block (the server
    // doesn't need it; the Pro can set it later). Previous: sending stopped with an error toast
    // ("Set the schedule first") every time until every section had a schedule.
    if (estimate?.id && unscheduledSections.length) {
      const key = `rs-schedule-reminded:${estimate.id}`;
      let reminded = false;
      try {
        reminded = window.localStorage.getItem(key) === "1";
        if (!reminded) window.localStorage.setItem(key, "1");
      } catch {
        /* private window / blocked storage: remind this once per visit is fine */
      }
      if (!reminded) {
        toast.message("Schedule not set (optional)", {
          description: `${unscheduledSections.join(", ")} — you can use “Set schedule” any time later.`,
        });
      }
    }
    offerSaveTemplate(() => askStagesThen(openSendDialog));
  }

  /** Ask "multi-day project?" first when it applies (several sections, no stages, not answered yet). */
  function askStagesThen(next?: () => void, target: Estimate | null = estimate) {
    const sectionCount = lineSections.filter(Boolean).length;
    if (target?.id && shouldAskStages(target.id, sectionCount, Boolean(target.stages?.length))) {
      setStagePrompt({ then: next });
      return;
    }
    // Sending (not Build estimate) needs the project start date first.
    if (next === openSendDialog && target?.id && stagesNeedDates(target.stages)) {
      askStartDate();
      return;
    }
    next?.();
  }

  /** Open the stages dialog asking for the start date; sending continues once it's saved. */
  function askStartDate() {
    savedStagesRef.current = null;
    setSendAfterDates(true);
    setStagesOpen(true);
  }

  /** Stages dialog closed: carry on to sending, or point at the missing start date. */
  function onStagesOpenChange(next: boolean) {
    setStagesOpen(next);
    if (next || !sendAfterDates) return;
    setSendAfterDates(false);
    if (stagesNeedDates(savedStagesRef.current ?? estimate?.stages)) {
      toast.error("Set the start date first", {
        description: "Pick when the first stage starts, then send the estimate to the customer.",
      });
      document.getElementById(STAGES_SUMMARY_ID)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    openSendDialog();
  }

  /**
   * Public customer link `/e/{shareToken}` — works for registered and outside customers.
   * Creates the token (without emailing) when needed, then copies to clipboard.
   */
  async function copyShareLink(present?: Window | null): Promise<boolean> {
    try {
      // Persist latest line items / notes before minting a public link.
      const saved = await saveEstimateDraft();
      let current = saved || estimate;
      if (!current?.id) current = await ensureEstimate();
      if (!current?.id) {
        toast.error("Save the estimate first.");
        return false;
      }

      setSaving(true);
      let token = String(current.shareToken || "").trim();

      if (!token) {
        if (
          current.status === "draft" ||
          current.status === "site_visit" ||
          current.status === "inspected"
        ) {
          const finalized = await finalizeEstimate(current.id, current);
          current = finalized || { ...current, status: "finalized" };
          setEstimate(current);
        }

        if (!estimateCanShare(current.status) && current.status !== "finalized") {
          toast.error("Finalize or send the estimate before sharing a customer link.");
          return false;
        }

        const shared = await shareEstimate(current.id, { skipEmail: true });
        token = String(shared.shareToken || "").trim();
        if (!token) {
          toast.error("Could not create a customer share link.");
          return false;
        }
        const nextStatus =
          (shared.status as Estimate["status"]) ||
          (current.status === "finalized" ? "sent" : current.status);
        current = {
          ...current,
          shareToken: token,
          status: nextStatus,
        };
        setEstimate(current);
        const expected = opportunityStatusForEstimateStatus(current.status);
        if (expected && opportunity && opportunity.status !== expected) {
          try {
            await updateEstimateV2Opportunity(opportunity.id, { status: expected });
            setOpportunity({ ...opportunity, status: expected });
          } catch {
            /* non-blocking */
          }
        }
      }

      const linkUrl = shareUrlFor(token);
      if (!linkUrl) {
        toast.error("Could not create a customer share link.");
        return false;
      }
      if (present) {
        present.location.href = linkUrl;
        toast.success("Customer view opened in a new tab — hand the device to the customer to review and sign.");
        return true;
      }
      await navigator.clipboard.writeText(linkUrl);
      toast.success("Customer link copied — send it to anyone. No account needed.");
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not copy the customer link.",
      );
    } finally {
      setSaving(false);
    }
    return false;
  }

  /** In-person presentation: open the customer's signing view on this device (tab opened on the click). */
  function presentInPerson() {
    const tab = window.open("", "_blank");
    setPresentOpen(false);
    void copyShareLink(tab).then((ok) => {
      if (!ok) tab?.close();
    });
  }

  async function saveFollowUp() {
    if (!opportunity) return;
    setSaving(true);
    try {
      await updateEstimateV2Opportunity(opportunity.id, {
        followUpAt: followUpAt ? new Date(followUpAt).toISOString() : null,
        followUpNotes,
      });
      toast.success("Follow-up saved.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save follow-up.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAcceptance(
    nextAction: "start_now" | "schedule_later" | "invoice_now",
    /** Job dates decided elsewhere (the scheduled stages) instead of the dialog's fields. */
    dates?: { start: string; due: string },
  ) {
    if (!opportunity || !estimate?.id) return;
    const startAt = dates?.start ?? jobStartAt;
    const dueAt = dates?.due ?? jobDueAt;
    if (nextAction === "invoice_now") {
      if (!invoiceDueAt) {
        toast.error("Set the invoice due date before creating it.");
        return;
      }
    } else if (!startAt || !dueAt) {
      toast.error("Set the job start and due dates.");
      return;
    } else if (dueAt < startAt) {
      toast.error("Due date must be on or after the start date.");
      return;
    }
    setSaving(true);
    try {
      const result = await resolveEstimateV2Acceptance(opportunity.id, {
        estimateId: estimate.id,
        nextAction,
        markAccepted:
          estimate.status !== "accepted" &&
          estimate.status !== "converted_to_job",
        signedBy: "Customer (office)",
        title: opportunity.title,
        dueAt: nextAction === "invoice_now" ? invoiceDueAt : dueAt,
        scheduledAt: nextAction === "invoice_now" ? undefined : startAt,
      });
      if (nextAction === "invoice_now") {
        toast.success(
          `${result.invoice?.number || "Invoice"} created from ${estimate.number}.`,
        );
        setAcceptOpen(false);
        if (result.invoice?.id) {
          router.push(`/pro/dashboard/invoices/${result.invoice.id}`);
          return;
        }
      } else {
        toast.success(`${result.job?.number || "Job"} created and scheduled.`);
        setAcceptOpen(false);
        if (result.job?.id) {
          router.push(`/pro/dashboard/jobs/${result.job.id}`);
          return;
        }
      }
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err) || "Could not continue from this estimate.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <PortalPage
        backHref="/pro/dashboard/new-estimate"
        backLabel="Back to all estimates"
        eyebrow="Work / Estimate"
        title="Opening estimate"
        headerless
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[232px_minmax(0,1fr)]" role="status" aria-label="Opening estimate…">
          {/* Same shape and border as the project menu (ProjectLifecycleNav): one full-height card.
              Previous (border too faint next to the loaded page):
              "flex flex-col rounded-2xl border border-slate-200/70 bg-white lg:h-[calc(100dvh-72px)] dark:border-border dark:bg-card"
              header divider: "border-slate-100" */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[#94a3b8] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:h-[calc(100dvh-72px)] dark:border-border dark:bg-card">
            <div className="flex items-start gap-2 border-b border-slate-200/70 px-3.5 pt-3.5 pb-3 dark:border-border-soft">
              <Skeleton className="size-7 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-20 rounded-full" />
              </div>
            </div>
            <div className="space-y-4 p-2.5">
              {[3, 2, 3].map((rows, group) => (
                <div key={group} className="space-y-2">
                  <Skeleton className="mx-2 h-2.5 w-20" />
                  {Array.from({ length: rows }, (_, row) => (
                    <div key={row} className="flex items-center gap-2.5 px-2 py-1">
                      <Skeleton className="size-7 rounded-lg" />
                      <Skeleton className={cn("h-3.5", row % 2 ? "w-24" : "w-28")} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
          <div className="min-w-0 space-y-4">
            <div className={MAIN_CARD}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-border-soft">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-8 w-28" />
                </div>
              </div>
              <div className="mt-5 space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-[88px] w-full rounded-lg" />
              </div>
              <div className="mt-5 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <div className="mt-3 overflow-hidden rounded-xl border border-[#94a3b8] dark:border-border">
                <div className="border-b border-slate-200 bg-[#f7f8fa] px-3 py-3 dark:border-border-soft dark:bg-muted/40">
                  <Skeleton className="h-4 w-24 bg-slate-200/70" />
                </div>
                <div className="divide-y divide-slate-100 dark:divide-border-soft">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex items-center gap-3 px-3 py-2.5">
                      <Skeleton className="h-8 flex-1" />
                      <Skeleton className="hidden h-8 w-24 sm:block" />
                      <Skeleton className="h-8 w-12" />
                      <Skeleton className="hidden h-8 w-20 sm:block" />
                      <Skeleton className="h-8 w-16" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className={cn(MAIN_CARD, "space-y-3")}>
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          </div>
        </div>
      </PortalPage>
    );
  }

  if (!opportunity) {
    return (
      <PortalPage eyebrow="Work / Estimate" title="Estimate not found">
        <Button variant="outline" onClick={() => router.push("/pro/dashboard/new-estimate")}>
          Back to list
        </Button>
      </PortalPage>
    );
  }

  const estimateLocked =
    estimate?.status === "accepted" ||
    estimate?.status === "converted_to_job" ||
    estimate?.status === "rejected" ||
    estimate?.status === "expired";

  const alreadyShared =
    Boolean(estimate?.shareToken) ||
    estimate?.status === "sent" ||
    estimate?.status === "changes_requested" ||
    estimate?.status === "accepted" ||
    estimate?.status === "converted_to_job";

  /**
   * Draft lifecycle (client):
   *  - Draft (or nothing saved yet): Save as draft · Build estimate · More actions.
   *  - Build estimate → "Ready to send" (finalized): Save as draft / Build hide; Assign technician · Assign contractor ·
   *    Preview & send · More actions. An edit before sending takes it back to Draft (buttons return).
   *  - Sent / changes requested: Save changes · Assign technician · Assign contractor · Send again / update · More actions.
   * Previous: Preview & send once saved by Save draft / Build (status stayed Draft).
   */
  const isDraftStatus =
    !estimate?.status ||
    estimate.status === "draft" ||
    estimate.status === "inspected" ||
    estimate.status === "site_visit" ||
    estimate.status === "scheduled";
  const canPreviewSend = Boolean(estimate?.id) && !isDraftStatus && !estimateLocked;

  /** Not built yet: "Build estimate" (a site visit still open is finished first — the server refuses it). */
  const showBuildButton = isDraftStatus && estimate?.status !== "site_visit" && !estimateLocked;
  /**
   * "Save as draft" while Draft (saves now, stays Draft; edits are also auto-saved). After sending it
   * is "Save changes" (edits to a sent estimate are never auto-saved). Hidden once built and not
   * sent ("Ready to send": edits there save themselves and take it back to Draft).
   */
  const showSaveButton = !estimateLocked && !isBuiltNeverSent(estimate);
  /** Assign crew straight from the bar once built (it is in More actions too). */
  const showCrewButton = !isDraftStatus && !crewLocked && !accepted;

  const sendButtonLabel =
    estimate?.status === "changes_requested"
      ? "Preview & send update"
      : alreadyShared
        ? "Send again"
        : "Preview & send";

  /** Title block (no page header): shown at the top of the project sidebar. */
  // Customer + address now render in the Customer tab (project-panels CustomerPanel).
  /*
  const identityMeta = (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
          <span className="font-medium text-slate-700">
            {customerNameFromOpportunity(opportunity)}
          </span>
          <span>·</span>
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="inline-flex items-start gap-1 text-left font-medium text-primary hover:text-primary/80 cursor-pointer"
            title="Click to view on map"
          >
            <MapPin className="mt-[3px] size-3.5 shrink-0 text-primary" />
            <span>{propertyLine(opportunity)}</span>
          </button>
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="group inline-flex items-center gap-1 text-xs font-bold text-primary underline underline-offset-2 hover:text-primary/80 cursor-pointer"
            title="View route and distance on map"
          >
            <MapPin className="size-3.5 group-hover:animate-pulse" />
            View on map
          </button>
        </div>
  );
  */
  /** Whether the sidebar header has any badge to show (status, or AI-generated). */
  const hasIdentityBadge =
    // Client: the status always sits in the banner at the top, never here; only the AI tag stays.
    isAiGenerated(opportunity.source);
  const identityBadge = (
        <>
        {/* Status badge removed (client): the banner at the top always shows the status. */}
        {!SHOW_SIDEBAR_STATUS ? null : estimate?.status ? (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
              estimateStatusToneDistinct(estimate.status),
            )}
          >
            {estimateStatusLabel(estimate.status)}
          </span>
        ) : !estimate?.status ? (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
              opportunityStatusTone(opportunity.status),
            )}
          >
            {opportunityStatusLabel(opportunity.status)}
          </span>
        ) : null}
        {isAiGenerated(opportunity.source) ? <AiGeneratedBadge className="text-[11px]" /> : null}
        </>
  );
  const printButton = (
    <Button
      variant="outline"
      size="sm"
      className="h-8 gap-1.5"
      disabled={!opportunity || Boolean(printJob) || !taxRateReady}
      title="Print or save as PDF"
      onClick={printEstimate}
    >
      <Printer className="size-3.5 text-primary" />
      Print / PDF
    </Button>
  );

  const showFollowUp =
    estimate?.status === "sent" ||
    (opportunity.status === "estimate_sent" && estimate?.status !== "changes_requested");
  const navGroups = projectNavGroups(
    {
      lines: filledLines.length,
      optional: filledLines.filter((line) => line.optional).length,
      hasJob: Boolean(estimate?.jobId),
      changeOrders: projectData.job?.changeOrders?.length || 0,
      // Client: badges only for actionable items (undecided change orders, requests waiting, money owed).
      changeOrdersPending: (projectData.job?.changeOrders || []).filter((order) => order.status === "draft" || order.status === "pending_approval").length,
      jobNumber: projectData.job?.number,
      requests: projectData.jobRequests,
      requestsUnseen: projectData.jobRequests.pending > seenPendingRequests,
      invoicesDue:
        linkedInvoice && linkedInvoice.status !== "paid" && linkedInvoice.status !== "cancelled" && Number(linkedInvoice.balanceDue ?? linkedInvoice.balance ?? 0) > 0
          ? 1
          : 0,
      schedule: projectData.schedule.length,
      invoices: (linkedInvoice ? 1 : 0) + (projectData.job?.changeOrders || []).filter((order) => order.billingInvoiceId).length,
      files: projectFiles({
        customerPhotos: projectData.customerPhotos,
        companyFiles: prepAttachments,
        estimate,
        opportunity,
        job: projectData.job,
      }).length,
    },
    accepted,
  );
  const detailTabs = [
    { id: "customer", label: "Customer", icon: UserRound },
    ...(opportunity.title || opportunity.description ? [{ id: "request", label: "Work request", icon: FileText }] : []),
    { id: "prep", label: "Preparation", icon: Route, meta: opportunity.prepChoice ? undefined : "Choose" },
    // Follow-up is a small form at the bottom of the sidebar (client: not a page of its own).
    // No count badge: a static number of log entries isn't something to act on (client).
    ...(activityTimeline.length ? [{ id: "activity", label: "Activity", icon: History }] : []),
    // Client: quick way to the Notes & updates card at the bottom of Summary (opens Summary and scrolls).
    ...(estimate?.id ? [{ id: NOTES_VIEW, label: "Notes & updates", icon: MessageSquareText }] : []),
  ];
  /** Sidebar clicks: "Notes & updates" is a place on Summary, not a page of its own. */
  function openView(next: string) {
    if (next !== NOTES_VIEW) {
      setView(next);
      return;
    }
    setView("estimate");
    window.setTimeout(() => {
      notesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }
  const listedViews = new Set([...navGroups.flatMap((group) => group.items.map((item) => item.id)), ...detailTabs.map((tab) => tab.id)]);
  const centreView =
    view === "auto"
      ? !opportunity.prepChoice && !estimate?.id
        ? "prep"
        : "estimate"
      : listedViews.has(view)
        ? view
        : "estimate";
  /** Parts & Labour: the estimate's own line items and summary cards (client: same UI as Summary, not a new table). */
  const partsView = centreView === "parts";

  return (
    <PortalPage
      backHref="/pro/dashboard/new-estimate"
      backLabel="Back to all estimates"
      eyebrow="Work / Estimate"
      title={`${opportunity.number} · ${opportunity.title}`}
      headerless
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
        {/* Left rail: the project menu (Bolster-style). */}
        <section className="min-w-0 space-y-3.5 lg:sticky lg:top-15 lg:self-start">
          {/* The identity card (number, customer, address) moved: number + status head the menu,
              customer and address are the Customer tab. */}
          <ProjectLifecycleNav
            header={
              <div className={cn("flex gap-2", hasIdentityBadge ? "items-start" : "items-center")}>
                <Link
                  href="/pro/dashboard/new-estimate"
                  aria-label="Back to all estimates"
                  title="Back to all estimates"
                  className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:border-border", hasIdentityBadge && "mt-0.5")}
                >
                  <ArrowLeft className="size-3.5" />
                </Link>
                <div className="min-w-0">
                  <p className="text-[14px] leading-snug font-semibold tracking-tight text-slate-900 dark:text-foreground">
                    {estimate?.number || opportunity.number} · {opportunity.title}
                  </p>
                  {/* No empty badge row (signed estimates show their status in the banner), so the title centres on the back button. */}
                  {hasIdentityBadge ? <div className="mt-1 flex flex-wrap items-center gap-1.5">{identityBadge}</div> : null}
                </div>
              </div>
            }
            groups={navGroups}
            view={centreView}
            onView={openView}
            details={detailTabs}
            footer={
              showFollowUp ? (
                <div>
                  <p className="text-xs leading-snug text-slate-500">Not accepted yet. Set a reminder to follow up.</p>
                  <div className="mt-2.5 grid gap-2">
                    <Input
                      type="date"
                      aria-label="Follow-up date"
                      className="h-8 text-xs"
                      value={followUpAt}
                      onChange={(e) => setFollowUpAt(e.target.value)}
                    />
                    <Textarea
                      rows={2}
                      aria-label="Follow-up notes"
                      placeholder="Notes"
                      className="min-h-0 text-xs"
                      value={followUpNotes}
                      onChange={(e) => setFollowUpNotes(e.target.value)}
                    />
                    <Button size="sm" variant="outline" className="h-8 text-xs" disabled={saving} onClick={() => void saveFollowUp()}>
                      Save follow-up
                    </Button>
                  </div>
                </div>
              ) : null
            }
          />

          {/* Customer, request, preparation, follow-up and activity open in the centre from here. */}
        </section>

        {/* Main column */}
        <section className="min-w-0 space-y-4">
          {/* Client: the accepted / converted banner heads every tab. */}
          <ApprovalStatus
            estimate={estimate}
            jobNumber={projectData.job?.number}
            opportunity={opportunity}
            // Client: Assign contractor / technician and Print sit in the status bar (were a loose row of buttons).
            actions={
              // Whenever the estimate card has no header of its own (no estimate yet, or a prep panel is open).
              centreView === "estimate" && (!showEstimateSection || !estimate?.id) ? (
                <>
                  {crewLocked ? null : (
                    <>
                      {/* Several of each: always "Add" (was Assign / Change contractor · technician). */}
                      <Button variant="outline" size="sm" className="h-8 gap-1.5 bg-white/80" onClick={() => setCrewMode("contractor")}>
                        <Plus className="size-3.5 text-primary" />
                        Add contractor
                      </Button>
                      <Button variant="outline" size="sm" className="h-8 gap-1.5 bg-white/80" onClick={() => setCrewMode("technician")}>
                        <Plus className="size-3.5 text-primary" />
                        Add technician
                      </Button>
                    </>
                  )}
                  {printButton}
                </>
              ) : null
            }
          />
          {/* Old loose button row, now in the status bar above (client).
          {!showEstimateSection && centreView === "estimate" ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {crewLocked ? null : (
                <>
                  <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setCrewMode("contractor")}>
                    <Handshake className="size-3.5 text-primary" />
                    {contractorId ? "Change contractor" : "Assign contractor"}
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setCrewMode("technician")}>
                    <HardHat className="size-3.5 text-primary" />
                    {technicianId ? "Change technician" : "Assign technician"}
                  </Button>
                </>
              )}
              {printButton}
            </div>
          ) : null} */}
          {(estimate?.changeRequests?.length || estimate?.customerUpdates?.length) ? (
            <div>
              <ChangeRequestsRail
                status={estimate?.status}
                changeRequests={estimate?.changeRequests || []}
                customerUpdates={estimate?.customerUpdates || []}
              />
            </div>
          ) : null}
          {centreView !== "estimate" && !partsView ? (
            <div className="space-y-3">
              {centreView === "follow-up" && showFollowUp ? (
              <>
          {(estimate?.status === "sent" ||
            (opportunity.status === "estimate_sent" &&
              estimate?.status !== "changes_requested")) && (
            <div className={RAIL_CARD}>
              <SectionLabel>Follow-up</SectionLabel>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Customer hasn&apos;t accepted yet — set a follow-up.
              </p>
              <div className="mt-3 grid gap-2">
                <Input type="date" value={followUpAt} onChange={(e) => setFollowUpAt(e.target.value)} />
                <Textarea
                  rows={2}
                  placeholder="Follow-up notes"
                  value={followUpNotes}
                  onChange={(e) => setFollowUpNotes(e.target.value)}
                />
                <Button size="sm" variant="outline" disabled={saving} onClick={() => void saveFollowUp()}>
                  Save follow-up
                </Button>
              </div>
            </div>
          )}
              </>
              ) : centreView === "activity" ? (
              <>
          {activityTimeline.length ? (
            <div className={RAIL_CARD}>
              <div className="flex items-baseline justify-between gap-2">
                <SectionLabel>Activity</SectionLabel>
                {activityTimeline.length > ACTIVITY_PREVIEW_COUNT ? (
                  <span className="text-[10px] font-medium tabular-nums text-slate-400">
                    {activityTimeline.length}
                  </span>
                ) : null}
              </div>
              <ol
                className={
                  // Full list on its own tab: no fixed-height inner scroll (client).
                  "relative mt-3 ml-1 space-y-0 border-l border-slate-200 pl-4 dark:border-border-soft"
                }
              >
                {activityTimeline.map((item) => (
                  <li key={item.key} className="relative pb-4 last:pb-0">
                    <span className="absolute -left-[1.3rem] top-1.5 size-2 rounded-full border-2 border-primary bg-white" />
                    <p className="text-sm font-medium text-slate-900">{item.action}</p>
                    {item.details ? (
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {item.details}
                      </p>
                    ) : null}
                    {item.at ? (
                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatDateTime(item.at)}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
              {/* Activity is its own tab now: the whole list shows, no Show more / less. */}
              {false && activityTimeline.length > ACTIVITY_PREVIEW_COUNT ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="mt-1 h-7 w-full justify-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                  onClick={() => setActivityExpanded((open) => !open)}
                >
                  {activityExpanded ? (
                    <>
                      Show less
                      <ChevronUp className="size-3" />
                    </>
                  ) : (
                    <>
                      Show {activityTimeline.length - ACTIVITY_PREVIEW_COUNT} more
                      <ChevronDown className="size-3" />
                    </>
                  )}
                </Button>
              ) : null}
            </div>
          ) : null}
              </>
              ) : centreView === "prep" ? (
          <div className={RAIL_CARD}>
            <SectionLabel>How will this estimate be prepared?</SectionLabel>
            <div className="mt-3 grid gap-2">
              {PREP_OPTIONS.map((option) => {
                const selected = opportunity.prepChoice === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    // Closed estimate: the prep choice is shown, not changed.
                    disabled={saving || estimateClosed}
                    onClick={() => {
                      if (estimateClosed) return;
                      void setPrepChoice(option.id);
                      setView("estimate");
                    }}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-xl border px-3 py-3 text-left transition",
                      selected
                        ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                        : "border-slate-300 bg-slate-50/60 hover:border-primary/40 hover:bg-white dark:border-border dark:bg-transparent",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-slate-300 bg-white",
                      )}
                    >
                      {selected ? <Check className="size-2.5 stroke-[3]" /> : null}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "block text-sm tracking-tight",
                          selected ? "font-semibold text-slate-900" : "font-medium text-slate-800",
                        )}
                      >
                        {option.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                        {option.body}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
              ) : isProjectPanelView(centreView) ? (
                <ProjectPanel
                  view={centreView}
                  estimate={estimate}
                  opportunity={opportunity}
                  lines={lines}
                  onLinesChange={setLines}
                  locked={estimateLocked}
                  closed={estimateClosed}
                  preview={centreView === "preview" ? buildPrintJob() : null}
                  linkedInvoice={linkedInvoice}
                  companyFiles={prepAttachments}
                  data={projectData}
                  onShowMap={() => setMapOpen(true)}
                  printButton={printButton}
                  mapProps={{
                    provider,
                    customerName: customerNameFromOpportunity(opportunity),
                    customerAddress: propertyLine(opportunity),
                    customerCoords:
                      opportunity.propertyAddress?.lat && opportunity.propertyAddress?.lng
                        ? { lat: opportunity.propertyAddress.lat, lng: opportunity.propertyAddress.lng }
                        : null,
                    serviceAddress: {
                      street: opportunity.propertyAddress?.street || opportunity.propertyAddress?.address || "",
                      city: opportunity.propertyAddress?.city || "",
                      state: opportunity.propertyAddress?.state || "",
                      zip: opportunity.propertyAddress?.zip || "",
                    },
                  }}
                  onOpenEstimate={() => setView("estimate")}
                  onView={setView}
                  estimateTechnician={technicianLabel}
                  onSend={sendNow}
                  canSend={!accepted && !estimateLocked}
                />
              ) : null}
            </div>
          ) : null}
          {/* The estimate sheet stays mounted while a details panel is open (drafts / auto-save keep running). */}
          <div className={cn("space-y-4", centreView !== "estimate" && !partsView && "hidden")}>
          {/* Every crew member as a card: real name, trade, role badge, Chat · Change · Remove (client).
              Previous: one technician card + one contractor card. Contractors chat about jobs and
              payments only, so their Chat opens the general thread. */}
          {!partsView && (technicianCrew.length || contractorCrew.length) ? (
            <div className="grid gap-2" aria-label="Estimate crew">
              {[
                ...technicianCrew.map((member) => ({ mode: "technician" as const, member })),
                ...contractorCrew.map((member) => ({ mode: "contractor" as const, member })),
              ].map(({ mode, member }) => {
                const isTech = mode === "technician";
                return (
                  <CrewMemberCard
                    key={`${mode}-${member.id}`}
                    kind={mode}
                    badge={isTech ? (member.role === "lead" ? "Lead technician" : "Technician") : "Contractor"}
                    name={member.name}
                    href={isTech ? `/pro/dashboard/team/${member.id}` : `/pro/dashboard/contractors/${member.id}`}
                    trade={member.trade}
                    details={
                      isTech && member.role === "lead" && (nextVisitAt || estimate?.scheduledDate) ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Scheduled {formatDate(nextVisitAt || estimate?.scheduledDate || "")}
                        </p>
                      ) : null
                    }
                    chat={
                      isTech ? (
                        estimate?.id ? (
                          <TechChatButton
                            side="provider"
                            contextType="estimate"
                            contextId={estimate.id}
                            employeeId={member.id}
                            label="Chat"
                            variant="default"
                            className="h-8"
                          />
                        ) : null
                      ) : (
                        <TechChatButton
                          side="provider"
                          contextType="general"
                          contractorId={member.id}
                          label="Chat"
                          variant="default"
                          className="h-8"
                        />
                      )
                    }
                    disabled={crewLocked}
                    lockHint={crewLocked ? "This estimate is closed" : undefined}
                    removing={removingCrew === member.id}
                    onChange={() => setCrewEdit({ mode, id: member.id, label: member.name })}
                    onRemove={() => void removeCrew(mode, member)}
                  />
                );
              })}
            </div>
          ) : null}
          {partsView ? null : <QuoteAnswersAccordion answers={opportunity.quoteAnswers} />}
          {showVisits ? (
            <div className={cn(partsView && "hidden")}>
            <SiteVisitsPanel
              readOnly={estimateClosed}
              opportunityId={opportunity.id}
              opportunityTitle={opportunity.title}
              opportunityDescription={opportunity.description || ""}
              opportunityInternalNotes={opportunity.internalNotes || ""}
              visits={visits}
              employees={employees}
              saving={saving}
              onRefresh={load}
              onSavingChange={setSaving}
              showBuildEstimate={canBuildEstimate}
              hasEstimate={Boolean(estimate?.id)}
              collapsed={!prepPanelOpen}
              onCollapsedChange={(collapsed) => setPrepPanelOpen(!collapsed)}
              onBuildEstimate={async () => {
                setPrepPanelOpen(false);
                if (!estimate?.id) {
                  await ensureEstimate();
                }
                window.setTimeout(() => {
                  estimateSectionRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }, 180);
              }}
            />
            </div>
          ) : null}

          {showPrepInfo ? (
            <div ref={prepInfoRef} id="project-files" className={cn("scroll-mt-4", partsView && "hidden")}>
              <ExistingInformationPanel
                readOnly={estimateClosed}
                findings={prepFindings}
                onFindingsChange={setPrepFindings}
                measurements={prepMeasurements}
                onMeasurementsChange={setPrepMeasurements}
                attachments={prepAttachments}
                onAttachmentsChange={setPrepAttachments}
                workItems={prepWorkItems}
                onWorkItemsChange={setPrepWorkItems}
                saving={saving}
                collapsed={!prepPanelOpen}
                onCollapsedChange={(collapsed) => setPrepPanelOpen(!collapsed)}
                hasEstimate={Boolean(estimate?.id)}
                onSave={savePrepInfo}
                onContinue={continueToEstimate}
              />
            </div>
          ) : null}

          {/* Estimate builder — hidden on visit path until Build estimate creates a draft */}
          {showEstimateSection ? (
          <div ref={estimateSectionRef} id="estimate-sheet" className={cn(MAIN_CARD, "scroll-mt-4")}>
            {canBuildEstimate ? (
              <>
                <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-border-soft", partsView && "hidden")}>
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                      Estimate{estimate?.number ? ` · ${estimate.number}` : ""}
                    </h2>
                    {estimate?.status === "converted_to_job" && (estimate.jobId || projectData.job?.id) ? (
                      // Client: stands out from helper text and opens the job.
                      <Link
                        href={`/pro/dashboard/jobs/${estimate.jobId || projectData.job?.id}`}
                        className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                      >
                        {estimateStatusLabel(estimate.status)}
                        {projectData.job?.number ? ` · ${projectData.job.number}` : ""}
                        <ExternalLink className="size-3.5" aria-hidden />
                      </Link>
                    ) : estimate?.status ? (
                      <p className="mt-0.5 text-sm text-slate-500">
                        {estimateStatusLabel(estimate.status)}
                        {estimate.status === "converted_to_job" && projectData.job?.number ? ` · ${projectData.job.number}` : ""}
                      </p>
                    ) : !estimate?.status ? (
                      <p className="mt-0.5 text-sm text-slate-500">Ready to build</p>
                    ) : null}
                    {autoSaveState !== "idle" && !estimateLocked ? (
                      <p
                        className={cn(
                          "mt-1 inline-flex items-center gap-1 text-xs",
                          autoSaveState === "error" || autoSaveState === "unsaved" ? "text-amber-700" : "text-slate-500",
                        )}
                        aria-live="polite"
                      >
                        {autoSaveState === "saving" ? (
                          "Saving draft…"
                        ) : autoSaveState === "unsaved" ? (
                          "Unsaved changes — click Save changes"
                        ) : autoSaveState === "error" ? (
                          "Couldn't auto-save — kept on this device, will retry"
                        ) : (
                          <>
                            <Check className="size-3 text-emerald-600" aria-hidden />
                            {/* Built / sent: no longer a draft (previous: always "…as draft"). */}
                            {isDraftStatus ? "All changes saved as draft" : "All changes saved"}
                          </>
                        )}
                      </p>
                    ) : null}
                    {informationSourceLabel ? (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Information source ·{" "}
                        <span className="font-medium text-slate-800">{informationSourceLabel}</span>
                      </p>
                    ) : null}
                    {estimate?.invoiceId ? (
                      <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        Invoice ·
                        <span className="font-medium text-slate-800">{linkedInvoice?.number || "Linked invoice"}</span>
                        {linkedInvoice ? (
                          <>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                invoiceStatusTone(linkedInvoice.status),
                              )}
                            >
                              {invoiceStatusLabel(linkedInvoice.status)}
                            </span>
                            <span>
                              {linkedInvoice.balanceDue > 0
                                ? `${formatMoney(linkedInvoice.balanceDue)} due of ${formatMoney(linkedInvoice.total)}`
                                : `${formatMoney(linkedInvoice.total)} total`}
                            </span>
                            {linkedInvoice.dueAt && invoiceIsUnpaid(linkedInvoice.status) ? (
                              <span>· Due {formatDate(linkedInvoice.dueAt)}</span>
                            ) : null}
                          </>
                        ) : null}
                      </p>
                    ) : estimate?.jobId ? (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Invoice ·{" "}
                        <span className="font-medium text-slate-800">Created from the job once the work is complete</span>
                      </p>
                    ) : null}
                  </div>
                  {/*
                    Next step up front: Save draft + Send before the customer answers; Convert to job /
                    Create invoice (or Open job / invoice) after they accept. The rest is under "More". An accepted
                    estimate is locked (signed), so it can't be saved or sent again.
                  */}
                  {/* Phones: only "More actions" shows; the other buttons are listed at the top of its menu (MobileActionsMenu). */}
                  <MobileActionsMenu className="flex flex-wrap items-center justify-end gap-2">
                    {/* Previous: a "Preview" button here — removed (client): Preview is in the sidebar. */}
                    {accepted ? (
                      <>
                        {/* With a job, the invoice comes from the job when the work is done. */}
                        {!estimate?.jobId ? (
                          <Button
                            size="sm"
                            disabled={saving}
                            onClick={convertToJob}
                          >
                            {saving && !acceptOpen ? "Creating job…" : "Convert to job"}
                          </Button>
                        ) : null}
                        {!estimate?.jobId && !estimate?.invoiceId ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={saving}
                            onClick={() => {
                              setAcceptStep("invoice");
                              setAcceptOpen(true);
                            }}
                          >
                            Create invoice
                          </Button>
                        ) : null}
                        {estimate?.jobId ? (
                          <Button size="sm" asChild>
                            <Link href={`/pro/dashboard/jobs/${estimate.jobId}`}>Open job</Link>
                          </Button>
                        ) : null}
                        {estimate?.invoiceId ? (
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/pro/dashboard/invoices/${estimate.invoiceId}`}>Open invoice</Link>
                          </Button>
                        ) : null}
                      </>
                    ) : (
                      <>
                        {/* Draft: "Save as draft" (stays Draft) + "Build estimate" (→ Ready to send). Built and
                            not sent: both hide. Sent: "Save changes". Previous label: "Save draft". */}
                        {showSaveButton ? (
                          <Button size="sm" variant="outline" disabled={saving || estimateLocked} onClick={saveDraftNow}>
                            {isDraftStatus ? "Save as draft" : "Save changes"}
                          </Button>
                        ) : null}
                        {showBuildButton ? (
                          <Button size="sm" disabled={saving} onClick={() => void buildEstimateNow()}>
                            Build estimate
                          </Button>
                        ) : null}
                        {/* Client: two separate buttons, not a dropdown. Previous: one "Assign crew ▾" menu. */}
                        {/* An estimate holds several technicians and contractors, so "+ Add" stays; Change /
                            Remove are on each crew card. Previous: Assign only while nobody was assigned. */}
                        {showCrewButton ? (
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setCrewMode("technician")}>
                            <Plus className="size-3.5" aria-hidden="true" />
                            Add technician
                          </Button>
                        ) : null}
                        {showCrewButton ? (
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setCrewMode("contractor")}>
                            <Plus className="size-3.5" aria-hidden="true" />
                            Add contractor
                          </Button>
                        ) : null}
                        {/* Only once built ("Ready to send") or sent — a draft is built first. */}
                        {canPreviewSend ? (
                          <Button size="sm" disabled={saving || estimateLocked} onClick={sendNow}>
                            {sendButtonLabel}
                          </Button>
                        ) : null}
                      </>
                    )}
                    {/* Notes & updates moved into More actions (client: too many buttons). Previous: an
                        outline button here that opened the Notes & updates card on Summary. */}
                    {/* Client: Print is in More; New estimate only in the app sidebar (Estimate → Create estimate). */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        {/* Same label as every other "More actions" menu (was "⋯ More"). */}
                        <Button size="sm" variant="outline" className="gap-1.5">
                          More actions
                          <ChevronDown className="size-3.5" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <MoreActionsMenuContent align="end" className="w-56">
                        {/* Not listed twice: when the bar shows the crew buttons, they leave this menu. */}
                        {crewLocked || showCrewButton ? null : (
                          <DropdownMenuItem onSelect={() => setCrewMode("technician")}>
                            <HardHat className="size-4 text-primary" />
                            Add technician
                          </DropdownMenuItem>
                        )}
                        {crewLocked || showCrewButton ? null : (
                          <DropdownMenuItem onSelect={() => setCrewMode("contractor")}>
                            <Handshake className="size-4 text-primary" />
                            Add contractor
                          </DropdownMenuItem>
                        )}
                        {!accepted && !estimateLocked ? (
                          <DropdownMenuItem disabled={saving || !estimate?.id} onSelect={() => setPresentOpen(true)}>
                            <Presentation className="size-4 text-primary" />
                            In-person presentation
                          </DropdownMenuItem>
                        ) : null}
                        {estimate?.id ? (
                          <DropdownMenuItem onSelect={() => openView(NOTES_VIEW)}>
                            <MessageSquareText className="size-4 text-primary" />
                            Notes &amp; updates
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          disabled={!opportunity || Boolean(printJob) || !taxRateReady}
                          onSelect={() => printEstimate()}
                        >
                          <Printer className="size-4 text-primary" />
                          Print / PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setMapOpen(true)}>
                          <MapPin className="size-4 text-primary" />
                          View on map
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={saving || !estimate?.id} onSelect={() => void copyShareLink()}>
                          <Link2 className="size-4" />
                          Copy share link
                        </DropdownMenuItem>
                        {estimate?.id ? (
                          <DropdownMenuItem onSelect={() => setOrderMaterialsOpen(true)}>
                            <PackagePlus className="size-4 text-primary" />
                            Order materials (vendor PO)
                          </DropdownMenuItem>
                        ) : null}
                      </MoreActionsMenuContent>
                    </DropdownMenu>
                  </MobileActionsMenu>
                </div>

                <div className={cn("space-y-5", !partsView && "mt-5")}>
                  <div className={cn("space-y-1.5", partsView && "hidden")}>
                    {/* AI receptionist estimates: the call (conversation, captured details) is one click away. */}
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="scope">Scope of work</Label>
                      {opportunity?.source === "ai_receptionist" ? <LinkedCallButton opportunityId={opportunity.id} /> : null}
                    </div>
                    <Textarea
                      id="scope"
                      rows={3}
                      value={scopeOfWork}
                      disabled={estimateLocked}
                      onChange={(e) => setScopeOfWork(e.target.value)}
                      placeholder="Customer-facing description of the work…"
                      className="min-h-[88px] resize-y border-slate-200 bg-slate-50/50 shadow-none focus-visible:bg-white dark:border-border dark:bg-transparent"
                    />
                  </div>

                  <div id="line-items" className="scroll-mt-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Label>Line items</Label>
                        <p className="text-xs text-slate-500">
                          Group by trade or stage (Plumbing, Electrical…). Cost + profit % set the price; optional items aren&apos;t in the total.
                        </p>
                        {templateMemory.applied ? (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs text-primary">
                            <LayoutTemplate className="size-3" />
                            From template · {templateMemory.applied.name}
                            {templateMemory.applied.source === "custom" ? " (yours)" : ""}
                          </p>
                        ) : null}
                      </div>
                      {!estimateLocked && opportunity ? (
                        <FetchHomeDepotCostsButton
                          lines={lines}
                          context={materialPricingContextOf(opportunity, {
                            categoryKey: templateMemory.applied?.categoryKey || templateCategory?.categoryKey,
                            subcategoryName: templateMemory.applied?.subcategoryName,
                          })}
                          onPatches={(patches) => setLines((current) => applyCostPatches(current, patches))}
                        />
                      ) : null}
                    </div>
                    <SectionedLineItemsEditor
                      lines={lines}
                      onChange={setLines}
                      locked={estimateLocked}
                      soft
                      spreadsheet
                      materialPricing={
                        !estimateLocked && opportunity
                          ? materialPricingContextOf(opportunity, {
                              categoryKey: templateMemory.applied?.categoryKey || templateCategory?.categoryKey,
                              subcategoryName: templateMemory.applied?.subcategoryName,
                            })
                          : null
                      }
                      sectionActions={(section) =>
                        estimate?.id ? (
                          <SectionStageButton
                            // Client: "Set schedule" stayed clickable on converted / paid estimates.
                            readOnly={estimateClosed}
                            estimateId={estimate.id}
                            section={section.key}
                            label={section.label}
                            stages={estimate.stages || []}
                            sections={lineSections}
                            onSaved={(stages) => setEstimate((current) => (current ? { ...current, stages } : current))}
                            attention
                          />
                        ) : null
                      }
                    />
                  </div>


                  {!partsView &&
                  visitSupportSummary &&
                  (visitSupportSummary.photoCount > 0 ||
                    visitSupportSummary.noteCount > 0 ||
                    visitSupportSummary.measurementCount > 0 ||
                    visitSupportSummary.workItemCount > 0) ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-3.5 dark:border-border dark:bg-transparent">
                      <h3 className="text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                        Supporting information
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {visitSupportSummary.fromExistingInformation
                          ? "From existing information"
                          : `From ${visitSupportSummary.visitCount || 0} site visit${
                              visitSupportSummary.visitCount === 1 ? "" : "s"
                            }`}
                        {visitSupportSummary.workItemCount
                          ? ` · ${visitSupportSummary.workItemCount} work item(s)`
                          : ""}
                        {visitSupportSummary.photoCount
                          ? ` · ${visitSupportSummary.photoCount} photo/attachment(s)`
                          : ""}
                        {visitSupportSummary.noteCount
                          ? ` · ${visitSupportSummary.noteCount} note(s)`
                          : ""}
                        {visitSupportSummary.measurementCount
                          ? ` · ${visitSupportSummary.measurementCount} measurement(s)`
                          : ""}
                      </p>
                      {visitSupportSummary.measurements.length ? (
                        <div className="mt-3">
                          <h4 className="text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                            Measurements
                          </h4>
                          <ul className="mt-1.5 divide-y divide-[#e2e8f0] overflow-hidden rounded-lg border border-[#e2e8f0] bg-white">
                            {visitSupportSummary.measurements.map((item, index) => (
                              <li
                                key={`${item.label}-${index}`}
                                className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                              >
                                <span className="min-w-0 truncate text-slate-700">{item.label}</span>
                                <span className="shrink-0 font-medium tabular-nums text-slate-900">
                                  {[item.value, item.unit].filter((part) => String(part || "").trim()).join(" ") || "—"}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <p className="mt-2 text-xs text-slate-500">
                        Measurements stay informational. Work items seed the line items above — edit freely.
                      </p>
                    </div>
                  ) : null}

                </div>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Estimate</h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                  Choose <span className="font-medium text-slate-900">Create estimate now</span> or{" "}
                  <span className="font-medium text-slate-900">I already have the information</span>
                  , or complete a site visit first.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={() => void setPrepChoice("create_now")}
                  >
                    Create estimate now
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void setPrepChoice("have_information")}
                  >
                    I already have the information
                  </Button>
                </div>
              </>
            )}
          </div>
          ) : (
            <div ref={estimateSectionRef} className="h-0 overflow-hidden" aria-hidden />
          )}
          {/* Client: the summary and the notes are their own cards below the line items, not inside the estimate card. */}
          {showEstimateSection && canBuildEstimate ? (
            <>
          {(() => {
            // Same numbers as before (mix, subtotal, discount, tax, total); a CRM-style layout.
            const mixRows = [
              { key: "labor", label: "Labour", value: mix.labor, bar: "bg-primary" },
              { key: "materials", label: "Material", value: mix.materials, bar: "bg-primary/55" },
              { key: "equipment", label: "Equipment", value: mix.equipment, bar: "bg-primary/25" },
            ];
            const mixTotal = mixRows.reduce((sum, row) => sum + (Number(row.value) || 0), 0);
            const pct = (value: number) => (mixTotal > 0 ? Math.round(((Number(value) || 0) / mixTotal) * 100) : 0);
            const optionalTotal = filledLines
              .filter((line) => line.optional)
              .reduce((sum, line) => sum + lineTotal(line), 0);
            const label = "text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase";
            return (
              <div className="overflow-hidden rounded-2xl border border-[#94a3b8] bg-white dark:border-border dark:bg-card">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4 pb-3">
                  <h3 className={label}>Estimate summary</h3>
                  {/* Saved material / equipment lines → vendor purchase order(s) linked to this estimate. */}
                  {estimate?.id && (Number(mix.materials) || 0) + (Number(mix.equipment) || 0) > 0 ? (
                    <OrderMaterialsButton sourceType="estimate" sourceId={estimate.id} className="ml-auto sm:order-last" />
                  ) : null}
                  <p className="text-xs text-slate-500">
                    {[
                      estimate?.number,
                      opportunity.categoryName,
                      filledLines.length ? `${filledLines.length} line item${filledLines.length === 1 ? "" : "s"}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {estimate?.stages?.length ? (
                  <ProjectStagesSummary stages={estimate.stages} onSchedule={estimateClosed ? undefined : () => setStagesOpen(true)} />
                ) : null}

                <div className="grid grid-cols-1 border-t border-slate-100 lg:grid-cols-[minmax(0,1fr)_360px] dark:border-border-soft">
                  {/* Cost breakdown + terms */}
                  <div className="px-5 py-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className={label}>Cost breakdown</p>
                      <p className="text-xs text-slate-500 tabular-nums">{formatMoney(mixTotal)}</p>
                    </div>
                    <div
                      className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-muted"
                      role="img"
                      aria-label={mixRows.map((row) => `${row.label} ${pct(row.value)}%`).join(", ")}
                    >
                      {mixRows.map((row) =>
                        pct(row.value) > 0 ? (
                          <span key={row.key} className={cn("h-full", row.bar)} style={{ width: `${pct(row.value)}%` }} />
                        ) : null,
                      )}
                    </div>
                    <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {mixRows.map((row) => (
                        <li key={row.key} className="rounded-xl border border-slate-200/80 px-3.5 py-3 dark:border-border">
                          <p className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span className={cn("size-2 rounded-full", row.bar)} aria-hidden />
                            {row.label}
                          </p>
                          <p className="mt-1.5 text-[15px] font-semibold tracking-tight text-slate-900 tabular-nums dark:text-foreground">
                            {formatMoney(row.value)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">{pct(row.value)}% of the work</p>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-5">
                      <Label htmlFor="terms" className={label}>
                        Terms
                      </Label>
                      <Input
                        id="terms"
                        className="mt-2 h-9 border-[#b4becc] bg-[#fafbfc] shadow-none"
                        value={terms}
                        disabled={estimateLocked}
                        onChange={(e) => setTerms(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Totals ledger */}
                  <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 lg:border-t-0 lg:border-l dark:border-border-soft dark:bg-muted/20">
                    <p className={label}>Totals</p>
                    <dl className="mt-3 space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-slate-600 dark:text-muted-foreground">Subtotal</dt>
                        <dd className="font-medium text-slate-900 tabular-nums dark:text-foreground">{formatMoney(subtotal)}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt>
                          <Label htmlFor="discount" className="font-normal text-slate-600 dark:text-muted-foreground">
                            Discount
                          </Label>
                        </dt>
                        <dd className="relative w-28">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-slate-400"
                          >
                            − $
                          </span>
                          <Input
                            id="discount"
                            className="h-8 border-[#b4becc] bg-white pr-2 pl-7 text-right text-sm tabular-nums shadow-none"
                            type="number"
                            min={0}
                            step="0.01"
                            value={discount}
                            disabled={estimateLocked}
                            onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                          />
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-slate-600 dark:text-muted-foreground">Tax ({taxRateReady ? formatTaxRatePercent(taxRatePercent) : "…"}%)</dt>
                        <dd className="font-medium text-slate-900 tabular-nums dark:text-foreground">
                          {taxRateReady ? formatMoney(taxAmount) : "…"}
                        </dd>
                      </div>
                    </dl>
                    {/* A total line, not a filled block (client: the block looked like a button). */}
                    <div className="mt-4 flex items-baseline justify-between gap-4 border-t-2 border-slate-900/80 pt-3 dark:border-foreground/70">
                      <span className="text-sm font-semibold text-slate-900 dark:text-foreground">Total</span>
                      <span className="text-2xl font-semibold tracking-tight text-primary tabular-nums dark:text-foreground">
                        {taxRateReady ? formatMoney(grandTotal) : "…"}
                      </span>
                    </div>
                    {optionalTotal > 0 ? (
                      <p className="mt-2.5 text-xs text-slate-500">
                        + <span className="font-medium tabular-nums text-slate-700 dark:text-foreground">{formatMoney(optionalTotal)}</span> in optional
                        add-ons, not included in the total.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })()}
          {estimate?.id && !partsView ? (
            <>
              <div ref={notesSectionRef} className={cn(MAIN_CARD, "scroll-mt-20")}>
                <h3 className="text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                  Notes &amp; updates
                </h3>
                <p className="mt-1 mb-2 text-xs text-slate-500">
                  Office notes and updates from technicians / contractors on this estimate. Notes marked
                  &quot;Shared with customer&quot; show on the customer&apos;s estimate page.
                </p>
                <RenderWhenVisible>
                  <NotesPanel kind="estimate" id={estimate.id} empty="No notes on this estimate yet." />
                </RenderWhenVisible>
              </div>
            </>
          ) : null}
            </>
          ) : null}
          </div>
        </section>
      </div>

      {printJob ? (
        <PrintPortal onDone={() => setPrintJob(null)}>
          <EstimatePdfDocument snapshot={printJob.snapshot} approval={printJob.approval} />
        </PrintPortal>
      ) : null}
      {estimate?.id && orderMaterialsOpen ? (
        <PoFromMaterialsDialog
          open
          onOpenChange={setOrderMaterialsOpen}
          sourceType="estimate"
          sourceId={estimate.id}
        />
      ) : null}
      <Dialog open={presentOpen} onOpenChange={setPresentOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Present in person</DialogTitle>
            <DialogDescription>
              Opens the customer&apos;s view of this estimate in a new tab on this device, so they can review, choose and sign
              it with you. Like sending it, this marks the estimate as sent.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPresentOpen(false)}>
              Cancel
            </Button>
            <Button onClick={presentInPerson}>
              <Presentation className="size-4" />
              Open customer view
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {sendEstimate || estimate ? (
        <SendApprovalDialog
          open={sendOpen}
          onOpenChange={(open) => {
            setSendOpen(open);
            if (!open) setSendEstimate(null);
          }}
          estimate={sendEstimate || estimate!}
          customer={customerContactFromOpportunity(opportunity)}
          customerLabel={customerNameFromOpportunity(opportunity)}
          prepare={prepareForSend}
          mode={
            (sendEstimate || estimate)?.status === "changes_requested"
              ? "update"
              : alreadyShared
                ? "resend"
                : "send"
          }
          onSent={async (result) => {
            setSendOpen(false);
            setSendEstimate(null);
            if (estimate) {
              setEstimate({
                ...estimate,
                status: (result.status as Estimate["status"]) || "sent",
                shareToken: result.token || estimate.shareToken,
              });
            }
            // The share request already moved the opportunity to "estimate sent".
            setOpportunity({ ...opportunity, status: "estimate_sent" });
            await load({ silent: true });
          }}
        />
      ) : null}

      {estimate?.id ? (
        <>
          <ProjectStagesDialog
            open={stagesOpen && !estimateClosed}
            onOpenChange={onStagesOpenChange}
            requireDates={sendAfterDates}
            estimateId={estimate.id}
            estimateNumber={estimate.number || opportunity?.number || "Estimate"}
            stages={estimate.stages || []}
            sections={lineSections}
            onSaved={(stages) => {
              savedStagesRef.current = stages;
              setEstimate((current) => (current ? { ...current, stages } : current));
            }}
          />
          <ProjectStagesPrompt
            open={Boolean(stagePrompt) && !estimateClosed}
            estimateId={estimate.id}
            sectionCount={lineSections.filter(Boolean).length}
            onSetUp={() => {
              setStagePrompt(null);
              setStagesOpen(true);
            }}
            onNotNow={() => {
              const next = stagePrompt?.then;
              setStagePrompt(null);
              next?.();
            }}
          />
        </>
      ) : null}

      <Dialog
        open={acceptOpen}
        onOpenChange={(open) => {
          setAcceptOpen(open);
          if (!open) setAcceptStep("choose");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {acceptStep === "job"
                ? "Schedule the job"
                : acceptStep === "invoice"
                  ? "Invoice due date"
                  : estimate?.jobId
                    ? "Create invoice"
                    : "What happens next?"}
            </DialogTitle>
            <DialogDescription>
              {acceptStep === "job"
                ? `Set when work starts and when it is due. The job shows on the calendar from start through due.${
                    estimate?.invoiceId
                      ? ` It uses this estimate's invoice${linkedInvoice?.number ? ` (${linkedInvoice.number})` : ""} — no new invoice is created.`
                      : ""
                  }`
                : acceptStep === "invoice"
                  ? "Set when this invoice is due. That date is shown on the calendar and to the customer."
                  : estimate?.jobId
                    ? "Bill this work as an invoice from the current job and estimate line items."
                    : "Convert to a job and pick start and due dates, or create an invoice with a due date."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="-mt-4 flex-col gap-3 border-t-0 pt-4 sm:flex-col sm:justify-stretch">
            {acceptStep === "choose" ? (
              <>
                <Button disabled={saving} onClick={() => setAcceptStep("job")}>
                  Convert to job
                </Button>
                <Button
                  variant="secondary"
                  disabled={saving}
                  onClick={() => setAcceptStep("invoice")}
                >
                  Create invoice (skip job)
                </Button>
              </>
            ) : null}
            {acceptStep === "job" ? (
              <>
                <div className="grid grid-cols-1 w-full gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 text-left">
                    <Label htmlFor="job-start-at">Start date</Label>
                    <Input
                      id="job-start-at"
                      type="date"
                      value={jobStartAt}
                      onChange={(event) => {
                        const next = event.target.value;
                        setJobStartAt(next);
                        if (jobDueAt && next && jobDueAt < next) setJobDueAt(next);
                      }}
                    />
                  </div>
                  <div className="space-y-1.5 text-left">
                    <Label htmlFor="job-due-at">Due date</Label>
                    <Input
                      id="job-due-at"
                      type="date"
                      min={jobStartAt || undefined}
                      value={jobDueAt}
                      onChange={(event) => setJobDueAt(event.target.value)}
                    />
                  </div>
                </div>
                <div className="flex w-full gap-2">
                  {estimate?.invoiceId ? null : (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      disabled={saving}
                      onClick={() => setAcceptStep("choose")}
                    >
                      Back
                    </Button>
                  )}
                  <Button
                    className="flex-1"
                    disabled={saving || !jobStartAt || !jobDueAt || jobDueAt < jobStartAt}
                    onClick={() => void handleAcceptance("schedule_later")}
                  >
                    {saving ? "Creating…" : "Create job"}
                  </Button>
                </div>
              </>
            ) : null}
            {acceptStep === "invoice" ? (
              <>
                <div className="w-full space-y-1.5 text-left">
                  <Label htmlFor="invoice-due-at">Due date</Label>
                  <Input
                    id="invoice-due-at"
                    type="date"
                    value={invoiceDueAt}
                    onChange={(event) => setInvoiceDueAt(event.target.value)}
                  />
                </div>
                <div className="flex w-full gap-2">
                  {estimate?.jobId ? null : (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      disabled={saving}
                      onClick={() => setAcceptStep("choose")}
                    >
                      Back
                    </Button>
                  )}
                  <Button
                    className="flex-1"
                    disabled={saving || !invoiceDueAt}
                    onClick={() => void handleAcceptance("invoice_now")}
                  >
                    {saving ? "Creating…" : "Create invoice"}
                  </Button>
                </div>
              </>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {opportunity ? (
        <RouteLocationMapDialog
          open={mapOpen}
          onOpenChange={setMapOpen}
          recordType="estimate"
          recordNumber={estimate?.number || opportunity.number}
          provider={provider}
          customerName={customerNameFromOpportunity(opportunity)}
          customerAddress={propertyLine(opportunity)}
          customerCoords={
            opportunity.propertyAddress?.lat && opportunity.propertyAddress?.lng
              ? {
                  lat: opportunity.propertyAddress.lat,
                  lng: opportunity.propertyAddress.lng,
                }
              : null
          }
          serviceAddress={
            opportunity.propertyAddress?.street || opportunity.propertyAddress?.address
              ? {
                  street:
                    opportunity.propertyAddress.street ||
                    opportunity.propertyAddress.address ||
                    "",
                  city: opportunity.propertyAddress.city || "",
                  state: opportunity.propertyAddress.state || "",
                  zip: opportunity.propertyAddress.zip || "",
                }
              : null
          }
          billingAddress={locationText(...customerAddresses)}
          billingCoords={locationCoords(...customerAddresses)}
          technicians={visitTechnicians}
        />
      ) : null}

      {saving && !sendOpen ? <LoadingOverlay label="Saving…" /> : null}

      <EstimateStartDialog
        open={startOpen}
        onOpenChange={setStartOpen}
        catalog={templateCatalog}
        defaultCategoryKey={templateCategory?.categoryKey}
        defaultSubcategory={opportunity.subcategoryName}
        startOnTemplates={startOnTemplates}
        replacesLines={templateWouldReplace}
        onManual={() => {
          rememberTemplate({ applied: null });
          scrollToEstimate();
        }}
        onApply={applyTemplate}
      />
      {savePrompt && templateCatalog?.length ? (
        <SaveTemplatePrompt
          open
          onOpenChange={(next) => {
            // Closing (X / Esc) = Skip: remember the answer and carry on with what was clicked.
            if (!next) {
              rememberTemplate({ prompted: savePrompt.signature });
              finishSavePrompt();
            }
          }}
          catalog={templateCatalog}
          mode={savePrompt.mode}
          sourceName={templateMemory.applied?.name}
          defaultCategoryKey={templateMemory.applied?.categoryKey || templateCategory?.categoryKey}
          defaultSubcategory={templateMemory.applied?.subcategoryName || opportunity.subcategoryName}
          saving={savingTemplate}
          onSave={(input) => void saveSheetAsTemplate(input)}
          onSkip={() => {
            rememberTemplate({ prompted: savePrompt.signature });
            finishSavePrompt();
          }}
        />
      ) : null}
      {crewEdit ? (
        <EstimateCrewDialog
          open
          onOpenChange={(next) => {
            if (!next) setCrewEdit(null);
          }}
          mode={crewEdit.mode}
          opportunity={opportunity}
          currentId={crewEdit.id}
          currentLabel={crewEdit.label}
          crewIds={(crewEdit.mode === "technician" ? technicianCrew : contractorCrew).map((member) => member.id)}
          leadId={crewEdit.mode === "technician" ? technicianId : contractorId}
          openVisitCount={openVisitCount}
          onSaved={(updated) => setOpportunity((prev) => (prev ? { ...prev, ...updated } : updated))}
        />
      ) : null}
    </PortalPage>
  );
}

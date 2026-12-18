"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  // ArrowLeft, (back button moved to the header arrow)
  Building2,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  HelpCircle,
  MapPin,
  Maximize2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  postData,
  showApiErrorToast,
} from "@/components/api/apiFuntions";
import { userApi } from "@/components/api/ApiRoutesFile";
import { typedSignature } from "@/components/estimate/estimate-pdf";
import { PortalPage } from "@/components/portal/portal-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CenteredSpinner } from "@/components/ui/spinner";
import { customerPaths } from "@/lib/customer-paths";
import { formatDate, formatMoney } from "@/lib/format";
import { estimateStatusToneClass } from "@/lib/data/estimate-v2-status";
import { useScrollLock } from "@/lib/scroll-lock";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectAuth,
  selectAuthUser,
  selectIsAuthenticated,
} from "@/store/authSlice";
import {
  CUSTOMER_QUOTE_REQUESTS_PAGE_LIMIT,
  fetchCustomerEstimates,
  fetchCustomerQuoteRequests,
  selectCustomerApiEstimates,
  selectCustomerQuoteBatches,
  selectCustomerQuoteBatchesLoading,
  type CustomerQuoteBatch,
} from "@/store/customerQuotesSlice";
import { openPublicChatThread } from "@/lib/api/chat-client";
import { canCustomerSignEstimate } from "@/lib/estimate-sign";

function isDeclinedStatus(status: string) {
  const clean = String(status || "").toLowerCase();
  return ["declined", "rejected", "closed", "cancelled"].includes(clean);
}

function statusLabel(status: string) {
  const clean = String(status || "").toLowerCase();
  if (clean === "new") return "Pending";
  if (clean === "converted_to_job") return "Job Created";
  if (clean === "site_visit") return "Site Visit";
  if (clean === "changes_requested") return "Changes Requested";
  if (clean === "estimate_sent" || clean === "sent") return "Ready to review";
  if (clean === "finalized") return "Almost ready";
  if (clean === "draft") return "Preparing";
  if (clean === "accepted") return "Accepted";
  if (clean === "declined") return "Declined";
  if (clean === "rejected") return "Rejected";
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isAcceptedStatus(status: string) {
  const clean = String(status || "").toLowerCase();
  return clean === "accepted" || clean === "converted_to_job";
}

function isRejectedStatus(status: string) {
  const clean = String(status || "").toLowerCase();
  return clean === "rejected" || clean === "expired";
}

/** Same rule as the API and the estimate page (lib/estimate-sign.ts). Previous (C01): draft / finalized too, expiry ignored. */
function isSignable(est: { status: string; expiresAt?: string; providerOnHold?: boolean }) {
  return canCustomerSignEstimate(est);
}

function estimateHref(est: { id?: string; shareToken?: string }) {
  const token = String(est.shareToken || "").trim();
  const id = String(est.id || "").trim();
  if (token) return customerPaths.estimate(token);
  if (id) return customerPaths.estimate(id);
  return null;
}

function formatAddress(batch: CustomerQuoteBatch) {
  return (
    [batch.street, batch.city, batch.state, batch.zip]
      .filter(Boolean)
      .join(", ") ||
    (batch.zip ? `ZIP Code ${batch.zip}` : "Address pending")
  );
}

/** Split freeform quote `details` into note + answer rows for nicer display. */
function parseQuoteDetails(details: string) {
  const raw = String(details || "").trim();
  if (!raw) return { note: "", answers: [] as { label: string; value: string }[] };

  const answersStart = raw.search(/(?:^|\n)Answers\s*(?:\n|$)/i);
  let note = raw;
  let answersBlock = "";
  if (answersStart >= 0) {
    note = raw.slice(0, answersStart).trim();
    answersBlock = raw.slice(answersStart).replace(/^Answers\s*/i, "").trim();
  }

  const answers: { label: string; value: string }[] = [];
  for (const line of answersBlock.split(/\n+/)) {
    const cleaned = line.replace(/^[•\-\*]\s*/, "").trim();
    if (!cleaned) continue;
    const sep = cleaned.indexOf(":");
    if (sep > 0) {
      answers.push({
        label: cleaned.slice(0, sep).trim(),
        value: cleaned.slice(sep + 1).trim(),
      });
    } else {
      answers.push({ label: "Detail", value: cleaned });
    }
  }

  return { note, answers };
}

function batchKey(batch: CustomerQuoteBatch) {
  return (
    batch.quoteBatchId ||
    batch.professionals[0]?.requestId ||
    `${batch.serviceName}-${batch.createdAt}`
  );
}

type ConsolidatedEstimate = {
  id: string;
  number: string;
  title: string;
  status: string;
  total: number;
  shareToken: string;
  providerName: string;
  providerSlug?: string;
  providerId?: string;
  requestId?: string;
  createdAt?: string;
  expiresAt?: string;
  providerOnHold?: boolean;
  /** The Pro's conversation for this request, when one exists. */
  chatThreadId?: string;
};

type TimelineStep = {
  id: string;
  label: string;
  detail?: string;
  done: boolean;
  current?: boolean;
};

function buildTimelineSteps(batch: CustomerQuoteBatch): TimelineStep[] {
  const hasSeen = batch.seenCount > 0;
  const hasEstimate = batch.estimateCount > 0;
  const statuses = batch.professionals.flatMap((p) => [
    p.status,
    ...p.estimates.map((e) => e.status),
  ]);
  const isAccepted = statuses.some(
    (s) => s === "accepted" || s === "converted_to_job",
  );
  const isJobCreated = statuses.some((s) => s === "converted_to_job");
  const firstViewed = batch.professionals
    .map((p) => p.firstViewedAt)
    .filter(Boolean)
    .sort()[0];

  const pros = batch.professionals || [];
  const proStatuses = pros.map((p) => String(p.status || "").toLowerCase());
  const allProsDeclined =
    pros.length > 0 && proStatuses.every(isDeclinedStatus) && !hasEstimate;

  if (allProsDeclined) {
    return [
      {
        id: "submitted",
        label: "Request Submitted",
        detail: batch.createdAt ? formatDate(batch.createdAt) : "Submitted online",
        done: true,
      },
      {
        id: "sent",
        label: "Dispatched to Pros",
        detail:
          batch.sentToCount > 0
            ? `Sent to ${batch.sentToCount} local professional${batch.sentToCount === 1 ? "" : "s"}`
            : "Dispatched to local Pros",
        done: true,
      },
      {
        id: "declined",
        label: "Request Declined",
        detail: firstViewed
          ? `Pro reviewed and declined on ${formatDate(firstViewed)}`
          : "Pro was unable to take on this request",
        done: true,
        current: true,
      },
    ];
  }

  const steps: TimelineStep[] = [
    {
      id: "submitted",
      label: "Request Submitted",
      detail: batch.createdAt ? formatDate(batch.createdAt) : "Submitted online",
      done: true,
    },
    {
      id: "sent",
      label: "Dispatched to Pros",
      detail:
        batch.sentToCount > 0
          ? `Sent to ${batch.sentToCount} local professional${batch.sentToCount === 1 ? "" : "s"}`
          : "Matching Pros in your area",
      done: batch.sentToCount > 0,
      current: batch.sentToCount > 0 && !hasSeen,
    },
    {
      id: "viewed",
      label: "Pro Review",
      detail: hasSeen
        ? firstViewed
          ? `Viewed by ${batch.seenCount} pro${batch.seenCount === 1 ? "" : "s"} · First on ${formatDate(firstViewed)}`
          : `Viewed by ${batch.seenCount} pro${batch.seenCount === 1 ? "" : "s"}`
        : "Awaiting Pro review",
      done: hasSeen,
      current: hasSeen && !hasEstimate,
    },
    {
      id: "estimate",
      label: "Estimates Received",
      detail: hasEstimate
        ? `${batch.estimateCount} estimate${batch.estimateCount === 1 ? "" : "s"} submitted for review`
        : "Pros are calculating estimates",
      done: hasEstimate,
      current: hasEstimate && !isAccepted,
    },
    {
      id: "accepted",
      label: isJobCreated ? "Job Confirmed" : "Estimate Accepted",
      detail: isJobCreated
        ? "Job created and scheduled with Pro"
        : isAccepted
          ? "Approved & signed by customer"
          : "Sign proposal to confirm booking",
      done: isAccepted,
      current: isAccepted,
    },
  ];

  return steps;
}

function getOverallStatusBadge(batch: CustomerQuoteBatch) {
  const statuses = batch.professionals.flatMap((p) => [
    p.status,
    ...p.estimates.map((e) => e.status),
  ]);

  if (statuses.some((s) => s === "converted_to_job")) {
    return (
      <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
        Job Created
      </Badge>
    );
  }
  if (statuses.some((s) => s === "accepted")) {
    return (
      <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
        Estimate Accepted
      </Badge>
    );
  }
  if (batch.estimateCount > 0) {
    return (
      <Badge className="bg-primary text-primary-foreground">
        {batch.estimateCount} Estimate{batch.estimateCount === 1 ? "" : "s"} Ready
      </Badge>
    );
  }

  const pros = batch.professionals || [];
  const proStatuses = pros.map((p) => String(p.status || "").toLowerCase());
  const allProsDeclined =
    pros.length > 0 && proStatuses.every(isDeclinedStatus) && batch.estimateCount === 0;

  if (allProsDeclined) {
    return (
      <Badge variant="destructive" className="bg-red-600 text-white hover:bg-red-700">
        Declined
      </Badge>
    );
  }

  if (batch.seenCount > 0) {
    return (
      <Badge variant="secondary" className="bg-amber-100 text-amber-900 border-amber-300">
        Under Review
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-input text-muted-foreground">
      Awaiting Pros
    </Badge>
  );
}


function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-input bg-card px-4 py-4 transition-colors hover:bg-muted/40 sm:px-5 sm:py-5">
      <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-3 text-xl leading-tight font-semibold tracking-tight tabular-nums break-words text-foreground sm:text-[1.75rem] sm:leading-none">
        {value}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function CustomerQuoteRequestDetailView() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params.id || ""));
  const router = useRouter();
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const authUser = useAppSelector(selectAuthUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const batches = useAppSelector(selectCustomerQuoteBatches);
  const loading = useAppSelector(selectCustomerQuoteBatchesLoading);
  const apiEstimates = useAppSelector(selectCustomerApiEstimates);
  const [acceptTarget, setAcceptTarget] = useState<ConsolidatedEstimate | null>(
    null,
  );
  const [accepting, setAccepting] = useState(false);
  const [chatBusyKey, setChatBusyKey] = useState<string | null>(null);

  /**
   * C03: open this Pro's own conversation. Uses the request's saved thread; without one, the
   * Pro's thread for this account is found (or created, with no message sent) first.
   * Previous: the button opened the inbox root.
   * Used by the estimate card button and the "Matched professionals" row link (busyKey tells them apart).
   */
  async function openProChat(
    est: Pick<ConsolidatedEstimate, "chatThreadId" | "providerId" | "providerSlug" | "requestId">,
    busyKey: string,
  ) {
    const open = (threadId: string) =>
      router.push(`${customerPaths.messages}?thread=${encodeURIComponent(threadId)}`);
    if (est.chatThreadId) {
      open(est.chatThreadId);
      return;
    }
    const email = String(authUser?.email || "").trim();
    if (!email || (!est.providerId && !est.providerSlug)) {
      router.push(customerPaths.messages);
      return;
    }
    setChatBusyKey(busyKey);
    try {
      const thread = await openPublicChatThread({
        providerId: est.providerId || undefined,
        providerSlug: est.providerSlug || undefined,
        customerName: [authUser?.firstName, authUser?.lastName].filter(Boolean).join(" ") || email,
        customerEmail: email,
        requestId: est.requestId || null,
        text: "",
      });
      const threadId = String(thread?.id || "").trim();
      if (!threadId) throw new Error("Chat thread was not created.");
      open(threadId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open chat with this professional.");
    } finally {
      setChatBusyKey(null);
    }
  }

  useEffect(() => {
    if (!auth.hydrated) return;
    if (!isAuthenticated) {
      router.replace(
        `/login?next=${encodeURIComponent(customerPaths.quoteRequest(id))}`,
      );
      return;
    }
    void dispatch(
      fetchCustomerQuoteRequests({
        page: 1,
        limit: CUSTOMER_QUOTE_REQUESTS_PAGE_LIMIT,
        search: id,
        force: true,
      }),
    );
    void dispatch(fetchCustomerEstimates());
  }, [auth.hydrated, isAuthenticated, router, dispatch, id]);

  const batch = useMemo(() => {
    return (
      batches.find((item) => batchKey(item) === id) ||
      batches.find((item) => item.quoteBatchId === id) ||
      batches.find((item) =>
        item.professionals.some((p) => p.requestId === id),
      ) ||
      null
    );
  }, [batches, id]);

  const timelineSteps = useMemo(() => {
    return batch ? buildTimelineSteps(batch) : [];
  }, [batch]);

  const [previewPhotoIndex, setPreviewPhotoIndex] = useState<number | null>(
    null,
  );
  useScrollLock(previewPhotoIndex !== null);

  const allPhotos = useMemo<string[]>(() => {
    if (!batch) return [];
    const list: string[] = [];
    const seen = new Set<string>();

    const add = (url?: unknown) => {
      if (!url || typeof url !== "string") return;
      const clean = url.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    };

    (batch.photos || []).forEach(add);
    (batch.images || []).forEach(add);

    for (const ans of batch.answers || []) {
      if (!ans?.value) continue;
      if (
        ans.value.startsWith("http://") ||
        ans.value.startsWith("https://") ||
        ans.value.startsWith("data:image/") ||
        ans.value.includes("/uploads/")
      ) {
        add(ans.value);
      }
    }

    for (const p of batch.professionals || []) {
      (p.photos || []).forEach(add);
      (p.images || []).forEach(add);
      for (const e of p.estimates || []) {
        (e.photos || []).forEach(add);
        (e.images || []).forEach(add);
      }
    }

    return list;
  }, [batch]);

  useEffect(() => {
    if (previewPhotoIndex === null) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPreviewPhotoIndex(null);
      } else if (event.key === "ArrowLeft") {
        setPreviewPhotoIndex((prev) =>
          prev !== null ? (prev - 1 + allPhotos.length) % allPhotos.length : 0,
        );
      } else if (event.key === "ArrowRight") {
        setPreviewPhotoIndex((prev) =>
          prev !== null ? (prev + 1) % allPhotos.length : 0,
        );
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewPhotoIndex, allPhotos.length]);

  // Consolidate all estimates linked to this request / batch
  const consolidatedEstimates = useMemo<ConsolidatedEstimate[]>(() => {
    if (!batch) return [];
    const map = new Map<string, ConsolidatedEstimate>();

    // 1. Estimates directly under professionals
    for (const pro of batch.professionals) {
      for (const est of pro.estimates) {
        const key = est.id || est.shareToken || est.number;
        if (!key) continue;
        map.set(key, {
          id: est.id,
          number: est.number || "Estimate",
          title:
            est.title ||
            `Proposal from ${pro.providerName}`,
          status: est.status,
          total: est.total,
          shareToken: est.shareToken,
          providerName: pro.providerName,
          providerSlug: pro.providerSlug,
          providerId: pro.providerId,
          requestId: pro.requestId,
          createdAt: est.createdAt,
          expiresAt: est.expiresAt,
          providerOnHold: est.providerOnHold,
          chatThreadId: pro.chatThreadId,
        });
      }
    }

    // 2. Estimates matching request IDs from API estimates list
    const requestIds = new Set(batch.professionals.map((p) => p.requestId));
    const threadByRequest = new Map(batch.professionals.map((p) => [p.requestId, p.chatThreadId]));
    for (const est of apiEstimates) {
      if (est.requestId && requestIds.has(est.requestId)) {
        const key = est.id || est.shareToken || est.number;
        const existing = map.get(key);
        map.set(key, {
          id: est.id,
          number: est.number || existing?.number || "Estimate",
          title: est.title || existing?.title || "Estimate",
          status: est.status || existing?.status || "sent",
          total: est.total || existing?.total || 0,
          shareToken: est.shareToken || existing?.shareToken || "",
          providerName:
            est.provider?.companyName ||
            existing?.providerName ||
            "Service Professional",
          providerSlug: est.provider?.slug || existing?.providerSlug,
          providerId: est.provider?.id || existing?.providerId,
          requestId: est.requestId,
          createdAt: est.createdAt,
          expiresAt: est.expiresAt ?? existing?.expiresAt,
          providerOnHold: est.providerOnHold ?? existing?.providerOnHold,
          chatThreadId: threadByRequest.get(est.requestId) || existing?.chatThreadId,
        });
      }
    }

    return Array.from(map.values());
  }, [batch, apiEstimates]);

  const customerName = [
    authUser?.firstName,
    authUser?.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() || authUser?.email || "Customer";

  async function confirmAcceptEstimate() {
    if (!acceptTarget?.id || accepting) return;
    setAccepting(true);
    try {
      const signatureImageBase64 = typedSignature(customerName);
      if (!signatureImageBase64) {
        toast.error("Could not create acceptance signature. Please try again.");
        return;
      }
      await postData(userApi.estimateApprove(acceptTarget.id), {
        signedBy: customerName,
        signatureImageBase64,
      });
      toast.success(
        `${acceptTarget.number} accepted. Other estimates for this request were rejected.`,
      );
      setAcceptTarget(null);
      await Promise.all([
        dispatch(
          fetchCustomerQuoteRequests({
            page: 1,
            limit: CUSTOMER_QUOTE_REQUESTS_PAGE_LIMIT,
            search: id,
            force: true,
          }),
        ),
        dispatch(fetchCustomerEstimates()),
      ]);
    } catch (err) {
      showApiErrorToast(err, "Unable to accept this estimate.");
    } finally {
      setAccepting(false);
    }
  }

  if (!auth.hydrated || (loading && !batch)) {
    return (
      <div className="flex min-h-[360px] items-center justify-center">
        <CenteredSpinner label="Loading request details…" />
      </div>
    );
  }

  if (!batch) {
    return (
      <PortalPage
        backHref={customerPaths.estimateRequests}
        backLabel="Back to requests"
        eyebrow="Estimates"
        title="Request not found"
        description="This quote request may have been removed or the link is invalid."
        /* Client: "Back to requests" outline button → icon-only back arrow (backHref).
          actions={
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.estimateRequests}>
              <ArrowLeft className="size-3.5" />
              Back to requests
            </Link>
          </Button>
        } */
      >
        <div className="rounded-xl border border-input bg-card p-8 text-center">
          <p className="text-base font-medium text-foreground">
            Quote request could not be located
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Return to your estimates dashboard to view all active requests and
            proposals.
          </p>
          <Button asChild className="mt-4" size="sm">
            <Link href={customerPaths.estimateRequests}>View all requests</Link>
          </Button>
        </div>
      </PortalPage>
    );
  }

  const referenceId =
    batch.quoteBatchId || batch.professionals[0]?.requestId || id;
  const firstViewedAt = batch.professionals
    .map((p) => p.firstViewedAt)
    .filter(Boolean)
    .sort()[0];

  const pros = batch.professionals || [];
  const proStatuses = pros.map((p) => String(p.status || "").toLowerCase());
  const allProsDeclined =
    pros.length > 0 && proStatuses.every(isDeclinedStatus) && batch.estimateCount === 0;

  return (
    <>
    <PortalPage
      backHref={customerPaths.estimateRequests}
      backLabel="Back to requests"
      eyebrow="Quote Request Details"
      title={batch.serviceName}
      description={
        referenceId
          ? `${formatAddress(batch)} · Ref: ${referenceId.slice(0, 8)}`
          : formatAddress(batch)
      }
      badge={getOverallStatusBadge(batch)}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {/* Client: "Back to requests" → icon-only back arrow in the header (backHref).
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.estimateRequests}>
              <ArrowLeft className="size-3.5" />
              Back to requests
            </Link>
          </Button>
          */}
          <Button asChild size="sm">
            <Link href={customerPaths.estimateRequest}>
              <Sparkles className="size-3.5" />
              New request
            </Link>
          </Button>
        </div>
      }
    >
      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="Request status"
          value={
            allProsDeclined
              ? "Declined"
              : batch.estimateCount > 0
                ? `${batch.estimateCount} ready`
                : batch.seenCount > 0
                  ? "Under review"
                  : "Dispatched"
          }
          hint={
            allProsDeclined
              ? "Pro is unable to take this request"
              : batch.estimateCount > 0
                ? "Estimates ready for signature"
                : batch.seenCount > 0
                  ? "Pros reviewing requirements"
                  : "Sent to matching Pros"
          }
        />
        <StatCard
          label="Pros notified"
          value={batch.sentToCount}
          hint={
            batch.sentToCount === 1
              ? "1 local Pro notified"
              : `${batch.sentToCount} local Pros notified`
          }
        />
        <StatCard
          label="Pro views"
          value={batch.seenCount}
          hint={
            firstViewedAt
              ? `First seen ${formatDate(firstViewedAt)}`
              : batch.seenCount > 0
                ? "Seen by matching pros"
                : "Awaiting initial view"
          }
        />
        <StatCard
          label="Estimates received"
          value={batch.estimateCount}
          hint={
            batch.estimateCount > 0
              ? "Proposals ready to compare"
              : "Quotes in preparation"
          }
        />
      </div>

      {/* Decline notice banner if all pros declined */}
      {allProsDeclined ? (
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 text-sm text-red-900 dark:border-red-950/40 dark:bg-red-950/20 dark:text-red-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold text-red-900 dark:text-red-200">
                This quote request was declined by the Pro
              </p>
              <p className="text-xs text-red-700 dark:text-red-300">
                The professional was unable to accept this request at this time. You can submit a new quote request to match with other available professionals.
              </p>
            </div>
            <Button asChild size="sm" className="shrink-0 bg-red-600 hover:bg-red-700 text-white">
              <Link href={customerPaths.estimateRequest}>
                <Sparkles className="size-3.5 mr-1.5" />
                Request New Quote
              </Link>
            </Button>
          </div>
        </div>
      ) : null}

      {/* Main Grid: Content (Left) & Sidebar (Right) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {/* SECTION 1: Received Estimates Spotlight (If Any) */}
          {consolidatedEstimates.length > 0 ? (
            <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-input pb-4">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Estimates received ({consolidatedEstimates.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Review proposals from Pros and select one to accept
                  </p>
                </div>
                {consolidatedEstimates.some(
                  (est) =>
                    isSignable(est) &&
                    !consolidatedEstimates.some((other) =>
                      isAcceptedStatus(other.status),
                    ),
                ) ? (
                  <Badge
                    variant="default"
                    className="bg-primary text-primary-foreground"
                  >
                    Action available
                  </Badge>
                ) : consolidatedEstimates.some((est) =>
                    isAcceptedStatus(est.status),
                  ) ? (
                  <Badge className="bg-emerald-600 text-white">Selected</Badge>
                ) : null}
              </div>

              {/* Informative Guidance Notice */}
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-input bg-muted/40 p-3.5 text-xs text-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                <p>
                  <strong className="font-semibold">Single-Approval Guarantee:</strong>{" "}
                  Once you review and accept an estimate with your digital
                  signature, that Pro is confirmed, and other competing
                  proposals for this request are automatically declined.
                </p>
              </div>

              {/* Estimates Cards List */}
              <div className="mt-4 space-y-3">
                {consolidatedEstimates.map((est) => {
                  const batchHasAccepted = consolidatedEstimates.some((item) =>
                    isAcceptedStatus(item.status),
                  );
                  const isAccepted = isAcceptedStatus(est.status);
                  const isRejected =
                    isRejectedStatus(est.status) ||
                    (batchHasAccepted && !isAccepted);
                  const canSign = isSignable(est) && !batchHasAccepted;
                  const href = estimateHref(est);
                  const displayStatus = isRejected && !isRejectedStatus(est.status)
                    ? "rejected"
                    : est.status;

                  return (
                    <div
                      key={est.id || est.shareToken || est.number}
                      className={cn(
                        "group relative rounded-lg border border-input bg-card p-4 transition-all sm:p-5",
                        isAccepted && "border-emerald-500/40 bg-emerald-50/20",
                        isRejected && "border-input bg-muted/30 opacity-80",
                        !isAccepted &&
                          !isRejected &&
                          "hover:border-primary/50",
                      )}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex size-7 items-center justify-center rounded-full bg-muted font-semibold text-xs text-foreground border border-input">
                              {est.providerName.charAt(0).toUpperCase()}
                            </span>
                            <span className="font-semibold text-foreground">
                              {est.providerName}
                            </span>
                            <Badge
                              variant="outline"
                              className={cn(
                                "border-transparent",
                                estimateStatusToneClass(displayStatus),
                              )}
                            >
                              {isAccepted
                                ? statusLabel(est.status)
                                : isRejected
                                  ? "Rejected"
                                  : statusLabel(displayStatus)}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-mono font-medium text-foreground">
                              {est.number}
                            </span>
                            {est.title && est.title !== est.number ? (
                              <>
                                <span>·</span>
                                <span>{est.title}</span>
                              </>
                            ) : null}
                            {est.createdAt ? (
                              <>
                                <span>·</span>
                                <span>{formatDate(est.createdAt)}</span>
                              </>
                            ) : null}
                          </div>
                          {isRejected && !isAccepted ? (
                            <p className="text-xs text-muted-foreground">
                              Not selected — another estimate was accepted for
                              this request.
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:text-right">
                          {est.total ? (
                            <div className="flex flex-col sm:items-end">
                              <span className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                                Quote total
                              </span>
                              <span className="text-xl font-bold tabular-nums text-foreground">
                                {formatMoney(est.total)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Pricing pending
                            </span>
                          )}

                          <div className="flex items-center gap-2">
                            {isRejected && !isAccepted ? null : (
                              <>
                                {href ? (
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="gap-1.5 font-medium"
                                  >
                                    <Link href={href}>
                                      {isAccepted
                                        ? "View signed estimate"
                                        : "View estimate"}
                                      <ExternalLink className="size-3.5" />
                                    </Link>
                                  </Button>
                                ) : (
                                  <Button variant="outline" size="sm" disabled>
                                    Preparing…
                                  </Button>
                                )}
                                {canSign && est.id ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="gap-1.5 font-medium"
                                    disabled={accepting}
                                    onClick={() => setAcceptTarget(est)}
                                  >
                                    Accept
                                  </Button>
                                ) : null}
                                {isAccepted ? null : (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    title={`Message ${est.providerName}`}
                                    disabled={chatBusyKey === (est.id || est.number)}
                                    onClick={() => void openProChat(est, est.id || est.number)}
                                  >
                                    <MessageSquare className="size-3.5" />
                                    <span className="sr-only">
                                      Message Pro
                                    </span>
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* SECTION 2: Request & Service Specifications */}
          <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
            <div className="border-b border-input pb-4">
              <h2 className="text-base font-semibold text-foreground">
                Service & request details
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Job parameters and specifications sent to matching professionals
              </p>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <div className="flex items-start gap-3 rounded-lg border border-input bg-muted/30 p-3.5">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    Requested service
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {batch.serviceName}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-input bg-muted/30 p-3.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    Service address
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {formatAddress(batch)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-input bg-muted/30 p-3.5">
                <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    Date submitted
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {batch.createdAt ? formatDate(batch.createdAt) : "—"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-input bg-muted/30 p-3.5">
                <Building2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    Channel & distribution
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground capitalize">
                    {batch.channel || "Marketplace Quote Request"}
                  </dd>
                </div>
              </div>
            </dl>

            {/* Special Details / Customer Notes */}
            <div className="mt-5">
              <h3 className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Customer notes & specifications
              </h3>
              {batch.details ? (
                (() => {
                  const parsed = parseQuoteDetails(batch.details);
                  return (
                    <div className="mt-2.5 overflow-hidden rounded-lg border border-input bg-card shadow-xs">
                      {parsed.note ? (
                        <div className="border-b border-input bg-muted/25 px-4 py-3.5">
                          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                            Notes
                          </p>
                          <p className="mt-1.5 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                            {parsed.note}
                          </p>
                        </div>
                      ) : null}
                      {parsed.answers.length ? (
                        <div className="px-4 py-3.5">
                          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                            Answers
                          </p>
                          <dl className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {parsed.answers.map((item, index) => (
                              <div
                                key={`${item.label}-${index}`}
                                className="rounded-md border border-input bg-muted/20 px-3 py-2.5"
                              >
                                <dt className="text-[11px] font-medium text-muted-foreground">
                                  {item.label}
                                </dt>
                                <dd className="mt-0.5 text-sm font-semibold text-foreground">
                                  {item.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      ) : !parsed.note ? (
                        <div className="px-4 py-3.5 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                          {batch.details}
                        </div>
                      ) : null}
                    </div>
                  );
                })()
              ) : (
                <p className="mt-2 text-xs italic text-muted-foreground">
                  No additional notes or special requirements provided for this
                  quote request.
                </p>
              )}
            </div>

            {/* Attached Photos / Site Inspection Images */}
            {allPhotos.length > 0 ? (
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <Camera className="size-3.5 text-primary" />
                    Attached photos & inspection images ({allPhotos.length})
                  </h3>
                  <span className="text-[11px] text-muted-foreground">
                    Click to enlarge
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  {allPhotos.map((photoUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPreviewPhotoIndex(idx)}
                      className="group relative aspect-4/3 overflow-hidden rounded-lg border border-input bg-muted/40 transition-all hover:border-primary/60 hover:shadow-sm focus:outline-hidden focus:ring-2 focus:ring-primary"
                      title="View full image"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt={`Quote request image ${idx + 1}`}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/25 flex items-center justify-center">
                        <div className="rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <Maximize2 className="size-3.5" />
                        </div>
                      </div>
                      <span className="absolute bottom-1 right-1 rounded bg-black/65 px-1 py-0.5 text-[9px] font-mono text-white">
                        {idx + 1}/{allPhotos.length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* SECTION 3: Provider Activity & Contact */}
          <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
            <div className="border-b border-input pb-4">
              <h2 className="text-base font-semibold text-foreground">
                Matched professionals ({batch.professionals.length})
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Pros notified of this request and their activity status
              </p>
            </div>

            <div className="mt-4 space-y-3">
              {batch.professionals.map((pro) => (
                <div
                  key={pro.requestId}
                  className="rounded-lg border border-input bg-card p-4 transition-colors hover:border-primary/40"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-sm text-foreground border border-input">
                        {pro.providerName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">
                          {pro.providerName}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          Ref: {pro.number || pro.requestId.slice(0, 8)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isDeclinedStatus(pro.status) ? (
                        <Badge
                          variant="outline"
                          className="bg-red-50 text-red-700 border-red-200 font-medium"
                        >
                          Declined
                        </Badge>
                      ) : (
                        <>
                          <Badge
                            variant={pro.seen ? "secondary" : "outline"}
                            className={cn(
                              pro.seen
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "text-muted-foreground",
                            )}
                          >
                            {pro.seen ? (
                              <span className="inline-flex items-center gap-1">
                                <Eye className="size-3" />
                                Viewed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3" />
                                Not seen yet
                              </span>
                            )}
                          </Badge>
                          <Badge variant="outline">{statusLabel(pro.status)}</Badge>
                        </>
                      )}

                      {/* C03: this Pro's own thread (same lookup as the estimate card, no message sent).
                          Previous: <Link href={customerPaths.messages}> — the inbox root. */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        title={`Message ${pro.providerName}`}
                        disabled={chatBusyKey === `pro:${pro.requestId}`}
                        onClick={() =>
                          void openProChat(
                            {
                              chatThreadId: pro.chatThreadId,
                              providerId: pro.providerId,
                              providerSlug: pro.providerSlug,
                              requestId: pro.requestId,
                            },
                            `pro:${pro.requestId}`,
                          )
                        }
                      >
                        <MessageSquare className="size-3.5" />
                        Message
                      </Button>
                    </div>
                  </div>

                  {/* Estimates from this provider */}
                  {pro.estimates.length > 0 ? (
                    <div className="mt-3 border-t border-input pt-3">
                      <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                        Estimates submitted
                      </p>
                      <ul className="mt-2 space-y-2">
                        {pro.estimates.map((est) => (
                          <li
                            key={est.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">
                                {est.number || "Estimate"}
                              </span>
                              <Badge variant="outline" className="text-xs">
                                {statusLabel(est.status)}
                              </Badge>
                              {est.total ? (
                                <span className="font-semibold tabular-nums text-foreground">
                                  {formatMoney(est.total)}
                                </span>
                              ) : null}
                            </div>

                            {(() => {
                              const batchHasAccepted =
                                consolidatedEstimates.some((item) =>
                                  isAcceptedStatus(item.status),
                                );
                              const isAccepted = isAcceptedStatus(est.status);
                              const isRejected =
                                isRejectedStatus(est.status) ||
                                (batchHasAccepted && !isAccepted);
                              const canSign =
                                isSignable(est) && !batchHasAccepted;
                              const href = estimateHref(est);
                              if (isRejected && !isAccepted) {
                                return (
                                  <span className="text-xs text-muted-foreground">
                                    Rejected
                                  </span>
                                );
                              }
                              if (!href) {
                                return (
                                  <span className="text-xs text-muted-foreground">
                                    Preparing…
                                  </span>
                                );
                              }
                              return (
                                <div className="flex items-center gap-2">
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                  >
                                    <Link href={href}>
                                      {isAccepted ? "View signed" : "View"}
                                    </Link>
                                  </Button>
                                  {canSign && est.id ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="h-7 text-xs"
                                      disabled={accepting}
                                      onClick={() =>
                                        setAcceptTarget({
                                          id: est.id,
                                          number: est.number || "Estimate",
                                          title: "",
                                          status: est.status,
                                          total: est.total,
                                          shareToken: est.shareToken || "",
                                          providerName: pro.providerName,
                                          providerSlug: pro.providerSlug,
                                          providerId: pro.providerId,
                                          requestId: pro.requestId,
                                        })
                                      }
                                    >
                                      Accept
                                    </Button>
                                  ) : null}
                                </div>
                              );
                            })()}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      No estimate submitted yet by this professional.
                    </p>
                  )}
                </div>
              ))}

              {!batch.professionals.length ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No professionals linked to this request yet.
                </p>
              ) : null}
            </div>
          </section>
        </div>

        {/* SIDEBAR: Lifecycle Timeline & Guidance */}
        <aside className="space-y-6">
          {/* Stepped Timeline */}
          <div className="rounded-xl border border-input bg-card p-5 shadow-xs xl:sticky xl:top-20">
            <h2 className="text-sm font-semibold text-foreground">
              Request lifecycle
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Real-time progress of your quote request
            </p>

            <div className="relative mt-5 space-y-6 pl-6 before:absolute before:left-2.5 before:top-2.5 before:bottom-2.5 before:w-0.5 before:bg-border">
              {timelineSteps.map((step, idx) => (
                <div key={step.id} className="relative flex items-start gap-3">
                  <span
                    className={cn(
                      "absolute -left-6 top-0 flex size-5 items-center justify-center rounded-full text-[10px] font-bold ring-4 ring-card",
                      step.id === "declined"
                        ? "bg-red-600 text-white"
                        : step.done
                          ? "bg-emerald-600 text-white"
                          : step.current
                            ? "bg-primary text-primary-foreground ring-primary/20 animate-pulse"
                            : "border border-input bg-muted text-muted-foreground",
                    )}
                  >
                    {step.id === "declined" ? (
                      <X className="size-3" />
                    ) : step.done ? (
                      <Check className="size-3" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "text-sm font-medium",
                        step.id === "declined"
                          ? "font-semibold text-red-600 dark:text-red-400"
                          : step.done
                            ? "text-foreground"
                            : step.current
                              ? "font-semibold text-primary"
                              : "text-muted-foreground",
                      )}
                    >
                      {step.label}
                    </p>
                    {step.detail ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {step.detail}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {/* Need Assistance Card */}
            <div className="mt-6 rounded-lg border border-input bg-muted/40 p-4 text-xs text-foreground">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <HelpCircle className="size-4 shrink-0 text-primary" />
                <span>How quote requests work</span>
              </div>
              <ul className="mt-2.5 space-y-2 text-muted-foreground">
                <li className="flex items-start gap-1.5">
                  <span className="text-primary">•</span>
                  <span>Pros typically review and respond within 24–48 hours.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-primary">•</span>
                  <span>Compare prices, terms, and reviews before signing.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-primary">•</span>
                  <span>Need changes? Message the Pro directly anytime.</span>
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </PortalPage>

    <Dialog
      open={Boolean(acceptTarget)}
      onOpenChange={(open) => {
        if (!open && !accepting) setAcceptTarget(null);
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={!accepting}>
        <DialogHeader className="bg-transparent">
          <DialogTitle>Accept this estimate?</DialogTitle>
        </DialogHeader>
        <DialogDescription className="space-y-2 text-sm leading-relaxed">
          <span className="block">
            Accept{" "}
            <strong className="font-semibold text-foreground">
              {acceptTarget?.number || "this estimate"}
            </strong>{" "}
            from{" "}
            <strong className="font-semibold text-foreground">
              {acceptTarget?.providerName || "this professional"}
            </strong>
            {acceptTarget?.total != null ? (
              <>
                {" "}
                for{" "}
                <strong className="font-semibold text-foreground">
                  {formatMoney(acceptTarget.total)}
                </strong>
              </>
            ) : null}
            .
          </span>
          <span className="block">
            Other estimates for this request will be rejected and their Accept
            buttons will be removed.
          </span>
        </DialogDescription>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={accepting}
            onClick={() => setAcceptTarget(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={accepting || !acceptTarget?.id}
            onClick={() => void confirmAcceptEstimate()}
          >
            {accepting ? "Accepting…" : "Accept"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Fullscreen Photo Lightbox Modal */}
    {previewPhotoIndex !== null && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Image Preview"
            onClick={() => setPreviewPhotoIndex(null)}
          >
            {/* Top bar */}
            <div
              className="absolute top-4 inset-x-4 flex items-center justify-between z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
                {previewPhotoIndex + 1} of {allPhotos.length}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhotoIndex(null)}
                className="rounded-full bg-black/60 p-2 text-white hover:bg-black/80 transition-colors"
                aria-label="Close image preview"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Navigation buttons */}
            {allPhotos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewPhotoIndex((prev) =>
                      prev !== null
                        ? (prev - 1 + allPhotos.length) % allPhotos.length
                        : 0,
                    );
                  }}
                  className="absolute left-4 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black/80 transition-colors"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewPhotoIndex((prev) =>
                      prev !== null
                        ? (prev + 1) % allPhotos.length
                        : 0,
                    );
                  }}
                  className="absolute right-4 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black/80 transition-colors"
                  aria-label="Next image"
                >
                  <ChevronRight className="size-6" />
                </button>
              </>
            ) : null}

            {/* Main Image */}
            <div
              className="relative max-h-[85vh] max-w-[90vw] overflow-hidden rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={allPhotos[previewPhotoIndex]}
                alt={`Image preview ${previewPhotoIndex + 1}`}
                className="max-h-[85vh] max-w-[90vw] object-contain"
              />
            </div>
          </div>,
          document.body,
        )
      : null}
    </>
  );
}

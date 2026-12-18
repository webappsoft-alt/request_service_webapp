"use client";

import { useEffect, useMemo, useState } from "react";
import { CustomerProjectProgress } from "@/components/estimate/customer-project-progress";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  // ArrowLeft, (back button moved to the header arrow)
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  ImageIcon,
  MapPin,
  Maximize2,
  MessageSquare,
  Package,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { putData, showApiErrorToast } from "@/components/api/apiFuntions";
import { ordersApi } from "@/components/api/ApiRoutesFile";
import { OrderLifecycleStepper, type LifecycleStep } from "@/components/account/order-lifecycle-stepper";
import { PortalPage } from "@/components/portal/portal-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CenteredSpinner } from "@/components/ui/spinner";
import {
  fetchCustomerChangeOrders,
  selectCustomerChangeOrders,
} from "@/store/customerChangeOrdersSlice";
import { customerPaths } from "@/lib/customer-paths";
import type { OrderInvoiceSummary } from "@/lib/types/provider-order";
import { formatDate } from "@/lib/format";
import { VisitStars } from "@/components/account/customer-visit-ui";
import { bookAgainHref } from "@/lib/orders/customer-visits";
import {
  formatOrderAddressLine,
  formatOrderDateTime,
  formatOrderMoney,
  formatOrderWindow,
} from "@/lib/orders/order-display";
import {
  formatOrderStatus,
  formatPaymentStatus,
  orderStatusBadgeVariant,
} from "@/lib/orders/order-status";
import type { CustomerOrderDetail, OrderCancellationRequest } from "@/lib/types/order-booking";
import { useScrollLock } from "@/lib/scroll-lock";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectAuth, selectIsAuthenticated } from "@/store/authSlice";
import {
  customerOrderDetailFromListItem,
  fetchCustomerOrderById,
  selectCustomerOrderDetail,
  selectCustomerOrderDetailError,
  selectCustomerOrderDetailLoading,
  selectCustomerOrders,
  setCustomerOrderDetail,
} from "@/store/ordersSlice";
import { canOptimizeImage } from "@/lib/image-hosts";

function normalizeWebsiteUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

function buildTimelineSteps(order: CustomerOrderDetail): LifecycleStep[] {
  const statusUpper = String(order.status || "").toUpperCase();
  const jobStatus = String(order.jobStatus || "").toLowerCase();

  const isConfirmed =
    statusUpper === "CONFIRMED" ||
    jobStatus === "scheduled" ||
    Boolean(order.booking?.startTime);
  const isInTransit =
    ["IN_TRANSIT", "ARRIVED", "IN_PROGRESS", "WORK_COMPLETED", "SETTLED"].includes(
      statusUpper,
    ) ||
    [
      "dispatched",
      "en_route",
      "on_site",
      "in_progress",
      "completed",
      "invoiced",
      "paid",
    ].includes(jobStatus);
  const isInProgress =
    ["IN_PROGRESS", "WORK_COMPLETED", "SETTLED"].includes(statusUpper) ||
    ["in_progress", "completed", "invoiced", "paid"].includes(jobStatus);
  const isCompleted =
    ["WORK_COMPLETED", "SETTLED"].includes(statusUpper) ||
    ["completed", "invoiced", "paid"].includes(jobStatus);
  const display = String(order.displayStatus || "").toUpperCase();
  // Invoice sent → Invoiced; Settled only once the Pro has confirmed payment in full (job "paid").
  // Previous: isSettled was true for "invoiced" jobs too, so an unpaid invoice read as settled.
  const isSettled = statusUpper === "SETTLED" || jobStatus === "paid";
  const isInvoiced =
    isSettled || jobStatus === "invoiced" || ["INVOICED", "PAYMENT_PENDING", "PAID"].includes(display);
  const awaitingPro = display === "PAYMENT_PENDING";

  return [
    {
      id: "placed",
      label: "Order placed",
      detail: order.createdAt ? formatDate(order.createdAt) : undefined,
      done: true,
      current: statusUpper === "BOOKING_REQUESTED" || jobStatus === "unscheduled",
    },
    {
      id: "scheduled",
      label: "Scheduled",
      detail: order.booking?.startTime
        ? formatOrderDateTime(order.booking.startTime)
        : undefined,
      done: isConfirmed || isInTransit,
      current: statusUpper === "CONFIRMED" || jobStatus === "scheduled",
    },
    {
      id: "transit",
      label: "En route & on site",
      detail:
        statusUpper === "ARRIVED" || jobStatus === "on_site"
          ? "Professional on site"
          : undefined,
      done: isInTransit,
      current:
        ["IN_TRANSIT", "ARRIVED"].includes(statusUpper) ||
        ["dispatched", "en_route", "on_site"].includes(jobStatus),
    },
    {
      id: "in_progress",
      label: "Work in progress",
      detail: isInProgress ? "Service active" : undefined,
      done: isInProgress,
      current: statusUpper === "IN_PROGRESS" || jobStatus === "in_progress",
    },
    {
      id: "completed",
      label: "Completed",
      detail:
        order.completionDetails?.completedAt
          ? formatDate(order.completionDetails.completedAt)
          : undefined,
      done: isCompleted,
      current: statusUpper === "WORK_COMPLETED" || jobStatus === "completed",
    },
    {
      id: "invoiced",
      label: "Invoiced",
      detail: awaitingPro
        ? "Payment sent – awaiting the Pro's confirmation"
        : isInvoiced && !isSettled
          ? "Awaiting your payment"
          : undefined,
      done: isInvoiced,
      current: isInvoiced && !isSettled,
    },
    {
      id: "settled",
      label: "Settled",
      detail: isSettled ? "Paid and confirmed by the Pro" : undefined,
      done: isSettled,
      current: isSettled,
    },
  ];
}

function CustomerOrderActions({
  orderId,
  status,
  onDone,
  fixedOrder = false,
  invoice = null,
  cancellationRequest = null,
  proJob = false,
  proJobInvoiceId = null,
}: {
  orderId: string;
  status: string;
  onDone: () => void;
  /** Estimate job ("pro_service"): no sign-off; it closes when its invoice is paid (C02). */
  proJob?: boolean;
  /** The job's invoice, once the Pro sent it. */
  proJobInvoiceId?: string | null;
  /** Fixed service order: pay the Pro's invoice before signing off (like a job). */
  fixedOrder?: boolean;
  invoice?: OrderInvoiceSummary | null;
  cancellationRequest?: OrderCancellationRequest | null;
}) {
  const [busy, setBusy] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [rating, setRating] = useState("5");
  const [review, setReview] = useState("");
  const upper = String(status || "").toUpperCase();
  const canDispute = ["IN_PROGRESS", "WORK_COMPLETED", "ON_HOLD"].includes(
    upper,
  );
  // Fixed orders: the Pro invoices, you pay, and signing off is the last step.
  // Previous: sign-off was available straight after the work was marked complete.
  const awaitingInvoice = fixedOrder && upper === "WORK_COMPLETED" && invoice?.status !== "paid";
  // Estimate jobs have no sign-off on the server (it looks up an Order and returned 404): the
  // customer pays the invoice and the job closes. Previous (C02): the sign-off form showed here too.
  const proJobPayStep = proJob && upper === "WORK_COMPLETED";
  const canSignOff = !proJob && upper === "WORK_COMPLETED" && !awaitingInvoice;
  // Fixed orders only (estimate jobs are cancelled by the Pro). Before dispatch the cancel is
  // instant; once the crew is on the way it becomes a request the Pro approves or declines.
  const cancelRequestPending = cancellationRequest?.status === "pending";
  const cancelMode: "instant" | "request" | null = !fixedOrder || cancelRequestPending
    ? null
    : ["BOOKING_REQUESTED", "CONFIRMED"].includes(upper)
      ? "instant"
      : ["IN_TRANSIT", "ARRIVED", "IN_PROGRESS", "CHANGE_ORDER_PENDING"].includes(upper)
        ? "request"
        : null;
  const showCancelNote = fixedOrder && (cancelRequestPending || cancellationRequest?.status === "declined");

  if (!canDispute && !canSignOff && !awaitingInvoice && !proJobPayStep && !cancelMode && !showCancelNote) return null;

  /** `success` may read the API's own message (e.g. "sent to the Pro for approval"). */
  async function run(action: () => Promise<unknown>, success: string | ((result: unknown) => string)) {
    setBusy(true);
    try {
      const result = await action();
      toast.success(typeof success === "function" ? success(result) : success);
      onDone();
    } catch (error) {
      // The calls below are silent, so this is the only toast (no duplicate from the API helper).
      showApiErrorToast(error, "Could not update this order.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-input bg-card p-5 shadow-xs">
      <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
        Order actions
      </h3>

      {awaitingInvoice ? (
        <div className="mt-4 space-y-2.5 border-b border-input pb-4">
          <p className="text-sm font-semibold text-foreground">
            {invoice ? "Pay your invoice" : "Invoice on its way"}
          </p>
          <p className="text-xs text-muted-foreground">
            {invoice
              ? `Invoice ${invoice.number} · ${invoice.balanceDue.toFixed(2)} due. Pay it, then come back to sign off on the work.`
              : "The work is complete. Your provider will send the invoice here — pay it, then sign off."}
          </p>
          {invoice ? (
            <Button asChild size="sm" className="w-full gap-1.5">
              <Link href={customerPaths.invoice(invoice.id)}>Pay invoice</Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {proJobPayStep ? (
        <div className="mt-4 space-y-2.5 border-b border-input pb-4">
          <p className="text-sm font-semibold text-foreground">
            {proJobInvoiceId ? "Pay your invoice" : "Invoice on its way"}
          </p>
          <p className="text-xs text-muted-foreground">
            {proJobInvoiceId
              ? "The work is complete. Paying the invoice closes this job. There's no separate sign-off."
              : "The work is complete. Your provider will send the invoice here. Paying it closes the job."}
          </p>
          {proJobInvoiceId ? (
            <Button asChild size="sm" className="w-full gap-1.5">
              <Link href={customerPaths.invoice(proJobInvoiceId)}>Pay invoice</Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {canSignOff ? (
        <div className="mt-4 space-y-2.5 border-b border-input pb-4">
          <p className="text-sm font-semibold text-foreground">
            Confirm work completion
          </p>
          <p className="text-xs text-muted-foreground">
            Sign off to approve work completion and authorize balance release.
          </p>
          <Input
            type="number"
            min={1}
            max={5}
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            aria-label="Rating"
            placeholder="Rating (1-5)"
            className="h-8.5 text-xs"
          />
          <Input
            value={review}
            onChange={(event) => setReview(event.target.value)}
            aria-label="Review"
            placeholder="Optional review or feedback"
            className="h-8.5 text-xs"
          />
          <Button
            size="sm"
            className="w-full gap-1.5"
            disabled={busy}
            onClick={() =>
              void run(
                () =>
                  putData(ordersApi.signOff(orderId), {
                    rating: Number(rating) || 5,
                    review: review.trim(),
                    tip: 0,
                  }, { silent: true }),
                "Thank you! Work sign-off completed.",
              )
            }
          >
            <Check className="size-3.5" />
            Complete sign-off
          </Button>
        </div>
      ) : null}

      {canDispute ? (
        <div className={cn("space-y-2.5", canSignOff ? "mt-4 border-t border-input pt-4" : "mt-4")}>
          <p className="text-sm font-semibold text-foreground">
            Report an issue
          </p>
          <p className="text-xs text-muted-foreground">
            If work quality does not match the agreement, flag for support
            review.
          </p>
          <Input
            value={disputeReason}
            onChange={(event) => setDisputeReason(event.target.value)}
            placeholder="Describe the issue in detail"
            aria-label="Dispute reason"
            className="h-8.5 text-xs"
          />
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            disabled={busy || disputeReason.trim().length < 5}
            onClick={() =>
              void run(
                () =>
                  putData(
                    ordersApi.dispute(orderId),
                    { reason: disputeReason.trim() },
                    { silent: true },
                  ),
                "Issue submitted to support for review.",
              )
            }
          >
            Open dispute
          </Button>
        </div>
      ) : null}

      {showCancelNote ? (
        <div className="mt-4 space-y-1 border-t border-input pt-4">
          <p className="text-sm font-semibold text-foreground">
            {cancelRequestPending ? "Cancellation requested" : "Cancellation not approved"}
          </p>
          <p className="text-xs text-muted-foreground">
            {cancelRequestPending
              ? "Your crew was already dispatched, so the Pro needs to approve your cancellation. You'll be notified when they respond."
              : `The Pro declined your cancellation${cancellationRequest?.decisionNote ? `: "${cancellationRequest.decisionNote}"` : ""}. The work continues — raise a dispute if you have an issue.`}
          </p>
        </div>
      ) : null}

      {cancelMode ? (
        <div className="mt-4 space-y-2.5 border-t border-input pt-4">
          <p className="text-sm font-semibold text-foreground">
            {cancelMode === "instant" ? "Cancel this booking" : "Request cancellation"}
          </p>
          <p className="text-xs text-muted-foreground">
            {cancelMode === "instant"
              ? "Your payment hold is released when you cancel."
              : "Your crew is already dispatched, so the Pro must approve the cancellation before anything is refunded."}
          </p>
          <Input
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            placeholder="Why are you cancelling?"
            aria-label="Cancellation reason"
            className="h-8.5 text-xs"
          />
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            disabled={busy || cancelReason.trim().length < 3}
            onClick={() =>
              void run(
                () =>
                  putData(
                    ordersApi.cancel(orderId),
                    { reason: cancelReason.trim() },
                    { silent: true },
                  ),
                (result) =>
                  (result && typeof result === "object" && typeof (result as { message?: unknown }).message === "string"
                    ? (result as { message: string }).message
                    : "") || "Order cancelled.",
              )
            }
          >
            {cancelMode === "instant" ? "Cancel order" : "Request cancellation"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function CustomerOrderDetailView({
  orderId,
  from = "orders",
}: {
  orderId: string;
  embedded?: boolean;
  /** The list this page was opened from: the back arrow returns there. */
  from?: "orders" | "history";
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const order = useAppSelector(selectCustomerOrderDetail);
  const list = useAppSelector(selectCustomerOrders);
  const loading = useAppSelector(selectCustomerOrderDetailLoading);
  const error = useAppSelector(selectCustomerOrderDetailError);
  const fromHistory = from === "history";
  const nextPath = fromHistory ? customerPaths.historyJob(orderId) : customerPaths.order(orderId);
  const backHref = fromHistory ? customerPaths.history : customerPaths.orders;
  const backLabel = fromHistory ? "Service history" : "All orders";
  const eyebrow = fromHistory ? "Service history" : "Activity";

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  useScrollLock(lightboxIndex !== null);
  /** CRM job change orders — separate scope, price, and invoice from this job. */
  const allChangeOrders = useAppSelector(selectCustomerChangeOrders);
  const jobChangeOrders = useMemo(
    () => allChangeOrders.filter((co) => String(co.jobId) === String(orderId)),
    [allChangeOrders, orderId],
  );

  useEffect(() => {
    if (!auth.hydrated || !isAuthenticated || !orderId) return;
    void dispatch(fetchCustomerChangeOrders());
  }, [auth.hydrated, dispatch, isAuthenticated, orderId]);

  const activeOrder = useMemo(() => {
    if (order?.id === orderId) return order;
    return null;
  }, [order, orderId]);

  useEffect(() => {
    if (!auth.hydrated) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
    }
  }, [auth.hydrated, isAuthenticated, router, nextPath]);

  useEffect(() => {
    if (!auth.hydrated || !isAuthenticated || !orderId) return;

    // Instant paint from list card if cached
    if (order?.id !== orderId) {
      const fromList = list.find((item) => item.id === orderId);
      if (fromList) {
        dispatch(
          setCustomerOrderDetail(customerOrderDetailFromListItem(fromList)),
        );
      }
    }

    // Enrich with full order detail
    void dispatch(fetchCustomerOrderById(orderId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.hydrated, isAuthenticated, orderId, dispatch]);

  // Consolidate all images (service images, proof of work, attachments)
  const allImages = useMemo<string[]>(() => {
    if (!activeOrder) return [];
    const set = new Set<string>();
    const list: string[] = [];
    const add = (url?: unknown) => {
      if (!url || typeof url !== "string") return;
      const clean = url.trim();
      if (clean && !set.has(clean)) {
        set.add(clean);
        list.push(clean);
      }
    };

    (activeOrder.service?.images || []).forEach(add);
    (activeOrder.completionDetails?.proofOfWorkImages || []).forEach(add);

    return list;
  }, [activeOrder]);

  // Keyboard navigation for lightbox modal
  useEffect(() => {
    if (lightboxIndex === null) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLightboxIndex(null);
      } else if (event.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev !== null ? (prev - 1 + allImages.length) % allImages.length : 0,
        );
      } else if (event.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev !== null ? (prev + 1) % allImages.length : 0,
        );
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, allImages.length]);

  const timelineSteps = useMemo(() => {
    return activeOrder ? buildTimelineSteps(activeOrder) : [];
  }, [activeOrder]);

  if (!auth.hydrated || loading || (!activeOrder && !error)) {
    return (
      <PortalPage
        backHref={backHref}
        backLabel={backLabel}
        eyebrow={eyebrow}
        title="Order details"
        description="Review schedule, status, and work progress for your service order."
        /* Client: "All orders" outline button → icon-only back arrow (backHref).
          actions={
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.orders}>
              <ArrowLeft className="size-3.5" />
              All orders
            </Link>
          </Button>
        } */
      >
        <div className="flex min-h-[360px] items-center justify-center">
          <CenteredSpinner label="Loading order details…" />
        </div>
      </PortalPage>
    );
  }

  if (error && !activeOrder) {
    return (
      <PortalPage
        backHref={backHref}
        backLabel={backLabel}
        eyebrow={eyebrow}
        title="Order not found"
        description="Could not locate the requested order."
        /* Client: "All orders" outline button → icon-only back arrow (backHref).
          actions={
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.orders}>
              <ArrowLeft className="size-3.5" />
              All orders
            </Link>
          </Button>
        } */
      >
        <div className="space-y-4 rounded-xl border border-input bg-card px-5 py-12 text-center">
          <p className="text-base font-semibold text-foreground">
            Couldn’t load this order
          </p>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {error}
          </p>
          <Button
            type="button"
            onClick={() => void dispatch(fetchCustomerOrderById(orderId))}
          >
            Try again
          </Button>
        </div>
      </PortalPage>
    );
  }

  if (!activeOrder) return null;

  const title = activeOrder.service?.title || "Professional Service Order";
  const addressLine = formatOrderAddressLine(activeOrder.address);
  const pricing = activeOrder.pricing;
  const covered = activeOrder.service?.covered?.filter(Boolean) ?? [];
  const provider = activeOrder.provider;
  const websiteUrl = provider?.website
    ? normalizeWebsiteUrl(provider.website)
    : "";
  const isProService = activeOrder.orderType === "pro_service";
  const items = activeOrder.items || [];
  const givenRating = Number(activeOrder.completionDetails?.customerSignOff?.rating) || 0;

  return (
    <>
      <PortalPage
        backHref={backHref}
        backLabel={backLabel}
        eyebrow={eyebrow}
        title={
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span>{activeOrder.orderNumber}</span>
            <span className="text-muted-foreground/50 font-normal">·</span>
            <span className="font-medium text-foreground">{title}</span>
          </div>
        }
        description={`Booked service with ${provider?.companyName || "Service Professional"}. Open any section for schedule, scope, and direct communications.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end [&>*]:shrink-0">
            {/* Client: "All orders" → icon-only back arrow in the header (backHref).
            <Button asChild variant="outline" size="sm">
              <Link href={customerPaths.orders}>
                <ArrowLeft className="size-3.5" />
                All orders
              </Link>
            </Button>
            */}

            {activeOrder.estimateId ? (
              <Button asChild variant="outline" size="sm">
                <Link href={customerPaths.estimate(activeOrder.estimateId)}>
                  <FileText className="size-3.5" />
                  View estimate
                </Link>
              </Button>
            ) : null}

            {activeOrder.invoiceId ? (
              <Button asChild variant="outline" size="sm">
                <Link href={customerPaths.invoice(activeOrder.invoiceId)}>
                  <Receipt className="size-3.5" />
                  View invoice
                </Link>
              </Button>
            ) : null}

            {fromHistory ? (
              <Button asChild variant="outline" size="sm">
                <Link href={bookAgainHref(activeOrder)}>
                  <CalendarPlus className="size-3.5" />
                  Book again
                </Link>
              </Button>
            ) : null}

            <Button asChild size="sm">
              <Link href={customerPaths.messages}>
                <MessageSquare className="size-3.5" />
                Message provider
              </Link>
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* TOP METRICS / STATS BAR */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {/* 1. Order Total */}
            <div className="rounded-xl border border-input bg-card p-4 sm:p-5 shadow-xs">
              <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                Order total
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {formatOrderMoney(pricing.totalAmount, pricing.currency)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {pricing.changeOrdersTotal
                  ? `Includes ${formatOrderMoney(pricing.changeOrdersTotal, pricing.currency)} change orders`
                  : "Total contract value"}
              </p>
            </div>

            {/* 2. Status */}
            <div className="rounded-xl border border-input bg-card p-4 sm:p-5 shadow-xs">
              <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                Current status
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Badge
                  variant={orderStatusBadgeVariant(activeOrder.displayStatus || activeOrder.status)}
                  className="px-2.5 py-1 text-xs font-semibold"
                >
                  {formatOrderStatus(activeOrder.displayStatus || activeOrder.status)}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground capitalize">
                {activeOrder.jobStatus
                  ? `Job status: ${activeOrder.jobStatus.replace(/_/g, " ")}`
                  : isProService
                    ? "Professional Service Work Order"
                    : "Direct Fixed Service Order"}
              </p>
              {givenRating ? (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  You rated <VisitStars value={givenRating} />
                </p>
              ) : null}
            </div>

            {/* 3. Appointment Window */}
            <div className="rounded-xl border border-input bg-card p-4 sm:p-5 shadow-xs">
              <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                Schedule window
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground sm:text-base">
                {activeOrder.booking?.startTime
                  ? formatOrderWindow(
                      activeOrder.booking.startTime,
                      activeOrder.booking.endTime,
                    )
                  : "To be scheduled"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeOrder.booking?.endTime
                  ? `Due ${formatOrderDateTime(activeOrder.booking.endTime)}`
                  : activeOrder.createdAt
                    ? `Ordered ${formatDate(activeOrder.createdAt)}`
                    : "Active order"}
              </p>
            </div>

            {/* 4. Provider */}
            <div className="rounded-xl border border-input bg-card p-4 sm:p-5 shadow-xs">
              <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                Provider
              </p>
              <p className="mt-2 truncate text-sm font-semibold text-foreground sm:text-base">
                {provider?.companyName || "Pro"}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5 text-emerald-600 shrink-0" />
                Verified Professional
              </p>
            </div>
          </div>

          {/* PROGRESS STEPPER */}
          <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
            <div className="border-b border-input pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Order lifecycle & progress
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Real-time status updates from scheduling to work completion
                    and final billing
                  </p>
                </div>
                <Badge
                  variant={isProService ? "secondary" : "outline"}
                  className="font-mono text-[11px]"
                >
                  {isProService ? (
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="size-3 text-primary" />
                      Pro Service Job
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Package className="size-3 text-primary" />
                      Fixed Service Order
                    </span>
                  )}
                </Badge>
              </div>
            </div>

            <OrderLifecycleStepper steps={timelineSteps} className="mt-6" />
          </section>

          {/* PROJECT STAGES — the estimate's stages and the crew's shared updates (pro jobs) */}
          <CustomerProjectProgress
            stages={activeOrder.projectStages ?? []}
            updates={activeOrder.projectUpdates ?? []}
            className="max-w-none p-5 sm:p-6"
          />

          {/* MAIN 2-COLUMN GRID */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
            {/* LEFT COLUMN: Specifications, Items Table, Team, Attachments, Logs */}
            <div className="space-y-6">
              {/* SECTION 1: Service Specifications & Scope Breakdown */}
              <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
                <div className="border-b border-input pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-foreground">
                      Service specifications & scope
                    </h2>
                    <span className="font-mono text-xs text-muted-foreground">
                      Ref: {activeOrder.orderNumber}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Scope details, task specifications, and itemized billing
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {/* Service Header card */}
                  <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-input bg-muted/20 p-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground text-base">
                        {title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {activeOrder.service?.category ? (
                          <Badge variant="secondary" className="text-xs">
                            {activeOrder.service.category}
                          </Badge>
                        ) : null}
                        {activeOrder.service?.unit ? (
                          <Badge variant="outline" className="text-xs capitalize">
                            Unit: {activeOrder.service.unit}
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Contract Base
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-foreground">
                        {formatOrderMoney(
                          pricing.basePrice ?? pricing.totalAmount,
                          pricing.currency,
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Customer Notes / Special Instructions */}
                  {activeOrder.customerNotes || activeOrder.address?.notes ? (
                    <div>
                      <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                        Work instructions & customer specifications
                      </h3>
                      <div className="mt-2 rounded-lg border border-input bg-muted/20 p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                        {activeOrder.customerNotes || activeOrder.address?.notes}
                      </div>
                    </div>
                  ) : null}

                  {/* Itemized Table (When items exist from Pro Job or detailed scope) */}
                  {items.length > 0 ? (
                    <div className="mt-5 space-y-2">
                      <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                        Itemized service tasks & materials ({items.length})
                      </h3>
                      <div className="overflow-x-auto rounded-lg border border-input bg-card">
                        <table className="w-full min-w-[30rem] table-fixed text-left text-sm">
                          <thead className="border-b border-input bg-muted/40 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                            <tr>
                              <th className="w-8 px-2 py-3 text-center">#</th>
                              <th className="min-w-0 px-3 py-3">Description</th>
                              <th className="w-20 px-1 py-3 text-center">Kind</th>
                              <th className="w-12 px-1 py-3 text-center">Qty</th>
                              <th className="w-20 px-1 py-3 text-center">Unit Price</th>
                              <th className="w-20 px-1 py-3 text-center">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-input">
                            {items.map((item, idx) => (
                              <tr
                                key={item.id || item._id || idx}
                                className="transition-colors hover:bg-muted/30"
                              >
                                <td className="w-8 px-2 py-3 text-center font-mono text-xs text-muted-foreground">
                                  {idx + 1}
                                </td>
                                <td className="min-w-0 px-3 py-3 font-medium break-words text-foreground">
                                  {item.description}
                                </td>
                                <td className="w-20 px-1 py-3 text-center">
                                  <Badge
                                    variant="outline"
                                    className="capitalize text-[11px]"
                                  >
                                    {item.kind || "service"}
                                  </Badge>
                                </td>
                                <td className="w-12 px-1 py-3 text-center font-mono text-xs">
                                  {item.quantity ?? 1}
                                </td>
                                <td className="w-20 px-1 py-3 text-center font-mono text-xs">
                                  {item.unitPrice != null
                                    ? formatOrderMoney(
                                        item.unitPrice,
                                        pricing.currency,
                                      )
                                    : "—"}
                                </td>
                                <td className="w-20 px-1 py-3 text-center font-mono text-xs font-semibold text-foreground">
                                  {item.total != null
                                    ? formatOrderMoney(
                                        item.total,
                                        pricing.currency,
                                      )
                                    : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot className="border-t border-input bg-muted/20 font-medium">
                            <tr>
                              <td colSpan={5} className="px-4 py-2.5 text-right text-xs">
                                Scope Subtotal:
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-foreground">
                                {formatOrderMoney(
                                  pricing.subtotal ?? pricing.basePrice ?? pricing.totalAmount,
                                  pricing.currency,
                                )}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  {/* Covered Items Checklist */}
                  {covered.length > 0 && items.length === 0 ? (
                    <div className="mt-4 space-y-2">
                      <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                        Included package services
                      </h3>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {covered.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2.5 rounded-lg border border-input bg-muted/20 p-3 text-sm text-foreground"
                          >
                            <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Attached Photos / Proof of Work Gallery */}
                  {allImages.length > 0 ? (
                    <div className="mt-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                          <ImageIcon className="size-3.5 text-primary" />
                          Attached photos & proof of work ({allImages.length})
                        </h3>
                        <span className="text-[11px] text-muted-foreground">
                          Click to enlarge
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                        {allImages.map((src, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setLightboxIndex(idx)}
                            className="group relative aspect-4/3 overflow-hidden rounded-lg border border-input bg-muted/40 transition-all hover:border-primary/60 hover:shadow-sm focus:outline-hidden focus:ring-2 focus:ring-primary"
                            title="View full image"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={`Order photo ${idx + 1}`}
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                              <div className="rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                                <Maximize2 className="size-3.5" />
                              </div>
                            </div>
                            <span className="absolute bottom-1 right-1 rounded bg-black/65 px-1 py-0.5 text-[9px] font-mono text-white">
                              {idx + 1}/{allImages.length}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* SECTION 2: Assigned Field Team & Technicians */}
              {(activeOrder.assignedEmployees &&
                activeOrder.assignedEmployees.length > 0) ||
              (activeOrder.assignedContractors &&
                activeOrder.assignedContractors.length > 0) ? (
                <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
                  <div className="border-b border-input pb-4">
                    <h2 className="text-base font-semibold text-foreground">
                      Assigned service personnel
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Technicians and certified specialists assigned to execute
                      this order
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {activeOrder.assignedEmployees?.map((emp, index) => (
                      <div
                        // Unpopulated rows have no id / _id — fall back so the key is never undefined.
                        key={String(emp.id || emp._id || `employee-${index}`)}
                        className="flex items-start gap-3 rounded-lg border border-input bg-muted/20 p-3.5"
                      >
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                          {emp.firstName?.charAt(0) ||
                            emp.name?.charAt(0) ||
                            "T"}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground text-sm">
                            {emp.name ||
                              `${emp.firstName || ""} ${emp.lastName || ""}`.trim() ||
                              "Technician"}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {emp.role || "Lead Specialist"}
                          </p>
                          {emp.phone ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {emp.phone}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}

                    {activeOrder.assignedContractors?.map((con, index) => (
                      <div
                        key={String(con.id || con._id || `contractor-${index}`)}
                        className="flex items-start gap-3 rounded-lg border border-input bg-muted/20 p-3.5"
                      >
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground font-semibold text-sm">
                          <Wrench className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground text-sm">
                            {con.companyName || con.name || "Contractor"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Subcontract Partner
                          </p>
                          {con.phone ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {con.phone}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* SECTION 3: Change Orders */}
              {activeOrder.changeOrders.length > 0 ? (
                <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
                  <div className="border-b border-input pb-4">
                    <h2 className="text-base font-semibold text-foreground">
                      Change orders & scope adjustments
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Modifications or extra work requested during service
                      execution
                    </p>
                  </div>

                  <div className="mt-4 space-y-3">
                    {activeOrder.changeOrders.map((co) => (
                      <div
                        key={co.id}
                        className="rounded-lg border border-input bg-muted/20 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-foreground text-sm">
                            {co.description}
                          </p>
                          <Badge
                            variant={
                              co.status === "APPROVED"
                                ? "default"
                                : co.status === "REJECTED"
                                  ? "destructive"
                                  : "secondary"
                            }
                            className="text-xs"
                          >
                            {co.status}
                          </Badge>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            Requested:{" "}
                            {co.requestedAt
                              ? formatDate(co.requestedAt)
                              : "During work"}
                          </span>
                          <span className="font-mono text-sm font-semibold text-foreground">
                            +
                            {formatOrderMoney(
                              co.additionalAmount,
                              pricing.currency,
                            )}
                          </span>
                        </div>
                        {co.customerNote ? (
                          <p className="mt-2 text-xs italic text-muted-foreground">
                            Customer note: {co.customerNote}
                          </p>
                        ) : null}
                        {/* Pending fixed-service change order: approve from here (was display-only,
                            so the customer had no way to respond). */}
                        {co.status === "PENDING" ? (
                          <div className="mt-3 flex justify-end">
                            <Button asChild size="sm" className="h-8">
                              <Link href={customerPaths.changeOrder(activeOrder.id, co.id)}>
                                Review &amp; approve
                              </Link>
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {jobChangeOrders.length > 0 ? (
                <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
                  <div className="border-b border-input pb-4">
                    <h2 className="text-base font-semibold text-foreground">
                      Change orders for this job
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Extra work is priced, approved, and invoiced separately — it is
                      never added to the original job total.
                    </p>
                  </div>
                  <div className="mt-4 space-y-3">
                    {jobChangeOrders.map((co) => {
                      const status = String(co.status || "").toLowerCase();
                      return (
                        <div
                          key={co.id}
                          className="flex flex-col gap-3 rounded-lg border border-input bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-foreground text-sm">
                                {co.number}
                              </span>
                              <Badge
                                variant={
                                  status === "approved"
                                    ? "default"
                                    : status === "rejected" || status === "cancelled"
                                      ? "destructive"
                                      : "secondary"
                                }
                                className="text-xs"
                              >
                                {status === "pending"
                                  ? "Awaiting your approval"
                                  : status.charAt(0).toUpperCase() + status.slice(1)}
                              </Badge>
                            </div>
                            <p className="truncate text-sm text-foreground">{co.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {(co.items || []).length} line item
                              {(co.items || []).length === 1 ? "" : "s"} · Separate from job total
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-foreground">
                              {formatOrderMoney(co.amount, pricing.currency)}
                            </span>
                            {co.billingInvoiceId ? (
                              <Button asChild variant="outline" size="sm">
                                <Link href={customerPaths.invoice(co.billingInvoiceId)}>
                                  <Receipt className="size-3.5" />
                                  {co.billingInvoiceNumber || "Invoice"}
                                </Link>
                              </Button>
                            ) : null}
                            <Button asChild size="sm" variant={status === "pending" ? "default" : "outline"}>
                              <Link href={customerPaths.changeOrder(co.jobId, co.id)}>
                                {status === "pending" ? "Review & approve" : "View"}
                              </Link>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {/* SECTION 4: Activity & Progress History */}
              {activeOrder.lifecycleAudit.length > 0 ? (
                <section className="rounded-xl border border-input bg-card p-5 sm:p-6 shadow-xs">
                  <div className="border-b border-input pb-4">
                    <h2 className="text-base font-semibold text-foreground">
                      Activity & event log
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Audit trail of milestones, status changes, and technician
                      updates
                    </p>
                  </div>

                  <ol className="mt-5 space-y-4">
                    {activeOrder.lifecycleAudit.map((entry, idx) => (
                      <li
                        key={`${entry.toStatus}-${entry.timestamp}-${idx}`}
                        className="relative flex items-start gap-3 pl-2"
                      >
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Clock className="size-3" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground">
                              {entry.toStatus.replace(/_/g, " ")}
                            </p>
                            <span className="font-mono text-xs text-muted-foreground">
                              {formatOrderDateTime(entry.timestamp)}
                            </span>
                          </div>
                          {entry.notes ? (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {entry.notes}
                            </p>
                          ) : null}
                          {entry.triggeredBy ? (
                            <p className="mt-1 text-[11px] text-muted-foreground/80">
                              Logged by: {entry.triggeredBy}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
            </div>

            {/* RIGHT SIDEBAR: Financial Summary, Quick CTAs, Appointment, Location, Provider */}
            <aside className="space-y-5 lg:sticky lg:top-20">
              {/* Financial Summary Card */}
              <div className="rounded-xl border border-input bg-card p-5 shadow-xs">
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  Order financial summary
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-primary">
                  {formatOrderMoney(pricing.totalAmount, pricing.currency)}
                </p>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  Order #{activeOrder.orderNumber}
                </p>

                <div className="mt-4 space-y-2 border-t border-input pt-4 text-xs">
                  <div className="flex justify-between gap-3 text-muted-foreground">
                    <span>Base amount:</span>
                    <span className="font-mono font-medium text-foreground">
                      {formatOrderMoney(
                        pricing.basePrice ?? pricing.totalAmount,
                        pricing.currency,
                      )}
                    </span>
                  </div>

                  {pricing.changeOrdersTotal ? (
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <span>Change orders:</span>
                      <span className="font-mono font-medium text-foreground">
                        +
                        {formatOrderMoney(
                          pricing.changeOrdersTotal,
                          pricing.currency,
                        )}
                      </span>
                    </div>
                  ) : null}

                  {pricing.taxAmount ? (
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <span>Taxes:</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatOrderMoney(pricing.taxAmount, pricing.currency)}
                      </span>
                    </div>
                  ) : null}

                  {pricing.platformFee ? (
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <span>Platform fee:</span>
                      <span className="font-mono font-medium text-foreground">
                        {formatOrderMoney(pricing.platformFee, pricing.currency)}
                      </span>
                    </div>
                  ) : null}

                  {activeOrder.payment?.status ? (
                    <div className="flex items-center justify-between gap-3 border-t border-input pt-2 text-muted-foreground">
                      <span>Payment status:</span>
                      <Badge variant="outline" className="text-[11px] capitalize">
                        {formatPaymentStatus(activeOrder.payment.status)}
                      </Badge>
                    </div>
                  ) : null}
                </div>

                {/* Quick links to Estimate / Invoice */}
                {(activeOrder.invoiceId || activeOrder.estimateId) && (
                  <div className="mt-4 space-y-2 border-t border-input pt-4">
                    {activeOrder.invoiceId ? (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="w-full justify-start text-xs"
                      >
                        <Link href={customerPaths.invoice(activeOrder.invoiceId)}>
                          <Receipt className="size-3.5 text-primary" />
                          View formal customer invoice
                        </Link>
                      </Button>
                    ) : null}
                    {activeOrder.estimateId ? (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="w-full justify-start text-xs"
                      >
                        <Link href={customerPaths.estimate(activeOrder.estimateId)}>
                          <FileText className="size-3.5 text-primary" />
                          View accepted proposal estimate
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Appointment / Timing Card */}
              <div className="rounded-xl border border-input bg-card p-5 shadow-xs">
                <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  <CalendarDays className="size-3.5 text-primary" />
                  Service schedule & timing
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Start:</span>
                    <p className="font-medium text-foreground text-sm mt-0.5">
                      {activeOrder.booking?.startTime
                        ? formatOrderDateTime(activeOrder.booking.startTime)
                        : "To be coordinated with provider"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Due:</span>
                    <p className="font-medium text-foreground text-sm mt-0.5">
                      {activeOrder.booking?.endTime
                        ? formatOrderDateTime(activeOrder.booking.endTime)
                        : activeOrder.booking?.startTime
                          ? formatOrderDateTime(activeOrder.booking.startTime)
                          : "To be coordinated with provider"}
                    </p>
                  </div>
                  {activeOrder.createdAt ? (
                    <div className="border-t border-input pt-2 text-muted-foreground">
                      <span>Date requested:</span>{" "}
                      <span className="font-medium text-foreground">
                        {formatOrderDateTime(activeOrder.createdAt)}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Service Location Card */}
              <div className="rounded-xl border border-input bg-card p-5 shadow-xs">
                <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  <MapPin className="size-3.5 text-primary" />
                  Service address
                </h3>
                <div className="mt-3 text-xs">
                  <p className="font-medium text-foreground text-sm">
                    {addressLine || "Address on file"}
                  </p>
                  {activeOrder.address?.notes ? (
                    <p className="mt-2 rounded bg-muted/40 p-2 text-muted-foreground">
                      Gate / Entry: {activeOrder.address.notes}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Provider Business Profile Card */}
              {provider ? (
                <div className="rounded-xl border border-input bg-card p-5 shadow-xs">
                  <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    Service professional
                  </h3>
                  <div className="mt-3 flex items-start gap-3">
                    <div className="relative size-11 shrink-0 overflow-hidden rounded-full border border-input bg-muted">
                      {provider.avatarUrl ? (
                        <Image
                          src={provider.avatarUrl}
                          alt=""
                          fill
                          sizes="44px"
                          className="object-cover"
                          unoptimized={!canOptimizeImage(provider.avatarUrl)}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground font-semibold">
                          {provider.companyName?.charAt(0) || "P"}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground text-sm">
                        {provider.companyName}
                      </p>
                      {provider.phone ? (
                        <a
                          href={`tel:${provider.phone}`}
                          className="mt-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          <Phone className="size-3" />
                          {provider.phone}
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <Button asChild size="sm" className="w-full gap-1.5">
                      <Link href={customerPaths.messages}>
                        <MessageSquare className="size-3.5" />
                        Message provider
                      </Link>
                    </Button>

                    {websiteUrl ? (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="w-full gap-1.5 text-xs"
                      >
                        <a
                          href={websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Globe className="size-3.5" />
                          Company website
                          <ExternalLink className="size-3" />
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Order Actions (Sign-off, Cancel, Dispute) */}
              <CustomerOrderActions
                orderId={activeOrder.id}
                status={activeOrder.status}
                fixedOrder={activeOrder.orderType !== "pro_service"}
                proJob={activeOrder.orderType === "pro_service"}
                proJobInvoiceId={activeOrder.orderType === "pro_service" ? activeOrder.invoiceId ?? null : null}
                invoice={activeOrder.orderInvoice ?? null}
                cancellationRequest={activeOrder.cancellationRequest ?? null}
                onDone={() => void dispatch(fetchCustomerOrderById(orderId))}
              />
            </aside>
          </div>
        </div>
      </PortalPage>

      {/* FULLSCREEN PHOTO LIGHTBOX MODAL */}
      {lightboxIndex !== null && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xs p-4"
              role="dialog"
              aria-modal="true"
              aria-label="Image Preview"
              onClick={() => setLightboxIndex(null)}
            >
              {/* Top bar */}
              <div
                className="absolute top-4 inset-x-4 flex items-center justify-between z-10"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
                  {lightboxIndex + 1} of {allImages.length}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="rounded-full bg-black/60 p-2 text-white hover:bg-black/80 transition-colors"
                  aria-label="Close image preview"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Navigation buttons */}
              {allImages.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIndex((prev) =>
                        prev !== null
                          ? (prev - 1 + allImages.length) % allImages.length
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
                      setLightboxIndex((prev) =>
                        prev !== null ? (prev + 1) % allImages.length : 0,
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
                  src={allImages[lightboxIndex]}
                  alt={`Order preview ${lightboxIndex + 1}`}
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

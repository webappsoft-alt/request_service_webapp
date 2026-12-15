"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarPlus,
  FileText,
  Home,
  MessageCircle,
  Phone,
  Star,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { StatusPill } from "@/components/portal/status-pill";
import { Button } from "@/components/ui/button";
import { customerPaths } from "@/lib/customer-paths";
import { formatOrderMoney, formatOrderTime, formatOrderWindow, orderServiceTitle } from "@/lib/orders/order-display";
import { formatOrderStatus } from "@/lib/orders/order-status";
import {
  VISIT_STEPS,
  isActiveVisit,
  isCancelledVisit,
  isCompletedVisit,
  visitStepIndex,
} from "@/lib/orders/customer-visits";
import type { CustomerOrderListItem } from "@/lib/types/order-booking";
import { cn } from "@/lib/utils";

/** Shown status (follows the invoice: Invoiced / Paid) → pill tone. */
export function visitTone(order: CustomerOrderListItem) {
  if (isCancelledVisit(order) || String(order.status).toUpperCase() === "DISPUTED") return "danger" as const;
  if (isCompletedVisit(order)) return "success" as const;
  if (isActiveVisit(order)) return "warning" as const;
  return "primary" as const;
}

export function VisitStatusPill({ order }: { order: CustomerOrderListItem }) {
  return <StatusPill label={formatOrderStatus(order.displayStatus || order.status)} tone={visitTone(order)} />;
}

/** The customer's own rating, 1–5 stars. */
export function VisitStars({ value }: { value: number }) {
  return (
    <span role="img" className="inline-flex items-center gap-0.5 align-middle" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn("size-3.5", n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30")}
          aria-hidden
        />
      ))}
    </span>
  );
}

/** Booked → Confirmed → On the way → Arrived & working → Done. */
export function VisitSteps({ order, className }: { order: CustomerOrderListItem; className?: string }) {
  const current = visitStepIndex(order);
  if (current < 0) return null;
  return (
    <ol className={cn("grid grid-cols-5 gap-1.5", className)} aria-label="Visit progress">
      {VISIT_STEPS.map((label, index) => {
        const done = index < current || current === VISIT_STEPS.length - 1;
        const now = index === current && !done;
        return (
          <li key={label} className="flex min-w-0 flex-col gap-1.5" aria-current={now ? "step" : undefined}>
            <span
              className={cn(
                "h-1.5 rounded-full",
                done ? "bg-primary" : now ? "bg-primary/60" : "bg-muted",
              )}
              aria-hidden
            />
            <span
              className={cn(
                "truncate text-[11px] leading-tight",
                now ? "font-semibold text-foreground" : done ? "text-foreground/70" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** "On the way" text: the arrival estimate saved when the pro left (not live tracking). */
function arrivalLine(order: CustomerOrderListItem) {
  const s = String(order.status).toUpperCase();
  if (s === "IN_TRANSIT") {
    return order.estimatedArrival
      ? `On the way · estimated arrival around ${formatOrderTime(order.estimatedArrival)}`
      : "On the way to you";
  }
  if (s === "ARRIVED") return order.arrivedAt ? `Arrived at ${formatOrderTime(order.arrivedAt)}` : "Your pro has arrived";
  if (s === "IN_PROGRESS" || s === "CHANGE_ORDER_PENDING") return "Work in progress";
  return order.booking?.startTime ? formatOrderWindow(order.booking.startTime, order.booking.endTime) : "Not scheduled yet";
}

/**
 * The visit happening now (or the next one): service, pro, arrival estimate, progress steps and
 * contact actions. Phone comes from the pro's profile; nothing is hardcoded.
 */
export function VisitTrackerCard({
  order,
  heading,
  className,
}: {
  order: CustomerOrderListItem;
  heading?: string;
  className?: string;
}) {
  const active = isActiveVisit(order);
  const phone = order.provider?.phone?.trim();
  return (
    <section
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs",
        active ? "border-primary/30" : "border-input",
        className,
      )}
      data-testid="visit-tracker"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-primary uppercase">
            {active ? (
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/50 [animation-duration:2s]" />
                <span className="relative inline-flex size-2 rounded-full bg-primary" />
              </span>
            ) : null}
            {heading || (active ? "Happening now" : "Next visit")}
          </p>
          <h2 className="mt-1 truncate text-base font-semibold text-foreground">{orderServiceTitle(order)}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {order.provider?.companyName || "Your pro"} · {order.orderNumber || order.id.slice(0, 8)}
          </p>
        </div>
        <VisitStatusPill order={order} />
      </div>

      <div className="mx-4 mt-3 flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm sm:mx-5">
        <Truck className="size-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 font-medium text-foreground">{arrivalLine(order)}</span>
      </div>
      {String(order.status).toUpperCase() === "IN_TRANSIT" && order.estimatedArrival ? (
        <p className="mx-4 mt-1 text-[11px] text-muted-foreground sm:mx-5">
          Estimate set when your pro left — not live tracking.
        </p>
      ) : null}

      <VisitSteps order={order} className="px-4 pt-4 sm:px-5" />

      {/* mt-auto: the buttons stay at the bottom when the card is stretched to match its neighbour. */}
      <div className="mt-auto pt-4">
        <div className="flex flex-wrap gap-2 border-t border-input px-4 py-3 sm:px-5">
          <Button asChild size="sm">
            <Link href={customerPaths.order(order.id)}>
              View visit <ArrowRight className="size-3.5" />
            </Link>
          </Button>
          {phone ? (
            <Button asChild size="sm" variant="outline">
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                <Phone className="size-3.5" /> Call
              </a>
            </Button>
          ) : null}
          <Button asChild size="sm" variant="outline">
            <Link href={customerPaths.messages}>
              <MessageCircle className="size-3.5" /> Message
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/** Calendar-style date block ("JAN / 08"); a dash when not scheduled. */
export function VisitDateBlock({ value }: { value: string | null | undefined }) {
  const date = value ? new Date(value) : null;
  const valid = date && !Number.isNaN(date.getTime());
  return (
    <span className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-input bg-muted/40 py-1.5 leading-none">
      <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        {valid ? new Intl.DateTimeFormat("en-US", { month: "short" }).format(date) : "TBD"}
      </span>
      <span className="mt-1 text-lg font-semibold tabular-nums text-foreground">{valid ? date.getDate() : "—"}</span>
    </span>
  );
}

/** One visit in a list: date, service, pro + time, status and amount (compact: no amount, status under the title). */
export function VisitRow({
  order,
  dateValue,
  compact = false,
}: {
  order: CustomerOrderListItem;
  dateValue?: string | null;
  compact?: boolean;
}) {
  const start = order.booking?.startTime;
  return (
    <Link
      href={customerPaths.order(order.id)}
      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 sm:px-5"
      data-testid="visit-row"
    >
      <VisitDateBlock value={dateValue === undefined ? start : dateValue} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{orderServiceTitle(order)}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {order.provider?.companyName || "Your pro"}
          {start ? ` · ${formatOrderWindow(start, order.booking?.endTime)}` : " · Time to be confirmed"}
        </span>
        {compact ? (
          <span className="mt-1 block">
            <VisitStatusPill order={order} />
          </span>
        ) : null}
      </span>
      {compact ? null : (
        <>
          <span className="hidden shrink-0 text-sm font-semibold tabular-nums sm:block">
            {formatOrderMoney(order.pricing.totalAmount, order.pricing.currency)}
          </span>
          <VisitStatusPill order={order} />
        </>
      )}
      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

type QuickAction = { label: string; href: string; icon: LucideIcon; note?: string };

/** Dashboard shortcuts to existing pages only. */
export function CustomerQuickActions({ payHref, dueCount }: { payHref: string; dueCount: number }) {
  const actions: QuickAction[] = [
    { label: "Book", href: "/services", icon: CalendarPlus, note: "A fixed-price service" },
    { label: "Pay", href: payHref, icon: Wallet, note: dueCount ? `${dueCount} to pay` : "Bills & receipts" },
    { label: "Quotes", href: customerPaths.estimates, icon: FileText, note: "Review estimates" },
    { label: "Home", href: customerPaths.site, icon: Home, note: "Back to the site" },
  ];
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2 sm:gap-3">
      {actions.map(({ label, href, icon: Icon, note }) => (
        <Link
          key={label}
          href={href}
          className="group flex flex-col items-center gap-1.5 rounded-xl border border-input bg-card px-2 py-3 text-center shadow-xs transition hover:-translate-y-px hover:border-primary/30 hover:shadow-sm sm:flex-row sm:gap-3 sm:px-4 sm:text-left"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">{label}</span>
            {note ? <span className="hidden truncate text-xs text-muted-foreground sm:block">{note}</span> : null}
          </span>
        </Link>
      ))}
    </nav>
  );
}

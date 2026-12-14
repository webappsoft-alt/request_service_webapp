"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarPlus, Receipt, Star } from "lucide-react";
import {
  CustomerDocumentsPanel,
  CustomerWarrantyPanel,
} from "@/components/account/customer-history-panels";
import { PAGE_SIZE, useCustomerVisitPage } from "@/components/account/use-customer-orders";
import { VisitStatusPill } from "@/components/account/customer-visit-ui";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import { CenteredSpinner } from "@/components/ui/spinner";
import { customerPaths } from "@/lib/customer-paths";
import { canOptimizeImage } from "@/lib/image-hosts";
import {
  formatOrderDate,
  formatOrderMoney,
  orderServiceTitle,
} from "@/lib/orders/order-display";
import {
  bookAgainHref,
  visitCategory,
  visitDate,
} from "@/lib/orders/customer-visits";
import type { CustomerOrderListItem } from "@/lib/types/order-booking";
import { cn } from "@/lib/utils";

const ALL = "all";

function Stars({ value }: { value: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${value} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "size-3.5",
            n <= value
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/30",
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}

/** One finished job: what was done, photos, rating, invoice, book again. */
function HistoryCard({ order }: { order: CustomerOrderListItem }) {
  const date = visitDate(order);
  const photos = order.photos || [];
  return (
    <article
      className="rounded-xl border border-input bg-card p-4 shadow-xs sm:p-5"
      data-testid="history-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {date ? formatOrderDate(date) : "Date not set"} ·{" "}
            {visitCategory(order)}
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-foreground">
            {orderServiceTitle(order)}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {order.provider?.companyName || "Your pro"} ·{" "}
            {order.orderNumber || order.id.slice(0, 8)} ·{" "}
            <span className="tabular-nums">
              {formatOrderMoney(
                order.pricing.totalAmount,
                order.pricing.currency,
              )}
            </span>
          </p>
        </div>
        <VisitStatusPill order={order} />
      </div>

      {photos.length ? (
        <ul
          className="mt-3 flex gap-2 overflow-x-auto pb-1"
          aria-label="Photos from the visit"
        >
          {photos.slice(0, 6).map((url, index) => (
            <li
              key={url}
              className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-input bg-muted"
            >
              <Link
                href={customerPaths.order(order.id)}
                aria-label={`Photo ${index + 1} of ${photos.length}`}
              >
                <Image
                  src={url}
                  alt=""
                  fill
                  sizes="80px"
                  className="object-cover"
                  unoptimized={!canOptimizeImage(url)}
                />
              </Link>
            </li>
          ))}
          {photos.length > 6 ? (
            <li className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-input text-xs text-muted-foreground">
              +{photos.length - 6}
            </li>
          ) : null}
        </ul>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-input pt-3">
        <Button asChild size="sm" variant="outline">
          <Link href={customerPaths.order(order.id)}>View details</Link>
        </Button>
        {order.invoiceId ? (
          <Button asChild size="sm" variant="outline">
            <Link href={customerPaths.invoice(order.invoiceId)}>
              <Receipt className="size-3.5" /> Invoice
            </Link>
          </Button>
        ) : null}
        <Button asChild size="sm" variant="outline">
          <Link href={bookAgainHref(order)}>
            <CalendarPlus className="size-3.5" /> Book again
          </Link>
        </Button>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {order.rating ? (
            <>
              You rated <Stars value={order.rating} />
            </>
          ) : (
            <Link
              href={customerPaths.order(order.id)}
              className="font-medium text-primary hover:underline"
            >
              Rate or report a problem
            </Link>
          )}
        </span>
      </div>
    </article>
  );
}

/**
 * Service history: completed orders and jobs (newest first) with a service filter and a year
 * filter. Photos and ratings show where the order has them (fixed-price services).
 */
export function CustomerServiceHistoryView() {
  const [category, setCategory] = useState(ALL);
  const [year, setYear] = useState(ALL);
  const [page, setPage] = useState(1);
  // One page of 10 finished jobs per request; the server filters by service and year.
  const { data, loading, error } = useCustomerVisitPage("completed", page, { category, year });
  const pageOrders = data?.orders || [];
  const completedCount = data?.counts.completed ?? 0;
  const categories = data?.categories || [];
  const years = data?.years || [];
  const firstYear = years[years.length - 1];
  const total = data?.pagination.totalDocs || 0;
  if (data && !loading && page > 1 && page > data.pagination.totalPages) setPage(data.pagination.totalPages);

  return (
    <PortalPage
      eyebrow="Services"
      title="Service history"
      description={
        completedCount
          ? `${completedCount} completed job${completedCount === 1 ? "" : "s"}${firstYear ? ` since ${firstYear}` : ""} · reports, photos and invoices in one place`
          : "Completed jobs, photos and invoices in one place."
      }
    >
      {/* Phase 2: documents and warranties sit beside the job list. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0">
          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          ) : !data ? (
            <CenteredSpinner
              label="Loading service history…"
              className="min-h-64"
            />
          ) : !completedCount ? (
            <div className="rounded-xl border border-dashed border-input bg-card px-6 py-10 text-center">
              <p className="text-sm font-medium text-foreground">
                No completed jobs yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                When a pro finishes a job, it shows up here with photos and the
                invoice.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href={customerPaths.appointments}>See appointments</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {[ALL, ...categories].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setCategory(value);
                      setPage(1);
                    }}
                    aria-pressed={category === value}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                      category === value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card text-foreground hover:border-primary/40",
                    )}
                  >
                    {value === ALL ? "All" : value}
                  </button>
                ))}
                {years.length > 1 ? (
                  <OptionSelect
                    size="sm"
                    className="w-32"
                    aria-label="Filter by year"
                    value={year}
                    onValueChange={(value) => {
                      setYear(value || ALL);
                      setPage(1);
                    }}
                    options={[
                      { value: ALL, label: "All years" },
                      ...years.map((value) => ({ value, label: value })),
                    ]}
                  />
                ) : null}
              </div>

              {pageOrders.length ? (
                <div aria-busy={loading} className={cn("space-y-4 transition-opacity", loading && "opacity-60")}>
                  {pageOrders.map((order) => (
                    <HistoryCard key={order.id} order={order} />
                  ))}
                  <PortalPagination
                    page={page}
                    pageSize={PAGE_SIZE}
                    total={total}
                    totalPages={data.pagination.totalPages}
                    onPageChange={(next) => {
                      setPage(next);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    itemName="jobs"
                  />
                </div>
              ) : loading ? (
                <CenteredSpinner label="Loading service history…" className="min-h-40" />
              ) : (
                <p className="rounded-xl border border-dashed border-input bg-card px-6 py-8 text-center text-sm text-muted-foreground">
                  No completed jobs match these filters.
                </p>
              )}
            </div>
          )}
        </div>
        <aside className="space-y-4">
          <CustomerDocumentsPanel />
          <CustomerWarrantyPanel />
        </aside>
      </div>
    </PortalPage>
  );
}

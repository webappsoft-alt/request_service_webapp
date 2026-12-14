"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, ClipboardList, FilePlus2, History } from "lucide-react";
import { PAGE_SIZE, useCustomerVisitPage } from "@/components/account/use-customer-orders";
import { VisitRow, VisitTrackerCard } from "@/components/account/customer-visit-ui";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { customerPaths } from "@/lib/customer-paths";
import { visitDate } from "@/lib/orders/customer-visits";
import { cn } from "@/lib/utils";

type Tab = "upcoming" | "past";

/**
 * Appointments: the customer's orders as visits — Upcoming (booked or happening now, with the
 * progress tracker) and Past. Cancel / rate / report a problem stay on the order page.
 */
export function CustomerAppointmentsView() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const [page, setPage] = useState(1);
  // One page of 10 per request (the server groups and sorts); a page already seen shows at once.
  const { data, loading, error } = useCustomerVisitPage(tab, page);
  const list = data?.orders || [];
  const featured = tab === "upcoming" ? data?.featured || null : null;
  const total = data?.pagination.totalDocs || 0;
  // Tab counts stay on screen while another tab loads.
  const [counts, setCounts] = useState(data?.counts);
  if (data && data.counts !== counts) setCounts(data.counts);
  // A removed visit can leave the last page empty: step back to the new last page.
  if (data && !loading && page > 1 && page > data.pagination.totalPages) setPage(data.pagination.totalPages);

  return (
    <PortalPage
      eyebrow="Services"
      title="Appointments"
      description="Your booked visits, what's happening now, and past appointments."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/services">
              <CalendarPlus className="size-3.5" /> Book a service
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={customerPaths.estimateRequest}>
              <FilePlus2 className="size-3.5" /> Request a quote
            </Link>
          </Button>
        </div>
      }
    >
      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">
            <div role="tablist" aria-label="Appointments" className="inline-flex rounded-lg border border-input bg-muted/40 p-1">
              {(
                [
                  ["upcoming", counts ? `Upcoming (${counts.upcoming})` : "Upcoming"],
                  ["past", counts ? `Past (${counts.past})` : "Past"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => {
                    setTab(value);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    tab === value ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "upcoming" && featured ? <VisitTrackerCard order={featured} /> : null}

            {!data ? (
              <CenteredSpinner label="Loading appointments…" className="min-h-64" />
            ) : list.length ? (
              <section
                aria-busy={loading}
                className={cn("overflow-hidden rounded-xl border border-input bg-card shadow-xs transition-opacity", loading && "opacity-60")}
              >
                <h2 className="border-b border-input px-4 py-3 text-sm font-semibold sm:px-5">
                  {tab === "upcoming" ? "Also booked" : "Past appointments"}
                </h2>
                <ul className="divide-y divide-input">
                  {list.map((order) => (
                    <li key={order.id}>
                      <VisitRow order={order} dateValue={tab === "past" ? visitDate(order) : undefined} />
                    </li>
                  ))}
                </ul>
                <PortalPagination
                  className="px-4 pb-3 sm:px-5"
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={total}
                  totalPages={data.pagination.totalPages}
                  onPageChange={setPage}
                  itemName="appointments"
                />
              </section>
            ) : tab === "upcoming" && featured ? null : (
              <div className="rounded-xl border border-dashed border-input bg-card px-6 py-10 text-center">
                <p className="text-sm font-medium text-foreground">
                  {tab === "upcoming" ? "No upcoming appointments" : "No past appointments yet"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tab === "upcoming"
                    ? "Book a fixed-price service or request a quote to get a visit on the calendar."
                    : "Finished and cancelled visits will show up here."}
                </p>
              </div>
            )}
          </div>

          <aside className="space-y-4">
            <section className="rounded-xl border border-input bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-sm font-semibold">Book a service</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Pick a fixed-price service with an open time slot, or describe a bigger job and get quotes.
              </p>
              <div className="mt-3 grid gap-2">
                <Button asChild className="justify-start">
                  <Link href="/services">
                    <CalendarPlus className="size-4" /> Fixed-price services
                  </Link>
                </Button>
                <Button asChild variant="outline" className="justify-start">
                  <Link href={customerPaths.estimateRequest}>
                    <FilePlus2 className="size-4" /> Request a quote
                  </Link>
                </Button>
              </div>
            </section>
            <section className="rounded-xl border border-input bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-sm font-semibold">Need to change a visit?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Open the visit to cancel it, rate your pro or report a problem. You can also message your pro.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={customerPaths.orders}>
                    <ClipboardList className="size-3.5" /> All orders
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={customerPaths.history}>
                    <History className="size-3.5" /> Service history
                  </Link>
                </Button>
              </div>
            </section>
          </aside>
        </div>
      )}
    </PortalPage>
  );
}

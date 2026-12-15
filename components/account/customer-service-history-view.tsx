"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Eye, FileText, Receipt, ShieldCheck } from "lucide-react";
import {
  CustomerDocumentsPanel,
  CustomerWarrantyPanel,
} from "@/components/account/customer-history-panels";
import { PAGE_SIZE, useCustomerVisitPage } from "@/components/account/use-customer-orders";
import { VisitStars, VisitStatusPill } from "@/components/account/customer-visit-ui";
import { PortalDataTable, type PortalTableColumn } from "@/components/portal/portal-data-table";
import { PortalPage } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import { CenteredSpinner } from "@/components/ui/spinner";
import { customerPaths } from "@/lib/customer-paths";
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
import { formatOrderStatus } from "@/lib/orders/order-status";
import type { CustomerOrderListItem } from "@/lib/types/order-booking";

const ALL = "all";

const jobDate = (order: CustomerOrderListItem) => {
  const date = visitDate(order);
  return date ? formatOrderDate(date) : "Not set";
};
const jobTotal = (order: CustomerOrderListItem) => formatOrderMoney(order.pricing.totalAmount, order.pricing.currency);
const jobNumber = (order: CustomerOrderListItem) => order.orderNumber || order.id.slice(0, 8);

const COLUMNS: PortalTableColumn<CustomerOrderListItem>[] = [
  {
    id: "job",
    header: "Job",
    exportValue: (row) => `${jobNumber(row)} ${orderServiceTitle(row)}`,
    cell: (row) => {
      const photos = row.photos?.length || 0;
      return (
        <div className="min-w-0">
          <Link
            href={customerPaths.historyJob(row.id)}
            className="block max-w-80 truncate font-medium text-primary hover:underline"
          >
            {orderServiceTitle(row)}
          </Link>
          <p className="text-xs text-muted-foreground">
            {jobNumber(row)}
            {photos ? ` · ${photos} photo${photos === 1 ? "" : "s"}` : ""}
          </p>
        </div>
      );
    },
  },
  {
    id: "provider",
    header: "Professional",
    exportValue: (row) => row.provider?.companyName || "",
    cell: (row) => row.provider?.companyName || "Your pro",
  },
  {
    id: "service",
    header: "Service",
    exportValue: visitCategory,
    cell: (row) => <span className="text-muted-foreground">{visitCategory(row)}</span>,
  },
  {
    id: "date",
    header: "Date",
    exportValue: jobDate,
    cell: (row) => <span className="text-muted-foreground">{jobDate(row)}</span>,
  },
  {
    id: "status",
    header: "Status",
    exportValue: (row) => formatOrderStatus(row.displayStatus || row.status),
    cell: (row) => <VisitStatusPill order={row} />,
  },
  {
    id: "rating",
    header: "Your rating",
    exportValue: (row) => (row.rating ? String(row.rating) : ""),
    cell: (row) => (row.rating ? <VisitStars value={row.rating} /> : <span className="text-xs text-muted-foreground">Not rated</span>),
  },
  {
    id: "total",
    header: "Total",
    className: "text-right",
    exportValue: jobTotal,
    cell: (row) => <span className="font-semibold tabular-nums text-foreground">{jobTotal(row)}</span>,
  },
];

/**
 * Service history: completed orders and jobs (newest first) in a table. Search, service, year and
 * pages are all done by the API; a row opens the full job page. Documents and warranties open from
 * the header buttons.
 */
export function CustomerServiceHistoryView() {
  const [category, setCategory] = useState(ALL);
  const [year, setYear] = useState(ALL);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<"documents" | "warranties" | null>(null);

  // Search hits the API once the customer stops typing.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      if (next === search) return;
      setSearch(next);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search, searchInput]);

  // One page of 10 finished jobs per request.
  const { data, loading, error } = useCustomerVisitPage("completed", page, { category, year, search });
  // The API counts and lists filter options within the search, so the heading and the dropdowns
  // keep the values from the last list without a search.
  const [overview, setOverview] = useState(data);
  if (data && !loading && !search && data !== overview) setOverview(data);
  const completedCount = overview?.counts.completed ?? 0;
  const categories = overview?.categories || [];
  const years = overview?.years || [];
  const firstYear = years[years.length - 1];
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
      actions={
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setPanel("documents")}>
            <FileText className="size-3.5" /> Documents
          </Button>
          <Button type="button" size="sm" onClick={() => setPanel("warranties")}>
            <ShieldCheck className="size-3.5" /> Warranties
          </Button>
        </div>
      }
    >
      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>
      ) : null}
      {!data ? (
        error ? null : <CenteredSpinner label="Loading service history…" className="min-h-64" />
      ) : !completedCount ? (
        <div className="rounded-xl border border-dashed border-input bg-card px-6 py-10 text-center">
          <p className="text-sm font-medium text-foreground">No completed jobs yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            When a pro finishes a job, it shows up here with photos and the invoice.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href={customerPaths.appointments}>See appointments</Link>
          </Button>
        </div>
      ) : (
        <PortalDataTable
          filename="service-history"
          countLabel="Jobs"
          searchPlaceholder="Search job, number or pro…"
          loading={loading && !error}
          serverPagination={{
            page,
            pageSize: PAGE_SIZE,
            total: data.pagination.totalDocs,
            totalPages: data.pagination.totalPages,
            onPageChange: setPage,
            search: searchInput,
            onSearchChange: setSearchInput,
          }}
          toolbar={
            <>
              <OptionSelect
                size="sm"
                className="min-w-0 bg-card text-xs data-[size=sm]:h-8 sm:w-44"
                aria-label="Filter by service"
                value={category}
                onValueChange={(value) => {
                  setCategory(value || ALL);
                  setPage(1);
                }}
                options={[{ value: ALL, label: "All services" }, ...categories.map((value) => ({ value, label: value }))]}
              />
              {years.length > 1 ? (
                <OptionSelect
                  size="sm"
                  className="min-w-0 bg-card text-xs data-[size=sm]:h-8 sm:w-28"
                  aria-label="Filter by year"
                  value={year}
                  onValueChange={(value) => {
                    setYear(value || ALL);
                    setPage(1);
                  }}
                  options={[{ value: ALL, label: "All years" }, ...years.map((value) => ({ value, label: value }))]}
                />
              ) : null}
            </>
          }
        rows={data.orders}
        rowKey={(row) => row.id}
        rowHref={(row) => customerPaths.historyJob(row.id)}
        empty="No completed jobs match your search or filters."
        columns={COLUMNS}
        actions={(row) => [
          {
            label: "View details",
            href: customerPaths.historyJob(row.id),
            icon: <Eye className="size-3.5" />,
            quick: true,
          },
          ...(row.invoiceId
            ? [{ label: "View invoice", href: customerPaths.invoice(row.invoiceId), icon: <Receipt className="size-3.5" /> }]
            : []),
          { label: "Book again", href: bookAgainHref(row), icon: <CalendarPlus className="size-3.5" /> },
        ]}
        />
      )}
      {panel === "documents" ? <CustomerDocumentsPanel onClose={() => setPanel(null)} /> : null}
      {panel === "warranties" ? <CustomerWarrantyPanel onClose={() => setPanel(null)} /> : null}
    </PortalPage>
  );
}

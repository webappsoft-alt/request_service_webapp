"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  archiveRowAction,
  ConfirmArchiveDialog,
} from "@/components/portal/archive-control";
import {
  CreateJobDialog,
} from "@/components/portal/create-work-dialogs";
import { buildEstimateSnapshot } from "@/components/portal/share-estimate-panel";
import {
  shareTokenFor,
  shareUrlFor,
  useEstimateShare,
} from "@/components/portal/use-estimate-share";
import { showApiErrorToast } from "@/components/api/apiFuntions";
import { FilterTabs } from "@/components/portal/filter-tabs";
import { DeleteConfirmDialog } from "@/components/portal/delete-confirm-dialog";
import { ApplyPaymentDialog } from "@/components/portal/invoice-file";
import { invoiceBoardColumns } from "@/components/portal/invoice-columns";
import { jobBoardColumns } from "@/components/portal/job-columns";
import { paymentBoardColumns } from "@/components/portal/payment-columns";
import { askBeforeInvoice } from "@/components/portal/home-entries/before-invoice";
import { PortalDataTable } from "@/components/portal/portal-data-table";
import { PortalPage } from "@/components/portal/portal-page";
import { StatusPill } from "@/components/portal/status-pill";
import { useCrmApiData } from "@/components/portal/use-crm-api-data";
import { useCrmDirectory } from "@/components/portal/use-crm-directory";
import { usePortalCrew } from "@/components/portal/use-portal-crew";
import { usePortalRecords } from "@/components/portal/use-portal-records";
import { setPortalInboxCleared } from "@/components/portal/portal-inbox-clears";
import { usePortalWorkspace } from "@/components/portal/use-portal-workspace";
import { canStartJobNow } from "@/lib/portal-schedule-sync";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchProviderWallet } from "@/store/providerWalletSlice";
import { getPendingRequestsByJob } from "@/lib/api/contractor-portal-client";
import { JobNotCompleteDialog, jobCompletionBlockers, type CompletionBlocker } from "@/components/portal/job-not-complete-dialog";
import { selectAuth, selectAuthUser } from "@/store/authSlice";
import {
  clearEstimatesError,
  estimatesPageCacheKey,
  fetchEstimates,
  invalidateEstimatesCache,
  patchEstimateLocally,
  removeEstimateLocally,
  setEstimatesPage,
  setEstimatesSearch,
  setEstimatesStatus,
} from "@/store/estimatesSlice";
import {
  clearJobsError,
  convertJobToInvoiceRecord,
  deleteJobRecord,
  fetchJobs,
  invalidateJobsCache,
  JOBS_DEFAULT_LIMIT,
  jobsCacheKey,
  patchJobArchive,
  patchJobStatus,
  setJobsListFilter,
  setJobsPage,
  setJobsSearch,
} from "@/store/jobsSlice";
import {
  clearInvoicesError,
  deleteInvoiceRecord,
  fetchInvoices,
  INVOICES_DEFAULT_LIMIT,
  invoicesCacheKey,
  patchInvoiceArchive,
  patchInvoiceStatus,
  sendInvoiceRecord,
  setInvoicesListFilter,
  setInvoicesPage,
  setInvoicesSearch,
} from "@/store/invoicesSlice";
import {
  clearPaymentsError,
  fetchPayments,
  invalidatePaymentsCache,
  PAYMENTS_DEFAULT_LIMIT,
  paymentsCacheKey,
  patchPaymentArchive,
  reviewPaymentThunk,
  setPaymentsListFilter,
  setPaymentsPage,
  setPaymentsSearch,
  upsertPaymentItem,
} from "@/store/paymentsSlice";
import {
  convertEstimateToJob,
  deleteEstimate,
  queryEstimates,
  queryInvoices,
  resolveCrmObjectId,
  shareEstimate,
  updateEstimateStatus,
} from "@/lib/api/crm-client";
import { crmCustomerName } from "@/lib/data/crm-people";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ESTIMATE_STATUS_FILTERS,
  estimateCanShare,
  estimateCustomerName,
  estimateDisplayName,
  estimateStatusLabel,
  estimateStatusTone,
  getPortalCustomerName,
  INVOICE_BOARD_FILTERS,
  invoiceMatchesBoardFilter,
  JOB_STATUS_FILTERS,
  PAYMENT_BOARD_FILTERS,
  paymentMatchesBoardFilter,
  paymentNumber,
  withArchiveFilter,
} from "@/lib/data/portal";
import { defaultAddressFirst } from "@/components/portal/location-cell";
import { formatDate, formatMoney } from "@/lib/format";
import type { Estimate, Invoice, Job } from "@/lib/types";

type EstimateRow = Estimate & { customerName: string };

export function EstimatesView() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const user = useAppSelector(selectAuthUser);
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status") ?? "";
  const { session, provider, requests } = usePortalWorkspace();
  // Customer names for the rows on screen (looked up by id, not a big customer page).
  const estimatesRows = useAppSelector((state) => state.estimates?.items);
  const { customers } = useCrmDirectory({ customerIds: estimatesRows?.map((row) => row.customerId) });
  const records = usePortalRecords();
  const share = useEstimateShare();
  const [actionLoading, setActionLoading] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<EstimateRow | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [changesRequestedCount, setChangesRequestedCount] = useState(0);
  // Controlled search input — updated immediately on keypress
  const [searchInput, setSearchInput] = useState("");
  // Debounce timer ref
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstMountRef = useRef(true);
  const prevQueryRef = useRef({ page: 1, search: "", status: "", limit: 10 });

  // Opening Estimates clears the badge locally and acks via provider:inbox-ack.
  useEffect(() => {
    setPortalInboxCleared("estimates", true);
    window.dispatchEvent(
      new CustomEvent("rs-realtime", {
        detail: { type: "ESTIMATES_TAB_OPENED" },
      }),
    );
  }, []);

  const useApi =
    auth.hydrated &&
    Boolean(auth.token) &&
    (user?.role === "provider" || auth.role === "provider");

  const slice = useAppSelector((state) => state.estimates);
  const { items, page, limit, total, totalPages, search, loading, error } =
    slice ?? {
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
      search: "",
      loading: true,
      error: null,
    };
  const customerId = slice?.customerId;
  const pagesCache = slice?.pagesCache ?? {};
  const cacheKey = estimatesPageCacheKey(
    search,
    statusParam,
    customerId,
    page,
    limit,
  );

  // Keep Changes requested tab badge in sync (independent of active filter).
  useEffect(() => {
    if (!useApi) {
      setChangesRequestedCount(0);
      return;
    }
    if (statusParam === "changes_requested") {
      setChangesRequestedCount(Math.max(0, Number(total) || 0));
      return;
    }
    // Recount once each list load finishes, not also when it starts.
    if (loading) return;
    let cancelled = false;
    void (async () => {
      try {
        const result = await queryEstimates({
          status: "changes_requested",
          page: 1,
          limit: 1,
          silent: true,
          force: true,
        });
        if (!cancelled) {
          setChangesRequestedCount(Math.max(0, Number(result.total) || 0));
        }
      } catch {
        if (!cancelled) setChangesRequestedCount(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [useApi, statusParam, total, loading]);

  const allRequests = useMemo(
    () => records.mergeRequests(requests),
    [records, requests],
  );

  // Sync the visible input from Redux when navigating back to a cached query
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Keep slice status aligned with the URL filter (same as Leads status sync).
  useEffect(() => {
    if (!useApi) return;
    if ((slice?.status ?? "") !== statusParam) {
      dispatch(setEstimatesStatus(statusParam));
    }
  }, [dispatch, useApi, statusParam, slice?.status]);

  const refreshEstimates = useCallback(
    async (options?: { showLoading?: boolean }) => {
      const showLoading = options?.showLoading ?? true;
      if (showLoading) setActionLoading(true);
      try {
        await dispatch(
          fetchEstimates({
            search,
            status: statusParam,
            force: true,
          }),
        ).unwrap();
      } catch (err) {
        toast.error(
          typeof err === "string"
            ? err
            : err instanceof Error
              ? err.message
              : "Could not load estimates.",
        );
      } finally {
        setActionLoading(false);
      }
    },
    [dispatch, search, statusParam, setActionLoading],
  );

  // Cache-aware refresh: silent when returning with data; loading on first visit /
  // empty cache / search-filter-page changes (Leads pattern).
  useEffect(() => {
    if (!useApi) return;
    const prev = prevQueryRef.current;
    const queryChanged =
      !isFirstMountRef.current &&
      (prev.page !== page ||
        prev.search !== search ||
        prev.status !== statusParam ||
        prev.limit !== limit);
    prevQueryRef.current = { page, search, status: statusParam, limit };

    const cached = pagesCache[cacheKey];
    const hasData =
      (Array.isArray(cached) && cached.length > 0) || items.length > 0;
    const showLoading = queryChanged || !hasData;

    if (isFirstMountRef.current) isFirstMountRef.current = false;

    void refreshEstimates({ showLoading });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when query identity changes
  }, [page, limit, statusParam, search, cacheKey, refreshEstimates, useApi]);

  // Debounced search: dispatches to slice (thunk checks pagesCache — no redundant API hits)
  function handleSearchChange(value: string) {
    setSearchInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const next = value.trim();
      const nextKey = estimatesPageCacheKey(
        next,
        statusParam,
        customerId,
        1,
        limit,
      );
      const hasCache = Boolean(pagesCache[nextKey]?.length);
      if (!hasCache) setActionLoading(true);
      dispatch(setEstimatesSearch(next));
    }, 400);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return;
    const nextKey = estimatesPageCacheKey(
      search,
      statusParam,
      customerId,
      nextPage,
      limit,
    );
    const hasCache = Boolean(pagesCache[nextKey]?.length);
    if (!hasCache) setActionLoading(true);
    dispatch(setEstimatesPage(nextPage));
  }

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  /** Reuse Estimate→Job + Job→Invoice APIs (same as estimate detail). */
  async function handleConvertEstimateToInvoice(row: EstimateRow) {
    if (convertingId) return;
    setConvertingId(row.id);
    try {
      let jobId = resolveCrmObjectId(row.jobId) || row.jobId?.trim() || "";

      if (!jobId) {
        if (!useApi) {
          toast.error("Sign in as a Pro to convert estimates.");
          return;
        }
        const created = await convertEstimateToJob(row.id, {
          title: row.title,
          items: row.items,
          siteVisit: row.siteVisit,
        });
        if (!created?.id) {
          throw new Error("The CRM did not return the new job.");
        }
        jobId = created.id;
        dispatch(
          patchEstimateLocally({
            id: row.id,
            patch: {
              status: "converted_to_job",
              jobId: created.id,
            },
          }),
        );
        records.linkRecords("estimate", row.id, created.id);
        records.cacheJob(created);
      }

      if (!(await askBeforeInvoice({ jobId }, "convert"))) return;
      const { invoice } = await dispatch(
        convertJobToInvoiceRecord(jobId),
      ).unwrap();
      toast.success(
        `${invoice.number || "Invoice"} drafted from ${row.number}.`,
      );
      const dest = resolveCrmObjectId(invoice.id) || invoice.id;
      if (!resolveCrmObjectId(dest)) {
        toast.error("Invoice created — open it from the Invoices list.");
        router.push("/pro/dashboard/invoices");
        return;
      }
      router.push(`/pro/dashboard/invoices/${dest}`);
    } catch (err) {
      showApiErrorToast(err, "Could not convert this estimate to an invoice.");
    } finally {
      setConvertingId(null);
    }
  }

  useEffect(() => {
    if (!useApi || !error || loading) return;
    toast.error(error);
    dispatch(clearEstimatesError());
  }, [dispatch, error, loading, useApi]);

  const rows: EstimateRow[] = useMemo(() => {
    return items.map((item) => ({
      ...item,
      customerName: estimateCustomerName(item, customers, allRequests),
    }));
  }, [allRequests, customers, items]);

  const tableLoading =
    (actionLoading && items.length === 0) ||
    (useApi ? loading && items.length === 0 : false);

  return (
    <PortalPage
      eyebrow="Work / Estimates"
      title={`Estimates (${useApi ? total : rows.length})`}
      description="Site visit or write in the office, finalize, send for signature, then start the job."
      actions={
        <Button size="sm" asChild>
          <Link href="/pro/dashboard/new-estimate/new">+ Create estimate</Link>
        </Button>
      }
    >
      <FilterTabs
        baseHref="/pro/dashboard/new-estimate"
        value={statusParam}
        options={withArchiveFilter(ESTIMATE_STATUS_FILTERS).map((opt) =>
          opt.value === "changes_requested"
            ? { ...opt, count: changesRequestedCount }
            : opt,
        )}
      />
      <PortalDataTable
        filename="estimates"
        countLabel="Estimates"
        searchPlaceholder="Search quotes"
        loading={tableLoading}
        serverPagination={
          useApi
            ? {
                page,
                pageSize: limit,
                total,
                totalPages,
                onPageChange: handlePageChange,
                search: searchInput,
                onSearchChange: handleSearchChange,
              }
            : undefined
        }
        rows={rows}
        rowKey={(row) => row.id}
        rowHref={(row) => `/pro/dashboard/new-estimate/${row.id}`}
        empty={
          statusParam && statusParam !== "archived"
            ? "No estimates match this status."
            : "No estimates yet."
        }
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
                className="font-medium text-primary hover:underline"
              >
                {row.number}
              </Link>
            ),
          },
          {
            id: "name",
            header: "Estimate name",
            sortValue: (row) => estimateDisplayName(row),
            searchValue: (row) => estimateDisplayName(row),
            exportValue: (row) => estimateDisplayName(row),
            cell: (row) => (
              <Link
                href={`/pro/dashboard/new-estimate/${row.id}`}
                className="text-primary hover:underline"
              >
                {estimateDisplayName(row)}
              </Link>
            ),
          },
          {
            id: "customer",
            header: "Customer",
            sortValue: (row) =>
              row.customerName ||
              estimateCustomerName(row, customers, allRequests),
            searchValue: (row) =>
              row.customerName ||
              estimateCustomerName(row, customers, allRequests),
            exportValue: (row) =>
              row.customerName ||
              estimateCustomerName(row, customers, allRequests),
            cell: (row) => (
              <Link
                href={`/pro/dashboard/customers/${row.customerId}`}
                className="text-primary hover:underline"
              >
                {row.customerName ||
                  estimateCustomerName(row, customers, allRequests)}
              </Link>
            ),
          },
          {
            id: "street",
            header: "Job address",
            sortValue: (row) => row.propertyAddress.street,
            searchValue: (row) =>
              `${row.propertyAddress.street} ${row.propertyAddress.city} ${row.propertyAddress.zip}`,
            exportValue: (row) => row.propertyAddress.street,
            cell: (row) => row.propertyAddress.street,
          },
          {
            id: "city",
            header: "City",
            sortValue: (row) => row.propertyAddress.city,
            searchValue: (row) => row.propertyAddress.city,
            exportValue: (row) => row.propertyAddress.city,
            cell: (row) => row.propertyAddress.city,
          },
          {
            id: "issued",
            header: "Issued",
            sortValue: (row) => row.issuedAt,
            searchValue: (row) => formatDate(row.issuedAt),
            exportValue: (row) => formatDate(row.issuedAt),
            cell: (row) => formatDate(row.issuedAt),
          },
          {
            id: "expires",
            header: "Expires",
            sortValue: (row) => row.expiresAt ?? "",
            searchValue: (row) =>
              row.expiresAt ? formatDate(row.expiresAt) : "",
            exportValue: (row) =>
              row.expiresAt ? formatDate(row.expiresAt) : "",
            cell: (row) => (row.expiresAt ? formatDate(row.expiresAt) : "—"),
          },
          {
            id: "subtotal",
            header: "Subtotal",
            sortValue: (row) => row.subtotal,
            searchValue: (row) => formatMoney(row.subtotal),
            exportValue: (row) => formatMoney(row.subtotal),
            className: "tabular-nums",
            cell: (row) => formatMoney(row.subtotal),
          },
          {
            id: "tax",
            header: "Tax",
            sortValue: (row) => row.tax,
            searchValue: (row) => formatMoney(row.tax),
            exportValue: (row) => formatMoney(row.tax),
            className: "tabular-nums",
            cell: (row) => formatMoney(row.tax),
          },
          {
            id: "total",
            header: "Total",
            sortValue: (row) => row.total,
            searchValue: (row) => formatMoney(row.total),
            exportValue: (row) => formatMoney(row.total),
            className: "tabular-nums",
            cell: (row) => formatMoney(row.total),
          },
          {
            id: "status",
            header: "Status",
            sortValue: (row) => row.status,
            searchValue: (row) => estimateStatusLabel(row.status),
            exportValue: (row) => estimateStatusLabel(row.status),
            cell: (row) => (
              <StatusPill
                label={estimateStatusLabel(row.status)}
                className={estimateStatusTone(row.status)}
              />
            ),
          },
        ]}
        actions={(row) => {
          const isSent = row.status === "sent";
          const isAccepted = row.status === "accepted";
          const isFinalized = row.status === "finalized";
          const canFinalizeRow =
            row.status === "draft" ||
            row.status === "inspected" ||
            row.status === "changes_requested";
          const canShareRow = estimateCanShare(row.status);
          const isRejected = row.status === "rejected";

          return [
            { label: "View", href: `/pro/dashboard/new-estimate/${row.id}` },
            ...(row.status === "site_visit"
              ? [
                  {
                    label: "Open site visit",
                    href: `/pro/dashboard/new-estimate/${row.id}?tab=visit`,
                  },
                ]
              : []),
            ...(isSent || isAccepted
              ? [
                  {
                    label: "Copy customer link",
                    onSelect: async () => {
                      try {
                        let linkUrl = "";

                        // 1. Use shareToken already present on the row (fastest, no API call)
                        if (row.shareToken) {
                          linkUrl = shareUrlFor(row.shareToken);
                        }

                        // 2. Fall back to locally-cached snapshot token
                        if (!linkUrl) {
                          const localToken = share.snapshotForEstimate(
                            row.id,
                          )?.token;
                          if (localToken) {
                            linkUrl = shareUrlFor(localToken);
                          }
                        }

                        // 3. Last resort: call the API to generate / fetch the token
                        if (!linkUrl && useApi) {
                          try {
                            const res = await shareEstimate(row.id);
                            if (
                              res?.absoluteShareUrl &&
                              !/localhost|127\.0\.0\.1/i.test(res.absoluteShareUrl)
                            ) {
                              linkUrl = res.absoluteShareUrl;
                            } else if (res?.shareToken) {
                              linkUrl = shareUrlFor(res.shareToken);
                            } else if (res?.shareUrl) {
                              linkUrl = res.shareUrl.startsWith("http")
                                ? res.shareUrl
                                : shareUrlFor(res.shareUrl.replace(/^\//, ""));
                            }
                          } catch {
                            // ignore — show error below
                          }
                        }

                        if (linkUrl) {
                          await navigator.clipboard.writeText(linkUrl);
                          toast.success("Customer link copied to clipboard.");
                        } else {
                          toast.error(
                            "Share token is not available for this estimate.",
                          );
                        }
                      } catch {
                        toast.error("Could not copy link to clipboard.");
                      }
                    },
                  },
                ]
              : []),
            ...(canFinalizeRow
              ? [
                  {
                    label: "Finalize",
                    onSelect: async () => {
                      try {
                        if (useApi) {
                          await updateEstimateStatus(row.id, "finalized");
                        }
                        records.setStatus("estimate", row.id, "finalized");
                        dispatch(
                          patchEstimateLocally({
                            id: row.id,
                            patch: { status: "finalized" },
                          }),
                        );
                        toast.success(`${row.number} finalized.`);
                      } catch (err) {
                        showApiErrorToast(err, "Failed to finalize estimate.");
                      }
                    },
                  },
                ]
              : []),
            ...(canShareRow
              ? [
                  {
                    label:
                      isFinalized || row.status === "changes_requested"
                        ? "Send to customer"
                        : "Share with customer",
                    onSelect: async () => {
                      try {
                        if (!useApi) {
                          toast.error("Sign in as a Pro to share estimates.");
                          return;
                        }
                        const res = await shareEstimate(row.id);
                        const token = String(res?.shareToken || "").trim();
                        if (token) {
                          await navigator.clipboard.writeText(shareUrlFor(token));
                        }
                        records.setStatus("estimate", row.id, "sent");
                        dispatch(
                          patchEstimateLocally({
                            id: row.id,
                            patch: {
                              status: "sent",
                              shareToken: token || row.shareToken,
                            },
                          }),
                        );
                        toast.success(
                          token
                            ? "Estimate has been sent. Customer link copied."
                            : "Estimate has been sent.",
                        );
                      } catch (err) {
                        showApiErrorToast(err, "Failed to share estimate.");
                      }
                    },
                  },
                ]
              : []),
            ...(isSent
              ? [
                  {
                    label: "Mark accepted",
                    onSelect: async () => {
                      try {
                        if (useApi) {
                          await updateEstimateStatus(row.id, "accepted");
                        }
                        records.setStatus("estimate", row.id, "accepted");
                        dispatch(
                          patchEstimateLocally({
                            id: row.id,
                            patch: { status: "accepted" },
                          }),
                        );
                        toast.success("Estimate marked accepted.");
                      } catch (err) {
                        showApiErrorToast(
                          err,
                          "Failed to mark estimate as accepted.",
                        );
                      }
                    },
                  },
                ]
              : []),
            ...(isFinalized || isSent
              ? [
                  {
                    label: "Mark rejected",
                    onSelect: async () => {
                      try {
                        if (useApi) {
                          await updateEstimateStatus(row.id, "rejected");
                        }
                        records.setStatus("estimate", row.id, "rejected");
                        dispatch(
                          patchEstimateLocally({
                            id: row.id,
                            patch: { status: "rejected" },
                          }),
                        );
                        toast.success("Estimate marked rejected.");
                      } catch (err) {
                        showApiErrorToast(
                          err,
                          "Failed to mark estimate as rejected.",
                        );
                      }
                    },
                  },
                ]
              : []),
            ...(isAccepted
              ? [
                  {
                    label: "Convert to job",
                    href: `/pro/dashboard/new-estimate/${row.id}`,
                  },
                  {
                    label:
                      convertingId === row.id
                        ? "Converting…"
                        : "Convert to invoice",
                    onSelect: () => void handleConvertEstimateToInvoice(row),
                  },
                ]
              : []),
            ...(row.status === "converted_to_job"
              ? [
                  {
                    label:
                      convertingId === row.id
                        ? "Converting…"
                        : "Convert to invoice",
                    onSelect: () => void handleConvertEstimateToInvoice(row),
                  },
                ]
              : []),
            archiveRowAction(records, "estimate", row.id, row.number, () =>
              setArchiveTarget(row),
            ),
          ];
        }}
      />
      <ConfirmArchiveDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!archiving) setArchiveTarget(null);
        }}
        kind="estimate"
        number={archiveTarget?.number}
        loading={archiving}
        onConfirm={async () => {
          if (!archiveTarget) return;
          setArchiving(true);
          try {
            await records.archive("estimate", archiveTarget.id);
            dispatch(
              patchEstimateLocally({
                id: archiveTarget.id,
                patch: { isArchived: true, isArchieved: true },
              }),
            );
            toast.success(`${archiveTarget.number} archived.`);
            setArchiveTarget(null);
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Could not archive this estimate.",
            );
          } finally {
            setArchiving(false);
          }
        }}
      />
    </PortalPage>
  );
}

export function JobsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status") ?? "";
  const archivedOnly = statusParam === "archived";
  const listFilter = statusParam as "" | Job["status"] | "archived";
  const dispatch = useAppDispatch();
  const { provider, estimates, requests, invoices } = usePortalWorkspace();
  // Customer names for the rows on screen (looked up by id, not a big customer page).
  const jobsRows = useAppSelector((state) => state.jobs?.items);
  const { customers } = useCrmDirectory({ customerIds: jobsRows?.map((row) => row.customerId) });
  const { events, employeeLabel } = usePortalCrew();
  const records = usePortalRecords();
  const [createOpen, setCreateOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Job | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  /** Pending technician / contractor requests per job — refreshed by the `contractor:requests` socket. */
  const reviewsVersion = useAppSelector((state) => state.contractorReviews.version);
  const [pendingRequests, setPendingRequests] = useState<Record<string, number>>({});
  useEffect(() => {
    let cancelled = false;
    getPendingRequestsByJob()
      .then((map) => {
        if (!cancelled) setPendingRequests(map);
      })
      .catch(() => {
        // Badge column only.
      });
    return () => {
      cancelled = true;
    };
  }, [reviewsVersion]);
  const isFirstMountRef = useRef(true);
  const prevQueryRef = useRef({
    page: 1,
    search: "",
    status: "",
    isArchived: false,
  });

  const slice = useAppSelector((s) => s.jobs);
  const {
    items: reduxItems,
    loading,
    total,
    totalPages,
    page,
    limit,
    search: reduxSearch,
    error,
  } = slice ?? {
    items: [],
    loading: true,
    total: 0,
    totalPages: 1,
    page: 1,
    limit: JOBS_DEFAULT_LIMIT,
    search: "",
    error: null,
  };
  const pagesCache = slice?.pagesCache ?? {};
  const cacheKey = jobsCacheKey(
    reduxSearch,
    slice?.status ?? "",
    Boolean(slice?.isArchived),
    page,
    limit ?? JOBS_DEFAULT_LIMIT,
  );

  const [searchInput, setSearchInput] = useState("");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSearchInput(reduxSearch);
  }, [reduxSearch]);

  useEffect(() => {
    dispatch(setJobsListFilter(listFilter));
  }, [dispatch, listFilter]);

  const refreshJobs = useCallback(
    async (options?: { showLoading?: boolean }) => {
      const showLoading = options?.showLoading ?? true;
      if (showLoading) setActionLoading(true);
      try {
        await dispatch(fetchJobs({ force: true })).unwrap();
      } catch (err) {
        toast.error(
          typeof err === "string"
            ? err
            : err instanceof Error
              ? err.message
              : "Could not load jobs.",
        );
      } finally {
        setActionLoading(false);
      }
    },
    [dispatch],
  );

  // Cache-aware refresh (Leads / Estimates pattern).
  useEffect(() => {
    const prev = prevQueryRef.current;
    const queryChanged =
      !isFirstMountRef.current &&
      (prev.page !== page ||
        prev.search !== reduxSearch ||
        prev.status !== (slice?.status ?? "") ||
        prev.isArchived !== Boolean(slice?.isArchived));
    prevQueryRef.current = {
      page,
      search: reduxSearch,
      status: slice?.status ?? "",
      isArchived: Boolean(slice?.isArchived),
    };

    const cached = pagesCache[cacheKey];
    const hasData =
      reduxItems.length > 0 ||
      (Array.isArray(cached) && cached.length > 0) ||
      (total > 0 && !queryChanged);
    const showLoading = queryChanged || !hasData;

    if (isFirstMountRef.current) isFirstMountRef.current = false;

    void refreshJobs({ showLoading });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when query identity changes
  }, [
    page,
    reduxSearch,
    slice?.status,
    slice?.isArchived,
    cacheKey,
    refreshJobs,
  ]);

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!error || loading) return;
    toast.error(error);
    dispatch(clearJobsError());
  }, [dispatch, error, loading]);

  const handleSearch = (value: string) => {
    setSearchInput(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      const next = value.trim();
      const nextKey = jobsCacheKey(
        next,
        slice?.status ?? "",
        Boolean(slice?.isArchived),
        1,
        limit ?? JOBS_DEFAULT_LIMIT,
      );
      const hasCache = Boolean(pagesCache[nextKey]?.length);
      if (!hasCache) setActionLoading(true);
      dispatch(setJobsSearch(next));
    }, 350);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage === page) return;
    const nextKey = jobsCacheKey(
      reduxSearch,
      slice?.status ?? "",
      Boolean(slice?.isArchived),
      newPage,
      limit ?? JOBS_DEFAULT_LIMIT,
    );
    const hasCache = Boolean(pagesCache[nextKey]?.length);
    if (!hasCache) setActionLoading(true);
    dispatch(setJobsPage(newPage));
  };

  const handleStatusAction = async (
    id: string,
    status: Job["status"],
    label: string,
  ) => {
    setActionLoading(true);
    try {
      await dispatch(patchJobStatus({ id, status })).unwrap();
      toast.success(label);
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Could not update job status.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string, number: string) => {
    setActionLoading(true);
    try {
      await dispatch(deleteJobRecord(id)).unwrap();
      toast.success(`${number} deleted. The source estimate can be converted again.`);
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Could not delete this job.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  /** Field staff who still have to finish a job before it can be invoiced. */
  const [blocked, setBlocked] = useState<{ job: Job; blockers: CompletionBlocker[] } | null>(null);

  async function handleConvert(row: Job) {
    if (convertingId) return;
    if (!row.invoiceId?.trim() && row.status !== "invoiced" && row.status !== "paid") {
      const event = events.find((item) => item.kind === "job" && item.recordId === row.id);
      const technician = employeeLabel(event?.employeeId) || row.assignedTo || "";
      const blockers = jobCompletionBlockers(row, technician);
      if (blockers.length) {
        setBlocked({ job: row, blockers });
        return;
      }
    }
    const existingInvoiceId = row.invoiceId?.trim();
    if (existingInvoiceId) {
      const mongo = resolveCrmObjectId(existingInvoiceId);
      if (mongo) {
        router.push(`/pro/dashboard/invoices/${mongo}`);
        return;
      }
      // Stale offline inv_* key — prefer the live CRM invoice for this job.
      const linked = records
        .mergeInvoices(invoices)
        .find((item) => item.jobId === row.id);
      if (linked?.id) {
        router.push(`/pro/dashboard/invoices/${linked.id}`);
        return;
      }
      try {
        const list = await queryInvoices({ jobId: row.id, limit: 5, silent: true });
        if (list.items[0]?.id) {
          router.push(`/pro/dashboard/invoices/${list.items[0].id}`);
          return;
        }
      } catch {
        // Fall through.
      }
      if (row.status === "invoiced" || row.status === "paid") {
        toast.error(
          "This job is invoiced but the invoice link is outdated. Open the job to refresh.",
        );
        router.push(`/pro/dashboard/jobs/${row.id}`);
        return;
      }
    }
    if (row.status === "invoiced" || row.status === "paid") {
      toast.error("This job is marked invoiced but has no invoice link yet.");
      router.push(`/pro/dashboard/jobs/${row.id}`);
      return;
    }
    setConvertingId(row.id);
    try {
      if (!(await askBeforeInvoice({ jobId: row.id }, "convert"))) return;
      const { invoice } = await dispatch(
        convertJobToInvoiceRecord(row.id),
      ).unwrap();
      toast.success(`${invoice.number || "Invoice"} drafted from ${row.number}.`);
      const dest = resolveCrmObjectId(invoice.id) || invoice.id;
      if (!resolveCrmObjectId(dest)) {
        toast.error("Invoice created — open it from the Invoices list.");
        router.push("/pro/dashboard/invoices");
        return;
      }
      router.push(`/pro/dashboard/invoices/${dest}`);
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Could not convert this job.",
      );
    } finally {
      setConvertingId(null);
    }
  }

  const allEstimates = useMemo(
    () => records.mergeEstimates(estimates),
    [records, estimates],
  );
  const allInvoices = useMemo(
    () => records.mergeInvoices(invoices),
    [records, invoices],
  );

  const rows = reduxItems;
  // Never flash a spinner over rows that are already on screen.
  const tableLoading = rows.length === 0 && (actionLoading || loading);

  return (
    <PortalPage
      eyebrow="Field work"
      title={`Jobs (${total})`}
      description="Approved estimates become jobs. Fixed services booked on the website skip the estimate and land here as work ready to start."
      actions={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          Create job
        </Button>
      }
    >
      <CreateJobDialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) {
            dispatch(invalidateJobsCache());
            void dispatch(fetchJobs({ force: true }));
          }
        }}
      />
      <PortalDataTable
        filename="jobs"
        countLabel="Jobs"
        searchPlaceholder="Search jobs"
        rows={rows}
        rowKey={(row) => row.id}
        rowClassName={(row) => (pendingRequests[row.id] ? "bg-amber-50/50" : undefined)}
        rowHref={(row) => `/pro/dashboard/jobs/${row.id}`}
        loading={tableLoading}
        empty={
          archivedOnly
            ? "No archived jobs."
            : statusParam
              ? "No jobs match this status."
              : "No jobs yet."
        }
        serverPagination={{
          page,
          pageSize: JOBS_DEFAULT_LIMIT,
          total,
          totalPages,
          onPageChange: handlePageChange,
          search: searchInput,
          onSearchChange: handleSearch,
        }}
        toolbar={
          <div className="h-8 w-40 sm:w-52">
            <Select
              disabled={tableLoading}
              value={statusParam || "__all__"}
              onValueChange={(value) => {
                const next = value === "__all__" ? "" : value;
                router.replace(
                  next
                    ? `/pro/dashboard/jobs?status=${next}`
                    : "/pro/dashboard/jobs",
                );
              }}
            >
              <SelectTrigger
                id="jobs-status-filter"
                aria-label="Filter by status"
                size="sm"
                className="h-8 w-full text-xs"
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent
                position="popper"
                align="end"
                className="z-[100] w-[var(--radix-select-trigger-width)] min-w-[160px]"
              >
                {withArchiveFilter(JOB_STATUS_FILTERS).map((option) => (
                  <SelectItem
                    key={option.label}
                    value={option.value || "__all__"}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
        columns={jobBoardColumns({
          pendingRequests,
          estimates: allEstimates,
          requests,
          invoices: allInvoices,
          events,
          employeeLabel,
          customerName: (customerId) => {
            const match = customers.find((item) => item.id === customerId);
            return match
              ? crmCustomerName(match)
              : getPortalCustomerName(provider, customerId);
          },
          customerAddress: (customerId) =>
            defaultAddressFirst(customers.find((item) => item.id === customerId)?.addresses)[0],
        })}
        actions={(row) => {
          const archived = Boolean(row.isArchived) || records.isArchived("job", row.id);
          const alreadyInvoiced = Boolean(
            row.invoiceId || row.status === "invoiced" || row.status === "paid",
          );
          const isFinished =
            row.status === "completed" ||
            row.status === "invoiced" ||
            row.status === "paid" ||
            row.status === "cancelled";
          return [
            { label: "View", href: `/pro/dashboard/jobs/${row.id}` },
            alreadyInvoiced
              ? {
                  label: row.invoiceId ? "Open invoice" : "Invoiced",
                  href: row.invoiceId
                    ? `/pro/dashboard/invoices/${resolveCrmObjectId(row.invoiceId) || row.invoiceId}`
                    : `/pro/dashboard/jobs/${row.id}`,
                }
              : {
                  label:
                    convertingId === row.id ? "Converting…" : "Convert to invoice",
                  onSelect: () => void handleConvert(row),
                },
            { label: "Assign on calendar", href: "/pro/dashboard/schedule" },
            ...(archived ||
            isFinished ||
            row.status === "in_progress" ||
            !canStartJobNow({
              scheduledAt:
                row.scheduledAt ||
                events.find(
                  (item) => item.kind === "job" && item.recordId === row.id,
                )?.date,
              startMinutes: events.find(
                (item) => item.kind === "job" && item.recordId === row.id,
              )?.startMinutes,
            })
              ? []
              : [
                  {
                    label: "Start job",
                    onSelect: () => {
                      void handleStatusAction(
                        row.id,
                        "in_progress",
                        "Job marked in progress.",
                      );
                    },
                  },
                ]),
            ...(archived || isFinished
              ? []
              : [
                  {
                    label: "Complete",
                    onSelect: () => {
                      void handleStatusAction(row.id, "completed", "Job marked completed.");
                    },
                  },
                ]),
            ...(archived || isFinished || row.status === "on_hold"
              ? []
              : [
                  {
                    label: "Put on hold",
                    onSelect: () => {
                      void handleStatusAction(row.id, "on_hold", "Job put on hold.");
                    },
                  },
                ]),
            ...(archived || isFinished
              ? []
              : [
                  {
                    label: "Cancel",
                    onSelect: () => {
                      void handleStatusAction(row.id, "cancelled", "Job cancelled.");
                    },
                  },
                ]),
            archived
              ? {
                  label: restoringId === row.id ? "Restoring…" : "Restore",
                  onSelect: () => {
                    if (restoringId) return;
                    void (async () => {
                      setRestoringId(row.id);
                      try {
                        await dispatch(
                          patchJobArchive({ id: row.id, isArchived: false }),
                        ).unwrap();
                        toast.success(`${row.number} restored.`);
                      } catch (err) {
                        toast.error(
                          typeof err === "string"
                            ? err
                            : "Could not restore this job.",
                        );
                      } finally {
                        setRestoringId(null);
                      }
                    })();
                  },
                }
              : archiveRowAction(
                  records,
                  "job",
                  row.id,
                  row.number,
                  () => setArchiveTarget(row),
                ),
            {
              label: "Delete",
              variant: "destructive",
              onSelect: () => {
                void handleDelete(row.id, row.number);
              },
            },
          ];
        }}
      />
      <JobNotCompleteDialog
        jobId={blocked?.job.id ?? ""}
        jobNumber={blocked?.job.number ?? ""}
        blockers={blocked?.blockers ?? []}
        open={Boolean(blocked)}
        onOpenChange={(open) => {
          if (!open) setBlocked(null);
        }}
      />
      <ConfirmArchiveDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!archiving && !open) setArchiveTarget(null);
        }}
        kind="job"
        number={archiveTarget?.number}
        loading={archiving}
        onConfirm={() => {
          if (!archiveTarget || archiving) return;
          void (async () => {
            setArchiving(true);
            try {
              await dispatch(
                patchJobArchive({ id: archiveTarget.id, isArchived: true }),
              ).unwrap();
              toast.success(`${archiveTarget.number} archived.`);
              setArchiveTarget(null);
            } catch (err) {
              toast.error(
                typeof err === "string"
                  ? err
                  : "Could not archive this job.",
              );
            } finally {
              setArchiving(false);
            }
          })();
        }}
      />
    </PortalPage>
  );
}


export function InvoicesView() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status") ?? "";
  const archivedOnly = statusParam === "archived";
  const listFilter =
    statusParam === "payments"
      ? ""
      : (statusParam as
          | ""
          | "unpaid"
          | "paid"
          | "overdue"
          | "draft"
          | "partially_paid"
          | "cancelled"
          | "archived");

  const auth = useAppSelector(selectAuth);
  const user = useAppSelector(selectAuthUser);
  const useApi =
    auth.hydrated &&
    Boolean(auth.token) &&
    (user?.role === "provider" || auth.role === "provider");

  const { invoices, jobs, estimates, requests, provider } =
    usePortalWorkspace();
  // Customer names for the rows on screen (looked up by id, not a big customer page).
  const invoicesRows = useAppSelector((state) => state.invoices?.items);
  const { customers } = useCrmDirectory({ customerIds: invoicesRows?.map((row) => row.customerId) });
  const records = usePortalRecords();
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Invoice | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstMountRef = useRef(true);
  const prevQueryRef = useRef({
    page: 1,
    search: "",
    status: "",
    archived: false,
    limit: INVOICES_DEFAULT_LIMIT,
  });

  const slice = useAppSelector((state) => state.invoices);
  const {
    items,
    page,
    limit,
    total,
    totalPages,
    search,
    loading,
    error,
    pagesCache = {},
  } = slice ?? {
    items: [],
    page: 1,
    limit: INVOICES_DEFAULT_LIMIT,
    total: 0,
    totalPages: 1,
    search: "",
    loading: true,
    error: null,
    pagesCache: {},
  };
  const [searchInput, setSearchInput] = useState(search);

  const isArchived = Boolean(slice?.isArchived);
  const sliceStatus = slice?.status ?? "";
  const cacheKey = invoicesCacheKey(
    search,
    sliceStatus,
    isArchived,
    page,
    limit,
  );

  const allJobs = useMemo(() => records.mergeJobs(jobs), [records, jobs]);
  const allEstimates = useMemo(
    () => records.mergeEstimates(estimates),
    [records, estimates],
  );

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Keep slice status aligned with the URL filter (same as Leads / Estimates).
  useEffect(() => {
    if (!useApi) return;
    const nextArchived = listFilter === "archived";
    const nextStatus = nextArchived ? "" : listFilter;
    if (isArchived !== nextArchived || sliceStatus !== nextStatus) {
      dispatch(setInvoicesListFilter(listFilter));
    }
  }, [dispatch, useApi, listFilter, isArchived, sliceStatus]);

  const refreshInvoices = useCallback(
    async (options?: { showLoading?: boolean }) => {
      const showLoading = options?.showLoading ?? true;
      if (showLoading) setActionLoading(true);
      try {
        await dispatch(
          fetchInvoices({
            page,
            limit,
            search,
            status: sliceStatus,
            isArchived,
            force: true,
            silent: true,
          }),
        ).unwrap();
      } catch (err) {
        toast.error(
          typeof err === "string"
            ? err
            : err instanceof Error
              ? err.message
              : "Could not load invoices.",
        );
      } finally {
        setActionLoading(false);
      }
    },
    [dispatch, page, limit, search, sliceStatus, isArchived],
  );

  // Cache-aware refresh: silent when returning with data; loading on first visit /
  // empty cache / search-filter-page changes (Leads pattern).
  useEffect(() => {
    if (!useApi) return;
    const prev = prevQueryRef.current;
    const queryChanged =
      !isFirstMountRef.current &&
      (prev.page !== page ||
        prev.search !== search ||
        prev.status !== sliceStatus ||
        prev.archived !== isArchived ||
        prev.limit !== limit);
    prevQueryRef.current = {
      page,
      search,
      status: sliceStatus,
      archived: isArchived,
      limit,
    };

    const cached = pagesCache[cacheKey];
    const hasData =
      (Array.isArray(cached) && cached.length > 0) || items.length > 0;
    const showLoading = queryChanged || !hasData;

    if (isFirstMountRef.current) isFirstMountRef.current = false;

    void refreshInvoices({ showLoading });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when query identity changes
  }, [
    page,
    limit,
    search,
    sliceStatus,
    isArchived,
    cacheKey,
    refreshInvoices,
    useApi,
  ]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (!useApi || !error || loading) return;
    toast.error(error);
    dispatch(clearInvoicesError());
  }, [dispatch, error, loading, useApi]);

  const localRows = useMemo(
    () =>
      records
        .listed("invoice", records.mergeInvoices(invoices), archivedOnly)
        .map((item) => ({
          ...item,
          status: records.statusOf("invoice", item.id, item.status),
        }))
        .filter(
          (item) => archivedOnly || invoiceMatchesBoardFilter(item, statusParam),
        ),
    [archivedOnly, invoices, records, statusParam],
  );

  const rows = useApi ? items : localRows;
  const hasCache =
    Array.isArray(pagesCache[cacheKey]) && pagesCache[cacheKey]!.length > 0;
  const tableLoading =
    (actionLoading && rows.length === 0) ||
    (useApi && loading && !hasCache && rows.length === 0);

  function onSearchChange(value: string) {
    setSearchInput(value);
    if (!useApi) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const next = value.trim();
      const nextKey = invoicesCacheKey(
        next,
        sliceStatus,
        isArchived,
        1,
        limit,
      );
      const nextHasCache = Boolean(pagesCache[nextKey]?.length);
      if (!nextHasCache) setActionLoading(true);
      dispatch(setInvoicesSearch(next));
    }, 350);
  }

  function onPageChange(nextPage: number) {
    if (!useApi || nextPage === page) return;
    const nextKey = invoicesCacheKey(
      search,
      sliceStatus,
      isArchived,
      nextPage,
      limit,
    );
    const nextHasCache = Boolean(pagesCache[nextKey]?.length);
    if (!nextHasCache) setActionLoading(true);
    dispatch(setInvoicesPage(nextPage));
  }

  async function handleSetStatus(row: Invoice, next: Invoice["status"]) {
    if (row.status === next) return;
    // Ledger fix: "Mark paid" opens Record payment (amount = the balance), so the money lands in
    // Payments, Reports and the wallet. It used to only flip the status.
    if (next === "paid" && useApi && Number(row.balanceDue ?? row.total) > 0) {
      setPaying(row);
      return;
    }
    setBusyIds((prev) => [...prev, row.id]);
    try {
      if (useApi) {
        if ((row.status === "draft" || row.status === "cancelled") && next !== "draft" && next !== "cancelled") {
          if (!(await askBeforeInvoice({ invoiceId: row.id }, "send"))) return;
        }
        if (next === "sent" && row.status === "draft") {
          await dispatch(sendInvoiceRecord(row.id)).unwrap();
        } else {
          await dispatch(patchInvoiceStatus({ id: row.id, status: next })).unwrap();
        }
      } else {
        await records.setStatus("invoice", row.id, next);
        if (next === "paid") {
          await records.patchInvoice(row.id, {
            amountPaid: row.total,
            balanceDue: 0,
            status: "paid",
          });
        }
      }
      toast.success(`Invoice marked ${next.replaceAll("_", " ")}.`);
    } catch (err) {
      // Thunk errors (strings) are toasted once by the invoices error effect above.
      if (typeof err !== "string") toast.error("Failed to update invoice status.");
    } finally {
      setBusyIds((prev) => prev.filter((id) => id !== row.id));
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      if (useApi) {
        await dispatch(deleteInvoiceRecord(deleting.id)).unwrap();
      } else {
        records.remove("invoice", deleting.id);
      }
      toast.success(`${deleting.number} deleted.`);
      setDeleting(null);
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Could not delete invoice.");
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <PortalPage
      eyebrow="Billing"
      title={`Invoices${useApi ? ` (${total})` : ""}`}
      description="Each invoice keeps the original estimate plus approved extras."
    >
      <PortalDataTable
        filename="invoices"
        countLabel="Invoices"
        searchPlaceholder="Search by invoice # or job #"
        loading={tableLoading}
        busyRowIds={busyIds}
        rows={rows}
        rowKey={(row) => row.id}
        rowHref={(row) => `/pro/dashboard/invoices/${row.id}`}
        pageSize={useApi ? limit : undefined}
        empty={
          search
            ? "No invoices match this search."
            : archivedOnly
              ? "No archived invoices."
              : statusParam
                ? "No invoices match this status."
                : "No records found."
        }
        serverPagination={
          useApi
            ? {
                page,
                pageSize: limit,
                total,
                totalPages,
                onPageChange,
                search: searchInput,
                onSearchChange,
              }
            : undefined
        }
        toolbar={
          <div className="h-8 w-40 sm:w-44">
            <Select
              disabled={tableLoading}
              value={statusParam || "__all__"}
              onValueChange={(value) => {
                if (value === "payments") {
                  router.replace("/pro/dashboard/payments");
                  return;
                }
                const next = value === "__all__" ? "" : value;
                router.replace(
                  next
                    ? `/pro/dashboard/invoices?status=${next}`
                    : "/pro/dashboard/invoices",
                );
              }}
            >
              <SelectTrigger
                id="invoices-status-filter"
                aria-label="Filter by status"
                size="sm"
                className="h-8 w-full text-xs"
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent
                position="popper"
                align="end"
                className="z-[100] w-[var(--radix-select-trigger-width)] min-w-[160px]"
              >
                {withArchiveFilter([
                  ...INVOICE_BOARD_FILTERS,
                  { value: "payments", label: "Payments" },
                ]).map((option) => (
                  <SelectItem
                    key={option.label}
                    value={option.value || "__all__"}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
        columns={invoiceBoardColumns({
          jobs: allJobs,
          estimates: allEstimates,
          requests,
          customerName: (customerId) => {
            const match = customers.find((item) => item.id === customerId);
            return match
              ? crmCustomerName(match)
              : getPortalCustomerName(provider, customerId);
          },
          customerAddress: (customerId) =>
            defaultAddressFirst(customers.find((item) => item.id === customerId)?.addresses)[0],
        })}
        actions={(row) => {
          const archived =
            Boolean(row.isArchived) || records.isArchived("invoice", row.id);
          return [
            { label: "View", href: `/pro/dashboard/invoices/${row.id}` },
            ...(row.balanceDue > 0
              ? [
                  {
                    label: "Apply payment",
                    onSelect: () => setPaying(row),
                  },
                ]
              : []),
            ...(row.jobId && allJobs.some((job) => job.id === row.jobId)
              ? [{ label: "Open job", href: `/pro/dashboard/jobs/${row.jobId}` }]
              : []),
            ...(archived || row.status === "sent" || row.status === "paid"
              ? []
              : [
                  {
                    label: "Mark sent",
                    onSelect: () => void handleSetStatus(row, "sent"),
                  },
                ]),
            ...(archived || row.status === "paid"
              ? []
              : [
                  {
                    label: "Mark paid",
                    onSelect: () => void handleSetStatus(row, "paid"),
                  },
                ]),
            ...(archived || row.status === "overdue" || row.status === "paid"
              ? []
              : [
                  {
                    label: "Mark overdue",
                    onSelect: () => void handleSetStatus(row, "overdue"),
                  },
                ]),
            archived
              ? {
                  label: restoringId === row.id ? "Restoring…" : "Restore",
                  onSelect: () => {
                    if (restoringId) return;
                    void (async () => {
                      setRestoringId(row.id);
                      try {
                        if (useApi) {
                          await dispatch(
                            patchInvoiceArchive({
                              id: row.id,
                              isArchived: false,
                            }),
                          ).unwrap();
                        } else {
                          await records.unarchive("invoice", row.id);
                        }
                        toast.success(`${row.number} restored.`);
                      } catch (err) {
                        toast.error(
                          typeof err === "string"
                            ? err
                            : "Could not restore this invoice.",
                        );
                      } finally {
                        setRestoringId(null);
                      }
                    })();
                  },
                }
              : archiveRowAction(
                  records,
                  "invoice",
                  row.id,
                  row.number,
                  () => setArchiveTarget(row),
                ),
            {
              label: "Delete",
              variant: "destructive",
              onSelect: () => setDeleting(row),
            },
          ];
        }}
      />
      <ConfirmArchiveDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!archiving && !open) setArchiveTarget(null);
        }}
        kind="invoice"
        number={archiveTarget?.number}
        loading={archiving}
        onConfirm={() => {
          if (!archiveTarget || archiving) return;
          void (async () => {
            setArchiving(true);
            try {
              if (useApi) {
                await dispatch(
                  patchInvoiceArchive({
                    id: archiveTarget.id,
                    isArchived: true,
                  }),
                ).unwrap();
              } else {
                await records.archive("invoice", archiveTarget.id);
              }
              toast.success(`${archiveTarget.number} archived.`);
              setArchiveTarget(null);
            } catch (err) {
              toast.error(
                typeof err === "string"
                  ? err
                  : "Could not archive this invoice.",
              );
            } finally {
              setArchiving(false);
            }
          })();
        }}
      />
      <ApplyPaymentDialog
        open={Boolean(paying)}
        onOpenChange={(open) => {
          if (!open) {
            setPaying(null);
          }
        }}
        invoice={paying}
        onPaid={(result) => {
          if (!useApi) return;
          if (result.payment) dispatch(upsertPaymentItem(result.payment));
          dispatch(invalidatePaymentsCache());
          void dispatch(fetchInvoices({ force: true, silent: true }));
          void dispatch(fetchPayments({ force: true, silent: true }));
        }}
      />
      <DeleteConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
        title="Delete Invoice"
        description={
          deleting
            ? `Delete ${deleting.number}? Unpaid invoices can be removed. Invoices with payments cannot be deleted.`
            : "Delete this invoice?"
        }
        loading={deleteLoading}
        onConfirm={confirmDelete}
      />
    </PortalPage>
  );
}

export function PaymentsView() {
  const dispatch = useAppDispatch();
  const status = useSearchParams().get("status") ?? "";
  const archivedOnly = status === "archived";
  const auth = useAppSelector(selectAuth);
  const user = useAppSelector(selectAuthUser);
  const useApi =
    auth.hydrated &&
    Boolean(auth.token) &&
    (user?.role === "provider" || auth.role === "provider");

  const { payments, invoices, jobs, estimates, requests, provider } =
    usePortalWorkspace();
  // Customer names for the rows on screen (looked up by id, not a big customer page).
  const paymentsRows = useAppSelector((state) => state.payments?.items);
  const { customers } = useCrmDirectory({ customerIds: paymentsRows?.map((row) => row.customerId) });
  const records = usePortalRecords();
  const [archiveTarget, setArchiveTarget] = useState<(typeof payments)[number] | null>(null);
  const [archiving, setArchiving] = useState(false);
  // Pro review of customer-entered payments ("Not received" asks first — it reverses the invoice).
  const [reviewTarget, setReviewTarget] = useState<{
    row: (typeof payments)[number];
    decision: "confirm" | "reject";
  } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  async function reviewPayment(row: (typeof payments)[number], decision: "confirm" | "reject") {
    setReviewing(true);
    try {
      await dispatch(reviewPaymentThunk({ id: row.id, decision })).unwrap();
      void dispatch(fetchPayments({ force: true, silent: true }));
      void dispatch(fetchInvoices({ force: true, silent: true }));
      void dispatch(fetchProviderWallet({ force: true }));
      toast.success(
        decision === "confirm"
          ? `${paymentNumber(row)} confirmed — added to your wallet balance.`
          : `${paymentNumber(row)} marked not received and taken off the invoice.`,
      );
      setReviewTarget(null);
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Could not update this payment.");
    } finally {
      setReviewing(false);
    }
  }
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstMountRef = useRef(true);
  const prevQueryRef = useRef({
    page: 1,
    search: "",
    status: "",
    archived: false,
    limit: PAYMENTS_DEFAULT_LIMIT,
  });

  const slice = useAppSelector((state) => state.payments);
  const {
    items,
    page,
    limit,
    total,
    totalPages,
    search,
    loading,
    error,
    pagesCache = {},
  } = slice ?? {
    items: [],
    page: 1,
    limit: PAYMENTS_DEFAULT_LIMIT,
    total: 0,
    totalPages: 1,
    search: "",
    loading: true,
    error: null,
    pagesCache: {},
  };
  const [searchInput, setSearchInput] = useState(search);

  const isArchived = Boolean(slice?.isArchived);
  const sliceStatus = slice?.status ?? "";
  const cacheKey = paymentsCacheKey(
    search,
    sliceStatus,
    isArchived,
    page,
    limit,
  );

  const allInvoices = useMemo(
    () => records.mergeInvoices(invoices),
    [records, invoices],
  );
  const allJobs = useMemo(() => records.mergeJobs(jobs), [records, jobs]);
  const allEstimates = useMemo(
    () => records.mergeEstimates(estimates),
    [records, estimates],
  );

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Keep slice status aligned with the URL filter (same as Leads / Invoices).
  useEffect(() => {
    if (!useApi) return;
    const nextArchived = status === "archived";
    const nextStatus = nextArchived ? "" : status;
    if (isArchived !== nextArchived || sliceStatus !== nextStatus) {
      dispatch(setPaymentsListFilter(status));
    }
  }, [dispatch, useApi, status, isArchived, sliceStatus]);

  const refreshPayments = useCallback(
    async (options?: { showLoading?: boolean }) => {
      const showLoading = options?.showLoading ?? true;
      if (showLoading) setActionLoading(true);
      try {
        await dispatch(
          fetchPayments({
            page,
            limit,
            search,
            status: sliceStatus,
            isArchived,
            force: true,
            silent: true,
          }),
        ).unwrap();
      } catch (err) {
        toast.error(
          typeof err === "string"
            ? err
            : err instanceof Error
              ? err.message
              : "Could not load payments.",
        );
      } finally {
        setActionLoading(false);
      }
    },
    [dispatch, page, limit, search, sliceStatus, isArchived],
  );

  // Cache-aware refresh: silent when returning with data; loading on first visit /
  // empty cache / search-filter-page changes (Leads pattern).
  useEffect(() => {
    if (!useApi) return;
    const prev = prevQueryRef.current;
    const queryChanged =
      !isFirstMountRef.current &&
      (prev.page !== page ||
        prev.search !== search ||
        prev.status !== sliceStatus ||
        prev.archived !== isArchived ||
        prev.limit !== limit);
    prevQueryRef.current = {
      page,
      search,
      status: sliceStatus,
      archived: isArchived,
      limit,
    };

    const cached = pagesCache[cacheKey];
    const hasData =
      (Array.isArray(cached) && cached.length > 0) || items.length > 0;
    const showLoading = queryChanged || !hasData;

    if (isFirstMountRef.current) isFirstMountRef.current = false;

    void refreshPayments({ showLoading });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when query identity changes
  }, [
    page,
    limit,
    search,
    sliceStatus,
    isArchived,
    cacheKey,
    refreshPayments,
    useApi,
  ]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (!useApi || !error || loading) return;
    toast.error(error);
    dispatch(clearPaymentsError());
  }, [dispatch, error, loading, useApi]);

  const localRows = useMemo(
    () =>
      records
        .listed("payment", records.mergePayments(payments), archivedOnly)
        .map((item) => ({
          ...item,
          status: records.statusOf("payment", item.id, item.status),
        }))
        .filter(
          (item) => archivedOnly || paymentMatchesBoardFilter(item, status),
        ),
    [archivedOnly, payments, records, status],
  );

  const rows = useMemo(() => {
    if (!useApi) return localRows;
    return items.filter((item) => {
      if (archivedOnly) return Boolean(item.isArchived);
      if (item.isArchived) return false;
      return paymentMatchesBoardFilter(item, status);
    });
  }, [archivedOnly, items, localRows, status, useApi]);

  const hasCache =
    Array.isArray(pagesCache[cacheKey]) && pagesCache[cacheKey]!.length > 0;
  const tableLoading =
    (actionLoading && rows.length === 0) ||
    (useApi && loading && !hasCache && rows.length === 0);

  function onSearchChange(value: string) {
    setSearchInput(value);
    if (!useApi) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const next = value.trim();
      const nextKey = paymentsCacheKey(
        next,
        sliceStatus,
        isArchived,
        1,
        limit,
      );
      const nextHasCache = Boolean(pagesCache[nextKey]?.length);
      if (!nextHasCache) setActionLoading(true);
      dispatch(setPaymentsSearch(next));
    }, 350);
  }

  function onPageChange(nextPage: number) {
    if (!useApi || nextPage === page) return;
    const nextKey = paymentsCacheKey(
      search,
      sliceStatus,
      isArchived,
      nextPage,
      limit,
    );
    const nextHasCache = Boolean(pagesCache[nextKey]?.length);
    if (!nextHasCache) setActionLoading(true);
    dispatch(setPaymentsPage(nextPage));
  }

  function customerLabel(customerId: string) {
    const match = customers.find((item) => item.id === customerId);
    return match
      ? crmCustomerName(match)
      : getPortalCustomerName(provider, customerId);
  }

  return (
    <PortalPage
      eyebrow="Money in"
      title={`Payments${useApi ? ` (${total})` : ""}`}
      description="Deposits, progress payments, and completion balances recorded against invoices."
    >
      <FilterTabs
        baseHref="/pro/dashboard/payments"
        value={status}
        options={withArchiveFilter(PAYMENT_BOARD_FILTERS)}
      />
      <PortalDataTable
        filename="payments"
        countLabel="Payments"
        searchPlaceholder="Search by payment #, invoice #, customer, or job #"
        loading={tableLoading}
        rows={rows}
        rowKey={(row) => row.id}
        rowHref={(row) => `/pro/dashboard/payments/${row.id}`}
        pageSize={useApi ? limit : undefined}
        empty={
          search
            ? "No payments match this search."
            : archivedOnly
              ? "No archived payments."
              : status
                ? "No payments match this status."
                : "No records found."
        }
        serverPagination={
          useApi
            ? {
                page,
                pageSize: limit,
                total,
                totalPages,
                onPageChange,
                search: searchInput,
                onSearchChange,
              }
            : undefined
        }
        columns={paymentBoardColumns({
          invoices: allInvoices,
          jobs: allJobs,
          estimates: allEstimates,
          requests,
          customerName: customerLabel,
        })}
        actions={(row) => {
          const invoice =
            allInvoices.find((item) => item.id === row.invoiceId) ||
            (row.invoiceNumber
              ? ({ id: row.invoiceId, number: row.invoiceNumber } as Invoice)
              : undefined);
          const jobId = row.jobId || invoice?.jobId;
          const job = jobId
            ? allJobs.find((item) => item.id === jobId)
            : undefined;
          const archived =
            Boolean(row.isArchived) || records.isArchived("payment", row.id);
          return [
            { label: "View", href: `/pro/dashboard/payments/${row.id}` },
            ...(row.invoiceId
              ? [
                  {
                    label: "Open invoice",
                    href: `/pro/dashboard/invoices/${row.invoiceId}`,
                  },
                ]
              : []),
            ...(job
              ? [{ label: "Open job", href: `/pro/dashboard/jobs/${job.id}` }]
              : []),
            ...(useApi && row.confirmationStatus === "pending"
              ? [
                  { label: "Confirm received", onSelect: () => setReviewTarget({ row, decision: "confirm" }) },
                  { label: "Not received", onSelect: () => setReviewTarget({ row, decision: "reject" }) },
                ]
              : []),
            archived
              ? {
                  label: restoringId === row.id ? "Restoring…" : "Restore",
                  onSelect: () => {
                    if (restoringId) return;
                    void (async () => {
                      setRestoringId(row.id);
                      try {
                        if (useApi) {
                          await dispatch(
                            patchPaymentArchive({
                              id: row.id,
                              isArchived: false,
                            }),
                          ).unwrap();
                          void dispatch(fetchPayments({ force: true, silent: true }));
                        } else {
                          await records.unarchive("payment", row.id);
                        }
                        toast.success(`${paymentNumber(row)} restored.`);
                      } catch (err) {
                        toast.error(
                          typeof err === "string"
                            ? err
                            : "Could not restore this payment.",
                        );
                      } finally {
                        setRestoringId(null);
                      }
                    })();
                  },
                }
              : archiveRowAction(
                  records,
                  "payment",
                  row.id,
                  paymentNumber(row),
                  () => setArchiveTarget(row),
                ),
          ];
        }}
      />
      <ConfirmArchiveDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!archiving && !open) setArchiveTarget(null);
        }}
        kind="payment"
        number={archiveTarget ? paymentNumber(archiveTarget) : undefined}
        loading={archiving}
        onConfirm={() => {
          if (!archiveTarget || archiving) return;
          void (async () => {
            setArchiving(true);
            try {
              if (useApi) {
                await dispatch(
                  patchPaymentArchive({
                    id: archiveTarget.id,
                    isArchived: true,
                  }),
                ).unwrap();
                void dispatch(fetchPayments({ force: true, silent: true }));
              } else {
                await records.archive("payment", archiveTarget.id);
              }
              toast.success(`${paymentNumber(archiveTarget)} archived.`);
              setArchiveTarget(null);
            } catch (err) {
              toast.error(
                typeof err === "string"
                  ? err
                  : "Could not archive this payment.",
              );
            } finally {
              setArchiving(false);
            }
          })();
        }}
      />
      <DeleteConfirmDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(next) => {
          if (!next && !reviewing) setReviewTarget(null);
        }}
        tone={reviewTarget?.decision === "confirm" ? "primary" : "danger"}
        title={reviewTarget?.decision === "confirm" ? "Confirm payment received?" : "Payment not received?"}
        description={
          !reviewTarget
            ? ""
            : reviewTarget.decision === "confirm"
              ? `Confirm you received ${formatMoney(reviewTarget.row.amount)} for ${paymentNumber(reviewTarget.row)}? It will be added to your wallet balance. This can't be undone.`
              : `${paymentNumber(reviewTarget.row)} was entered by the customer. Marking it not received takes it off the invoice, so the balance is due again. It never counted in your wallet.`
        }
        confirmLabel={reviewTarget?.decision === "confirm" ? "Confirm received" : "Not received"}
        loadingLabel="Updating…"
        loading={reviewing}
        onConfirm={() => {
          if (reviewTarget) void reviewPayment(reviewTarget.row, reviewTarget.decision);
        }}
      />
    </PortalPage>
  );
}

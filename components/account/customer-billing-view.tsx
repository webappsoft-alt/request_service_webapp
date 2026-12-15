"use client";

import { useEffect, useMemo } from "react";
import { CustomerBillingPreferencesCard } from "@/components/account/customer-account-controls";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Eye, Printer, Receipt, Wallet } from "lucide-react";
import { CompactStat, SpendingInsight } from "@/components/account/customer-dashboard-advanced";
import { PortalDataTable } from "@/components/portal/portal-data-table";
import { PortalPage } from "@/components/portal/portal-page";
import { StatusPill, moneyTone } from "@/components/portal/status-pill";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { getCustomerRewards, type CustomerRewards } from "@/lib/api/customer-portal";
import { useCachedResource } from "@/lib/client-cache";
import { customerPaths } from "@/lib/customer-paths";
import { formatDate, formatMoney, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { selectAuth, selectIsAuthenticated } from "@/store/authSlice";
import {
  fetchCustomerInvoices,
  selectCustomerInvoices,
  selectCustomerInvoicesLoading,
  type CustomerInvoice,
} from "@/store/customerInvoicesSlice";
import { fetchCustomerPayments, selectCustomerPayments, selectCustomerPaymentsLoaded } from "@/store/customerPaymentsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const DUE = ["sent", "partially_paid", "overdue"];
const isDue = (invoice: CustomerInvoice) => DUE.includes(invoice.status) && Number(invoice.balanceDue) > 0;

function invoiceStatusLabel(status: string) {
  const clean = String(status || "").toLowerCase();
  if (clean === "sent") return "Pending";
  if (clean === "partially_paid") return "Partially paid";
  return clean.charAt(0).toUpperCase() + clean.slice(1).replace(/_/g, " ");
}

const methodLabel = (method: string) => {
  const clean = String(method || "").toLowerCase();
  if (clean === "ach") return "ACH";
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "Payment";
};

/** Referral credit, shown once there is some. Same cached data as Plans & rewards. */
function ReferralCreditCard() {
  const { data } = useCachedResource<CustomerRewards>("customer:rewards", getCustomerRewards);
  if (!data?.creditBalance) return null;
  return (
    <section className="rounded-xl border border-input bg-card px-4 py-3.5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Referral credit</h3>
        <span className="text-lg font-semibold text-primary tabular-nums">{formatMoney(data.creditBalance)}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Credit isn&apos;t taken off invoices automatically.{" "}
        <Link href={customerPaths.plans} className="font-medium text-primary hover:underline">
          View details
        </Link>
      </p>
    </section>
  );
}

/**
 * Billing & payments: balance due, paid this year, every invoice (pay / view / PDF on the invoice
 * page), recent payments and spending by professional. Built only on the invoices and payments APIs.
 */
export function CustomerBillingView() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const invoices = useAppSelector(selectCustomerInvoices);
  const invoicesLoading = useAppSelector(selectCustomerInvoicesLoading);
  const invoicesLoaded = useAppSelector((state) => Boolean(state.customerInvoices?.loaded));
  const payments = useAppSelector(selectCustomerPayments);
  const paymentsLoaded = useAppSelector(selectCustomerPaymentsLoaded);

  useEffect(() => {
    if (!auth.hydrated) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(customerPaths.billing)}`);
      return;
    }
    // No page → the API returns every invoice, so the totals below cover all of them.
    void dispatch(fetchCustomerInvoices());
    void dispatch(fetchCustomerPayments());
  }, [auth.hydrated, isAuthenticated, router, dispatch]);

  const due = useMemo(() => invoices.filter(isDue), [invoices]);
  const balance = due.reduce((sum, invoice) => sum + (Number(invoice.balanceDue) || 0), 0);
  const nextDue = useMemo(
    () =>
      [...due].sort((a, b) => new Date(a.dueAt || "9999").getTime() - new Date(b.dueAt || "9999").getTime())[0],
    [due],
  );
  const year = new Date().getFullYear();
  const paidThisYear = useMemo(() => {
    const rows = payments.filter((payment) => {
      const when = payment.paidAt || payment.createdAt;
      return payment.status === "succeeded" && when && new Date(when).getFullYear() === year;
    });
    return { total: rows.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0), count: rows.length };
  }, [payments, year]);
  const totals = useMemo(
    () =>
      invoices.reduce(
        (acc, invoice) => ({
          paid: acc.paid + (Number(invoice.amountPaid) || 0),
          outstanding: acc.outstanding + (isDue(invoice) ? Number(invoice.balanceDue) || 0 : 0),
        }),
        { paid: 0, outstanding: 0 },
      ),
    [invoices],
  );
  const byPro = useMemo(() => {
    const map = new Map<string, number>();
    for (const invoice of invoices) {
      if (invoice.status === "draft" || invoice.status === "void") continue;
      const name = invoice.provider?.companyName || "Professional";
      map.set(name, (map.get(name) || 0) + (Number(invoice.total) || 0));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [invoices]);
  const maxPro = byPro[0]?.[1] || 0;
  const recentPayments = payments.slice(0, 5);

  const loading = !auth.hydrated || (!invoicesLoaded && !invoices.length);
  const payHref = due.length === 1 ? customerPaths.invoice(due[0].id) : nextDue ? customerPaths.invoice(nextDue.id) : customerPaths.invoices;

  return (
    <PortalPage
      eyebrow="Billing"
      title="Billing & payments"
      description="What you owe, what you've paid, and every invoice from your pros."
      actions={
        balance > 0 ? (
          <Button asChild size="sm">
            <Link href={payHref}>
              <Wallet className="size-3.5" /> Pay {formatMoney(nextDue?.balanceDue ?? balance)}
            </Link>
          </Button>
        ) : null
      }
    >
      {loading ? (
        <CenteredSpinner label="Loading billing…" className="min-h-64" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <CompactStat
              index={0}
              label="Balance due"
              icon={Wallet}
              tone={balance > 0 ? "amber" : "primary"}
              value={formatMoney(balance)}
              note={
                nextDue
                  ? `${nextDue.number}${nextDue.dueAt ? ` · due ${formatShortDate(nextDue.dueAt)}` : ""}`
                  : "All paid up"
              }
              href={payHref}
            />
            <CompactStat
              index={1}
              label="Paid this year"
              icon={CheckCircle2}
              tone="emerald"
              value={formatMoney(paidThisYear.total)}
              note={`${paidThisYear.count} payment${paidThisYear.count === 1 ? "" : "s"} in ${year}`}
              loading={!paymentsLoaded && !payments.length}
              href={customerPaths.payments}
            />
            <CompactStat
              index={2}
              label="Open invoices"
              icon={Receipt}
              value={due.length}
              note={due.length ? "Waiting for payment" : "Nothing to pay"}
              href={customerPaths.invoices}
            />
            <CompactStat
              index={3}
              label="Payments"
              icon={CreditCard}
              value={payments.length}
              note={payments[0] ? `Last on ${formatShortDate(payments[0].paidAt || payments[0].createdAt || "")}` : "None yet"}
              loading={!paymentsLoaded && !payments.length}
              href={customerPaths.payments}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0">
              <PortalDataTable
                filename="customer-billing-invoices"
                countLabel="Invoices"
                searchPlaceholder="Search invoices…"
                loading={invoicesLoading && !invoices.length}
                rows={invoices}
                rowKey={(row) => row.id}
                rowHref={(row) => customerPaths.invoice(row.id)}
                empty="No invoices yet. When a pro sends one, it shows up here."
                columns={[
                  {
                    id: "number",
                    header: "Invoice",
                    sortValue: (row) => row.number,
                    searchValue: (row) => `${row.number} ${row.jobNumber || ""} ${row.provider?.companyName || ""}`,
                    exportValue: (row) => row.number,
                    cell: (row) => (
                      <div className="min-w-0">
                        <Link href={customerPaths.invoice(row.id)} className="font-medium text-primary hover:underline">
                          {row.number}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">{row.provider?.companyName || "Professional"}</p>
                      </div>
                    ),
                  },
                  {
                    id: "date",
                    header: "Date",
                    sortValue: (row) => row.issuedAt || row.createdAt || "",
                    cell: (row) => (
                      <span className="text-muted-foreground">
                        {row.issuedAt || row.createdAt ? formatDate(String(row.issuedAt || row.createdAt).slice(0, 10)) : "—"}
                      </span>
                    ),
                  },
                  {
                    id: "status",
                    header: "Status",
                    sortValue: (row) => row.status,
                    cell: (row) => (
                      <StatusPill
                        label={isDue(row) && row.dueAt ? `Due ${formatShortDate(row.dueAt)}` : invoiceStatusLabel(row.status)}
                        tone={moneyTone(row.status)}
                      />
                    ),
                  },
                  {
                    id: "total",
                    header: "Amount",
                    className: "text-right",
                    sortValue: (row) => row.total ?? 0,
                    cell: (row) => <span className="font-semibold tabular-nums">{formatMoney(row.total)}</span>,
                  },
                  {
                    id: "balance",
                    header: "Balance",
                    className: "text-right",
                    sortValue: (row) => row.balanceDue ?? 0,
                    cell: (row) => (
                      <span className={cn("tabular-nums", row.balanceDue > 0 ? "font-semibold text-primary" : "text-muted-foreground")}>
                        {formatMoney(row.balanceDue)}
                      </span>
                    ),
                  },
                ]}
                actions={(row) => [
                  ...(isDue(row)
                    ? [{ label: "Pay", href: customerPaths.invoice(row.id), icon: <Wallet className="size-3.5" />, quick: true }]
                    : []),
                  { label: "View invoice", href: customerPaths.invoice(row.id), icon: <Eye className="size-3.5" />, quick: !isDue(row) },
                  { label: "Receipt / PDF", href: customerPaths.invoice(row.id), icon: <Printer className="size-3.5" /> },
                ]}
              />
            </div>

            <aside className="space-y-4">
              <ReferralCreditCard />
              <SpendingInsight paid={totals.paid} outstanding={totals.outstanding} />

              {byPro.length ? (
                <section className="rounded-xl border border-input bg-card px-4 py-3.5 shadow-xs">
                  <h3 className="text-sm font-semibold">Spending by professional</h3>
                  <p className="text-xs text-muted-foreground">Invoice totals, all time</p>
                  <ul className="mt-3 space-y-2.5">
                    {byPro.map(([name, amount]) => (
                      <li key={name} className="space-y-1">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="truncate text-foreground">{name}</span>
                          <span className="shrink-0 font-semibold tabular-nums">{formatMoney(amount)}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${maxPro ? Math.max(4, Math.round((amount / maxPro) * 100)) : 0}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section className="overflow-hidden rounded-xl border border-input bg-card shadow-xs">
                <div className="flex items-center justify-between gap-3 border-b border-input px-4 py-3">
                  <h3 className="text-sm font-semibold">Recent payments</h3>
                  <Link href={customerPaths.payments} className="text-xs font-medium text-primary hover:text-primary/80">
                    View all
                  </Link>
                </div>
                {recentPayments.length ? (
                  <ul className="divide-y divide-input">
                    {recentPayments.map((payment) => (
                      <li key={payment.id}>
                        <Link
                          href={customerPaths.payment(payment.id)}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {payment.invoiceNumber || "Payment"} · {methodLabel(payment.method)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {payment.paidAt || payment.createdAt ? formatShortDate(payment.paidAt || payment.createdAt || "") : "—"}
                              {payment.status !== "succeeded" ? ` · ${invoiceStatusLabel(payment.status)}` : ""}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">{formatMoney(payment.amount)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-5 text-xs text-muted-foreground">
                    {paymentsLoaded ? "No payments yet." : "Loading payments…"}
                  </p>
                )}
              </section>

              {/* Phase 2: saved payment preference + financing interest (no card stored). */}
              <CustomerBillingPreferencesCard />
            </aside>
          </div>
        </>
      )}
    </PortalPage>
  );
}

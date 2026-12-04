"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  // ArrowLeft, (back button moved to the header arrow)
  Building2,
  CreditCard,
  MessageSquare,
  Receipt,
} from "lucide-react";
import { PortalPage } from "@/components/portal/portal-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { StatusPill, moneyTone } from "@/components/portal/status-pill";
import { customerPaths } from "@/lib/customer-paths";
import { formatDate, formatMoney } from "@/lib/format";
import { PaidStamp } from "@/components/print/paid-stamp";
import { PrintReceiptButton, type PaymentReceiptData } from "@/components/print/payment-receipt";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectAuth, selectIsAuthenticated } from "@/store/authSlice";
import {
  clearCustomerPaymentDetail,
  fetchCustomerPaymentDetail,
  selectCustomerPaymentDetail,
  selectCustomerPaymentDetailError,
  selectCustomerPaymentDetailLoading,
} from "@/store/customerPaymentsSlice";

function paymentNumber(id: string) {
  const raw = String(id || "").replace(/^pay_?/i, "");
  return `PMT-${raw.slice(-6).toUpperCase() || "000000"}`;
}

function statusLabel(status: string) {
  const clean = String(status || "").toLowerCase();
  if (clean === "sent") return "Pending";
  if (clean === "partially_paid") return "Partially Paid";
  return clean
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function methodLabel(method: string) {
  const clean = String(method || "").toLowerCase();
  if (clean === "ach") return "ACH";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function CustomerPaymentDetailDashboardView({ id }: { id: string }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const payment = useAppSelector(selectCustomerPaymentDetail);
  const loading = useAppSelector(selectCustomerPaymentDetailLoading);
  const error = useAppSelector(selectCustomerPaymentDetailError);
  const paymentId = String(id || "").trim();

  useEffect(() => {
    if (!auth.hydrated) return;
    if (!isAuthenticated) {
      router.replace(
        `/login?next=${encodeURIComponent(customerPaths.payment(paymentId))}`,
      );
      return;
    }
    if (!paymentId) return;
    void dispatch(fetchCustomerPaymentDetail(paymentId));
    return () => {
      dispatch(clearCustomerPaymentDetail());
    };
  }, [auth.hydrated, dispatch, paymentId, isAuthenticated, router]);

  if (!auth.hydrated || (loading && !payment)) {
    return (
      <PortalPage
        backHref={customerPaths.payments}
        backLabel="All payments"
        eyebrow="Payments"
        title="Payment"
        description="Review a payment recorded against your invoice."
        /* Client: "All payments" outline button → icon-only back arrow (backHref).
          actions={
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.payments}>
              <ArrowLeft className="size-3.5" />
              All payments
            </Link>
          </Button>
        } */
      >
        <div className="flex min-h-[360px] items-center justify-center">
          <CenteredSpinner label="Loading payment…" />
        </div>
      </PortalPage>
    );
  }

  if (error || !payment) {
    return (
      <PortalPage
        backHref={customerPaths.payments}
        backLabel="All payments"
        eyebrow="Payments"
        title="Payment not found"
        description={error || "This payment is missing or no longer available."}
        /* Client: "All payments" outline button → icon-only back arrow (backHref).
          actions={
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.payments}>
              <ArrowLeft className="size-3.5" />
              All payments
            </Link>
          </Button>
        } */
      >
        <div className="rounded-xl border border-input bg-card p-8 text-center">
          <AlertCircle className="mx-auto size-8 text-muted-foreground/50" />
          <p className="mt-3 text-base font-medium text-foreground">
            Payment could not be located
          </p>
          <Button asChild className="mt-4" size="sm">
            <Link href={customerPaths.payments}>Return to all payments</Link>
          </Button>
        </div>
      </PortalPage>
    );
  }

  const companyName = payment.provider?.companyName || "Service Professional";
  // Paid → PAID stamp on the amount card and the printed receipt.
  const isPaid = ["succeeded", "completed", "paid", "settled"].includes(String(payment.status || "").toLowerCase());
  const me = (auth.user || null) as { name?: string; firstName?: string; lastName?: string; email?: string } | null;
  const payerName = me?.name || [me?.firstName, me?.lastName].filter(Boolean).join(" ") || "Customer";
  const receipt: PaymentReceiptData = {
    number: paymentNumber(payment.id),
    title: "Payment receipt",
    amount: payment.amount,
    paid: isPaid,
    statusLabel: statusLabel(payment.status),
    method: methodLabel(payment.method),
    paidAt: payment.paidAt,
    reference: payment.transactionReference || undefined,
    invoiceNumber: payment.invoiceNumber || undefined,
    from: {
      label: "Received by",
      name: companyName,
      lines: [payment.provider?.phone, payment.provider?.email].filter(Boolean) as string[],
    },
    to: { label: "Paid by", name: payerName, lines: me?.email ? [me.email] : [] },
    notes: payment.notes || undefined,
  };

  return (
    <PortalPage
      backHref={customerPaths.payments}
      backLabel="All payments"
      eyebrow="Payments"
      title={paymentNumber(payment.id)}
      description={`Payment from ${companyName}`}
      badge={
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill
            label={statusLabel(payment.status)}
            tone={moneyTone(payment.status)}
          />
          <Badge
            variant="outline"
            className="border-input bg-muted/30 text-xs text-muted-foreground"
          >
            {methodLabel(payment.method)}
          </Badge>
        </div>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {/* Client: "All payments" → icon-only back arrow in the header (backHref).
          <Button asChild variant="outline" size="sm">
            <Link href={customerPaths.payments}>
              <ArrowLeft className="size-3.5" />
              All payments
            </Link>
          </Button>
          */}
          {payment.invoiceId ? (
            <Button asChild variant="outline" size="sm">
              <Link href={customerPaths.invoice(payment.invoiceId)}>
                <Receipt className="size-3.5" />
                {payment.invoiceNumber || "Open invoice"}
              </Link>
            </Button>
          ) : null}
          <PrintReceiptButton data={receipt} />
          <Button asChild size="sm">
            <Link href={customerPaths.messages}>
              <MessageSquare className="size-3.5" />
              Message pro
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-5">
        <div className="relative col-span-2 min-w-0 overflow-hidden rounded-xl border border-input bg-card px-4 py-4 shadow-xs sm:col-span-1 sm:px-5 sm:py-5">
          {isPaid ? <PaidStamp size="sm" company={companyName} date={payment.paidAt} className="absolute top-2 right-2" /> : null}
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            Amount
          </p>
          <p className="mt-3 text-[1.75rem] leading-none font-semibold tabular-nums text-foreground">
            {formatMoney(payment.amount)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Recorded payment</p>
        </div>
        <div className="min-w-0 rounded-xl border border-input bg-card px-4 py-4 shadow-xs sm:px-5 sm:py-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            Status
          </p>
          <div className="mt-3">
            <StatusPill
              label={statusLabel(payment.status)}
              tone={moneyTone(payment.status)}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Settlement state</p>
        </div>
        <div className="min-w-0 rounded-xl border border-input bg-card px-4 py-4 shadow-xs sm:px-5 sm:py-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            Method
          </p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {methodLabel(payment.method)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">How it was paid</p>
        </div>
        <div className="min-w-0 rounded-xl border border-input bg-card px-4 py-4 shadow-xs sm:px-5 sm:py-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            Paid on
          </p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {payment.paidAt
              ? formatDate(payment.paidAt.slice(0, 10))
              : "—"}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Payment date</p>
        </div>
        <div className="min-w-0 rounded-xl border border-input bg-card px-4 py-4 shadow-xs sm:px-5 sm:py-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            Due date
          </p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {payment.dueAt
              ? formatDate(payment.dueAt.slice(0, 10))
              : payment.paidAt
                ? formatDate(payment.paidAt.slice(0, 10))
                : "—"}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Shown on the schedule</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="rounded-xl border border-input bg-card p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2 border-b border-input pb-3">
            <CreditCard className="size-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">
              Payment details
            </h2>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-input pb-2.5">
              <dt className="text-muted-foreground">Payment #</dt>
              <dd className="font-mono font-medium">{paymentNumber(payment.id)}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-input pb-2.5">
              <dt className="text-muted-foreground">Invoice</dt>
              <dd>
                {payment.invoiceId ? (
                  <Link
                    href={customerPaths.invoice(payment.invoiceId)}
                    className="font-medium text-primary hover:underline"
                  >
                    {payment.invoiceNumber || "View invoice"}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-input pb-2.5">
              <dt className="text-muted-foreground">Due date</dt>
              <dd className="font-medium">
                {payment.dueAt
                  ? formatDate(payment.dueAt.slice(0, 10))
                  : "—"}
              </dd>
            </div>
            {payment.invoiceStatus ? (
              <div className="flex items-center justify-between border-b border-input pb-2.5">
                <dt className="text-muted-foreground">Invoice status</dt>
                <dd>
                  <StatusPill
                    label={statusLabel(payment.invoiceStatus)}
                    tone={moneyTone(payment.invoiceStatus)}
                  />
                </dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-b border-input pb-2.5">
              <dt className="text-muted-foreground">Recorded by</dt>
              <dd className="font-medium text-right">
                {payment.recordedBy === "customer"
                  ? "You (paid online)"
                  : `${payment.recordedByName || companyName} (recorded by provider)`}
              </dd>
            </div>
            {payment.transactionReference ? (
              <div className="flex items-center justify-between border-b border-input pb-2.5">
                <dt className="text-muted-foreground">Reference</dt>
                <dd className="font-mono text-xs">{payment.transactionReference}</dd>
              </div>
            ) : null}
            {payment.proofUrl ? (
              <div className="flex items-start justify-between gap-4 border-b border-input pb-2.5">
                <dt className="text-muted-foreground pt-1.5">Check image</dt>
                <dd>
                  <a
                    href={payment.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-block"
                    title="Open full-size check image"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={payment.proofUrl}
                      alt="Check image proof"
                      className="max-h-40 w-auto rounded border border-input object-contain group-hover:border-primary/60 transition-colors"
                    />
                  </a>
                </dd>
              </div>
            ) : null}
            {payment.notes ? (
              <div>
                <dt className="text-muted-foreground">Notes</dt>
                <dd className="mt-1 whitespace-pre-wrap text-foreground">
                  {payment.notes}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        <aside className="rounded-xl border border-input bg-card p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-input pb-3">
            <Building2 className="size-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Service professional
            </h2>
          </div>
          <p className="mt-4 font-semibold text-foreground">{companyName}</p>
          <Button asChild className="mt-4 w-full" size="sm">
            <Link href={customerPaths.messages}>
              <MessageSquare className="size-3.5" />
              Chat with professional
            </Link>
          </Button>
        </aside>
      </div>
    </PortalPage>
  );
}

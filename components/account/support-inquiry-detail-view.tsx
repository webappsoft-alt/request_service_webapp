"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { getData } from "@/components/api/apiFuntions";
import { supportInquiriesApi } from "@/components/api/ApiRoutesFile";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import {
  statusOf,
  type SupportInquiry,
} from "@/components/account/customer-support-view";
import { PortalPage } from "@/components/portal/portal-page";
import { StatusPill } from "@/components/portal/status-pill";
import { subscribeRealtime } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import { formatDate } from "@/lib/format";

type Props = {
  id: string;
  /** Support list path (back arrow). */
  supportHref: string;
  /** Direct chat with the support team. */
  chatHref: string;
  eyebrow?: string;
};

async function fetchInquiry(id: string): Promise<{ item: SupportInquiry } | { error: string }> {
  try {
    const response = (await getData(supportInquiriesApi.detail(id), undefined, {
      silent: true,
      force: true,
    })) as { data?: SupportInquiry } | undefined;
    if (!response?.data) return { error: "Inquiry not found." };
    return { item: response.data };
  } catch (err) {
    return { error: extractErrorMessage(err) };
  }
}

/** One Contact Us inquiry of the signed-in Customer or Pro, with the team's response. */
export function SupportInquiryDetailView({ id, supportHref, chatHref, eyebrow = "Support" }: Props) {
  const [item, setItem] = useState<SupportInquiry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const apply = useCallback((result: Awaited<ReturnType<typeof fetchInquiry>>) => {
    if ("item" in result) {
      setItem(result.item);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    let alive = true;
    void fetchInquiry(id).then((result) => {
      if (alive) apply(result);
    });
    return () => {
      alive = false;
    };
  }, [apply, id]);

  // Admin resolve / reject arrives as a NEW_NOTIFICATION over the socket.
  useEffect(
    () =>
      subscribeRealtime((detail) => {
        if (detail?.type !== "NEW_NOTIFICATION") return;
        const payload = (detail.payload ?? {}) as { type?: string };
        if (payload.type === "SUPPORT_INQUIRY_UPDATED") void fetchInquiry(id).then(apply);
      }),
    [apply, id],
  );

  const chatButton = (
    <Button asChild size="sm">
      <Link href={chatHref}>
        <MessageCircle className="size-4" />
        Continue in Chat
      </Link>
    </Button>
  );

  if (!loaded) {
    return <CenteredSpinner label="Loading inquiry…" className="min-h-64" />;
  }

  if (!item) {
    return (
      <PortalPage eyebrow={eyebrow} title="Inquiry" backHref={supportHref} backLabel="Back to Support">
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error || "Inquiry not found."}
        </div>
      </PortalPage>
    );
  }

  const status = statusOf(item.status);
  const decided = status.label !== "Pending";
  const rejected = status.label === "Rejected";

  return (
    <PortalPage
      eyebrow={eyebrow}
      title={item.subject}
      badge={<StatusPill label={status.label} tone={status.tone} />}
      description={`Sent ${item.createdAt ? formatDate(item.createdAt) : "—"}`}
      backHref={supportHref}
      backLabel="Back to Support"
      actions={chatButton}
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
        <div className="flex flex-col gap-4">
          <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Your message
            </h2>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {item.message}
            </p>
          </section>

          <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {rejected ? "Reason from Support" : "Response from Support"}
            </h2>
            {decided ? (
              <div
                className={
                  rejected
                    ? "mt-2 rounded-md border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/40"
                    : "mt-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40"
                }
              >
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                  {item.resolutionNote ||
                    (rejected ? "Your inquiry was rejected." : "Your inquiry was resolved.")}
                </p>
              </div>
            ) : (
              <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Our team is reviewing your inquiry. You&apos;ll get an email and a notification
                when there&apos;s an update.
              </p>
            )}
          </section>
        </div>

        <aside className="rounded-2xl border bg-card p-4 text-sm shadow-sm sm:p-5">
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Details
          </h2>
          <dl className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                <StatusPill label={status.label} tone={status.tone} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Sent</dt>
              <dd className="text-foreground">{item.createdAt ? formatDate(item.createdAt) : "—"}</dd>
            </div>
            {decided ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{rejected ? "Rejected" : "Resolved"}</dt>
                <dd className="text-right text-foreground">
                  {item.resolvedAt ? formatDate(item.resolvedAt) : "—"}
                  {item.resolvedBy?.name ? (
                    <span className="block text-xs text-muted-foreground">by {item.resolvedBy.name}</span>
                  ) : null}
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-4 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
            Need to add something? Continue the conversation with our team in Chat.
          </p>
        </aside>
      </div>
    </PortalPage>
  );
}

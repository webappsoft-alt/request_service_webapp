"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, MessageCircle, Plus } from "lucide-react";
import { getData } from "@/components/api/apiFuntions";
import { supportInquiriesApi } from "@/components/api/ApiRoutesFile";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { PortalDataTable } from "@/components/portal/portal-data-table";
import { PortalPage } from "@/components/portal/portal-page";
import { StatusPill } from "@/components/portal/status-pill";
import { subscribeRealtime } from "@/components/realtime/realtime-provider";
import { ContactForm } from "@/components/contact/contact-form";
import { CustomerContactPanel, CustomerFaqPanel } from "@/components/account/customer-help-panels";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CenteredSpinner } from "@/components/ui/spinner";
import { customerPaths } from "@/lib/customer-paths";
import { formatShortDate } from "@/lib/format";

export type SupportInquiry = {
  id: string;
  subject: string;
  message: string;
  status: "NEW" | "RESOLVED" | "REJECTED" | string;
  resolutionNote?: string;
  resolvedAt?: string | null;
  resolvedBy?: { name?: string } | null;
  createdAt?: string;
};

const STATUS: Record<string, { label: string; tone: "warning" | "success" | "danger" }> = {
  NEW: { label: "Pending", tone: "warning" },
  RESOLVED: { label: "Resolved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
};

export function statusOf(status: string) {
  return STATUS[String(status || "NEW").toUpperCase()] ?? STATUS.NEW;
}

function parseList(response: unknown): SupportInquiry[] {
  const root = (response ?? {}) as { data?: unknown };
  return Array.isArray(root.data) ? (root.data as SupportInquiry[]) : [];
}

async function fetchInquiries(): Promise<{ items: SupportInquiry[] } | { error: string }> {
  try {
    const response = await getData(supportInquiriesApi.list, undefined, {
      silent: true,
      force: true,
    });
    return { items: parseList(response) };
  } catch (err) {
    return { error: extractErrorMessage(err) };
  }
}

type SupportViewProps = {
  /** Direct chat with the support team (Customer or Pro messages). */
  chatHref?: string;
  /** Small heading above the title. */
  eyebrow?: string;
  /** Support list path; each inquiry opens at `${supportHref}/<id>`. */
  supportHref?: string;
  /** Customer portal "Help & support": FAQs + ways to reach us beside the inquiries. */
  showHelp?: boolean;
};

/** Contact Us inquiries of the signed-in Customer or Pro, with the team's responses. */
export function CustomerSupportView({
  chatHref = customerPaths.supportChat,
  eyebrow = "Account",
  supportHref = customerPaths.support,
  showHelp = false,
}: SupportViewProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legacyId = searchParams.get("inquiry") ?? "";

  const [items, setItems] = useState<SupportInquiry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);

  const load = useCallback(
    () =>
      fetchInquiries().then((result) => {
        if ("items" in result) {
          setItems(result.items);
          setError(null);
        } else {
          setError(result.error);
        }
        setLoaded(true);
      }),
    [],
  );

  useEffect(() => {
    let alive = true;
    void fetchInquiries().then((result) => {
      if (!alive) return;
      if ("items" in result) setItems(result.items);
      else setError(result.error);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Admin resolve / reject arrives as a NEW_NOTIFICATION over the socket.
  useEffect(
    () =>
      subscribeRealtime((detail) => {
        if (detail?.type !== "NEW_NOTIFICATION") return;
        const payload = (detail.payload ?? {}) as { type?: string };
        if (payload.type === "SUPPORT_INQUIRY_UPDATED") void load();
      }),
    [load],
  );

  const openInquiry = useCallback(
    (id: string) => router.push(`${supportHref}/${encodeURIComponent(id)}`),
    [router, supportHref],
  );

  // Older notification links used ?inquiry=<id>; send them to the detail page.
  useEffect(() => {
    if (legacyId) router.replace(`${supportHref}/${encodeURIComponent(legacyId)}`);
  }, [legacyId, router, supportHref]);

  const pendingCount = items.filter((item) => statusOf(item.status).label === "Pending").length;

  const newInquiryButton = (
    <Button size="sm" variant="outline" onClick={() => setComposeOpen(true)}>
      <Plus className="size-4" />
      New inquiry
    </Button>
  );

  // The Contact form opens here, so Customers and Pros stay in their own portal.
  const composeDialog = (
    <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="bg-transparent">
          <DialogTitle>New inquiry</DialogTitle>
          <DialogDescription>
            Send a message to our support team. Their response shows up here.
          </DialogDescription>
        </DialogHeader>
        <ContactForm
          onSubmitted={() => {
            setComposeOpen(false);
            void load();
          }}
        />
      </DialogContent>
    </Dialog>
  );

  return (
    <PortalPage
      eyebrow={eyebrow}
      title={showHelp ? "Help & support" : "Support"}
      description={
        showHelp
          ? "Answers to common questions, your inquiries and our team's responses."
          : "Inquiries you sent through the Contact form and our team's responses."
      }
      actions={
        <div className="flex flex-wrap gap-2">
          {newInquiryButton}
          <Button asChild size="sm">
            <Link href={chatHref}>
              <MessageCircle className="size-4" />
              Chat with Support
            </Link>
          </Button>
        </div>
      }
    >
      <div className={showHelp ? "grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]" : "contents"}>
      <div className={showHelp ? "min-w-0 space-y-4" : "contents"}>
      {!loaded ? (
        <CenteredSpinner label="Loading inquiries…" className="min-h-64" />
      ) : error && !items.length ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      ) : (
        <>
          {pendingCount > 0 ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {pendingCount} {pendingCount === 1 ? "inquiry is" : "inquiries are"} awaiting review by
              our support team.
            </div>
          ) : null}
          <PortalDataTable
            filename="support-inquiries"
            countLabel="Inquiries"
            searchPlaceholder="Search inquiries…"
            rows={items}
            rowKey={(row) => row.id}
            onRowClick={(row) => openInquiry(row.id)}
            empty="You haven't sent any inquiries yet."
            columns={[
              {
                id: "subject",
                header: "Subject",
                sortValue: (row) => row.subject,
                searchValue: (row) => `${row.subject} ${row.message}`,
                exportValue: (row) => row.subject,
                cell: (row) => (
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{row.subject}</p>
                    <p className="max-w-88 truncate text-xs text-muted-foreground">
                      {row.message}
                    </p>
                  </div>
                ),
              },
              {
                id: "date",
                header: "Date",
                sortValue: (row) => row.createdAt || "",
                exportValue: (row) => row.createdAt || "",
                cell: (row) => (
                  <span className="text-muted-foreground">
                    {row.createdAt ? formatShortDate(row.createdAt) : "—"}
                  </span>
                ),
              },
              {
                id: "status",
                header: "Status",
                sortValue: (row) => statusOf(row.status).label,
                exportValue: (row) => statusOf(row.status).label,
                cell: (row) => {
                  const s = statusOf(row.status);
                  return <StatusPill label={s.label} tone={s.tone} />;
                },
              },
            ]}
            actions={(row) => [
              {
                label: "View details",
                onSelect: () => openInquiry(row.id),
                icon: <Eye className="size-3.5" />,
                quick: true,
              },
              {
                label: "Continue in Chat",
                href: chatHref,
                icon: <MessageCircle className="size-3.5" />,
              },
            ]}
          />
        </>
      )}
      </div>
      {showHelp ? (
        <aside className="space-y-4">
          <CustomerFaqPanel />
          <CustomerContactPanel chatHref={chatHref} />
        </aside>
      ) : null}
      </div>

      {composeDialog}
    </PortalPage>
  );
}


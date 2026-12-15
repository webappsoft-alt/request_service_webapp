"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { FileText, Loader2, Pencil, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { ATTACHMENT_ACCEPT_ATTRIBUTE, extractUploadedUrl, uploadAnyFile } from "@/components/api/uploadFile";
import { COVERAGE, WarrantyDialog, labelOf } from "@/components/account/customer-home-dialogs";
import { useCustomerHome } from "@/components/account/use-customer-home";
import { PAGE_SIZE, usePaged, useServerPage } from "@/components/account/use-customer-orders";
import { useConfirmRemove } from "@/components/account/use-confirm-remove";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { invalidateCached } from "@/lib/client-cache";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import {
  deleteCustomerDocument,
  listCustomerDocumentsPage,
  saveCustomerDocument,
  type CustomerDocument,
  type CustomerDocumentsPage,
  type DocumentKind,
  type HomeWarranty,
} from "@/lib/api/customer-portal";
import { customerPaths } from "@/lib/customer-paths";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const DOCUMENT_KINDS: { value: DocumentKind; label: string }[] = [
  { value: "service_report", label: "Service report" },
  { value: "receipt", label: "Receipt" },
  { value: "warranty", label: "Warranty" },
  { value: "permit", label: "Permit" },
  { value: "manual", label: "Manual" },
  { value: "photo", label: "Photo" },
  { value: "other", label: "Other" },
];

/** A list in its own window, opened from the Service history header. */
function Panel({
  title,
  description,
  icon,
  action,
  onClose,
  children,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  action: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {icon}
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end">{action}</div>
        <div className="min-h-32">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** Empty list inside the window. */
function PanelEmpty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-input px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

/* ───────────── documents ───────────── */

function UploadDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (doc: CustomerDocument) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<DocumentKind>("service_report");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!file) {
      toast.error("Choose a file first.");
      return;
    }
    setBusy(true);
    try {
      const uploaded = await uploadAnyFile(file);
      const url = extractUploadedUrl(uploaded.data);
      if (!url) throw new Error("The upload didn't return a link. Try again.");
      const doc = await saveCustomerDocument({
        title: title.trim() || file.name,
        kind: file.type.startsWith("image/") && kind === "service_report" ? "photo" : kind,
        url,
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
      });
      toast.success("Document saved");
      onSaved(doc);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a document</DialogTitle>
          <DialogDescription>PDF or photo — reports, receipts, permits, manuals. Only you can see your documents here.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">File</span>
            <Input
              type="file"
              accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
              onChange={(event) => {
                const next = event.target.files?.[0] || null;
                setFile(next);
                if (next && !title) setTitle(next.name.replace(/\.[^.]+$/, ""));
              }}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Name</span>
              <Input value={title} maxLength={160} placeholder="e.g. Furnace install receipt" onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Type</span>
              <OptionSelect aria-label="Document type" value={kind} options={DOCUMENT_KINDS} onValueChange={(next) => setKind(next as DocumentKind)} />
            </label>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !file}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              Upload
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const DOCS_KEY = "customer:documents:";

/** The customer's own uploaded documents (stored per account; soft delete), 10 per request. */
export function CustomerDocumentsPanel({ onClose }: { onClose: () => void }) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<DocumentKind | "all">("all");
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState("");
  const confirmRemove = useConfirmRemove();
  // One page per request (cached per page); the page on screen stays while the next loads.
  const { data, loading, error } = useServerPage<CustomerDocumentsPage>(`${DOCS_KEY}${kind}:${page}`, "documents", () =>
    listCustomerDocumentsPage({ page, limit: PAGE_SIZE, kind }),
  );
  const docs = data?.items || [];
  const counts = data?.counts || {};
  const allCount = Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);
  const kindsWithDocs = DOCUMENT_KINDS.filter((k) => (counts[k.value] || 0) > 0);
  // After a remove the last page can be empty: step back to the new last page.
  if (data && !loading && page > 1 && page > data.pagination.totalPages) setPage(data.pagination.totalPages);
  // The last document of the chosen kind was removed: back to all documents.
  if (data && !loading && kind !== "all" && !counts[kind]) {
    setKind("all");
    setPage(1);
  }
  /** Saved lists changed: drop every cached page; the page on screen reloads. */
  const reload = () => invalidateCached(DOCS_KEY);

  function remove(doc: CustomerDocument) {
    confirmRemove.ask({
      title: "Remove this document?",
      description: `“${doc.title}” will be removed from your documents.`,
      action: async () => {
        setRemoving(doc._id);
        try {
          await deleteCustomerDocument(doc._id);
          reload();
          toast.success("Removed");
        } catch (err) {
          toast.error(extractErrorMessage(err));
        } finally {
          setRemoving("");
        }
      },
    });
  }

  return (
    <Panel
      title="Documents"
      description="Reports, receipts, permits and manuals. Invoices from your pros stay in Billing."
      onClose={onClose}
      icon={<FileText className="size-4 text-primary" aria-hidden />}
      action={
        <Button size="sm" onClick={() => setAdding(true)} disabled={!data}>
          <Plus className="size-3.5" /> Add document
        </Button>
      }
    >
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !data ? (
        <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </p>
      ) : !allCount ? (
        <PanelEmpty>No documents yet.</PanelEmpty>
      ) : (
        <>
          {kindsWithDocs.length > 1 ? (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {[{ value: "all" as const, label: "All", count: allCount }, ...kindsWithDocs.map((k) => ({ ...k, count: counts[k.value] || 0 }))].map(
                (chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    aria-pressed={kind === chip.value}
                    onClick={() => {
                      setKind(chip.value);
                      setPage(1);
                    }}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs font-medium",
                      kind === chip.value ? "border-primary bg-primary text-primary-foreground" : "border-input hover:border-primary/40",
                    )}
                  >
                    {chip.label} {chip.count}
                  </button>
                ),
              )}
            </div>
          ) : null}
          <ul aria-busy={loading} className={cn("divide-y divide-input transition-opacity", loading && "opacity-60")}>
            {docs.map((doc) => (
              <li key={doc._id} className="flex items-center gap-2 py-2">
                <a href={doc.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 hover:text-primary">
                  <span className="block truncate text-sm font-medium">{doc.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {labelOf(DOCUMENT_KINDS, doc.kind)}
                    {doc.createdAt ? ` · ${formatShortDate(doc.createdAt)}` : ""}
                  </span>
                </a>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${doc.title}`}
                  disabled={removing === doc._id}
                  onClick={() => void remove(doc)}
                >
                  {removing === doc._id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                </Button>
              </li>
            ))}
          </ul>
          <PortalPagination
            className="px-0 sm:flex-col"
            page={page}
            pageSize={PAGE_SIZE}
            total={data.pagination.total}
            totalPages={data.pagination.totalPages}
            onPageChange={setPage}
            itemName="documents"
          />
        </>
      )}
      {adding ? (
        <UploadDialog
          onClose={() => setAdding(false)}
          onSaved={() => {
            // Newest first: show page 1 of all documents with the new one at the top.
            setAdding(false);
            setKind("all");
            setPage(1);
            reload();
          }}
        />
      ) : null}
      {confirmRemove.dialog}
    </Panel>
  );
}

/* ───────────── warranties ───────────── */

const DAY = 24 * 60 * 60 * 1000;

function warrantyState(endsAt?: string | null) {
  if (!endsAt) return { label: "No end date", tone: "muted" as const };
  const left = new Date(endsAt).getTime() - Date.now();
  if (left < 0) return { label: `Ended ${formatShortDate(endsAt)}`, tone: "ended" as const };
  if (left < 60 * DAY) return { label: `Ends ${formatShortDate(endsAt)}`, tone: "soon" as const };
  return { label: `Until ${formatShortDate(endsAt)}`, tone: "active" as const };
}

/** Warranties the customer tracks, plus warranty dates entered on equipment in My home. */
export function CustomerWarrantyPanel({ onClose }: { onClose: () => void }) {
  const { home, error, saving, saveSection } = useCustomerHome();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const confirmRemove = useConfirmRemove();
  const warranties = useMemo(() => home?.warranties || [], [home]);
  // One list (your warranties by end date, then equipment warranty dates), 10 per page.
  const rows = useMemo(() => {
    const endOf = (value?: string | null) => (value ? new Date(value).getTime() : Infinity);
    const own = warranties
      .map((item, index) => ({ kind: "own" as const, item, index }))
      .sort((a, b) => endOf(a.item.endsAt) - endOf(b.item.endsAt));
    const fromEquipment = (home?.equipment || [])
      .filter((item) => item.warrantyUntil)
      .map((item) => ({ kind: "equipment" as const, item }));
    return [...own, ...fromEquipment];
  }, [warranties, home]);
  const paged = usePaged(rows);

  async function save(value: HomeWarranty) {
    const list = [...warranties];
    if (typeof editing === "number") list[editing] = value;
    else list.push(value);
    if (await saveSection("warranties", list)) setEditing(null);
  }
  function remove(index: number) {
    confirmRemove.ask({
      title: "Remove this warranty?",
      description: `“${warranties[index]?.title || "This warranty"}” will be removed from your warranties.`,
      action: () => saveSection(
        "warranties",
        warranties.filter((_, i) => i !== index),
        "Removed",
      ),
    });
  }

  const toneClass = { muted: "text-muted-foreground", ended: "text-muted-foreground line-through", soon: "text-amber-600 dark:text-amber-400", active: "text-foreground" };

  return (
    <Panel
      title="Warranties"
      description="Labor and parts warranties from your jobs, and home or manufacturer warranties."
      onClose={onClose}
      icon={<ShieldCheck className="size-4 text-primary" aria-hidden />}
      action={
        <Button size="sm" onClick={() => setEditing("new")} disabled={!home}>
          <Plus className="size-3.5" /> Add warranty
        </Button>
      }
    >
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !home ? (
        <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </p>
      ) : !rows.length ? (
        <PanelEmpty>No warranties yet.</PanelEmpty>
      ) : (
        <>
        <ul className="divide-y divide-input">
          {paged.pageItems.map((row) => {
            if (row.kind === "equipment") {
              const item = row.item;
              const state = warrantyState(item.warrantyUntil);
              return (
                <li key={`eq-${item._id || item.name}`} className="py-2">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    From{" "}
                    <Link href={customerPaths.myHome} className="text-primary hover:underline">
                      My home
                    </Link>{" "}
                    equipment
                  </span>
                  <span className={cn("block text-xs", toneClass[state.tone])}>{state.label}</span>
                </li>
              );
            }
            const { item, index } = row;
            const state = warrantyState(item.endsAt);
            return (
              <li key={item._id || index} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[labelOf(COVERAGE, item.coverage), item.providerName].filter(Boolean).join(" · ")}
                  </span>
                  <span className={cn("block text-xs", toneClass[state.tone])}>{state.label}</span>
                </span>
                <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${item.title}`} onClick={() => setEditing(index)}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${item.title}`}
                  disabled={saving}
                  onClick={() => void remove(index)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
        <PortalPagination className="px-0 sm:flex-col" page={paged.page} pageSize={paged.pageSize} total={paged.total} onPageChange={paged.setPage} itemName="warranties" />
        </>
      )}
      {editing !== null ? (
        <WarrantyDialog
          key={String(editing)}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          initial={typeof editing === "number" ? warranties[editing] : { title: "", coverage: "parts_labor" }}
          equipment={home?.equipment || []}
          saving={saving}
          onSave={(value) => void save(value)}
        />
      ) : null}
      {confirmRemove.dialog}
    </Panel>
  );
}

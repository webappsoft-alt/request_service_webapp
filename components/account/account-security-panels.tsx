"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Download, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/auth/password-input";
import { handleUserLogout, putData, showApiErrorToast } from "@/components/api/apiFuntions";
import { userApi } from "@/components/api/ApiRoutesFile";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { SettingsCard } from "@/components/account/settings-tabs";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  closeAccount,
  downloadMyDataPdf,
  getCloseAccountInfo,
  getSignInActivityPage,
  type CloseAccountInfo,
  type SignInPage,
} from "@/lib/api/customer-portal";
import { rememberSignedOutNotice } from "@/lib/signed-out-notice";
import { cn } from "@/lib/utils";

/* Used by the customer and the Pro Settings pages. */

/* ───────────── password ───────────── */

export function ChangePasswordForm() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (oldPassword.length < 1) {
      toast.error("Enter your current password.");
      return;
    }
    // Same rule as signup and the server (/user/update-password).
    if (newPassword.length < 8 || /\s/.test(newPassword)) {
      toast.error("Password must be at least 8 characters and can't contain spaces");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    if (oldPassword === newPassword) {
      toast.error("New password must be different from your current password.");
      return;
    }

    setSaving(true);
    try {
      await putData(userApi.updatePassword, { oldPassword, newPassword }, { silent: true });
      // The server ends every session on a password change, this one included.
      rememberSignedOutNotice("Password updated. Please sign in with your new password.");
      handleUserLogout({ silent: true, localOnly: true });
    } catch (error) {
      showApiErrorToast(error, "Could not update your password.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <div className="rounded-xl border border-input bg-muted/40 px-4 py-3 text-sm leading-6 text-muted-foreground">
        Choose a strong password you do not use elsewhere. After you change it, you sign in again on all your devices.
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="settings-old-password">Current password</FieldLabel>
          <PasswordInput
            id="settings-old-password"
            autoComplete="current-password"
            placeholder="Enter your current password"
            value={oldPassword}
            onChange={(event) => setOldPassword(event.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="settings-new-password">New password</FieldLabel>
          <PasswordInput
            id="settings-new-password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            minLength={8}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="settings-confirm-password">Confirm new password</FieldLabel>
          <PasswordInput
            id="settings-confirm-password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            minLength={8}
          />
        </Field>
      </FieldGroup>

      <div className="flex flex-wrap items-center gap-3 border-t border-input pt-5">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Updating…
            </>
          ) : (
            "Update password"
          )}
        </Button>
      </div>
    </form>
  );
}

/* ───────────── recent sign-ins ───────────── */

const SIGN_INS_PER_PAGE = 10;
const signInDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const signInTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** "Dec 15, 2026 4:14 PM"; on phones the time goes under the day. */
function SignInWhen({ at }: { at: string }) {
  const date = new Date(at);
  if (!at || Number.isNaN(date.getTime())) return null;
  return (
    <>
      <span className="whitespace-nowrap">{signInDay.format(date)}</span>{" "}
      <span className="whitespace-nowrap">{signInTime.format(date)}</span>
    </>
  );
}

function SignInResult({ status }: { status: string }) {
  if (!status || status === "SUCCESS") return <span className="text-muted-foreground">Signed in</span>;
  return <span className="font-medium text-destructive">{status === "LOCKED" ? "Locked" : "Failed"}</span>;
}

/** Newest first, 10 per page; each page is loaded when it is opened. */
export function RecentSignIns() {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<SignInPage | null>(null);
  const [error, setError] = useState("");
  const loading = !error && loaded?.page !== page;

  useEffect(() => {
    let cancelled = false;
    getSignInActivityPage(page, SIGN_INS_PER_PAGE)
      .then((result) => {
        if (cancelled) return;
        // Old sign-ins are removed after 90 days: the last page can disappear while this is open.
        if (page > result.totalPages) setPage(result.totalPages);
        else setLoaded({ ...result, page });
      })
      .catch((err) => !cancelled && setError(extractErrorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [page, attempt]);

  return (
    <SettingsCard
      title="Recent sign-ins"
      icon={<ShieldCheck className="size-4 text-primary" aria-hidden />}
      description="The last 90 days. If you don't recognise one, change your password in the Password tab."
    >
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-destructive">{error}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      ) : !loaded ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
        </p>
      ) : !loaded.total ? (
        <p className="text-sm text-muted-foreground">No sign-ins recorded yet.</p>
      ) : (
        <>
          <table className={cn("w-full table-fixed text-left text-sm transition-opacity", loading && "opacity-50")} aria-busy={loading}>
            <thead>
              <tr className="border-b border-input text-xs text-muted-foreground">
                <th scope="col" className="pb-2 pr-3 font-medium">
                  Device
                </th>
                <th scope="col" className="hidden pb-2 pr-3 font-medium sm:table-cell">
                  Location
                </th>
                <th scope="col" className="w-28 pb-2 pr-3 font-medium sm:w-48">
                  When
                </th>
                <th scope="col" className="w-18 pb-2 text-right font-medium sm:w-24">
                  Result
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-input">
              {loaded.items.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3 align-top">
                    <span className="block font-medium wrap-break-word">{row.device || "Unknown device"}</span>
                    {row.isNewDevice ? <span className="block text-xs text-muted-foreground">New device</span> : null}
                    <span className="block text-xs text-muted-foreground sm:hidden">{row.location || "Location unknown"}</span>
                  </td>
                  <td className="hidden truncate py-2.5 pr-3 align-top text-muted-foreground sm:table-cell">{row.location || "Unknown"}</td>
                  <td className="py-2.5 pr-3 align-top tabular-nums text-muted-foreground"><SignInWhen at={row.at} /></td>
                  <td className="py-2.5 text-right align-top">
                    <SignInResult status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PortalPagination
            className="mt-1 px-0"
            page={page}
            pageSize={SIGN_INS_PER_PAGE}
            total={loaded.total}
            totalPages={loaded.totalPages}
            onPageChange={setPage}
            itemName="sign-ins"
          />
        </>
      )}
    </SettingsCard>
  );
}

/* ───────────── your data + close account ───────────── */

function CloseAccountDialog({ onClose }: { onClose: () => void }) {
  const [info, setInfo] = useState<CloseAccountInfo | null>(null);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCloseAccountInfo()
      .then((result) => !cancelled && setInfo(result))
      .catch((err) => {
        if (cancelled) return;
        toast.error(extractErrorMessage(err));
        onClose();
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, []);

  async function submit() {
    if (!info) return;
    setBusy(true);
    try {
      const { restoreDays } = await closeAccount({ password, reason: reason.trim() });
      rememberSignedOutNotice(`Your account is closed. Sign in within ${restoreDays} days to get it back.`);
      handleUserLogout({ silent: true, localOnly: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close your account?</DialogTitle>
          <DialogDescription>
            {info
              ? `You'll be signed out on all your devices. Changed your mind? Sign in within ${info.restoreDays} days to get your account back.`
              : "Loading…"}
          </DialogDescription>
        </DialogHeader>
        {info ? (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {/* Pros only: their open work is closed for good after the hold. */}
            {info.workHoldDays ? (
              <ul className="list-disc space-y-1 rounded-lg border border-input bg-muted/40 py-3 pr-4 pl-8 text-sm text-muted-foreground">
                <li>Your listing is hidden and your team can&apos;t sign in.</li>
                <li>
                  Open jobs, estimates and invoices go on hold. After {info.workHoldDays} days they are closed and can&apos;t be reopened, even if you come
                  back later.
                </li>
              </ul>
            ) : null}
            {info.needsPassword ? (
              <Field>
                <FieldLabel htmlFor="close-password">Password</FieldLabel>
                <PasswordInput
                  id="close-password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Field>
            ) : null}
            <Field>
              <FieldLabel htmlFor="close-reason">Why are you leaving? (optional)</FieldLabel>
              <Input
                id="close-reason"
                placeholder="Tell us why, so we can improve"
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="close-confirm">Type CLOSE to confirm</FieldLabel>
              <Input id="close-confirm" placeholder="CLOSE" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
            </Field>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                Keep my account
              </Button>
              <Button type="submit" variant="destructive" disabled={busy || typed.trim() !== "CLOSE" || (info.needsPassword && !password)}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                Close account
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ActionRow({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  );
}

/** "Close account" with its confirm window, at the top right of the customer and Pro settings pages. */
export function CloseAccountButton({ className }: { className?: string }) {
  const [closing, setClosing] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={cn("h-8 text-destructive hover:text-destructive", className)}
        onClick={() => setClosing(true)}
      >
        <Trash2 className="size-3.5" /> Close account
      </Button>
      {closing ? <CloseAccountDialog onClose={() => setClosing(false)} /> : null}
    </>
  );
}

/** "Your data" settings tab: the account as a PDF. */
export function AccountDataPanel({ pro = false }: { pro?: boolean }) {
  const [downloading, setDownloading] = useState(false);

  async function download() {
    setDownloading(true);
    try {
      await downloadMyDataPdf();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <SettingsCard title="Your data" icon={<Download className="size-4 text-primary" aria-hidden />}>
      <ActionRow
        title="Download your data"
        text={
          pro
            ? "A PDF with your account, business details, services, customers, estimates, jobs, orders, invoices and payments."
            : "A PDF with your account, home, documents, orders, estimates, invoices and payments."
        }
      >
        <Button size="sm" variant="outline" disabled={downloading} onClick={() => void download()}>
          {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
          {downloading ? "Preparing PDF…" : "Download PDF"}
        </Button>
      </ActionRow>
    </SettingsCard>
  );
}

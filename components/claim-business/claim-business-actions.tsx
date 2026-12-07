"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Clock, KeyRound, Loader2, LogIn, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { postData, showApiErrorToast } from "@/components/api/apiFuntions";
import { publicApi } from "@/components/api/ApiRoutesFile";
import { AuthPhoneInput } from "@/components/auth/auth-phone-input";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ClaimActionState } from "@/lib/data/claim-businesses";

const PRO_LOGIN = "/pro/login";

type SendCodesResult = {
  maskedPhone: string;
  maskedEmail: string;
  phoneCodeLength: number;
  emailCodeLength: number;
  resendInSeconds: number;
};

const digitsOnly = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

/**
 * The action on a business page:
 * claim → "Claim Business" form · pending → waiting for review · set_password → "Set Password"
 * (code to the phone AND the email on the claim) · claimed → Claimed badge + Pro Login.
 */
export function ClaimBusinessActions({
  slug,
  businessName,
  initialState,
  openSetup = false,
}: {
  slug: string;
  businessName: string;
  initialState: ClaimActionState;
  /** Opened from the approval email (?setup=1): open the Set Password dialog right away. */
  openSetup?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<ClaimActionState>(initialState);
  const [claimOpen, setClaimOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(openSetup && initialState === "set_password");
  const [proEmail, setProEmail] = useState("");

  useEffect(() => setState(initialState), [initialState]);

  if (state === "claimed") {
    return (
      <div className="flex flex-col gap-3" data-testid="claim-state-claimed">
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <BadgeCheck className="size-5 shrink-0" aria-hidden="true" />
          Claimed: this business has a Pro account.
        </div>
        <Button asChild size="xl" variant="outline" className="w-full">
          <Link href={proEmail ? `${PRO_LOGIN}?email=${encodeURIComponent(proEmail)}` : PRO_LOGIN}>
            <LogIn aria-hidden="true" />
            Pro Login
          </Link>
        </Button>
      </div>
    );
  }

  if (state === "pending") {
    return (
      <div
        className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        data-testid="claim-state-pending"
      >
        <Clock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-semibold">Claim pending review.</span> Our team is checking the claim. Once it&apos;s
          approved, the owner gets an email to set a password.
        </p>
      </div>
    );
  }

  if (state === "set_password") {
    return (
      <div className="flex flex-col gap-3" data-testid="claim-state-set-password">
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            <span className="font-semibold">Claim approved.</span> Set your password to open your Pro account. We&apos;ll
            send a code to the phone and the email on the claim.
          </p>
        </div>
        <Button size="xl" className="w-full" onClick={() => setSetupOpen(true)} data-testid="set-password-button">
          <KeyRound aria-hidden="true" />
          Set Password
        </Button>
        <SetPasswordDialog
          slug={slug}
          businessName={businessName}
          open={setupOpen}
          onOpenChange={setSetupOpen}
          onDone={(email) => {
            setProEmail(email);
            setState("claimed");
            router.refresh();
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3" data-testid="claim-state-claim">
      <Button size="xl" className="w-full" onClick={() => setClaimOpen(true)} data-testid="claim-business-button">
        <BadgeCheck aria-hidden="true" />
        Claim Business
      </Button>
      <p className="text-xs leading-5 text-muted-foreground">
        Free. Our team reviews every claim. Once approved you set a password and manage the business as a Pro.
      </p>
      <ClaimDialog
        slug={slug}
        businessName={businessName}
        open={claimOpen}
        onOpenChange={setClaimOpen}
        onDone={() => {
          setState("pending");
          router.refresh();
        }}
      />
    </div>
  );
}

function ClaimDialog({
  slug,
  businessName,
  open,
  onOpenChange,
  onDone,
}: {
  slug: string;
  businessName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fullName.trim().length < 2) return toast.error("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error("Enter a valid email address.");
    if (phone.replace(/\D/g, "").length < 10) return toast.error("Enter your mobile number.");
    setBusy(true);
    try {
      await postData(
        publicApi.claimBusinessSubmit(slug),
        { fullName: fullName.trim(), email: email.trim(), phone, notes: notes.trim() },
        { silent: true, skipLogoutOn401: true, token: null },
      );
      toast.success("Claim sent. We'll email you once it's approved.");
      onOpenChange(false);
      onDone();
    } catch (error) {
      showApiErrorToast(error, "Couldn't send the claim. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Claim {businessName}</DialogTitle>
          <DialogDescription>
            Tell us who you are. After approval we&apos;ll send one code to this phone and one to this email before you
            set a password.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" data-testid="claim-form">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="claim-name">Full name</Label>
            <Input id="claim-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="claim-email">Business email</Label>
            <Input id="claim-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={160} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="claim-phone">Mobile phone</Label>
            <AuthPhoneInput id="claim-phone" value={phone} onChange={setPhone} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="claim-notes">
              Notes <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="claim-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="e.g. I'm the owner; my license number is…"
            />
          </div>
          <Button type="submit" size="xl" disabled={busy} className="w-full">
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <BadgeCheck aria-hidden="true" />}
            {busy ? "Sending…" : "Send claim"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SetPasswordDialog({
  slug,
  businessName,
  open,
  onOpenChange,
  onDone,
}: {
  slug: string;
  businessName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (email: string) => void;
}) {
  const [sent, setSent] = useState<SendCodesResult | null>(null);
  const [phoneCode, setPhoneCode] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  async function sendCodes() {
    setBusy(true);
    try {
      const res = await postData<{ data?: SendCodesResult }>(publicApi.claimBusinessSendCodes(slug), {}, { silent: true, skipLogoutOn401: true, token: null });
      const data = res?.data;
      if (!data) throw new Error("No response");
      setSent(data);
      setPhoneCode("");
      setEmailCode("");
      setResendIn(data.resendInSeconds || 60);
      toast.success(`Codes sent to ${data.maskedPhone} and ${data.maskedEmail}.`);
    } catch (error) {
      showApiErrorToast(error, "Couldn't send the codes. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sent) return;
    if (phoneCode.length !== sent.phoneCodeLength) return toast.error(`Enter the ${sent.phoneCodeLength}-digit code from the text message.`);
    if (emailCode.length !== sent.emailCodeLength) return toast.error(`Enter the ${sent.emailCodeLength}-digit code from the email.`);
    if (password.length < 8 || /\s/.test(password)) return toast.error("Password must be at least 8 characters and can't contain spaces.");
    if (password !== confirm) return toast.error("Passwords don't match.");
    setBusy(true);
    try {
      const res = await postData<{ data?: { email: string } }>(
        publicApi.claimBusinessComplete(slug),
        { phoneCode, emailCode, password },
        { silent: true, skipLogoutOn401: true, token: null },
      );
      const email = res?.data?.email || "";
      setDone(email);
      toast.success("Password set. Your Pro account is ready.");
      onDone(email);
    } catch (error) {
      showApiErrorToast(error, "Couldn't set the password. Check both codes and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{done !== null ? "You're all set" : `Set your password · ${businessName}`}</DialogTitle>
          <DialogDescription>
            {done !== null
              ? "Your Pro account is ready. Sign in any time to update your profile and receive jobs."
              : "For your security, enter the code we text to your phone and the code we email you."}
          </DialogDescription>
        </DialogHeader>

        {done !== null ? (
          <Button asChild size="xl" className="w-full">
            <Link href={done ? `${PRO_LOGIN}?email=${encodeURIComponent(done)}` : PRO_LOGIN}>
              <LogIn aria-hidden="true" />
              Go to Pro Login
            </Link>
          </Button>
        ) : !sent ? (
          <div className="flex flex-col gap-4" data-testid="setup-step-send">
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Smartphone className="size-4 text-primary" aria-hidden="true" /> A 4-digit code by text to the claim phone
              </li>
              <li className="flex items-center gap-2">
                <Mail className="size-4 text-primary" aria-hidden="true" /> A 6-digit code by email to the claim email
              </li>
            </ul>
            <Button size="xl" className="w-full" onClick={sendCodes} disabled={busy} data-testid="send-codes-button">
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
              {busy ? "Sending codes…" : "Send codes"}
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4" data-testid="setup-step-verify">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="setup-phone-code" className="flex items-center gap-1.5">
                  <Smartphone className="size-3.5" aria-hidden="true" /> Text code
                </Label>
                <Input
                  id="setup-phone-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(digitsOnly(e.target.value, sent.phoneCodeLength))}
                  placeholder={"•".repeat(sent.phoneCodeLength)}
                  className="h-11 text-center text-lg font-semibold tracking-[0.4em]"
                />
                <p className="truncate text-xs text-muted-foreground">Sent to {sent.maskedPhone}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="setup-email-code" className="flex items-center gap-1.5">
                  <Mail className="size-3.5" aria-hidden="true" /> Email code
                </Label>
                <Input
                  id="setup-email-code"
                  inputMode="numeric"
                  value={emailCode}
                  onChange={(e) => setEmailCode(digitsOnly(e.target.value, sent.emailCodeLength))}
                  placeholder={"•".repeat(sent.emailCodeLength)}
                  className="h-11 text-center text-lg font-semibold tracking-[0.3em]"
                />
                <p className="truncate text-xs text-muted-foreground">Sent to {sent.maskedEmail}</p>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="setup-password">New password</Label>
              <PasswordInput id="setup-password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              <p className="text-xs text-muted-foreground">At least 8 characters, no spaces.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="setup-confirm">Confirm password</Label>
              <PasswordInput id="setup-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </div>
            <Button type="submit" size="xl" className="w-full" disabled={busy} data-testid="complete-setup-button">
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
              {busy ? "Setting password…" : "Verify codes & set password"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Didn&apos;t get them?{" "}
              <button
                type="button"
                className="font-semibold text-primary underline-offset-4 hover:underline disabled:pointer-events-none disabled:opacity-50"
                onClick={sendCodes}
                disabled={busy || resendIn > 0}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend codes"}
              </button>
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

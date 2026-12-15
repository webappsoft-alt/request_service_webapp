"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  Suspense,
  type ComponentProps,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Smartphone } from "lucide-react";
import { toast } from "sonner";
import { AuthShell, authLinkClass } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { useAppDispatch } from "@/store/hooks";
import {
  setCredentials,
  toAuthCredentials,
} from "@/store/authSlice";
import { postData, showApiErrorToast } from "@/components/api/apiFuntions";
import { authApi } from "@/components/api/ApiRoutesFile";
import {
  TurnstileField,
  turnstileEnabled,
  type TurnstileInstance,
} from "@/components/auth/turnstile-field";
import {
  clearPendingRegistration,
  clearSignupCheck,
  isSignupCheckFresh,
  readSignupCheck,
  OTP_RESEND_SECONDS,
  readPendingRegistration,
  REGISTRATION_OTP_LENGTH,
  savePendingRegistration,
  type PendingRegistration,
} from "@/lib/auth/pending-registration";
import { isReferralCodeError } from "@/lib/auth/referral-code";
import type { DemoRole } from "@/lib/auth/demo-session";
import { proPaths } from "@/lib/pro-paths";
import { cn } from "@/lib/utils";

const OTP_LENGTH = REGISTRATION_OTP_LENGTH;

export function OtpBoxes({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] || "");

  function focusAt(index: number) {
    const el = inputsRef.current[index];
    if (!el) return;
    el.focus();
    el.select();
  }

  function updateDigit(index: number, raw: string) {
    const char = raw.replace(/\D/g, "").slice(-1);
    const next = digits.map((d, i) => (i === index ? char : d));
    onChange(next.join("").slice(0, OTP_LENGTH));
    if (char && index < OTP_LENGTH - 1) focusAt(index + 1);
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (digits[index]) {
        onChange(digits.map((d, i) => (i === index ? "" : d)).join(""));
        return;
      }
      if (index > 0) {
        onChange(digits.map((d, i) => (i === index - 1 ? "" : d)).join(""));
        focusAt(index - 1);
      }
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusAt(index - 1);
    }
    if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      event.preventDefault();
      focusAt(index + 1);
    }
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    onChange(pasted);
    focusAt(Math.min(pasted.length, OTP_LENGTH - 1));
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={digit}
          disabled={disabled}
          aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
          onChange={(event) => updateDigit(index, event.target.value)}
          onKeyDown={(event) => onKeyDown(index, event)}
          onPaste={onPaste}
          onFocus={(event) => event.currentTarget.select()}
          className={cn(
            "h-12 w-10 rounded-xl border-2 text-center text-xl font-semibold text-foreground outline-none transition-all sm:h-14 sm:w-12 sm:rounded-2xl sm:text-2xl",
            digit
              ? "border-primary bg-primary/5 shadow-[0_0_0_3px_rgba(0,63,125,0.12)]"
              : "border-input bg-[#f7f9fc]",
            "focus:border-primary focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,63,125,0.18)]",
            "disabled:cursor-not-allowed disabled:opacity-60",
          )}
        />
      ))}
    </div>
  );
}

function OtpVerificationFormInner({
  role = "customer",
}: {
  role?: DemoRole;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const isProvider = role === "provider";

  const emailFromQuery = searchParams.get("email")?.trim() || "";
  const [pending, setPending] = useState<PendingRegistration | null>(null);
  const email = emailFromQuery || pending?.email || "";
  const phone = pending?.phone || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  // The register page just texted a code, so resend starts on the cooldown.
  const [resendSeconds, setResendSeconds] = useState(OTP_RESEND_SECONDS);
  // A verified code can't be used twice: keep the proof so a failed register can retry.
  const [verificationToken, setVerificationToken] = useState("");
  // Cloudflare Turnstile: the signup form's token is used once; when it's gone or expired the
  // widget appears here for a new one (and stays, refreshing itself, once shown).
  const [humanCheck, setHumanCheck] = useState<{ token: string; at: number } | null>(null);
  const [humanCheckRead, setHumanCheckRead] = useState(false);
  const [showHumanCheck, setShowHumanCheck] = useState(false);
  const humanCheckRef = useRef<TurnstileInstance | undefined>(undefined);

  const registerHref = isProvider ? proPaths.join : "/register";
  const nextPath = searchParams.get("next")?.trim() || "";
  const safeNext =
    !isProvider &&
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//")
      ? nextPath
      : null;
  const successHref = isProvider
    ? proPaths.dashboard
    : safeNext || "/";
  // "Go back to sign up" keeps the return page and the referral code.
  const registerQuery = new URLSearchParams();
  if (safeNext) registerQuery.set("next", safeNext);
  if (pending?.kind === "customer" && pending.referralCode) registerQuery.set("ref", pending.referralCode);
  const registerHrefWithNext = registerQuery.size ? `${registerHref}?${registerQuery}` : registerHref;

  useEffect(() => {
    const draft = readPendingRegistration();
    if (draft && draft.kind !== (isProvider ? "provider" : "customer")) {
      setPending(null);
      return;
    }
    setPending(draft);
  }, [isProvider]);

  useEffect(() => {
    const draft = readPendingRegistration();
    if ((!emailFromQuery && !draft?.email) || !draft?.phone) {
      toast.error("Start registration again to receive a verification code.");
      router.replace(registerHref);
    }
  }, [emailFromQuery, registerHref, router]);

  useEffect(() => {
    const saved = readSignupCheck();
    setHumanCheck(saved);
    setShowHumanCheck(!saved);
    setHumanCheckRead(true);
  }, []);

  /** A new token is needed (the last one was sent, or it expired): show / refresh the widget. */
  function askForHumanCheck() {
    clearSignupCheck();
    setHumanCheck(null);
    if (showHumanCheck) humanCheckRef.current?.reset();
    setShowHumanCheck(true);
  }

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(
      () => setResendSeconds((value) => value - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function finalizeAccount(code: string) {
    if (!email) return;
    const draft = pending || readPendingRegistration();
    if (!draft) {
      toast.error("Registration details expired. Start again.");
      router.replace(registerHref);
      return;
    }

    const check = turnstileEnabled ? humanCheck : null;
    if (turnstileEnabled && (!check || !isSignupCheckFresh(check.at))) {
      askForHumanCheck();
      toast.error("Please complete the verification check, then tap Verify again.");
      return;
    }

    setLoading(true);
    let sentCheck = false;
    try {
      let token = verificationToken;
      if (!token) {
        const verified = await postData<{ verificationToken?: string }>(
          authApi.verifyOtp,
          { email, phone: draft.phone, code },
          { silent: true, skipLogoutOn401: true },
        );
        token = verified?.verificationToken || "";
        if (!token) {
          showApiErrorToast("Phone verified but no verification token was returned.");
          return;
        }
        setVerificationToken(token);
      }

      let registerPayload: Record<string, unknown>;
      let endpoint: string;

      if (draft.kind === "provider") {
        endpoint = authApi.providerRegister;
        const { kind: _kind, ...rest } = draft;
        registerPayload = { ...rest, verificationToken: token };
      } else {
        endpoint = authApi.customerRegister;
        const { kind: _kind, ...rest } = draft;
        registerPayload = { ...rest, verificationToken: token };
      }
      if (check) registerPayload.turnstileToken = check.token;
      sentCheck = Boolean(check);

      const registered = await postData(
        endpoint,
        registerPayload,
        { silent: true, skipLogoutOn401: true },
      );

      const credentials = toAuthCredentials(registered);
      if (!credentials) {
        showApiErrorToast("Account created but session data was incomplete.");
        return;
      }

      dispatch(setCredentials(credentials));
      clearPendingRegistration();
      toast.success(
        (typeof credentials.message === "string" && credentials.message) ||
          (isProvider
            ? "Your business account is ready."
            : "Phone verified. You’re signed in."),
      );
      router.replace(successHref);
    } catch (error) {
      if (draft.kind === "customer" && draft.referralCode && isReferralCodeError(error)) {
        // Checked on the sign-up form, so this is rare (the friend's account closed meanwhile): don't block the sign-up.
        const next = { ...draft, referralCode: undefined };
        savePendingRegistration(next);
        setPending(next);
        toast.error("The referral code no longer works, so we removed it. Tap Verify again to finish.");
      } else {
        showApiErrorToast(error, "Invalid verification code.");
      }
      // The token was spent on the failed attempt; a retry needs a new one.
      if (sentCheck) askForHumanCheck();
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (otp.length !== OTP_LENGTH) {
      toast.error(`Enter the ${OTP_LENGTH}-digit code from the text message.`);
      return;
    }
    await finalizeAccount(otp);
  }

  async function onResend() {
    const draft = pending || readPendingRegistration();
    if (!email || !phone || resendSeconds > 0) return;
    setLoading(true);
    try {
      const data = await postData<{ message?: string; resendInSeconds?: number }>(
        authApi.resendOtp,
        { email, phone },
        { silent: true, skipLogoutOn401: true },
      );
      if (draft) {
        savePendingRegistration(draft);
        setPending(draft);
      }
      setOtp("");
      setVerificationToken("");
      setResendSeconds(data?.resendInSeconds ?? OTP_RESEND_SECONDS);
      toast.success(data?.message || "We texted you a new code.");
    } catch (error) {
      showApiErrorToast(error, "Could not resend the code.");
    } finally {
      setLoading(false);
    }
  }

  const canVerify =
    otp.length === OTP_LENGTH &&
    !loading &&
    Boolean(email) &&
    Boolean(phone) &&
    (!turnstileEnabled || (humanCheckRead && Boolean(humanCheck)));

  return (
    <AuthShell
      audience={role}
      eyebrow={isProvider ? "Service companies" : "Homeowners"}
      title="Verify your phone"
      description={`Enter the ${OTP_LENGTH}-digit code we texted you. It expires in 5 minutes.`}
      footer={
        <>
          Wrong number?{" "}
          <Link href={registerHrefWithNext} className={authLinkClass}>
            Go back to sign up
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-6">
        {phone ? (
          <div className="flex items-center gap-3 rounded-2xl border border-input bg-[#f4f7fb] px-4 py-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Smartphone className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Code sent to
              </p>
              <p className="truncate text-sm font-semibold text-foreground">
                {phone}
              </p>
            </div>
          </div>
        ) : null}

        <div className="rounded-2xl border border-input bg-white px-4 py-6 sm:px-6">
          <p className="mb-5 text-center text-sm font-semibold text-foreground">
            Enter verification code
          </p>
          <OtpBoxes value={otp} onChange={setOtp} disabled={loading} />
        </div>

        {showHumanCheck ? (
          <TurnstileField
            ref={humanCheckRef}
            onToken={(value) => setHumanCheck(value ? { token: value, at: Date.now() } : null)}
          />
        ) : null}

        <Button
          type="submit"
          size="xl"
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
          disabled={!canVerify}
        >
          {loading ? "Verifying…" : "Verify and continue"}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Didn’t get a code?{" "}
          <button
            type="button"
            className={cn(
              authLinkClass,
              "disabled:pointer-events-none disabled:opacity-50",
            )}
            onClick={onResend}
            disabled={loading || resendSeconds > 0 || !email || !phone}
          >
            {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : "Resend code"}
          </button>
        </p>
      </form>
    </AuthShell>
  );
}

/** useSearchParams() needs a Suspense boundary so the page can still be prerendered. */
export function OtpVerificationForm(props: ComponentProps<typeof OtpVerificationFormInner>) {
  return (
    <Suspense fallback={null}>
      <OtpVerificationFormInner {...props} />
    </Suspense>
  );
}

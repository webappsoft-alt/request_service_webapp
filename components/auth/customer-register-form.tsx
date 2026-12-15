"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AuthShell, authLinkClass } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { PasswordInput } from "@/components/auth/password-input";
import { AuthPhoneInput } from "@/components/auth/auth-phone-input";
import { Input } from "@/components/ui/input";
import {
  AddressFields,
  type AddressFieldsValue,
} from "@/components/shared/address-fields";
import { extractErrorMessage, postData, showApiErrorToast } from "@/components/api/apiFuntions";
import { authApi } from "@/components/api/ApiRoutesFile";
import {
  TurnstileField,
  turnstileEnabled,
} from "@/components/auth/turnstile-field";
import {
  isValidMobileNumber,
  saveSignupCheck,
  savePendingRegistration,
  type PendingCustomerRegistration,
} from "@/lib/auth/pending-registration";
import { cleanReferralCode, isReferralCodeError } from "@/lib/auth/referral-code";

const emptyAddress: AddressFieldsValue = {
  address: "",
  city: "",
  state: "",
  zip: "",
  lat: null,
  lng: null,
  label: "",
};

function CustomerRegisterFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next")?.trim() || "";
  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : null;
  const loginHref = safeNext
    ? `/login?next=${encodeURIComponent(safeNext)}`
    : "/login";
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [addressFields, setAddressFields] =
    useState<AddressFieldsValue>(emptyAddress);
  // Filled from a friend's link (`?ref=CODE`); the customer can change or clear it.
  const [referralCode, setReferralCode] = useState(() => cleanReferralCode(searchParams.get("ref")));
  const [referralError, setReferralError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const humanChecked = !turnstileEnabled || Boolean(turnstileToken);

  const canSubmit =
    humanChecked &&
    firstName.trim().length > 0 &&
    lastName.trim().length > 0 &&
    email.trim().length > 0 &&
    isValidMobileNumber(phone) &&
    password.length > 0 &&
    confirmPassword.length > 0;

  function buildLocation() {
    const lat = addressFields.lat;
    const lng = addressFields.lng;
    const hasCoords =
      lat != null &&
      lng != null &&
      Number.isFinite(lat) &&
      Number.isFinite(lng);
    const hasText =
      addressFields.address.trim() ||
      addressFields.city.trim() ||
      addressFields.zip.trim();
    if (!hasCoords && !hasText) return undefined;
    return {
      type: "Point" as const,
      coordinates: (hasCoords ? [lng!, lat!] : [0, 0]) as [number, number],
      city: addressFields.city || undefined,
      address: addressFields.address || undefined,
      zip: addressFields.zip || undefined,
      state: addressFields.state || undefined,
    };
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Same rule as the API: 8+ characters, no spaces.
    if (password.length < 8 || /\s/.test(password)) {
      toast.error("Use at least 8 characters for your password, with no spaces.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (!isValidMobileNumber(phone)) {
      toast.error("Enter your mobile number so we can text you a code.");
      return;
    }
    if (!humanChecked) {
      toast.error("Please complete the verification check.");
      return;
    }

    const draft: PendingCustomerRegistration = {
      kind: "customer",
      email: email.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      password,
      phone: phone.trim(),
      zip: addressFields.zip.trim() || undefined,
      location: buildLocation(),
      referralCode: referralCode || undefined,
    };

    setSubmitting(true);
    try {
      if (draft.referralCode) {
        try {
          await postData(
            authApi.checkReferral,
            { code: draft.referralCode, email: draft.email, phone: draft.phone },
            { silent: true, skipLogoutOn401: true },
          );
        } catch (error) {
          // Only a refused code stops here; on any other failure the API checks it again at sign-up.
          if (isReferralCodeError(error)) {
            setReferralError(extractErrorMessage(error));
            document.getElementById("referral-code")?.focus();
            return;
          }
        }
      }
      const data = await postData<{ message?: string }>(
        authApi.sendOtp,
        { email: draft.email, phone: draft.phone },
        { silent: true, skipLogoutOn401: true },
      );
      savePendingRegistration(draft);
      if (turnstileToken) saveSignupCheck(turnstileToken);
      toast.success(
        data?.message || "We texted you a verification code.",
      );
      router.push(
        `/verify-otp?email=${encodeURIComponent(draft.email.toLowerCase())}${
          safeNext ? `&next=${encodeURIComponent(safeNext)}` : ""
        }`,
      );
    } catch (error) {
      showApiErrorToast(error, "Could not start registration.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      audience="customer"
      eyebrow="Homeowners"
      title="Create your account"
      description="Save estimates and hire a local pro. We’ll text a code to your mobile to confirm it’s you."
      footer={
        <>
          Already have an account?{" "}
          <Link href={loginHref} className={authLinkClass}>
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <FieldGroup>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="first-name">First name</FieldLabel>
              <Input
                id="first-name"
                name="firstName"
                autoComplete="given-name"
                placeholder="Jordan"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="last-name">Last name</FieldLabel>
              <Input
                id="last-name"
                name="lastName"
                autoComplete="family-name"
                placeholder="Lee"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="phone">Mobile phone</FieldLabel>
            <AuthPhoneInput
              id="phone"
              value={phone}
              onChange={setPhone}
              placeholder="Enter mobile number"
              required
            />
          </Field>
          <AddressFields
            idPrefix="customer-register"
            value={addressFields}
            onChange={setAddressFields}
            addressPlaceholder="Start typing your address…"
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">Confirm password</FieldLabel>
              <PasswordInput
                id="confirm-password"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </Field>
          </div>
          <Field data-invalid={referralError ? true : undefined}>
            <FieldLabel htmlFor="referral-code">Referral code (optional)</FieldLabel>
            <Input
              id="referral-code"
              name="referralCode"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Have a friend’s code? Enter it here"
              value={referralCode}
              onChange={(event) => {
                setReferralCode(cleanReferralCode(event.target.value));
                setReferralError("");
              }}
              aria-invalid={referralError ? true : undefined}
              aria-describedby={referralError ? "referral-code-error" : undefined}
            />
            {referralError ? <FieldError id="referral-code-error">{referralError}</FieldError> : null}
          </Field>
        </FieldGroup>
        <TurnstileField onToken={setTurnstileToken} />
        <Button type="submit" size="xl" disabled={!canSubmit || submitting}>
          {submitting ? "Sending code…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}

/** useSearchParams() needs a Suspense boundary so the page can still be prerendered. */
export function CustomerRegisterForm() {
  return (
    <Suspense fallback={null}>
      <CustomerRegisterFormInner />
    </Suspense>
  );
}

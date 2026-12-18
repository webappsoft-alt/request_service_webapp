"use client";

import { useEffect, useMemo, useRef, useState, Suspense, type ComponentProps } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AddressFields,
  type AddressFieldsValue,
} from "@/components/shared/address-fields";
import { AuthPhoneInput } from "@/components/auth/auth-phone-input";
import { extractErrorMessage, postData } from "@/components/api/apiFuntions";
import { authApi } from "@/components/api/ApiRoutesFile";
import {
  extractUploadedUrl,
  uploadFile,
} from "@/components/api/uploadFile";
import { PhoneOtpVerificationPanel } from "@/components/marketplace/phone-otp-verification-panel";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { readPendingQuote } from "@/lib/booking/format-quote-answers";
import {
  getIntakeEstimate,
  getIntakeSteps,
  type IntakeAnswers,
} from "@/lib/data/intake";
import { getJobRecord, slugifyJob } from "@/lib/data/jobs";
import { normalizeUsStateCode } from "@/lib/data/us-states";
import { isValidZip } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchParentCategories,
  fetchSubcategories,
  type PublicCategory,
} from "@/store/categoriesSlice";
import { getServiceCategoryBySlug } from "@/lib/data/services";
import {
  selectAuthUser,
  selectIsAuthenticated,
} from "@/store/authSlice";
import { canOptimizeImage } from "@/lib/image-hosts";

const MAX_INTAKE_PHOTOS = 8;

function hasUsableAddress(answers: IntakeAnswers) {
  const lat = Number(answers.lat);
  const lng = Number(answers.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const zipOk = isValidZip(String(answers.zip || ""));
  const lineOk = Boolean(
    String(answers.address || answers.street || "").trim(),
  );
  return (hasCoords && lineOk) || (zipOk && lineOk);
}

function composedName(answers: IntakeAnswers) {
  return [answers.firstName, answers.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
}

function phoneDigits(value: string) {
  return String(value || "").replace(/\D/g, "");
}

function RequestIntakeInner({
  onComplete,
}: {
  onComplete: (answers: IntakeAnswers) => void | Promise<void>;
}) {
  const searchParams = useSearchParams();
  const authUser = useAppSelector(selectAuthUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const contactLocked = Boolean(isAuthenticated && authUser);
  const startingService = searchParams.get("service") ?? "";
  const startingZipRaw = searchParams.get("zip") ?? "";
  const startingZip = isValidZip(startingZipRaw) ? startingZipRaw.trim() : "";
  const startingJobSlug = searchParams.get("job") ?? "";
  const startingJob =
    startingService && startingJobSlug
      ? (getJobRecord(startingService, startingJobSlug)?.job ?? "")
      : "";
  // L36: City / State from the city page the visitor came from (the address step starts there).
  const startingCity = (searchParams.get("city") ?? "").trim().slice(0, 80);
  const startingState = normalizeUsStateCode(searchParams.get("state") ?? "") || "";

  // Live categories + sub-services from the admin panel (client: no static list). The seeded
  // list in lib/data/services.ts stays only as a fallback while loading / if the API fails.
  const dispatch = useAppDispatch();
  const liveParents = useAppSelector((state) => state.categories.parents);
  const subsByParent = useAppSelector((state) => state.categories.subcategoriesByParent);
  const subMetaByParent = useAppSelector((state) => state.categories.subMetaByParent);
  const loadingMoreSubs = useAppSelector(
    (state) => state.categories.loadingSubcategories || state.categories.loadingMoreSubcategories,
  );

  const [answers, setAnswers] = useState<IntakeAnswers>(() => {
    const pending = readPendingQuote();
    const pendingZip = String(pending?.zip || "").trim();
    const pendingName = String(pending?.name || "").trim();
    const nameParts = pendingName ? pendingName.split(/\s+/) : [];
    // A saved draft with its own street address keeps its City / State; otherwise the page's apply.
    const pendingHasAddress = Boolean(String(pending?.address || pending?.street || "").trim());
    return {
      ...pending,
      service: startingService || pending?.service || "",
      zip: startingZip || (isValidZip(pendingZip) ? pendingZip : ""),
      address: pending?.address || pending?.street || "",
      street: pending?.street || pending?.address || "",
      city: (pendingHasAddress ? pending?.city : startingCity || pending?.city) || "",
      state: (pendingHasAddress ? pending?.state : startingState || pending?.state) || "",
      lat: pending?.lat || "",
      lng: pending?.lng || "",
      addressLabel: pending?.addressLabel || "",
      job: startingJob || pending?.job || "",
      firstName: pending?.firstName || nameParts[0] || "",
      lastName: pending?.lastName || nameParts.slice(1).join(" ") || "",
      email: pending?.email || "",
      phone: pending?.phone || "",
      photoUrls: Array.isArray(pending?.photoUrls) ? pending.photoUrls : [],
    };
  });
  const [stepIndex, setStepIndex] = useState(() => {
    const initial = getIntakeSteps(startingService, startingZip || undefined);
    const index = initial.findIndex((item) => {
      if (item.id === "service") return !startingService;
      if (item.id === "job") return !startingJob;
      if (item.id === "address") return !startingZip;
      return true;
    });
    return index < 0 ? 0 : index;
  });
  const [submitting, setSubmitting] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [showPhoneVerify, setShowPhoneVerify] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Previous: steps = getIntakeSteps(answers.service, startingZip) — static categories only.
  const liveParent: PublicCategory | undefined = useMemo(
    () => liveParents.find((item) => item.slug === answers.service),
    [liveParents, answers.service],
  );
  const liveSubs = liveParent ? subsByParent[liveParent.id] : undefined;
  const liveSubsMeta = liveParent ? subMetaByParent[liveParent.id] : undefined;

  useEffect(() => {
    void dispatch(fetchParentCategories());
  }, [dispatch]);

  // L36: a job only in the live list (admin sub-services, not the seeded jobs) is matched by its
  // name's slug once the list loads, so it comes out selected on the "what kind of work" step.
  useEffect(() => {
    if (!startingJobSlug || answers.job || !liveSubs?.length) return;
    const match = liveSubs.find((item) => item.name && slugifyJob(item.name) === startingJobSlug);
    if (match) setAnswers((current) => (current.job ? current : { ...current, job: match.name }));
  }, [startingJobSlug, answers.job, liveSubs]);

  // Picking a main category loads its sub-services (every page, so none are cut off).
  useEffect(() => {
    if (!liveParent) return;
    if (!liveSubsMeta) {
      void dispatch(fetchSubcategories({ parentId: liveParent.id }));
    } else if (liveSubsMeta.hasMore && !loadingMoreSubs) {
      void dispatch(fetchSubcategories({ parentId: liveParent.id, append: true }));
    }
  }, [dispatch, liveParent, liveSubsMeta, loadingMoreSubs]);

  const steps = useMemo(() => {
    const base = getIntakeSteps(answers.service, startingZip || undefined);
    if (!liveParents.length) return base;
    const seeded = getServiceCategoryBySlug(answers.service ?? "");
    const subNames = (liveSubs ?? []).map((item) => item.name).filter(Boolean);
    const jobOptions = subNames.length
      ? subNames
      : liveParent?.commonServices?.length
        ? liveParent.commonServices
        : (seeded?.commonServices ?? []);
    const subsSettled = !liveParent || (liveSubsMeta && !liveSubsMeta.hasMore);
    return base
      .map((item) => {
        if (item.id === "service") {
          return {
            ...item,
            options: liveParents.map((parent) => ({ value: parent.slug, label: parent.name })),
          };
        }
        if (item.id === "job" && liveParent) {
          return {
            ...item,
            title: `What kind of ${liveParent.name.toLowerCase()} work is this?`,
            options: jobOptions.map((job) => ({ value: job, label: job })),
          };
        }
        return item;
      })
      // A category with no sub-services at all skips the "what kind of work" question.
      .filter((item) => !(item.id === "job" && liveParent && subsSettled && !item.options?.length));
  }, [answers.service, startingZip, liveParents, liveParent, liveSubs, liveSubsMeta]);

  // Logged-in customers: lock contact fields to their account profile.
  useEffect(() => {
    if (!contactLocked || !authUser) return;
    const firstName = String(authUser.firstName || "").trim();
    const lastName = String(authUser.lastName || "").trim();
    const email = String(authUser.email || "").trim();
    const phone = String(authUser.phone || "").trim();
    setAnswers((current) => {
      const nextFirst = firstName || current.firstName || "";
      const nextLast = lastName || current.lastName || "";
      const nextEmail = email || current.email || "";
      const nextPhone = phone || current.phone || "";
      if (
        current.firstName === nextFirst &&
        current.lastName === nextLast &&
        current.email === nextEmail &&
        current.phone === nextPhone
      ) {
        return current;
      }
      return {
        ...current,
        firstName: nextFirst,
        lastName: nextLast,
        email: nextEmail,
        phone: nextPhone,
        name: [nextFirst, nextLast].filter(Boolean).join(" "),
      };
    });
  }, [authUser, contactLocked]);

  useEffect(() => {
    setStepIndex((current) => Math.min(current, Math.max(0, steps.length - 1)));
  }, [steps.length]);

  const safeIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const step = steps[safeIndex];
  const progress = ((safeIndex + 1) / Math.max(1, steps.length)) * 100;
  const estimate = getIntakeEstimate(answers);
  const isLastStep = safeIndex >= steps.length - 1;

  function setAnswer(id: string, value: string) {
    setAnswers((current) => {
      const next = { ...current, [id]: value };
      if (id === "service" && value !== current.service) next.job = "";
      // Live category name (admin panel) — used as the request's service name when no job is picked.
      if (id === "service") next.serviceName = liveParents.find((item) => item.slug === value)?.name || "";
      if (id === "firstName" || id === "lastName") {
        next.name = [next.firstName, next.lastName]
          .map((part) => String(part || "").trim())
          .filter(Boolean)
          .join(" ");
      }
      return next;
    });
  }

  function applyAddressFields(next: AddressFieldsValue) {
    const label =
      next.label ||
      [next.address, next.city, next.state, next.zip].filter(Boolean).join(", ");
    setAnswers((current) => ({
      ...current,
      addressLabel: label,
      address: next.address,
      street: next.address,
      city: next.city,
      state: next.state,
      zip: next.zip || current.zip || "",
      lat: next.lat != null ? String(next.lat) : "",
      lng: next.lng != null ? String(next.lng) : "",
    }));
  }

  function canContinue() {
    if (!step) return false;
    if (step.id === "address") return hasUsableAddress(answers);
    if (step.type === "contact") {
      return Boolean(
        answers.firstName?.trim() &&
          answers.lastName?.trim() &&
          answers.email?.trim() &&
          phoneDigits(answers.phone || "").length >= 8,
      );
    }
    if (step.type === "text" && step.id === "details") return true;
    if (step.type === "text") return true;
    return Boolean(answers[step.id]);
  }

  function resetAnswers() {
    setAnswers({
      service: "",
      zip: "",
      address: "",
      street: "",
      city: "",
      state: "",
      lat: "",
      lng: "",
      addressLabel: "",
      job: "",
      firstName: "",
      lastName: "",
      name: "",
      email: "",
      phone: "",
      details: "",
      photoUrls: [],
    });
    setStepIndex(0);
    setShowPhoneVerify(false);
  }

  async function onPhotosSelected(fileList: FileList | null) {
    if (!fileList?.length) return;
    const existing = answers.photoUrls ?? [];
    const remaining = MAX_INTAKE_PHOTOS - existing.length;
    if (remaining <= 0) {
      toast.error(`You can upload up to ${MAX_INTAKE_PHOTOS} photos.`);
      return;
    }
    const files = Array.from(fileList).slice(0, remaining);
    setUploadingPhotos(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) {
          toast.error(`${file.name} is not an image.`);
          continue;
        }
        const response = await uploadFile(file);
        const url = extractUploadedUrl(response);
        if (url) uploaded.push(url);
      }
      if (uploaded.length) {
        setAnswers((current) => ({
          ...current,
          photoUrls: [...(current.photoUrls ?? []), ...uploaded].slice(
            0,
            MAX_INTAKE_PHOTOS,
          ),
        }));
        toast.success(
          uploaded.length === 1
            ? "Photo added."
            : `${uploaded.length} photos added.`,
        );
      }
    } catch {
      toast.error("Could not upload photos. Try again.");
    } finally {
      setUploadingPhotos(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  }

  function removePhoto(url: string) {
    setAnswers((current) => ({
      ...current,
      photoUrls: (current.photoUrls ?? []).filter((item) => item !== url),
    }));
  }

  async function submitQuoteRequest() {
    const fullName = composedName(answers);
    setSubmitting(true);
    try {
      await onComplete({
        ...answers,
        name: fullName,
        zip: answers.zip || startingZip || "",
      });
      resetAnswers();
    } finally {
      setSubmitting(false);
    }
  }

  async function sendOtpAndShowVerify() {
    const phone = String(answers.phone || "").trim();
    const email = String(answers.email || "").trim();
    if (phoneDigits(phone).length < 8) {
      toast.error("Enter a valid phone number.");
      return;
    }
    if (!email) {
      toast.error("Enter your email address.");
      return;
    }

    setOtpSending(true);
    try {
      const response = await postData<{ message?: string }>(
        authApi.sendPhoneOtp,
        { phone, email },
        { token: null, skipLogoutOn401: true, silent: true },
      );
      toast.success(
        response?.message ||
          "We texted you a verification code.",
      );
      setShowPhoneVerify(true);
    } catch (error) {
      toast.error(
        extractErrorMessage(error) || "Could not send verification code.",
      );
    } finally {
      setOtpSending(false);
    }
  }

  async function goNext() {
    if (!step || submitting || otpSending) return;

    if (step.id === "address" && !hasUsableAddress(answers)) {
      toast.error("Select a complete service address from the suggestions.");
      return;
    }

    if (!isLastStep) {
      setStepIndex((value) => Math.min(value + 1, steps.length - 1));
      return;
    }

    if (!hasUsableAddress(answers) && !startingZip) {
      toast.error("Select a service address before sending.");
      const addressStep = steps.findIndex((item) => item.id === "address");
      if (addressStep >= 0) setStepIndex(addressStep);
      return;
    }
    if (!answers.service?.trim()) {
      toast.error("Pick a service before sending.");
      setStepIndex(0);
      return;
    }
    if (
      !answers.firstName?.trim() ||
      !answers.lastName?.trim() ||
      !answers.email?.trim()
    ) {
      toast.error("First name, last name, and email are required.");
      return;
    }
    if (phoneDigits(answers.phone || "").length < 8) {
      toast.error("Enter a valid phone number.");
      return;
    }

    await sendOtpAndShowVerify();
  }

  if (!step) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Loading questions…
      </p>
    );
  }

  if (showPhoneVerify) {
    return (
      <PhoneOtpVerificationPanel
        phone={String(answers.phone || "").trim()}
        email={String(answers.email || "").trim()}
        onBack={() => setShowPhoneVerify(false)}
        onVerified={async () => {
          await submitQuoteRequest();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-foreground">
            Question {safeIndex + 1} of {steps.length}
          </span>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
            {estimate?.category.shortName ?? liveParent?.name ?? "Choose a service"}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight md:text-2xl">
          {step.title}
        </h2>
        {step.hint ? (
          <p className="text-sm leading-6 text-muted-foreground">{step.hint}</p>
        ) : null}
      </div>

      {step.type === "choice" ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {step.options?.map((option) => {
            const selected = answers[step.id] === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setAnswer(step.id, option.value)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors",
                  selected
                    ? "border-primary bg-secondary text-foreground shadow-sm"
                    : "bg-background hover:border-foreground/20 hover:bg-muted/50",
                )}
              >
                <span>{option.label}</span>
                {selected ? (
                  <Check
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {step.type === "text" && step.id === "details" ? (
        <div className="flex flex-col gap-4">
          <Textarea
            value={answers.details ?? ""}
            onChange={(event) => setAnswer("details", event.target.value)}
            placeholder="Describe the work, access notes, or what you already tried."
            rows={5}
          />
          <div className="rounded-xl border border-dashed border-input bg-muted/20 p-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">Photos of the work (optional)</p>
              <p className="text-xs leading-5 text-muted-foreground">
                Upload pictures of the area that needs work — for example a roof
                leak, damaged pipe, or electrical panel. Pros see these with your
                request. You can add up to {MAX_INTAKE_PHOTOS} images.
              </p>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(event) => void onPhotosSelected(event.target.files)}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  uploadingPhotos ||
                  (answers.photoUrls?.length ?? 0) >= MAX_INTAKE_PHOTOS
                }
                onClick={() => photoInputRef.current?.click()}
              >
                <ImagePlus className="size-4" />
                {uploadingPhotos ? "Uploading…" : "Add photos"}
              </Button>
              {(answers.photoUrls?.length ?? 0) > 0 ? (
                <span className="text-xs text-muted-foreground">
                  {answers.photoUrls!.length} of {MAX_INTAKE_PHOTOS} added
                </span>
              ) : null}
            </div>
            {(answers.photoUrls?.length ?? 0) > 0 ? (
              <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {answers.photoUrls!.map((src) => (
                  <li
                    key={src}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-input bg-background"
                  >
                    <Image
                      src={src}
                      alt="Job photo"
                      fill
                      className="object-cover"
                      sizes="120px"
                      unoptimized={!canOptimizeImage(src)}
                    />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 rounded-md bg-background/90 p-1 text-foreground shadow-sm opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={() => removePhoto(src)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {step.type === "text" && step.id === "address" ? (
        <AddressFields
          idPrefix="intake"
          value={{
            address: answers.address || answers.street || "",
            city: answers.city || "",
            state: answers.state || "",
            zip: answers.zip || "",
            lat: Number.isFinite(Number(answers.lat)) ? Number(answers.lat) : null,
            lng: Number.isFinite(Number(answers.lng)) ? Number(answers.lng) : null,
            label: answers.addressLabel || answers.address || answers.street || "",
          }}
          onChange={applyAddressFields}
          required
          addressPlaceholder="Start typing your address…"
        />
      ) : null}

      {step.type === "contact" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="intake-first-name">First name</FieldLabel>
            <Input
              id="intake-first-name"
              value={answers.firstName ?? ""}
              onChange={(event) => setAnswer("firstName", event.target.value)}
              autoComplete="given-name"
              placeholder="Jordan"
              disabled={contactLocked}
              readOnly={contactLocked}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="intake-last-name">Last name</FieldLabel>
            <Input
              id="intake-last-name"
              value={answers.lastName ?? ""}
              onChange={(event) => setAnswer("lastName", event.target.value)}
              autoComplete="family-name"
              placeholder="Lee"
              disabled={contactLocked}
              readOnly={contactLocked}
            />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="intake-email">Email</FieldLabel>
            <Input
              id="intake-email"
              type="email"
              value={answers.email ?? ""}
              onChange={(event) => setAnswer("email", event.target.value)}
              autoComplete="email"
              placeholder="you@email.com"
              disabled={contactLocked}
              readOnly={contactLocked}
            />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="intake-phone">Phone</FieldLabel>
            <AuthPhoneInput
              id="intake-phone"
              value={answers.phone ?? ""}
              onChange={(value) => setAnswer("phone", value)}
              placeholder="(512) 555-0182"
              disabled={contactLocked}
            />
          </Field>
          {contactLocked ? (
            <p className="sm:col-span-2 text-xs text-muted-foreground">
              Contact details come from your account and can’t be edited here.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
          disabled={safeIndex === 0 || submitting || otpSending}
        >
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <Button
          type="button"
          onClick={() => void goNext()}
          disabled={!canContinue() || submitting || otpSending}
        >
          {otpSending
            ? "Sending code…"
            : submitting
              ? "Sending…"
              : isLastStep
                ? "Send quote request"
                : "Continue"}
          {!otpSending && !submitting ? (
            <ArrowRight data-icon="inline-end" />
          ) : null}
        </Button>
      </div>
    </div>
  );
}

/** useSearchParams() needs a Suspense boundary so the page can still be prerendered. */
export function RequestIntake(props: ComponentProps<typeof RequestIntakeInner>) {
  return (
    <Suspense fallback={null}>
      <RequestIntakeInner {...props} />
    </Suspense>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Clock3, EyeOff, MapPin, Pencil } from "lucide-react";
import { ServiceHoursSummary } from "@/components/portal/hours-editor";
import { PortalPage } from "@/components/portal/portal-page";
import { StatusPill } from "@/components/portal/status-pill";
import { usePortalSettings } from "@/components/portal/use-portal-settings";
import { usePortalWorkspace } from "@/components/portal/use-portal-workspace";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/ui/spinner";
import {
  cloneWorkingHours,
  serviceHours,
  serviceUnitLabel,
  type PortalFixedService,
} from "@/lib/data/portal";
import { formatMoney, formatStartingPrice, toTitleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  clearFixedServiceDetail,
  fetchFixedServiceById,
} from "@/store/fixedServicesSlice";
import { fetchServiceAreasPicker } from "@/store/serviceAreasSlice";
import { canOptimizeImage } from "@/lib/image-hosts";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium break-words">{value}</p>
    </div>
  );
}

export function ServiceDetailView({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const { provider } = usePortalWorkspace();
  const { officeHours } = usePortalSettings();

  const detail = useAppSelector((state) => state.fixedServices?.detail ?? null);
  const detailLoading = useAppSelector(
    (state) => state.fixedServices?.detailLoading ?? false,
  );
  const pickerItems = useAppSelector(
    (state) => state.serviceAreas?.pickerItems ?? [],
  );

  useEffect(() => {
    void dispatch(fetchFixedServiceById(id));
    void dispatch(fetchServiceAreasPicker());
    return () => {
      dispatch(clearFixedServiceDetail());
    };
  }, [dispatch, id]);

  const service: PortalFixedService | null = useMemo(() => {
    if (!detail || detail.id !== id) return null;
    return {
      id: detail.id,
      name: detail.servicesName,
      categoryId: detail.categoryId,
      categoryName: detail.categoryName,
      description: detail.description,
      price: detail.price,
      unit: detail.unit,
      active: detail.isPublic,
      images: detail.images,
      coverage: detail.covered,
      faqs: detail.faqs ?? [],
      areaZips: [],
      availabilityMode:
        detail.availabilityType === "custom" ? "custom" : "office",
      customHours: cloneWorkingHours(officeHours),
    };
  }, [detail, id, officeHours]);

  const areaLabels = useMemo(() => {
    if (!detail) return [];
    return pickerItems
      .filter((area) => detail.serviceAreaIds.includes(area.id))
      .map((area) =>
        area.location.zip
          ? `${area.title} · ${area.location.zip}`
          : area.title || area.location.city,
      );
  }, [detail, pickerItems]);

  const photos = service?.images ?? [];
  const [activePhoto, setActivePhoto] = useState(0);

  useEffect(() => {
    setActivePhoto(0);
  }, [service?.id, photos.length]);

  useEffect(() => {
    if (photos.length < 2) return;
    const timer = window.setInterval(() => {
      setActivePhoto((current) => (current + 1) % photos.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [photos.length, service?.id, activePhoto]);

  if (detailLoading && !service) {
    return (
      <PortalPage eyebrow="Fixed service" title="Fixed service">
        <div className="px-4 pb-8">
          <CenteredSpinner
            label="Loading service"
            className="min-h-[22rem] border-0 bg-transparent"
          />
        </div>
      </PortalPage>
    );
  }

  if (!service || !detail) {
    return (
      <PortalPage
        eyebrow="Fixed service"
        title="Service not found"
        description="This catalog item is no longer on this account."
      >
        <div className="px-4">
          <Button asChild size="sm" className="h-8">
            <Link href="/pro/dashboard/services">Back to fixed services</Link>
          </Button>
        </div>
      </PortalPage>
    );
  }

  const hours = serviceHours(service, officeHours);
  const cover =
    photos[Math.min(activePhoto, Math.max(photos.length - 1, 0))] || undefined;
  const title = toTitleCase(service.name) || "Untitled service";
  const companyName = toTitleCase(provider.companyName);
  // Parent category unticked in the Business Profile: kept here, hidden from customers.
  const categoryDisabled = service.active && detail.categoryActive === false;

  return (
    <PortalPage
      eyebrow="Fixed service"
      title={title}
      description="Catalog details customers can request from your public profile."
      badge={
        <StatusPill
          label={service.active ? (categoryDisabled ? "Category disabled" : "Active") : "Hidden"}
          tone={service.active ? (categoryDisabled ? "warning" : "success") : "neutral"}
        />
      }
      actions={
        <div className="flex gap-2">
          <Button asChild size="sm" className="h-8">
            <Link href={`/pro/dashboard/services/${id}`}>
              <Pencil className="size-3.5" />
              Edit
            </Link>
          </Button>
          <Button variant="outline" asChild size="sm" className="h-8 border-border-soft">
            <Link href="/pro/dashboard/services">Back</Link>
          </Button>
        </div>
      }
    >
      {categoryDisabled ? (
        <div
          role="status"
          className="mx-4 mb-4 flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="min-w-0">
            <span className="font-medium">Hidden from public. </span>
            {detail.visibilityNote ||
              "This package is currently hidden from customers because the parent category is not selected in your Business Profile."}{" "}
            <Link
              href="/pro/dashboard/profile?step=categories"
              className="font-medium underline underline-offset-2"
            >
              Edit categories
            </Link>
          </p>
        </div>
      ) : null}
      <div className="grid grid-cols-1 items-start gap-6 px-4 pb-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,22rem)]">
        <div className="flex flex-col gap-4">
          <section className="overflow-hidden rounded-md border border-border-soft bg-card">
            <div className="relative aspect-[16/9] bg-[#003F7D]">
              {cover ? (
                <Image
                  src={cover}
                  alt={title}
                  fill
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="object-cover"
                  unoptimized={!canOptimizeImage(cover)}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
                  No cover photo
                </div>
              )}
            </div>
            {photos.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto border-b border-border-soft p-3">
                {photos.map((src, index) => (
                  <button
                    key={`${src}-${index}`}
                    type="button"
                    onClick={() => setActivePhoto(index)}
                    className={cn(
                      "relative size-16 shrink-0 overflow-hidden rounded-md border transition",
                      index === activePhoto
                        ? "border-[#003F7D] ring-2 ring-[#003F7D]/30"
                        : "border-border-soft hover:border-[#003F7D]/40",
                    )}
                    aria-label={`Show photo ${index + 1}`}
                    aria-pressed={index === activePhoto}
                  >
                    <Image
                      src={src}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-cover"
                      unoptimized={!canOptimizeImage(src)}
                    />
                  </button>
                ))}
              </div>
            ) : null}
            <div className="flex flex-col gap-4 p-5">
              <div className="border-b border-border-soft pb-4">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Service summary
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
                  {title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {companyName ? `${companyName} · ` : ""}
                  {service.active ? "Public catalog" : "Hidden from catalog"}
                </p>
                {service.description ? (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {service.description}
                  </p>
                ) : (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    No customer-facing description yet.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 rounded-md bg-secondary/40 p-4 sm:grid-cols-3">
                <Fact label="Price" value={formatStartingPrice(service.price)} />
                <Fact label="Unit" value={toTitleCase(serviceUnitLabel(service.unit))} />
                <Fact
                  label="Catalog"
                  value={service.active ? "Public" : "Hidden"}
                />
              </div>
            </div>
          </section>

          <section className="rounded-md border border-border-soft bg-card p-5">
            <p className="text-sm font-semibold">Service details</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Fact
                label="Category"
                value={toTitleCase(detail.categoryName) || "—"}
              />
              <Fact
                label="Sub-category"
                value={toTitleCase(detail.subcategoryName) || "—"}
              />
              <Fact label="Amount" value={formatMoney(detail.price)} />
              <Fact
                label="Pricing unit"
                value={toTitleCase(serviceUnitLabel(detail.unit))}
              />
            </div>
            {detail.commonServices.length ? (
              <div className="mt-5">
                <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  What needs work
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {detail.commonServices.map((item) => (
                    <li
                      key={item}
                      className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium"
                    >
                      {toTitleCase(item)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {detail.workingArea.length ? (
              <div className="mt-5">
                <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  Where is the work
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {detail.workingArea.map((item) => (
                    <li
                      key={item}
                      className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium"
                    >
                      {toTitleCase(item)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="rounded-md border border-border-soft bg-card p-5">
            <p className="text-sm font-semibold">What’s covered</p>
            {service.coverage.filter((item) => item.trim()).length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {service.coverage
                  .filter((item) => item.trim())
                  .map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm text-muted-foreground"
                    >
                      <Check
                        className="mt-0.5 size-3.5 shrink-0 text-[#003F7D]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No coverage lines yet.
              </p>
            )}
          </section>

          <section className="rounded-md border border-border-soft bg-card p-5">
            <p className="text-sm font-semibold">FAQ</p>
            {(service.faqs ?? []).filter(
              (item) => item.question.trim() && item.answer.trim(),
            ).length ? (
              <ul className="mt-3 flex flex-col gap-3">
                {(service.faqs ?? [])
                  .filter((item) => item.question.trim() && item.answer.trim())
                  .map((item, index) => (
                    <li key={`${item.question}-${index}`} className="text-sm">
                      <p className="font-medium text-foreground">
                        {item.question}
                      </p>
                      <p className="mt-1 leading-6 text-muted-foreground">
                        {item.answer}
                      </p>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No FAQs added yet. Edit this service to add optional questions.
              </p>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
          <section className="rounded-md border border-border-soft bg-card p-5">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <MapPin className="size-3.5" aria-hidden="true" />
              Service areas
            </p>
            {areaLabels.length ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {areaLabels.map((area) => (
                  <li
                    key={area}
                    className="rounded-md bg-secondary px-2.5 py-1 text-xs"
                  >
                    {area}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No service areas selected.
              </p>
            )}
          </section>

          <section className="rounded-md border border-border-soft bg-card p-5">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Clock3 className="size-3.5" aria-hidden="true" />
              Availability
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {service.availabilityMode === "office"
                ? "Company office hours"
                : "Hours for this service only"}
            </p>
            <div className="mt-3">
              <ServiceHoursSummary hours={hours} />
            </div>
          </section>
        </aside>
      </div>
    </PortalPage>
  );
}

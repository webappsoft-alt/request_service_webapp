"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Plus, Tag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  extractUploadedUrl,
  uploadFile,
} from "@/components/api/uploadFile";
import { PhotoLightbox } from "@/components/marketplace/portfolio-lightbox";
import {
  jobCostKindLabel,
  lineTotal,
  type JobCostKind,
  type JobCostLine,
} from "@/components/portal/use-job-costing";
import { MANUAL_COST_SOURCE, priceFromCost, profitFromPrice } from "@/lib/estimate-line-extras";
import type { MaterialPricingContext } from "@/lib/api/material-pricing-client";
import { useMaterialAutoPrice, type SizeHint } from "@/components/portal/use-material-auto-price";
import { MaterialSuggest } from "@/components/portal/material-suggest";
import type { MaterialSuggestion } from "@/lib/api/material-pricing-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { defaultPricingUnit, normalizePricingUnit, pricingUnitOptions } from "@/lib/pricing-units";
import { cn } from "@/lib/utils";

// Client: one 12-unit list for every line type (lib/pricing-units.ts). Was Hour for labour and
// Each / Feet / Sqft for materials & equipment.

/** Material line items allow exactly one image. */
const MAX_MATERIAL_IMAGES = 1;

export function createEmptyLine(kind: JobCostKind): JobCostLine {
  const stamp = Date.now();
  return {
    id: `extra_${kind}_${stamp}`,
    description: "",
    kind,
    quantity: 1,
    unit: defaultPricingUnit(kind),
    unitPrice: 0,
    ...(kind === "materials" ? { images: [] } : {}),
  };
}

function placeholderForKind(kind: JobCostKind) {
  switch (kind) {
    case "labor":
      return "Labour description";
    case "equipment":
      return "Equipment description";
    case "materials":
      return "Material description";
    default: {
      const _never: never = kind;
      return _never;
    }
  }
}

export type LineItemsEditorProps = {
  lines: JobCostLine[];
  onChange: (lines: JobCostLine[]) => void;
  locked?: boolean;
  /** Show unit column (default true). */
  showUnit?: boolean;
  /** Allow uploading optional images on material rows (default true). */
  allowMaterialImages?: boolean;
  /** Minimum rows required before delete is disabled (default 0). */
  minLines?: number;
  /** Prefer a wider description column (tighter Type/Unit/Price). Default on everywhere. */
  wideDescription?: boolean;
  /** Price and Total columns (default true). Off for viewers who must not see customer pricing. */
  showPricing?: boolean;
  /**
   * Estimate spreadsheet (opt-in): Cost and Profit % columns that set the price, and an Optional
   * toggle (optional add-ons / alternatives stay out of the total). Jobs and invoices leave it off.
   */
  spreadsheet?: boolean;
  /**
   * Manual estimate builder (opt-in): leaving a material description looks its price up (database
   * first, Home Depot on a miss) and fills Cost (spreadsheet) / Price — the Pro can still override.
   */
  materialPricing?: MaterialPricingContext | null;
  className?: string;
};

function colWidths(wide: boolean) {
  if (wide) {
    return {
      // Fixed widths — table-fixed + w-px collapses Type into Qty.
      type: "w-[6.75rem]",
      qty: "w-14",
      // Fits the longest unit ("Labor + Mat.").
      unit: "w-[6.25rem]",
      price: "w-[4.75rem]",
      total: "w-[4.75rem]",
      remove: "w-8",
    };
  }
  return {
    type: "w-28",
    qty: "w-24",
    unit: "w-36",
    price: "w-28",
    total: "w-32",
    remove: "w-10",
  };
}

export function LineItemsEditor({
  lines,
  onChange,
  locked = false,
  showUnit = true,
  allowMaterialImages = true,
  minLines = 0,
  wideDescription = true,
  showPricing = true,
  spreadsheet = false,
  materialPricing,
  className,
}: LineItemsEditorProps) {
  const sheet = spreadsheet && showPricing;
  const autoPrice = useMaterialAutoPrice({
    context: !locked && showPricing ? materialPricing : null,
    lines,
    onChange,
    spreadsheet: sheet,
  });
  const suggestOn = Boolean(materialPricing) && !locked && showPricing;
  function patch(id: string, next: Partial<JobCostLine>) {
    if (locked) return;
    onChange(
      lines.map((line) => {
        if (line.id !== id) return line;
        const merged = { ...line, ...next };
        if (merged.kind !== "materials") {
          const { images: _drop, ...rest } = merged;
          return { ...rest, images: undefined };
        }
        return merged;
      }),
    );
  }

  function remove(id: string) {
    if (locked) return;
    if (lines.length <= minLines) return;
    onChange(lines.filter((line) => line.id !== id));
  }

  const colSpan = (showUnit ? 7 : 6) - (showPricing ? 0 : 2) + (sheet ? 2 : 0);
  const cols = colWidths(wideDescription);

  return (
    <div className={cn("w-full overflow-x-auto rounded-lg border border-[#94a3b8] bg-card", className)}>
      {/* Fixed columns need room: on narrow screens the table scrolls sideways instead of
          squeezing Description to nothing. */}
      <Table
        className={cn(
          "w-full table-fixed",
          sheet
            ? "min-w-208"
            : wideDescription
            ? showPricing
              ? "min-w-[36rem]"
              : "min-w-[27rem]"
            : showPricing
              ? "min-w-[50rem]"
              : "min-w-[35rem]",
        )}
      >
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-8 min-w-0 bg-[#f7f8fa] px-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Description
            </TableHead>
            <TableHead
              className={cn(
                "h-8 bg-[#f7f8fa] px-1 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                cols.type,
              )}
            >
              Type
            </TableHead>
            <TableHead
              className={cn(
                "h-8 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                cols.qty,
              )}
            >
              Qty
            </TableHead>
            {showUnit ? (
              <TableHead
                className={cn(
                  "h-8 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                  cols.unit,
                )}
              >
                Unit
              </TableHead>
            ) : null}
            {showPricing ? (
              <>
                {sheet ? (
                  <>
                    <TableHead
                      className="h-8 w-21 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                      title="What one unit costs you (not shown to the customer)"
                    >
                      Cost
                    </TableHead>
                    <TableHead
                      className="h-8 w-16 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                      title="Profit on top of cost (not shown to the customer)"
                    >
                      Profit %
                    </TableHead>
                  </>
                ) : null}
                <TableHead
                  className={cn(
                    "h-8 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    cols.price,
                  )}
                >
                  Price
                </TableHead>
                <TableHead
                  className={cn(
                    "h-8 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    cols.total,
                  )}
                >
                  Total
                </TableHead>
              </>
            ) : null}
            {/* Client: no Optional toggle column (clutter). Each row has a small "Mark optional" link instead.
            {sheet ? (
              <TableHead
                className="h-8 w-17 bg-[#f7f8fa] px-0.5 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                title="Optional add-on or alternative: shown to the customer, not in the total"
              >
                Optional
              </TableHead>
            ) : null} */}
            <TableHead className={cn("h-8 bg-[#f7f8fa]", cols.remove)}>
              <span className="sr-only">Remove</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.length ? (
            lines.map((line) => (
              <LineItemRow
                key={line.id}
                line={line}
                locked={locked}
                showUnit={showUnit}
                allowMaterialImages={allowMaterialImages}
                wideDescription={wideDescription}
                showPricing={showPricing}
                spreadsheet={sheet}
                canRemove={!locked && lines.length > minLines}
                pricing={autoPrice.pricingIds.has(line.id)}
                sizeHint={autoPrice.hints.get(line.id) ?? null}
                onDescriptionBlur={materialPricing ? () => void autoPrice.onDescriptionBlur(line.id) : undefined}
                suggest={
                  suggestOn
                    ? {
                        context: materialPricing,
                        onPick: (suggestion) => autoPrice.applySuggestion(line.id, suggestion),
                      }
                    : null
                }
                onChange={patch}
                onRemove={() => remove(line.id)}
              />
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={colSpan} className="py-8 text-center text-sm text-muted-foreground">
                No line items yet. Add labour, material, or equipment above.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function LineItemRow({
  line,
  locked,
  showUnit,
  allowMaterialImages,
  wideDescription,
  showPricing,
  spreadsheet,
  canRemove,
  pricing = false,
  sizeHint = null,
  onDescriptionBlur,
  suggest = null,
  onChange,
  onRemove,
}: {
  line: JobCostLine;
  locked: boolean;
  showUnit: boolean;
  allowMaterialImages: boolean;
  wideDescription: boolean;
  showPricing: boolean;
  spreadsheet: boolean;
  canRemove: boolean;
  /** A price lookup for this line is in flight (spinner on Cost / Price). */
  pricing?: boolean;
  /** No exact size priced: the closest cached size (shown under the description, never applied). */
  sizeHint?: SizeHint | null;
  onDescriptionBlur?: () => void;
  /** Material autocomplete (estimate builder / templates): suggestions scoped to the line's section + trade. */
  suggest?: {
    context: MaterialPricingContext | null | undefined;
    onPick: (suggestion: MaterialSuggestion) => void;
  } | null;
  onChange: (id: string, patch: Partial<JobCostLine>) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const cols = colWidths(wideDescription);
  // Saved legacy spellings show as their unit ("hour" → Hourly); the stored value only changes
  // when the Pro picks another unit. Unknown legacy units stay as an extra option.
  const currentUnit = normalizePricingUnit(line.unit, defaultPricingUnit(line.kind));
  const unitOptions = pricingUnitOptions(currentUnit);
  const images = line.kind === "materials" ? (line.images ?? []).slice(0, MAX_MATERIAL_IMAGES) : [];
  const materialImage = images[0];
  const showImages = allowMaterialImages && line.kind === "materials";

  async function onUpload(files: FileList | null) {
    if (!files?.length || locked) return;
    const file = files[0];
    if (!file) return;
    setUploading(true);
    try {
      const response = await uploadFile(file);
      const url = extractUploadedUrl(response.data);
      if (!url) {
        toast.error("Could not upload material image.");
        return;
      }
      onChange(line.id, { images: [url] });
      toast.success("Material image uploaded.");
    } catch {
      toast.error("Could not upload material image.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  // dark:disabled — locked rows (signed / converted estimates, closed jobs) read as locked in dark mode
  // too; light mode already greys them.
  const softField =
    "h-8 border-[#94a3b8] bg-[#fafbfc] shadow-none focus-visible:bg-card disabled:cursor-not-allowed dark:disabled:opacity-60";
  const numberField =
    "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
  const compact = wideDescription;
  const hasCost = line.unitCost != null && Number.isFinite(Number(line.unitCost));

  /**
   * Cost changed: the price the customer sees stays put and the profit % follows (safe while
   * typing digit by digit). With no price yet, the price starts at cost (0% profit).
   */
  function setCost(raw: string) {
    // A typed cost is the Pro's own: it drops the catalog SKU / zip / date.
    if (raw === "") {
      onChange(line.id, { unitCost: null, profitPercent: null, ...MANUAL_COST_SOURCE, costSource: undefined });
      return;
    }
    const cost = Math.max(0, Number(raw) || 0);
    if (line.unitPrice > 0) {
      onChange(line.id, { unitCost: cost, profitPercent: profitFromPrice(cost, line.unitPrice), ...MANUAL_COST_SOURCE });
    } else {
      onChange(line.id, { unitCost: cost, profitPercent: 0, unitPrice: cost, ...MANUAL_COST_SOURCE });
    }
  }
  const fromHomeDepot = hasCost && line.costSource === "homedepot";
  const pricingSpinner = pricing ? (
    <Loader2
      className="pointer-events-none absolute top-1/2 right-1 size-3.5 -translate-y-1/2 animate-spin text-primary"
      aria-label="Checking material price"
      data-testid="material-price-spinner"
    />
  ) : null;
  const homeDepotTitle = fromHomeDepot
    ? [
        "Supplier catalog price",
        line.costSku ? `SKU ${line.costSku}` : "",
        line.costZip ? `ZIP ${line.costZip}` : "",
        line.costFetchedAt ? `checked ${new Date(line.costFetchedAt).toLocaleDateString()}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : undefined;

  /** Profit % changed (needs a cost): the price follows. */
  function setProfit(raw: string) {
    if (!hasCost) return;
    const pct = raw === "" ? 0 : Number(raw);
    const profitPercent = Number.isFinite(pct) ? pct : 0;
    onChange(line.id, { profitPercent, unitPrice: priceFromCost(line.unitCost, profitPercent) ?? line.unitPrice });
  }

  /** Price typed directly: with a cost, the profit % follows. */
  function setPrice(unitPrice: number) {
    onChange(line.id, hasCost ? { unitPrice, profitPercent: profitFromPrice(line.unitCost, unitPrice) } : { unitPrice });
  }

  // Optional add-on / alternative: a small link under the description (was its own toggle column).
  const optionalControl =
    spreadsheet && (!locked || line.optional) ? (
      <span className="inline-flex items-center gap-1.5 text-[11px]">
        {line.optional ? (
          <span
            className="rounded-full bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200"
            title="Shown to the customer, not in the total"
          >
            Optional · not in total
          </span>
        ) : null}
        {!locked ? (
          <button
            type="button"
            className="font-medium text-slate-500 hover:text-primary hover:underline"
            title={line.optional ? "Include this item in the total" : "Optional add-on or alternative: shown to the customer, not in the total"}
            onClick={() => onChange(line.id, line.optional ? { optional: false, optionGroup: "" } : { optional: true })}
          >
            {line.optional ? "Include in total" : "Mark optional"}
          </button>
        ) : null}
      </span>
    ) : null;

  return (
    <TableRow className={cn("hover:bg-transparent", spreadsheet && line.optional && "bg-amber-50/60 dark:bg-amber-500/5")}>
      <TableCell className="min-w-0 whitespace-normal align-top py-2">
        <div className="flex w-full min-w-0 flex-col gap-1">
          <div className="relative w-full min-w-0">
            <MaterialSuggest
              enabled={Boolean(suggest) && line.kind === "materials" && !locked}
              context={suggest?.context}
              section={line.section || ""}
              onPick={(suggestion) => suggest?.onPick(suggestion)}
              onBlur={onDescriptionBlur}
            >
              {(suggestProps) => (
                <Input
                  {...suggestProps}
                  aria-label="Description"
                  disabled={locked}
                  placeholder={placeholderForKind(line.kind)}
                  value={line.description}
                  onChange={(event) => onChange(line.id, { description: event.target.value })}
                  className={cn(
                    softField,
                    "w-full min-w-0 text-sm",
                    showImages && materialImage ? "pr-14" : undefined,
                  )}
                />
              )}
            </MaterialSuggest>
            {showImages && materialImage ? (
              <div className="absolute right-1.5 bottom-1 z-10">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    className="relative block h-6 w-8 overflow-hidden rounded border border-[#94a3b8] bg-white text-left"
                    title="View full image"
                    onClick={() => setLightboxOpen(true)}
                  >
                    <Image
                      src={materialImage}
                      alt="Material photo"
                      fill
                      sizes="32px"
                      className="object-cover"
                      unoptimized={
                        /^(https?:|data:|blob:)/i.test(materialImage.trim())
                      }
                    />
                  </button>
                  {!locked ? (
                    <button
                      type="button"
                      aria-label="Remove material image"
                      className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-white text-foreground ring-1 ring-border-soft"
                      onClick={() => onChange(line.id, { images: [] })}
                    >
                      <X className="size-2.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
          {sizeHint && line.kind === "materials" ? (
            <p
              className="text-[11px] leading-snug text-amber-800 dark:text-amber-300"
              title={sizeHint.title || undefined}
              data-testid="material-size-hint"
            >
              No exact price for this size. Closest cached size: {sizeHint.query} ({formatMoney(sizeHint.unitCost)}) — not applied.
            </p>
          ) : null}
          {spreadsheet && line.optional ? (
            <Input
              aria-label="Option for"
              disabled={locked}
              placeholder="Option for… (e.g. Countertop upgrade)"
              value={line.optionGroup ?? ""}
              maxLength={120}
              onChange={(event) => onChange(line.id, { optionGroup: event.target.value })}
              className={cn(softField, "h-7 w-full min-w-0 text-xs")}
            />
          ) : null}
          {!showImages && optionalControl ? <div className="flex items-center">{optionalControl}</div> : null}
          {showImages ? (
            <>
              <div className="flex flex-wrap items-center gap-1">
                {/* Locked (signed / converted): no Add / Replace image at all — it looked clickable
                    even when disabled. The photo itself still opens from the thumbnail. */}
                {!locked ? (
                  <>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => void onUpload(event.target.files)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={uploading}
                      className="h-7 gap-1 px-1.5 text-xs text-primary hover:bg-secondary"
                      onClick={() => fileRef.current?.click()}
                    >
                      {uploading ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="size-3.5" />
                      )}
                      {uploading
                        ? "Uploading…"
                        : materialImage
                          ? "Replace image"
                          : "Add image"}
                    </Button>
                  </>
                ) : null}
                {optionalControl}
              </div>
              <PhotoLightbox
                photos={
                  materialImage
                    ? [{ src: materialImage, alt: "Material photo" }]
                    : []
                }
                title="Material image"
                open={lightboxOpen && Boolean(materialImage)}
                onOpenChange={setLightboxOpen}
                index={0}
                onIndexChange={() => undefined}
              />
            </>
          ) : null}
        </div>
      </TableCell>
      <TableCell className={cn(cols.type, "align-top px-1 py-2")}>
        <Select
          disabled={locked}
          value={line.kind}
          onValueChange={(value) => {
            const kind = value as JobCostKind;
            // Any unit fits any type now: keep the Pro's unit, default only when there is none.
            const unit = line.unit?.trim() ? line.unit : defaultPricingUnit(kind);
            onChange(line.id, {
              kind,
              unit,
              ...(kind === "materials"
                ? { images: (line.images ?? []).slice(0, MAX_MATERIAL_IMAGES) }
                : { images: undefined }),
            });
          }}
        >
          <SelectTrigger
            aria-label="Type"
            size="sm"
            className={cn(
              softField,
              "w-full min-w-0 justify-between gap-1 px-1.5 py-0 text-xs [&_svg:not([class*='size-'])]:size-3.5",
            )}
          >
            <SelectValue placeholder="Type">
              {jobCostKindLabel(line.kind)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent
            position="popper"
            align="start"
            className="z-[100] min-w-[var(--radix-select-trigger-width)]"
          >
            <SelectItem value="labor">Labour</SelectItem>
            <SelectItem value="materials">Material</SelectItem>
            <SelectItem value="equipment">Equipment</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className={cn(cols.qty, "align-top px-0.5 py-2")}>
        <Input
          aria-label="Quantity"
          className={cn(
            softField,
            numberField,
            "w-full px-1 text-center tabular-nums",
            compact && "text-xs",
          )}
          disabled={locked}
          inputMode="decimal"
          min={0}
          step="any"
          type="number"
          value={Number.isFinite(line.quantity) ? line.quantity : 0}
          onChange={(event) => {
            const raw = event.target.value;
            if (raw === "") {
              onChange(line.id, { quantity: 0 });
              return;
            }
            const next = Number(raw);
            onChange(line.id, {
              quantity: Number.isFinite(next) ? next : 0,
            });
          }}
        />
      </TableCell>
      {showUnit ? (
        <TableCell className={cn(cols.unit, "align-top px-0.5 py-2")}>
          <Select
            disabled={locked}
            value={currentUnit}
            onValueChange={(unit) => onChange(line.id, { unit })}
          >
            <SelectTrigger
              aria-label="Unit"
              size="sm"
              className={cn(
                softField,
                "w-full min-w-0 justify-between gap-1 py-0 pl-2.5 pr-1.5 text-xs [&_svg:not([class*='size-'])]:size-3.5 *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:truncate",
              )}
            >
              <SelectValue placeholder="Unit" />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="center"
              className="z-[100] w-auto min-w-[7.5rem]"
            >
              {unitOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableCell>
      ) : null}
      {showPricing ? (
      <>
      {spreadsheet ? (
        <>
          <TableCell className="w-21 align-top px-0.5 py-2">
            <div className="relative mx-auto w-full">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1 -translate-y-1/2 text-xs text-muted-foreground"
              >
                $
              </span>
              <Input
                aria-label="Unit cost"
                className={cn(softField, numberField, "w-full pl-4 pr-0.5 text-center tabular-nums", compact && "text-xs", pricing && "pr-5")}
                // Locked only while the price lookup runs (no typing over / racing it); free again right after.
                disabled={locked || pricing}
                title={pricing ? "Fetching the material price…" : undefined}
                inputMode="decimal"
                min={0}
                placeholder="—"
                step="0.01"
                type="number"
                value={hasCost ? Number(line.unitCost) : ""}
                onChange={(event) => setCost(event.target.value)}
                aria-busy={pricing || undefined}
              />
              {pricingSpinner}
            </div>
            {fromHomeDepot ? (
              <span
                className="mt-0.5 flex items-center justify-center gap-0.5 text-[10px] leading-none font-medium text-[#c2410c] dark:text-orange-300"
                title={homeDepotTitle}
                data-testid="hd-cost-tag"
              >
                <Tag className="size-2.5" aria-hidden="true" />
                Catalog price
              </span>
            ) : null}
          </TableCell>
          <TableCell className="w-16 align-top px-0.5 py-2">
            <div className="relative mx-auto w-full">
              <Input
                aria-label="Profit percent"
                title={hasCost ? undefined : "Enter a cost first"}
                className={cn(softField, numberField, "w-full pr-4 pl-0.5 text-center tabular-nums", compact && "text-xs")}
                disabled={locked || !hasCost || pricing}
                inputMode="decimal"
                placeholder="—"
                step="0.1"
                type="number"
                value={hasCost && line.profitPercent != null ? Number(line.profitPercent) : ""}
                onChange={(event) => setProfit(event.target.value)}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 text-xs text-muted-foreground"
              >
                %
              </span>
            </div>
          </TableCell>
        </>
      ) : null}
      <TableCell className={cn(cols.price, "align-top px-0.5 py-2")}>
        <div className="relative mx-auto w-full">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1 -translate-y-1/2 text-xs text-muted-foreground"
          >
            $
          </span>
          <Input
            aria-label="Unit price"
            className={cn(
              softField,
              numberField,
              "w-full pl-4 pr-0.5 text-center tabular-nums",
              compact && "text-xs",
              !spreadsheet && pricing && "pr-5",
            )}
            disabled={locked || pricing}
            title={pricing ? "Fetching the material price…" : undefined}
            inputMode="decimal"
            min={0}
            placeholder="0"
            step="0.01"
            type="number"
            value={line.unitPrice ? line.unitPrice : ""}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === "") {
                setPrice(0);
                return;
              }
              const next = Number(raw);
              setPrice(Number.isFinite(next) ? next : 0);
            }}
            aria-busy={(!spreadsheet && pricing) || undefined}
          />
          {spreadsheet ? null : pricingSpinner}
        </div>
      </TableCell>
      <TableCell
        className={cn(cols.total, "align-top px-0.5 py-2 text-center")}
      >
        <div
          className={cn(
            "flex h-8 items-center justify-center self-start whitespace-nowrap leading-none font-medium tabular-nums",
            compact ? "text-xs" : "text-sm",
          )}
        >
          <span className={cn(spreadsheet && line.optional && "text-muted-foreground italic")}>
            {formatMoney(lineTotal(line))}
          </span>
        </div>
      </TableCell>
      </>
      ) : null}
      {/* Optional toggle column removed (client); see optionalControl under the description. */}
      {false ? (
        <TableCell className="w-17 align-top px-0.5 py-2 text-center">
          <div className="flex h-8 items-center justify-center">
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(line.optional)}
              aria-label={line.optional ? "Optional (not in total) — click to include" : "Included — click to make optional"}
              title={line.optional ? "Optional: shown to the customer, not in the total" : "Included in the total"}
              disabled={locked}
              onClick={() => onChange(line.id, line.optional ? { optional: false, optionGroup: "" } : { optional: true })}
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50",
                line.optional ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-600",
              )}
            >
              <span
                className={cn(
                  "inline-block size-4 rounded-full bg-white shadow transition-transform",
                  line.optional ? "translate-x-4.5" : "translate-x-0.5",
                )}
              />
            </button>
          </div>
        </TableCell>
      ) : null}
      <TableCell className={cn(cols.remove, "align-top px-0 py-2 text-center")}>
        {canRemove ? (
          <div className="flex h-8 items-center justify-center self-start">
            <Button
              aria-label={`Remove ${line.description || jobCostKindLabel(line.kind)}`}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              size="icon-sm"
              variant="ghost"
              type="button"
              onClick={onRemove}
            >
              <Trash2 />
            </Button>
          </div>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

export function LineItemsActions({
  locked,
  saving,
  onAddLabor,
  onAddMaterial,
  onAddEquipment,
  className,
}: {
  locked?: boolean;
  saving?: boolean;
  onAddLabor: () => void;
  onAddMaterial: () => void;
  onAddEquipment?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      <Button
        size="sm"
        variant="outline"
        type="button"
        disabled={locked || saving}
        onClick={onAddLabor}
        className="h-8 border-[#94a3b8]"
      >
        <Plus />
        Add labour
      </Button>
      <Button
        size="sm"
        variant="outline"
        type="button"
        disabled={locked || saving}
        onClick={onAddMaterial}
        className="h-8 border-[#94a3b8]"
      >
        <Plus />
        Add material
      </Button>
      {onAddEquipment ? (
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={locked || saving}
          onClick={onAddEquipment}
          className="h-8 border-[#94a3b8]"
        >
          <Plus />
          Add equipment
        </Button>
      ) : null}
    </div>
  );
}

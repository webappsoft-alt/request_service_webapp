import {
  CustomEstimateLineItem,
  DesignObject,
  EstimateLineCategory,
  EstimateSettings,
  EstimateSnapshot,
  ProjectDesign,
} from "@/modules/kitchen-rooms/types/design";
import { computeCountertopRuns, CountertopSummary } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";
import { deriveCabinetConfig } from "@/modules/kitchen-rooms/lib/parametric/cabinet-rules";

export const DEFAULT_ESTIMATE_SETTINGS: EstimateSettings = {
  laborHourlyRate: 85,
  wasteMarginPct: 10,
  overheadPct: 10,
  markupPct: 15,
  discountAmount: 0,
  taxPct: 8.25,
  customLineItems: [],
  catalogPriceOverrides: {},
};

export interface StructuredEstimateLine {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: EstimateLineCategory;
  quantity: number;
  unit: string;
  unitCost: number;
  unitPrice: number;
  laborHours: number;
  totalCost: number;
  totalPrice: number;
  sourceObjectIds: string[];
  isCustom?: boolean;
}

export interface CommercialEstimateSummary {
  materialCostTotal: number;
  materialSellTotal: number;
  laborHoursTotal: number;
  laborCostTotal: number;
  laborSellTotal: number;
  wasteAmount: number;
  overheadAmount: number;
  markupAmount: number;
  discountAmount: number;
  taxableSubtotal: number;
  taxAmount: number;
  internalCostTotal: number;
  customerSubtotal: number;
  grandTotal: number;
  baseQuoteTotal: number;
  approvedChangeOrdersTotal: number;
  pendingChangeOrdersCount: number;
  revisedContractTotal: number;
  grossMarginDollars: number;
  grossMarginPct: number;
  categoryTotals: Record<EstimateLineCategory, number>;
}

export interface CommercialEstimateResult {
  settings: EstimateSettings;
  lines: StructuredEstimateLine[];
  summary: CommercialEstimateSummary;
  countertopSummary: CountertopSummary;
}

function mapObjectCategory(obj: DesignObject): EstimateLineCategory {
  if (obj.category === "appliance") return "appliances";
  if (obj.category === "sink_faucet" || obj.category === "bath_fixture") return "fixtures";
  if (
    obj.category === "base_cabinet" ||
    obj.category === "wall_cabinet" ||
    obj.category === "tall_cabinet" ||
    obj.category === "island_cabinet" ||
    obj.category === "vanity"
  ) {
    return "cabinetry";
  }
  return "trim";
}

/**
 * Builds a complete, traceable Bill of Materials and commercial estimate
 * directly from the canonical ProjectDesign model.
 */
export function buildCommercialEstimate(
  project: ProjectDesign,
  overrideSettings?: Partial<EstimateSettings>
): CommercialEstimateResult {
  const settings: EstimateSettings = {
    ...DEFAULT_ESTIMATE_SETTINGS,
    ...(project.estimateSettings || {}),
    ...(overrideSettings || {}),
    customLineItems:
      overrideSettings?.customLineItems ??
      project.estimateSettings?.customLineItems ??
      DEFAULT_ESTIMATE_SETTINGS.customLineItems,
    catalogPriceOverrides:
      overrideSettings?.catalogPriceOverrides ??
      project.estimateSettings?.catalogPriceOverrides ??
      DEFAULT_ESTIMATE_SETTINGS.catalogPriceOverrides,
  };

  const priceOverrides = settings.catalogPriceOverrides || {};
  const lines: StructuredEstimateLine[] = [];

  // 1. Group placed design objects by catalogId + name for clean BOM traceability
  const grouped = new Map<
    string,
    {
      sku: string;
      name: string;
      category: EstimateLineCategory;
      quantity: number;
      unitPrice: number;
      laborHours: number;
      sourceObjectIds: string[];
    }
  >();

  for (const obj of project.objects || []) {
    const sku = obj.catalogId || obj.id;
    const ov = priceOverrides[sku];
    const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : obj.unitPrice ?? 0;
    const laborHours = ov?.laborHours !== undefined ? ov.laborHours : obj.laborHours ?? 0;
    const displayName = (obj.name || sku).replace(/\s+#\d+$/, "").trim();
    const key = `${sku}::${displayName}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.quantity += 1;
      existing.laborHours += laborHours;
      existing.sourceObjectIds.push(obj.id);
    } else {
      grouped.set(key, {
        sku,
        name: displayName,
        category: mapObjectCategory(obj),
        quantity: 1,
        unitPrice,
        laborHours,
        sourceObjectIds: [obj.id],
      });
    }
  }

  for (const [key, item] of grouped.entries()) {
    const ov = priceOverrides[item.sku];
    const unitCost =
      ov?.unitCost !== undefined
        ? ov.unitCost
        : Number((item.unitPrice * 0.68).toFixed(2)); // Wholesale / trade cost basis
    lines.push({
      id: `bom-${key}`,
      sku: item.sku,
      name: item.name,
      description: `${item.quantity} placed unit${item.quantity > 1 ? "s" : ""} (${item.laborHours.toFixed(1)} hrs install)`,
      category: item.category,
      quantity: item.quantity,
      unit: "EA",
      unitCost,
      unitPrice: item.unitPrice,
      laborHours: item.laborHours,
      totalCost: Number((unitCost * item.quantity).toFixed(2)),
      totalPrice: Number((item.unitPrice * item.quantity).toFixed(2)),
      sourceObjectIds: item.sourceObjectIds,
    });
  }

  // 2. Parametric Continuous Countertop Runs & Cutouts
  const countertopSummary = computeCountertopRuns(project.objects || [], project.materials);
  if (countertopSummary.totalNetSqFt > 0) {
    const ctSku = project.materials?.countertop?.id || "ct-surface";
    const ov = priceOverrides[ctSku];
    const baseCtRate = project.materials?.countertop?.pricePerSqFt || 85;
    const ctRate = ov?.unitPrice !== undefined ? ov.unitPrice : baseCtRate;
    const ctUnitCost =
      ov?.unitCost !== undefined ? ov.unitCost : Number((ctRate * 0.65).toFixed(2));
    const ctLaborHours =
      ov?.laborHours !== undefined
        ? Number(ov.laborHours.toFixed(1))
        : Number((countertopSummary.totalNetSqFt * 0.12).toFixed(1));
    lines.push({
      id: "bom-countertop",
      sku: ctSku,
      name: `Countertop: ${project.materials?.countertop?.name || "Quartz"}`,
      description: `${countertopSummary.runs.length} run(s), ${countertopSummary.totalLinearFeet} lf, ${countertopSummary.cutoutCount} cutout(s) deducted`,
      category: "surfaces",
      quantity: countertopSummary.totalNetSqFt,
      unit: "SQFT",
      unitCost: ctUnitCost,
      unitPrice: ctRate,
      laborHours: ctLaborHours,
      totalCost: Number((ctUnitCost * countertopSummary.totalNetSqFt).toFixed(2)),
      totalPrice: Number((ctRate * countertopSummary.totalNetSqFt).toFixed(2)),
      sourceObjectIds: countertopSummary.runs.flatMap((r) => r.cabinetIds),
    });
  }

  // 3. Backsplash Surface (from perimeter countertop linear ft)
  if (countertopSummary.totalBacksplashSqFt > 0) {
    const bsSku = project.materials?.backsplash?.id || "bs-tile";
    const ov = priceOverrides[bsSku];
    const bsRate = ov?.unitPrice !== undefined ? ov.unitPrice : 18;
    const bsCost = ov?.unitCost !== undefined ? ov.unitCost : 11.5;
    const bsLaborHours =
      ov?.laborHours !== undefined
        ? Number(ov.laborHours.toFixed(1))
        : Number((countertopSummary.totalBacksplashSqFt * 0.15).toFixed(1));
    lines.push({
      id: "bom-backsplash",
      sku: bsSku,
      name: `Backsplash: ${project.materials?.backsplash?.name || "Subway Tile"}`,
      description: `18" backsplash across perimeter runs`,
      category: "surfaces",
      quantity: countertopSummary.totalBacksplashSqFt,
      unit: "SQFT",
      unitCost: bsCost,
      unitPrice: bsRate,
      laborHours: bsLaborHours,
      totalCost: Number((bsCost * countertopSummary.totalBacksplashSqFt).toFixed(2)),
      totalPrice: Number((bsRate * countertopSummary.totalBacksplashSqFt).toFixed(2)),
      sourceObjectIds: [],
    });
  }

  // 4. Flooring Surface (from room dimensions)
  const roomW = project.dimensions?.widthInches || 168;
  const roomL = project.dimensions?.lengthInches || 144;
  const floorSqFt = Number(((roomW * roomL) / 144).toFixed(1));
  if (floorSqFt > 0) {
    const flrSku = project.materials?.flooring?.id || "flr-main";
    const ov = priceOverrides[flrSku];
    const flrRate = ov?.unitPrice !== undefined ? ov.unitPrice : 12;
    const flrCost = ov?.unitCost !== undefined ? ov.unitCost : 7.5;
    const flrLaborHours =
      ov?.laborHours !== undefined
        ? Number(ov.laborHours.toFixed(1))
        : Number((floorSqFt * 0.06).toFixed(1));
    lines.push({
      id: "bom-flooring",
      sku: flrSku,
      name: `Flooring: ${project.materials?.flooring?.name || "Hardwood Plank"}`,
      description: `${Math.round(roomW / 12)}' × ${Math.round(roomL / 12)}' room footprint`,
      category: "surfaces",
      quantity: floorSqFt,
      unit: "SQFT",
      unitCost: flrCost,
      unitPrice: flrRate,
      laborHours: flrLaborHours,
      totalCost: Number((flrCost * floorSqFt).toFixed(2)),
      totalPrice: Number((flrRate * floorSqFt).toFixed(2)),
      sourceObjectIds: [],
    });
  }

  // 5. Parametric End Panels & Filler Strips
  const endPanelSources: string[] = [];
  const fillerSources: string[] = [];
  for (const obj of project.objects || []) {
    if (obj.cabinetConfig?.endPanelLeft) endPanelSources.push(obj.id);
    if (obj.cabinetConfig?.endPanelRight) endPanelSources.push(obj.id);
    if ((obj.cabinetConfig?.fillerLeftInches || 0) > 0) fillerSources.push(obj.id);
    if ((obj.cabinetConfig?.fillerRightInches || 0) > 0) fillerSources.push(obj.id);
  }
  if (endPanelSources.length > 0) {
    const ov = priceOverrides["TRIM-END-PANEL"];
    const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : 85;
    const unitCost = ov?.unitCost !== undefined ? ov.unitCost : 52;
    const laborPerUnit = ov?.laborHours !== undefined ? ov.laborHours : 0.35;
    lines.push({
      id: "bom-end-panels",
      sku: "TRIM-END-PANEL",
      name: "Finished Cabinet End Panels",
      description: "Parametric side finish panels",
      category: "trim",
      quantity: endPanelSources.length,
      unit: "EA",
      unitCost,
      unitPrice,
      laborHours: Number((endPanelSources.length * laborPerUnit).toFixed(1)),
      totalCost: Number((endPanelSources.length * unitCost).toFixed(2)),
      totalPrice: Number((endPanelSources.length * unitPrice).toFixed(2)),
      sourceObjectIds: Array.from(new Set(endPanelSources)),
    });
  }
  if (fillerSources.length > 0) {
    const ov = priceOverrides["TRIM-FILLER"];
    const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : 35;
    const unitCost = ov?.unitCost !== undefined ? ov.unitCost : 20;
    const laborPerUnit = ov?.laborHours !== undefined ? ov.laborHours : 0.25;
    lines.push({
      id: "bom-fillers",
      sku: "TRIM-FILLER",
      name: "Cabinet Filler Strips",
      description: "Wall & corner scribe fillers",
      category: "trim",
      quantity: fillerSources.length,
      unit: "EA",
      unitCost,
      unitPrice,
      laborHours: Number((fillerSources.length * laborPerUnit).toFixed(1)),
      totalCost: Number((fillerSources.length * unitCost).toFixed(2)),
      totalPrice: Number((fillerSources.length * unitPrice).toFixed(2)),
      sourceObjectIds: Array.from(new Set(fillerSources)),
    });
  }

  // 5b. Cabinet Hardware (Pulls/Knobs, Soft-Close Hinges) & Adjustable Interior Shelves
  let totalHardwarePulls = 0;
  let totalHinges = 0;
  let totalShelves = 0;
  const hardwareSources: string[] = [];
  const shelfSources: string[] = [];

  for (const obj of project.objects || []) {
    if (
      obj.category === "base_cabinet" ||
      obj.category === "wall_cabinet" ||
      obj.category === "tall_cabinet" ||
      obj.category === "island_cabinet" ||
      obj.category === "vanity"
    ) {
      const cfg = deriveCabinetConfig(obj);
      if (obj.hardwareStyle !== "none") {
        const pulls = cfg.doorsCount + cfg.drawersCount;
        if (pulls > 0) {
          totalHardwarePulls += pulls;
          hardwareSources.push(obj.id);
        }
      }
      if (cfg.doorsCount > 0) {
        totalHinges += cfg.doorsCount * 2;
        hardwareSources.push(obj.id);
      }
      if (cfg.shelfCount > 0) {
        totalShelves += cfg.shelfCount;
        shelfSources.push(obj.id);
      }
    }
  }

  if (totalHardwarePulls > 0) {
    const ov = priceOverrides["HDW-CAB-PULL"];
    const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : 12;
    const unitCost = ov?.unitCost !== undefined ? ov.unitCost : 7.5;
    const laborPerUnit = ov?.laborHours !== undefined ? ov.laborHours : 0.08;
    lines.push({
      id: "bom-hardware-pulls",
      sku: "HDW-CAB-PULL",
      name: "Cabinet Pulls & Knobs",
      description: `${totalHardwarePulls} architectural door/drawer pulls`,
      category: "trim",
      quantity: totalHardwarePulls,
      unit: "EA",
      unitCost,
      unitPrice,
      laborHours: Number((totalHardwarePulls * laborPerUnit).toFixed(1)),
      totalCost: Number((totalHardwarePulls * unitCost).toFixed(2)),
      totalPrice: Number((totalHardwarePulls * unitPrice).toFixed(2)),
      sourceObjectIds: Array.from(new Set(hardwareSources)),
    });
  }

  if (totalHinges > 0) {
    const ov = priceOverrides["HDW-HINGE-SC"];
    const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : 8;
    const unitCost = ov?.unitCost !== undefined ? ov.unitCost : 4.8;
    const laborPerUnit = ov?.laborHours !== undefined ? ov.laborHours : 0;
    lines.push({
      id: "bom-hardware-hinges",
      sku: "HDW-HINGE-SC",
      name: "Soft-Close Concealed Hinges",
      description: `${totalHinges} European soft-close door hinges`,
      category: "trim",
      quantity: totalHinges,
      unit: "EA",
      unitCost,
      unitPrice,
      laborHours: Number((totalHinges * laborPerUnit).toFixed(1)),
      totalCost: Number((totalHinges * unitCost).toFixed(2)),
      totalPrice: Number((totalHinges * unitPrice).toFixed(2)),
      sourceObjectIds: Array.from(new Set(hardwareSources)),
    });
  }

  if (totalShelves > 0) {
    const ov = priceOverrides["TRIM-ADJ-SHELF"];
    const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : 45;
    const unitCost = ov?.unitCost !== undefined ? ov.unitCost : 26;
    const laborPerUnit = ov?.laborHours !== undefined ? ov.laborHours : 0.1;
    lines.push({
      id: "bom-shelves",
      sku: "TRIM-ADJ-SHELF",
      name: "Adjustable Cabinet Shelves",
      description: `${totalShelves} interior shelves with support pins`,
      category: "trim",
      quantity: totalShelves,
      unit: "EA",
      unitCost,
      unitPrice,
      laborHours: Number((totalShelves * laborPerUnit).toFixed(1)),
      totalCost: Number((totalShelves * unitCost).toFixed(2)),
      totalPrice: Number((totalShelves * unitPrice).toFixed(2)),
      sourceObjectIds: Array.from(new Set(shelfSources)),
    });
  }

  // 6. Custom Editable Scope Line Items (Demolition, Plumbing, Electrical, Permits, etc.)
  for (const custom of settings.customLineItems || []) {
    const qty = Math.max(0, Number(custom.quantity) || 0);
    const unitCost = Math.max(0, Number(custom.unitCost) || 0);
    const unitPrice = Math.max(0, Number(custom.unitPrice) || 0);
    lines.push({
      id: custom.id,
      sku: "CUSTOM",
      name: custom.name,
      description: custom.description || "Custom scope item",
      category: custom.category || "custom",
      quantity: qty,
      unit: custom.unit || "LS",
      unitCost,
      unitPrice,
      laborHours: 0,
      totalCost: Number((qty * unitCost).toFixed(2)),
      totalPrice: Number((qty * unitPrice).toFixed(2)),
      sourceObjectIds: [],
      isCustom: true,
    });
  }

  // Totals & Margin Calculations
  const categoryTotals: Record<EstimateLineCategory, number> = {
    cabinetry: 0,
    appliances: 0,
    fixtures: 0,
    surfaces: 0,
    trim: 0,
    labor: 0,
    custom: 0,
  };

  let materialCostTotal = 0;
  let materialSellTotal = 0;
  let laborHoursTotal = 0;

  for (const line of lines) {
    materialCostTotal += line.totalCost;
    materialSellTotal += line.totalPrice;
    laborHoursTotal += line.laborHours;
    categoryTotals[line.category] = Number((categoryTotals[line.category] + line.totalPrice).toFixed(2));
  }

  const laborSellTotal = Number((laborHoursTotal * settings.laborHourlyRate).toFixed(2));
  const laborCostTotal = Number((laborHoursTotal * (settings.laborHourlyRate * 0.62)).toFixed(2));
  categoryTotals.labor = laborSellTotal;

  const baseSell = materialSellTotal + laborSellTotal;
  const wasteAmount = Number(((materialSellTotal * settings.wasteMarginPct) / 100).toFixed(2));
  const overheadAmount = Number((((baseSell + wasteAmount) * settings.overheadPct) / 100).toFixed(2));
  const markupAmount = Number((((baseSell + wasteAmount) * settings.markupPct) / 100).toFixed(2));
  const discountAmount = Math.max(0, Number(settings.discountAmount || 0));

  const customerSubtotal = Math.max(
    0,
    Number((baseSell + wasteAmount + overheadAmount + markupAmount - discountAmount).toFixed(2))
  );
  const taxableSubtotal = Math.max(
    0,
    Number((materialSellTotal + wasteAmount + markupAmount - discountAmount).toFixed(2))
  );
  const taxAmount = Number(((taxableSubtotal * settings.taxPct) / 100).toFixed(2));
  const grandTotal = Number((customerSubtotal + taxAmount).toFixed(2));

  const internalCostTotal = Number(
    (materialCostTotal + laborCostTotal + (materialCostTotal * settings.wasteMarginPct) / 100 + overheadAmount * 0.6).toFixed(2)
  );
  const grossMarginDollars = Number((customerSubtotal - internalCostTotal).toFixed(2));
  const grossMarginPct =
    customerSubtotal > 0 ? Number(((grossMarginDollars / customerSubtotal) * 100).toFixed(1)) : 0;

  const changeOrders = project.changeOrders || [];
  const isOfficiallyApproved =
    project.proposalApproval?.status === "approved" &&
    typeof project.proposalApproval.lockedGrandTotal === "number";
  const baseQuoteTotal = isOfficiallyApproved
    ? Number((project.proposalApproval!.lockedGrandTotal || 0).toFixed(2))
    : grandTotal;

  const approvedChangeOrdersTotal = Number(
    changeOrders
      .filter((co) => co.status === "approved" && (isOfficiallyApproved || co.type !== "design_revision"))
      .reduce((sum, co) => sum + (Number(co.amountDelta) || 0), 0)
      .toFixed(2)
  );
  const pendingChangeOrdersCount = changeOrders.filter((co) => co.status === "pending").length;
  const revisedContractTotal = Number((baseQuoteTotal + approvedChangeOrdersTotal).toFixed(2));

  return {
    settings,
    lines,
    summary: {
      materialCostTotal: Number(materialCostTotal.toFixed(2)),
      materialSellTotal: Number(materialSellTotal.toFixed(2)),
      laborHoursTotal: Number(laborHoursTotal.toFixed(1)),
      laborCostTotal,
      laborSellTotal,
      wasteAmount,
      overheadAmount,
      markupAmount,
      discountAmount,
      taxableSubtotal,
      taxAmount,
      internalCostTotal,
      customerSubtotal,
      grandTotal,
      baseQuoteTotal,
      approvedChangeOrdersTotal,
      pendingChangeOrdersCount,
      revisedContractTotal,
      grossMarginDollars,
      grossMarginPct,
      categoryTotals,
    },
    countertopSummary,
  };
}

/**
 * Creates an immutable commercial estimate snapshot tied to the current design revision.
 */
export function createEstimateSnapshot(
  project: ProjectDesign,
  estimate: CommercialEstimateResult,
  label?: string,
  status: EstimateSnapshot["status"] = "draft"
): EstimateSnapshot {
  const existing = project.estimateSnapshots || [];
  const nextVer = existing.length + 1;
  return {
    id: `est-snap-${Date.now()}`,
    version: nextVer,
    label: label || `Estimate v${nextVer} (Design Rev ${project.revision})`,
    createdAt: new Date().toISOString(),
    designRevision: project.revision,
    grandTotal: estimate.summary.grandTotal,
    internalCostTotal: estimate.summary.internalCostTotal,
    grossMarginPct: estimate.summary.grossMarginPct,
    lineCount: estimate.lines.length,
    status,
    summaryNote: `${project.objects.length} design items · ${estimate.countertopSummary.totalNetSqFt} sq.ft countertops`,
    snapshotData: {
      objects: JSON.parse(JSON.stringify(project.objects || [])),
      materials: JSON.parse(JSON.stringify(project.materials)),
      openings: JSON.parse(JSON.stringify(project.openings || [])),
      dimensions: JSON.parse(JSON.stringify(project.dimensions)),
    },
  };
}

/**
 * Formats a line item quantity and unit code into a clear, human-readable label
 * (avoiding ambiguous abbreviations such as lowercase "ls" which reads like "Is").
 */
export function formatQuantityUnit(quantity: number, unit?: string): string {
  const code = (unit || "EA").trim().toUpperCase();
  switch (code) {
    case "LS":
      return quantity === 1 ? "1 flat fee" : `${quantity} lump sum`;
    case "EA":
      return `${quantity} ${quantity === 1 ? "unit" : "units"}`;
    case "SQFT":
      return `${quantity} sq ft`;
    case "HR":
    case "HRS":
      return `${quantity} ${quantity === 1 ? "hr" : "hrs"}`;
    default:
      return `${quantity} ${code.toLowerCase()}`;
  }
}


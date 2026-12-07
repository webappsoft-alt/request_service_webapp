/**
 * Estimate spreadsheet fields shared by the workspace lines, estimate items and the API payload:
 * cost per unit + profit % (which explain the unit price), and optional add-ons / alternatives
 * (shown to the customer, not in the total, not carried to the job).
 */
export type LineExtras = {
  unitCost?: number | null;
  profitPercent?: number | null;
  optional?: boolean;
  optionGroup?: string;
  /**
   * Where unitCost came from: "homedepot" = Home Depot lookup (with SKU, the zip it was priced for
   * and when); "manual" = typed by the Pro. Internal, like the cost itself.
   */
  costSource?: CostSource | "";
  costSku?: string;
  costZip?: string;
  costFetchedAt?: string | null;
};

export type CostSource = "homedepot" | "manual" | "template" | "ai";
const COST_SOURCES: CostSource[] = ["homedepot", "manual", "template", "ai"];

/** Cost provenance fields that are set (only with a cost — a line without one sends none). */
export function costSourceExtras(line: LineExtras) {
  if (line.unitCost == null || !Number.isFinite(Number(line.unitCost))) return {};
  const source = COST_SOURCES.includes(line.costSource as CostSource) ? (line.costSource as CostSource) : null;
  return {
    ...(source ? { costSource: source } : {}),
    ...(line.costSku?.trim() ? { costSku: line.costSku.trim() } : {}),
    ...(line.costZip?.trim() ? { costZip: line.costZip.trim() } : {}),
    ...(line.costFetchedAt ? { costFetchedAt: line.costFetchedAt } : {}),
  };
}

/** Cost fields to clear when the Pro types a cost by hand (it is theirs now, not Home Depot's). */
export const MANUAL_COST_SOURCE: Partial<LineExtras> = {
  costSource: "manual",
  costSku: undefined,
  costZip: undefined,
  costFetchedAt: undefined,
};

/** The unit price that cost + profit % give (rounded to cents), or null without a cost. */
export function priceFromCost(unitCost?: number | null, profitPercent?: number | null) {
  const cost = Number(unitCost);
  if (unitCost == null || !Number.isFinite(cost)) return null;
  const pct = Number(profitPercent) || 0;
  return Math.round(cost * (1 + pct / 100) * 100) / 100;
}

/** Profit % that a cost and a price imply (one decimal), or null without a cost. */
export function profitFromPrice(unitCost?: number | null, unitPrice?: number | null) {
  const cost = Number(unitCost);
  const price = Number(unitPrice);
  if (unitCost == null || !Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price)) return null;
  return Math.round(((price - cost) / cost) * 1000) / 10;
}

/** Customer-safe part: whether the line is an optional add-on, and what it is an option for. */
export function optionExtras(line: LineExtras) {
  return line.optional
    ? { optional: true as boolean, ...(line.optionGroup?.trim() ? { optionGroup: line.optionGroup.trim() } : {}) }
    : {};
}

/** All fields that are set, for the pro's own records (never the customer's copy: cost is internal). */
export function lineExtras(line: LineExtras) {
  return {
    ...(line.unitCost != null && Number.isFinite(Number(line.unitCost)) ? { unitCost: Number(line.unitCost) } : {}),
    ...(line.profitPercent != null && Number.isFinite(Number(line.profitPercent))
      ? { profitPercent: Number(line.profitPercent) }
      : {}),
    ...costSourceExtras(line),
    ...optionExtras(line),
  };
}

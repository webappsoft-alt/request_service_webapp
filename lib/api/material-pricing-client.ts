import { postData } from "@/components/api/apiFuntions";
import { providerCrmApi } from "@/components/api/ApiRoutesFile";
import type { JobCostLine } from "@/components/portal/use-job-costing";

/**
 * Home Depot material costs (backend: src/modules/material-pricing). The server prices only
 * material lines with a specific description, fills `unitCost` + costSource / costSku / costZip /
 * costFetchedAt, and never changes `unitPrice` or `profitPercent`.
 */

export type MaterialCostLineResult = {
  status: "priced" | "not_found" | "skipped" | "pending" | "error" | "unavailable";
  reason?: string;
  cached?: boolean;
  /**
   * No exact size priced: the same material in another size the DB already has — a hint for the
   * Pro only, never applied to the line (a 24x24 price must not land on a 12x12 line).
   */
  closest?: { query: string; title: string; unitCost: number; dimensions?: number[][]; zipCode?: string };
  match?: {
    title: string;
    brand: string;
    sku: string;
    productId: string;
    unitCost: number;
    listPrice: number | null;
    unit: string;
    inStock: boolean;
    thumbnail: string;
    productUrl: string;
    fetchedAt: string;
  };
};

type ApiLine = {
  id: string;
  description: string;
  kind: "labor" | "material" | "equipment";
  quantity: number;
  unit: string;
  unitPrice: number;
  unitCost?: number | null;
  profitPercent?: number | null;
  costSource?: string;
  costSku?: string;
  costZip?: string;
  costFetchedAt?: string | null;
};

export type MaterialPricingContext = {
  /** Job-site zip when the page knows it (property address); else the server uses the customer's address. */
  jobSiteZip?: string;
  customerId?: string;
  addressId?: string;
  categoryKey?: string;
  categoryName?: string;
  subcategoryName?: string;
};

type LookupLinesResponse = {
  zip: string;
  zipSource: "job_site" | "pro" | "fallback" | "none";
  items: ApiLine[];
  results: MaterialCostLineResult[];
  summary: Partial<Record<MaterialCostLineResult["status"], number>>;
};

function unwrap<T>(response: unknown): T {
  const root = (response || {}) as Record<string, unknown>;
  return (root.data ?? root) as T;
}

const toApiKind = (kind: JobCostLine["kind"]): ApiLine["kind"] =>
  kind === "materials" ? "material" : kind === "equipment" ? "equipment" : "labor";

/** Lines with a description worth sending (the server decides which are specific enough). */
function materialLines(lines: JobCostLine[]) {
  return lines.filter((line) => line.kind === "materials" && line.description.trim());
}

/**
 * Fill Home Depot costs on the material lines of `lines`.
 * @param overwrite true only for the Pro's explicit "Fetch Home Depot Costs" click (replaces a typed cost).
 * @returns patches by line id (only lines that got a cost) + the per-line outcome and the zip used.
 */
export async function fetchHomeDepotCosts(
  lines: JobCostLine[],
  context: MaterialPricingContext,
  options?: { overwrite?: boolean; silent?: boolean },
) {
  const candidates = materialLines(lines).slice(0, 60);
  if (!candidates.length) {
    return { patches: new Map<string, Partial<JobCostLine>>(), results: [], zip: "", zipSource: "none" as const, summary: {} };
  }
  const response = await postData(
    providerCrmApi.materialPricingLookupLines,
    {
      items: candidates.map((line) => ({
        id: line.id,
        description: line.description.trim().slice(0, 500),
        kind: toApiKind(line.kind),
        quantity: Number(line.quantity) || 0,
        unit: line.unit || "",
        unitPrice: Math.max(0, Number(line.unitPrice) || 0),
        ...(line.unitCost != null && Number.isFinite(Number(line.unitCost)) ? { unitCost: Number(line.unitCost) } : {}),
        ...(line.costSource ? { costSource: line.costSource } : {}),
      })),
      ...Object.fromEntries(Object.entries(context).filter(([, value]) => typeof value === "string" && value.trim())),
      overwrite: Boolean(options?.overwrite),
    },
    { silent: options?.silent },
  );
  const data = unwrap<LookupLinesResponse>(response);
  const patches = new Map<string, Partial<JobCostLine>>();
  (data.results || []).forEach((result, index) => {
    const line = data.items?.[index];
    const id = candidates[index]?.id;
    if (result.status !== "priced" || !line || !id || !(Number(line.unitCost) > 0)) return;
    patches.set(id, {
      unitCost: Number(line.unitCost),
      costSource: "homedepot",
      costSku: line.costSku || "",
      costZip: line.costZip || "",
      costFetchedAt: line.costFetchedAt || null,
    });
  });
  return { patches, results: data.results || [], zip: data.zip, zipSource: data.zipSource, summary: data.summary || {} };
}

/**
 * Apply cost patches to lines. Only unitCost + its provenance change: unitPrice and profitPercent
 * are never touched (the Pro sets their own margin; a blank profit % stays blank).
 */
export function applyCostPatches(lines: JobCostLine[], patches: Map<string, Partial<JobCostLine>>) {
  if (!patches.size) return lines;
  return lines.map((line) => {
    const patch = patches.get(line.id);
    return patch ? { ...line, ...patch } : line;
  });
}

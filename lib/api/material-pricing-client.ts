import { getData, postData } from "@/components/api/apiFuntions";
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

/** Longest a price lookup may keep a line's price fields locked. */
const LOOKUP_TIMEOUT_MS = 12_000;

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
    // The server answers within ~9 s (slow lookups come back "pending"); never wait longer than this.
    { silent: options?.silent, config: { timeout: LOOKUP_TIMEOUT_MS } },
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

/** One material suggestion while typing (backend: material-pricing/suggest.js — DB only). */
export type MaterialSuggestion = {
  /** Material text to put on the line (the same text later lookups price). */
  name: string;
  /** Home Depot product title of the priced row ("" for a catalog name). */
  title: string;
  /** null = no saved price yet: picking it fetches one. */
  unitCost: number | null;
  unit: string;
  sku: string;
  brand: string;
  thumbnail: string;
  zipCode: string;
  city: string;
  state: string;
  fetchedAt: string | null;
  priceSource: "api" | "admin" | null;
  categoryId: string | null;
  subCategoryId: string | null;
  categoryName: string;
  subCategoryName: string;
  /** subcategory / category = the line's trade · estimate = the estimate's trade (section named another) · other · all (no trade known) */
  scope: "subcategory" | "category" | "estimate" | "other" | "all";
};

export type MaterialSuggestResult = {
  items: MaterialSuggestion[];
  /** Job zip the prices were ranked for. */
  zip: string;
  context: { source: "section" | "estimate"; categoryName: string; subCategoryName: string } | null;
};

/** Trade context for suggestions: the pricing context + the line's section heading. */
export type MaterialSuggestContext = MaterialPricingContext & {
  categoryId?: string;
  subCategoryId?: string;
};

const SUGGEST_CACHE_MS = 60_000;
const suggestCache = new Map<string, { at: number; data: MaterialSuggestResult }>();

/** Suggestions for `query` (≥ 2 chars), scoped to the section / estimate trade. Cached for a minute per query + trade. */
export async function suggestMaterials(query: string, context: MaterialSuggestContext | null | undefined, section = "") {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 120);
  const params: Record<string, string> = { q, limit: "8" };
  if (section.trim()) params.section = section.trim().slice(0, 120);
  const { jobSiteZip, ...rest } = context || {};
  if (jobSiteZip?.trim()) params.zip = jobSiteZip.trim();
  for (const [key, value] of Object.entries(rest)) {
    if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  const key = JSON.stringify(params).toLowerCase();
  const hit = suggestCache.get(key);
  if (hit && Date.now() - hit.at < SUGGEST_CACHE_MS) return hit.data;
  const response = await getData(providerCrmApi.materialPricingSuggest, params, { silent: true });
  const data = unwrap<MaterialSuggestResult>(response);
  const result: MaterialSuggestResult = { items: Array.isArray(data?.items) ? data.items : [], zip: data?.zip || "", context: data?.context || null };
  if (suggestCache.size > 200) suggestCache.clear();
  suggestCache.set(key, { at: Date.now(), data: result });
  return result;
}

/** Price one material for the job (DB first, Home Depot only on a miss) — used after picking a suggestion. */
export async function lookupMaterialPrice(query: string, context: MaterialSuggestContext | null | undefined) {
  const params: Record<string, string> = { q: query.trim().slice(0, 200) };
  // The lookup takes a zip, not a customer: the job-site zip when known, else the Pro's.
  const ctx = context || {};
  if (ctx.jobSiteZip?.trim()) params.zip = ctx.jobSiteZip.trim();
  for (const key of ["categoryId", "subCategoryId", "categoryKey", "categoryName", "subcategoryName"] as const) {
    const value = ctx[key];
    if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  const response = await getData(providerCrmApi.materialPricingLookup, params, { silent: true, config: { timeout: LOOKUP_TIMEOUT_MS } });
  const data = unwrap<{ zip: string; result: { found: boolean; unitCost: number | null; sku: string; zipCode: string; unit: string; fetchedAt: string | null } | null }>(response);
  const result = data?.result;
  if (!result?.found || !(Number(result.unitCost) > 0)) return null;
  return {
    unitCost: Number(result.unitCost),
    costSku: result.sku || "",
    costZip: result.zipCode || data.zip || "",
    costFetchedAt: result.fetchedAt || null,
    unit: result.unit || "",
  };
}

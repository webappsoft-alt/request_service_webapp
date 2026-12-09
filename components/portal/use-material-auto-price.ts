"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { JobCostLine } from "@/components/portal/use-job-costing";
import { fetchHomeDepotCosts, type MaterialPricingContext, type MaterialSuggestion } from "@/lib/api/material-pricing-client";
import { priceFromCost, profitFromPrice } from "@/lib/estimate-line-extras";

/** "  1/2 in.  PEX   pipe " → "1/2 in. pex pipe" (what counts as "the same description"). */
export function normalizeMaterialQuery(text: string) {
  return String(text || "").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Worth asking the server: ≥ 4 characters with letters. The server decides what is too vague to
 * price (those cost nothing and the line stays unpriced) — a material with no saved price is never
 * skipped here.
 */
function worthPricing(query: string) {
  return query.length >= 4 && /[a-z]/.test(query);
}

export type SizeHint = { query: string; title: string; unitCost: number };

const hasCost = (line: JobCostLine) => line.unitCost != null && Number.isFinite(Number(line.unitCost));

/**
 * Manual estimate builder: when the Pro leaves a material description, look its price up
 * (backend lookup-lines — database first, Home Depot only on a miss) and fill the cost; with no
 * price yet (or a price this hook filled) the price follows the cost. Fast and safe:
 *   - normalized description; unchanged / already-priced / in-flight descriptions are skipped;
 *   - a cost the Pro typed (costSource ≠ "homedepot") is never fetched over;
 *   - per-line request token: only the latest request for a line may apply;
 *   - the answer is dropped if, meanwhile, the description changed, the line went away, or the Pro
 *     typed a cost; a price typed meanwhile is kept (only the profit % follows it).
 * `pricingIds` = lines with a lookup in flight (spinner).
 */
export function useMaterialAutoPrice({
  context,
  lines,
  onChange,
  spreadsheet,
}: {
  /** null / undefined = off (jobs, invoices, read-only views). */
  context?: MaterialPricingContext | null;
  lines: JobCostLine[];
  onChange: (lines: JobCostLine[]) => void;
  spreadsheet: boolean;
}) {
  const [pricingIds, setPricingIds] = useState<ReadonlySet<string>>(() => new Set());
  /** line id → "closest cached size" hint (shown, never applied). */
  const [hints, setHints] = useState<ReadonlyMap<string, SizeHint>>(() => new Map());
  const setHint = useCallback((id: string, hint: SizeHint | null) => {
    setHints((current) => {
      if (!hint && !current.has(id)) return current;
      const next = new Map(current);
      if (hint) next.set(id, hint);
      else next.delete(id);
      return next;
    });
  }, []);
  // Latest props for async callbacks (a response must patch the current lines, not a stale render's).
  const linesRef = useRef(lines);
  const onChangeRef = useRef(onChange);
  const contextRef = useRef(context);
  useEffect(() => {
    linesRef.current = lines;
    onChangeRef.current = onChange;
    contextRef.current = context;
  });
  /** line id → normalized description last requested (or priced). */
  const lastQueryRef = useRef(new Map<string, string>());
  /** line id → request token; only the latest may apply. */
  const tokenRef = useRef(new Map<string, number>());
  /** line id → unit price this hook set (so a later lookup may replace it; a typed price is kept). */
  const autoPriceRef = useRef(new Map<string, number>());
  /** line id → the Pro's profit % kept across a material pick (re-applied to the new cost). */
  const keepProfitRef = useRef(new Map<string, number>());

  const setPending = useCallback((id: string, pending: boolean) => {
    setPricingIds((current) => {
      if (pending === current.has(id)) return current;
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const patchLine = useCallback((id: string, patch: Partial<JobCostLine>) => {
    const next = linesRef.current.map((line) => (line.id === id ? { ...line, ...patch } : line));
    // Keep the ref current before the parent re-renders (a lookup started right after a patch reads it).
    linesRef.current = next;
    onChangeRef.current(next);
  }, []);

  /**
   * `force` (a suggestion was picked): price it even when the description was already requested or
   * the line holds a typed cost. `keepOnMiss`: no exact match keeps the cost the suggestion filled.
   */
  const runLookup = useCallback(
    async (lineId: string, options?: { force?: boolean; keepOnMiss?: boolean }) => {
      const pricingContext = contextRef.current;
      if (!pricingContext) return;
      const line = linesRef.current.find((item) => item.id === lineId);
      if (!line || line.kind !== "materials") return;
      const query = normalizeMaterialQuery(line.description);
      if (!options?.force && !worthPricing(query)) return;
      if (query.length < 2) return;
      const last = lastQueryRef.current;
      if (!options?.force) {
        // A line loaded with a Home Depot cost was priced for its current description.
        if (!last.has(lineId) && hasCost(line) && line.costSource === "homedepot") last.set(lineId, query);
        if (last.get(lineId) === query) return; // unchanged, already priced or in flight
        if (hasCost(line) && line.costSource !== "homedepot") return; // the Pro's own cost wins
      }

      last.set(lineId, query);
      const token = (tokenRef.current.get(lineId) ?? 0) + 1;
      tokenRef.current.set(lineId, token);
      const startCost = hasCost(line) ? Number(line.unitCost) : null;
      setPending(lineId, true);
      setHint(lineId, null);
      try {
        const { patches, results } = await fetchHomeDepotCosts([{ ...line, description: line.description.trim() }], pricingContext, {
          overwrite: true,
          silent: true,
        });
        if (tokenRef.current.get(lineId) !== token) return; // a newer lookup for this line owns it
        const current = linesRef.current.find((item) => item.id === lineId);
        if (!current || current.kind !== "materials" || normalizeMaterialQuery(current.description) !== query) return;
        const currentCost = hasCost(current) ? Number(current.unitCost) : null;
        if (currentCost !== startCost) return; // the Pro typed a cost while we waited

        const priceIsAuto = !(current.unitPrice > 0) || autoPriceRef.current.get(lineId) === current.unitPrice;
        const found = patches.get(lineId);
        if (!found || !(Number(found.unitCost) > 0)) {
          keepProfitRef.current.delete(lineId);
          // Timed out on the server (still looking up): stays unpriced now; the next blur asks again
          // (by then the answer is saved in the DB, so that retry costs nothing).
          if (results[0]?.status === "pending") lastQueryRef.current.delete(lineId);
          // Only another size is cached: show it as a hint; the cost input is left for the Pro.
          const closest = results[0]?.closest;
          if (closest && Number(closest.unitCost) > 0) {
            setHint(lineId, { query: closest.query, title: closest.title, unitCost: Number(closest.unitCost) });
          }
          // No exact match: drop a Home Depot cost left from the previous description (and the price
          // it filled); a price the Pro typed stays. A picked suggestion keeps its own saved price.
          if (!options?.keepOnMiss && current.costSource === "homedepot" && currentCost !== null) {
            patchLine(lineId, {
              unitCost: null,
              profitPercent: null,
              costSource: undefined,
              costSku: undefined,
              costZip: undefined,
              costFetchedAt: undefined,
              ...(priceIsAuto ? { unitPrice: 0 } : {}),
            });
            autoPriceRef.current.delete(lineId);
          }
          return;
        }
        const cost = Number(found.unitCost);
        const keptProfit = keepProfitRef.current.get(lineId);
        keepProfitRef.current.delete(lineId);
        if (priceIsAuto && keptProfit != null && spreadsheet) {
          // Picked material: the Pro's margin carries over to the new cost.
          const price = priceFromCost(cost, keptProfit) ?? cost;
          autoPriceRef.current.set(lineId, price);
          patchLine(lineId, { ...found, unitPrice: price, profitPercent: keptProfit });
        } else if (priceIsAuto) {
          autoPriceRef.current.set(lineId, cost);
          patchLine(lineId, { ...found, unitPrice: cost, profitPercent: 0 });
        } else {
          patchLine(lineId, { ...found, ...(spreadsheet ? { profitPercent: profitFromPrice(cost, current.unitPrice) } : {}) });
        }
      } catch {
        // Network / rate limit: allow another try on the next blur.
        if (tokenRef.current.get(lineId) === token) lastQueryRef.current.delete(lineId);
      } finally {
        if (tokenRef.current.get(lineId) === token) setPending(lineId, false);
      }
    },
    [patchLine, setHint, setPending, spreadsheet],
  );

  const onDescriptionBlur = useCallback((lineId: string) => runLookup(lineId), [runLookup]);

  /**
   * A material picked from the suggestions: its name goes on the line; a saved price fills Cost
   * (and Price while the price is still the automatic one) at once. The job-site price is then
   * looked up (DB first) when the suggestion has no price or was priced for another zip.
   * Quantity, a typed price and everything else stay editable as usual.
   */
  /**
   * A material picked from the suggestions.
   *   - Saved price → description + Cost (+ Price) filled at once, NO extra lookup call.
   *   - No saved price → the line's old material cost / derived price is cleared and one lookup
   *     runs (DB first, Home Depot only on a miss).
   * Price rule: a price derived from the old cost follows the new cost — keeping the Pro's profit %
   * on spreadsheet lines — while a price the Pro typed by hand stays (only the profit % follows).
   * Quantity and every field stay editable afterwards.
   */
  const applySuggestion = useCallback(
    (lineId: string, suggestion: MaterialSuggestion) => {
      const line = linesRef.current.find((item) => item.id === lineId);
      if (!line) return;
      const description = suggestion.name.trim();
      // Any lookup still running for the old description must not land on the new one.
      tokenRef.current.set(lineId, (tokenRef.current.get(lineId) ?? 0) + 1);
      setPending(lineId, false);
      setHint(lineId, null);
      keepProfitRef.current.delete(lineId);
      lastQueryRef.current.set(lineId, normalizeMaterialQuery(description));

      const oldCost = hasCost(line) ? Number(line.unitCost) : null;
      const oldProfit = line.profitPercent != null && Number.isFinite(Number(line.profitPercent)) ? Number(line.profitPercent) : null;
      // The current price came from the old cost (filled by us, equal to it, or cost × profit %).
      const priceDerived =
        !(line.unitPrice > 0) ||
        autoPriceRef.current.get(lineId) === line.unitPrice ||
        (oldCost !== null && (line.unitPrice === oldCost || (oldProfit !== null && priceFromCost(oldCost, oldProfit) === line.unitPrice)));
      const profitToKeep = spreadsheet && oldCost !== null && oldProfit !== null && priceDerived ? oldProfit : null;

      const cost = Number(suggestion.unitCost);
      if (suggestion.unitCost != null && cost > 0) {
        const provenance: Partial<JobCostLine> = {
          unitCost: cost,
          costSource: "homedepot",
          costSku: suggestion.sku || "",
          costZip: suggestion.zipCode || "",
          costFetchedAt: suggestion.fetchedAt || null,
        };
        if (priceDerived) {
          const pct = profitToKeep ?? 0;
          const price = priceFromCost(cost, pct) ?? cost;
          autoPriceRef.current.set(lineId, price);
          patchLine(lineId, { description, ...provenance, unitPrice: price, profitPercent: pct });
        } else {
          patchLine(lineId, {
            description,
            ...provenance,
            ...(spreadsheet ? { profitPercent: profitFromPrice(cost, line.unitPrice) } : {}),
          });
        }
        return; // price already known — no lookup call
      }

      // No saved price: clear what belonged to the old material, then look the new one up.
      if (profitToKeep !== null) keepProfitRef.current.set(lineId, profitToKeep);
      if (priceDerived) autoPriceRef.current.delete(lineId);
      patchLine(lineId, {
        description,
        ...(oldCost !== null
          ? { unitCost: null, profitPercent: null, costSource: undefined, costSku: undefined, costZip: undefined, costFetchedAt: undefined }
          : {}),
        ...(priceDerived ? { unitPrice: 0 } : {}),
      });
      if (contextRef.current) void runLookup(lineId, { force: true });
    },
    [patchLine, runLookup, setHint, setPending, spreadsheet],
  );

  return { pricingIds, hints, onDescriptionBlur, applySuggestion };
}

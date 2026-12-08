"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { JobCostLine } from "@/components/portal/use-job-costing";
import { fetchHomeDepotCosts, type MaterialPricingContext } from "@/lib/api/material-pricing-client";
import { profitFromPrice } from "@/lib/estimate-line-extras";

/** "  1/2 in.  PEX   pipe " → "1/2 in. pex pipe" (what counts as "the same description"). */
export function normalizeMaterialQuery(text: string) {
  return String(text || "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Worth a lookup: ≥ 4 characters and ≥ 2 words with letters (the server still skips vague lines). */
function worthPricing(query: string) {
  return query.length >= 4 && query.split(" ").filter((word) => /[a-z]/.test(word)).length >= 2;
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
    onChangeRef.current(linesRef.current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }, []);

  const onDescriptionBlur = useCallback(
    async (lineId: string) => {
      const pricingContext = contextRef.current;
      if (!pricingContext) return;
      const line = linesRef.current.find((item) => item.id === lineId);
      if (!line || line.kind !== "materials") return;
      const query = normalizeMaterialQuery(line.description);
      if (!worthPricing(query)) return;
      const last = lastQueryRef.current;
      // A line loaded with a Home Depot cost was priced for its current description.
      if (!last.has(lineId) && hasCost(line) && line.costSource === "homedepot") last.set(lineId, query);
      if (last.get(lineId) === query) return; // unchanged, already priced or in flight
      if (hasCost(line) && line.costSource !== "homedepot") return; // the Pro's own cost wins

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
          // Only another size is cached: show it as a hint; the cost input is left for the Pro.
          const closest = results[0]?.closest;
          if (closest && Number(closest.unitCost) > 0) {
            setHint(lineId, { query: closest.query, title: closest.title, unitCost: Number(closest.unitCost) });
          }
          // No exact match: drop a Home Depot cost left from the previous description (and the price
          // it filled); a price the Pro typed stays.
          if (current.costSource === "homedepot" && currentCost !== null) {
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
        if (priceIsAuto) {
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

  return { pricingIds, hints, onDescriptionBlur };
}

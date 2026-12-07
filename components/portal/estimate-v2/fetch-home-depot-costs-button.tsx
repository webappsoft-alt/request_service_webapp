"use client";

import { useState } from "react";
import { Loader2, Tag } from "lucide-react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/apiFuntions";
import type { JobCostLine } from "@/components/portal/use-job-costing";
import { Button } from "@/components/ui/button";
import { fetchHomeDepotCosts, type MaterialPricingContext } from "@/lib/api/material-pricing-client";
import { cn } from "@/lib/utils";

const ZIP_SOURCE_LABEL = {
  job_site: "job-site ZIP",
  pro: "your business ZIP",
  fallback: "the default ZIP",
  none: "US average",
} as const;

/**
 * "Fetch Home Depot Costs" — the Pro's explicit refresh: looks up every material line (a cost they
 * typed is replaced, since they asked) and fills Cost only. Price and Profit % are never changed.
 */
export function FetchHomeDepotCostsButton({
  lines,
  context,
  onPatches,
  disabled,
  className,
}: {
  lines: JobCostLine[];
  context: MaterialPricingContext;
  /** Receives cost patches by line id; apply them to the CURRENT lines (they may have changed meanwhile). */
  onPatches: (patches: Map<string, Partial<JobCostLine>>) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);
  const materialCount = lines.filter((line) => line.kind === "materials" && line.description.trim()).length;

  async function run() {
    if (loading) return;
    if (!materialCount) {
      toast.info("Add a material line first — Home Depot costs are looked up for material lines only.");
      return;
    }
    setLoading(true);
    try {
      const result = await fetchHomeDepotCosts(lines, context, { overwrite: true, silent: true });
      onPatches(result.patches);
      const priced = result.patches.size;
      const noMatch = (result.summary.not_found || 0) + (result.summary.error || 0) + (result.summary.pending || 0);
      const vague = result.results.filter((row) => row.reason === "vague_description").length;
      const where = ZIP_SOURCE_LABEL[result.zipSource] || "ZIP";
      const extra = [
        noMatch ? `${noMatch} with no exact match (left as is)` : "",
        vague ? `${vague} too general to match (name a size / pack)` : "",
      ]
        .filter(Boolean)
        .join(", ");
      if (priced) {
        toast.success(
          `Home Depot cost added to ${priced} material line${priced === 1 ? "" : "s"} (${where}${result.zip ? ` ${result.zip}` : ""}).`,
          { description: [extra, "Price and profit % unchanged — set your margin."].filter(Boolean).join(" · ") },
        );
      } else if (result.summary.unavailable) {
        toast.error("Home Depot pricing isn't set up on this server.");
      } else {
        toast.info("No exact Home Depot match for these materials.", {
          description: extra || "Costs were left as they were.",
        });
      }
    } catch (error) {
      toast.error(extractErrorMessage(error) || "Couldn't reach Home Depot pricing. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled || loading}
      onClick={() => void run()}
      title="Look up the Home Depot cost of each material line for this job's ZIP. Fills Cost only — your price and profit % stay."
      className={cn("h-8 gap-1.5 text-xs font-medium", className)}
      data-testid="fetch-hd-costs"
    >
      {loading ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Tag className="size-3.5 text-[#f96302]" aria-hidden="true" />
      )}
      {loading ? "Fetching costs…" : "Fetch Home Depot Costs"}
    </Button>
  );
}

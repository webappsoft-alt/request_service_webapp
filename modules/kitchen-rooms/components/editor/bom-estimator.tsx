"use client";

import React, { useState } from "react";
import { DesignObject, MaterialPalette, ProjectDesign } from "@/modules/kitchen-rooms/types/design";
import {
  FileText,
  Download,
  CheckCircle,
  Calculator,
  Printer,
} from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { Badge } from "@/modules/kitchen-rooms/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/modules/kitchen-rooms/components/ui/dialog";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import { toast } from "sonner";
import { computeCountertopRuns } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";

interface BOMEstimatorProps {
  project: ProjectDesign;
  objects: DesignObject[];
  materials: MaterialPalette;
}

export function BOMEstimator({
  project,
  objects,
  materials,
}: BOMEstimatorProps) {
  const [laborHourlyRate, setLaborHourlyRate] = useState<number>(85); // $85/hr
  const [wasteMarginPct, setWasteMarginPct] = useState<number>(10); // 10%
  const [taxPct, setTaxPct] = useState<number>(8.25); // 8.25%
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [signatureName, setSignatureName] = useState("");
  const [isApproved, setIsApproved] = useState(project.status === "approved");

  // Calculate Materials & Labor
  const materialSubtotal = objects.reduce(
    (sum, obj) => sum + (obj.unitPrice ?? 0),
    0,
  );
  const totalLaborHours = objects.reduce(
    (sum, obj) => sum + (obj.laborHours ?? 0),
    0,
  );
  const laborSubtotal = totalLaborHours * laborHourlyRate;

  // Parametric Cabinet Accessories (End Panels & Filler Strips)
  const endPanelCount = objects.reduce(
    (sum, o) =>
      sum +
      (o.cabinetConfig?.endPanelLeft ? 1 : 0) +
      (o.cabinetConfig?.endPanelRight ? 1 : 0),
    0,
  );
  const fillerStripCount = objects.reduce(
    (sum, o) =>
      sum +
      ((o.cabinetConfig?.fillerLeftInches || 0) > 0 ? 1 : 0) +
      ((o.cabinetConfig?.fillerRightInches || 0) > 0 ? 1 : 0),
    0,
  );
  const accessoriesTotal = endPanelCount * 85 + fillerStripCount * 35;

  // Parametric Continuous Countertop Runs & Cutouts (overhang included, sink/cooktop cutouts deducted)
  const countertopSummary = computeCountertopRuns(objects, materials);
  const countertopSqFt = countertopSummary.totalNetSqFt;

  const countertopTotal = countertopSqFt * materials.countertop.pricePerSqFt;

  const preTotal =
    materialSubtotal + laborSubtotal + countertopTotal + accessoriesTotal;
  const wasteMarginAmount = (preTotal * wasteMarginPct) / 100;
  const taxableAmount =
    materialSubtotal + countertopTotal + accessoriesTotal + wasteMarginAmount;
  const taxAmount = (taxableAmount * taxPct) / 100;
  const grandTotal = preTotal + wasteMarginAmount + taxAmount;

  const handleApproveProposal = () => {
    if (!signatureName.trim()) {
      toast.error("Please enter your legal full name to sign.");
      return;
    }
    setIsApproved(true);
    setShowProposalModal(false);
    toast.success("Design Proposal & Estimate officially approved and locked!");
  };

  return (
    <div className="flex flex-col h-full bg-card border border-[#969FAB] rounded-xl shadow-xs overflow-y-auto p-5 space-y-6">
      {/* Top Banner & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#border-soft] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-[#003f7d] flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Bill of Materials & Real-Time Estimate
            </h2>
            {isApproved ? (
              <Badge variant="success" className="gap-1">
                <CheckCircle className="h-3 w-3" /> Approved
              </Badge>
            ) : (
              <Badge variant="brand">Revision {project.revision}</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Dynamic cost schedule computed directly from {objects.length} room
            design items.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="text-xs gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" />
            Print BOM
          </Button>
          <Button
            size="sm"
            variant="brand"
            onClick={() => setShowProposalModal(true)}
            className="text-xs gap-1.5 shadow-sm"
          >
            <FileText className="h-3.5 w-3.5" />
            Generate Client Proposal
          </Button>
        </div>
      </div>

      {/* Itemized Bill of Materials Table */}
      <div className="rounded-lg border border-[#969FAB] overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#eef3f9] text-[#003f7d] font-semibold border-b border-[#969FAB]">
            <tr>
              <th className="py-2.5 px-3">Item / Description</th>
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3 text-center">Dimensions</th>
              <th className="py-2.5 px-3 text-right">Unit Price</th>
              <th className="py-2.5 px-3 text-right">Labor (Hrs)</th>
              <th className="py-2.5 px-3 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#border-soft]">
            {objects.map((obj) => (
              <tr key={obj.id} className="hover:bg-muted/40 transition-colors">
                <td className="py-2.5 px-3">
                  <div className="font-medium text-foreground">{obj.name}</div>
                  <div className="text-[10px] text-muted-foreground">
                    Finish: {materials.cabinetFinish.name} · Style:{" "}
                    {obj.doorStyle || "Shaker"}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-muted-foreground capitalize">
                  {obj.category.replace("_", " ")}
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">
                  {obj.dimensions.width}" × {obj.dimensions.height}" ×{" "}
                  {obj.dimensions.depth}"
                </td>
                <td className="py-2.5 px-3 text-right font-medium">
                  {formatCurrency(obj.unitPrice ?? 0)}
                </td>
                <td className="py-2.5 px-3 text-right text-muted-foreground">
                  {obj.laborHours ?? 0}h
                </td>
                <td className="py-2.5 px-3 text-right font-semibold text-[#003f7d]">
                  {formatCurrency(
                    (obj.unitPrice ?? 0) +
                      (obj.laborHours ?? 0) * laborHourlyRate,
                  )}
                </td>
              </tr>
            ))}

            {/* Countertop Line Item */}
            {countertopSqFt > 0 && (
              <tr className="bg-[#f8fafc] font-medium">
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-foreground">
                    Custom Countertop Fabricated & Installed
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    Material: {materials.countertop.name} ($
                    {materials.countertop.pricePerSqFt}/sq.ft)
                  </div>
                </td>
                <td className="py-2.5 px-3 text-muted-foreground">Surface</td>
                <td className="py-2.5 px-3 text-center font-mono">
                  {countertopSqFt.toFixed(1)} sq.ft
                </td>
                <td className="py-2.5 px-3 text-right font-medium">
                  ${materials.countertop.pricePerSqFt}
                </td>
                <td className="py-2.5 px-3 text-right text-muted-foreground">
                  Included
                </td>
                <td className="py-2.5 px-3 text-right font-semibold text-[#003f7d]">
                  {formatCurrency(countertopTotal)}
                </td>
              </tr>
            )}

            {/* Parametric End Panels & Fillers Line Items */}
            {endPanelCount > 0 && (
              <tr className="bg-[#f8fafc] font-medium">
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-foreground">
                    Finished Cabinet End Panels
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    Parametric finished side panels
                  </div>
                </td>
                <td className="py-2.5 px-3 text-muted-foreground">Trim</td>
                <td className="py-2.5 px-3 text-center font-mono">
                  {endPanelCount} pcs
                </td>
                <td className="py-2.5 px-3 text-right font-medium">$85.00</td>
                <td className="py-2.5 px-3 text-right text-muted-foreground">
                  Included
                </td>
                <td className="py-2.5 px-3 text-right font-semibold text-[#003f7d]">
                  {formatCurrency(endPanelCount * 85)}
                </td>
              </tr>
            )}
            {fillerStripCount > 0 && (
              <tr className="bg-[#f8fafc] font-medium">
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-foreground">
                    Cabinet Filler Strips
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    Wall &amp; corner scribe fillers
                  </div>
                </td>
                <td className="py-2.5 px-3 text-muted-foreground">Trim</td>
                <td className="py-2.5 px-3 text-center font-mono">
                  {fillerStripCount} pcs
                </td>
                <td className="py-2.5 px-3 text-right font-medium">$35.00</td>
                <td className="py-2.5 px-3 text-right text-muted-foreground">
                  Included
                </td>
                <td className="py-2.5 px-3 text-right font-semibold text-[#003f7d]">
                  {formatCurrency(fillerStripCount * 35)}
                </td>
              </tr>
            )}

            {objects.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="text-center py-8 text-muted-foreground"
                >
                  No objects added to room yet. Add items from the catalog.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Commercial Financial Controls & Totals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        {/* Cost Variables Adjustment */}
        <div className="p-4 rounded-xl border border-[#border-soft] bg-muted/20 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Contractor Cost Rates & Margins
          </h4>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">
                Labor Rate ($/hr)
              </label>
              <input
                type="number"
                value={laborHourlyRate}
                onChange={(e) =>
                  setLaborHourlyRate(Number(e.target.value) || 0)
                }
                className="w-full text-xs font-semibold px-2 py-1.5 rounded-md border border-[#969FAB] bg-background"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">
                Waste / Overage (%)
              </label>
              <input
                type="number"
                value={wasteMarginPct}
                onChange={(e) => setWasteMarginPct(Number(e.target.value) || 0)}
                className="w-full text-xs font-semibold px-2 py-1.5 rounded-md border border-[#969FAB] bg-background"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted-foreground block mb-1">
                State Sales Tax (%)
              </label>
              <input
                type="number"
                value={taxPct}
                step="0.01"
                onChange={(e) => setTaxPct(Number(e.target.value) || 0)}
                className="w-full text-xs font-semibold px-2 py-1.5 rounded-md border border-[#969FAB] bg-background"
              />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Total calculated labor: {totalLaborHours.toFixed(1)} crew
            installation hours.
          </p>
        </div>

        {/* Commercial Summary Card */}
        <div className="p-4 rounded-xl border border-[#003f7d] bg-[#f8fafc] space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Cabinetry & Fixtures:</span>
            <span className="font-medium text-foreground">
              {formatCurrency(materialSubtotal)}
            </span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Countertop Surface ({countertopSqFt.toFixed(1)} sq.ft):</span>
            <span className="font-medium text-foreground">
              {formatCurrency(countertopTotal)}
            </span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              Direct Labor ({totalLaborHours} hrs @ ${laborHourlyRate}/hr):
            </span>
            <span className="font-medium text-foreground">
              {formatCurrency(laborSubtotal)}
            </span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Waste & Protection Allowance ({wasteMarginPct}%):</span>
            <span className="font-medium text-foreground">
              {formatCurrency(wasteMarginAmount)}
            </span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Sales Tax ({taxPct}%):</span>
            <span className="font-medium text-foreground">
              {formatCurrency(taxAmount)}
            </span>
          </div>
          <div className="border-t border-[#969FAB] pt-2 flex justify-between text-base font-bold text-[#003f7d]">
            <span>Estimated Grand Total:</span>
            <span>{formatCurrency(grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Client Proposal Approval Modal */}
      <Dialog open={showProposalModal} onOpenChange={setShowProposalModal}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Formal Remodeling Proposal & E-Signature</DialogTitle>
            <DialogDescription>
              Review the project scope, specifications, and digital sign-off
              authorization.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="p-3 bg-[#eef3f9] rounded-lg border border-[#003f7d]/20 space-y-1">
              <div className="font-semibold text-[#003f7d]">
                Project: {project.name}
              </div>
              <div>
                Client: {project.clientName} ({project.clientEmail})
              </div>
              <div>
                Room Specification: {project.dimensions.widthInches}" ×{" "}
                {project.dimensions.lengthInches}" ({project.roomType})
              </div>
              <div className="font-medium pt-1">
                Approved Cabinet Finish: {materials.cabinetFinish.name}
              </div>
            </div>

            <div className="border border-[#969FAB] rounded-lg p-3 space-y-1.5">
              <div className="flex justify-between font-semibold text-sm text-[#003f7d]">
                <span>Total Scope Investment:</span>
                <span>{formatCurrency(grandTotal)}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Includes all fabrication, delivery, plumbing
                disconnect/reconnect, custom quartz fabrication, and complete
                cabinet installation.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-foreground block">
                Digital E-Signature (Type Legal Full Name)
              </label>
              <input
                type="text"
                placeholder="e.g. Jane M. Doe"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                className="w-full text-sm font-semibold px-3 py-2 rounded-lg border border-[#969FAB] bg-background focus:ring-2 focus:ring-[#003f7d]"
              />
              <p className="text-[10px] text-muted-foreground">
                By typing your name and clicking "Authorize & Accept", you agree
                to the remodeling specifications and commercial estimate above.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowProposalModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="brand"
              onClick={handleApproveProposal}
              className="gap-1.5"
            >
              <CheckCircle className="h-4 w-4" />
              Authorize & Accept Proposal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

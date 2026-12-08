"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  FileCheck2,
  GitCompareArrows,
  Lock,
  PenTool,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Unlock,
} from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import {
  ComparisonDesignOption,
  DesignComparisonView,
} from "@/modules/kitchen-rooms/components/studio/design-comparison-view";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import {
  ChangeOrderItem,
  CustomEstimateLineItem,
  EstimateLineCategory,
  EstimateSettings,
  EstimateSnapshot,
  ProposalApproval,
} from "@/modules/kitchen-rooms/types/design";
import {
  CommercialEstimateResult,
  DEFAULT_ESTIMATE_SETTINGS,
  StructuredEstimateLine,
  formatQuantityUnit,
} from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";

interface NumericInputProps {
  value: number;
  disabled?: boolean;
  step?: number | "any";
  className?: string;
  onCommit: (nextValue: number) => void;
}

function NumericInput({
  value,
  disabled = false,
  step = "any",
  className = "",
  onCommit,
}: NumericInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  return (
    <input
      type="number"
      min={0}
      step={step}
      disabled={disabled}
      value={focused ? draft : String(value)}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        e.target.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw === "") {
          onCommit(0);
          return;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        const safe = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
        setDraft(String(safe));
        onCommit(safe);
      }}
      className={`select-text border border-transparent focus:border-[#003f7d] focus:outline-none ${className}`}
    />
  );
}

interface EstimateBuilderPanelProps {
  settings: EstimateSettings;
  estimate: CommercialEstimateResult;
  isLocked: boolean;
  onUnlockProposal: () => void;
  onGoToChangeOrders: () => void;
  onUpdateSettings: (updater: (prev: EstimateSettings) => EstimateSettings) => void;
}

const CUSTOM_CATEGORIES: { value: EstimateLineCategory; label: string }[] = [
  { value: "custom", label: "Custom scope" },
  { value: "cabinetry", label: "Cabinetry" },
  { value: "surfaces", label: "Surfaces" },
  { value: "appliances", label: "Appliances" },
  { value: "fixtures", label: "Fixtures" },
  { value: "trim", label: "Trim & panels" },
];

export function EstimateBuilderPanel({
  settings,
  estimate,
  isLocked,
  onUnlockProposal,
  onGoToChangeOrders,
  onUpdateSettings,
}: EstimateBuilderPanelProps) {
  const { lines, summary } = estimate;

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCat, setNewCat] = useState<EstimateLineCategory>("custom");
  const [newQty, setNewQty] = useState("1");
  const [newUnit, setNewUnit] = useState("EA");
  const [newCost, setNewCost] = useState("450");
  const [newPrice, setNewPrice] = useState("750");

  const handleNumberChange = (
    field: keyof Pick<
      EstimateSettings,
      "laborHourlyRate" | "wasteMarginPct" | "overheadPct" | "markupPct" | "taxPct" | "discountAmount"
    >,
    val: number,
  ) => {
    onUpdateSettings((prev) => ({
      ...prev,
      [field]: Math.max(0, val),
    }));
  };

  const handleAddCustomLine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const item: CustomEstimateLineItem = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      description: newDesc.trim() || undefined,
      category: newCat,
      quantity: Math.max(0, Number(newQty) || 1),
      unit: newUnit.trim() || "EA",
      unitCost: Math.max(0, Number(newCost) || 0),
      unitPrice: Math.max(0, Number(newPrice) || 0),
    };
    onUpdateSettings((prev) => ({
      ...prev,
      customLineItems: [...(prev.customLineItems || []), item],
    }));
    setNewName("");
    setNewDesc("");
  };

  const handleRemoveCustomLine = (id: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      customLineItems: (prev.customLineItems || []).filter((item) => item.id !== id),
    }));
  };

  const handleOverrideLine = (
    sku: string,
    field: "unitCost" | "unitPrice" | "laborHours",
    val: number,
  ) => {
    onUpdateSettings((prev) => {
      const currentOverrides = { ...(prev.catalogPriceOverrides || {}) };
      currentOverrides[sku] = {
        ...(currentOverrides[sku] || {}),
        [field]: Math.max(0, val),
      };
      return {
        ...prev,
        catalogPriceOverrides: currentOverrides,
      };
    });
  };

  const handleClearOverride = (sku: string) => {
    onUpdateSettings((prev) => {
      const next = { ...(prev.catalogPriceOverrides || {}) };
      delete next[sku];
      return {
        ...prev,
        catalogPriceOverrides: next,
      };
    });
  };

  const handleResetAllDefaults = () => {
    onUpdateSettings((prev) => ({
      ...DEFAULT_ESTIMATE_SETTINGS,
      customLineItems: prev.customLineItems || [],
    }));
  };

  const catalogLines = lines.filter((l) => !l.isCustom);

  return (
    <div className="space-y-6">
      {isLocked && (
        <div className="bg-amber-50/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-amber-900">
                Proposal is approved and price-locked
              </div>
              <p className="text-xs text-amber-800/80 mt-0.5">
                Post-approval scope or pricing updates should be recorded as change orders, or unlock the proposal to revise the base estimate.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              onClick={onGoToChangeOrders}
              className="text-xs h-8 rounded-xl bg-white text-amber-900 hover:bg-amber-100/70 cursor-pointer font-medium shadow-none"
            >
              Add Change Order
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onUnlockProposal}
              className="text-xs h-8 rounded-xl bg-amber-900/10 text-amber-900 hover:bg-amber-900/15 cursor-pointer font-medium shadow-none gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Unlock</span>
            </Button>
          </div>
        </div>
      )}

      {/* 1. Internal Cost & Gross Margin Metrics Strip */}
      <div className="bg-white rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x lg:divide-slate-100">
          <div className="lg:pr-6">
            <div className="text-xs font-medium text-slate-500">Customer subtotal</div>
            <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
              {formatCurrency(summary.customerSubtotal)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Pre-tax quote total ({formatCurrency(summary.grandTotal)} incl. tax)
            </div>
          </div>

          <div className="lg:px-6">
            <div className="text-xs font-medium text-slate-500">Internal job cost</div>
            <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
              {formatCurrency(summary.internalCostTotal)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Wholesale materials, labor &amp; site waste
            </div>
          </div>

          <div className="lg:px-6">
            <div className="text-xs font-medium text-slate-500">Estimated gross profit</div>
            <div className="text-2xl font-bold tracking-tight text-emerald-700 tabular-nums mt-1">
              {formatCurrency(summary.grossMarginDollars)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Net margin before state sales tax
            </div>
          </div>

          <div className="lg:pl-6">
            <div className="text-xs font-medium text-slate-500">Gross profit margin</div>
            <div className="text-2xl font-bold tracking-tight text-[#003f7d] tabular-nums mt-1">
              {summary.grossMarginPct}%
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Target studio margin benchmark: 25%+
            </div>
          </div>
        </div>
      </div>

      {/* 2. Configurable Estimate Rules (Labor, Waste, Overhead, Markup, Tax, Discount) */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Estimate pricing rules &amp; adjustments
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure trade hourly rates, waste allowances, overhead, markup, taxes, and customer discounts.
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleResetAllDefaults}
            disabled={isLocked}
            className="text-xs h-8 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200/70 cursor-pointer font-medium shadow-none gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset defaults</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 block">Trade labor ($/hr)</span>
            <NumericInput
              disabled={isLocked}
              value={settings.laborHourlyRate}
              onCommit={(val) => handleNumberChange("laborHourlyRate", val)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 block">Material waste (%)</span>
            <NumericInput
              disabled={isLocked}
              value={settings.wasteMarginPct}
              onCommit={(val) => handleNumberChange("wasteMarginPct", val)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 block">Overhead (%)</span>
            <NumericInput
              disabled={isLocked}
              value={settings.overheadPct}
              onCommit={(val) => handleNumberChange("overheadPct", val)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 block">Markup / profit (%)</span>
            <NumericInput
              disabled={isLocked}
              value={settings.markupPct}
              onCommit={(val) => handleNumberChange("markupPct", val)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 block">Sales tax (%)</span>
            <NumericInput
              disabled={isLocked}
              value={settings.taxPct}
              onCommit={(val) => handleNumberChange("taxPct", val)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-600 block">Studio discount ($)</span>
            <NumericInput
              disabled={isLocked}
              value={settings.discountAmount}
              onCommit={(val) => handleNumberChange("discountAmount", val)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums disabled:opacity-60"
            />
          </label>
        </div>
      </div>

      {/* 3. Custom Scope Line Items ("+ Add line item") */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Custom scope line items &amp; site prep
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Add demolition, electrical, plumbing rough-in, permits, or custom adjustments directly to the estimate.
          </p>
        </div>

        <form onSubmit={handleAddCustomLine} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-slate-500">Item name</span>
            <input
              type="text"
              required
              disabled={isLocked}
              placeholder="e.g. Demolition & prep"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-slate-500">Description</span>
            <input
              type="text"
              disabled={isLocked}
              placeholder="Remove existing cabinets"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-slate-500">Category</span>
            <select
              disabled={isLocked}
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as EstimateLineCategory)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            >
              {CUSTOM_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-1 space-y-1">
            <span className="text-xs text-slate-500">Qty</span>
            <input
              type="number"
              min={0}
              step="any"
              disabled={isLocked}
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-slate-500">Unit</span>
            <select
              disabled={isLocked}
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            >
              <option value="EA">Units (each)</option>
              <option value="LS">Flat fee (lump sum)</option>
              <option value="SQFT">Sq ft</option>
              <option value="HR">Hours</option>
            </select>
          </label>

          <label className="sm:col-span-1 space-y-1">
            <span className="text-xs text-slate-500">Cost ($)</span>
            <input
              type="number"
              min={0}
              step="any"
              disabled={isLocked}
              value={newCost}
              onChange={(e) => setNewCost(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            />
          </label>

          <label className="sm:col-span-1 space-y-1">
            <span className="text-xs text-slate-500">Price ($)</span>
            <input
              type="number"
              min={0}
              step="any"
              disabled={isLocked}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums border border-transparent focus:border-[#003f7d] focus:outline-none disabled:opacity-60"
            />
          </label>

          <div className="sm:col-span-1">
            <Button
              type="submit"
              size="sm"
              disabled={isLocked || !newName.trim()}
              className="w-full h-8.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shadow-none gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </Button>
          </div>
        </form>

        {(settings.customLineItems || []).length > 0 && (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-100">
                  <th className="pb-2 font-medium">Custom item</th>
                  <th className="pb-2 font-medium text-right w-28">Qty</th>
                  <th className="pb-2 font-medium text-right w-28">Internal cost</th>
                  <th className="pb-2 font-medium text-right w-28">Client price</th>
                  <th className="pb-2 font-medium text-right w-28">Total</th>
                  <th className="pb-2 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(settings.customLineItems || []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      {item.description && (
                        <div className="text-slate-400 mt-0.5">{item.description}</div>
                      )}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-slate-700">
                      {formatQuantityUnit(item.quantity, item.unit)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-slate-500">
                      {formatCurrency(item.unitCost)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-slate-700">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums font-semibold text-slate-900">
                      {formatCurrency(item.quantity * item.unitPrice)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleRemoveCustomLine(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-40"
                        title="Remove custom line item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. Itemized Cost vs Sell Price & Margin Overrides Table */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Line-item cost, pricing &amp; margin overrides
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust unit cost, client sell rate, or install hours per SKU to fine-tune project profitability.
            </p>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">
            {catalogLines.length} catalog items
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-100">
                <th className="pb-2.5 font-medium">Item specification</th>
                <th className="pb-2.5 font-medium text-right w-28">Qty</th>
                <th className="pb-2.5 font-medium text-right w-28">Unit cost ($)</th>
                <th className="pb-2.5 font-medium text-right w-28">Unit rate ($)</th>
                <th className="pb-2.5 font-medium text-right w-24">Labor (hrs)</th>
                <th className="pb-2.5 font-medium text-right w-24">Margin</th>
                <th className="pb-2.5 font-medium text-right w-28">Line total</th>
                <th className="pb-2.5 w-14" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {catalogLines.map((line: StructuredEstimateLine) => {
                const hasOverride = Boolean(settings.catalogPriceOverrides?.[line.sku]);
                const marginPct =
                  line.unitPrice > 0
                    ? Math.round(((line.unitPrice - line.unitCost) / line.unitPrice) * 100)
                    : 0;

                return (
                  <tr key={line.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{line.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        SKU {line.sku}
                      </div>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-slate-600">
                      {formatQuantityUnit(line.quantity, line.unit)}
                    </td>
                    <td className="py-2.5 text-right">
                      <NumericInput
                        disabled={isLocked}
                        value={line.unitCost}
                        onCommit={(val) => handleOverrideLine(line.sku, "unitCost", val)}
                        className="w-22 text-right rounded-lg bg-slate-50 px-2 py-1 text-xs tabular-nums text-slate-700 disabled:opacity-60"
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <NumericInput
                        disabled={isLocked}
                        value={line.unitPrice}
                        onCommit={(val) => handleOverrideLine(line.sku, "unitPrice", val)}
                        className="w-22 text-right rounded-lg bg-slate-50 px-2 py-1 text-xs tabular-nums font-medium text-slate-900 disabled:opacity-60"
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <NumericInput
                        disabled={isLocked}
                        value={
                          line.unit === "SQFT"
                            ? line.laborHours
                            : Number((line.laborHours / Math.max(1, line.quantity)).toFixed(2))
                        }
                        onCommit={(val) => handleOverrideLine(line.sku, "laborHours", val)}
                        className="w-18 text-right rounded-lg bg-slate-50 px-2 py-1 text-xs tabular-nums text-slate-700 disabled:opacity-60"
                      />
                    </td>
                    <td className="py-2.5 text-right tabular-nums font-medium text-emerald-700">
                      {marginPct}%
                    </td>
                    <td className="py-2.5 text-right tabular-nums font-semibold text-slate-900">
                      {formatCurrency(line.totalPrice)}
                    </td>
                    <td className="py-2.5 text-right">
                      {hasOverride && !isLocked && (
                        <button
                          type="button"
                          onClick={() => handleClearOverride(line.sku)}
                          className="text-[11px] text-[#003f7d] hover:underline cursor-pointer"
                          title="Reset line pricing"
                        >
                          Reset
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface ChangeOrdersPanelProps {
  changeOrders: ChangeOrderItem[];
  isLocked?: boolean;
  hasActiveDraft?: boolean;
  originalQuoteTotal: number;
  approvedDeltaTotal: number;
  revisedTotal: number;
  onAddChangeOrder: (item: Omit<ChangeOrderItem, "id" | "number" | "createdAt" | "status">) => void;
  onUpdateChangeOrderStatus: (id: string, status: ChangeOrderItem["status"]) => void;
  onDeleteChangeOrder?: (id: string) => void;
  onStartDesignChangeOrder?: () => void;
  onOpenChangeOrderInDesign?: (co: ChangeOrderItem) => void;
}

export function ChangeOrdersPanel({
  changeOrders,
  isLocked = false,
  hasActiveDraft = false,
  originalQuoteTotal,
  approvedDeltaTotal,
  revisedTotal,
  onAddChangeOrder,
  onUpdateChangeOrderStatus,
  onStartDesignChangeOrder,
  onOpenChangeOrderInDesign,
}: ChangeOrdersPanelProps) {
  const [title, setTitle] = useState("");
  const [designImpact, setDesignImpact] = useState("");
  const [reason, setReason] = useState("");
  const [costDelta, setCostDelta] = useState("250");
  const [amountDelta, setAmountDelta] = useState("450");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddChangeOrder({
      title: title.trim(),
      designImpact: designImpact.trim() || "Updated layout specification",
      reason: reason.trim() || "Client requested modification",
      costDelta: Number(costDelta) || 0,
      amountDelta: Number(amountDelta) || 0,
    });
    setTitle("");
    setDesignImpact("");
    setReason("");
  };

  const pendingCount = changeOrders.filter((c) => c.status === "pending").length;

  return (
    <div className="space-y-6">
      {!isLocked && (
        <div className="bg-slate-100/80 rounded-2xl px-5 py-4 flex items-start gap-3">
          <Lock className="w-4 h-4 text-[#003f7d] mt-0.5 shrink-0" />
          <p className="text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-slate-900">Draft stage note:</span>{" "}
            Before client approval, you can edit cabinets, finishes, custom items, and pricing directly in Design, Materials, or Estimate builder without creating a change order. Change orders are mainly used after the client approves and locks the base quote so post-approval additions or deductions stay documented separately.
          </p>
        </div>
      )}

      {/* Contract Delta Summary Strip */}
      <div className="bg-white rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x lg:divide-slate-100">
          <div className="lg:pr-6">
            <div className="text-xs font-medium text-slate-500">Base Quote Total</div>
            <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
              {formatCurrency(originalQuoteTotal)}
            </div>
            <div className="text-xs text-slate-400 mt-1">Original commercial baseline</div>
          </div>

          <div className="lg:px-6">
            <div className="text-xs font-medium text-slate-500">Approved Change Orders</div>
            <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
              {approvedDeltaTotal >= 0 ? "+" : ""}
              {formatCurrency(approvedDeltaTotal)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {changeOrders.filter((c) => c.status === "approved").length} approved changes
            </div>
          </div>

          <div className="lg:px-6">
            <div className="text-xs font-medium text-slate-500">Pending Review</div>
            <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
              {pendingCount}
            </div>
            <div className="text-xs text-slate-400 mt-1">Awaiting client approval</div>
          </div>

          <div className="lg:pl-6">
            <div className="text-xs font-medium text-slate-500">Revised Contract Total</div>
            <div className="text-2xl font-bold tracking-tight text-[#003f7d] tabular-nums mt-1">
              {formatCurrency(revisedTotal)}
            </div>
            <div className="text-xs text-slate-400 mt-1">Base quote + approved deltas</div>
          </div>
        </div>
      </div>

      {/* Create Change Order Form */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Record a Change Order</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              For layout/cabinet additions (e.g. adding 2 cabinets), edit the 2D/3D design via Change Order so visuals, BOM, and pricing stay synchronized.
            </p>
          </div>

          {onStartDesignChangeOrder && (
            <Button
              type="button"
              size="sm"
              onClick={onStartDesignChangeOrder}
              className="h-8.5 px-3.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shadow-none shrink-0 gap-1.5"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>
                {hasActiveDraft
                  ? "Continue Editing in 2D/3D"
                  : "Open 2D/3D Design to Edit"}
              </span>
            </Button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-3 space-y-1">
            <span className="text-xs text-slate-500">Change title</span>
            <input
              type="text"
              required
              placeholder="e.g. Waterfall island edge"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none"
            />
          </label>

          <label className="sm:col-span-3 space-y-1">
            <span className="text-xs text-slate-500">Design impact</span>
            <input
              type="text"
              placeholder="Adds 14 sq ft mitered quartz"
              value={designImpact}
              onChange={(e) => setDesignImpact(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-slate-500">Reason</span>
            <input
              type="text"
              placeholder="Client upgrade request"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none"
            />
          </label>

          <label className="sm:col-span-1 space-y-1">
            <span className="text-xs text-slate-500">Cost ($)</span>
            <input
              type="number"
              step="any"
              value={costDelta}
              onChange={(e) => setCostDelta(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums border border-transparent focus:border-[#003f7d] focus:outline-none"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="text-xs text-slate-500">Price delta ($)</span>
            <input
              type="number"
              step="any"
              value={amountDelta}
              onChange={(e) => setAmountDelta(e.target.value)}
              className="w-full rounded-xl bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums border border-transparent focus:border-[#003f7d] focus:outline-none"
            />
          </label>

          <div className="sm:col-span-1">
            <Button
              type="submit"
              size="sm"
              disabled={!title.trim()}
              className="w-full h-8.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shadow-none gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </Button>
          </div>
        </form>
      </div>

      {/* Change Orders List */}
      {changeOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-xs text-slate-500">
          No change orders logged for this project yet.
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-5 sm:p-6 divide-y divide-slate-100">
          {changeOrders.map((co) => {
            const dotClass =
              co.status === "approved"
                ? "bg-emerald-500"
                : co.status === "rejected"
                ? "bg-red-500"
                : "bg-amber-500";
            const textClass =
              co.status === "approved"
                ? "text-emerald-700"
                : co.status === "rejected"
                ? "text-red-700"
                : "text-amber-700";

            return (
              <div
                key={co.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-xs font-semibold text-[#003f7d] tabular-nums">
                      {co.number}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{co.title}</span>
                    <span className="text-[11px] font-medium text-slate-400">
                      {co.type === "design_revision" ? "Design layout" : "Scope adjustment"}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                      {co.status === "approved"
                        ? "Approved"
                        : co.status === "rejected"
                        ? "Rejected"
                        : "Pending"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Impact: {co.designImpact} · Reason: {co.reason}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right mr-2">
                    <div className="text-sm font-semibold text-slate-900 tabular-nums">
                      {co.amountDelta >= 0 ? "+" : ""}
                      {formatCurrency(co.amountDelta)}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      Cost: {formatCurrency(co.costDelta)}
                    </div>
                  </div>

                  {co.status === "pending" && onOpenChangeOrderInDesign && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onOpenChangeOrderInDesign(co)}
                      className="text-xs h-8 px-3 rounded-lg bg-[#003f7d]/10 text-[#003f7d] hover:bg-[#003f7d]/20 cursor-pointer font-medium shadow-none gap-1.5"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Edit in Design</span>
                    </Button>
                  )}
                  {co.status === "pending" && (
                    <Button
                      size="sm"
                      onClick={() => onUpdateChangeOrderStatus(co.id, "approved")}
                      className="text-xs h-8 px-3 rounded-lg bg-[#003f7d] hover:bg-[#002f5e] text-white font-medium cursor-pointer shadow-none"
                    >
                      Approve
                    </Button>
                  )}
                  {co.status === "pending" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onUpdateChangeOrderStatus(co.id, "rejected")}
                      className="text-xs h-8 px-3 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200/70 cursor-pointer font-medium shadow-none"
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SignatureAcceptanceCardProps {
  approval?: ProposalApproval;
  defaultSignerName?: string;
  defaultSignerEmail?: string;
  grandTotal: number;
  onCopyShareLink?: () => void;
  onOpenClientReview?: () => void;
  onApproveProposal?: (payload: {
    signerName: string;
    signerEmail: string;
    signatureText: string;
    signatureDataUrl?: string;
  }) => void;
  onUnlockProposal: () => void;
}

export function SignatureAcceptanceCard({
  approval,
  grandTotal,
  onCopyShareLink,
  onOpenClientReview,
  onUnlockProposal,
}: SignatureAcceptanceCardProps) {
  if (approval?.status === "approved") {
    return (
      <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
            <FileCheck2 className="w-4 h-4" />
            <span>Proposal Accepted &amp; Locked</span>
          </div>
          <button
            type="button"
            onClick={onUnlockProposal}
            className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            Unlock
          </button>
        </div>

        <div className="bg-emerald-50/70 rounded-xl p-3.5 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Signed By</span>
            <span className="font-medium text-slate-900">{approval.signerName}</span>
          </div>
          {approval.approvedAt && (
            <div className="flex justify-between">
              <span className="text-slate-500">Date</span>
              <span className="font-medium text-slate-900">
                {new Date(approval.approvedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-500">Locked Amount</span>
            <span className="font-semibold text-emerald-800 tabular-nums">
              {formatCurrency(approval.lockedGrandTotal ?? grandTotal)}
            </span>
          </div>
        </div>

        {approval.signatureDataUrl ? (
          <div className="bg-slate-50 rounded-xl p-2 flex items-center justify-center">
            <img
              src={approval.signatureDataUrl}
              alt="Client signature"
              className="max-h-14 object-contain"
            />
          </div>
        ) : (
          approval.signatureText && (
            <div className="bg-slate-50 rounded-xl py-2.5 px-3 text-center font-serif italic text-base text-slate-800">
              {approval.signatureText}
            </div>
          )
        )}

        {(approval.clientFeedback || approval.ownerReply || (approval.markupPins?.length || 0) > 0) && (
          <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-700 space-y-2 border border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                Client Comments &amp; Studio Records
              </span>
              {(approval.markupPins?.length || 0) > 0 && (
                <span className="text-[10px] font-semibold text-[#003f7d]">
                  {approval.markupPins!.length} item comment{approval.markupPins!.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
            {approval.clientFeedback && (
              <p className="whitespace-pre-wrap text-slate-800">{approval.clientFeedback}</p>
            )}
            {approval.ownerReply && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-900">
                <span className="font-semibold text-rose-700">Reject Reason: </span>
                <span>{approval.ownerReply}</span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const clientDecisionStatus =
    approval?.clientDecision === "changes_requested"
      ? {
          label: "Changes Requested",
          pill: "bg-amber-50 text-amber-700 border-amber-200/70",
        }
      : approval?.clientDecision === "rejected"
        ? {
            label: "Declined by Client",
            pill: "bg-red-50 text-red-700 border-red-200/70",
          }
        : approval?.status === "sent"
          ? {
              label: "Sent to Client",
              pill: "bg-[#003f7d]/10 text-[#003f7d] border-[#003f7d]/25",
            }
          : {
              label: "Awaiting Client Signature",
              pill: "bg-[#003f7d]/10 text-[#003f7d] border-[#003f7d]/25",
            };

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-3.5 border border-[#003f7d]/20">
      <div className="border-b border-slate-100 pb-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <PenTool className="w-3.5 h-3.5 text-[#003f7d]" />
            <span>Client E-Signature</span>
          </h4>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${clientDecisionStatus.pill}`}
          >
            {clientDecisionStatus.label}
          </span>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          Proposals can only be signed and locked by the client via their private shareable link ({formatCurrency(grandTotal)}).
        </p>
      </div>

      {approval?.clientFeedback && (
        <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-700 space-y-1">
          <div className="text-[11px] font-semibold text-slate-500">
            Client Feedback{approval.signerName ? ` · ${approval.signerName}` : ""}
          </div>
          <p className="whitespace-pre-wrap">{approval.clientFeedback}</p>
        </div>
      )}

      <div className="space-y-2 pt-0.5">
        {onCopyShareLink && (
          <Button
            type="button"
            size="sm"
            onClick={onCopyShareLink}
            className="w-full h-9 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shadow-none gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Client Share Link</span>
          </Button>
        )}
        {onOpenClientReview && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onOpenClientReview}
            className="w-full h-8.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-xs font-medium cursor-pointer shadow-none gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Open Client Preview</span>
          </Button>
        )}
      </div>
    </div>
  );
}

interface RevisionComparisonPanelProps {
  snapshots: EstimateSnapshot[];
  currentOption?: ComparisonDesignOption;
}

export function RevisionComparisonPanel({
  snapshots,
  currentOption,
}: RevisionComparisonPanelProps) {
  const snapshotOptions: ComparisonDesignOption[] = snapshots
    .filter((s) => Boolean(s.snapshotData))
    .map((s) => ({
      id: s.id,
      label: s.label || `Revision v${s.version}`,
      badge: s.isOfficialApproved ? "Approved" : `v${s.version}`,
      createdAt: s.createdAt,
      grandTotal: s.grandTotal,
      lineCount: s.lineCount,
      dimensions: s.snapshotData!.dimensions,
      objects: s.snapshotData!.objects,
      openings: s.snapshotData!.openings,
      materials: s.snapshotData!.materials,
      roomType: currentOption?.roomType,
      projectName: currentOption?.projectName,
    }));

  const allOptions = currentOption
    ? [currentOption, ...snapshotOptions]
    : snapshotOptions;

  if (allOptions.length >= 2 && snapshotOptions.length >= 1) {
    return (
      <DesignComparisonView
        options={allOptions}
        title="Compare Design Revisions Side-by-Side"
        subtitle="Inspect 3D/2D layout, finishes, and quote differences between any two versions."
        defaultLeftId={snapshotOptions[0]?.id}
        defaultRightId={currentOption?.id || snapshotOptions[1]?.id}
      />
    );
  }

  return null;
}

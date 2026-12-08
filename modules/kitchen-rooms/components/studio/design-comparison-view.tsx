"use client";

import React, { useMemo, useState } from "react";
import { Box, GitCompareArrows, Layers, X } from "lucide-react";
import { Planner2D } from "@/modules/kitchen-rooms/components/editor/planner-2d";
import { Viewer3D } from "@/modules/kitchen-rooms/components/editor/viewer-3d";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import {
  DesignObject,
  MaterialPalette,
  RoomDimensions,
  RoomType,
  WallOpening,
} from "@/modules/kitchen-rooms/types/design";

export interface ComparisonDesignOption {
  id: string;
  label: string;
  badge?: string;
  createdAt?: string;
  grandTotal: number;
  lineCount?: number;
  dimensions: RoomDimensions;
  objects: DesignObject[];
  openings: WallOpening[];
  materials: MaterialPalette;
  roomType?: RoomType;
  projectName?: string;
}

interface DesignComparisonViewProps {
  options: ComparisonDesignOption[];
  title?: string;
  subtitle?: string;
  defaultLeftId?: string;
  defaultRightId?: string;
  defaultViewMode?: "2d" | "3d";
  onClose?: () => void;
}

export function DesignComparisonView({
  options,
  title = "Side-by-Side Design Comparison",
  subtitle = "Compare layouts, finishes, and pricing between two design options.",
  defaultLeftId,
  defaultRightId,
  defaultViewMode = "3d",
  onClose,
}: DesignComparisonViewProps) {
  const [leftId, setLeftId] = useState<string>(
    defaultLeftId || options[1]?.id || options[0]?.id || "",
  );
  const [rightId, setRightId] = useState<string>(
    defaultRightId || options[0]?.id || "",
  );
  const [viewMode, setViewMode] = useState<"2d" | "3d">(defaultViewMode);

  const leftOption =
    options.find((o) => o.id === leftId) || options[1] || options[0];
  const rightOption =
    options.find((o) => o.id === rightId) || options[0];

  const materialComparisons = useMemo(() => {
    if (!leftOption || !rightOption) return [];
    const rows = [
      {
        label: "Cabinetry Finish",
        leftName: leftOption.materials.cabinetFinish?.name || "Default",
        leftColor: leftOption.materials.cabinetFinish?.color || "#F8F7F2",
        rightName: rightOption.materials.cabinetFinish?.name || "Default",
        rightColor: rightOption.materials.cabinetFinish?.color || "#F8F7F2",
      },
      {
        label: "Countertop",
        leftName: leftOption.materials.countertop?.name || "Default",
        leftColor: leftOption.materials.countertop?.color || "#F1F0EA",
        rightName: rightOption.materials.countertop?.name || "Default",
        rightColor: rightOption.materials.countertop?.color || "#F1F0EA",
      },
      {
        label: "Backsplash",
        leftName: leftOption.materials.backsplash?.name || "Default",
        leftColor: leftOption.materials.backsplash?.color || "#E2E8F0",
        rightName: rightOption.materials.backsplash?.name || "Default",
        rightColor: rightOption.materials.backsplash?.color || "#E2E8F0",
      },
      {
        label: "Flooring",
        leftName: leftOption.materials.flooring?.name || "Default",
        leftColor: leftOption.materials.flooring?.color || "#D8C2A7",
        rightName: rightOption.materials.flooring?.name || "Default",
        rightColor: rightOption.materials.flooring?.color || "#D8C2A7",
      },
      {
        label: "Wall Paint",
        leftName: leftOption.materials.wallPaint?.name || "Default",
        leftColor: leftOption.materials.wallPaint?.color || "#F8FAFC",
        rightName: rightOption.materials.wallPaint?.name || "Default",
        rightColor: rightOption.materials.wallPaint?.color || "#F8FAFC",
      },
    ];
    return rows.map((r) => ({
      ...r,
      changed:
        r.leftName !== r.rightName || r.leftColor !== r.rightColor,
    }));
  }, [leftOption, rightOption]);

  const itemDiffRows = useMemo(() => {
    if (!leftOption || !rightOption) return [];
    const leftCounts = new Map<string, number>();
    for (const obj of leftOption.objects) {
      leftCounts.set(obj.name, (leftCounts.get(obj.name) || 0) + 1);
    }
    const rightCounts = new Map<string, number>();
    for (const obj of rightOption.objects) {
      rightCounts.set(obj.name, (rightCounts.get(obj.name) || 0) + 1);
    }
    const allNames = Array.from(
      new Set([...leftCounts.keys(), ...rightCounts.keys()]),
    );
    return allNames
      .map((name) => ({
        name,
        before: leftCounts.get(name) || 0,
        after: rightCounts.get(name) || 0,
      }))
      .filter((r) => r.before !== r.after);
  }, [leftOption, rightOption]);

  if (options.length < 2 || !leftOption || !rightOption) {
    return null;
  }

  const priceDelta = rightOption.grandTotal - leftOption.grandTotal;
  const objectDelta = rightOption.objects.length - leftOption.objects.length;

  const renderViewport = (opt: ComparisonDesignOption, side: "left" | "right") => {
    const roomWFeet = (opt.dimensions.widthInches / 12)
      .toFixed(1)
      .replace(/\.0$/, "");
    const roomLFeet = (opt.dimensions.lengthInches / 12)
      .toFixed(1)
      .replace(/\.0$/, "");

    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#003f7d]/10 text-[#003f7d] text-[10px] font-bold uppercase tracking-wide shrink-0">
              {side === "left" ? "Option A" : "Option B"}
            </span>
            <span className="text-xs font-semibold text-slate-900 truncate">
              {opt.label}
            </span>
            {opt.badge && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 shrink-0">
                {opt.badge}
              </span>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-bold text-[#003f7d] tabular-nums">
              {formatCurrency(opt.grandTotal)}
            </div>
            <div className="text-[10px] text-slate-400 tabular-nums">
              {opt.objects.length} items · {roomWFeet}&apos; × {roomLFeet}&apos;
            </div>
          </div>
        </div>

        <div className="relative h-[340px] sm:h-[380px] w-full bg-[#f5f7fb] overflow-hidden">
          {viewMode === "2d" ? (
            <Planner2D
              dimensions={opt.dimensions}
              openings={opt.openings}
              objects={opt.objects}
              selectedObjectId={null}
              onSelectObject={() => {}}
              onUpdateObject={() => {}}
              onDeleteObject={() => {}}
              cabinetColor={opt.materials.cabinetFinish?.color || "#F8F7F2"}
              wallColor={opt.materials.wallPaint?.color || "#F8FAFC"}
              wallDesign={opt.materials.wallPaint?.design || "paint"}
              wallName={opt.materials.wallPaint?.name || "Soft Linen Gray"}
              floorColor={opt.materials.flooring?.color || "#D4B996"}
              floorDesign={opt.materials.flooring?.material || "hardwood_oak"}
              isActive={true}
              activeTool="view"
              lockViewport={true}
              roomType={opt.roomType}
              projectName={opt.projectName}
            />
          ) : (
            <Viewer3D
              dimensions={opt.dimensions}
              objects={opt.objects}
              materials={opt.materials}
              openings={opt.openings}
              selectedObjectId={null}
              onSelectObject={() => {}}
              isPresentationMode={true}
              activeTool="view"
              autoRotate={false}
              showCeiling={false}
              isActive={true}
              initialCameraMode="inside"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-5 shadow-xs">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#003f7d]/10 text-[#003f7d] flex items-center justify-center shrink-0">
            <GitCompareArrows className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="Select Option A"
            value={leftOption.id}
            onChange={(e) => setLeftId(e.target.value)}
            className="h-8 rounded-xl bg-slate-50 border border-slate-200 px-2.5 text-xs font-medium text-slate-800 focus:border-[#003f7d] focus:outline-none max-w-[200px]"
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                A: {o.label} ({formatCurrency(o.grandTotal)})
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-400 font-medium">vs</span>

          <select
            aria-label="Select Option B"
            value={rightOption.id}
            onChange={(e) => setRightId(e.target.value)}
            className="h-8 rounded-xl bg-slate-50 border border-slate-200 px-2.5 text-xs font-medium text-slate-800 focus:border-[#003f7d] focus:outline-none max-w-[200px]"
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                B: {o.label} ({formatCurrency(o.grandTotal)})
              </option>
            ))}
          </select>

          <div className="inline-flex items-center rounded-xl bg-slate-100 p-0.5 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setViewMode("3d")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                viewMode === "3d"
                  ? "bg-[#003f7d] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Box className="w-3 h-3" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("2d")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                viewMode === "2d"
                  ? "bg-[#003f7d] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>2D Plan</span>
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-xs font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Compare</span>
            </button>
          )}
        </div>
      </div>

      {/* Side-by-Side Visual Viewports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderViewport(leftOption, "left")}
        {renderViewport(rightOption, "right")}
      </div>

      {/* Price & Scope Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/60 p-3.5">
          <div className="text-slate-500">Option A ({leftOption.label})</div>
          <div className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
            {formatCurrency(leftOption.grandTotal)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {leftOption.objects.length} placed items
            {typeof leftOption.lineCount === "number"
              ? ` · ${leftOption.lineCount} BOM lines`
              : ""}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50/90 border border-slate-200/60 p-3.5">
          <div className="text-slate-500">Option B ({rightOption.label})</div>
          <div className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
            {formatCurrency(rightOption.grandTotal)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {rightOption.objects.length} placed items
            {typeof rightOption.lineCount === "number"
              ? ` · ${rightOption.lineCount} BOM lines`
              : ""}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50/90 border border-slate-200/60 p-3.5">
          <div className="text-slate-500">Net Difference (A → B)</div>
          <div
            className={`text-base font-bold tabular-nums mt-0.5 ${
              priceDelta > 0
                ? "text-amber-700"
                : priceDelta < 0
                  ? "text-emerald-700"
                  : "text-slate-900"
            }`}
          >
            {priceDelta > 0 ? "+" : ""}
            {formatCurrency(priceDelta)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {objectDelta === 0
              ? "Same placed item count"
              : `${objectDelta > 0 ? "+" : ""}${objectDelta} placed item${Math.abs(objectDelta) === 1 ? "" : "s"}`}
          </div>
        </div>
      </div>

      {/* Materials & Finishes Comparison */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-800">
          Materials &amp; Finishes Comparison
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {materialComparisons.map((mat) => (
            <div
              key={mat.label}
              className={`rounded-xl border p-3 space-y-2 text-xs ${
                mat.changed
                  ? "border-[#003f7d]/30 bg-[#003f7d]/[0.03]"
                  : "border-slate-200/70 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  {mat.label}
                </span>
                {mat.changed && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#003f7d]/10 text-[#003f7d]">
                    Changed
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-4 h-4 rounded border border-slate-200 shrink-0"
                    style={{ backgroundColor: mat.leftColor }}
                  />
                  <span className="text-[11px] text-slate-600 truncate">
                    A: {mat.leftName}
                  </span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-4 h-4 rounded border border-slate-200 shrink-0"
                    style={{ backgroundColor: mat.rightColor }}
                  />
                  <span className="text-[11px] font-medium text-slate-900 truncate">
                    B: {mat.rightName}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Itemized Layout Differences */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-800">
          Layout &amp; Item Differences
        </div>
        {itemDiffRows.length > 0 ? (
          <div className="rounded-xl border border-slate-200/80 divide-y divide-slate-100 text-xs">
            {itemDiffRows.map((row) => {
              const delta = row.after - row.before;
              return (
                <div
                  key={row.name}
                  className="px-3.5 py-2 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-800">{row.name}</span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-slate-500">
                      {row.before} → {row.after}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        delta > 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-slate-400 bg-slate-50 rounded-xl px-3.5 py-2.5">
            Identical item counts between {leftOption.label} and {rightOption.label} (differences reflect finishes, dimensions, or pricing).
          </div>
        )}
      </div>
    </div>
  );
}

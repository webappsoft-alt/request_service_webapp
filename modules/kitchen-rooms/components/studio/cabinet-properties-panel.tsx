"use client";

import React, { useState, useEffect } from "react";
import { X, Copy, Check, ChevronDown, ChevronUp, Layers, Sliders, Trash2 } from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { DesignObject } from "@/modules/kitchen-rooms/types/design";
import { toast } from "sonner";

interface CabinetPropertiesPanelProps {
  selectedObject?: DesignObject | null;
  onUpdateObject?: (id: string, updates: Partial<DesignObject>) => void;
  onDeleteObject?: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onClose?: () => void;
  cabinetFinishName?: string;
  hardwareName?: string;
}

export function CabinetPropertiesPanel({
  selectedObject,
  onUpdateObject,
  onDeleteObject,
  onDuplicate,
  onClose,
  cabinetFinishName = "White Paint (Matte)",
  hardwareName = "Gold Bar 128mm",
}: CabinetPropertiesPanelProps) {
  const [activeTab, setActiveTab] = useState<"dimensions" | "options">("dimensions");
  const [width, setWidth] = useState("36");
  const [height, setHeight] = useState("34.5");
  const [depth, setDepth] = useState("24");
  const [doors, setDoors] = useState("2");
  const [drawers, setDrawers] = useState("0");
  const [doorStyle, setDoorStyle] = useState<"Shaker" | "Slab" | "Raised">("Shaker");
  const [isMaterialsOpen, setIsMaterialsOpen] = useState(true);
  const [isAccessoriesOpen, setIsAccessoriesOpen] = useState(false);
  const [softClose, setSoftClose] = useState(true);
  const [trashPullout, setTrashPullout] = useState(false);

  useEffect(() => {
    if (selectedObject) {
      setWidth(String(selectedObject.dimensions.width || 36));
      setHeight(String(selectedObject.dimensions.height || 34.5));
      setDepth(String(selectedObject.dimensions.depth || 24));
      setDoorStyle((selectedObject.doorStyle as any) || "Shaker");

      const cfg = selectedObject.cabinetConfig;
      if (cfg?.doorsCount !== undefined) {
        setDoors(String(cfg.doorsCount));
      } else {
        const isWall = selectedObject.category === "wall_cabinet";
        const w = selectedObject.dimensions.width;
        setDoors(w >= 30 ? "2" : "1");
      }

      if (cfg?.drawersCount !== undefined) {
        setDrawers(String(cfg.drawersCount));
      } else {
        const isDrawerBase = (selectedObject.catalogId || "").includes("drawer");
        setDrawers(isDrawerBase ? "3" : "0");
      }
    }
  }, [selectedObject]);

  const handleApplyChanges = () => {
    if (!selectedObject || !onUpdateObject) return;
    const numW = parseFloat(width) || selectedObject.dimensions.width;
    const numH = parseFloat(height) || selectedObject.dimensions.height;
    const numD = parseFloat(depth) || selectedObject.dimensions.depth;

    onUpdateObject(selectedObject.id, {
      dimensions: {
        width: Math.max(6, Math.min(120, numW)),
        height: Math.max(12, Math.min(120, numH)),
        depth: Math.max(6, Math.min(60, numD)),
      },
      doorStyle,
      cabinetConfig: {
        shelfCount: selectedObject.cabinetConfig?.shelfCount ?? 1,
        toeKickHeightInches: selectedObject.cabinetConfig?.toeKickHeightInches ?? 4,
        fillerLeftInches: selectedObject.cabinetConfig?.fillerLeftInches ?? 0,
        fillerRightInches: selectedObject.cabinetConfig?.fillerRightInches ?? 0,
        hingeSide: selectedObject.cabinetConfig?.hingeSide ?? "right",
        endPanelLeft: selectedObject.cabinetConfig?.endPanelLeft ?? false,
        endPanelRight: selectedObject.cabinetConfig?.endPanelRight ?? false,
        ...(selectedObject.cabinetConfig || {}),
        doorsCount: parseInt(doors, 10) || 0,
        drawersCount: parseInt(drawers, 10) || 0,
        hasSinkCutout: (selectedObject.catalogId || "").includes("sink"),
      },
    });
    toast.success(`Updated ${selectedObject.name}`);
  };

  const handleDuplicateClick = () => {
    if (selectedObject && onDuplicate) {
      onDuplicate(selectedObject.id);
    }
  };

  const handleDeleteClick = () => {
    if (selectedObject && onDeleteObject) {
      onDeleteObject(selectedObject.id);
      toast.info(`Deleted ${selectedObject.name}`);
    }
  };

  if (!selectedObject) {
    return (
      <div className="w-80 bg-white border border-[#cbd5e1] rounded-xl shadow-xs flex flex-col h-full overflow-hidden select-none text-xs p-5 justify-center items-center text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
          <Sliders className="h-6 w-6" />
        </div>
        <h4 className="font-bold text-slate-800 text-sm mb-1">No Cabinet Selected</h4>
        <p className="text-slate-500 text-[11px] max-w-[210px] leading-relaxed">
          Click any cabinet or opening on the wall elevation drawing to inspect and customize its parameters.
        </p>
      </div>
    );
  }

  return (
    <div className="w-80 bg-white border border-[#cbd5e1] rounded-xl shadow-xs flex flex-col h-full overflow-hidden select-none text-xs">
      {/* Header matching Page 5 */}
      <div className="p-3.5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/50">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[#003f7d]" />
          <h3 className="text-xs font-bold text-slate-900">Cabinet Properties</h3>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Close Panel"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* Item Title */}
        <div className="border-b border-slate-100 pb-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 truncate pr-2">
              {selectedObject.name}
            </h4>
            <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
              {selectedObject.category.replace("_", " ")}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Style: {doorStyle} · {doors} Door{doors !== "1" ? "s" : ""}, {drawers} Drawer{drawers !== "1" ? "s" : ""}
          </p>
        </div>

        {/* Tabs: Dimensions vs Options */}
        <div className="grid grid-cols-2 border border-slate-200 rounded-lg p-0.5 bg-slate-100 text-[11px]">
          <button
            onClick={() => setActiveTab("dimensions")}
            className={`py-1 rounded-md font-semibold transition-all cursor-pointer ${
              activeTab === "dimensions"
                ? "bg-white text-[#003f7d] shadow-2xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Dimensions
          </button>
          <button
            onClick={() => setActiveTab("options")}
            className={`py-1 rounded-md font-semibold transition-all cursor-pointer ${
              activeTab === "options"
                ? "bg-white text-[#003f7d] shadow-2xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Options
          </button>
        </div>

        {activeTab === "dimensions" ? (
          <>
            {/* Dimensional Inputs matching Page 5 */}
            <div className="space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-medium text-[11px]">Width</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="6"
                    max="120"
                    step="1"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                    className="w-20 text-right px-2 py-1 border border-slate-200 rounded bg-white font-mono text-xs focus:ring-1 focus:ring-[#003f7d]"
                  />
                  <span className="text-slate-400 text-[11px] w-4">in</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-medium text-[11px]">Height</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="12"
                    max="120"
                    step="0.5"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    className="w-20 text-right px-2 py-1 border border-slate-200 rounded bg-white font-mono text-xs focus:ring-1 focus:ring-[#003f7d]"
                  />
                  <span className="text-slate-400 text-[11px] w-4">in</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-medium text-[11px]">Depth</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="6"
                    max="60"
                    step="1"
                    value={depth}
                    onChange={(e) => setDepth(e.target.value)}
                    className="w-20 text-right px-2 py-1 border border-slate-200 rounded bg-white font-mono text-xs focus:ring-1 focus:ring-[#003f7d]"
                  />
                  <span className="text-slate-400 text-[11px] w-4">in</span>
                </div>
              </div>
            </div>

            {/* Configuration SVG Diagram matching Page 5 */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col items-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2 self-start">
                Elevation Schematic
              </span>
              <div className="relative py-2 px-6">
                <svg viewBox="0 0 100 80" className="w-36 h-28 stroke-[#003f7d] fill-none stroke-[1.5]">
                  {/* Toe kick */}
                  <rect x="15" y="68" width="70" height="8" fill="#e2e8f0" stroke="#94a3b8" />
                  {/* Cabinet Box */}
                  <rect x="10" y="8" width="80" height="60" rx="1" fill="#ffffff" />
                  {/* Drawers or door lines */}
                  {parseInt(drawers, 10) > 0 ? (
                    <>
                      <line x1="10" y1="26" x2="90" y2="26" />
                      <line x1="10" y1="46" x2="90" y2="46" />
                      <line x1="40" y1="17" x2="60" y2="17" strokeLinecap="round" stroke="#003f7d" />
                      <line x1="40" y1="36" x2="60" y2="36" strokeLinecap="round" stroke="#003f7d" />
                      <line x1="40" y1="56" x2="60" y2="56" strokeLinecap="round" stroke="#003f7d" />
                    </>
                  ) : parseInt(doors, 10) >= 2 ? (
                    <>
                      <line x1="50" y1="8" x2="50" y2="68" />
                      <rect x="14" y="12" width="32" height="52" stroke="#94a3b8" strokeWidth="0.8" fill="#f8fafc" />
                      <rect x="54" y="12" width="32" height="52" stroke="#94a3b8" strokeWidth="0.8" fill="#f8fafc" />
                      <line x1="44" y1="34" x2="44" y2="44" strokeLinecap="round" stroke="#003f7d" />
                      <line x1="56" y1="34" x2="56" y2="44" strokeLinecap="round" stroke="#003f7d" />
                    </>
                  ) : (
                    <>
                      <rect x="15" y="13" width="70" height="50" stroke="#94a3b8" strokeWidth="0.8" fill="#f8fafc" />
                      <line x1="72" y1="34" x2="72" y2="44" strokeLinecap="round" stroke="#003f7d" />
                    </>
                  )}
                </svg>

                {/* Dimension Callout Overlay */}
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1 px-2 border-t border-slate-300 pt-0.5">
                  <span>← {Math.round(parseFloat(width) / 2 || 18)}" →</span>
                  <span>← {Math.round(parseFloat(width) / 2 || 18)}" →</span>
                </div>
              </div>
            </div>

            {/* Doors and Drawers Dropdowns matching Page 5 */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-600 text-[11px] block mb-1 font-semibold">Doors</label>
                <select
                  value={doors}
                  onChange={(e) => setDoors(e.target.value)}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs text-slate-800"
                >
                  <option value="0">0 Doors</option>
                  <option value="1">1 Door</option>
                  <option value="2">2 Doors</option>
                </select>
              </div>
              <div>
                <label className="text-slate-600 text-[11px] block mb-1 font-semibold">Drawers</label>
                <select
                  value={drawers}
                  onChange={(e) => setDrawers(e.target.value)}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs text-slate-800"
                >
                  <option value="0">0 Drawers</option>
                  <option value="1">1 Drawer (Top)</option>
                  <option value="2">2 Drawers</option>
                  <option value="3">3 Drawers (Full Stack)</option>
                </select>
              </div>
            </div>
          </>
        ) : (
          /* Options & Door Style Tab */
          <div className="space-y-3">
            <div>
              <label className="text-slate-600 text-[11px] block mb-1 font-semibold">Cabinet Door Profile</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["Shaker", "Slab", "Raised"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setDoorStyle(style)}
                    className={`py-2 px-1 text-center rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                      doorStyle === style
                        ? "border-[#003f7d] bg-blue-50 text-[#003f7d] shadow-2xs"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Materials & Finish Accordion */}
        <div className="border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
          <button
            onClick={() => setIsMaterialsOpen(!isMaterialsOpen)}
            className="w-full px-3 py-2 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <span>Materials & Finish</span>
            {isMaterialsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {isMaterialsOpen && (
            <div className="p-2.5 space-y-1.5 bg-white text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Exterior Finish:</span>
                <span className="font-semibold text-slate-900">{cabinetFinishName}</span>
              </div>
              <div className="flex justify-between">
                <span>Door Style:</span>
                <span className="font-semibold text-slate-900">{doorStyle} Profile</span>
              </div>
              <div className="flex justify-between">
                <span>Hardware:</span>
                <span className="font-semibold text-slate-900">{hardwareName}</span>
              </div>
            </div>
          )}
        </div>

        {/* Accessories Accordion */}
        <div className="border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
          <button
            onClick={() => setIsAccessoriesOpen(!isAccessoriesOpen)}
            className="w-full px-3 py-2 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <span>Hardware & Upgrades</span>
            {isAccessoriesOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {isAccessoriesOpen && (
            <div className="p-2.5 space-y-2 bg-white text-[11px] text-slate-600">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={softClose}
                  onChange={(e) => setSoftClose(e.target.checked)}
                  className="rounded accent-[#003f7d]"
                />
                <span className="font-medium text-slate-800">Soft-Close Hinges & Glides</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trashPullout}
                  onChange={(e) => setTrashPullout(e.target.checked)}
                  className="rounded accent-[#003f7d]"
                />
                <span className="font-medium text-slate-800">Roll-Out Waste Double Bin</span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Buttons matching Page 5 */}
      <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          variant="outline"
          onClick={handleDuplicateClick}
          className="flex-1 text-xs gap-1.5 h-8.5 rounded-lg border-slate-300 font-semibold cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5 text-slate-500" />
          Duplicate
        </Button>
        <Button
          size="sm"
          onClick={handleApplyChanges}
          className="flex-1 text-xs gap-1.5 h-8.5 rounded-lg bg-[#003f7d] hover:bg-[#002b56] text-white font-bold cursor-pointer shadow-xs"
        >
          <Check className="h-3.5 w-3.5" />
          Apply Changes
        </Button>
      </div>
    </div>
  );
}

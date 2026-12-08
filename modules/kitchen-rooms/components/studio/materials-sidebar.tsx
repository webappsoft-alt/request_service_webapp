"use client";

import React, { useState } from "react";
import { X, Check } from "lucide-react";
import { MaterialPalette } from "@/modules/kitchen-rooms/types/design";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import { PRESET_FLOOR_DESIGNS, PRESET_DOOR_STYLES, PRESET_WALL_DESIGNS, PRESET_CEILING_DESIGNS, LUXURY_COLOR_SWATCHES } from "@/modules/kitchen-rooms/types/catalog";
import {
  FloorDesignPreview,
  CabinetDoorPreview,
  CountertopPreview,
  WallDesignPreview,
  CeilingDesignPreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";

export interface HardwareOption {
  id: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
  name: string;
  finish: string;
}

interface MaterialsSidebarProps {
  materials: MaterialPalette;
  onUpdateMaterials: (materials: MaterialPalette) => void;
  onClose?: () => void;
  estimatedTotal?: number;
  onViewSummary?: () => void;
  selectedHardware?: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
  onSelectHardware?: (hw: "gold-bar" | "gold-pull" | "matte-black" | "nickel") => void;
}

export function MaterialsSidebar({
  materials,
  onUpdateMaterials,
  onClose,
  estimatedTotal = 28450,
  onViewSummary,
  selectedHardware = "gold-pull",
  onSelectHardware,
}: MaterialsSidebarProps) {
  const [activeSubtab, setActiveSubtab] = useState<
    "cabinets" | "countertops" | "walls" | "flooring" | "ceilings" | "hardware"
  >("cabinets");

  // Cabinet Colors with curated swatches
  const cabinetColors = [
    { id: "white", name: "Pure White", color: "#FFFFFF" },
    { id: "off-white", name: "Warm Linen", color: "#E6E2DC" },
    { id: "stone-gray", name: "Stone Gray", color: "#9E9A95" },
    { id: "natural-wood", name: "White Oak", color: "#D4B996" },
    { id: "midnight-navy", name: "Midnight Navy", color: "#16253B" },
    { id: "sage-green", name: "Coastal Sage", color: "#7D8D84" },
  ];

  // Countertop options
  const countertopOptions = [
    {
      id: "white-quartz",
      name: "White Quartz",
      color: "#F6F5F2",
      material: "quartz" as const,
      pricePerSqFt: 85,
    },
    {
      id: "white-marble",
      name: "Calacatta Marble",
      color: "#E8E7E4",
      material: "marble" as const,
      pricePerSqFt: 95,
    },
    {
      id: "light-granite",
      name: "Light Granite",
      color: "#D8D6D2",
      material: "granite" as const,
      pricePerSqFt: 75,
    },
    {
      id: "nero-marquina",
      name: "Nero Marquina",
      color: "#1E293B",
      material: "marble" as const,
      pricePerSqFt: 110,
    },
    {
      id: "butcher-block",
      name: "Butcher Block",
      color: "#C29562",
      material: "butcher_block" as const,
      pricePerSqFt: 60,
    },
  ];

  // 4 Hardware options with 3D isometric preview matching client screenshot Page 3
  const hardwareOptions: {
    id: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
    name: string;
    render3D: React.ReactNode;
  }[] = [
    {
      id: "gold-bar",
      name: "Gold Bar",
      render3D: (
        <svg viewBox="0 0 60 40" className="w-full h-10">
          <defs>
            <linearGradient id="goldBarGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fae084" />
              <stop offset="50%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#997a15" />
            </linearGradient>
          </defs>
          <polygon points="12,24 38,12 48,16 22,28" fill="url(#goldBarGrad)" />
          <polygon points="12,24 22,28 22,34 12,30" fill="#997a15" />
          <polygon points="22,28 48,16 48,22 22,34" fill="#b89320" />
        </svg>
      ),
    },
    {
      id: "gold-pull",
      name: "Gold Pull",
      render3D: (
        <svg viewBox="0 0 60 40" className="w-full h-10">
          <defs>
            <linearGradient id="goldPullGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fae084" />
              <stop offset="60%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#8c6d0d" />
            </linearGradient>
          </defs>
          <path
            d="M 12 28 C 12 18, 48 10, 48 20 L 44 22 C 44 14, 16 20, 16 30 Z"
            fill="url(#goldPullGrad)"
          />
          <polygon points="12,28 16,30 16,34 12,32" fill="#8c6d0d" />
          <polygon points="44,22 48,20 48,24 44,26" fill="#8c6d0d" />
        </svg>
      ),
    },
    {
      id: "matte-black",
      name: "Matte Black",
      render3D: (
        <svg viewBox="0 0 60 40" className="w-full h-10">
          <polygon points="14,24 40,12 48,16 22,28" fill="#3f3f46" />
          <polygon points="14,24 22,28 22,34 14,30" fill="#18181b" />
          <polygon points="22,28 48,16 48,22 22,34" fill="#27272a" />
        </svg>
      ),
    },
    {
      id: "nickel",
      name: "Nickel",
      render3D: (
        <svg viewBox="0 0 60 40" className="w-full h-10">
          <defs>
            <linearGradient id="nickelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
          </defs>
          <polygon points="14,24 40,12 48,16 22,28" fill="url(#nickelGrad)" />
          <polygon points="14,24 22,28 22,34 14,30" fill="#64748b" />
          <polygon points="22,28 48,16 48,22 22,34" fill="#94a3b8" />
        </svg>
      ),
    },
  ];

  return (
    <div className="w-80 bg-white border border-[#969FAB] rounded-lg shadow-sm flex flex-col h-full overflow-hidden select-none text-xs">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900 tracking-tight">Materials & Finishes</h3>
          <p className="text-xs text-slate-500">Customize authentic textures & styles</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Subtabs: Cabinets, Countertops, Walls, Flooring, Ceilings, Hardware */}
      <div className="flex border-b border-slate-200 bg-white text-xs px-2 overflow-x-auto">
        {(["cabinets", "countertops", "walls", "flooring", "ceilings", "hardware"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveSubtab(tab)}
            className={`py-2.5 px-3 font-semibold capitalize border-b-2 transition-all cursor-pointer shrink-0 ${
              activeSubtab === tab
                ? "border-[#1976d2] text-[#1976d2]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Main Material Swatches Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* ========================================================= */}
        {/* TAB: CABINETS (Door Styles & Finish Colors) */}
        {/* ========================================================= */}
        {(activeSubtab === "cabinets" || activeSubtab === ("all" as any)) && (
          <div className="space-y-4">
            {/* 1. Cabinet Door Profile Designs */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="font-bold text-xs text-slate-800">
                  Door Style Profile
                </label>
                <span className="text-[10px] text-slate-500 font-mono capitalize">
                  {materials.cabinetFinish.name || "Shaker"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PRESET_DOOR_STYLES.map((dStyle) => (
                  <button
                    key={dStyle.id}
                    onClick={() =>
                      onUpdateMaterials({
                        ...materials,
                        cabinetFinish: {
                          ...materials.cabinetFinish,
                          name: dStyle.name,
                        },
                      })
                    }
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer bg-white group ${
                      materials.cabinetFinish.name === dStyle.name ||
                      (dStyle.id === "shaker" && !materials.cabinetFinish.name.includes("Slab") && !materials.cabinetFinish.name.includes("Fluted") && !materials.cabinetFinish.name.includes("Glass"))
                        ? "border-[#1976d2] ring-1 ring-[#1976d2] shadow-xs"
                        : "border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <CabinetDoorPreview
                      style={dStyle.id}
                      finishColor={materials.cabinetFinish.color}
                      className="w-full h-14 rounded-lg mb-1.5"
                    />
                    <span className="text-[11px] font-bold text-slate-900 block truncate">
                      {dStyle.name}
                    </span>
                    <span className="text-[9px] text-slate-500 line-clamp-1">
                      {dStyle.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Cabinet Finish Color Section */}
            <div className="pt-3 border-t border-slate-100">
              <label className="font-bold text-xs text-slate-800 block mb-2">
                Cabinet Color Finish
              </label>
              <div className="grid grid-cols-3 gap-2">
                {cabinetColors.map((swatch) => {
                  const isSelected =
                    materials.cabinetFinish.color.toLowerCase() === swatch.color.toLowerCase();

                  return (
                    <button
                      key={swatch.id}
                      onClick={() =>
                        onUpdateMaterials({
                          ...materials,
                          cabinetFinish: {
                            ...materials.cabinetFinish,
                            id: swatch.id,
                            color: swatch.color,
                            type: "paint",
                          },
                        })
                      }
                      className={`flex flex-col items-center p-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#1976d2] ring-1 ring-[#1976d2] bg-blue-50/40 shadow-2xs font-bold"
                          : "border-slate-200 hover:border-slate-400 bg-white"
                      }`}
                    >
                      <CabinetDoorPreview
                        style="shaker"
                        finishColor={swatch.color}
                        showHandle={false}
                        className="w-full h-9 rounded mb-1"
                      />
                      <span className="text-[10px] text-slate-800 truncate w-full">
                        {swatch.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: COUNTERTOPS */}
        {/* ========================================================= */}
        {(activeSubtab === "countertops" || activeSubtab === ("all" as any)) && (
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="font-bold text-xs text-slate-800">
                Countertop Surfaces
              </label>
              <span className="text-[10px] text-slate-500 font-mono">
                {materials.countertop.name}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {countertopOptions.map((ct) => {
                const isSelected =
                  materials.countertop.id === ct.id ||
                  materials.countertop.name.toLowerCase().includes(ct.name.toLowerCase());

                return (
                  <button
                    key={ct.id}
                    onClick={() =>
                      onUpdateMaterials({
                        ...materials,
                        countertop: {
                          id: ct.id,
                          name: ct.name,
                          color: ct.color,
                          material: ct.material,
                          pricePerSqFt: ct.pricePerSqFt,
                        },
                      })
                    }
                    className={`flex flex-col p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-2 border-[#1976d2] bg-blue-50/30 shadow-2xs ring-1 ring-[#1976d2]/20 font-bold"
                        : "border-slate-200 bg-white hover:border-slate-400"
                    }`}
                  >
                    <CountertopPreview
                      material={ct.material}
                      color={ct.color}
                      name={ct.name}
                      className="w-full h-11 rounded-lg mb-1.5"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-900 truncate">
                        {ct.name}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#1976d2] shrink-0" />}
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5">
                      ${ct.pricePerSqFt}/sq.ft
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: HARDWARE */}
        {/* ========================================================= */}
        {(activeSubtab === "hardware" || activeSubtab === ("all" as any)) && (
          <div>
            <label className="font-bold text-xs text-slate-800 block mb-2.5">
              Cabinet Hardware Pulls
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {hardwareOptions.map((hw) => {
                const isSelected = selectedHardware === hw.id;

                return (
                  <button
                    key={hw.id}
                    onClick={() => onSelectHardware && onSelectHardware(hw.id)}
                    className={`flex flex-col items-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? "border-2 border-[#1976d2] bg-blue-50/30 shadow-2xs ring-1 ring-[#1976d2]/20 font-bold"
                        : "border-slate-200 bg-white hover:border-slate-400"
                    }`}
                  >
                    <div className="w-full flex items-center justify-center bg-slate-50 rounded-lg py-1 mb-1">
                      {hw.render3D}
                    </div>
                    <span className="text-[11px] font-medium text-slate-800 leading-tight mt-1">
                      {hw.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: WALLS (Architectural Wall Designs, Paint, Brick, Marble, Shiplap, Plaster) */}
        {/* ========================================================= */}
        {(activeSubtab === "walls" || activeSubtab === ("all" as any)) && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-xs text-slate-800">
                Wall Paint & Accent Design
              </label>
              <span className="text-[10px] text-slate-500 font-mono truncate max-w-[120px]">
                {materials.wallPaint?.name || "Soft Linen Gray"}
              </span>
            </div>

            {/* Architectural Wall Designs */}
            <div className="grid grid-cols-2 gap-2">
              {PRESET_WALL_DESIGNS.map((wp) => {
                const isSelected =
                  (materials.wallPaint?.color || "").toLowerCase() === wp.color.toLowerCase() &&
                  (materials.wallPaint?.design || "paint") === wp.design;
                return (
                  <button
                    key={wp.id}
                    onClick={() =>
                      onUpdateMaterials({
                        ...materials,
                        wallPaint: {
                          id: wp.id,
                          name: wp.name,
                          color: wp.color,
                          design: wp.design,
                        },
                      })
                    }
                    className={`p-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#1976d2] bg-blue-50/50 shadow-2xs font-bold ring-1 ring-[#1976d2]/30"
                        : "border-slate-200 hover:border-slate-400 bg-white"
                    }`}
                  >
                    <WallDesignPreview
                      design={wp.design}
                      color={wp.color}
                      className="w-full h-11 rounded-lg mb-1.5"
                    />
                    <span className="text-[11px] font-bold text-slate-900 block truncate">
                      {wp.name}
                    </span>
                    <span className="text-[9px] text-slate-500 capitalize block mt-0.5 truncate">
                      {wp.design.replace("_", " ")}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Wall Color Picker */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="font-bold text-xs text-slate-800 block">Custom Wall Color</label>
              <div className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50" suppressHydrationWarning>
                <input
                  type="color"
                  suppressHydrationWarning
                  value={materials.wallPaint?.color || "#F8FAFC"}
                  onChange={(e) => {
                    onUpdateMaterials({
                      ...materials,
                      wallPaint: {
                        ...(materials.wallPaint || { id: "custom", name: "Custom Color", design: "paint" }),
                        color: e.target.value,
                      },
                    });
                  }}
                  className="w-8 h-8 rounded-lg border border-black/15 shadow-xs cursor-pointer p-0 bg-transparent shrink-0"
                  title="Pick custom wall color"
                />
                <div className="flex-1">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                    Hex Color Code
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-800">
                    {materials.wallPaint?.color || "#F8FAFC"}
                  </span>
                </div>
              </div>

              {/* Designer Color Swatches */}
              <div className="pt-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Designer Palette Swatches
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {LUXURY_COLOR_SWATCHES.map((swatch) => {
                    const isSelected =
                      (materials.wallPaint?.color || "").toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        onClick={() =>
                          onUpdateMaterials({
                            ...materials,
                            wallPaint: {
                              ...(materials.wallPaint || { id: "custom", name: swatch.name, design: "paint" }),
                              color: swatch.hex,
                            },
                          })
                        }
                        className={`flex flex-col items-center p-1 rounded-lg border transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#1976d2] bg-blue-50/50 shadow-2xs ring-1 ring-[#1976d2]"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                        title={`${swatch.name} (${swatch.hex})`}
                      >
                        <span
                          className="w-5 h-5 rounded-md border border-black/15 shadow-2xs flex items-center justify-center"
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {isSelected && (
                            <Check
                              className={`h-3 w-3 ${
                                swatch.hex === "#FFFFFF" || swatch.hex === "#F8F7F2" || swatch.hex === "#EFECE6"
                                  ? "text-slate-900"
                                  : "text-white"
                              }`}
                            />
                          )}
                        </span>
                        <span className="text-[9px] text-slate-600 font-medium truncate w-full text-center mt-1">
                          {swatch.name.split(" ")[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: CEILINGS (Architectural Beams, Coffers, Timber, Shiplap, Tray Cove, Slats) */}
        {/* ========================================================= */}
        {(activeSubtab === "ceilings" || activeSubtab === ("all" as any)) && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-xs text-slate-800">
                Ceiling Design & Beams
              </label>
              <span className="text-[10px] text-slate-500 font-mono truncate max-w-[120px]">
                {materials.ceiling?.name || "Architectural Smooth White"}
              </span>
            </div>

            {/* Architectural Ceiling Designs */}
            <div className="grid grid-cols-2 gap-2">
              {PRESET_CEILING_DESIGNS.map((cd) => {
                const isSelected = (materials.ceiling?.design || "smooth_white") === cd.design;
                return (
                  <button
                    key={cd.id}
                    onClick={() =>
                      onUpdateMaterials({
                        ...materials,
                        ceiling: {
                          id: cd.id,
                          name: cd.name,
                          design: cd.design,
                          color: cd.color,
                        },
                      })
                    }
                    className={`p-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#1976d2] bg-blue-50/50 shadow-2xs font-bold ring-1 ring-[#1976d2]/30"
                        : "border-slate-200 hover:border-slate-400 bg-white"
                    }`}
                  >
                    <CeilingDesignPreview
                      design={cd.design}
                      color={cd.color}
                      className="w-full h-11 rounded-lg mb-1.5"
                    />
                    <span className="text-[11px] font-bold text-slate-900 block truncate">
                      {cd.name}
                    </span>
                    <span className="text-[9px] text-slate-500 line-clamp-1 block mt-0.5">
                      {cd.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Ceiling Tint Color */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="font-bold text-xs text-slate-800 block">Custom Ceiling Color</label>
              <div className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50" suppressHydrationWarning>
                <input
                  type="color"
                  suppressHydrationWarning
                  value={materials.ceiling?.color || "#FAFBFC"}
                  onChange={(e) => {
                    onUpdateMaterials({
                      ...materials,
                      ceiling: {
                        ...(materials.ceiling || { id: "smooth_white", name: "Architectural Smooth White", design: "smooth_white" }),
                        color: e.target.value,
                      },
                    });
                  }}
                  className="w-8 h-8 rounded-lg border border-black/15 shadow-xs cursor-pointer p-0 bg-transparent shrink-0"
                  title="Pick custom ceiling color"
                />
                <div className="flex-1">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                    Hex Color Code
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-800">
                    {materials.ceiling?.color || "#FAFBFC"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: FLOORING (Exact Designs: Checkerboard, Slate Hex, Parquet, Oak, etc.) */}
        {/* ========================================================= */}
        {(activeSubtab === "flooring" || activeSubtab === ("all" as any)) && (
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="font-bold text-xs text-slate-800">
                Floor Finish & Pattern
              </label>
              <span className="text-[10px] text-slate-500 font-mono truncate max-w-[120px]">
                {materials.flooring?.name || "Natural Oak"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {PRESET_FLOOR_DESIGNS.map((fl) => {
                const isSelected =
                  materials.flooring?.material === fl.material ||
                  materials.flooring?.id === fl.id;

                return (
                  <button
                    key={fl.id}
                    onClick={() =>
                      onUpdateMaterials({
                        ...materials,
                        flooring: {
                          id: fl.id,
                          name: fl.name,
                          color: fl.color,
                          material: fl.material,
                        },
                      })
                    }
                    className={`p-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#1976d2] bg-blue-50/50 shadow-2xs font-bold ring-1 ring-[#1976d2]/30"
                        : "border-slate-200 hover:border-slate-400 bg-white"
                    }`}
                  >
                    <FloorDesignPreview
                      material={fl.material}
                      color={fl.color}
                      className="w-full h-11 rounded-lg mb-1.5"
                    />
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-[11px] font-bold text-slate-900 truncate">
                        {fl.name}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#1976d2] shrink-0" />}
                    </div>
                    <span className="text-[9px] text-slate-500 line-clamp-1 block">
                      {fl.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Project Summary Card */}
        <div className="pt-4 border-t border-slate-200 space-y-2">
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-xs text-slate-900">Project Summary</span>
            <button
              onClick={onViewSummary}
              className="text-xs text-[#1976d2] hover:underline font-semibold cursor-pointer"
            >
              View Full Summary
            </button>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Cabinet Style</span>
              <span className="font-medium text-slate-800">
                {materials.cabinetFinish.name || "Modern Shaker"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Countertop</span>
              <span className="font-medium text-slate-800 truncate max-w-[140px] text-right">
                {materials.countertop.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Flooring</span>
              <span className="font-medium text-slate-800 truncate max-w-[140px] text-right">
                {materials.flooring?.name || "Natural Light Oak"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Ceiling</span>
              <span className="font-medium text-slate-800 truncate max-w-[140px] text-right">
                {materials.ceiling?.name || "Architectural Smooth White"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Wall Finish</span>
              <span className="font-medium text-slate-800 truncate max-w-[140px] text-right">
                {materials.wallPaint?.name || "Soft Linen Gray"}
              </span>
            </div>
          </div>

          <div className="pt-2.5 mt-2 border-t border-slate-200 flex justify-between items-center">
            <span className="font-bold text-xs text-slate-800">Total (est.)</span>
            <span className="font-extrabold text-base text-[#1976d2]">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

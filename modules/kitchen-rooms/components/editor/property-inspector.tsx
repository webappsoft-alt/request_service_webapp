"use client";

import React, { useState } from "react";
import {
  DesignObject,
  MaterialPalette,
  WallOpening,
  RoomDimensions,
} from "@/modules/kitchen-rooms/types/design";
import {
  formatFeetInches,
  calculateRoomAreaSqFt,
  calculateRoomPerimeterLF,
} from "@/modules/kitchen-rooms/lib/design-engine/cad-math";
import {
  PRESET_COUNTERTOPS,
  PRESET_FINISHES,
  PRESET_DOOR_STYLES,
  PRESET_FLOOR_DESIGNS,
  PRESET_WALL_DESIGNS,
  PRESET_FRIDGE_DESIGNS,
  PRESET_RANGE_DESIGNS,
  PRESET_HOOD_DESIGNS,
  PRESET_DISHWASHER_DESIGNS,
  PRESET_MICROWAVE_DESIGNS,
  PRESET_SINK_DESIGNS,
  PRESET_FAUCET_STYLES,
  PRESET_TUB_DESIGNS,
  PRESET_SHOWER_DESIGNS,
  PRESET_TOILET_DESIGNS,
  PRESET_COUNTERTOP_EDGES,
  PRESET_DECOR_STYLES,
  PRESET_CEILING_DESIGNS,
  LUXURY_COLOR_SWATCHES,
  CatalogItem,
  CATALOG_ITEMS,
} from "@/modules/kitchen-rooms/types/catalog";
import {
  FloorDesignPreview,
  CabinetDoorPreview,
  CountertopPreview,
  WallDesignPreview,
  CeilingDesignPreview,
  AppliancePreview,
  CountertopEdgePreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";
import {
  Sliders,
  Palette,
  Trash2,
  RotateCw,
  Check,
  ChevronRight,
  Sparkles,
  Layers,
  Paintbrush,
  Maximize2,
  Plus,
  RefreshCw,
  CheckCircle2,
  DoorOpen,
  Box,
} from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import { toast } from "sonner";
import { ceilingMaterialFromSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/apply-architectural";
import { resolveArchitecturalSpecForUpload } from "@/modules/kitchen-rooms/lib/3d/parametric/resolve-architectural-spec";
import { isWallDecorItem } from "@/modules/kitchen-rooms/lib/object-stacking";
import {
  CABINET_FAMILY_RULES,
  deriveCabinetConfig,
} from "@/modules/kitchen-rooms/lib/parametric/cabinet-rules";
import {
  createProjectMaterialPreviewUrl,
  loadProjectMaterials,
  PROJECT_MATERIALS_UPDATED_EVENT,
  revokeProjectMaterialPreviewUrl,
  saveProjectMaterials,
  type StoredProjectMaterial,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";

function SafeColorInput({
  value,
  onChange,
  className,
  title,
}: {
  value: string;
  onChange: (val: string) => void;
  className?: string;
  title?: string;
}) {
  const [mounted, setMounted] = useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={`border-0 outline-none p-0 bg-transparent overflow-hidden ${className || ""}`}
        style={{ backgroundColor: value }}
        title={title}
      />
    );
  }

  return (
    <input
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`border-0 outline-none cursor-pointer p-0 bg-transparent overflow-hidden [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-md ${className || ""}`}
      title={title}
      suppressHydrationWarning
    />
  );
}

function OptionCheckBadge({
  isChecked,
  isDefault,
}: {
  isChecked: boolean;
  isDefault?: boolean;
}) {
  if (isChecked) {
    return (
      <div className="flex items-center gap-1 shrink-0">
        {isDefault && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 text-[#003f7d] font-bold">
            Auto
          </span>
        )}
        <span className="w-4 h-4 rounded-full bg-[#003f7d] text-white flex items-center justify-center shadow-2xs">
          <Check className="h-2.5 w-2.5 stroke-[3]" />
        </span>
      </div>
    );
  }
  return (
    <span className="w-4 h-4 rounded-full border-2 border-slate-300 bg-white shrink-0 group-hover:border-slate-400" />
  );
}

export type InspectorTarget = "item" | "wall" | "floor" | "ceiling" | "opening";

export interface PropertyInspectorProps {
  dimensions?: RoomDimensions;
  onUpdateDimensions?: (dims: RoomDimensions) => void;
  selectedObject: DesignObject | null;
  onUpdateObject: (updated: DesignObject) => void;
  onDeleteObject: (id: string) => void;
  selectedOpening?: WallOpening | null;
  onUpdateOpening?: (updated: WallOpening) => void;
  onDeleteOpening?: (id: string) => void;
  selectedSurface?: "wall" | "floor" | "ceiling" | null;
  onSelectSurface?: (
    surface: "wall" | "floor" | "ceiling" | null,
    openRightPanel?: boolean,
  ) => void;
  materials: MaterialPalette;
  onUpdateMaterials: (materials: MaterialPalette) => void;
  onAddObject?: (
    item: CatalogItem,
    options?: {
      wall?: "north" | "south" | "east" | "west";
      x?: number;
      y?: number;
      z?: number;
      rotation?: number;
    },
  ) => void;
  onClose?: () => void;
  inspectorTab?: "item" | "room";
  onTabChange?: (tab: "item" | "room") => void;
  onToggleToolbox?: (open: boolean) => void;
  roomType?: "kitchen" | "bathroom" | string;
  projectId?: string;
}

export function PropertyInspector({
  dimensions,
  onUpdateDimensions,
  selectedObject,
  onUpdateObject,
  onDeleteObject,
  selectedOpening,
  onUpdateOpening,
  onDeleteOpening,
  selectedSurface,
  onSelectSurface,
  materials,
  onUpdateMaterials,
  onAddObject,
  onClose,
  inspectorTab,
  onTabChange,
  onToggleToolbox,
  roomType = "kitchen",
  projectId,
}: PropertyInspectorProps) {
  const isBathroom = Boolean(roomType?.toLowerCase().includes("bath"));
  const [uploadedCountertops, setUploadedCountertops] = useState<
    Array<StoredProjectMaterial & { previewUrl: string }>
  >([]);
  const [uploadedCeilings, setUploadedCeilings] = useState<
    Array<StoredProjectMaterial & { previewUrl: string }>
  >([]);

  React.useEffect(() => {
    if (!projectId) {
      setUploadedCountertops([]);
      setUploadedCeilings([]);
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      try {
        const list = await loadProjectMaterials(projectId);
        if (cancelled) return;
        const nextCountertops = list.filter(
          (u) =>
            u.typeKey !== "Other" && u.itemType.toLowerCase() === "countertop",
        );
        const nextCeilings = list.filter(
          (u) =>
            u.itemType.toLowerCase().includes("ceiling"),
        );
        setUploadedCountertops((prev) => {
          prev.forEach((p) => revokeProjectMaterialPreviewUrl(p.previewUrl));
          return nextCountertops.map((u) => ({
            ...u,
            previewUrl: createProjectMaterialPreviewUrl(u),
          }));
        });
        setUploadedCeilings((prev) => {
          prev.forEach((p) => revokeProjectMaterialPreviewUrl(p.previewUrl));
          return nextCeilings.map((u) => ({
            ...u,
            previewUrl: createProjectMaterialPreviewUrl(u),
          }));
        });
      } catch {
        // Ignore
      }
    };
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ projectId?: string }>).detail;
      if (detail?.projectId === projectId) void refresh();
    };
    window.addEventListener(PROJECT_MATERIALS_UPDATED_EVENT, onUpdated);
    void refresh();
    return () => {
      cancelled = true;
      window.removeEventListener(PROJECT_MATERIALS_UPDATED_EVENT, onUpdated);
    };
  }, [projectId]);

  React.useEffect(() => {
    return () => {
      uploadedCountertops.forEach((u) => revokeProjectMaterialPreviewUrl(u.previewUrl));
    };
  }, [uploadedCountertops]);

  React.useEffect(() => {
    return () => {
      uploadedCeilings.forEach((u) => revokeProjectMaterialPreviewUrl(u.previewUrl));
    };
  }, [uploadedCeilings]);

  const applyUploadedSurfaceById = async (
    uploadId: string,
    surface: "countertop" | "ceiling",
  ) => {
    if (!projectId) return;
    try {
      const all = await loadProjectMaterials(projectId);
      let appliedLabel = surface === "ceiling" ? "Custom Ceiling" : "Custom Countertop";
      const updated = all.map((item) => {
        const norm = item.itemType.toLowerCase();
        const matchesKind =
          surface === "ceiling"
            ? norm.includes("ceiling")
            : norm === "countertop";
        if (item.id === uploadId) {
          appliedLabel = item.notes
            ? item.notes.slice(0, 48)
            : item.itemType || appliedLabel;
          return { ...item, selected: true, applied: true };
        }
        if (matchesKind) {
          return { ...item, applied: false };
        }
        return item;
      });
      await saveProjectMaterials(projectId, updated);
      if (surface === "ceiling") {
        // Built as real 3D geometry from the ceiling spec (read from the
        // image once for assets that do not have one yet).
        const toastId = toast.loading("Building the 3D ceiling...");
        const resolved = await resolveArchitecturalSpecForUpload(
          projectId,
          uploadId,
          "ceiling",
          dimensions
            ? {
                width: dimensions.widthInches,
                length: dimensions.lengthInches,
                height: dimensions.heightInches,
              }
            : undefined,
        );
        if (!resolved.ok || resolved.kind !== "ceiling") {
          toast.error(
            `Ceiling not applied: ${resolved.ok ? "wrong design type" : resolved.error}`,
            { id: toastId },
          );
          return;
        }
        onUpdateMaterials({
          ...materials,
          ceiling: ceilingMaterialFromSpec(resolved.spec, uploadId, appliedLabel),
        });
        toast.success(`Built "${resolved.spec.name}" as a 3D ceiling`, { id: toastId });
      } else {
        onUpdateMaterials({
          ...materials,
          countertop: {
            ...materials.countertop,
            id: `custom-top-${uploadId}`,
            name: appliedLabel,
            customUploadId: uploadId,
          },
        });
        if (selectedObject && (selectedObject.countertopDesign || selectedObject.secondaryColor)) {
          onUpdateObject({
            ...selectedObject,
            countertopDesign: undefined,
            secondaryColor: undefined,
          });
        }
        toast.success("Applied uploaded countertop to 3D design");
      }
    } catch {
      toast.error(`Could not apply uploaded ${surface}`);
    }
  };

  const handleApplyUploadedCountertop = (uploadId: string) =>
    applyUploadedSurfaceById(uploadId, "countertop");

  const clearAppliedCeilingUploads = async () => {
    if (!projectId) return;
    try {
      const all = await loadProjectMaterials(projectId);
      if (!all.some((u) => u.applied && u.itemType.toLowerCase().includes("ceiling"))) {
        return;
      }
      const updated = all.map((u) =>
        u.itemType.toLowerCase().includes("ceiling")
          ? { ...u, applied: false }
          : u,
      );
      await saveProjectMaterials(projectId, updated);
    } catch {
      // ignore
    }
  };
  // Active target in the unified inspector: "item", "wall", "floor", "ceiling", or "opening"
  const [activeTarget, setActiveTarget] = useState<InspectorTarget>(
    selectedObject
      ? "item"
      : selectedOpening
        ? "opening"
        : selectedSurface
          ? selectedSurface
          : "wall",
  );

  React.useEffect(() => {
    if (selectedObject) {
      setActiveTarget("item");
    } else if (selectedOpening) {
      setActiveTarget("opening");
    } else if (selectedSurface) {
      setActiveTarget(selectedSurface);
    }
  }, [selectedObject?.id, selectedOpening?.id, selectedSurface]);

  const handleSwitchTarget = (target: InspectorTarget) => {
    setActiveTarget(target);
    if (target === "wall" || target === "floor" || target === "ceiling") {
      onSelectSurface?.(target, true);
    } else {
      onSelectSurface?.(null);
    }
  };

  // Compatibility alias for activeTarget and setActiveTab
  const activeTab = activeTarget;
  const setActiveTab = (tab: any) =>
    handleSwitchTarget(tab === "room" ? "wall" : tab);

  const isCabinetOrVanity =
    selectedObject?.category === "base_cabinet" ||
    selectedObject?.category === "wall_cabinet" ||
    selectedObject?.category === "tall_cabinet" ||
    selectedObject?.category === "island_cabinet" ||
    selectedObject?.category === "vanity" ||
    selectedObject?.catalogId?.includes("cabinet") ||
    selectedObject?.catalogId?.includes("vanity") ||
    selectedObject?.catalogId?.includes("island");

  const isWallCabinet =
    selectedObject?.category === "wall_cabinet" ||
    selectedObject?.catalogId?.includes("wall_cabinet") ||
    selectedObject?.catalogId?.includes("wall-cabinet") ||
    selectedObject?.catalogId?.includes("upper");

  const isTallCabinet =
    selectedObject?.category === "tall_cabinet" ||
    selectedObject?.catalogId?.includes("tall") ||
    selectedObject?.catalogId?.includes("pantry");

  // Countertop only applies to base cabinets, islands, vanity bases, and standalone countertops/tables (NOT upper/tall cabinets)
  const hasCountertop =
    (isCabinetOrVanity && !isWallCabinet && !isTallCabinet) ||
    selectedObject?.category === "countertop" ||
    selectedObject?.catalogId?.includes("table");

  const isWallArt = selectedObject?.catalogId?.includes("art");

  const isFridge =
    selectedObject?.category === "appliance" &&
    (selectedObject?.catalogId?.includes("fridge") ||
      selectedObject?.name.toLowerCase().includes("fridge") ||
      selectedObject?.name.toLowerCase().includes("refrigerator"));

  const isRangeOrCooktop =
    selectedObject?.category === "appliance" &&
    (selectedObject?.catalogId?.includes("range") ||
      selectedObject?.catalogId?.includes("cooktop") ||
      selectedObject?.name.toLowerCase().includes("range") ||
      selectedObject?.name.toLowerCase().includes("cooktop") ||
      selectedObject?.name.toLowerCase().includes("burner"));

  const isRangeHood =
    selectedObject?.catalogId?.includes("hood") ||
    selectedObject?.name.toLowerCase().includes("hood") ||
    selectedObject?.name.toLowerCase().includes("chimney");

  const isDishwasher =
    selectedObject?.catalogId?.includes("dishwasher") ||
    selectedObject?.catalogId?.includes("dw") ||
    selectedObject?.name.toLowerCase().includes("dishwasher");

  const isMicrowave =
    selectedObject?.catalogId?.includes("micro") ||
    selectedObject?.catalogId?.includes("otr") ||
    selectedObject?.name.toLowerCase().includes("microwave");

  const isSink =
    selectedObject?.category === "sink_faucet" ||
    selectedObject?.catalogId?.includes("sink") ||
    selectedObject?.name.toLowerCase().includes("sink");

  const isBathtub =
    selectedObject?.catalogId?.includes("tub") ||
    selectedObject?.name.toLowerCase().includes("tub") ||
    selectedObject?.name.toLowerCase().includes("bathtub");

  const isShower =
    selectedObject?.catalogId?.includes("shower") ||
    selectedObject?.name.toLowerCase().includes("shower");

  const isToilet =
    selectedObject?.catalogId?.includes("toilet") ||
    selectedObject?.name.toLowerCase().includes("toilet") ||
    selectedObject?.name.toLowerCase().includes("bidet");

  const isDecorItem =
    selectedObject?.category === "decor" ||
    selectedObject?.catalogId?.includes("decor") ||
    selectedObject?.catalogId?.includes("art") ||
    selectedObject?.catalogId?.includes("plant") ||
    selectedObject?.catalogId?.includes("vase") ||
    selectedObject?.catalogId?.includes("bowl");

  // Current effective color of the selected object in 3D
  const currentItemColor =
    selectedObject?.finishColor ||
    (isCabinetOrVanity ? materials.cabinetFinish.color : "#FFFFFF");

  const currentCountertopColor =
    selectedObject?.secondaryColor || materials.countertop.color;

  return (
    <div className="flex flex-col h-full min-h-0 w-full bg-white overflow-hidden select-none">
      {/* Top Header with Tab Switcher */}
      <div className="p-3 border-b border-slate-200 bg-white shrink-0 relative z-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-100/70 text-[#003f7d] flex items-center justify-center shrink-0">
              {selectedObject ? (
                <Box className="h-4 w-4" />
              ) : selectedOpening ? (
                <DoorOpen className="h-4 w-4" />
              ) : selectedSurface === "wall" ? (
                <Paintbrush className="h-4 w-4" />
              ) : selectedSurface === "floor" ? (
                <Layers className="h-4 w-4" />
              ) : selectedSurface === "ceiling" ? (
                <Layers className="h-4 w-4 rotate-180" />
              ) : (
                <Sliders className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-xs text-slate-900 truncate">
                {selectedObject
                  ? selectedObject.name
                  : selectedOpening
                    ? selectedOpening.type === "door"
                      ? "Door Customizer"
                      : "Window Customizer"
                    : selectedSurface === "wall"
                      ? "Wall Customization"
                      : selectedSurface === "floor"
                        ? "Floor Customization"
                        : selectedSurface === "ceiling"
                          ? "Ceiling Customization"
                          : "Design Studio & Finishes"}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                {(selectedObject || selectedOpening || selectedSurface) && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                )}
                <span className="text-[10px] text-slate-500 font-medium block truncate">
                  {selectedObject
                    ? isCabinetOrVanity
                      ? "Cabinet Selected"
                      : "Item Selected"
                    : selectedOpening
                      ? `${selectedOpening.type === "door" ? "Door" : "Window"} Selected`
                      : selectedSurface
                        ? `${selectedSurface.charAt(0).toUpperCase() + selectedSurface.slice(1)} Selected`
                        : "Room Customization"}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0 ml-2">
            {selectedSurface && !selectedObject && (
              <button
                onClick={() => onSelectSurface?.(null)}
                className="px-2 py-1 rounded-md text-[10px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer transition-colors"
                title="Deselect surface"
              >
                Deselect
              </button>
            )}
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer transition-colors shrink-0"
                title="Close panel"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Only show surface / opening tabs when browsing (hidden once a specific surface, item, or opening is selected) */}
        {!selectedObject && !selectedSurface && !selectedOpening && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-slate-100 rounded-xl text-xs font-semibold mt-2.5">
            <button
              onClick={() => handleSwitchTarget("wall")}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                activeTarget === "wall"
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Paintbrush className="h-3.5 w-3.5" />
              <span>Walls</span>
            </button>

            <button
              onClick={() => handleSwitchTarget("floor")}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                activeTarget === "floor"
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Floor</span>
            </button>

            <button
              onClick={() => handleSwitchTarget("ceiling")}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                activeTarget === "ceiling"
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Layers className="h-3.5 w-3.5 rotate-180" />
              <span>Ceiling</span>
            </button>

            <button
              onClick={() => handleSwitchTarget("opening")}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                activeTarget === "opening"
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <DoorOpen className="h-3.5 w-3.5" />
              <span>Doors & Windows</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 pb-16 space-y-6 text-xs text-slate-700 overscroll-contain">
        {/* ========================================================= */}
        {/* 1. ITEM CUSTOMIZER (When an object is selected)           */}
        {/* ========================================================= */}
        {activeTarget === "item" && (
          <>
            {selectedObject ? (
              <div className="space-y-5">
                {/* 0. ACTIVE ITEM SELECTION BANNER */}
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-blue-50/90 to-indigo-50/70 border border-blue-200/80 shadow-2xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#003f7d] text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <Box className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span className="font-bold text-xs text-[#003f7d]">
                          {isCabinetOrVanity
                            ? "Cabinet Selected"
                            : "Item Selected"}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-800 truncate">
                        {selectedObject.name}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d] bg-white/90 border border-blue-200 px-2 py-0.5 rounded-full shrink-0 shadow-2xs">
                    {selectedObject.category.replace("_", " ")}
                  </span>
                </div>

                {/* 1. GIVE ANY COLOR TO THIS OBJECT */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Palette className="h-3.5 w-3.5 text-[#003f7d]" />
                      <span>
                        {isCabinetOrVanity
                          ? "Cabinet Finish & 3D Color"
                          : isFridge || isRangeOrCooktop || isRangeHood
                            ? "Appliance Finish & 3D Color"
                            : "Item Finish & 3D Color"}
                      </span>
                    </label>
                    {selectedObject.finishColor && (
                      <button
                        onClick={() => {
                          const { finishColor, ...rest } = selectedObject;
                          onUpdateObject({ ...rest, finishColor: undefined });
                          toast.success("Reset to default room theme");
                        }}
                        className="text-[10px] text-slate-500 hover:text-slate-800 underline cursor-pointer"
                      >
                        Reset Theme
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 leading-normal">
                    Pick a finish color below to customize this item in 3D:
                  </p>

                  {/* Curated Luxury Swatches */}
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                      Designer Swatches
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {LUXURY_COLOR_SWATCHES.map((swatch) => {
                        const isSelected =
                          currentItemColor.toLowerCase() ===
                          swatch.hex.toLowerCase();
                        return (
                          <button
                            key={swatch.hex}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                finishColor: swatch.hex,
                              });
                              toast.success(`Applied ${swatch.name}`);
                            }}
                            className={`group relative flex flex-col items-center p-1 rounded-lg border transition-all cursor-pointer ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50/70 shadow-2xs ring-1 ring-[#003f7d]"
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
                                    swatch.hex === "#FFFFFF" ||
                                    swatch.hex === "#F8F7F2" ||
                                    swatch.hex === "#EFECE6"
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

                {/* 2. CABINET DOOR DESIGN (For Cabinets & Vanities) */}
                {isCabinetOrVanity && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Cabinet Door Design</span>
                      </label>
                      {(() => {
                        const isGlassObj =
                          selectedObject.catalogId?.includes("glass") ||
                          selectedObject.name?.toLowerCase().includes("glass");
                        const autoLabel = isGlassObj ? "Glass Front" : "Shaker";
                        return (
                          !selectedObject.doorStyle && (
                            <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                              Auto: {autoLabel}
                            </span>
                          )
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_DOOR_STYLES.map((style) => {
                        const isGlassObj =
                          selectedObject.catalogId?.includes("glass") ||
                          selectedObject.name?.toLowerCase().includes("glass");
                        const defaultDoor = isGlassObj
                          ? "glass_inset"
                          : "shaker";
                        const effectiveDoor =
                          selectedObject.doorStyle || defaultDoor;
                        const isSelected = effectiveDoor === style.id;
                        const isDefault =
                          !selectedObject.doorStyle && style.id === defaultDoor;
                        return (
                          <button
                            key={style.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                doorStyle: style.id as any,
                              });
                              toast.success(`Door style: ${style.name}`);
                            }}
                            className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold text-slate-900 ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:border-slate-300 bg-white text-slate-700"
                            }`}
                          >
                            <CabinetDoorPreview
                              style={style.id}
                              finishColor={currentItemColor}
                              className="w-full h-10 rounded-lg mb-1 shrink-0"
                            />
                            <div className="flex items-center justify-between mb-0.5 gap-1 w-full min-w-0">
                              <span className="text-xs font-bold truncate min-w-0">
                                {style.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isSelected}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[10px] text-slate-500 leading-tight line-clamp-1 block w-full">
                              {style.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. CABINET TOP / COUNTERTOP DESIGN */}
                {hasCountertop && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    {(() => {
                      const hasCustomTopApplied =
                        !selectedObject.countertopDesign &&
                        (uploadedCountertops.some((u) => u.applied) ||
                          Boolean(materials.countertop?.customUploadId));
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                              <Layers className="h-3.5 w-3.5 text-[#003f7d]" />
                              <span>Top / Countertop Surface</span>
                            </label>
                            {!selectedObject.countertopDesign && (
                              <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 truncate max-w-[140px]">
                                {hasCustomTopApplied
                                  ? "Uploaded Active"
                                  : "Auto: Calacatta"}
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {uploadedCountertops.map((up) => {
                              const isUpSelected =
                                !selectedObject.countertopDesign &&
                                Boolean(up.applied);
                              return (
                                <button
                                  key={up.id}
                                  type="button"
                                  onClick={() => handleApplyUploadedCountertop(up.id)}
                                  className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                                    isUpSelected
                                      ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                                      : "border-slate-200 hover:border-slate-300 bg-white"
                                  }`}
                                >
                                  <img
                                    src={up.previewUrl}
                                    alt={up.itemType}
                                    className="w-full h-9 rounded-lg mb-1 object-cover shrink-0 border border-slate-200"
                                  />
                                  <div className="flex items-center justify-between gap-1 w-full min-w-0">
                                    <span className="text-[11px] font-bold text-slate-900 block leading-tight truncate min-w-0">
                                      {up.notes ? up.notes : up.itemType}
                                    </span>
                                    <OptionCheckBadge isChecked={isUpSelected} />
                                  </div>
                                  <span className="text-[10px] text-slate-500 truncate w-full block">
                                    Uploaded
                                  </span>
                                </button>
                              );
                            })}

                            {PRESET_COUNTERTOPS.map((top) => {
                              const isSelected =
                                selectedObject.countertopDesign === top.id ||
                                (!selectedObject.countertopDesign &&
                                  !hasCustomTopApplied &&
                                  (top.id === "calacatta_gold" ||
                                    materials.countertop.name
                                      .toLowerCase()
                                      .includes(top.name.toLowerCase())));
                              const isDefault =
                                !selectedObject.countertopDesign &&
                                !hasCustomTopApplied &&
                                top.id === "calacatta_gold";
                              return (
                                <button
                                  key={top.id}
                                  onClick={() => {
                                    onUpdateObject({
                                      ...selectedObject,
                                      countertopDesign: top.id as any,
                                      secondaryColor: top.color,
                                    });
                                    toast.success(`Countertop: ${top.name}`);
                                  }}
                                  className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                                    isSelected
                                      ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                                      : "border-slate-200 hover:border-slate-300 bg-white"
                                  }`}
                                >
                                  <CountertopPreview
                                    material={top.material}
                                    color={top.color}
                                    name={top.name}
                                    className="w-full h-9 rounded-lg mb-1 shrink-0"
                                  />
                                  <div className="flex items-center justify-between gap-1 w-full min-w-0">
                                    <span className="text-[11px] font-bold text-slate-900 block leading-tight truncate min-w-0">
                                      {top.name}
                                    </span>
                                    <OptionCheckBadge
                                      isChecked={isSelected}
                                      isDefault={isDefault}
                                    />
                                  </div>
                                  <span className="text-[10px] text-slate-500">
                                    ${top.pricePerSqFt}/sq.ft
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()}

                    {/* Custom Top Color */}
                    <div className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50 text-[11px]">
                      <SafeColorInput
                        value={currentCountertopColor}
                        onChange={(newColor) => {
                          onUpdateObject({
                            ...selectedObject,
                            secondaryColor: newColor,
                          });
                        }}
                        className="w-6 h-6 rounded border border-black/15 shadow-2xs cursor-pointer p-0 bg-transparent shrink-0"
                        title="Pick custom countertop color"
                      />
                      <span className="text-slate-600 font-medium">
                        Custom Top Color
                      </span>
                      <span
                        className="w-5 h-5 rounded-full border border-black/10 shadow-2xs ml-auto shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: currentCountertopColor }}
                      >
                        <Check className="h-2.5 w-2.5 text-slate-900" />
                      </span>
                    </div>

                    {/* Countertop Edge Profile Design */}
                    <div className="pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                          Countertop Edge Profile
                        </span>
                        {!selectedObject.countertopEdge && (
                          <span className="text-[9px] text-[#003f7d] font-bold bg-blue-50 px-1 py-0.2 rounded border border-blue-200">
                            Auto: Square
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {PRESET_COUNTERTOP_EDGES.map((edgeDef) => {
                          const effectiveEdge =
                            selectedObject.countertopEdge || "square";
                          const isEdgeSelected = effectiveEdge === edgeDef.id;
                          const isDefault =
                            !selectedObject.countertopEdge &&
                            edgeDef.id === "square";
                          return (
                            <button
                              key={edgeDef.id}
                              onClick={() => {
                                onUpdateObject({
                                  ...selectedObject,
                                  countertopEdge: edgeDef.id as any,
                                });
                                toast.success(`Edge: ${edgeDef.name}`);
                              }}
                              className={`w-full min-w-0 overflow-hidden p-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                                isEdgeSelected
                                  ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                                  : "border-slate-200 hover:border-slate-300 bg-white"
                              }`}
                            >
                              <CountertopEdgePreview
                                edge={edgeDef.id}
                                color={currentCountertopColor}
                                className="w-full h-8 rounded mb-1"
                              />
                              <div className="flex items-center justify-between gap-1 w-full min-w-0">
                                <span className="text-[10px] font-bold text-slate-800 block truncate min-w-0">
                                  {edgeDef.name}
                                </span>
                                <OptionCheckBadge
                                  isChecked={isEdgeSelected}
                                  isDefault={isDefault}
                                />
                              </div>
                              <span className="text-[9px] text-slate-500 block truncate w-full">
                                {edgeDef.desc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. HARDWARE STYLE (For Cabinets & Vanities) */}
                {isCabinetOrVanity && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs block">
                        Hardware Pull Style & Finish
                      </label>
                      {!selectedObject.hardwareStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: Bar Pull
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "modern_bar", name: "Modern Bar Pull" },
                        { id: "traditional_knob", name: "Classic Round Knob" },
                        { id: "cup_pull", name: "Vintage Cup Pull" },
                        { id: "handleless_j", name: "Integrated J-Pull" },
                        { id: "none", name: "None (Clean Touch)" },
                      ].map((hw) => {
                        const effectiveHw =
                          selectedObject.hardwareStyle || "modern_bar";
                        const isSelected = effectiveHw === hw.id;
                        const isDefault =
                          !selectedObject.hardwareStyle &&
                          hw.id === "modern_bar";
                        return (
                          <button
                            key={hw.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                hardwareStyle: hw.id as any,
                              });
                            }}
                            className={`p-2 rounded-lg border text-xs transition-all cursor-pointer flex items-center justify-between gap-1 ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <span className="truncate">{hw.name}</span>
                            <OptionCheckBadge
                              isChecked={isSelected}
                              isDefault={isDefault}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {/* Hardware Metal Finish */}
                    <div className="flex items-center gap-1.5 pt-1">
                      {[
                        { id: "brass", name: "Brass / Gold", hex: "#C8A25C" },
                        {
                          id: "matte_black",
                          name: "Matte Black",
                          hex: "#18181B",
                        },
                        { id: "chrome", name: "Chrome", hex: "#C0C8D4" },
                        {
                          id: "nickel",
                          name: "Brushed Nickel",
                          hex: "#8D96A0",
                        },
                      ].map((fin) => {
                        const effectiveFin =
                          selectedObject.hardwareFinish || "brass";
                        const isSelected = effectiveFin === fin.id;
                        return (
                          <button
                            key={fin.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                hardwareFinish: fin.id as any,
                              });
                            }}
                            className={`flex-1 flex flex-col items-center p-1.5 rounded-lg border transition-all cursor-pointer ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50 shadow-2xs ring-1 ring-[#003f7d]/30 font-bold"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                            title={fin.name}
                          >
                            <span
                              className="w-5 h-5 rounded-full border border-black/15 shadow-2xs flex items-center justify-center"
                              style={{ backgroundColor: fin.hex }}
                            >
                              {isSelected && (
                                <Check
                                  className={`h-3 w-3 ${
                                    fin.hex === "#18181B"
                                      ? "text-white"
                                      : "text-slate-900"
                                  }`}
                                />
                              )}
                            </span>
                            <span className="text-[9px] font-semibold text-slate-600 truncate mt-1">
                              {fin.name.split(" ")[0]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4B. PARAMETRIC CABINET CONFIGURATION (Doors, Drawers, Shelves, Toe Kick, Fillers) */}
                {isCabinetOrVanity &&
                  (() => {
                    const cfg = deriveCabinetConfig(selectedObject);
                    const bounds =
                      CABINET_FAMILY_RULES[selectedObject.category] ||
                      CABINET_FAMILY_RULES.base_cabinet;
                    const updateCfg = (patch: Partial<typeof cfg>) => {
                      onUpdateObject({
                        ...selectedObject,
                        cabinetConfig: { ...cfg, ...patch },
                      });
                    };
                    return (
                      <div className="space-y-2.5 pt-3 border-t border-slate-200">
                        <div className="flex items-center justify-between">
                          <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                            <Sliders className="h-3.5 w-3.5 text-[#003f7d]" />
                            <span>Parametric Configuration</span>
                          </label>
                          <span className="text-[10px] text-slate-500 font-medium">
                            {bounds.minWidth}&quot;–{bounds.maxWidth}&quot;W
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              Doors
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={6}
                              value={cfg.doorsCount}
                              onChange={(e) =>
                                updateCfg({
                                  doorsCount: Math.max(
                                    0,
                                    Math.min(6, Number(e.target.value) || 0),
                                  ),
                                })
                              }
                              className="w-full text-xs font-bold px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              Drawers
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={6}
                              value={cfg.drawersCount}
                              onChange={(e) =>
                                updateCfg({
                                  drawersCount: Math.max(
                                    0,
                                    Math.min(6, Number(e.target.value) || 0),
                                  ),
                                })
                              }
                              className="w-full text-xs font-bold px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              Shelves
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={8}
                              value={cfg.shelfCount}
                              onChange={(e) =>
                                updateCfg({
                                  shelfCount: Math.max(
                                    0,
                                    Math.min(8, Number(e.target.value) || 0),
                                  ),
                                })
                              }
                              className="w-full text-xs font-bold px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              Toe Kick (in)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={8}
                              step={0.5}
                              value={cfg.toeKickHeightInches}
                              onChange={(e) =>
                                updateCfg({
                                  toeKickHeightInches: Math.max(
                                    0,
                                    Math.min(8, Number(e.target.value) || 0),
                                  ),
                                })
                              }
                              className="w-full text-xs font-bold px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              L Filler (in)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={6}
                              step={0.5}
                              value={cfg.fillerLeftInches}
                              onChange={(e) =>
                                updateCfg({
                                  fillerLeftInches: Math.max(
                                    0,
                                    Math.min(6, Number(e.target.value) || 0),
                                  ),
                                })
                              }
                              className="w-full text-xs font-bold px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">
                              R Filler (in)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={6}
                              step={0.5}
                              value={cfg.fillerRightInches}
                              onChange={(e) =>
                                updateCfg({
                                  fillerRightInches: Math.max(
                                    0,
                                    Math.min(6, Number(e.target.value) || 0),
                                  ),
                                })
                              }
                              className="w-full text-xs font-bold px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-[10.5px]">
                          <span className="text-slate-500 font-semibold">
                            Hinge:
                          </span>
                          {(["left", "right", "double"] as const).map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => updateCfg({ hingeSide: h })}
                              className={`px-2 py-0.5 rounded-md border capitalize cursor-pointer ${
                                cfg.hingeSide === h
                                  ? "border-[#003f7d] bg-blue-50 text-[#003f7d] font-bold"
                                  : "border-slate-200 text-slate-600 bg-white"
                              }`}
                            >
                              {h}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-3 text-[10.5px]">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cfg.endPanelLeft}
                              onChange={(e) =>
                                updateCfg({ endPanelLeft: e.target.checked })
                              }
                              className="rounded border-slate-300"
                            />
                            <span>Left End Panel</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cfg.endPanelRight}
                              onChange={(e) =>
                                updateCfg({ endPanelRight: e.target.checked })
                              }
                              className="rounded border-slate-300"
                            />
                            <span>Right End Panel</span>
                          </label>
                        </div>
                      </div>
                    );
                  })()}

                {/* 5. REFRIGERATOR MODEL DESIGN */}
                {isFridge && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Refrigerator Model & Style</span>
                      </label>
                      {!selectedObject.applianceStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: French Door
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_FRIDGE_DESIGNS.map((fDef) => {
                        const effectiveFridge =
                          selectedObject.applianceStyle || "french_door";
                        const isChosen = effectiveFridge === fDef.id;
                        const isDefault =
                          !selectedObject.applianceStyle &&
                          fDef.id === "french_door";
                        return (
                          <button
                            key={fDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                applianceStyle: fDef.id as any,
                              });
                              toast.success(`Fridge design: ${fDef.name}`);
                            }}
                            className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                                : "border-slate-200 hover:border-slate-300 bg-white"
                            }`}
                          >
                            <AppliancePreview
                              applianceType="fridge"
                              style={fDef.id}
                              className="w-full h-10 rounded-lg mb-1 shrink-0"
                            />
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="text-[11px] font-bold text-slate-900 block truncate">
                                {fDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 line-clamp-1">
                              {fDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6. RANGE / BURNER / COOKTOP DESIGN */}
                {isRangeOrCooktop && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Burner & Range Top Design</span>
                      </label>
                      {!selectedObject.applianceStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: Pro Gas
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_RANGE_DESIGNS.map((rDef) => {
                        const effectiveRange =
                          selectedObject.applianceStyle || "pro_gas";
                        const isChosen = effectiveRange === rDef.id;
                        const isDefault =
                          !selectedObject.applianceStyle &&
                          rDef.id === "pro_gas";
                        return (
                          <button
                            key={rDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                applianceStyle: rDef.id as any,
                              });
                              toast.success(`Burner design: ${rDef.name}`);
                            }}
                            className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                                : "border-slate-200 hover:border-slate-300 bg-white"
                            }`}
                          >
                            <AppliancePreview
                              applianceType="range"
                              style={rDef.id}
                              className="w-full h-10 rounded-lg mb-1 shrink-0"
                            />
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="text-[11px] font-bold text-slate-900 block truncate">
                                {rDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 line-clamp-1">
                              {rDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 7. RANGE HOOD / CHIMNEY DESIGN */}
                {isRangeHood && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Chimney & Range Hood Design</span>
                      </label>
                      {!selectedObject.applianceStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: T-Box Hood
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_HOOD_DESIGNS.map((hDef) => {
                        const effectiveHood =
                          selectedObject.applianceStyle || "t_box_hood";
                        const isChosen = effectiveHood === hDef.id;
                        const isDefault =
                          !selectedObject.applianceStyle &&
                          hDef.id === "t_box_hood";
                        return (
                          <button
                            key={hDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                applianceStyle: hDef.id as any,
                              });
                              toast.success(`Chimney design: ${hDef.name}`);
                            }}
                            className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                                : "border-slate-200 hover:border-slate-300 bg-white"
                            }`}
                          >
                            <AppliancePreview
                              applianceType="hood"
                              style={hDef.id}
                              className="w-full h-10 rounded-lg mb-1 shrink-0"
                            />
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="text-[11px] font-bold text-slate-900 block truncate">
                                {hDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 line-clamp-1">
                              {hDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 8. DISHWASHER MODEL & STYLE */}
                {isDishwasher && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Dishwasher Style & Handle</span>
                      </label>
                      {!selectedObject.applianceStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: Pocket Handle
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_DISHWASHER_DESIGNS.map((dDef) => {
                        const effectiveDw =
                          selectedObject.applianceStyle || "pocket_handle";
                        const isChosen = effectiveDw === dDef.id;
                        const isDefault =
                          !selectedObject.applianceStyle &&
                          dDef.id === "pocket_handle";
                        return (
                          <button
                            key={dDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                applianceStyle: dDef.id as any,
                              });
                              toast.success(`Dishwasher: ${dDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {dDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {dDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 9. MICROWAVE MODEL & STYLE */}
                {isMicrowave && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Microwave Model & Installation</span>
                      </label>
                      {!selectedObject.applianceStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: OTR Vent
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_MICROWAVE_DESIGNS.map((mDef) => {
                        const effectiveMicro =
                          selectedObject.applianceStyle || "otr_vent";
                        const isChosen = effectiveMicro === mDef.id;
                        const isDefault =
                          !selectedObject.applianceStyle &&
                          mDef.id === "otr_vent";
                        return (
                          <button
                            key={mDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                applianceStyle: mDef.id as any,
                              });
                              toast.success(`Microwave: ${mDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {mDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {mDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 10. SINK BASIN & FAUCET STYLE */}
                {isSink && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Sink Basin Design</span>
                      </label>
                      {!selectedObject.sinkStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: Undermount
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_SINK_DESIGNS.map((sDef) => {
                        const defaultSinkId =
                          selectedObject.catalogId?.includes("apron")
                            ? "apron_front"
                            : selectedObject.catalogId?.includes("prep")
                              ? "prep_sink"
                              : selectedObject.catalogId?.includes("single")
                                ? "single_basin"
                                : "double_undermount";
                        const effectiveSink =
                          selectedObject.sinkStyle || defaultSinkId;
                        const isChosen = effectiveSink === sDef.id;
                        const isDefault =
                          !selectedObject.sinkStyle &&
                          sDef.id === defaultSinkId;
                        return (
                          <button
                            key={sDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                sinkStyle: sDef.id,
                              });
                              toast.success(`Sink: ${sDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {sDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {sDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Faucet Style */}
                    <div className="pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                          Faucet Model & Sprayer
                        </span>
                        {!selectedObject.faucetStyle && (
                          <span className="text-[9px] text-[#003f7d] font-bold bg-blue-50 px-1 py-0.2 rounded border border-blue-200">
                            Auto: Gooseneck
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {PRESET_FAUCET_STYLES.map((fDef) => {
                          const effectiveFaucet =
                            selectedObject.faucetStyle || "gooseneck";
                          const isChosen = effectiveFaucet === fDef.id;
                          const isDefault =
                            !selectedObject.faucetStyle &&
                            fDef.id === "gooseneck";
                          return (
                            <button
                              key={fDef.id}
                              onClick={() => {
                                onUpdateObject({
                                  ...selectedObject,
                                  faucetStyle: fDef.id,
                                });
                                toast.success(`Faucet: ${fDef.name}`);
                              }}
                              className={`p-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                                isChosen
                                  ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                  : "border-slate-200 hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold block truncate">
                                  {fDef.name}
                                </span>
                                <OptionCheckBadge
                                  isChecked={isChosen}
                                  isDefault={isDefault}
                                />
                              </div>
                              <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                                {fDef.desc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Faucet Metal Finish */}
                    <div className="flex items-center gap-1.5 pt-1">
                      {[
                        { id: "chrome", name: "Chrome", hex: "#C0C8D4" },
                        {
                          id: "matte_black",
                          name: "Matte Black",
                          hex: "#18181B",
                        },
                        { id: "brass", name: "Brass / Gold", hex: "#C8A25C" },
                        {
                          id: "nickel",
                          name: "Brushed Nickel",
                          hex: "#8D96A0",
                        },
                      ].map((fin) => {
                        const effectiveFin =
                          selectedObject.faucetFinish || "chrome";
                        const isSelected = effectiveFin === fin.id;
                        return (
                          <button
                            key={fin.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                faucetFinish: fin.id,
                              });
                            }}
                            className={`flex-1 flex flex-col items-center p-1.5 rounded-lg border transition-all cursor-pointer ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50 shadow-2xs ring-1 ring-[#003f7d]/30 font-bold"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                            title={fin.name}
                          >
                            <span
                              className="w-5 h-5 rounded-full border border-black/15 shadow-2xs flex items-center justify-center"
                              style={{ backgroundColor: fin.hex }}
                            >
                              {isSelected && (
                                <Check
                                  className={`h-3 w-3 ${
                                    fin.hex === "#18181B"
                                      ? "text-white"
                                      : "text-slate-900"
                                  }`}
                                />
                              )}
                            </span>
                            <span className="text-[9px] font-semibold text-slate-600 truncate mt-1">
                              {fin.name.split(" ")[0]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 11. BATHTUB MODEL & DESIGN */}
                {isBathtub && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Bathtub Model & Profile</span>
                      </label>
                      {!selectedObject.bathStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: Soaker
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_TUB_DESIGNS.map((tDef) => {
                        const defaultTubId = selectedObject.catalogId?.includes(
                          "alcove",
                        )
                          ? "alcove_apron"
                          : "freestanding_oval";
                        const effectiveTub =
                          selectedObject.bathStyle || defaultTubId;
                        const isChosen = effectiveTub === tDef.id;
                        const isDefault =
                          !selectedObject.bathStyle && tDef.id === defaultTubId;
                        return (
                          <button
                            key={tDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                bathStyle: tDef.id,
                              });
                              toast.success(`Bathtub: ${tDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {tDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {tDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 12. WALK-IN SHOWER DESIGN */}
                {isShower && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Shower Enclosure & Frame</span>
                      </label>
                      {!selectedObject.bathStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: Frameless
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_SHOWER_DESIGNS.map((sDef) => {
                        const effectiveShower =
                          selectedObject.bathStyle || "frameless_clear";
                        const isChosen = effectiveShower === sDef.id;
                        const isDefault =
                          !selectedObject.bathStyle &&
                          sDef.id === "frameless_clear";
                        return (
                          <button
                            key={sDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                bathStyle: sDef.id,
                              });
                              toast.success(`Shower: ${sDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {sDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {sDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 13. TOILET MODEL & DESIGN */}
                {isToilet && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Toilet Model & Flush System</span>
                      </label>
                      {!selectedObject.bathStyle && (
                        <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          Auto: One-Piece
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_TOILET_DESIGNS.map((tDef) => {
                        const effectiveToilet =
                          selectedObject.bathStyle || "one_piece_elongated";
                        const isChosen = effectiveToilet === tDef.id;
                        const isDefault =
                          !selectedObject.bathStyle &&
                          tDef.id === "one_piece_elongated";
                        return (
                          <button
                            key={tDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                bathStyle: tDef.id,
                              });
                              toast.success(`Toilet: ${tDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {tDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {tDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 14. DECORATOR & ART STYLE */}
                {isDecorItem && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Decorator & Style Profile</span>
                      </label>
                      {!selectedObject.decorStyle &&
                        !selectedObject.artStyle && (
                          <span className="text-[10px] text-[#003f7d] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                            Auto: Abstract
                          </span>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_DECOR_STYLES.map((dDef) => {
                        const effectiveDecor =
                          selectedObject.decorStyle ||
                          selectedObject.artStyle ||
                          "abstract";
                        const isChosen = effectiveDecor === dDef.id;
                        const isDefault =
                          !selectedObject.decorStyle &&
                          !selectedObject.artStyle &&
                          dDef.id === "abstract";
                        return (
                          <button
                            key={dDef.id}
                            onClick={() => {
                              onUpdateObject({
                                ...selectedObject,
                                decorStyle: dDef.id as any,
                                artStyle: dDef.id as any,
                              });
                              toast.success(`Style: ${dDef.name}`);
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isChosen
                                ? "border-[#003f7d] bg-blue-50 text-slate-900 font-bold shadow-2xs ring-1 ring-[#003f7d]/30"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold block truncate">
                                {dDef.name}
                              </span>
                              <OptionCheckBadge
                                isChecked={isChosen}
                                isDefault={isDefault}
                              />
                            </div>
                            <span className="text-[9px] text-slate-500 block truncate mt-0.5">
                              {dDef.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6. DIMENSIONS & ROTATION */}
                <div className="space-y-2.5 pt-3 border-t border-slate-200">
                  <label className="font-bold text-slate-800 text-xs block">
                    Dimensions (Inches)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-0.5">
                        Width
                      </span>
                      <input
                        type="number"
                        value={selectedObject.dimensions.width}
                        onChange={(e) =>
                          onUpdateObject({
                            ...selectedObject,
                            dimensions: {
                              ...selectedObject.dimensions,
                              width: Number(e.target.value) || 12,
                            },
                          })
                        }
                        className="w-full text-xs font-bold px-1.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-0.5">
                        Height
                      </span>
                      <input
                        type="number"
                        value={selectedObject.dimensions.height}
                        onChange={(e) =>
                          onUpdateObject({
                            ...selectedObject,
                            dimensions: {
                              ...selectedObject.dimensions,
                              height: Number(e.target.value) || 12,
                            },
                          })
                        }
                        className="w-full text-xs font-bold px-1.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-0.5">
                        Depth
                      </span>
                      <input
                        type="number"
                        value={selectedObject.dimensions.depth}
                        onChange={(e) =>
                          onUpdateObject({
                            ...selectedObject,
                            dimensions: {
                              ...selectedObject.dimensions,
                              depth: Number(e.target.value) || 12,
                            },
                          })
                        }
                        className="w-full text-xs font-bold px-1.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-0.5">
                        Elev. (Y)
                      </span>
                      <input
                        type="number"
                        value={Math.round(selectedObject.position?.y || 0)}
                        onChange={(e) =>
                          onUpdateObject({
                            ...selectedObject,
                            position: {
                              ...selectedObject.position,
                              y: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full text-xs font-bold px-1.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        title="Elevation above floor level in inches"
                      />
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      onUpdateObject({
                        ...selectedObject,
                        rotation: (selectedObject.rotation + 90) % 360,
                      })
                    }
                    className="w-full py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                  >
                    <RotateCw className="h-3.5 w-3.5 text-[#003f7d]" />
                    <span>
                      Rotate 90° (Current: {selectedObject.rotation}°)
                    </span>
                  </button>

                  {Boolean(
                    selectedObject.subcategory === "dining_set" ||
                    selectedObject.catalogId.includes("set") ||
                    selectedObject.name.toLowerCase().includes("dining set") ||
                    selectedObject.name.toLowerCase().includes("bistro set") ||
                    selectedObject.name.toLowerCase().includes("table +"),
                  ) && (
                    <button
                      onClick={() => {
                        const obj = selectedObject;
                        const cid = (obj.catalogId || "").toLowerCase();
                        const rot = obj.rotation || 0;
                        const rotRad = (rot * Math.PI) / 180;
                        const isRot = rot === 90 || rot === 270;
                        const effW = isRot
                          ? obj.dimensions.depth
                          : obj.dimensions.width;
                        const effD = isRot
                          ? obj.dimensions.width
                          : obj.dimensions.depth;

                        const centerX = obj.position.x + effW / 2;
                        const centerZ = obj.position.z + effD / 2;

                        const isRound = cid.includes("round");
                        const isOval = cid.includes("oval");
                        const isBistro = cid.includes("bistro");
                        const isCounter = cid.includes("counter");

                        let tableCatalogId = "dining-table-rect-72";
                        let tableName = 'Dining Table 72" × 36"';
                        let tableW = 72;
                        let tableD = 36;
                        let tableH = 30;

                        if (isRound) {
                          tableCatalogId = "dining-table-round-48";
                          tableName = 'Round Dining Table 48"';
                          tableW = 48;
                          tableD = 48;
                        } else if (isOval) {
                          tableCatalogId = "dining-table-oval-72";
                          tableName = 'Mid-Century Oval Dining Table 72" × 40"';
                          tableW = 72;
                          tableD = 40;
                        } else if (isBistro) {
                          tableCatalogId = "dining-table-bistro-36";
                          tableName =
                            'French Marble Café Bistro Table 36" × 36"';
                          tableW = 36;
                          tableD = 36;
                        }

                        const tableEffW = isRot ? tableD : tableW;
                        const tableEffD = isRot ? tableW : tableD;
                        const tableObj: DesignObject = {
                          id: `obj-${Date.now()}-table`,
                          name: tableName,
                          catalogId: tableCatalogId,
                          category: "furniture",
                          subcategory: "table",
                          dimensions: {
                            width: tableW,
                            height: tableH,
                            depth: tableD,
                          },
                          position: {
                            x: Math.round(centerX - tableEffW / 2),
                            y: obj.position.y || 0,
                            z: Math.round(centerZ - tableEffD / 2),
                          },
                          rotation: rot,
                        };

                        const chairsToAdd: DesignObject[] = [];
                        const chairW = 18;
                        const chairD = 18;
                        const chairH = 32;
                        const chairCatId = isCounter
                          ? "stool-bar-walnut"
                          : "dining-chair-modern";
                        const chairBaseName = isCounter
                          ? "Walnut Bar Stool"
                          : "Modern Dining Chair";

                        if (isRound) {
                          const dist = 21;
                          const angles = [
                            { angle: Math.PI / 2, rotDeg: 0 },
                            { angle: -Math.PI / 2, rotDeg: 180 },
                            { angle: Math.PI, rotDeg: 90 },
                            { angle: 0, rotDeg: 270 },
                          ];
                          angles.forEach((item, idx) => {
                            const localX = Math.cos(item.angle + rotRad) * dist;
                            const localZ = Math.sin(item.angle + rotRad) * dist;
                            chairsToAdd.push({
                              id: `obj-${Date.now()}-chr-${idx}`,
                              name: `${chairBaseName} ${idx + 1}`,
                              catalogId: chairCatId,
                              category: "furniture",
                              subcategory: "chair",
                              dimensions: {
                                width: chairW,
                                height: chairH,
                                depth: chairD,
                              },
                              position: {
                                x: Math.round(centerX + localX - chairW / 2),
                                y: obj.position.y || 0,
                                z: Math.round(centerZ + localZ - chairD / 2),
                              },
                              rotation: (item.rotDeg + rot) % 360,
                            });
                          });
                        } else if (isBistro) {
                          const dist = 14;
                          [
                            { offsetZ: dist, rotDeg: 0 },
                            { offsetZ: -dist, rotDeg: 180 },
                          ].forEach((item, idx) => {
                            const localX = -Math.sin(rotRad) * item.offsetZ;
                            const localZ = Math.cos(rotRad) * item.offsetZ;
                            chairsToAdd.push({
                              id: `obj-${Date.now()}-chr-${idx}`,
                              name: `${chairBaseName} ${idx + 1}`,
                              catalogId: chairCatId,
                              category: "furniture",
                              subcategory: "chair",
                              dimensions: {
                                width: chairW,
                                height: chairH,
                                depth: chairD,
                              },
                              position: {
                                x: Math.round(centerX + localX - chairW / 2),
                                y: obj.position.y || 0,
                                z: Math.round(centerZ + localZ - chairD / 2),
                              },
                              rotation: (item.rotDeg + rot) % 360,
                            });
                          });
                        } else {
                          const distZ = tableD / 2 + 4;
                          const colStep = 20;
                          const chairOffsets = [
                            { ox: -colStep, oz: distZ, rotDeg: 0 },
                            { ox: 0, oz: distZ, rotDeg: 0 },
                            { ox: colStep, oz: distZ, rotDeg: 0 },
                            { ox: -colStep, oz: -distZ, rotDeg: 180 },
                            { ox: 0, oz: -distZ, rotDeg: 180 },
                            { ox: colStep, oz: -distZ, rotDeg: 180 },
                          ];
                          chairOffsets.forEach((item, idx) => {
                            const rotatedX =
                              item.ox * Math.cos(rotRad) -
                              item.oz * Math.sin(rotRad);
                            const rotatedZ =
                              item.ox * Math.sin(rotRad) +
                              item.oz * Math.cos(rotRad);
                            chairsToAdd.push({
                              id: `obj-${Date.now()}-chr-${idx}`,
                              name: `${chairBaseName} ${idx + 1}`,
                              catalogId: chairCatId,
                              category: "furniture",
                              subcategory: "chair",
                              dimensions: {
                                width: chairW,
                                height: chairH,
                                depth: chairD,
                              },
                              position: {
                                x: Math.round(centerX + rotatedX - chairW / 2),
                                y: obj.position.y || 0,
                                z: Math.round(centerZ + rotatedZ - chairD / 2),
                              },
                              rotation: (item.rotDeg + rot) % 360,
                            });
                          });
                        }

                        onDeleteObject(obj.id);
                        onAddObject?.(tableObj as any);
                        chairsToAdd.forEach((c) => onAddObject?.(c as any));
                        toast.success(
                          "Separated into individual table & chairs! You can now move, rotate, or delete each chair freely.",
                        );
                      }}
                      className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-all"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Separate Chairs & Table (Move Individually)</span>
                    </button>
                  )}
                  {/*

                    </button>
                  )}

                  </button>

                  */}
                  {isWallDecorItem(selectedObject) && (
                    <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-700">
                          Attach to Wall
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold">
                          {selectedObject.rotation === 0
                            ? "North Wall"
                            : selectedObject.rotation === 180
                              ? "South Wall"
                              : selectedObject.rotation === 90
                                ? "West Wall"
                                : "East Wall"}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { wall: "North", rot: 0 },
                          { wall: "East", rot: 270 },
                          { wall: "South", rot: 180 },
                          { wall: "West", rot: 90 },
                        ].map((w) => {
                          const isCur =
                            (selectedObject.rotation || 0) === w.rot;
                          return (
                            <button
                              key={w.wall}
                              onClick={() => {
                                onUpdateObject({
                                  ...selectedObject,
                                  rotation: w.rot,
                                });
                                toast.success(`Moved decor to ${w.wall} wall`);
                              }}
                              className={`py-1.5 px-1 rounded-lg text-[11px] font-bold text-center cursor-pointer transition-all ${
                                isCur
                                  ? "bg-[#003f7d] text-white shadow-xs"
                                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                              }`}
                            >
                              {w.wall}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-bold text-slate-700">
                          Nudge Along Wall
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              const step = 6;
                              const rot = selectedObject.rotation || 0;
                              if (rot === 0 || rot === 180) {
                                onUpdateObject({
                                  ...selectedObject,
                                  position: {
                                    ...selectedObject.position,
                                    x: Math.max(
                                      0,
                                      selectedObject.position.x - step,
                                    ),
                                  },
                                });
                              } else {
                                onUpdateObject({
                                  ...selectedObject,
                                  position: {
                                    ...selectedObject.position,
                                    z: Math.max(
                                      0,
                                      selectedObject.position.z - step,
                                    ),
                                  },
                                });
                              }
                            }}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                            title="Nudge Left"
                          >
                            ← Left
                          </button>
                          <button
                            onClick={() => {
                              const step = 6;
                              const rot = selectedObject.rotation || 0;
                              if (rot === 0 || rot === 180) {
                                onUpdateObject({
                                  ...selectedObject,
                                  position: {
                                    ...selectedObject.position,
                                    x: selectedObject.position.x + step,
                                  },
                                });
                              } else {
                                onUpdateObject({
                                  ...selectedObject,
                                  position: {
                                    ...selectedObject.position,
                                    z: selectedObject.position.z + step,
                                  },
                                });
                              }
                            }}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                            title="Nudge Right"
                          >
                            Right →
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Price readout */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <span className="text-slate-600 font-medium">
                    Estimated Item Cost:
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {formatCurrency(selectedObject.unitPrice ?? 0)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 px-4 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                <Paintbrush className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                <h4 className="font-bold text-slate-800 text-sm mb-1">
                  No Item Selected
                </h4>
                <p className="text-xs text-slate-500 leading-normal mb-4">
                  Click any cabinet, appliance, table, chair, bathtub, or decor
                  item in 2D or 3D to customize its colors, door style, and
                  materials.
                </p>
                <div className="flex flex-col gap-2 max-w-xs mx-auto">
                  <button
                    onClick={() => {
                      if (onToggleToolbox) onToggleToolbox(true);
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-[#003f7d] text-white font-bold text-xs shadow-xs hover:bg-[#002f5e] cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Browse & Add New Items</span>
                  </button>
                  <button
                    onClick={() => handleSwitchTarget("wall")}
                    className="w-full py-2 px-3.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs shadow-2xs hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    Configure Wall & Room Finishes
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ========================================================= */}
        {/* 2. WALL FINISHES, PAINT & DECOR (activeTarget === "wall") */}
        {/* ========================================================= */}
        {activeTarget === "wall" && (
          <div className="space-y-5">
            {/* A. ROOM BOUNDARIES & DIMENSIONS */}
            {dimensions && onUpdateDimensions && (
              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Maximize2 className="h-3.5 w-3.5 text-[#003f7d]" />
                    <span>Room Dimensions</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {calculateRoomAreaSqFt(dimensions)} sq ft •{" "}
                    {calculateRoomPerimeterLF(dimensions)} LF
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                      Width ({formatFeetInches(dimensions.widthInches)})
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={48}
                        max={600}
                        step={1}
                        value={dimensions.widthInches}
                        onChange={(e) => {
                          const val = Math.max(
                            48,
                            Math.min(600, Number(e.target.value) || 48),
                          );
                          onUpdateDimensions({
                            ...dimensions,
                            widthInches: val,
                          });
                        }}
                        className="w-full text-xs font-mono px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003f7d]"
                      />
                      <span className="absolute right-2 top-1.5 text-[10px] text-slate-400 font-mono">
                        in
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                      Length ({formatFeetInches(dimensions.lengthInches)})
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={48}
                        max={600}
                        step={1}
                        value={dimensions.lengthInches}
                        onChange={(e) => {
                          const val = Math.max(
                            48,
                            Math.min(600, Number(e.target.value) || 48),
                          );
                          onUpdateDimensions({
                            ...dimensions,
                            lengthInches: val,
                          });
                        }}
                        className="w-full text-xs font-mono px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003f7d]"
                      />
                      <span className="absolute right-2 top-1.5 text-[10px] text-slate-400 font-mono">
                        in
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                      Ceiling ({formatFeetInches(dimensions.heightInches)})
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={72}
                        max={240}
                        step={1}
                        value={dimensions.heightInches}
                        onChange={(e) => {
                          const val = Math.max(
                            72,
                            Math.min(240, Number(e.target.value) || 72),
                          );
                          onUpdateDimensions({
                            ...dimensions,
                            heightInches: val,
                          });
                        }}
                        className="w-full text-xs font-mono px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#003f7d]"
                      />
                      <span className="absolute right-2 top-1.5 text-[10px] text-slate-400 font-mono">
                        in
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* B. WALL FINISHES & PAINT */}
            <div id="section-walls" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <Paintbrush className="h-4 w-4 text-[#003f7d]" />
                  <span>Wall Finish & Color</span>
                </label>
              </div>

              {/* 2-Column Grid of Wall Themes */}
              <div className="grid grid-cols-2 gap-2">
                {PRESET_WALL_DESIGNS.map((wp) => {
                  const currentDesign = materials.wallPaint?.design || "paint";
                  const isSelected = currentDesign === wp.design;
                  const previewColor = isSelected
                    ? materials.wallPaint?.color || wp.color
                    : wp.color;

                  return (
                    <button
                      key={wp.id}
                      onClick={() => {
                        const curColor = materials.wallPaint?.color || wp.color;
                        onUpdateMaterials({
                          ...materials,
                          wallPaint: {
                            id: wp.id,
                            name: wp.name,
                            design: wp.design,
                            color: curColor,
                          },
                        });
                        toast.success(`Wall: ${wp.name}`);
                      }}
                      className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <WallDesignPreview
                        design={wp.design}
                        color={previewColor}
                        className="w-full h-10 rounded-lg mb-1 shadow-xs shrink-0"
                      />
                      <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                        {wp.name}
                      </span>
                      <span className="text-[10px] text-slate-500 capitalize block mt-0.5 truncate">
                        {wp.desc || wp.design.replace("_", " ")}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Wall Color Selector: Integrated directly along with the wall section */}
              <div className="space-y-1.5 py-1 px-0">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                    <Palette className="h-3 w-3 text-[#003f7d]" />
                    <span>Wall Color & Paint Tint</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {materials.wallPaint?.color || "#F8FAFC"}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
                  {/* Full spectrum color wheel input */}
                  <div
                    className="relative shrink-0"
                    title="Custom color picker"
                  >
                    <SafeColorInput
                      value={materials.wallPaint?.color || "#F8FAFC"}
                      onChange={(newColor) => {
                        const curDesign =
                          materials.wallPaint?.design || "paint";
                        onUpdateMaterials({
                          ...materials,
                          wallPaint: {
                            id: materials.wallPaint?.id || "custom-wall",
                            name: `Custom ${curDesign === "paint" ? "Paint" : curDesign.replace("_", " ")}`,
                            design: curDesign,
                            color: newColor,
                          },
                        });
                      }}
                      className="w-7 h-7 rounded-md cursor-pointer shrink-0"
                      title="Custom color picker"
                    />
                  </div>

                  <div className="w-[1px] h-5 bg-slate-300 shrink-0 mx-0.5" />

                  {/* Designer Swatches for Walls - clicking preserves currently selected wall design! */}
                  {LUXURY_COLOR_SWATCHES.map((swatch) => {
                    const isSelected =
                      (materials.wallPaint?.color || "").toLowerCase() ===
                      swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        onClick={() => {
                          const curDesign =
                            materials.wallPaint?.design || "paint";
                          onUpdateMaterials({
                            ...materials,
                            wallPaint: {
                              id: `wall-${swatch.hex.replace("#", "")}`,
                              name: `${swatch.name} ${curDesign === "paint" ? "Paint" : curDesign.replace("_", " ")}`,
                              design: curDesign,
                              color: swatch.hex,
                            },
                          });
                          toast.success(`Wall Color: ${swatch.name}`);
                        }}
                        className={`w-7 h-7 rounded-lg border shrink-0 transition-transform flex items-center justify-center cursor-pointer shadow-2xs ${
                          isSelected
                            ? "border-[#003f7d] ring-2 ring-[#003f7d]/50 scale-105"
                            : "border-black/15 hover:scale-105"
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                        title={`${swatch.name} (${swatch.hex})`}
                      >
                        {isSelected && (
                          <Check
                            className={`h-3 w-3 ${
                              swatch.hex === "#FFFFFF" ||
                              swatch.hex === "#F8F7F2" ||
                              swatch.hex === "#EFECE6"
                                ? "text-slate-900"
                                : "text-white"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* D. QUICK ADD WALL DECOR & PIECES */}
            <div
              id="section-decor"
              className="space-y-2.5 pt-3 border-t border-slate-200"
            >
              <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#003f7d]" />
                <span>Wall Decoration & Accessories</span>
              </label>

              {/* 2-Column Grid of Wall Decor Pieces */}
              <div className="grid grid-cols-2 gap-2">
                {(isBathroom
                  ? [
                      {
                        id: "bath-mirror-led",
                        name: "Vanity Mirror",
                        icon: "🪞",
                      },
                      {
                        id: "decor-wall-mirror-round",
                        name: "Brass Mirror",
                        icon: "🪞",
                      },
                      {
                        id: "bath-towel-warmer",
                        name: "Towel Warmer",
                        icon: "♨️",
                      },
                      {
                        id: "decor-wall-art-abstract",
                        name: "Abstract Art",
                        icon: "🖼️",
                      },
                      {
                        id: "decor-wall-art-landscape",
                        name: "Botanical",
                        icon: "🌿",
                      },
                      {
                        id: "decor-wall-shelf",
                        name: "Wall Shelf",
                        icon: "🪵",
                      },
                      {
                        id: "decor-fiddle-leaf",
                        name: "Fiddle Leaf",
                        icon: "🪴",
                      },
                      {
                        id: "decor-table-flowers",
                        name: "Flower Vase",
                        icon: "💐",
                      },
                    ]
                  : [
                      {
                        id: "decor-wall-art-abstract",
                        name: "Abstract Art",
                        icon: "🖼️",
                      },
                      {
                        id: "decor-wall-art-landscape",
                        name: "Botanical",
                        icon: "🌿",
                      },
                      {
                        id: "decor-wall-art-bauhaus",
                        name: "Bauhaus",
                        icon: "🎨",
                      },
                      {
                        id: "decor-wall-shelf",
                        name: "Wall Shelf",
                        icon: "🪵",
                      },
                      {
                        id: "decor-wall-mirror-round",
                        name: "Brass Mirror",
                        icon: "🪞",
                      },
                      {
                        id: "decor-fiddle-leaf",
                        name: "Fiddle Leaf",
                        icon: "🪴",
                      },
                      {
                        id: "decor-table-flowers",
                        name: "Flower Vase",
                        icon: "💐",
                      },
                      {
                        id: "decor-fruit-bowl",
                        name: "Fruit Bowl",
                        icon: "🍎",
                      },
                    ]
                ).map((itemDef) => (
                  <button
                    key={itemDef.id}
                    onClick={() => {
                      const found = CATALOG_ITEMS.find(
                        (c) => c.id === itemDef.id,
                      );
                      if (found && onAddObject) {
                        onAddObject(found);
                        toast.success(`Added ${found.name}`);
                      }
                    }}
                    className="w-[110px] shrink-0 p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-center transition-all cursor-pointer shadow-2xs flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-xl">{itemDef.icon}</span>
                    <span className="text-[10px] font-bold text-slate-800 truncate w-full text-center">
                      {itemDef.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. FLOOR FINISHES & DESIGN (activeTarget === "floor")      */}
        {/* ========================================================= */}
        {activeTarget === "floor" && (
          <div className="space-y-5">
            {/* A. FLOOR DESIGNS */}
            <div id="section-flooring" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-[#003f7d]" />
                  <span>Floor Finish & Design</span>
                </label>
              </div>

              {/* 2-Column Grid of Floor Cards */}
              <div className="grid grid-cols-2 gap-2">
                {PRESET_FLOOR_DESIGNS.map((fl) => {
                  const isSelected =
                    materials.flooring.material === fl.material ||
                    materials.flooring.id === fl.id;
                  return (
                    <button
                      key={fl.id}
                      onClick={() => {
                        onUpdateMaterials({
                          ...materials,
                          flooring: {
                            id: fl.id,
                            name: fl.name,
                            color: fl.color,
                            material: fl.material,
                          },
                        });
                        toast.success(`Flooring: ${fl.name}`);
                      }}
                      className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <FloorDesignPreview
                        material={fl.material}
                        color={isSelected ? materials.flooring.color : fl.color}
                        className="w-full h-10 rounded-lg mb-1 shadow-xs shrink-0"
                      />
                      <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                        {fl.name}
                      </span>
                      <span className="text-[10px] text-slate-500 line-clamp-1 mt-0.5 block">
                        {fl.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Inline Floor Tint Picker */}
              <div className="flex items-center gap-2 py-1 px-0">
                <SafeColorInput
                  value={materials.flooring.color}
                  onChange={(newColor) => {
                    onUpdateMaterials({
                      ...materials,
                      flooring: {
                        ...materials.flooring,
                        color: newColor,
                      },
                    });
                  }}
                  className="w-7 h-7 rounded-md cursor-pointer shrink-0"
                  title="Pick custom floor tint"
                />
                <span className="text-[11px] font-semibold text-slate-700 flex-1 truncate">
                  Floor Color Tint
                </span>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { hex: "#D4B996", name: "Oak" },
                    { hex: "#5C3A21", name: "Walnut" },
                    { hex: "#C8A97E", name: "Herringbone" },
                    { hex: "#EDE8DF", name: "Stone" },
                    { hex: "#334155", name: "Slate" },
                    { hex: "#94A3B8", name: "Concrete" },
                  ].map((tint) => {
                    const isSelected =
                      (materials.flooring.color || "").toLowerCase() ===
                      tint.hex.toLowerCase();
                    return (
                      <button
                        key={tint.hex}
                        onClick={() => {
                          onUpdateMaterials({
                            ...materials,
                            flooring: {
                              ...materials.flooring,
                              color: tint.hex,
                            },
                          });
                        }}
                        className={`w-6 h-6 rounded-md transition-all flex items-center justify-center cursor-pointer shrink-0 ${
                          isSelected
                            ? "ring-2 ring-[#003f7d] ring-offset-1 scale-105 shadow-xs"
                            : "hover:scale-105 opacity-85 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: tint.hex }}
                        title={tint.name}
                      >
                        {isSelected && (
                          <Check
                            className={`h-3 w-3 ${
                              tint.hex === "#EDE8DF" ||
                              tint.hex === "#D4B996" ||
                              tint.hex === "#C8A97E"
                                ? "text-slate-900"
                                : "text-white"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 4. CEILING DESIGNS & BEAMS (activeTarget === "ceiling")   */}
        {/* ========================================================= */}
        {activeTarget === "ceiling" && (
          <div className="space-y-5">
            {/* C. CEILING DESIGN & BEAMS */}
            <div id="section-ceiling" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-[#003f7d]" />
                  <span>Ceiling Design & Beams</span>
                </label>
              </div>

              {/* 2-Column Grid of Ceiling Cards */}
              <div className="grid grid-cols-2 gap-2">
                {uploadedCeilings.map((up) => {
                  const isUpSelected =
                    Boolean(materials.ceiling?.customUploadId) &&
                    materials.ceiling?.customUploadId === up.id;
                  return (
                    <button
                      key={up.id}
                      type="button"
                      onClick={() => void applyUploadedSurfaceById(up.id, "ceiling")}
                      className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isUpSelected
                          ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <img
                        src={up.previewUrl}
                        alt={up.itemType}
                        className="w-full h-10 rounded-lg mb-1 object-cover shrink-0 border border-slate-200"
                      />
                      <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                        {up.notes ? up.notes : up.itemType}
                      </span>
                      <span className="text-[10px] text-slate-500 line-clamp-1 block mt-0.5">
                        Custom 3D Model
                      </span>
                    </button>
                  );
                })}

                {PRESET_CEILING_DESIGNS.map((cd) => {
                  const isSelected =
                    !materials.ceiling?.customUploadId &&
                    (materials.ceiling?.design || "smooth_white") === cd.design;
                  return (
                    <button
                      key={cd.id}
                      onClick={() => {
                        void clearAppliedCeilingUploads();
                        onUpdateMaterials({
                          ...materials,
                          ceiling: {
                            id: cd.id,
                            name: cd.name,
                            design: cd.design,
                            color: cd.color,
                          },
                        });
                        toast.success(`Ceiling: ${cd.name}`);
                      }}
                      className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <CeilingDesignPreview
                        design={cd.design}
                        color={
                          isSelected
                            ? materials.ceiling?.color || cd.color
                            : cd.color
                        }
                        className="w-full h-10 rounded-lg mb-1 shadow-xs shrink-0"
                      />
                      <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                        {cd.name}
                      </span>
                      <span className="text-[10px] text-slate-500 line-clamp-1 block mt-0.5">
                        {cd.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Inline Ceiling Color Picker */}
              <div className="flex items-center gap-2 py-1 px-0">
                <SafeColorInput
                  value={materials.ceiling?.color || "#FAFBFC"}
                  onChange={(newColor) => {
                    onUpdateMaterials({
                      ...materials,
                      ceiling: {
                        ...(materials.ceiling || {
                          id: "smooth_white",
                          name: "Architectural Smooth White",
                          design: "smooth_white",
                        }),
                        color: newColor,
                      },
                    });
                  }}
                  className="w-7 h-7 rounded-md cursor-pointer shrink-0"
                  title="Pick custom ceiling color"
                />
                <span className="text-[11px] font-semibold text-slate-700 flex-1 truncate">
                  Ceiling Tint
                </span>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { hex: "#FAFBFC", name: "Crisp White" },
                    { hex: "#F1F5F9", name: "Soft White" },
                    { hex: "#E2E8F0", name: "Linen" },
                    { hex: "#5C3A21", name: "Dark Timber" },
                    { hex: "#8B5A2B", name: "Warm Oak" },
                  ].map((tint) => {
                    const isSelected =
                      (materials.ceiling?.color || "#FAFBFC").toLowerCase() ===
                      tint.hex.toLowerCase();
                    return (
                      <button
                        key={tint.hex}
                        onClick={() => {
                          onUpdateMaterials({
                            ...materials,
                            ceiling: {
                              ...(materials.ceiling || {
                                id: "smooth_white",
                                name: "Ceiling",
                                design: "smooth_white",
                              }),
                              color: tint.hex,
                            },
                          });
                        }}
                        className={`w-6 h-6 rounded-md transition-all flex items-center justify-center cursor-pointer shrink-0 ${
                          isSelected
                            ? "ring-2 ring-[#003f7d] ring-offset-1 scale-105 shadow-xs"
                            : "hover:scale-105 opacity-85 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: tint.hex }}
                        title={tint.name}
                      >
                        {isSelected && (
                          <Check
                            className={`h-3 w-3 ${
                              tint.hex === "#FAFBFC" ||
                              tint.hex === "#F1F5F9" ||
                              tint.hex === "#E2E8F0"
                                ? "text-slate-900"
                                : "text-white"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 5. DOORS & WINDOWS (activeTarget === "opening")           */}
        {/* ========================================================= */}
        {activeTarget === "opening" && (
          <div className="space-y-5">
            {/* If a specific opening is selected */}
            {selectedOpening ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs leading-tight">
                      {selectedOpening.name ||
                        (selectedOpening.type.includes("window")
                          ? "Window Opening"
                          : "Door Opening")}
                    </h4>
                    <span className="text-[10px] text-[#003f7d] font-semibold uppercase tracking-wider block mt-0.5">
                      {selectedOpening.type.replace("_", " ")} • Wall{" "}
                      {selectedOpening.wall.toUpperCase()}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {selectedOpening.widthInches ||
                        selectedOpening.width ||
                        36}
                      "W ×{" "}
                      {selectedOpening.heightInches ||
                        selectedOpening.height ||
                        84}
                      "H
                    </span>
                  </div>
                  {onDeleteOpening && (
                    <button
                      onClick={() => onDeleteOpening(selectedOpening.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer shadow-2xs"
                      title="Delete opening"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Dimensions */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold text-slate-600 uppercase">
                      Width (in)
                    </span>
                    <input
                      type="number"
                      value={
                        selectedOpening.widthInches ||
                        selectedOpening.width ||
                        36
                      }
                      onChange={(e) => {
                        const val = Number(e.target.value) || 24;
                        onUpdateOpening?.({
                          ...selectedOpening,
                          widthInches: val,
                          width: val,
                        });
                      }}
                      className="w-full text-xs font-bold px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-600 uppercase">
                      Height (in)
                    </span>
                    <input
                      type="number"
                      value={
                        selectedOpening.heightInches ||
                        selectedOpening.height ||
                        84
                      }
                      onChange={(e) => {
                        const val = Number(e.target.value) || 36;
                        onUpdateOpening?.({
                          ...selectedOpening,
                          heightInches: val,
                          height: val,
                        });
                      }}
                      className="w-full text-xs font-bold px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                {/* Flip Swing direction if door */}
                {!selectedOpening.type.includes("window") && (
                  <button
                    onClick={() => {
                      const newSwing =
                        selectedOpening.swingSide === "outswing"
                          ? "inswing"
                          : "outswing";
                      onUpdateOpening?.({
                        ...selectedOpening,
                        swingSide: newSwing,
                      });
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5 text-[#003f7d]" />
                    <span>
                      Flip Swing ({selectedOpening.swingSide || "inswing"})
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <DoorOpen className="h-3.5 w-3.5 text-[#003f7d]" />
                    <span>Doors & Windows Customization</span>
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Select a finish theme or custom color for all doors,
                    windows, and trims.
                  </span>
                </div>
              </div>
            )}

            {/* E. DOORS & WINDOWS COLOR & FINISHES */}
            <div id="section-doors-windows" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <DoorOpen className="h-4 w-4 text-[#003f7d]" />
                  <span>Doors & Windows Finish Themes</span>
                </label>
                <span className="text-[10px] text-slate-500 font-mono">
                  {materials.doorsWindows?.doorColor || "#FFFFFF"}
                </span>
              </div>

              {/* 2-Column Grid of Door & Window Color Themes */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    id: "dw-white",
                    name: "Architectural White",
                    hex: "#FFFFFF",
                    desc: "Crisp semi-gloss white",
                  },
                  {
                    id: "dw-black",
                    name: "Matte Black Iron",
                    hex: "#1E293B",
                    desc: "Modern industrial black",
                  },
                  {
                    id: "dw-oak",
                    name: "Natural White Oak",
                    hex: "#B8966E",
                    desc: "Warm Scandinavian oak",
                  },
                  {
                    id: "dw-walnut",
                    name: "Espresso Walnut",
                    hex: "#4A3728",
                    desc: "Deep rich dark wood",
                  },
                  {
                    id: "dw-navy",
                    name: "Classic Heritage Navy",
                    hex: "#1E3A5F",
                    desc: "Bold traditional accent",
                  },
                  {
                    id: "dw-sage",
                    name: "Sage Olive Green",
                    hex: "#556B2F",
                    desc: "Earthy botanical tone",
                  },
                  {
                    id: "dw-slate",
                    name: "Architectural Slate",
                    hex: "#64748B",
                    desc: "Neutral contemporary gray",
                  },
                  {
                    id: "dw-charcoal",
                    name: "Charcoal Steel",
                    hex: "#334155",
                    desc: "Dark architectural steel",
                  },
                ].map((dw) => {
                  const isSelected =
                    (
                      materials.doorsWindows?.doorColor || "#FFFFFF"
                    ).toLowerCase() === dw.hex.toLowerCase();
                  return (
                    <button
                      key={dw.id}
                      onClick={() => {
                        onUpdateMaterials({
                          ...materials,
                          doorsWindows: {
                            id: dw.id,
                            name: dw.name,
                            doorColor: dw.hex,
                            windowColor: dw.hex,
                            trimColor: dw.hex,
                          },
                        });
                        toast.success(`Doors & Windows: ${dw.name}`);
                      }}
                      className={`w-full min-w-0 overflow-hidden p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? "border-[#003f7d] bg-blue-50/70 shadow-2xs font-bold ring-1 ring-[#003f7d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div
                        className="w-full h-10 rounded-lg mb-1 shadow-xs shrink-0 border border-black/10 flex items-center justify-center"
                        style={{ backgroundColor: dw.hex }}
                      >
                        {isSelected && (
                          <Check
                            className={`h-4 w-4 ${
                              dw.hex === "#FFFFFF"
                                ? "text-slate-900"
                                : "text-white"
                            }`}
                          />
                        )}
                      </div>
                      <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                        {dw.name}
                      </span>
                      <span className="text-[10px] text-slate-500 line-clamp-1 block mt-0.5">
                        {dw.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Inline Custom Color Picker */}
              <div className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200 bg-slate-50 shadow-2xs">
                <SafeColorInput
                  value={materials.doorsWindows?.doorColor || "#FFFFFF"}
                  onChange={(newHex) => {
                    onUpdateMaterials({
                      ...materials,
                      doorsWindows: {
                        id: "dw-custom",
                        name: "Custom Finish",
                        doorColor: newHex,
                        windowColor: newHex,
                        trimColor: newHex,
                      },
                    });
                  }}
                  className="w-7 h-7 rounded-lg border border-black/15 shadow-xs cursor-pointer p-0 bg-transparent shrink-0"
                  title="Pick custom door/window color"
                />
                <span className="text-[11px] font-semibold text-slate-700 flex-1 truncate">
                  Custom Tint
                </span>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { hex: "#FFFFFF", name: "White" },
                    { hex: "#1E293B", name: "Black" },
                    { hex: "#B8966E", name: "Oak" },
                    { hex: "#4A3728", name: "Walnut" },
                    { hex: "#1E3A5F", name: "Navy" },
                    { hex: "#556B2F", name: "Sage" },
                    { hex: "#64748B", name: "Slate" },
                  ].map((tint) => (
                    <button
                      key={tint.hex}
                      onClick={() => {
                        onUpdateMaterials({
                          ...materials,
                          doorsWindows: {
                            id: `dw-${tint.name.toLowerCase()}`,
                            name: tint.name,
                            doorColor: tint.hex,
                            windowColor: tint.hex,
                            trimColor: tint.hex,
                          },
                        });
                      }}
                      className="w-5 h-5 rounded-md border border-black/15 shadow-2xs transition-transform hover:scale-110 cursor-pointer shrink-0"
                      style={{ backgroundColor: tint.hex }}
                      title={tint.name}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

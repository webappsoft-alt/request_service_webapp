"use client";

import React, { useState, useMemo } from "react";
import { isAiGeneratedAsset } from "@/modules/kitchen-rooms/lib/projects/custom-upload-types";
import {
  Palette,
  Box,
  Flame,
  Droplets,
  DoorClosed,
  Check,
  Edit2,
  ArrowRight,
  Sparkles,
  Layers,
  LayoutGrid,
  Layout,
  Play,
  Pause,
} from "lucide-react";
import {
  MaterialPalette,
  ProjectDesign,
  DesignObject,
  WallOpening,
} from "@/modules/kitchen-rooms/types/design";
import {
  CATALOG_ITEMS,
  CatalogItem,
  LUXURY_COLOR_SWATCHES,
} from "@/modules/kitchen-rooms/types/catalog";
import { getObjectFootprintXZ } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";
import { groupMaterialObjects } from "@/modules/kitchen-rooms/lib/material-item-grouping";
import { Viewer3D } from "@/modules/kitchen-rooms/components/editor/viewer-3d";
import { CatalogItemVisualPreview } from "./catalog-item-preview";
import {
  RoomDoorPreview,
  RoomWindowPreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";
import { toast } from "sonner";
import {
  createProjectMaterialPreviewUrl,
  loadProjectDesignBundle,
  PROJECT_MATERIALS_UPDATED_EVENT,
  revokeProjectMaterialPreviewUrl,
  saveProjectMaterials,
  type StoredGeneratedPreview,
  type StoredProjectMaterial,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";

interface MaterialsSelectorViewProps {
  materials: MaterialPalette;
  onApplyMaterials: (materials: MaterialPalette) => void;
  onNavigateStep?: (step: "plan" | "design" | "materials" | "review") => void;
  hideHeader?: boolean;
  project?: ProjectDesign;
  onUpdateObject?: (id: string, updates: Partial<DesignObject>) => void;
  onUpdateObjects?: (updatedObjects: DesignObject[]) => void;
  isLoading?: boolean;
}

/**
 * 3D Architectural Wall Item Preview
 * Renders a centered architectural room wall section with crown molding,
 * wainscoting panel trim, baseboard, and realistic architectural depth.
 */
function ArchitecturalWallItemPreview({
  color = "#F8FAFC",
  className = "w-full h-full max-h-26 object-contain",
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id="wallShadow" x="-10%" y="-10%" width="125%" height="135%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.12" />
        </filter>
        <linearGradient id="wallCornerGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* Main Architectural Wall Section */}
      <rect
        x="24"
        y="12"
        width="112"
        height="76"
        rx="2"
        fill={color}
        stroke="#94a3b8"
        strokeWidth="1.2"
        filter="url(#wallShadow)"
      />
      <rect
        x="24"
        y="12"
        width="112"
        height="76"
        rx="2"
        fill="url(#wallCornerGrad)"
      />

      {/* Crown Molding at Top */}
      <path
        d="M22 12 H138 V18 H22 Z"
        fill="#ffffff"
        stroke="#64748b"
        strokeWidth="1"
      />
      <line
        x1="23"
        y1="14"
        x2="137"
        y2="14"
        stroke="#cbd5e1"
        strokeWidth="0.8"
      />
      <line
        x1="22"
        y1="18"
        x2="138"
        y2="18"
        stroke="#475569"
        strokeWidth="0.8"
      />

      {/* Picture Frame / Wainscot Wall Paneling */}
      <rect
        x="36"
        y="26"
        width="88"
        height="46"
        rx="2"
        fill="none"
        stroke="#64748b"
        strokeWidth="1"
      />
      <rect
        x="38.5"
        y="28.5"
        width="83"
        height="41"
        rx="1"
        fill="none"
        stroke="#cbd5e1"
        strokeWidth="0.6"
      />

      {/* Baseboard Trim at Bottom */}
      <path
        d="M22 78 H138 V88 H22 Z"
        fill="#ffffff"
        stroke="#475569"
        strokeWidth="1"
      />
      <line
        x1="23"
        y1="80"
        x2="137"
        y2="80"
        stroke="#cbd5e1"
        strokeWidth="0.8"
      />
      <line
        x1="22"
        y1="88"
        x2="138"
        y2="88"
        stroke="#1e293b"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/**
 * 3D Architectural Flooring Plinth Preview
 * Renders an isometric floor section with plank seams, thickness, and realistic depth.
 */
function ArchitecturalFloorItemPreview({
  color = "#D8C2A7",
  className = "w-full h-full max-h-26 object-contain",
}: {
  color?: string;
  material?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id="floorShadow" x="-10%" y="-10%" width="125%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.14" />
        </filter>
        <pattern
          id="isometricPlanks"
          width="36"
          height="12"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-25)"
        >
          <line
            x1="0"
            y1="0"
            x2="36"
            y2="0"
            stroke="#78350f"
            strokeWidth="0.8"
            strokeOpacity="0.35"
          />
          <line
            x1="18"
            y1="0"
            x2="18"
            y2="12"
            stroke="#78350f"
            strokeWidth="0.6"
            strokeOpacity="0.25"
          />
        </pattern>
      </defs>

      {/* 3D Isometric Drop Shadow */}
      <polygon
        points="80,20 142,48 80,80 18,48"
        fill="#cbd5e1"
        filter="url(#floorShadow)"
      />

      {/* 3D Left Thickness Face */}
      <polygon
        points="18,48 80,80 80,86 18,54"
        fill="#8c6239"
        stroke="#5c3d1e"
        strokeWidth="0.8"
      />

      {/* 3D Right Thickness Face */}
      <polygon
        points="80,80 142,48 142,54 80,86"
        fill="#6d4825"
        stroke="#5c3d1e"
        strokeWidth="0.8"
      />

      {/* Top Floor Plinth Surface */}
      <polygon
        points="80,20 142,48 80,80 18,48"
        fill={color}
        stroke="#5c3d1e"
        strokeWidth="1"
      />

      {/* Wood Grain / Plank Pattern Overlay */}
      <polygon points="80,20 142,48 80,80 18,48" fill="url(#isometricPlanks)" />

      {/* Surface Light Reflection Sheen */}
      <polygon
        points="80,20 115,36 80,53 45,36"
        fill="#ffffff"
        fillOpacity="0.18"
      />

      {/* Clean Edge Highlights */}
      <line
        x1="80"
        y1="20"
        x2="142"
        y2="48"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
      <line
        x1="80"
        y1="20"
        x2="18"
        y2="48"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
    </svg>
  );
}

/**
 * 3D Architectural Countertop Slab Preview
 * Renders an isometric quartz stone slab with beveled edges and polished glare.
 */
function ArchitecturalCountertopItemPreview({
  color = "#F4F2EB",
  patternColor = "#B89B72",
  className = "w-full h-full max-h-26 object-contain",
}: {
  color?: string;
  patternColor?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id="counterShadow" x="-10%" y="-10%" width="125%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.12" />
        </filter>
        <linearGradient id="counterSheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* 3D Drop Shadow */}
      <polygon
        points="80,22 142,50 80,80 18,50"
        fill="#cbd5e1"
        filter="url(#counterShadow)"
      />

      {/* 3D Left Beveled Edge Face */}
      <polygon
        points="18,50 80,80 80,86 18,56"
        fill="#d1d5db"
        stroke="#9ca3af"
        strokeWidth="0.8"
      />

      {/* 3D Right Beveled Edge Face */}
      <polygon
        points="80,80 142,50 142,56 80,86"
        fill="#9ca3af"
        stroke="#6b7280"
        strokeWidth="0.8"
      />

      {/* Top Polished Quartz Slab Surface */}
      <polygon
        points="80,22 142,50 80,80 18,50"
        fill={color}
        stroke="#94a3b8"
        strokeWidth="1"
      />
      <polygon points="80,22 142,50 80,80 18,50" fill="url(#counterSheen)" />

      {/* Delicate Quartz Marble Veins */}
      <path
        d="M45,40 Q75,32 105,48 T135,46"
        stroke={patternColor}
        strokeWidth="1.2"
        strokeOpacity="0.6"
        fill="none"
      />
      <path
        d="M30,52 Q60,56 95,64 T125,58"
        stroke={patternColor}
        strokeWidth="0.8"
        strokeOpacity="0.45"
        fill="none"
      />

      {/* Polished Surface Glare Line */}
      <line
        x1="80"
        y1="22"
        x2="142"
        y2="50"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      <line
        x1="80"
        y1="22"
        x2="18"
        y2="50"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
    </svg>
  );
}

function isDarkColor(colorHex?: string): boolean {
  if (!colorHex || typeof colorHex !== "string") return false;
  const hex = colorHex.replace("#", "");
  if (hex.length !== 6) return false;
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 < 140;
}

function MaterialsPlan2DPreview({
  project,
  previewObjects,
  palette,
}: {
  project?: ProjectDesign;
  previewObjects: DesignObject[];
  palette: MaterialPalette;
}) {
  if (!project) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs p-4 text-center">
        <Layers className="h-8 w-8 mb-2 text-slate-400" />
        <span>2D Floor Plan Preview</span>
      </div>
    );
  }

  const roomW = project.dimensions?.widthInches || 168;
  const roomL = project.dimensions?.lengthInches || 144;
  const padLeft = 3;
  const padRight = 3;
  const padTop = 3;
  const padBottom = 3;
  const vbW = padLeft + roomW + padRight;
  const vbH = padTop + roomL + padBottom;
  const activeWalls = project.dimensions?.activeWalls || {
    north: true,
    south: true,
    east: true,
    west: true,
  };

  const cabinetColor = palette.cabinetFinish?.color || "#003f7d";
  const countertopColor = palette.countertop?.color || "#ffffff";
  const floorColor = palette.flooring?.color || "#f8fafc";

  return (
    <div className="w-full h-full flex items-center justify-center select-none">
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="w-full h-full max-h-full object-contain"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id="matGrid"
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r="0.4" fill="#cbd5e1" opacity="0.6" />
          </pattern>
        </defs>

        {/* Floor Surface with user-selected flooring color/tint */}
        <rect
          x={padLeft}
          y={padTop}
          width={roomW}
          height={roomL}
          fill={floorColor}
          fillOpacity={0.4}
          stroke="#cbd5e1"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <rect
          x={padLeft}
          y={padTop}
          width={roomW}
          height={roomL}
          fill="url(#matGrid)"
          opacity={0.7}
        />

        {/* Outer Perimeter Walls */}
        {activeWalls.north !== false && (
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft + roomW}
            y2={padTop}
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}
        {activeWalls.south !== false && (
          <line
            x1={padLeft}
            y1={padTop + roomL}
            x2={padLeft + roomW}
            y2={padTop + roomL}
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}
        {activeWalls.west !== false && (
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + roomL}
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}
        {activeWalls.east !== false && (
          <line
            x1={padLeft + roomW}
            y1={padTop}
            x2={padLeft + roomW}
            y2={padTop + roomL}
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}

        {/* Door and Window Openings */}
        {(project.openings || []).map((op, idx) => {
          const off = op.offsetInches ?? 18;
          const w = op.widthInches ?? 36;
          const isWin = op.type === "window";
          const color = isWin ? "#0284c7" : "#b45309";
          let x1 = padLeft,
            y1 = padTop,
            x2 = padLeft,
            y2 = padTop;

          if (op.wall === "north") {
            x1 = padLeft + off;
            y1 = padTop;
            x2 = padLeft + off + w;
            y2 = padTop;
          } else if (op.wall === "south") {
            x1 = padLeft + off;
            y1 = padTop + roomL;
            x2 = padLeft + off + w;
            y2 = padTop + roomL;
          } else if (op.wall === "west") {
            x1 = padLeft;
            y1 = padTop + off;
            x2 = padLeft;
            y2 = padTop + off + w;
          } else {
            x1 = padLeft + roomW;
            y1 = padTop + off;
            x2 = padLeft + roomW;
            y2 = padTop + off + w;
          }

          return (
            <g key={op.id || idx}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#ffffff"
                strokeWidth="5"
              />
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth="3.5"
                strokeLinecap="square"
              />
            </g>
          );
        })}

        {/* Placed Design Objects (Cabinets, Countertops, Appliances, Fixtures) */}
        {previewObjects.map((obj, idx) => {
          const fp = getObjectFootprintXZ(obj);
          const x = padLeft + fp.minX;
          const y = padTop + fp.minZ;
          const w = Math.max(3, fp.effW);
          const h = Math.max(3, fp.effD);

          const isCabinet =
            obj.category === "base_cabinet" ||
            obj.category === "wall_cabinet" ||
            obj.category === "tall_cabinet" ||
            obj.category === "island_cabinet" ||
            obj.category === "vanity";

          const isAppliance = obj.category === "appliance";
          const isFixture =
            obj.category === "sink_faucet" || obj.category === "bath_fixture";

          const fill = isCabinet
            ? cabinetColor
            : isAppliance
              ? "#e2e8f0"
              : isFixture
                ? "#dbeafe"
                : "#ffffff";

          const strokeColor = isCabinet ? "#003f7d" : "#64748b";

          return (
            <g key={obj.id || idx}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill={fill}
                stroke={strokeColor}
                strokeWidth="1"
                rx="1"
                opacity={0.92}
              />
              {isCabinet && (
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={Math.min(2, h * 0.15)}
                  fill={countertopColor}
                  opacity={0.8}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Materials Page Skeleton Loader
 * Renders a matching skeleton layout (4 cards per row grid + sidebar preview with dividers)
 */
export function MaterialsSelectorSkeleton() {
  return (
    <div className="flex flex-col h-full bg-[#f8fafc] text-foreground select-none overflow-hidden animate-in fade-in-50 duration-200">
      <div className="min-h-0 flex-1 flex flex-col-reverse overflow-hidden md:flex-row">
        {/* Main Content Area */}
        <main className="min-h-0 min-w-0 flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
          {/* Header & Filter Pills Skeleton */}
          <div className="space-y-3 border-b border-slate-200/80 pb-4">
            <div className="space-y-2">
              <div className="h-6 w-64 bg-slate-200/70 rounded-md animate-pulse" />
              <div className="h-3.5 w-96 bg-slate-200/50 rounded animate-pulse" />
            </div>

            {/* Filter Pills Skeleton */}
            <div className="flex items-center gap-2 flex-wrap pt-1">
              {[80, 100, 140, 120, 110].map((w, idx) => (
                <div
                  key={idx}
                  className="h-7 bg-slate-200/60 rounded-xl animate-pulse"
                  style={{ width: `${w}px` }}
                />
              ))}
            </div>
          </div>

          {/* 4 Cards per Row Grid Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-4">
            {[...Array(8)].map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl p-4 flex flex-col justify-between animate-pulse"
              >
                <div>
                  <div className="w-full h-32 rounded-xl bg-slate-50 mb-3" />
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-20 bg-slate-200/70 rounded" />
                    <div className="h-4 w-32 bg-slate-200/80 rounded" />
                    <div className="h-2.5 w-40 bg-slate-100 rounded" />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-slate-200" />
                    <div className="h-3 w-20 bg-slate-200/70 rounded" />
                  </div>
                  <div className="h-2.5 w-16 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        </main>

        {/* Right Sidebar Skeleton */}
        <aside className="w-full h-72 md:h-auto md:w-80 lg:w-96 bg-white border-t md:border-t-0 md:border-l border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shrink-0 shadow-xs overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-4 w-36 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-7 w-20 bg-slate-100 rounded-lg animate-pulse" />
            </div>

            {/* 3D/2D View Window Skeleton */}
            <div className="relative aspect-4/3 w-full bg-slate-100 animate-pulse overflow-hidden flex items-center justify-center">
              <Box className="h-8 w-8 text-slate-300 animate-pulse" />
            </div>

            {/* Applied Materials Divider List Skeleton */}
            <div className="space-y-2 pt-2">
              <div className="h-3 w-28 bg-slate-200/60 rounded animate-pulse" />
              <div className="divide-y divide-slate-100 text-xs">
                {[...Array(6)].map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div className="h-3 w-24 bg-slate-100 rounded animate-pulse" />
                    <div className="h-3 w-28 bg-slate-200/70 rounded animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function MaterialsSelectorView({
  materials,
  onApplyMaterials,
  onNavigateStep,
  hideHeader = false,
  project,
  onUpdateObject,
  onUpdateObjects,
  isLoading = false,
}: MaterialsSelectorViewProps) {
  if (isLoading || (!project && !materials)) {
    return <MaterialsSelectorSkeleton />;
  }
  const [activeCategoryFilter, setActiveCategoryFilter] =
    useState<string>("all");
  const [previewMode, setPreviewMode] = useState<"2d" | "3d">("2d");
  const [isPlaying360, setIsPlaying360] = useState(true);
  const [customUploads, setCustomUploads] = useState<
    Array<StoredProjectMaterial & { previewUrl: string }>
  >([]);
  const [aiPreviews, setAiPreviews] = useState<StoredGeneratedPreview[]>([]);

  React.useEffect(() => {
    const pid = project?.id;
    if (!pid) {
      setCustomUploads([]);
      setAiPreviews([]);
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      try {
        const bundle = await loadProjectDesignBundle(pid);
        if (cancelled) return;
        setCustomUploads((prev) => {
          prev.forEach((p) => revokeProjectMaterialPreviewUrl(p.previewUrl));
          // Only Luma-generated assets are listed; user uploads stay stored.
          return bundle.uploads.filter(isAiGeneratedAsset).map((u) => ({
            ...u,
            previewUrl: createProjectMaterialPreviewUrl(u),
          }));
        });
        setAiPreviews(bundle.generatedPreviews);
      } catch {
        // Ignore
      }
    };
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ projectId?: string }>).detail;
      if (detail?.projectId === pid) void refresh();
    };
    window.addEventListener(PROJECT_MATERIALS_UPDATED_EVENT, onUpdated);
    void refresh();
    return () => {
      cancelled = true;
      window.removeEventListener(PROJECT_MATERIALS_UPDATED_EVENT, onUpdated);
    };
  }, [project?.id]);

  React.useEffect(() => {
    return () => {
      customUploads.forEach((u) => revokeProjectMaterialPreviewUrl(u.previewUrl));
    };
  }, [customUploads]);

  const handleApplyCustomMaterial = async (uploadId: string) => {
    const pid = project?.id;
    if (!pid) return;
    try {
      const bundle = await loadProjectDesignBundle(pid);
      const target = bundle.uploads.find((u) => u.id === uploadId);
      if (!target) return;
      const updated = bundle.uploads.map((item) => {
        if (item.id === uploadId) return { ...item, selected: true, applied: true };
        if (item.itemType.toLowerCase() === target.itemType.toLowerCase()) {
          return { ...item, applied: false };
        }
        return item;
      });
      await saveProjectMaterials(pid, updated);
      toast.success(`Applied custom ${target.itemType} to design`);
    } catch {
      toast.error("Could not apply custom material");
    }
  };

  const objects: DesignObject[] = project?.objects || [];
  const openings: WallOpening[] = project?.openings || [];

  const groupedObjects = useMemo(() => groupMaterialObjects(objects), [objects]);

  const groupedOpenings = useMemo(() => {
    const map = new Map<
      string,
      { op: WallOpening; count: number; key: string }
    >();
    openings.forEach((op) => {
      const baseName = (op.name || `${op.type.replace("_", " ")} Door`)
        .replace(/\s+#\d+$/, "")
        .trim();
      const key = `${op.type}::${baseName}::${op.widthInches}x${op.heightInches}`;
      if (map.has(key)) {
        map.get(key)!.count += 1;
      } else {
        map.set(key, {
          op: { ...op, name: baseName },
          count: 1,
          key,
        });
      }
    });
    return Array.from(map.values());
  }, [openings]);

  // Individual customization map per item-group (so changing one cabinet does NOT change other cabinets)
  const [itemCustomizations, setItemCustomizations] = useState<
    Record<
      string,
      {
        finishColor?: string;
        finishName?: string;
        paintId?: string;
        doorStyle?: string;
      }
    >
  >({});

  // Cabinet paint options
  const cabinetPaintOptions = [
    {
      id: "warm-white",
      name: "Warm White",
      brand: "Benjamin Moore OC-122",
      spec: "Low-Lustre Satin Furniture Enamel",
      finish: "Matte",
      color: "#F8F7F2",
      hex: "#F8F7F2",
    },
    {
      id: "soft-gray",
      name: "Soft Gray",
      brand: "Benjamin Moore OC-52",
      spec: "Low-Lustre Satin Furniture Enamel",
      finish: "Matte",
      color: "#E2E4E6",
      hex: "#E2E4E6",
    },
    {
      id: "classic-navy",
      name: "Classic Navy",
      brand: "Benjamin Moore 2063-10",
      spec: "Architectural Deep Tone Enamel",
      finish: "Matte",
      color: "#1E2D42",
      hex: "#1E2D42",
    },
    {
      id: "sage-green",
      name: "Sage Green",
      brand: "Benjamin Moore HC-142",
      spec: "Historic Collection Satin Enamel",
      finish: "Matte",
      color: "#849B89",
      hex: "#849B89",
    },
  ];

  // Quartz Countertop options
  const countertopOptions = [
    {
      id: "calacatta-aurora",
      name: "Calacatta Aurora Quartz",
      brand: "MSI Quartz",
      spec: "3cm Diamond-Polished Quartz",
      color: "#F4F2EB",
      patternColor: "#B89B72",
      pricePerSqFt: 85,
    },
    {
      id: "carrara-mist",
      name: "Carrara Mist Quartz",
      brand: "Cambria Quartz",
      spec: "3cm Diamond-Polished Quartz",
      color: "#E6E8EA",
      patternColor: "#8E98A0",
      pricePerSqFt: 90,
    },
    {
      id: "eternal-marfil",
      name: "Eternal Marfil Quartz",
      brand: "Cosentino Quartz",
      spec: "3cm Silestone Polished Quartz",
      color: "#ECE7DF",
      patternColor: "#BAAC96",
      pricePerSqFt: 95,
    },
    {
      id: "bianco-drift",
      name: "Bianco Drift Quartz",
      brand: "LG Viatera Quartz",
      spec: "3cm Matte Honed Quartz",
      color: "#E0DFDC",
      patternColor: "#9C9B98",
      pricePerSqFt: 80,
    },
  ];

  // Floor options
  const floorOptions = [
    {
      id: "light-oak",
      name: "Light Oak Wide Plank",
      brand: "European White Oak",
      spec: '7.5" Wide Plank Engineered Hardwood • Matte UV Polyurethane',
      material: "hardwood_oak" as const,
      color: "#D8C2A7",
    },
    {
      id: "warm-walnut",
      name: "Rich American Walnut",
      brand: "American Black Walnut",
      spec: '7.5" Wide Plank Engineered Hardwood • Satin Oil Finish',
      material: "walnut" as const,
      color: "#5C3A21",
    },
    {
      id: "herringbone-oak",
      name: "Herringbone Parquet",
      brand: "French Chevron Oak",
      spec: "Architectural Precision Parquet Pattern",
      material: "herringbone" as const,
      color: "#C8A97E",
    },
  ];

  // Current selections
  const initialFloorId = useMemo(() => {
    const rawId =
      materials.flooring?.id || project?.materials?.flooring?.id || "";
    if (rawId === "warm-walnut" || rawId === "walnut") return "warm-walnut";
    if (rawId === "herringbone-oak" || rawId === "herringbone")
      return "herringbone-oak";
    return "light-oak";
  }, [materials.flooring, project?.materials?.flooring]);

  const initialCabinetPaintId = useMemo(() => {
    return (
      materials.cabinetFinish?.id ||
      project?.materials?.cabinetFinish?.id ||
      "warm-white"
    );
  }, [materials.cabinetFinish, project?.materials?.cabinetFinish]);

  const initialCountertopId = useMemo(() => {
    return (
      materials.countertop?.id ||
      project?.materials?.countertop?.id ||
      "calacatta-aurora"
    );
  }, [materials.countertop, project?.materials?.countertop]);

  const [selectedCabinetPaint, setSelectedCabinetPaint] = useState(
    initialCabinetPaintId,
  );
  const [selectedCountertop, setSelectedCountertop] =
    useState(initialCountertopId);
  const [selectedFloor, setSelectedFloor] = useState(initialFloorId);
  const [selectedWallPaint, setSelectedWallPaint] = useState(
    materials.wallPaint?.id ||
      project?.materials?.wallPaint?.id ||
      "soft-linen",
  );
  const [customWallColor, setCustomWallColor] = useState(
    materials.wallPaint?.color ||
      project?.materials?.wallPaint?.color ||
      "#F8FAFC",
  );

  const currentCabinet =
    cabinetPaintOptions.find((c) => c.id === selectedCabinetPaint) ||
    cabinetPaintOptions[0];
  const currentCountertop =
    countertopOptions.find((c) => c.id === selectedCountertop) ||
    countertopOptions[0];
  const currentFloor =
    floorOptions.find((f) => f.id === selectedFloor) || floorOptions[0];
  const currentWall = {
    id: selectedWallPaint,
    name:
      selectedWallPaint === "custom"
        ? "Custom Wall Paint"
        : "Soft Linen Wall Paint",
    color: customWallColor,
    spec: "Architectural Low-VOC Interior Eggshell Latex",
  };

  // Active preview palette
  const activePreviewPalette: MaterialPalette = useMemo(
    () => ({
      ...materials,
      cabinetFinish: {
        id: currentCabinet.id,
        name: `${currentCabinet.name} (${currentCabinet.brand})`,
        color: currentCabinet.hex,
        type: "paint",
      },
      countertop: {
        id: currentCountertop.id,
        name: `${currentCountertop.name} (${currentCountertop.brand})`,
        color: currentCountertop.color,
        material: "quartz",
        pricePerSqFt: currentCountertop.pricePerSqFt,
      },
      flooring: {
        id: currentFloor.id,
        name: `${currentFloor.name} (${currentFloor.brand})`,
        color: currentFloor.color,
        material: currentFloor.material,
      },
      wallPaint: {
        id: currentWall.id,
        name: currentWall.name,
        color: customWallColor,
        design: "paint",
      },
      ceiling: materials.ceiling || {
        id: "smooth_white",
        name: "Architectural Smooth White",
        design: "smooth_white",
        color: "#FAFBFC",
      },
    }),
    [
      materials,
      currentCabinet,
      currentCountertop,
      currentFloor,
      currentWall.id,
      currentWall.name,
      customWallColor,
    ],
  );

  const roomWidthInches = project?.dimensions?.widthInches || 180;
  const roomLengthInches = project?.dimensions?.lengthInches || 144;
  const floorAreaSqFt = Math.round((roomWidthInches * roomLengthInches) / 144);

  // Helper to resolve catalog item for real item visual rendering
  const getCatalogItemForObject = (obj: DesignObject): CatalogItem => {
    const match = CATALOG_ITEMS.find(
      (c) =>
        c.id === obj.catalogId ||
        c.id === obj.id ||
        c.name.toLowerCase() === obj.name.toLowerCase(),
    );
    if (match) return match;

    return {
      id: obj.catalogId || obj.id,
      name: obj.name,
      category: obj.category,
      dimensions: obj.dimensions,
      price: 0,
      renderType: obj.renderType,
    } as unknown as CatalogItem;
  };

  const getItemCustomization = (key: string, obj: DesignObject) => {
    const custom = itemCustomizations[key];
    const finishColor =
      custom?.finishColor || obj.finishColor || currentCabinet.hex;
    const matchedPaint = cabinetPaintOptions.find(
      (p) => p.hex.toLowerCase() === finishColor.toLowerCase(),
    );
    const finishName =
      custom?.finishName ||
      matchedPaint?.name ||
      (obj.finishColor ? "Custom Finish" : currentCabinet.name);
    const paintId = custom?.paintId || matchedPaint?.id;
    const doorStyle = custom?.doorStyle || obj.doorStyle || "shaker";

    return {
      finishColor,
      finishName,
      paintId,
      doorStyle,
    };
  };

  const handleCabinetItemFinishChange = (
    itemKey: string,
    objectIds: string[],
    paintOpt: (typeof cabinetPaintOptions)[0],
  ) => {
    setItemCustomizations((prev) => ({
      ...prev,
      [itemKey]: {
        ...prev[itemKey],
        finishColor: paintOpt.hex,
        finishName: paintOpt.name,
        paintId: paintOpt.id,
      },
    }));

    if (onUpdateObject) {
      objectIds.forEach((id) => {
        onUpdateObject(id, { finishColor: paintOpt.hex });
      });
    }
  };

  // Preview objects for 3D walkthrough incorporating each item's individual finish
  const previewObjects = useMemo(() => {
    return objects.map((o) => {
      const key = o.name || o.catalogId || o.id;
      const custom = itemCustomizations[key];
      if (custom) {
        return {
          ...o,
          ...(custom.finishColor ? { finishColor: custom.finishColor } : {}),
          ...(custom.doorStyle ? { doorStyle: custom.doorStyle } : {}),
        };
      }
      return o;
    });
  }, [objects, itemCustomizations]);

  const handleApply = () => {
    onApplyMaterials(activePreviewPalette);
    if (onUpdateObjects) {
      onUpdateObjects(previewObjects);
    } else if (onUpdateObject) {
      previewObjects.forEach((o) => {
        onUpdateObject(o.id, {
          finishColor: o.finishColor,
          doorStyle: o.doorStyle,
        });
      });
    }
    toast.success(
      "Applied all layout materials & item finishes to your design!",
    );
    if (onNavigateStep) onNavigateStep("design");
  };

  // Count metrics for category filter
  const cabinetCount = objects.filter(
    (o) =>
      o.category === "base_cabinet" ||
      o.category === "wall_cabinet" ||
      o.category === "tall_cabinet" ||
      o.category === "island_cabinet" ||
      o.category === "vanity",
  ).length;

  const applianceCount = objects.filter(
    (o) =>
      o.category === "appliance" ||
      o.name?.toLowerCase().includes("hood") ||
      o.name?.toLowerCase().includes("range"),
  ).length;

  const plumbingCount = objects.filter(
    (o) =>
      o.category === "sink_faucet" ||
      o.name?.toLowerCase().includes("sink") ||
      o.name?.toLowerCase().includes("towel") ||
      o.category === "bath_fixture",
  ).length;

  return (
    <div className="flex flex-col h-full bg-[#f8fafc] text-slate-900 select-none overflow-hidden">
      {/* Main Split Layout */}
      <div className="min-h-0 min-w-0 flex-1 flex flex-col-reverse overflow-hidden md:flex-row">
        {/* Left Side: Real Items Used in the Layout Grid */}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-7 space-y-6">
          {/* Header & Category Filters */}
          <div className="space-y-3 border-b border-slate-200/80 pb-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                <LayoutGrid className="h-5 w-5 text-[#003f7d]" />
                <span>Layout Items &amp; Applied Materials</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Real items placed in your room layout with their material
                specifications and finishes.
              </p>
            </div>

            {/* Quick Category Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                type="button"
                onClick={() => setActiveCategoryFilter("all")}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeCategoryFilter === "all"
                    ? "bg-[#003f7d] text-white shadow-xs"
                    : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                }`}
              >
                All Items ({objects.length + openings.length})
              </button>
              {cabinetCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter("cabinets")}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeCategoryFilter === "cabinets"
                      ? "bg-[#003f7d] text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  Cabinetry ({cabinetCount})
                </button>
              )}
              {applianceCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter("appliances")}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeCategoryFilter === "appliances"
                      ? "bg-[#003f7d] text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  Appliances &amp; Ventilation ({applianceCount})
                </button>
              )}
              {plumbingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter("plumbing")}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeCategoryFilter === "plumbing"
                      ? "bg-[#003f7d] text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  Plumbing &amp; Fixtures ({plumbingCount})
                </button>
              )}
              {openings.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter("openings")}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeCategoryFilter === "openings"
                      ? "bg-[#003f7d] text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  Doors &amp; Windows ({openings.length})
                </button>
              )}
              {customUploads.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter("uploads")}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeCategoryFilter === "uploads"
                      ? "bg-[#003f7d] text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  Your Assets ({customUploads.length})
                </button>
              )}
            </div>
          </div>

          {/* Custom Uploaded Materials & AI Previews matching active filter */}
          {(() => {
            const filteredCustomUploads = customUploads.filter((up) => {
              const t = up.itemType.toLowerCase();
              if (activeCategoryFilter === "uploads") return true;
              if (activeCategoryFilter === "all") return true;
              if (activeCategoryFilter === "cabinets") {
                return t.includes("cabinet");
              }
              if (activeCategoryFilter === "appliances") {
                return t === "appliance" || t === "range hood" || t === "chimney";
              }
              if (activeCategoryFilter === "plumbing") {
                return t === "sink" || t === "faucet" || t === "vanity" || t === "bath fixture";
              }
              if (activeCategoryFilter === "openings") {
                return t === "door" || t === "window";
              }
              return false;
            });
            const showPreviews =
              (activeCategoryFilter === "all" || activeCategoryFilter === "uploads") &&
              aiPreviews.length > 0;
            if (filteredCustomUploads.length === 0 && !showPreviews) return null;

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredCustomUploads.map((up) => (
                  <button
                    key={up.id}
                    type="button"
                    onClick={() => handleApplyCustomMaterial(up.id)}
                    className="bg-white rounded-2xl p-4 border border-slate-200/80 hover:border-[#003f7d] text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-md flex flex-col justify-between overflow-hidden cursor-pointer group"
                  >
                    <div>
                      <div className="w-full h-28 rounded-xl overflow-hidden bg-slate-100 mb-3">
                        <img
                          src={up.previewUrl}
                          alt={up.itemType}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d] block">
                        {up.itemType}
                      </span>
                      {up.notes && (
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                          {up.notes}
                        </p>
                      )}
                    </div>
                  </button>
                ))}

                {showPreviews &&
                  aiPreviews.slice(0, 4).map((pv) => (
                    <div
                      key={pv.id}
                      className="bg-white rounded-2xl p-4 border border-slate-200/80 flex flex-col justify-between overflow-hidden"
                    >
                      <div className="w-full h-28 rounded-xl overflow-hidden bg-slate-100 mb-3">
                        <img
                          src={pv.imageDataUrl}
                          alt="AI design preview"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d] block truncate">
                        AI Design Preview ({pv.viewMode.toUpperCase()})
                      </span>
                    </div>
                  ))}
              </div>
            );
          })()}

          {/* Real Items Grid (4 cards in a row on standard/large screens) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-4">
            {/* 1. Real Placed Objects (Cabinets, Hoods, Appliances, Sinks, Racks) */}
            {groupedObjects.map(({ obj, count, objectIds, key }) => {
              const catalogItem = getCatalogItemForObject(obj);
              const isCabinet =
                obj.category === "base_cabinet" ||
                obj.category === "wall_cabinet" ||
                obj.category === "tall_cabinet" ||
                obj.category === "island_cabinet" ||
                obj.category === "vanity";
              const isAppliance =
                obj.category === "appliance" ||
                obj.name?.toLowerCase().includes("hood") ||
                obj.name?.toLowerCase().includes("chimney") ||
                obj.name?.toLowerCase().includes("range");
              const isPlumbing =
                obj.category === "sink_faucet" ||
                obj.name?.toLowerCase().includes("sink") ||
                obj.name?.toLowerCase().includes("towel") ||
                obj.category === "bath_fixture";

              // Category filter check
              if (activeCategoryFilter === "cabinets" && !isCabinet)
                return null;
              if (activeCategoryFilter === "appliances" && !isAppliance)
                return null;
              if (activeCategoryFilter === "plumbing" && !isPlumbing)
                return null;
              if (activeCategoryFilter === "openings") return null;
              if (activeCategoryFilter === "uploads") return null;

              // Material finish name & color for this specific item
              const itemCustom = getItemCustomization(key, obj);

              let finishName = "Standard Finish";
              let finishColor = "#cbd5e1";
              if (isCabinet) {
                finishName = itemCustom.finishName;
                finishColor = itemCustom.finishColor;
              } else if (isAppliance) {
                finishName = "Commercial Brushed Stainless Steel";
                finishColor = "#94a3b8";
              } else if (isPlumbing) {
                finishName = "Solid Brushed Brass / Chrome";
                finishColor = "#d4af37";
              }

              return (
                <div
                  key={key}
                  className="bg-white rounded-2xl p-4 transition-all duration-200 ease-out hover:-translate-y-1.5 hover:shadow-md flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    {/* Real 3D Vector Preview of Placed Item with Clean White Background & No Box Border */}
                    <div className="w-full h-32 rounded-xl bg-white p-2 flex items-center justify-center overflow-hidden mb-3">
                      <CatalogItemVisualPreview
                        item={catalogItem}
                        finishColor={
                          isCabinet ? itemCustom.finishColor : undefined
                        }
                        doorStyle={isCabinet ? itemCustom.doorStyle : undefined}
                        borderless={true}
                        className="w-full h-full max-h-26 object-contain"
                      />
                    </div>

                    {/* Item Information */}
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d] block">
                          {isCabinet
                            ? "Cabinetry Unit"
                            : isAppliance
                              ? "Ventilation & Appliance"
                              : isPlumbing
                                ? "Plumbing Fixture"
                                : "Room Item"}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 leading-tight mt-0.5">
                          {obj.name}
                        </h4>
                      </div>
                      <span className="text-xs font-bold text-slate-600 bg-slate-100/80 px-2 py-0.5 rounded-md shrink-0">
                        {count}×
                      </span>
                    </div>

                    {/* Dimensions & Item Specifications */}
                    <p className="text-[11px] text-slate-500 mt-1">
                      {obj.dimensions.width}&quot;W × {obj.dimensions.depth}
                      &quot;D × {obj.dimensions.height}&quot;H
                      {isCabinet && (
                        <span className="text-slate-400 capitalize">
                          {" "}
                          • {itemCustom.doorStyle.replace("_", " ")} Door
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Applied Finish Details */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-4 h-4 rounded-full border border-black/10 shrink-0 transition-colors"
                        style={{ backgroundColor: finishColor }}
                      />
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {finishName}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      Manufactured
                    </span>
                  </div>
                </div>
              );
            })}

            {/* 2. Real Placed Doors & Windows */}
            {(activeCategoryFilter === "all" ||
              activeCategoryFilter === "openings") &&
              groupedOpenings.map(({ op, count, key }) => (
                <div
                  key={key}
                  className="bg-white rounded-2xl p-4 transition-all duration-200 ease-out hover:-translate-y-1.5 hover:shadow-md flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    {/* Visual Preview of Real Placed Door / Window with Clean White Background & No Box Border */}
                    <div className="w-full h-32 rounded-xl bg-white p-2 flex items-center justify-center overflow-hidden mb-3">
                      {op.type.includes("window") ? (
                        <RoomWindowPreview
                          width={op.widthInches || 36}
                          height={op.heightInches || 48}
                          borderless={true}
                          className="w-full h-full max-h-26 object-contain"
                        />
                      ) : (
                        <RoomDoorPreview
                          width={op.widthInches || 60}
                          height={op.heightInches || 84}
                          borderless={true}
                          className="w-full h-full max-h-26 object-contain"
                        />
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <span className="text-[10px] font-bold tracking-wider text-[#003f7d] block">
                          Architectural opening
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 leading-tight mt-0.5">
                          {op.name || `${op.type.replace("_", " ")} Door`}
                        </h4>
                      </div>
                      <span className="text-xs font-bold text-slate-600 bg-slate-100/80 px-2 py-0.5 rounded-md shrink-0">
                        {count}×
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {op.wall} wall • {op.widthInches}&quot;W ×{" "}
                      {op.heightInches}&quot;H
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Timber Frame</span>
                    <span>Clear Low-E Glass</span>
                  </div>
                </div>
              ))}
          </div>
        </main>

        {/* Right Sidebar: 2D Floor Plan & 3D Interior Preview */}
        <aside className="w-full h-72 md:h-auto md:w-80 lg:w-96 bg-white border-t md:border-t-0 md:border-l border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shrink-0 shadow-xs overflow-y-auto">
          <div className="space-y-4">
            {/* Header with 2D & 3D Tabs */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {previewMode === "2d" ? (
                  <Layout className="h-4 w-4 text-[#003f7d]" />
                ) : (
                  <Box className="h-4 w-4 text-[#003f7d]" />
                )}
                <h3 className="text-sm font-bold text-slate-900">
                  {previewMode === "2d"
                    ? "2D Floor Plan"
                    : "Room Center 360° Video"}
                </h3>
              </div>

              {/* 2D / 3D Toggle Pills */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewMode("2d")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                    previewMode === "2d"
                      ? "bg-white text-[#003f7d] shadow-xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Layout className="h-3 w-3" />
                  <span>2D</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewMode("3d");
                    setIsPlaying360(true);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                    previewMode === "3d"
                      ? "bg-white text-[#003f7d] shadow-xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Box className="h-3 w-3" />
                  <span>3D</span>
                </button>
              </div>
            </div>

            {/* Preview Window: 2D Plan or 3D Visualizer */}
            {previewMode === "2d" ? (
              <div
                className="relative w-full overflow-hidden max-h-72 flex items-center justify-center"
                style={{
                  aspectRatio: project?.dimensions
                    ? `${(project.dimensions.widthInches || 168) + 6} / ${(project.dimensions.lengthInches || 144) + 6}`
                    : "4 / 3",
                }}
              >
                <MaterialsPlan2DPreview
                  project={project}
                  previewObjects={previewObjects}
                  palette={activePreviewPalette}
                />
              </div>
            ) : (
              <div
                className="relative aspect-4/3 w-full overflow-hidden"
                onWheel={(e) => {
                  e.stopPropagation();
                }}
              >
                {/* Play / Pause 360° Video Button */}
                <button
                  type="button"
                  onClick={() => setIsPlaying360((prev) => !prev)}
                  className="absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-white/95 hover:bg-white text-slate-800 text-[11px] font-bold px-3 py-1 rounded-full shadow-md border border-slate-200/80 cursor-pointer transition-all hover:scale-105 active:scale-95 select-none"
                  title={isPlaying360 ? "Pause" : "Play"}
                >
                  {isPlaying360 ? (
                    <>
                      <Pause className="w-3 h-3 text-[#003f7d] fill-[#003f7d]" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 text-[#003f7d] fill-[#003f7d]" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                {project ? (
                  <Viewer3D
                    dimensions={project.dimensions}
                    objects={previewObjects}
                    materials={activePreviewPalette}
                    openings={project.openings}
                    selectedObjectId={null}
                    onSelectObject={() => {}}
                    isPresentationMode={true}
                    autoRotate={isPlaying360}
                    showCeiling={false}
                    isActive={true}
                    initialCameraMode="inside"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs p-4 text-center">
                    <Box className="h-8 w-8 mb-2 text-slate-500 animate-pulse" />
                    <span>3D Interior View</span>
                  </div>
                )}
              </div>
            )}

            {/* Layout Materials Summary */}
            <div className="space-y-2 pt-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                Applied Materials:
              </span>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">
                    Cabinets ({cabinetCount}):
                  </span>
                  <span className="font-bold text-slate-800">
                    {currentCabinet.name}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Countertops:</span>
                  <span className="font-bold text-slate-800">
                    {currentCountertop.name}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">
                    Appliances ({applianceCount}):
                  </span>
                  <span className="font-bold text-slate-800">
                    Brushed Stainless
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Fixtures &amp; Sinks:</span>
                  <span className="font-bold text-slate-800">
                    Brass &amp; Porcelain
                  </span>
                </div>
                {openings.length > 0 && (
                  <div className="flex items-center justify-between py-2">
                    <span className="text-slate-500">
                      Openings ({openings.length}):
                    </span>
                    <span className="font-bold text-slate-800">
                      Timber &amp; Glass
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Flooring:</span>
                  <span className="font-bold text-slate-800">
                    {currentFloor.name}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Wall Paint:</span>
                  <span className="font-bold text-slate-800">
                    {currentWall.name}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

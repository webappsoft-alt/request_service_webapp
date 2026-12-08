"use client";

import React from "react";
import type { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";

// ============================================================================
// 1. FLOOR DESIGN PREVIEWS
// Renders the exact pattern/texture for every floor material preset
// ============================================================================
export interface FloorDesignPreviewProps {
  material: string;
  color?: string;
  className?: string;
}

export function FloorDesignPreview({
  material,
  color = "#D4B996",
  className = "w-full h-10 rounded-lg",
}: FloorDesignPreviewProps) {
  switch (material) {
    case "checkerboard":
      // Classic Parisian Black & White Checkerboard Tiles
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs`}
          title="French Checkered Marble Tiles"
        >
          <svg className="w-full h-full" viewBox="0 0 120 40" preserveAspectRatio="none">
            <defs>
              <pattern id="checkerPattern" width="20" height="20" patternUnits="userSpaceOnUse">
                {/* 2x2 checkered cell */}
                <rect x="0" y="0" width="10" height="10" fill="#18181b" />
                <rect x="10" y="0" width="10" height="10" fill="#f8fafc" />
                <rect x="0" y="10" width="10" height="10" fill="#f8fafc" />
                <rect x="10" y="10" width="10" height="10" fill="#18181b" />
                {/* Tile grout lines */}
                <path d="M 0 10 L 20 10 M 10 0 L 10 20" stroke="rgba(148,163,184,0.35)" strokeWidth="0.8" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#checkerPattern)" />
          </svg>
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-white/20 pointer-events-none" />
        </div>
      );

    case "slate_hex":
      // Architectural Charcoal Slate Hexagonal Honeycomb Tiles
      return (
        <div
          className={`${className} overflow-hidden border border-slate-400 relative shadow-2xs bg-[#242e3b]`}
          title="Charcoal Slate Hexagon Tiles"
        >
          <svg className="w-full h-full opacity-90" viewBox="0 0 140 40" preserveAspectRatio="none">
            <defs>
              <pattern id="slateHexPattern" width="28" height="16" patternUnits="userSpaceOnUse">
                {/* Row 1 hexagons */}
                <polygon
                  points="7,1 14,5 14,11 7,15 0,11 0,5"
                  fill="#334155"
                  stroke="#94a3b8"
                  strokeWidth="0.9"
                />
                <polygon
                  points="21,1 28,5 28,11 21,15 14,11 14,5"
                  fill="#1e293b"
                  stroke="#94a3b8"
                  strokeWidth="0.9"
                />
                {/* Row 2 interlocking */}
                <polygon
                  points="14,9 21,13 21,19 14,23 7,19 7,13"
                  fill="#2d3748"
                  stroke="#94a3b8"
                  strokeWidth="0.9"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#slateHexPattern)" />
          </svg>
          <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-transparent to-white/10 pointer-events-none" />
        </div>
      );

    case "herringbone":
      // French Chevron Herringbone Parquet Oak Floor
      return (
        <div
          className={`${className} overflow-hidden border border-amber-900/30 relative shadow-2xs bg-[#C8A97E]`}
          title="Herringbone Parquet Floor"
        >
          <svg className="w-full h-full" viewBox="0 0 120 40" preserveAspectRatio="none">
            <defs>
              <pattern id="herringbonePattern" width="30" height="20" patternUnits="userSpaceOnUse">
                {/* Angled interlocking parquet slats */}
                <path
                  d="M 0 10 L 15 0 L 30 10 L 15 20 Z"
                  fill="#d4b58a"
                  stroke="#7c5329"
                  strokeWidth="0.8"
                />
                <path
                  d="M 0 30 L 15 20 L 30 30 L 15 40 Z"
                  fill="#bc986c"
                  stroke="#7c5329"
                  strokeWidth="0.8"
                />
                <line x1="15" y1="0" x2="15" y2="20" stroke="#68421b" strokeWidth="0.9" />
                <line x1="0" y1="10" x2="15" y2="20" stroke="#68421b" strokeWidth="0.6" strokeDasharray="2,2" />
                <line x1="30" y1="10" x2="15" y2="20" stroke="#68421b" strokeWidth="0.6" strokeDasharray="2,2" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#herringbonePattern)" />
          </svg>
          <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-black/15 pointer-events-none" />
        </div>
      );

    case "hardwood_oak":
      // Natural Light Oak Planks with Grain Lines & Staggered Seams
      return (
        <div
          className={`${className} overflow-hidden border border-amber-800/20 relative shadow-2xs bg-[#D4B996]`}
          title="Natural Light Oak Planks"
        >
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `
                repeating-linear-gradient(
                  0deg,
                  rgba(92, 58, 33, 0.4) 0px,
                  rgba(92, 58, 33, 0.4) 1px,
                  transparent 1px,
                  transparent 10px
                ),
                repeating-linear-gradient(
                  90deg,
                  rgba(110, 70, 40, 0.25) 0px,
                  rgba(110, 70, 40, 0.25) 1px,
                  transparent 1px,
                  transparent 48px
                )
              `,
            }}
          >
            {/* Organic wood grain SVG overlay */}
            <svg className="w-full h-full opacity-40" viewBox="0 0 100 40" preserveAspectRatio="none">
              <path d="M 0 5 Q 30 7, 70 4 T 100 6" stroke="#5c3a21" strokeWidth="0.5" fill="none" />
              <path d="M 0 15 Q 40 13, 80 16 T 100 14" stroke="#5c3a21" strokeWidth="0.6" fill="none" />
              <path d="M 0 25 Q 25 27, 65 24 T 100 26" stroke="#5c3a21" strokeWidth="0.5" fill="none" />
              <path d="M 0 35 Q 50 33, 85 36 T 100 34" stroke="#5c3a21" strokeWidth="0.6" fill="none" />
            </svg>
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-amber-100/20 via-transparent to-amber-900/10 pointer-events-none" />
        </div>
      );

    case "walnut":
      // Rich American Walnut Wood Planks (Deep Chocolate & Espresso)
      return (
        <div
          className={`${className} overflow-hidden border border-amber-950/40 relative shadow-2xs bg-[#5C3A21]`}
          title="Rich American Walnut"
        >
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `
                repeating-linear-gradient(
                  0deg,
                  rgba(30, 16, 8, 0.6) 0px,
                  rgba(30, 16, 8, 0.6) 1.2px,
                  transparent 1.2px,
                  transparent 10px
                ),
                repeating-linear-gradient(
                  90deg,
                  rgba(24, 12, 6, 0.4) 0px,
                  rgba(24, 12, 6, 0.4) 1px,
                  transparent 1px,
                  transparent 54px
                )
              `,
            }}
          >
            <svg className="w-full h-full opacity-45" viewBox="0 0 100 40" preserveAspectRatio="none">
              <path d="M 0 6 Q 35 3, 75 8 T 100 5" stroke="#2a1609" strokeWidth="0.8" fill="none" />
              <path d="M 0 18 Q 45 22, 85 17 T 100 19" stroke="#3d210f" strokeWidth="0.7" fill="none" />
              <path d="M 0 32 Q 25 29, 60 34 T 100 31" stroke="#2a1609" strokeWidth="0.8" fill="none" />
            </svg>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/10 pointer-events-none" />
        </div>
      );

    case "marble_calacatta":
      // Calacatta Marble 24"x24" Tiles with Gold/Slate Veins
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-[#F5F4EF]`}
          title='Calacatta Marble 24" × 24"'
        >
          {/* Subtle large tile seam */}
          <div className="absolute inset-0 border-r border-slate-300/80 w-1/2" />
          <svg className="w-full h-full opacity-60" viewBox="0 0 120 40" preserveAspectRatio="none">
            <path
              d="M-10 8 Q 25 22, 55 12 T 90 28 T 130 18"
              stroke="#a18b68"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M 15 38 Q 40 18, 70 32 T 115 10"
              stroke="#94a3b8"
              strokeWidth="0.8"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M 45 2 Q 60 14, 85 8"
              stroke="#c5b597"
              strokeWidth="0.6"
              fill="none"
            />
          </svg>
          <div className="absolute inset-0 bg-radial from-white/60 via-transparent to-slate-200/40 pointer-events-none" />
        </div>
      );

    case "terrazzo":
      // Venetian Terrazzo Composite with Multi-color Chips
      return (
        <div
          className={`${className} overflow-hidden border border-stone-300 relative shadow-2xs bg-[#EDE8DF]`}
          title="Venetian Terrazzo"
        >
          <svg className="w-full h-full" viewBox="0 0 120 40">
            {/* Multi-colored crushed quartz/marble chips */}
            <polygon points="12,8 16,6 18,11 13,12" fill="#334155" />
            <polygon points="34,14 38,12 40,16 35,18" fill="#B86B53" />
            <polygon points="56,6 61,8 59,13 54,11" fill="#5C3A21" />
            <polygon points="78,16 83,14 85,19 80,21" fill="#D4AF37" />
            <polygon points="102,8 106,6 109,10 104,13" fill="#64748B" />
            <polygon points="22,28 26,26 28,31 23,33" fill="#94A3B8" />
            <polygon points="46,32 50,30 53,35 48,37" fill="#334155" />
            <polygon points="68,26 73,24 75,29 70,31" fill="#B86B53" />
            <polygon points="90,32 94,29 97,34 92,36" fill="#18181B" />
            <polygon points="112,24 116,22 118,27 113,29" fill="#D4AF37" />
            <circle cx="8" cy="22" r="1.5" fill="#475569" />
            <circle cx="28" cy="8" r="1.2" fill="#e2e8f0" />
            <circle cx="64" cy="18" r="1.6" fill="#FFFFFF" />
            <circle cx="86" cy="10" r="1.4" fill="#B86B53" />
            <circle cx="106" cy="36" r="1.3" fill="#334155" />
          </svg>
          <div className="absolute inset-0 bg-gradient-to-t from-stone-300/20 via-transparent to-white/30 pointer-events-none" />
        </div>
      );

    case "polished_concrete":
      // Industrial Modern Polished Concrete with Expansion Joint
      return (
        <div
          className={`${className} overflow-hidden border border-slate-400/50 relative shadow-2xs bg-[#94A3B8]`}
          title="Modern Polished Concrete"
        >
          {/* 4-quadrant joint seam */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-full h-[1px] bg-slate-700/40" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-full w-[1px] bg-slate-700/40" />
          </div>
          <div className="absolute inset-0 bg-radial from-white/35 via-transparent to-slate-800/20 pointer-events-none" />
        </div>
      );

    default:
      // Fallback solid / tinted floor with subtle plank texture
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs`}
          style={{ backgroundColor: color }}
        >
          <div
            className="w-full h-full opacity-20"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, #000 0px, #000 1px, transparent 1px, transparent 10px)",
            }}
          />
        </div>
      );
  }
}

// ============================================================================
// 2. CABINET DOOR STYLE PREVIEWS
// Renders the exact 3D profile of the cabinet door (Shaker, Slab, Fluted, etc.)
// ============================================================================
export interface CabinetDoorPreviewProps {
  style: "shaker" | "slab" | "fluted" | "glass_inset" | "raised_panel" | "handleless" | string;
  finishColor?: string;
  className?: string;
  showHandle?: boolean;
}

export function CabinetDoorPreview({
  style = "shaker",
  finishColor = "#FFFFFF",
  className = "w-full h-16 rounded-lg",
  showHandle = true,
}: CabinetDoorPreviewProps) {
  // Determine if finish is light or dark for contrast
  const isDark =
    finishColor.toLowerCase() === "#18181b" ||
    finishColor.toLowerCase() === "#16253b" ||
    finishColor.toLowerCase() === "#334155" ||
    finishColor.toLowerCase() === "#2e4438" ||
    finishColor.toLowerCase() === "#003f7d";

  const handleColor = isDark ? "#E2E8F0" : "#D4AF37"; // Polished gold or chrome handle

  switch (style) {
    case "shaker":
      // Recessed center panel with clean rails and stiles
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs flex items-center justify-center p-1.5`}
          style={{ backgroundColor: finishColor }}
          title="Classic Shaker Door"
        >
          {/* Outer Stile & Rail Frame */}
          <div className="w-full h-full rounded border-2 border-black/10 relative shadow-inner flex items-center justify-center bg-black/5">
            {/* Recessed Center Panel with subtle inner shadow */}
            <div
              className="w-[82%] h-[78%] rounded-sm shadow-inner relative flex items-center justify-end pr-1"
              style={{ backgroundColor: finishColor }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-black/10 via-transparent to-white/10 pointer-events-none rounded-sm" />
              {showHandle && (
                <div
                  className="w-1 h-6 rounded-full shadow-xs"
                  style={{ backgroundColor: handleColor }}
                />
              )}
            </div>
          </div>
        </div>
      );

    case "slab":
      // Ultra-modern flat flush front with sleek edge tab pull
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1 flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
          title="Modern Slab Door"
        >
          <div className="w-full h-full rounded relative shadow-2xs overflow-hidden flex items-start justify-end p-1.5">
            {/* Subtle vertical texture */}
            <div className="absolute inset-0 bg-gradient-to-r from-white/15 via-transparent to-black/10 pointer-events-none" />
            {showHandle && (
              <div
                className="w-1.5 h-4 rounded-b-sm shadow-xs border-t border-black/20"
                style={{ backgroundColor: handleColor }}
              />
            )}
          </div>
        </div>
      );

    case "fluted":
      // 3D vertical reeded slats along front
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1 flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
          title="Fluted / Reeded Slats"
        >
          <div className="w-full h-full rounded relative overflow-hidden flex items-center justify-center">
            {/* Vertical Fluted Slats Simulation */}
            <div
              className="w-full h-full"
              style={{
                backgroundImage: `repeating-linear-gradient(
                  90deg,
                  rgba(255,255,255,0.3) 0px,
                  rgba(255,255,255,0.3) 3px,
                  rgba(0,0,0,0.2) 3px,
                  rgba(0,0,0,0.2) 6px
                )`,
              }}
            />
            {showHandle && (
              <div
                className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-full shadow-md z-10"
                style={{ backgroundColor: handleColor }}
              />
            )}
          </div>
        </div>
      );

    case "glass_inset":
      // Clear glass insert with architectural cross mullions
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1.5 flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
          title="Glass Front with Mullions"
        >
          <div className="w-full h-full rounded border-2 border-black/10 relative overflow-hidden bg-sky-50/60 shadow-inner flex items-center justify-center">
            {/* Glass Interior Shelf Shadow */}
            <div className="absolute w-full h-[1px] bg-slate-300 top-1/2 -translate-y-1/2" />
            {/* Cross Mullions */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-full h-1" style={{ backgroundColor: finishColor }} />
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-full w-1" style={{ backgroundColor: finishColor }} />
            </div>
            {/* Glass Glare Sheen Bar */}
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
            {showHandle && (
              <div
                className="absolute right-1 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full shadow-xs z-10"
                style={{ backgroundColor: handleColor }}
              />
            )}
          </div>
        </div>
      );

    case "raised_panel":
      // Traditional profile with beveled center pillow
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1.5 flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
          title="Raised Panel Door"
        >
          <div className="w-full h-full rounded border-2 border-black/15 relative p-1 shadow-inner flex items-center justify-center bg-black/5">
            {/* Raised Center Pillow */}
            <div
              className="w-full h-full rounded-sm border border-black/20 shadow-md relative flex items-center justify-end pr-1"
              style={{ backgroundColor: finishColor }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-black/20 pointer-events-none rounded-sm" />
              {showHandle && (
                <div
                  className="w-1.5 h-5 rounded-full shadow-sm"
                  style={{ backgroundColor: handleColor }}
                />
              )}
            </div>
          </div>
        </div>
      );

    case "slim_shaker":
      // American Slim Shaker / Micro-Shaker with ultra-narrow 0.85" picture frame
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs flex items-center justify-center p-1`}
          style={{ backgroundColor: finishColor }}
          title="American Slim Shaker Door"
        >
          <div className="w-full h-full rounded border border-black/20 relative shadow-inner flex items-center justify-center bg-black/5">
            <div
              className="w-[92%] h-[88%] rounded-xs shadow-inner relative flex items-center justify-end pr-1"
              style={{ backgroundColor: finishColor }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-black/5 via-transparent to-white/10 pointer-events-none rounded-xs" />
              {showHandle && (
                <div
                  className="w-0.5 h-6 rounded-full shadow-xs"
                  style={{ backgroundColor: handleColor }}
                />
              )}
            </div>
          </div>
        </div>
      );

    case "beaded_shaker":
      // American Inset Beaded Shaker with 1/4" rounded bead moulding along inside frame
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs flex items-center justify-center p-1.5`}
          style={{ backgroundColor: finishColor }}
          title="American Beaded Inset Shaker"
        >
          <div className="w-full h-full rounded border-2 border-black/15 relative shadow-inner flex items-center justify-center bg-black/5">
            {/* Ovolo Bead Moulding Line */}
            <div className="w-[86%] h-[82%] rounded-xs border border-black/30 shadow-xs relative flex items-center justify-center p-0.5 bg-black/10">
              <div
                className="w-full h-full rounded-xs shadow-inner relative flex items-center justify-end pr-1"
                style={{ backgroundColor: finishColor }}
              >
                {showHandle && (
                  <div
                    className="w-1 h-6 rounded-full shadow-xs"
                    style={{ backgroundColor: handleColor }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      );

    case "beadboard":
      // American Cottage Beadboard (vertical tongue-and-groove v-groove planking)
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs flex items-center justify-center p-1.5`}
          style={{ backgroundColor: finishColor }}
          title="Cottage Beadboard Door"
        >
          <div className="w-full h-full rounded border-2 border-black/15 relative shadow-inner flex items-center justify-center bg-black/5">
            <div
              className="w-[82%] h-[80%] rounded-xs shadow-inner relative overflow-hidden flex items-center justify-end pr-1"
              style={{ backgroundColor: finishColor }}
            >
              {/* Vertical Tongue-and-Groove V-groove simulation */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `repeating-linear-gradient(
                    90deg,
                    rgba(0,0,0,0.18) 0px,
                    rgba(0,0,0,0.18) 1px,
                    transparent 1px,
                    transparent 6px
                  )`,
                }}
              />
              {showHandle && (
                <div
                  className="w-1 h-6 rounded-full shadow-xs z-10"
                  style={{ backgroundColor: handleColor }}
                />
              )}
            </div>
          </div>
        </div>
      );

    case "cathedral_arch":
      // Traditional American Cathedral Arch Door with arched upper rail
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1.5 flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
          title="Traditional Cathedral Arch Door"
        >
          <div className="w-full h-full rounded-t-xl rounded-b border-2 border-black/15 relative p-1 shadow-inner flex flex-col items-center justify-center bg-black/5">
            <div
              className="w-full h-full rounded-t-lg rounded-b-xs border border-black/20 shadow-md relative flex items-center justify-end pr-1"
              style={{ backgroundColor: finishColor }}
            >
              <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-black/20 pointer-events-none rounded-t-lg" />
              {showHandle && (
                <div
                  className="w-1.5 h-5 rounded-full shadow-sm"
                  style={{ backgroundColor: handleColor }}
                />
              )}
            </div>
          </div>
        </div>
      );

    case "louvered":
      // American Plantation Louvered Door (angled horizontal wooden louvers)
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1.5 flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
          title="Plantation Louvered Door"
        >
          <div className="w-full h-full rounded border-2 border-black/15 relative shadow-inner flex flex-col items-center justify-between p-1 bg-black/5">
            <div
              className="w-full flex-1 rounded-xs relative overflow-hidden border border-black/20"
              style={{
                backgroundColor: finishColor,
                backgroundImage: `repeating-linear-gradient(
                  0deg,
                  rgba(0,0,0,0.25) 0px,
                  rgba(0,0,0,0.25) 1.5px,
                  rgba(255,255,255,0.2) 1.5px,
                  transparent 4px
                )`,
              }}
            />
            {showHandle && (
              <div
                className="absolute right-2 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full shadow-xs z-10"
                style={{ backgroundColor: handleColor }}
              />
            )}
          </div>
        </div>
      );

    case "craftsman_slab":
      // American Craftsman Solid Slab with chamfered perimeter edge
      return (
        <div
          className={`${className} relative overflow-hidden border-2 border-black/20 shadow-xs p-1 flex items-center justify-end pr-2`}
          style={{ backgroundColor: finishColor }}
          title="Craftsman Solid Slab"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-black/15 pointer-events-none" />
          <div className="absolute inset-0.5 border border-black/10 rounded-xs pointer-events-none" />
          {showHandle && (
            <div
              className="w-1.5 h-6 rounded-sm shadow-sm z-10"
              style={{ backgroundColor: handleColor }}
            />
          )}
        </div>
      );

    case "handleless":
      // Modern J-Pull top channel groove (shadowline)
      return (
        <div
          className={`${className} relative overflow-hidden border border-black/15 shadow-2xs p-1 flex flex-col`}
          style={{ backgroundColor: finishColor }}
          title="Handleless J-Pull"
        >
          {/* Top J-Pull Channel / Shadow Groove */}
          <div className="w-full h-2 rounded-t bg-slate-900/80 shadow-inner mb-0.5" />
          <div className="flex-1 rounded-b relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/5" />
          </div>
        </div>
      );

    default:
      return (
        <div
          className={`${className} border border-slate-300 rounded-lg shadow-2xs flex items-center justify-center`}
          style={{ backgroundColor: finishColor }}
        >
          <span className="text-[10px] text-slate-500 font-bold uppercase">{style}</span>
        </div>
      );
  }
}

// ============================================================================
// 3. ARCHITECTURAL ROOM DOOR PREVIEWS
// Renders high-fidelity architectural previews matching 3D Three.js geometry exactly
// ============================================================================
export interface RoomDoorPreviewProps {
  doorType?: "shaker" | "french" | "six_panel" | "modern_slat" | "patio_slider" | string;
  style?: string;
  width?: number;
  height?: number;
  className?: string;
  borderless?: boolean;
}

export function RoomDoorPreview({
  doorType = "shaker",
  style,
  width = 36,
  height = 84,
  className = "w-full h-32 rounded-lg",
  borderless = false,
}: RoomDoorPreviewProps) {
  const activeType = style || doorType;

  // Common wrapper styling for architectural wall presentation
  const containerClass = `${className} relative overflow-hidden ${
    borderless
      ? "bg-transparent border-0 shadow-none p-0"
      : "bg-gradient-to-b from-slate-100 to-slate-200 border border-slate-300 shadow-2xs p-2"
  } flex items-center justify-center select-none`;

  switch (activeType) {
    case "french":
    case "french_door":
      // American French Divided Glass Double Doors (10-Lite / 15-Lite)
      return (
        <div className={containerClass} title={`${width}" French Double Glass Door`}>
          <div className="h-full w-28 border-[3px] border-[#8B5A2B] bg-[#B48148] p-0.5 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex gap-0.5">
              {/* Left Leaf */}
              <div className="flex-1 h-full border border-[#78350F] bg-[#C89D66] p-0.5 flex flex-col justify-between relative shadow-xs">
                {/* 10-Lite Glass Grid (2 cols x 5 rows) */}
                <div className="w-full flex-1 grid grid-cols-2 grid-rows-5 gap-[1px] bg-[#8B5A2B] border border-[#78350F] p-[1px] shadow-inner relative overflow-hidden">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="bg-sky-100/70 relative">
                      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
                    </div>
                  ))}
                </div>
                {/* Kick rail */}
                <div className="w-full h-2.5 bg-[#B48148] border-t border-[#78350F] mt-0.5" />
                {/* Brass Lever Handle */}
                <div className="absolute right-0.5 top-[52%] -translate-y-1/2 flex items-center z-20">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs" />
                  <div className="w-2.5 h-0.5 bg-amber-400 rounded-r-xs shadow-xs" />
                </div>
              </div>
              {/* Right Leaf */}
              <div className="flex-1 h-full border border-[#78350F] bg-[#C89D66] p-0.5 flex flex-col justify-between relative shadow-xs">
                {/* 10-Lite Glass Grid (2 cols x 5 rows) */}
                <div className="w-full flex-1 grid grid-cols-2 grid-rows-5 gap-[1px] bg-[#8B5A2B] border border-[#78350F] p-[1px] shadow-inner relative overflow-hidden">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="bg-sky-100/70 relative">
                      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
                    </div>
                  ))}
                </div>
                {/* Kick rail */}
                <div className="w-full h-2.5 bg-[#B48148] border-t border-[#78350F] mt-0.5" />
                {/* Brass Lever Handle */}
                <div className="absolute left-0.5 top-[52%] -translate-y-1/2 flex items-center flex-row-reverse z-20">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs" />
                  <div className="w-2.5 h-0.5 bg-amber-400 rounded-l-xs shadow-xs" />
                </div>
              </div>
            </div>
            {/* Dark floor threshold sill */}
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "glass_pivot":
      // Luxury Steel Glass Pivot Door with Full-Height Bar Pull
      return (
        <div className={containerClass} title={`${width}" Steel Glass Pivot Door`}>
          <div className="h-full w-18 border-[3px] border-slate-900 bg-slate-900 p-0.5 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 border border-slate-800 bg-slate-950 p-1 flex flex-col justify-between relative shadow-inner overflow-hidden">
              {/* Floor-to-ceiling glass */}
              <div className="w-full flex-1 bg-gradient-to-tr from-sky-200/50 via-sky-100/70 to-white/60 relative border border-slate-800 shadow-inner overflow-hidden">
                <div className="absolute -inset-full bg-gradient-to-tr from-transparent via-white/50 to-transparent rotate-12 pointer-events-none" />
                {/* Pivot axis indicator */}
                <div className="absolute left-1.5 top-0 bottom-0 w-[1px] bg-slate-700/50" />
                {/* Full-height vertical matte black steel pull bar */}
                <div className="absolute right-2 top-2 bottom-2 w-1 bg-slate-900 border border-slate-700 rounded-full shadow-md flex flex-col justify-between py-2 items-center z-20">
                  <div className="w-1.5 h-0.5 bg-slate-700" />
                  <div className="w-1.5 h-0.5 bg-slate-700" />
                </div>
              </div>
              {/* Bottom kick rail */}
              <div className="w-full h-2 bg-slate-900 mt-0.5 border-t border-slate-800" />
            </div>
            <div className="w-full h-1 bg-slate-950 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "six_panel":
      // American Colonial 6-Panel Interior Door
      return (
        <div className={containerClass} title={`${width}" Colonial 6-Panel Door`}>
          <div className="h-full w-18 border-[3px] border-slate-300 bg-white p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 bg-white p-1 grid grid-cols-2 grid-rows-6 gap-1 relative shadow-inner">
              {/* Top Row: 2 Small Panels (Rows 1-2) */}
              <div className="row-span-1 rounded-2xs border border-slate-300/80 bg-slate-100/80 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>
              <div className="row-span-1 rounded-2xs border border-slate-300/80 bg-slate-100/80 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>

              {/* Middle Row: 2 Tall Panels (Rows 2-4) */}
              <div className="row-span-3 rounded-2xs border border-slate-300/80 bg-slate-100/80 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>
              <div className="row-span-3 rounded-2xs border border-slate-300/80 bg-slate-100/80 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>

              {/* Bottom Row: 2 Medium Panels (Rows 5-6) */}
              <div className="row-span-2 rounded-2xs border border-slate-300/80 bg-slate-100/80 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>
              <div className="row-span-2 rounded-2xs border border-slate-300/80 bg-slate-100/80 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>

              {/* Polished Brass Rosette + Lever */}
              <div className="absolute right-0.5 top-[52%] -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs" />
                <div className="w-3 h-0.5 bg-amber-400 rounded-r-xs shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "shaker_2panel":
    case "shaker":
      // American 2-Panel Shaker Door
      return (
        <div className={containerClass} title={`${width}" American 2-Panel Shaker Door`}>
          <div className="h-full w-18 border-[3px] border-slate-300 bg-white p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex flex-col gap-1.5 p-0.5 relative">
              {/* Upper Recessed Panel (54%) */}
              <div className="h-[54%] rounded-2xs border-2 border-slate-200 bg-slate-100/90 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>
              {/* Lower Recessed Panel (38%) */}
              <div className="h-[38%] rounded-2xs border-2 border-slate-200 bg-slate-100/90 shadow-inner p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              </div>
              {/* Brass Lever Handle at 36" height */}
              <div className="absolute right-0.5 top-[54%] -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs" />
                <div className="w-3 h-0.5 bg-amber-400 rounded-r-xs shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "craftsman_3panel":
      // American Craftsman 3-Panel Horizontal Door
      return (
        <div className={containerClass} title={`${width}" Craftsman 3-Panel Door`}>
          <div className="h-full w-18 border-[3px] border-[#8B5A2B] bg-[#FAF6F0] p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex flex-col gap-1 p-0.5 relative">
              {/* 3 Stacked Horizontal Recessed Panels */}
              <div className="flex-1 rounded-2xs border-2 border-[#8B5A2B]/40 bg-[#EDE3D2] shadow-inner" />
              <div className="flex-1 rounded-2xs border-2 border-[#8B5A2B]/40 bg-[#EDE3D2] shadow-inner" />
              <div className="flex-1 rounded-2xs border-2 border-[#8B5A2B]/40 bg-[#EDE3D2] shadow-inner" />
              {/* Oil Rubbed Bronze / Brass Lever */}
              <div className="absolute right-0.5 top-[52%] -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-600 border border-amber-800 shadow-xs" />
                <div className="w-3 h-0.5 bg-amber-500 rounded-r-xs shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "farmhouse_5panel":
      // Modern Farmhouse 5-Panel Horizontal Door
      return (
        <div className={containerClass} title={`${width}" Farmhouse 5-Panel Door`}>
          <div className="h-full w-18 border-[3px] border-slate-300 bg-white p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex flex-col gap-0.5 p-0.5 relative">
              {/* 5 Equal Horizontal Panels */}
              <div className="flex-1 rounded-2xs border border-slate-300 bg-slate-100 shadow-inner" />
              <div className="flex-1 rounded-2xs border border-slate-300 bg-slate-100 shadow-inner" />
              <div className="flex-1 rounded-2xs border border-slate-300 bg-slate-100 shadow-inner" />
              <div className="flex-1 rounded-2xs border border-slate-300 bg-slate-100 shadow-inner" />
              <div className="flex-1 rounded-2xs border border-slate-300 bg-slate-100 shadow-inner" />
              {/* Matte Black Lever */}
              <div className="absolute right-0.5 top-[52%] -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 rounded-full bg-slate-900 border border-slate-700 shadow-xs" />
                <div className="w-3 h-0.5 bg-slate-800 rounded-r-xs shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "prairie_single":
      // American Prairie Single Glass French Door
      return (
        <div className={containerClass} title={`${width}" Prairie Single Glass Door`}>
          <div className="h-full w-18 border-[3px] border-slate-300 bg-white p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 border-2 border-slate-200 bg-sky-100/60 p-1 relative shadow-inner overflow-hidden">
              {/* Prairie corner-divided muntin perimeter grid */}
              <div className="absolute inset-1.5 border border-slate-400/90 pointer-events-none" />
              {/* Glass sheen */}
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/50 to-transparent pointer-events-none" />
              {/* Brass Lever */}
              <div className="absolute right-0.5 top-[52%] -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs" />
                <div className="w-3 h-0.5 bg-amber-400 rounded-r-xs shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "barn_door":
      // Farmhouse X-Brace Sliding Barn Door with Top Black Track
      return (
        <div className={containerClass} title={`${width}" Farmhouse X-Brace Barn Door`}>
          {/* Top Iron Roller Track */}
          <div className="w-full h-1 bg-slate-900 absolute top-2 inset-x-0 z-20 flex justify-center">
            <div className="w-20 h-1 bg-slate-900 relative">
              <div className="absolute -left-1 -top-1 w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center">
                <div className="w-1 h-1 rounded-full bg-slate-950" />
              </div>
              <div className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center">
                <div className="w-1 h-1 rounded-full bg-slate-950" />
              </div>
            </div>
          </div>
          {/* Timber Plank Door with X-Brace */}
          <div className="h-[84%] w-18 border-2 border-[#8B5A2B] bg-[#D4A373] p-0.5 rounded-xs shadow-lg flex flex-col justify-between relative mt-2 z-10 overflow-hidden">
            {/* Vertical Wood Planks texture */}
            <div
              className="absolute inset-0 pointer-events-none opacity-40"
              style={{
                backgroundImage: "repeating-linear-gradient(90deg, #78350f 0px, #78350f 1px, transparent 1px, transparent 6px)",
              }}
            />
            {/* Top Batten */}
            <div className="w-full h-2 bg-[#8B5A2B] border-b border-[#78350F] relative z-10" />
            {/* Mid Batten */}
            <div className="w-full h-2 bg-[#8B5A2B] border-y border-[#78350F] relative z-10" />
            {/* Full X-Brace Diagonals */}
            <div className="absolute inset-x-0 top-2 bottom-2 pointer-events-none z-10">
              <div className="absolute inset-x-0 top-0 h-[48%] border-t border-b border-transparent">
                <div className="w-full h-[2px] bg-[#8B5A2B] rotate-45 origin-top-left absolute top-0" />
                <div className="w-full h-[2px] bg-[#8B5A2B] -rotate-45 origin-top-right absolute top-0" />
              </div>
              <div className="absolute inset-x-0 bottom-0 h-[48%] border-t border-b border-transparent">
                <div className="w-full h-[2px] bg-[#8B5A2B] rotate-45 origin-bottom-left absolute bottom-0" />
                <div className="w-full h-[2px] bg-[#8B5A2B] -rotate-45 origin-bottom-right absolute bottom-0" />
              </div>
            </div>
            {/* Bottom Batten */}
            <div className="w-full h-2 bg-[#8B5A2B] border-t border-[#78350F] relative z-10" />
            {/* Black Flush Pull */}
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-5 bg-slate-900 rounded-xs z-20 shadow-sm" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "barn_kbrace":
      // Farmhouse K-Brace Sliding Barn Door
      return (
        <div className={containerClass} title={`${width}" Farmhouse K-Brace Barn Door`}>
          {/* Top Iron Roller Track */}
          <div className="w-full h-1 bg-slate-900 absolute top-2 inset-x-0 z-20 flex justify-center">
            <div className="w-20 h-1 bg-slate-900 relative">
              <div className="absolute -left-1 -top-1 w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-600" />
              <div className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-600" />
            </div>
          </div>
          {/* Timber Plank Door with K-Brace */}
          <div className="h-[84%] w-18 border-2 border-[#8B5A2B] bg-[#D4A373] p-0.5 rounded-xs shadow-lg flex flex-col justify-between relative mt-2 z-10 overflow-hidden">
            <div className="w-full h-2 bg-[#8B5A2B] border-b border-[#78350F] relative z-10" />
            <div className="w-full h-2 bg-[#8B5A2B] border-y border-[#78350F] relative z-10" />
            <div className="w-full h-2 bg-[#8B5A2B] border-t border-[#78350F] relative z-10" />
            {/* K-Brace Diagonals */}
            <div className="absolute right-1 top-2 bottom-1/2 w-3/4 border-b-2 border-[#8B5A2B] -rotate-45 origin-bottom-right z-10" />
            <div className="absolute right-1 top-1/2 bottom-2 w-3/4 border-t-2 border-[#8B5A2B] rotate-45 origin-top-right z-10" />
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 bg-slate-900 rounded-xs z-20 shadow-sm" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "double_barn":
      // Dual Biparting Sliding Barn Doors
      return (
        <div className={containerClass} title={`${width}" Dual Biparting Barn Doors`}>
          {/* Extended Continuous Iron Track */}
          <div className="w-full h-1 bg-slate-900 absolute top-2 inset-x-0 z-20 flex justify-around">
            <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-600 -top-0.5 relative" />
            <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-600 -top-0.5 relative" />
            <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-600 -top-0.5 relative" />
            <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-600 -top-0.5 relative" />
          </div>
          <div className="h-[84%] w-28 flex gap-1 mt-2 z-10">
            {/* Left Leaf */}
            <div className="flex-1 h-full border-2 border-[#8B5A2B] bg-[#D4A373] p-0.5 rounded-xs shadow-md flex flex-col justify-between relative overflow-hidden">
              <div className="w-full h-1.5 bg-[#8B5A2B] relative z-10" />
              <div className="w-full h-1.5 bg-[#8B5A2B] relative z-10" />
              <div className="w-full h-1.5 bg-[#8B5A2B] relative z-10" />
              <div className="absolute right-0.5 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-slate-900 z-20 rounded-xs" />
            </div>
            {/* Right Leaf */}
            <div className="flex-1 h-full border-2 border-[#8B5A2B] bg-[#D4A373] p-0.5 rounded-xs shadow-md flex flex-col justify-between relative overflow-hidden">
              <div className="w-full h-1.5 bg-[#8B5A2B] relative z-10" />
              <div className="w-full h-1.5 bg-[#8B5A2B] relative z-10" />
              <div className="w-full h-1.5 bg-[#8B5A2B] relative z-10" />
              <div className="absolute left-0.5 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-slate-900 z-20 rounded-xs" />
            </div>
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "dutch_door":
      // American Country Dutch Split Half-Door with Center Shelf
      return (
        <div className={containerClass} title={`${width}" American Country Dutch Door`}>
          <div className="h-full w-18 border-[3px] border-slate-300 bg-white p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            {/* Upper Leaf (4-Lite Glass) */}
            <div className="h-[46%] rounded-2xs border border-slate-300 bg-sky-100/60 p-0.5 grid grid-cols-2 grid-rows-2 gap-0.5 relative shadow-inner">
              <div className="bg-white/80 border border-slate-200" />
              <div className="bg-white/80 border border-slate-200" />
              <div className="bg-white/80 border border-slate-200" />
              <div className="bg-white/80 border border-slate-200" />
              {/* Upper Brass Latch */}
              <div className="absolute right-0.5 bottom-0.5 w-1 h-1 rounded-full bg-amber-500 shadow-xs z-10" />
            </div>

            {/* Projecting 3D Wood Center Shelf Ledge */}
            <div className="w-full h-1.5 bg-[#78350F] rounded-xs shadow-md my-0.5 z-20 border-b border-amber-950 flex items-center justify-center">
              <div className="w-full h-[1px] bg-amber-600/50" />
            </div>

            {/* Lower Leaf (Solid Recessed Shaker Panel) */}
            <div className="h-[46%] rounded-2xs border-2 border-slate-200 bg-slate-100 p-0.5 flex items-center justify-center relative shadow-inner">
              <div className="w-full h-full bg-white rounded-2xs shadow-xs" />
              {/* Lower Brass Latch */}
              <div className="absolute right-0.5 top-1 w-1 h-1 rounded-full bg-amber-500 shadow-xs z-10" />
            </div>

            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "plantation_pantry":
      // Louvered Plantation Double Pantry Door
      return (
        <div className={containerClass} title={`${width}" Plantation Louvered Double Door`}>
          <div className="h-full w-26 border-[3px] border-slate-300 bg-white p-0.5 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex gap-0.5">
              {/* Left Louvered Leaf */}
              <div className="flex-1 h-full border border-slate-300 bg-slate-50 p-0.5 flex flex-col justify-between relative shadow-xs overflow-hidden">
                <div
                  className="w-full flex-1 rounded-2xs"
                  style={{
                    backgroundImage: "repeating-linear-gradient(0deg, #94a3b8 0px, #94a3b8 1px, #f8fafc 1px, #f8fafc 4px)",
                  }}
                />
                <div className="absolute right-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs z-10" />
              </div>
              {/* Right Louvered Leaf */}
              <div className="flex-1 h-full border border-slate-300 bg-slate-50 p-0.5 flex flex-col justify-between relative shadow-xs overflow-hidden">
                <div
                  className="w-full flex-1 rounded-2xs"
                  style={{
                    backgroundImage: "repeating-linear-gradient(0deg, #94a3b8 0px, #94a3b8 1px, #f8fafc 1px, #f8fafc 4px)",
                  }}
                />
                <div className="absolute left-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-amber-500 border border-amber-700 shadow-xs z-10" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "craftsman_dentil":
      // American Craftsman Door with Dentil Shelf & 3-Lite Glass
      return (
        <div className={containerClass} title={`${width}" Craftsman Dentil Shelf Door`}>
          <div className="h-full w-18 border-[3px] border-[#8B5A2B] bg-[#FAF6F0] p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            {/* Upper 3-Lite Glass Window */}
            <div className="h-[36%] border border-[#8B5A2B]/40 rounded-2xs bg-sky-100/60 grid grid-cols-3 gap-0.5 p-0.5 shadow-inner">
              <div className="border border-[#8B5A2B]/30 bg-white/70" />
              <div className="border border-[#8B5A2B]/30 bg-white/70" />
              <div className="border border-[#8B5A2B]/30 bg-white/70" />
            </div>

            {/* Projecting Dentil Shelf with Tooth Blocks */}
            <div className="w-full h-2 bg-[#8B5A2B] rounded-xs shadow-md my-0.5 flex justify-around items-end px-0.5 pb-0.5 z-20">
              <div className="w-0.5 h-1 bg-[#EDE3D2]" />
              <div className="w-0.5 h-1 bg-[#EDE3D2]" />
              <div className="w-0.5 h-1 bg-[#EDE3D2]" />
              <div className="w-0.5 h-1 bg-[#EDE3D2]" />
              <div className="w-0.5 h-1 bg-[#EDE3D2]" />
            </div>

            {/* Lower 2 Vertical Recessed Panels */}
            <div className="h-[52%] flex gap-1">
              <div className="flex-1 rounded-2xs border-2 border-[#8B5A2B]/40 bg-[#EDE3D2] shadow-inner" />
              <div className="flex-1 rounded-2xs border-2 border-[#8B5A2B]/40 bg-[#EDE3D2] shadow-inner" />
            </div>

            {/* Brass Lever Handle */}
            <div className="absolute right-0.5 top-[58%] -translate-y-1/2 flex items-center z-20">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-600 border border-amber-800 shadow-xs" />
              <div className="w-3 h-0.5 bg-amber-500 rounded-r-xs shadow-xs" />
            </div>

            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "pocket_door":
      // Concealed Sliding Pocket Door
      return (
        <div className={containerClass} title={`${width}" Concealed Pocket Door`}>
          <div className="h-full w-22 border-[3px] border-slate-300 bg-slate-200 p-0.5 rounded-t-xs shadow-md flex items-center justify-between relative z-10 overflow-hidden">
            {/* Wall Pocket Cutaway Cavity */}
            <div className="w-5 h-full bg-slate-400 border-r-2 border-slate-500 shadow-inner flex items-center justify-center">
              <div className="w-1.5 h-3/4 bg-slate-600 rounded-xs" />
            </div>
            {/* Door Leaf Sliding Out */}
            <div className="flex-1 h-full bg-white border border-slate-300 rounded-xs p-1 flex flex-col justify-between shadow-md relative">
              <div className="w-full h-[45%] border border-slate-200 bg-slate-50 rounded-2xs shadow-inner" />
              <div className="w-full h-[45%] border border-slate-200 bg-slate-50 rounded-2xs shadow-inner" />
              {/* Recessed Flush Pocket Pull Cup */}
              <div className="absolute right-1 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full bg-amber-500 border border-amber-700 shadow-inner z-20" />
            </div>
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "patio_slider":
    case "sliding_door":
      // Panoramic Patio Slider Door
      return (
        <div className={containerClass} title={`${width}" Patio Slider Door`}>
          <div className="h-full w-28 border-[3px] border-slate-800 bg-slate-900 p-0.5 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex gap-0.5 relative overflow-hidden">
              {/* Fixed Left Pane */}
              <div className="flex-1 h-full border border-slate-700 bg-sky-200/50 p-1 relative shadow-inner">
                <div className="w-full h-full border border-sky-300/40 relative">
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
                </div>
              </div>
              {/* Sliding Right Pane */}
              <div className="flex-1 h-full border-2 border-slate-400 bg-sky-200/80 p-1 relative shadow-lg">
                <div className="w-full h-full border border-sky-300/60 relative">
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/50 to-transparent pointer-events-none" />
                  {/* Vertical Steel Pull Bar */}
                  <div className="absolute left-1 top-3 bottom-3 w-1 bg-slate-200 rounded-full shadow-md z-20" />
                </div>
              </div>
            </div>
            <div className="w-full h-1 bg-slate-950 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "arch_door":
      // Spanish Colonial Curved Arched Door
      return (
        <div className={containerClass} title={`${width}" Spanish Colonial Arched Door`}>
          <div className="h-full w-18 border-[3px] border-[#8B5A2B] bg-[#FAF5EE] rounded-t-full p-1 shadow-md flex flex-col items-center justify-between relative z-10">
            <div className="w-full flex-1 rounded-t-full border border-[#8B5A2B]/40 bg-[#D4A373] p-1 flex flex-col items-center justify-between relative shadow-inner overflow-hidden">
              {/* Upper Arched Panel */}
              <div className="w-full h-10 border border-[#8B5A2B]/60 rounded-t-full bg-[#FAF5EE]/90 shadow-sm" />
              {/* Lower Panel */}
              <div className="w-full h-8 border border-[#8B5A2B]/60 rounded-xs bg-[#FAF5EE]/90 shadow-sm" />
              {/* Wrought Iron Clavos & Hanging Ring Pull */}
              <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 bg-slate-900 rounded-xs shadow-xs" />
                <div className="w-2.5 h-2.5 rounded-full border-2 border-slate-900 bg-transparent shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    case "modern_slat":
      // Contemporary Horizontal Slat Oak Entry Door
      return (
        <div className={containerClass} title={`${width}" Modern Slat Oak Entry Door`}>
          <div className="h-full w-18 border-[3px] border-[#8B5A2B] bg-[#C89D66] p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div
              className="w-full flex-1 border border-slate-900/60 rounded-2xs relative shadow-inner overflow-hidden"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(0deg, #18181b 0px, #18181b 1.5px, #c89d66 1.5px, #c89d66 6px)",
              }}
            >
              {/* Full-Height Matte Black Steel Pull Bar */}
              <div className="absolute right-1.5 top-2 bottom-2 w-1 bg-slate-900 rounded-full shadow-md z-20" />
            </div>
            <div className="w-full h-1 bg-slate-950 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );

    default:
      // Fallback: Classic Shaker Door
      return (
        <div className={containerClass} title={`${width}" Interior Door`}>
          <div className="h-full w-18 border-[3px] border-slate-300 bg-white p-1 rounded-t-xs shadow-md flex flex-col justify-between relative z-10">
            <div className="w-full flex-1 flex flex-col gap-1 p-0.5 relative">
              <div className="flex-1 rounded-2xs border border-slate-200 bg-slate-100/80 shadow-inner" />
              <div className="flex-1 rounded-2xs border border-slate-200 bg-slate-100/80 shadow-inner" />
              <div className="absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center z-20">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-xs" />
                <div className="w-2.5 h-0.5 bg-amber-400 shadow-xs" />
              </div>
            </div>
            <div className="w-full h-1 bg-slate-800 -mb-0.5 rounded-b-xs" />
          </div>
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-300 border-t border-slate-400/40" />
        </div>
      );
  }
}

// ============================================================================
// 3B. ARCHITECTURAL ROOM WINDOW PREVIEWS
// Renders actual window styles (Casement, Colonial Grid, Picture, Crittall, Transom, Arch, Bay)
// ============================================================================
export interface RoomWindowPreviewProps {
  windowStyle?: "casement" | "double_hung" | "picture_window" | "crittall_black" | "transom_window" | "arch_window" | "bay_window" | string;
  style?: string;
  width?: number;
  height?: number;
  className?: string;
  borderless?: boolean;
}

export function RoomWindowPreview({
  windowStyle = "double_hung",
  style,
  width = 36,
  height = 54,
  className = "w-full h-28 rounded-lg",
  borderless = false,
}: RoomWindowPreviewProps) {
  const activeStyle = style || windowStyle;

  // Architectural presentation container matching RoomDoorPreview & AmericanCabinetPreview
  const containerClass = `${className} relative overflow-hidden ${
    borderless
      ? "bg-transparent border-0 shadow-none p-0"
      : "bg-gradient-to-b from-slate-100 to-slate-200/90 border border-slate-300 shadow-2xs p-2"
  } flex items-center justify-center select-none`;

  // Window Casing Frame Helper
  const WindowFrame = ({ children, widthClass = "w-20", heightClass = "h-full" }: { children: React.ReactNode; widthClass?: string; heightClass?: string }) => (
    <div className={`flex flex-col items-center ${heightClass} justify-between relative`}>
      {/* Outer White Architectural Casing Trim */}
      <div className={`${widthClass} flex-1 border-[3px] border-white bg-white rounded-t-xs shadow-md p-0.5 flex flex-col relative z-10 overflow-hidden`}>
        {children}
      </div>
      {/* Heavy-Duty Window Stool Ledge Sill */}
      <div className="w-[115%] h-2 bg-gradient-to-b from-white via-slate-100 to-slate-200 border border-slate-300 rounded-xs shadow-xs -mt-0.5 z-20 flex items-center justify-center">
        <div className="w-full h-[1px] bg-slate-300" />
      </div>
    </div>
  );

  // Sunlight Glass Glare
  const GlassGlint = () => (
    <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
  );

  switch (activeStyle) {
    case "double_hung":
    case "double_hung_6over6":
      // American Colonial 6-over-6 Double-Hung
      return (
        <div className={containerClass} title={`${width}" Colonial 6-over-6 Double-Hung Window`}>
          <WindowFrame widthClass="w-20">
            <div className="w-full flex-1 flex flex-col justify-between gap-0.5 bg-slate-200 p-0.5">
              {/* Upper 6-Lite Sash */}
              <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-3 grid-rows-2 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-sky-200/50 border border-white/60" />
                ))}
              </div>
              {/* Meeting Rail with Brass Sash Lock */}
              <div className="w-full h-1 bg-white border-y border-slate-300 flex items-center justify-center">
                <div className="w-1.5 h-0.5 bg-amber-500 rounded-full" />
              </div>
              {/* Lower 6-Lite Sash */}
              <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-3 grid-rows-2 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-sky-200/50 border border-white/60" />
                ))}
              </div>
            </div>
          </WindowFrame>
        </div>
      );

    case "double_hung_2over2":
    case "farmhouse_dh":
      // American Farmhouse 2-over-2 Double-Hung
      return (
        <div className={containerClass} title={`${width}" Farmhouse 2-over-2 Window`}>
          <WindowFrame widthClass="w-18">
            <div className="w-full flex-1 flex flex-col justify-between gap-0.5 bg-slate-200 p-0.5">
              {/* Upper 2-Lite Sash */}
              <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                <div className="bg-sky-200/50 border-r border-white/80" />
                <div className="bg-sky-200/50" />
              </div>
              <div className="w-full h-1 bg-white border-y border-slate-300 flex items-center justify-center">
                <div className="w-1.5 h-0.5 bg-amber-500 rounded-full" />
              </div>
              {/* Lower 2-Lite Sash */}
              <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                <div className="bg-sky-200/50 border-r border-white/80" />
                <div className="bg-sky-200/50" />
              </div>
            </div>
          </WindowFrame>
        </div>
      );

    case "craftsman_prairie":
    case "prairie":
      // Frank Lloyd Wright Craftsman Prairie 9-Lite
      return (
        <div className={containerClass} title={`${width}" Craftsman Prairie Window`}>
          <WindowFrame widthClass="w-20">
            <div className="w-full flex-1 border border-slate-300 bg-sky-100/90 rounded-2xs p-1 relative shadow-inner overflow-hidden">
              <GlassGlint />
              {/* Perimeter Prairie Grid */}
              <div className="absolute inset-1.5 border border-amber-700/70 pointer-events-none" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-8 h-8 rounded-full border border-amber-600/30" />
              </div>
            </div>
          </WindowFrame>
        </div>
      );

    case "cottage_casement":
    case "casement":
      // Twin Crank-Out Cottage Casements with Divided Lites
      return (
        <div className={containerClass} title={`${width}" Cottage Twin Casement Window`}>
          <WindowFrame widthClass="w-24">
            <div className="w-full flex-1 flex gap-0.5 bg-slate-200 p-0.5">
              {/* Left Casement */}
              <div className="flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 grid-rows-3 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-sky-200/50 border border-white/70" />
                ))}
              </div>
              {/* Center Mullion with Dual Crank Handles */}
              <div className="w-1 bg-white border-x border-slate-300 flex flex-col justify-end pb-1 items-center gap-1">
                <div className="w-1 h-1 bg-amber-600 rounded-full" />
              </div>
              {/* Right Casement */}
              <div className="flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 grid-rows-3 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-sky-200/50 border border-white/70" />
                ))}
              </div>
            </div>
          </WindowFrame>
        </div>
      );

    case "picture_transom":
    case "transom_window":
    case "transom":
      // Grand Picture Window with Transom Header
      return (
        <div className={containerClass} title={`${width}" Picture Window with Transom Header`}>
          <WindowFrame widthClass="w-24">
            <div className="w-full flex-1 flex flex-col justify-between gap-0.5 bg-slate-200 p-0.5">
              {/* Top 3-Lite Transom Header */}
              <div className="w-full h-5 border border-slate-300 bg-sky-100/90 rounded-2xs grid grid-cols-3 gap-0.5 p-0.5 relative shadow-inner overflow-hidden">
                <GlassGlint />
                <div className="bg-sky-200/60 border border-white/70" />
                <div className="bg-sky-200/60 border border-white/70" />
                <div className="bg-sky-200/60 border border-white/70" />
              </div>
              {/* Transom Mullion Bar */}
              <div className="w-full h-1 bg-white border-y border-slate-300" />
              {/* Panoramic Picture Glass */}
              <div className="w-full flex-1 border border-slate-300 bg-gradient-to-tr from-sky-200/60 via-sky-100/80 to-white/90 rounded-2xs relative shadow-inner overflow-hidden">
                <GlassGlint />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-[8px] font-bold text-sky-800/40 uppercase tracking-widest">
                    Panoramic
                  </div>
                </div>
              </div>
            </div>
          </WindowFrame>
        </div>
      );

    case "triple_mulled":
      // 72" Triple Mulled Farmhouse Window Bank
      return (
        <div className={containerClass} title={`${width}" Triple Mulled Farmhouse Bank`}>
          <WindowFrame widthClass="w-28">
            <div className="w-full flex-1 flex gap-0.5 bg-slate-200 p-0.5">
              {[0, 1, 2].map((win) => (
                <div key={win} className="flex-1 flex flex-col justify-between gap-0.5">
                  <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 grid-rows-2 gap-[1px] p-[1px] relative overflow-hidden">
                    <GlassGlint />
                    <div className="bg-sky-200/50 border border-white/60" />
                    <div className="bg-sky-200/50 border border-white/60" />
                    <div className="bg-sky-200/50 border border-white/60" />
                    <div className="bg-sky-200/50 border border-white/60" />
                  </div>
                  <div className="w-full h-0.5 bg-white" />
                  <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 grid-rows-2 gap-[1px] p-[1px] relative overflow-hidden">
                    <GlassGlint />
                    <div className="bg-sky-200/50 border border-white/60" />
                    <div className="bg-sky-200/50 border border-white/60" />
                    <div className="bg-sky-200/50 border border-white/60" />
                    <div className="bg-sky-200/50 border border-white/60" />
                  </div>
                </div>
              ))}
            </div>
          </WindowFrame>
        </div>
      );

    case "crittall_black":
    case "crittall":
      // Industrial Crittall Black Steel 8-Lite Grid
      return (
        <div className={containerClass} title={`${width}" Industrial Crittall Black Steel Window`}>
          <div className="flex flex-col items-center h-full justify-between relative">
            <div className="w-22 flex-1 border-[3px] border-slate-900 bg-slate-950 rounded-t-xs shadow-md p-0.5 flex flex-col relative z-10 overflow-hidden">
              <div className="w-full flex-1 grid grid-cols-3 grid-rows-3 gap-[1px] bg-slate-900 p-[1px] relative overflow-hidden">
                <GlassGlint />
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="bg-gradient-to-tr from-sky-200/40 to-sky-100/60 border border-slate-800" />
                ))}
              </div>
            </div>
            <div className="w-[115%] h-2 bg-slate-900 border border-slate-800 rounded-xs shadow-xs -mt-0.5 z-20" />
          </div>
        </div>
      );

    case "bay_window":
    case "bay":
      // American Garden Bay Window with Deep Wooden Ledge
      return (
        <div className={containerClass} title={`${width}" American Garden Bay Window with Ledge`}>
          <div className="flex flex-col items-center h-full justify-between relative">
            <div className="w-26 flex-1 flex border-2 border-white bg-white rounded-t-xs shadow-md p-0.5 gap-0.5 relative z-10 overflow-hidden">
              {/* Left Angled Flank */}
              <div className="w-4 h-full border border-slate-300 bg-sky-100/80 rounded-2xs relative overflow-hidden">
                <GlassGlint />
                <div className="absolute inset-0 border-r border-white/80" />
              </div>
              {/* Center Panoramic Pane */}
              <div className="flex-1 h-full border border-slate-300 bg-sky-100/90 rounded-2xs grid grid-cols-2 grid-rows-2 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
                <GlassGlint />
                <div className="bg-sky-200/50 border border-white/60" />
                <div className="bg-sky-200/50 border border-white/60" />
                <div className="bg-sky-200/50 border border-white/60" />
                <div className="bg-sky-200/50 border border-white/60" />
              </div>
              {/* Right Angled Flank */}
              <div className="w-4 h-full border border-slate-300 bg-sky-100/80 rounded-2xs relative overflow-hidden">
                <GlassGlint />
                <div className="absolute inset-0 border-l border-white/80" />
              </div>
            </div>
            {/* Deep Plant & Herb Ledge Sill */}
            <div className="w-[120%] h-3 bg-gradient-to-b from-[#C89D66] to-[#8B5A2B] border border-[#78350F] rounded-xs shadow-xs -mt-0.5 z-20 flex items-center justify-center">
              <span className="text-[7px] font-bold text-amber-100 tracking-wider uppercase">Culinary Ledge</span>
            </div>
          </div>
        </div>
      );

    case "slider_window":
    case "slider":
      // Kitchen Sink Pass-Through Slider
      return (
        <div className={containerClass} title={`${width}" Kitchen Sink Slider Window`}>
          <WindowFrame widthClass="w-24">
            <div className="w-full flex-1 flex gap-0.5 bg-slate-200 p-0.5">
              {/* Left Slide Sash */}
              <div className="flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs relative overflow-hidden shadow-inner flex items-center justify-end pr-1">
                <GlassGlint />
                <div className="w-0.5 h-4 bg-amber-600 rounded-full" />
              </div>
              {/* Right Slide Sash */}
              <div className="flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs relative overflow-hidden shadow-inner flex items-center justify-start pl-1">
                <GlassGlint />
                <div className="w-0.5 h-4 bg-amber-600 rounded-full" />
              </div>
            </div>
          </WindowFrame>
        </div>
      );

    case "arch_window":
    case "arch":
      // Palladian Arched Sunburst Window
      return (
        <div className={containerClass} title={`${width}" Palladian Arched Sunburst Window`}>
          <div className="flex flex-col items-center h-full justify-between relative">
            <div className="w-18 flex-1 border-[3px] border-white bg-white rounded-t-full shadow-md p-0.5 flex flex-col relative z-10 overflow-hidden">
              {/* Radius Arch Top with Radiating Sunburst */}
              <div className="w-full h-8 border-b-2 border-white bg-sky-100 rounded-t-full relative flex items-center justify-center overflow-hidden">
                <GlassGlint />
                <div className="w-[1px] h-full bg-white" />
                <div className="absolute w-full h-[1px] bg-white rotate-45" />
                <div className="absolute w-full h-[1px] bg-white -rotate-45" />
              </div>
              {/* Lower 4-Lite Grid */}
              <div className="w-full flex-1 grid grid-cols-2 grid-rows-2 gap-[1px] bg-sky-100 p-[1px] relative overflow-hidden">
                <GlassGlint />
                <div className="bg-sky-200/50 border border-white/60" />
                <div className="bg-sky-200/50 border border-white/60" />
                <div className="bg-sky-200/50 border border-white/60" />
                <div className="bg-sky-200/50 border border-white/60" />
              </div>
            </div>
            <div className="w-[115%] h-2 bg-gradient-to-b from-white via-slate-100 to-slate-200 border border-slate-300 rounded-xs shadow-xs -mt-0.5 z-20" />
          </div>
        </div>
      );

    case "awning_window":
    case "awning":
      // Awning Hopper Privacy Window
      return (
        <div className={containerClass} title={`${width}" Awning Hopper Window`}>
          <WindowFrame widthClass="w-20" heightClass="h-[75%]">
            <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs relative shadow-inner overflow-hidden flex items-end justify-center pb-1">
              <GlassGlint />
              <div className="w-4 h-0.5 bg-amber-600 rounded-full" />
            </div>
          </WindowFrame>
        </div>
      );

    case "round_window":
    case "round":
      // 24" Round Bullseye Accent Window
      return (
        <div className={containerClass} title={`${width}" Round Bullseye Accent Window`}>
          <div className="w-20 h-20 rounded-full border-4 border-white bg-white shadow-md p-1 flex items-center justify-center relative overflow-hidden">
            <div className="w-full h-full rounded-full border border-slate-300 bg-sky-100 relative grid grid-cols-2 grid-rows-2 gap-[1px] p-[1px] overflow-hidden shadow-inner">
              <GlassGlint />
              <div className="bg-sky-200/50 border border-white/70" />
              <div className="bg-sky-200/50 border border-white/70" />
              <div className="bg-sky-200/50 border border-white/70" />
              <div className="bg-sky-200/50 border border-white/70" />
            </div>
          </div>
        </div>
      );

    default:
      // Fallback: Colonial 6-Lite Double Hung
      return (
        <div className={containerClass} title={`${width}" Double Hung Window`}>
          <WindowFrame widthClass="w-20">
            <div className="w-full flex-1 border border-slate-300 bg-sky-100/80 rounded-2xs grid grid-cols-2 grid-rows-3 gap-[1px] p-[1px] relative shadow-inner overflow-hidden">
              <GlassGlint />
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-sky-200/50 border border-white/60" />
              ))}
            </div>
          </WindowFrame>
        </div>
      );
  }
}

// ============================================================================
// 4. COUNTERTOP SURFACE PREVIEWS
// Renders realistic quartz, marble, butcher block, and granite surfaces
// ============================================================================
export interface CountertopPreviewProps {
  material: string;
  color?: string;
  name?: string;
  className?: string;
}

export function CountertopPreview({
  material,
  color = "#F1F0EA",
  name = "Countertop",
  className = "w-full h-10 rounded-lg",
}: CountertopPreviewProps) {
  if (
    material === "butcher_block" ||
    name.toLowerCase().includes("butcher") ||
    color === "#854D0E" ||
    color === "#C29562"
  ) {
    // Walnut / Oak Butcher Block with Laminated Strips
    return (
      <div
        className={`${className} overflow-hidden border border-amber-900/40 relative shadow-2xs bg-[#854D0E]`}
        title={name}
      >
        <div
          className="w-full h-full"
          style={{
            backgroundImage: `repeating-linear-gradient(
              0deg,
              #502604 0px,
              #502604 1.5px,
              #a16207 1.5px,
              #a16207 5px,
              #78350f 5px,
              #78350f 9px
            )`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-amber-100/25 via-transparent to-black/20 pointer-events-none" />
      </div>
    );
  }

  if (
    color === "#1E293B" ||
    color === "#141B26" ||
    name.toLowerCase().includes("nero") ||
    (material === "granite" && color.toLowerCase().includes("nero"))
  ) {
    // Nero Marquina Black Marble with Crisp White Veins
    return (
      <div
        className={`${className} overflow-hidden border border-slate-900 relative shadow-2xs bg-[#141B26]`}
        title={name}
      >
        <svg className="w-full h-full opacity-85" viewBox="0 0 100 40" preserveAspectRatio="none">
          <path
            d="M-5 12 L 25 18 L 45 10 L 75 28 L 105 22"
            stroke="#ffffff"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 30 19 L 40 32 L 60 25"
            stroke="#93c5fd"
            strokeWidth="0.9"
            fill="none"
          />
          <path
            d="M 65 6 L 80 14 L 100 8"
            stroke="#ffffff"
            strokeWidth="0.8"
            fill="none"
          />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-white/10 pointer-events-none" />
      </div>
    );
  }

  if (
    material === "terrazzo" ||
    name.toLowerCase().includes("terrazzo") ||
    color === "#E2DDD5" ||
    color === "#EDE8DF"
  ) {
    // Venetian Speckled Terrazzo with Multi-colored Stone Chips
    return (
      <div
        className={`${className} overflow-hidden border border-stone-300 relative shadow-2xs bg-[#E2DDD5]`}
        title={name}
      >
        <svg className="w-full h-full" viewBox="0 0 100 40" preserveAspectRatio="none">
          <circle cx="12" cy="10" r="2.5" fill="#C87A5B" opacity="0.85" />
          <circle cx="28" cy="24" r="3" fill="#6B8E7B" opacity="0.85" />
          <circle cx="48" cy="8" r="2" fill="#3A4556" opacity="0.85" />
          <circle cx="68" cy="28" r="3.2" fill="#B88E52" opacity="0.85" />
          <circle cx="85" cy="14" r="2.5" fill="#C87A5B" opacity="0.85" />
          <circle cx="38" cy="32" r="2" fill="#9E6D58" opacity="0.85" />
          <circle cx="58" cy="18" r="2.8" fill="#3A4556" opacity="0.85" />
          <circle cx="92" cy="30" r="2" fill="#6B8E7B" opacity="0.85" />
          <circle cx="6" cy="28" r="2" fill="#B88E52" opacity="0.85" />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-black/10 pointer-events-none" />
      </div>
    );
  }

  if (
    name.toLowerCase().includes("emerald") ||
    color === "#1B4D3E"
  ) {
    // Emerald Luxury Quartzite with Golden Crystal Veins
    return (
      <div
        className={`${className} overflow-hidden border border-emerald-950 relative shadow-2xs bg-[#1B4D3E]`}
        title={name}
      >
        <svg className="w-full h-full opacity-85" viewBox="0 0 100 40" preserveAspectRatio="none">
          <path
            d="M-5 18 Q 28 8, 62 26 T 105 14"
            stroke="#d4af37"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 15 36 Q 48 16, 82 22"
            stroke="#a7f3d0"
            strokeWidth="1.0"
            fill="none"
          />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-tr from-black/30 via-transparent to-white/15 pointer-events-none" />
      </div>
    );
  }

  if (
    material === "concrete" ||
    name.toLowerCase().includes("concrete") ||
    color === "#64748B"
  ) {
    // Industrial Concrete Slate with Trowel Texture
    return (
      <div
        className={`${className} overflow-hidden border border-slate-500 relative shadow-2xs bg-[#64748B]`}
        title={name}
      >
        <div
          className="w-full h-full opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(#1e293b 1px, transparent 1px), radial-gradient(#94a3b8 1.5px, transparent 1.5px)",
            backgroundSize: "8px 8px, 12px 12px",
            backgroundPosition: "0 0, 4px 4px",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-white/10 to-black/20 pointer-events-none" />
      </div>
    );
  }

  if (name.toLowerCase().includes("carrara") || color === "#E5E7EB" || color === "#E8E7E4") {
    // Carrara Mist with Soft Charcoal Smoky Veins
    return (
      <div
        className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-[#E5E7EB]`}
        title={name}
      >
        <svg className="w-full h-full opacity-70" viewBox="0 0 100 40" preserveAspectRatio="none">
          <path
            d="M-5 15 Q 35 30, 65 10 T 105 24"
            stroke="#64748b"
            strokeWidth="1.2"
            fill="none"
          />
          <path
            d="M 18 36 Q 45 12, 88 18"
            stroke="#94a3b8"
            strokeWidth="0.8"
            fill="none"
          />
        </svg>
        <div className="absolute inset-0 bg-radial from-white/60 via-transparent to-slate-300/40 pointer-events-none" />
      </div>
    );
  }

  // Calacatta Gold Quartz (Default) with Warm Amber Gold & Charcoal Veins
  return (
    <div
      className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-[#F1F0EA]`}
      title={name}
    >
      <svg className="w-full h-full opacity-80" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path
          d="M-5 8 Q 30 22, 60 8 T 105 28"
          stroke="#c5943e"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M 20 38 Q 50 14, 85 24"
          stroke="#6e737d"
          strokeWidth="0.9"
          fill="none"
        />
      </svg>
      <div className="absolute inset-0 bg-radial from-white via-transparent to-amber-100/30 pointer-events-none" />
    </div>
  );
}

// ============================================================================
// 5. WALL DESIGN PREVIEWS
// Renders Subway tile, vertical wood slats, or paint
// ============================================================================
export interface WallDesignPreviewProps {
  design?: "paint" | "subway_tile" | "slat_wood" | string;
  color?: string;
  className?: string;
}

export function WallDesignPreview({
  design = "paint",
  color = "#F8FAFC",
  className = "w-full h-10 rounded-lg",
}: WallDesignPreviewProps) {
  if (design === "subway_tile") {
    // Glossy Subway Tile with dynamic tint and Grout Lines
    const tileFill = color || "#ffffff";
    return (
      <div
        className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-slate-200`}
        title="Subway Tile Wall"
      >
        <svg className="w-full h-full" viewBox="0 0 120 40" preserveAspectRatio="none">
          <defs>
            <pattern id="subwayPattern" width="30" height="13" patternUnits="userSpaceOnUse">
              <rect x="0" y="0" width="30" height="13" fill="#cbd5e1" />
              {/* Row 1 brick */}
              <rect x="1" y="1" width="28" height="5" rx="0.5" fill={tileFill} />
              {/* Row 2 staggered bricks */}
              <rect x="-14" y="7" width="28" height="5" rx="0.5" fill={tileFill} />
              <rect x="16" y="7" width="28" height="5" rx="0.5" fill={tileFill} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#subwayPattern)" />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-black/10 pointer-events-none" />
      </div>
    );
  }

  if (design === "slat_wood") {
    // Vertical Architectural Acoustic Wood Slats with dynamic color tint
    const slatColor = color || "#8B5A2B";
    return (
      <div
        className={`${className} overflow-hidden border border-amber-950/40 relative shadow-2xs bg-[#1C1917]`}
        title="Vertical Wood Slat Accent Wall"
      >
        <div
          className="w-full h-full"
          style={{
            backgroundImage: `repeating-linear-gradient(
              90deg,
              ${slatColor} 0px,
              ${slatColor} 5px,
              #1C1917 5px,
              #1C1917 9px
            )`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-black/30 pointer-events-none" />
      </div>
    );
  }

  if (design === "shiplap") {
    // Horizontal White / Tinted Shiplap Wood Planks
    return (
      <div
        className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs`}
        style={{ backgroundColor: color || "#F8FAFC" }}
        title="Modern Shiplap Planks"
      >
        <div
          className="w-full h-full"
          style={{
            backgroundImage: `repeating-linear-gradient(
              0deg,
              rgba(0,0,0,0.25) 0px,
              rgba(0,0,0,0.25) 1.5px,
              transparent 1.5px,
              transparent 10px
            )`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/25 via-transparent to-black/10 pointer-events-none" />
      </div>
    );
  }

  if (design === "brick") {
    // Exposed Painted Brick Accent Wall
    return (
      <div
        className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-slate-200`}
        title="Exposed Brick Accent Wall"
      >
        <svg className="w-full h-full" viewBox="0 0 120 40" preserveAspectRatio="none">
          <defs>
            <pattern id="brickPattern" width="24" height="12" patternUnits="userSpaceOnUse">
              <rect x="0" y="0" width="24" height="12" fill="#cbd5e1" />
              <rect x="1" y="1" width="22" height="4.5" rx="0.5" fill={color || "#F1F0EA"} />
              <rect x="-11" y="6.5" width="22" height="4.5" rx="0.5" fill={color || "#F1F0EA"} />
              <rect x="13" y="6.5" width="22" height="4.5" rx="0.5" fill={color || "#F1F0EA"} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#brickPattern)" />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-black/10 pointer-events-none" />
      </div>
    );
  }

  if (design === "marble_slab") {
    // Calacatta Marble Slab Wall
    return (
      <div
        className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs`}
        style={{ backgroundColor: color || "#F8F7F4" }}
        title="Calacatta Marble Slab Wall"
      >
        <svg className="w-full h-full opacity-70" viewBox="0 0 100 40" preserveAspectRatio="none">
          <path d="M-5 12 Q 35 28, 65 14 T 105 24" stroke="#a18b68" strokeWidth="1.2" fill="none" />
          <path d="M 20 2 Q 50 18, 85 8" stroke="#94a3b8" strokeWidth="0.8" fill="none" />
        </svg>
        <div className="absolute inset-0 bg-radial from-white/40 via-transparent to-stone-200/50 pointer-events-none" />
      </div>
    );
  }

  if (design === "venetian_plaster") {
    // Venetian Burnished Plaster
    return (
      <div
        className={`${className} overflow-hidden border border-stone-300 relative shadow-2xs`}
        style={{ backgroundColor: color }}
        title="Venetian Burnished Plaster"
      >
        <div className="absolute inset-0 bg-radial from-white/40 via-transparent to-black/15 pointer-events-none" />
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:8px_8px]" />
      </div>
    );
  }

  // Smooth Wall Paint
  return (
    <div
      className={`${className} overflow-hidden border border-black/15 relative shadow-2xs flex items-center justify-center`}
      style={{ backgroundColor: color }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-black/15 pointer-events-none" />
    </div>
  );
}

// ============================================================================
// 6. APPLIANCE PREVIEWS (Fridge, Range/Burner, Range Hood/Chimney)
// ============================================================================
export interface AppliancePreviewProps {
  applianceType: "fridge" | "range" | "hood";
  style: string;
  className?: string;
  finishColor?: string;
}

export function AppliancePreview({
  applianceType,
  style,
  className = "w-full h-14 rounded-lg",
  finishColor = "#e2e8f0",
}: AppliancePreviewProps) {
  if (applianceType === "fridge") {
    switch (style) {
      case "matte_black":
        return (
          <div className={`${className} bg-slate-900 border border-slate-700 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-12 h-full bg-slate-800 border border-slate-700 rounded-sm p-0.5 flex flex-col justify-between">
              <div className="flex-1 flex gap-0.5 border-b border-slate-700 pb-0.5">
                <div className="flex-1 bg-slate-850 rounded-xs flex items-center justify-end pr-0.5"><div className="w-0.5 h-4 bg-slate-400 rounded-full" /></div>
                <div className="flex-1 bg-slate-850 rounded-xs flex items-center justify-start pl-0.5"><div className="w-0.5 h-4 bg-slate-400 rounded-full" /></div>
              </div>
              <div className="h-3 bg-slate-850 rounded-xs mt-0.5 flex items-center justify-center"><div className="w-4 h-0.5 bg-slate-400 rounded-full" /></div>
            </div>
          </div>
        );

      case "retro_vintage":
        return (
          <div className={`${className} bg-amber-50/60 border border-amber-200 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-12 h-full bg-[#E5DCC5] border-2 border-[#D8C7A5] rounded-t-lg rounded-b-sm p-1 flex flex-col justify-between relative shadow-sm">
              <div className="w-full flex justify-between items-center px-1 pt-1">
                <div className="w-3 h-0.5 bg-slate-400 rounded-full" />
                <div className="w-1 h-3 rounded-sm bg-slate-300 border border-slate-400 shadow-xs" />
              </div>
              <div className="w-full border-t border-[#C7B38D] pt-1 flex justify-end pr-1">
                <div className="w-1 h-2 rounded-sm bg-slate-300 border border-slate-400 shadow-xs" />
              </div>
            </div>
          </div>
        );

      case "integrated_panel":
        return (
          <div className={`${className} bg-amber-900/10 border border-amber-800/30 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-12 h-full bg-[#D4B996] border border-amber-900/30 rounded-sm p-0.5 flex flex-col justify-between shadow-sm">
              <div className="flex-1 border border-amber-900/20 bg-[#CDB08C] rounded-xs mb-0.5 flex items-center justify-end pr-1">
                <div className="w-0.5 h-5 bg-amber-600 rounded-full shadow-xs" />
              </div>
              <div className="h-3 border border-amber-900/20 bg-[#CDB08C] rounded-xs flex items-center justify-center">
                <div className="w-4 h-0.5 bg-amber-600 rounded-full shadow-xs" />
              </div>
            </div>
          </div>
        );

      case "beverage_glass":
        return (
          <div className={`${className} bg-slate-900 border border-slate-700 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-12 h-full bg-slate-800 border border-slate-600 rounded-sm p-0.5 flex gap-0.5">
              <div className="flex-1 bg-sky-950/80 border border-sky-400/40 rounded-xs flex flex-col justify-around items-center p-0.5">
                <div className="w-full h-0.5 bg-sky-400/30" />
                <div className="w-2 h-3 bg-amber-500/80 rounded-xs" />
                <div className="w-full h-0.5 bg-sky-400/30" />
              </div>
              <div className="flex-1 bg-sky-950/80 border border-sky-400/40 rounded-xs flex flex-col justify-around items-center p-0.5">
                <div className="w-full h-0.5 bg-sky-400/30" />
                <div className="w-2 h-3 bg-emerald-500/80 rounded-xs" />
                <div className="w-full h-0.5 bg-sky-400/30" />
              </div>
            </div>
          </div>
        );

      default:
        // French Door Stainless Steel
        return (
          <div className={`${className} bg-slate-100 border border-slate-300 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-12 h-full bg-gradient-to-r from-slate-200 via-slate-100 to-slate-300 border border-slate-400 rounded-sm p-0.5 flex flex-col justify-between shadow-xs">
              <div className="flex-1 flex gap-0.5 border-b border-slate-300 pb-0.5">
                <div className="flex-1 bg-slate-100 rounded-xs flex items-center justify-end pr-0.5"><div className="w-0.5 h-4 bg-slate-500 rounded-full" /></div>
                <div className="flex-1 bg-slate-100 rounded-xs flex items-center justify-start pl-0.5"><div className="w-0.5 h-4 bg-slate-500 rounded-full" /></div>
              </div>
              <div className="h-3 bg-slate-100 rounded-xs mt-0.5 flex items-center justify-center"><div className="w-4 h-0.5 bg-slate-500 rounded-full" /></div>
            </div>
          </div>
        );
    }
  }

  if (applianceType === "range") {
    switch (style) {
      case "induction_glass":
        return (
          <div className={`${className} bg-slate-950 border border-slate-800 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-16 h-full bg-black border border-slate-700 rounded p-1 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-1 flex-1">
                <div className="border border-red-500/60 rounded-full flex items-center justify-center"><div className="w-2 h-2 rounded-full border border-red-500/40" /></div>
                <div className="border border-red-500/60 rounded-full flex items-center justify-center"><div className="w-1.5 h-1.5 rounded-full border border-red-500/40" /></div>
              </div>
              <div className="text-[7px] text-slate-500 text-center font-mono mt-0.5">INDUCTION TOUCH</div>
            </div>
          </div>
        );

      case "commercial_range":
        return (
          <div className={`${className} bg-slate-200 border border-slate-400 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-16 h-full bg-slate-300 border-2 border-slate-500 rounded p-0.5 flex flex-col justify-between">
              <div className="h-3 bg-slate-800 rounded-xs flex items-center justify-around px-1">
                <div className="w-1 h-1 rounded-full bg-amber-400" />
                <div className="w-1 h-1 rounded-full bg-amber-400" />
                <div className="w-1 h-1 rounded-full bg-amber-400" />
                <div className="w-1 h-1 rounded-full bg-amber-400" />
              </div>
              <div className="flex-1 flex gap-0.5 mt-0.5">
                <div className="flex-1 bg-slate-800 rounded-xs border border-slate-600 flex items-center justify-center"><div className="w-3 h-1 bg-slate-900 border border-slate-500" /></div>
                <div className="flex-1 bg-slate-800 rounded-xs border border-slate-600 flex items-center justify-center"><div className="w-3 h-1 bg-slate-900 border border-slate-500" /></div>
              </div>
            </div>
          </div>
        );

      default:
        // Pro Gas Heavy Grates
        return (
          <div className={`${className} bg-slate-100 border border-slate-300 p-1 flex items-center justify-center shadow-2xs relative overflow-hidden`}>
            <div className="w-16 h-full bg-slate-800 border border-slate-700 rounded p-1 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-1 flex-1">
                <div className="border border-slate-600 rounded flex items-center justify-center"><div className="w-2.5 h-2.5 rounded-full border border-amber-500/80 bg-amber-500/30" /></div>
                <div className="border border-slate-600 rounded flex items-center justify-center"><div className="w-2.5 h-2.5 rounded-full border border-amber-500/80 bg-amber-500/30" /></div>
              </div>
              <div className="h-2 bg-slate-700 rounded-xs flex items-center justify-around px-1 mt-0.5">
                <div className="w-1 h-1 rounded-full bg-slate-300" />
                <div className="w-1 h-1 rounded-full bg-slate-300" />
                <div className="w-1 h-1 rounded-full bg-slate-300" />
              </div>
            </div>
          </div>
        );
    }
  }

  // Hood / Chimney
  switch (style) {
    case "curved_glass_hood":
      return (
        <div className={`${className} bg-slate-100 border border-slate-300 p-1 flex flex-col items-center justify-end shadow-2xs relative overflow-hidden`}>
          <div className="w-4 h-4 bg-slate-400 border border-slate-500 mb-0.5" />
          <div className="w-16 h-2 rounded-t-full bg-sky-200/80 border-2 border-sky-400/60 shadow-xs" />
        </div>
      );

    case "sloped_pyramid":
      return (
        <div className={`${className} bg-slate-900 border border-slate-700 p-1 flex flex-col items-center justify-end shadow-2xs relative overflow-hidden`}>
          <div className="w-4 h-4 bg-slate-800 border border-slate-600 mb-0.5" />
          <div className="w-14 h-3 bg-slate-800 border-t-2 border-x-2 border-slate-700 clip-pyramid relative flex items-end">
            <div className="w-full h-1 bg-amber-500 border-t border-amber-300" />
          </div>
        </div>
      );

    case "rustic_wood_hood":
      return (
        <div className={`${className} bg-amber-50 border border-amber-200 p-1 flex flex-col items-center justify-end shadow-2xs relative overflow-hidden`}>
          <div className="w-5 h-4 bg-[#8B5A2B] border border-amber-900/40 mb-0.5" />
          <div className="w-16 h-3 bg-[#D4B996] border border-amber-900/40 rounded-t-sm flex flex-col justify-around p-0.5">
            <div className="w-full h-0.5 bg-[#8B5A2B]/40" />
            <div className="w-full h-0.5 bg-[#8B5A2B]/40" />
          </div>
        </div>
      );

    default:
      // Modern T-Box Stainless
      return (
        <div className={`${className} bg-slate-100 border border-slate-300 p-1 flex flex-col items-center justify-end shadow-2xs relative overflow-hidden`}>
          <div className="w-5 h-5 bg-slate-300 border border-slate-400" />
          <div className="w-16 h-2 bg-slate-400 border border-slate-500 rounded-xs shadow-xs" />
        </div>
      );
  }
}

// ============================================================================
// 7. COUNTERTOP EDGE PREVIEWS
// ============================================================================
export interface CountertopEdgePreviewProps {
  edge: "square" | "waterfall" | "beveled" | "bullnose" | "ogee" | string;
  className?: string;
  color?: string;
}

export function CountertopEdgePreview({
  edge = "square",
  className = "w-full h-10 rounded-lg",
  color = "#F1F0EA",
}: CountertopEdgePreviewProps) {
  switch (edge) {
    case "waterfall":
      return (
        <div className={`${className} border border-slate-300 bg-white p-1 relative shadow-2xs flex items-center justify-center`}>
          <div className="w-16 h-full flex flex-col">
            <div className="w-full h-2.5 rounded-t" style={{ backgroundColor: color }} />
            <div className="flex justify-between flex-1">
              <div className="w-2.5 h-full" style={{ backgroundColor: color }} />
              <div className="flex-1 bg-slate-100/60 border-x border-slate-200" />
              <div className="w-2.5 h-full" style={{ backgroundColor: color }} />
            </div>
          </div>
        </div>
      );

    case "beveled":
      return (
        <div className={`${className} border border-slate-300 p-1.5 flex items-center justify-center shadow-2xs bg-white`}>
          <div className="w-16 h-5 rounded-t-sm border border-slate-300 relative overflow-hidden shadow-xs" style={{ backgroundColor: color }}>
            <div className="w-full h-1.5 bg-gradient-to-r from-white/40 via-transparent to-black/20 border-b border-black/10" />
          </div>
        </div>
      );

    case "bullnose":
      return (
        <div className={`${className} border border-slate-300 p-1.5 flex items-center justify-center shadow-2xs bg-white`}>
          <div className="w-16 h-5 rounded-full border border-slate-300 shadow-xs relative overflow-hidden" style={{ backgroundColor: color }}>
            <div className="absolute inset-0 bg-radial from-white/30 via-transparent to-black/10" />
          </div>
        </div>
      );

    case "ogee":
      return (
        <div className={`${className} border border-slate-300 p-1.5 flex items-center justify-center shadow-2xs bg-white`}>
          <div className="w-16 h-5 border border-slate-300 rounded-t-md relative overflow-hidden shadow-xs" style={{ backgroundColor: color }}>
            <div className="w-full h-2 bg-gradient-to-b from-white/30 via-transparent to-black/20 border-b border-black/10" />
          </div>
        </div>
      );

    default:
      // Square
      return (
        <div className={`${className} border border-slate-300 p-1.5 flex items-center justify-center shadow-2xs bg-white`}>
          <div className="w-16 h-5 rounded-xs border border-slate-300 shadow-xs" style={{ backgroundColor: color }} />
        </div>
      );
  }
}

// ============================================================================
// 8. CEILING DESIGN PREVIEWS (Coffered, Timber Beams, Shiplap, Tray Cove, Slat Wood)
// ============================================================================
export interface CeilingDesignPreviewProps {
  design: "smooth_white" | "coffered_beams" | "timber_beams" | "shiplap_wood" | "tray_cove" | "slat_wood_ceiling" | string;
  color?: string;
  className?: string;
}

export function CeilingDesignPreview({
  design,
  color = "#FAFBFC",
  className = "w-full h-12 rounded-lg",
}: CeilingDesignPreviewProps) {
  switch (design) {
    case "coffered_beams":
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-white p-1`}
          title="Coffered Grid Beams"
        >
          {/* 2x3 Coffered Grid Box Beams */}
          <div className="w-full h-full grid grid-cols-3 gap-1 bg-slate-300 p-0.5 rounded">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-slate-50 border border-slate-300/80 rounded-xs relative shadow-inner flex items-center justify-center"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-amber-200/90 shadow-[0_0_4px_rgba(251,191,36,0.8)]" />
              </div>
            ))}
          </div>
        </div>
      );

    case "timber_beams":
      return (
        <div
          className={`${className} overflow-hidden border border-amber-900/40 relative shadow-2xs bg-[#FAF8F5] p-1 flex justify-between gap-1.5`}
          title="Exposed Rustic Timber Beams"
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex-1 rounded-xs relative shadow-xs"
              style={{ backgroundColor: color || "#5C3A21" }}
            >
              {/* Wood grain line */}
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-black/30" />
              {/* Iron strap rivet */}
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-1.5 h-1 bg-stone-900 rounded-b-xs" />
              <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-1.5 h-1 bg-stone-900 rounded-t-xs" />
            </div>
          ))}
        </div>
      );

    case "shiplap_wood":
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-white flex flex-col justify-between`}
          title="Modern White Shiplap Ceiling"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex-1 border-b border-slate-200/80 bg-gradient-to-r from-slate-50 via-white to-slate-50/80"
            />
          ))}
        </div>
      );

    case "tray_cove":
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-slate-100 p-1 flex items-center justify-center`}
          title="Modern Tray Ceiling with LED Cove Glow"
        >
          <div className="w-4/5 h-4/5 bg-white border border-amber-300/80 rounded shadow-[0_0_8px_rgba(251,191,36,0.45)] relative flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
          </div>
        </div>
      );

    case "slat_wood_ceiling":
      return (
        <div
          className={`${className} overflow-hidden border border-amber-800/30 relative shadow-2xs bg-[#1F1B18] p-0.5 flex justify-between gap-0.5`}
          title="Scandinavian Wood Slat Ceiling"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div
              key={i}
              className="flex-1 rounded-xs"
              style={{ backgroundColor: color || "#D4B996" }}
            />
          ))}
        </div>
      );

    default:
      // Smooth White with Pot Lights
      return (
        <div
          className={`${className} overflow-hidden border border-slate-300 relative shadow-2xs bg-[#FAFBFC] flex items-center justify-around px-3`}
          title="Architectural Smooth White"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2.5 h-2.5 rounded-full border border-slate-300 bg-white flex items-center justify-center shadow-2xs"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_4px_rgba(251,191,36,0.6)]" />
            </div>
          ))}
        </div>
      );
  }
}

// ============================================================================
// 6. ARCHITECTURAL AMERICAN CABINET PREVIEWS
// Renders high-fidelity architectural cabinetry previews matching 3D Three.js geometry exactly
// ============================================================================
export interface AmericanCabinetPreviewProps {
  item: CatalogItem;
  className?: string;
  finishColor?: string;
  doorStyle?: string;
  borderless?: boolean;
}

export function AmericanCabinetPreview({
  item,
  className = "w-full h-28 rounded-lg",
  finishColor,
  doorStyle,
  borderless = false,
}: AmericanCabinetPreviewProps) {
  const cid = item.id.toLowerCase();
  const cat = item.category;
  const name = item.name.toLowerCase();

  const faceBg = finishColor || "#ffffff";
  const recessedBg = finishColor || "#f8fafc";

  // Container styling matching architectural room doors
  const containerClass = `${className} relative overflow-hidden ${
    borderless
      ? "bg-transparent border-0 shadow-none p-0"
      : "bg-gradient-to-b from-slate-100 to-slate-200/90 border border-slate-300 shadow-2xs p-2"
  } flex items-center justify-center select-none`;

  // Hardware bar pull snippet
  const BrassBarHandle = ({ horizontal = false, length = "w-4" }: { horizontal?: boolean; length?: string }) => (
    <div
      className={`${horizontal ? `${length} h-1` : `w-1 ${length}`} rounded-full bg-gradient-to-r from-amber-600 via-amber-300 to-amber-700 border border-amber-800 shadow-xs flex items-center justify-center`}
    >
      <div className={`${horizontal ? "h-0.5 w-1.5" : "w-0.5 h-1.5"} bg-amber-100 rounded-full opacity-70`} />
    </div>
  );

  // Black bar pull
  const MatteBlackHandle = ({ horizontal = false, length = "w-4" }: { horizontal?: boolean; length?: string }) => (
    <div
      className={`${horizontal ? `${length} h-1` : `w-1 ${length}`} rounded-full bg-slate-900 border border-slate-700 shadow-xs`}
    />
  );

  // Shaker Panel Face Helper
  const ShakerDoor = ({
    handleSide = "right",
    isGlass = false,
    prairie = false,
  }: {
    handleSide?: "left" | "right" | "none";
    isGlass?: boolean;
    prairie?: boolean;
  }) => (
    <div
      className="flex-1 h-full border border-slate-300 p-1 rounded-xs flex flex-col justify-between relative shadow-xs"
      style={{ backgroundColor: faceBg }}
    >
      <div
        className={`w-full flex-1 border border-slate-300 rounded-xs shadow-inner relative overflow-hidden ${
          isGlass
            ? "bg-gradient-to-tr from-sky-200/50 via-sky-100/70 to-white/70"
            : ""
        }`}
        style={!isGlass ? { backgroundColor: recessedBg } : undefined}
      >
        {isGlass ? (
          <>
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
            {prairie ? (
              // Prairie Craftsman 9-lite grid
              <div className="absolute inset-1 border border-slate-400/60 pointer-events-none" />
            ) : (
              // 4-Lite Cross Mullion
              <>
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-0.5 bg-slate-400/50" />
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-slate-400/50" />
              </>
            )}
          </>
        ) : (
          <div className="absolute inset-0.5 border border-slate-200/80 rounded-2xs pointer-events-none" />
        )}
      </div>
      {handleSide !== "none" && (
        <div
          className={`absolute top-[40%] -translate-y-1/2 z-10 ${
            handleSide === "left" ? "left-1.5" : "right-1.5"
          }`}
        >
          <BrassBarHandle length="h-3" />
        </div>
      )}
    </div>
  );

  // Shaker Drawer Face Helper
  const ShakerDrawer = ({ height = "h-5", isTop = false }: { height?: string; isTop?: boolean }) => (
    <div
      className={`w-full ${height} border border-slate-300 p-0.5 rounded-xs flex items-center justify-center relative shadow-xs`}
      style={{ backgroundColor: faceBg }}
    >
      <div
        className="w-full h-full border border-slate-300 rounded-2xs shadow-inner relative flex items-center justify-center"
        style={{ backgroundColor: recessedBg }}
      >
        <BrassBarHandle horizontal length={isTop ? "w-3" : "w-4"} />
      </div>
    </div>
  );

  // Countertop Header Slab for Base Cabinets
  const CountertopSlab = ({ widthClass = "w-28" }: { widthClass?: string }) => (
    <div className={`${widthClass} h-2 bg-gradient-to-b from-white via-slate-100 to-slate-200 border-x border-t border-slate-300 rounded-t-xs shadow-xs relative`}>
      <div className="absolute inset-x-0 bottom-0 h-[1px] bg-slate-400/50" />
    </div>
  );

  // Toe-Kick Base for Floor Cabinets
  const ToeKick = ({ widthClass = "w-24" }: { widthClass?: string }) => (
    <div className={`${widthClass} h-1.5 bg-slate-800 rounded-b-xs mx-auto shadow-inner`} />
  );

  // Crown Molding Profile for Upper / Tall Cabinets
  const CrownMolding = ({ widthClass = "w-26" }: { widthClass?: string }) => (
    <div className={`${widthClass} h-2.5 bg-gradient-to-b from-slate-200 via-white to-slate-100 border border-slate-300 rounded-t-xs shadow-xs relative flex flex-col justify-between overflow-hidden`}>
      <div className="w-full h-0.5 bg-white" />
      <div className="w-full h-0.5 bg-slate-300/60" />
    </div>
  );

  // =========================================================================
  // 1. BASE CABINETS
  // =========================================================================
  if (cat === "base_cabinet") {
    // 1A. Farmhouse Apron Sink Base (30" & 36")
    if (cid.includes("apron") || cid.includes("farmhouse") || cid.includes("fsb")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            {/* Gooseneck Faucet Silhouette */}
            <div className="flex flex-col items-center -mb-0.5">
              <div className="w-1.5 h-3 border-t-2 border-r-2 border-amber-500 rounded-tr-md" />
            </div>
            {/* Countertop with Sink Rim */}
            <CountertopSlab widthClass="w-28" />
            {/* Prominent White Fireclay Apron Front */}
            <div className="w-26 h-6 bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300 rounded-xs shadow-sm flex items-center justify-center relative -mt-0.5 z-10">
              <div className="w-20 h-3.5 bg-gradient-to-b from-slate-100 to-white border border-slate-200 rounded-xs shadow-inner flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-slate-400/80 border border-slate-500" />
              </div>
            </div>
            {/* Lower Double Shaker Doors */}
            <div className="w-26 h-10 bg-slate-100 border-x border-b border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
              <ShakerDoor handleSide="right" />
              <ShakerDoor handleSide="left" />
            </div>
            {/* Recessed Toe-Kick */}
            <ToeKick widthClass="w-22" />
          </div>
        </div>
      );
    }

    // 1B. 4-Drawer Bank (18" & 24")
    if (cid.includes("4drawer") || cid.includes("db18-4") || cid.includes("db24-4")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-24" />
            {/* 4 Stacked Shaker Drawers */}
            <div className="w-22 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
              <ShakerDrawer height="h-4" isTop />
              <ShakerDrawer height="h-4" />
              <ShakerDrawer height="h-4" />
              <ShakerDrawer height="h-4" />
            </div>
            <ToeKick widthClass="w-18" />
          </div>
        </div>
      );
    }

    // 1C. Pots & Pans 2-Drawer Bank (36")
    if (cid.includes("pots-pans") || cid.includes("db36-2")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-28" />
            {/* 2 Deep Pots & Pans Drawers */}
            <div className="w-26 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-1 shadow-xs">
              <div className="w-full flex-1 border border-slate-300 bg-white p-0.5 rounded-xs flex items-center justify-center shadow-xs">
                <div className="w-full h-full border border-slate-300 bg-[#f8fafc] rounded-2xs shadow-inner flex items-center justify-center">
                  <BrassBarHandle horizontal length="w-6" />
                </div>
              </div>
              <div className="w-full flex-1 border border-slate-300 bg-white p-0.5 rounded-xs flex items-center justify-center shadow-xs">
                <div className="w-full h-full border border-slate-300 bg-[#f8fafc] rounded-2xs shadow-inner flex items-center justify-center">
                  <BrassBarHandle horizontal length="w-6" />
                </div>
              </div>
            </div>
            <ToeKick widthClass="w-22" />
          </div>
        </div>
      );
    }

    // 1D. Under-Counter Microwave Drawer Base (24")
    if (cid.includes("microwave") || cid.includes("mwb24")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-26" />
            <div className="w-24 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-1 shadow-xs">
              {/* Microwave Niche */}
              <div className="w-full h-10 bg-slate-900 border border-slate-800 rounded-xs p-1 flex gap-1 items-center shadow-inner">
                {/* Microwave Door Window */}
                <div className="flex-1 h-full bg-slate-950 border border-slate-700 rounded-2xs relative overflow-hidden flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full border border-slate-700/60" />
                  <div className="absolute right-0.5 inset-y-0.5 w-0.5 bg-amber-400 rounded-full" />
                </div>
                {/* Digital Touchpad & Blue Clock */}
                <div className="w-3.5 h-full flex flex-col justify-between items-center py-0.5">
                  <div className="text-[6px] font-mono font-bold text-sky-400">12:00</div>
                  <div className="w-2.5 h-3 grid grid-cols-2 gap-0.5 opacity-60">
                    <div className="bg-slate-700 rounded-2xs" />
                    <div className="bg-slate-700 rounded-2xs" />
                    <div className="bg-slate-700 rounded-2xs" />
                    <div className="bg-slate-700 rounded-2xs" />
                  </div>
                </div>
              </div>
              {/* Lower Cookware Drawer */}
              <div className="w-full h-7 border border-slate-300 bg-white p-0.5 rounded-xs flex items-center justify-center shadow-xs">
                <div className="w-full h-full border border-slate-300 bg-[#f8fafc] rounded-2xs shadow-inner flex items-center justify-center">
                  <BrassBarHandle horizontal length="w-5" />
                </div>
              </div>
            </div>
            <ToeKick widthClass="w-20" />
          </div>
        </div>
      );
    }

    // 1E. Double Pull-Out Trash & Recycling Base (18")
    if (cid.includes("trash") || name.includes("trash")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-22" />
            <div className="w-20 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
              <ShakerDrawer height="h-4" isTop />
              {/* Tall Pullout Waste Door */}
              <div className="w-full flex-1 border border-slate-300 bg-white p-1 rounded-xs flex flex-col justify-between items-center relative shadow-xs">
                <div className="w-full flex-1 border border-slate-300 bg-[#f8fafc] rounded-2xs shadow-inner flex flex-col items-center justify-center gap-1">
                  {/* Waste / Recycling Badge */}
                  <div className="px-1 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-[7px] font-bold text-emerald-700 flex items-center gap-0.5">
                    ♻ Trash & Recyc
                  </div>
                </div>
                <div className="absolute top-2 right-1.5">
                  <BrassBarHandle length="h-4" />
                </div>
              </div>
            </div>
            <ToeKick widthClass="w-16" />
          </div>
        </div>
      );
    }

    // 1F. Vertical Spice Pullout Base (9")
    if (cid.includes("spice") || cid.includes("b09-spice")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-16" />
            <div className="w-14 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between shadow-xs">
              <div className="w-full h-full border border-slate-300 bg-white p-0.5 rounded-xs flex flex-col items-center justify-between relative shadow-xs">
                <div className="w-full flex-1 border border-slate-300 bg-[#f8fafc] rounded-2xs shadow-inner flex flex-col items-center justify-around py-1">
                  {/* Tiered Spice Jars */}
                  {[0, 1, 2].map((tier) => (
                    <div key={tier} className="w-full px-1 flex justify-center gap-0.5">
                      <div className="w-2 h-2.5 rounded-xs bg-amber-200 border border-amber-400" />
                      <div className="w-2 h-2.5 rounded-xs bg-emerald-200 border border-emerald-400" />
                    </div>
                  ))}
                </div>
                {/* Centered Tall Bar Pull */}
                <div className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 z-10">
                  <BrassBarHandle length="h-6" />
                </div>
              </div>
            </div>
            <ToeKick widthClass="w-12" />
          </div>
        </div>
      );
    }

    // 1G. Vertical Tray Divider Base (12")
    if (cid.includes("tray") || cid.includes("b12-tray")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-18" />
            <div className="w-16 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between shadow-xs">
              <div className="w-full h-full border border-slate-300 bg-white p-0.5 rounded-xs flex flex-col items-center justify-between relative shadow-xs">
                <div className="w-full flex-1 border border-slate-300 bg-[#f8fafc] rounded-2xs shadow-inner flex justify-around items-center px-1">
                  {/* Vertical Slots */}
                  <div className="w-0.5 h-[80%] bg-slate-400/70 rounded-full" />
                  <div className="w-0.5 h-[80%] bg-slate-400/70 rounded-full" />
                  <div className="w-0.5 h-[80%] bg-slate-400/70 rounded-full" />
                </div>
                <div className="absolute top-2 right-1.5 z-10">
                  <BrassBarHandle length="h-4" />
                </div>
              </div>
            </div>
            <ToeKick widthClass="w-14" />
          </div>
        </div>
      );
    }

    // 1H. 3-Drawer Bank (24" & 30")
    if (cid.includes("drawer") || cid.includes("db24") || cid.includes("db30")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-26" />
            <div className="w-24 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
              <ShakerDrawer height="h-4" isTop />
              <ShakerDrawer height="h-5" />
              <ShakerDrawer height="h-6" />
            </div>
            <ToeKick widthClass="w-20" />
          </div>
        </div>
      );
    }

    // 1I. Blind Corner Base (42")
    if (cid.includes("blind") || cid.includes("bcb42")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-28" />
            <div className="w-26 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
              {/* Blind Blank Face Panel (Left 15") */}
              <div className="w-9 h-full border border-slate-300 bg-slate-200 p-0.5 rounded-xs flex flex-col items-center justify-center">
                <span className="text-[7px] text-slate-500 font-semibold uppercase tracking-wider">Blind</span>
              </div>
              {/* Active Shaker Door (Right 27") */}
              <ShakerDoor handleSide="left" />
            </div>
            <ToeKick widthClass="w-22" />
          </div>
        </div>
      );
    }

    // 1J. Corner Base (36" Lazy Susan)
    if (cid.includes("corner") || cid.includes("ls36")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-28" />
            <div className="w-26 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
              {/* Bi-Fold Shaker Doors meeting at 90-deg angle */}
              <ShakerDoor handleSide="right" />
              <div className="w-0.5 h-full bg-slate-400" />
              <ShakerDoor handleSide="left" />
            </div>
            <ToeKick widthClass="w-22" />
          </div>
        </div>
      );
    }

    // 1K. Single Door Base (18" & 24")
    if (cid.includes("18") || cid.includes("12") || cid.includes("24-1d") || cid.includes("b24")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-22" />
            <div className="w-20 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
              <ShakerDrawer height="h-4" isTop />
              <div className="w-full flex-1 flex">
                <ShakerDoor handleSide="right" />
              </div>
            </div>
            <ToeKick widthClass="w-16" />
          </div>
        </div>
      );
    }

    // 1L. Standard Double-Door Base (30" & 36") - Default
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          <CountertopSlab widthClass="w-28" />
          <div className="w-26 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
            <ShakerDrawer height="h-4" isTop />
            <div className="w-full flex-1 flex gap-0.5">
              <ShakerDoor handleSide="right" />
              <ShakerDoor handleSide="left" />
            </div>
          </div>
          <ToeKick widthClass="w-22" />
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. WALL CABINETS (UPPERS)
  // =========================================================================
  if (cat === "wall_cabinet") {
    // 2A. Stacked Transom Glass Upper 36" (42"H)
    if (cid.includes("stacked") || cid.includes("stk")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-28" />
            <div className="w-26 flex-1 bg-slate-100 border-x border-b border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
              {/* Upper 12" Lighted Glass Transom Doors */}
              <div className="w-full h-5 flex gap-0.5">
                <ShakerDoor handleSide="none" isGlass />
                <ShakerDoor handleSide="none" isGlass />
              </div>
              <div className="w-full h-[1px] bg-slate-300 shadow-2xs" />
              {/* Lower 30" Shaker Doors */}
              <div className="w-full flex-1 flex gap-0.5">
                <ShakerDoor handleSide="right" />
                <ShakerDoor handleSide="left" />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 2B. Wine & Stemware Wall Cabinet 30"
    if (cid.includes("wine") || cid.includes("wrc3018")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-26" />
            <div className="w-24 flex-1 bg-[#854d0e] border border-[#713f12] p-1 flex flex-col justify-between shadow-xs rounded-xs">
              {/* Diagonal X-Lattice Wine Grid */}
              <div className="w-full flex-1 border border-[#ca8a04] bg-[#713f12] rounded-xs relative overflow-hidden flex items-center justify-center shadow-inner">
                {/* Diamond / X lines */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-full h-0.5 bg-[#ca8a04] rotate-45" />
                  <div className="w-full h-0.5 bg-[#ca8a04] -rotate-45" />
                </div>
                {/* Wine Bottle Silhouettes */}
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-2 p-1 gap-1 items-center justify-items-center">
                  {[0, 1, 2, 3, 4, 5].map((b) => (
                    <div key={b} className="w-2 h-2 rounded-full bg-[#1e293b] border border-amber-600 shadow-xs" />
                  ))}
                </div>
              </div>
              {/* Hanging Stemware Rail */}
              <div className="w-full h-3 border-t border-[#ca8a04] mt-0.5 flex justify-around items-center px-1">
                {[0, 1, 2, 3].map((g) => (
                  <div key={g} className="flex flex-col items-center">
                    <div className="w-1.5 h-0.5 bg-sky-200" />
                    <div className="w-0.5 h-1.5 bg-sky-300" />
                    <div className="w-2 h-1 rounded-b-full bg-sky-200/80 border border-sky-400" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 2C. Cottage Plate Display Rack 30"
    if (cid.includes("plate") || cid.includes("pr3030")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-26" />
            <div className="w-24 flex-1 bg-white border border-slate-300 p-1 flex flex-col justify-between shadow-xs rounded-xs">
              {/* Vertical Wood Spindles with Upright Plates */}
              <div className="w-full flex-1 border border-slate-200 bg-[#f8fafc] rounded-xs relative flex items-center justify-around px-1 shadow-inner">
                {/* Vertical Spindles */}
                {[0, 1, 2, 3, 4].map((s) => (
                  <div key={s} className="w-0.5 h-[85%] bg-amber-600/60 rounded-full" />
                ))}
                {/* Upright Plates Visible Between Spindles */}
                <div className="absolute inset-0 flex items-center justify-around px-2 pointer-events-none">
                  <div className="w-4 h-9 rounded-full border border-sky-600 bg-sky-100/70" />
                  <div className="w-4 h-9 rounded-full border border-amber-600 bg-amber-100/70" />
                  <div className="w-4 h-9 rounded-full border border-emerald-600 bg-emerald-100/70" />
                </div>
              </div>
              {/* Lower Shelf */}
              <div className="w-full h-2.5 border-t border-slate-300 mt-0.5 flex justify-around items-center">
                <div className="w-2 h-1.5 bg-slate-300 rounded-xs" />
                <div className="w-2 h-1.5 bg-slate-300 rounded-xs" />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 2D. American Wood Range Hood Mantel 36"
    if (cid.includes("hood") || cid.includes("mantel") || cid.includes("wh3630")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            {/* Top Crown Trim */}
            <CrownMolding widthClass="w-26" />
            {/* Sweeping Tapered Wood Canopy */}
            <div className="w-24 flex-1 bg-white border-x border-slate-300 flex flex-col justify-between relative shadow-xs overflow-hidden">
              <div className="w-full flex-1 bg-gradient-to-b from-[#f1f5f9] to-white relative flex items-center justify-center">
                {/* Decorative Center Panel Bead */}
                <div className="w-14 h-8 border border-slate-300 bg-white rounded-xs shadow-inner" />
              </div>
              {/* Lower Mantel Shelf with Carved Corbel Brackets */}
              <div className="w-full h-3 bg-gradient-to-r from-slate-200 via-white to-slate-200 border-t border-b border-slate-300 flex justify-between px-1 items-center">
                {/* Left Corbel */}
                <div className="w-1.5 h-2.5 bg-amber-600/80 rounded-b-xs shadow-xs" />
                <span className="text-[7px] font-bold text-slate-700 tracking-wider uppercase">Mantel Hood</span>
                {/* Right Corbel */}
                <div className="w-1.5 h-2.5 bg-amber-600/80 rounded-b-xs shadow-xs" />
              </div>
              {/* Stainless Steel Baffle Trim */}
              <div className="w-full h-1 bg-slate-400" />
            </div>
          </div>
        </div>
      );
    }

    // 2E. Glass Display Upper (Mullion / Prairie)
    if (cid.includes("glass") || cid.includes("prairie")) {
      const isPrairie = cid.includes("prairie");
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-26" />
            <div className="w-24 flex-1 bg-slate-100 border-x border-b border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
              <ShakerDoor handleSide="right" isGlass prairie={isPrairie} />
              <ShakerDoor handleSide="left" isGlass prairie={isPrairie} />
            </div>
          </div>
        </div>
      );
    }

    // 2F. 42" Ceiling-Height Full Upper (30" & 36")
    if (cid.includes("42") || cid.includes("w3642") || cid.includes("w3042")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-28" />
            <div className="w-26 flex-1 bg-slate-100 border-x border-b border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
              {/* Elongated 42" Shaker Doors with 3 Shelf Indicators */}
              <div className="flex-1 h-full border border-slate-300 bg-white p-1 rounded-xs flex flex-col justify-between relative shadow-xs">
                <div className="w-full flex-1 border border-slate-300 bg-[#f8fafc] rounded-xs shadow-inner relative flex flex-col justify-around py-2">
                  <div className="w-full h-[1px] bg-slate-300/60" />
                  <div className="w-full h-[1px] bg-slate-300/60" />
                </div>
                <div className="absolute top-[40%] right-1.5">
                  <BrassBarHandle length="h-4" />
                </div>
              </div>
              <div className="flex-1 h-full border border-slate-300 bg-white p-1 rounded-xs flex flex-col justify-between relative shadow-xs">
                <div className="w-full flex-1 border border-slate-300 bg-[#f8fafc] rounded-xs shadow-inner relative flex flex-col justify-around py-2">
                  <div className="w-full h-[1px] bg-slate-300/60" />
                  <div className="w-full h-[1px] bg-slate-300/60" />
                </div>
                <div className="absolute top-[40%] left-1.5">
                  <BrassBarHandle length="h-4" />
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 2G. Open Shelf Wall Cabinet 24"
    if (cid.includes("open")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-24" />
            <div className="w-22 flex-1 bg-white border border-slate-300 p-1 flex flex-col justify-around shadow-xs">
              <div className="w-full h-1 bg-amber-700/80 rounded-xs shadow-xs" />
              <div className="w-full h-1 bg-amber-700/80 rounded-xs shadow-xs" />
              <div className="w-full h-1 bg-amber-700/80 rounded-xs shadow-xs" />
            </div>
          </div>
        </div>
      );
    }

    // 2H. Standard Wall Cabinet (30" & 36") - Default
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          <CrownMolding widthClass="w-26" />
          <div className="w-24 flex-1 bg-slate-100 border-x border-b border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
            <ShakerDoor handleSide="right" />
            <ShakerDoor handleSide="left" />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. TALL CABINETS (PANTRY & APPLIANCE TOWERS)
  // =========================================================================
  if (cat === "tall_cabinet") {
    // 3A. Double Wall Oven Tower 30" (96"H)
    if (cid.includes("double-oven") || cid.includes("dbl")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-22" />
            <div className="w-20 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
              {/* Top Storage Cabinet */}
              <div className="w-full h-4 border border-slate-300 bg-white p-0.5 rounded-xs flex items-center justify-center">
                <BrassBarHandle horizontal length="w-3" />
              </div>
              {/* Upper Built-In Convection Oven */}
              <div className="w-full h-7 bg-slate-900 border border-slate-800 rounded-xs p-0.5 flex flex-col justify-between items-center shadow-inner">
                <div className="w-full flex justify-between items-center px-1">
                  <div className="text-[5px] font-mono font-bold text-sky-400">375°F</div>
                  <div className="w-1.5 h-0.5 bg-amber-400 rounded-full" />
                </div>
                <div className="w-[85%] h-3.5 bg-slate-950 border border-slate-700 rounded-2xs flex items-center justify-center">
                  <div className="w-6 h-0.5 bg-amber-400/80 rounded-full" />
                </div>
                <div className="w-6 h-0.5 bg-slate-400 rounded-full" />
              </div>
              {/* Lower Built-In Convection Oven */}
              <div className="w-full h-7 bg-slate-900 border border-slate-800 rounded-xs p-0.5 flex flex-col justify-between items-center shadow-inner">
                <div className="w-full flex justify-between items-center px-1">
                  <div className="text-[5px] font-mono font-bold text-sky-400">400°F</div>
                  <div className="w-1.5 h-0.5 bg-amber-400 rounded-full" />
                </div>
                <div className="w-[85%] h-3.5 bg-slate-950 border border-slate-700 rounded-2xs flex items-center justify-center">
                  <div className="w-6 h-0.5 bg-amber-400/80 rounded-full" />
                </div>
                <div className="w-6 h-0.5 bg-slate-400 rounded-full" />
              </div>
              {/* Bottom Pan Drawer */}
              <ShakerDrawer height="h-4" />
            </div>
            <ToeKick widthClass="w-16" />
          </div>
        </div>
      );
    }

    // 3B. Chef's Grand Pantry 36" (96"H with 4 doors & roll-outs)
    if (cid.includes("chef") || cid.includes("u3696-chf")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-24" />
            <div className="w-22 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-1 shadow-xs">
              {/* Upper Double Shaker Doors */}
              <div className="w-full h-11 flex gap-0.5">
                <ShakerDoor handleSide="right" />
                <ShakerDoor handleSide="left" />
              </div>
              {/* Lower Double Shaker Doors */}
              <div className="w-full flex-1 flex gap-0.5">
                <ShakerDoor handleSide="right" />
                <ShakerDoor handleSide="left" />
              </div>
            </div>
            <ToeKick widthClass="w-18" />
          </div>
        </div>
      );
    }

    // 3C. Refrigerator Surround Enclosure 36"
    if (cid.includes("fridge") || cid.includes("ref-enc")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CrownMolding widthClass="w-26" />
            <div className="w-24 flex-1 flex border-x border-slate-300 bg-slate-100 relative shadow-xs">
              {/* Left End Gable Panel */}
              <div className="w-1 h-full bg-slate-300 border-r border-slate-400" />
              <div className="flex-1 flex flex-col justify-between p-0.5">
                {/* Deep 24" Overhead Bridge Cabinet */}
                <div className="w-full h-6 border border-slate-300 bg-white p-0.5 rounded-xs flex gap-0.5">
                  <ShakerDoor handleSide="right" />
                  <ShakerDoor handleSide="left" />
                </div>
                {/* Refrigerator Opening Alcove with French Door Refrigerator Silhouette */}
                <div className="w-full flex-1 border border-slate-300 bg-gradient-to-b from-slate-200 to-slate-300 rounded-xs flex flex-col justify-between p-0.5 mt-0.5 shadow-inner">
                  <div className="w-full flex-1 flex gap-0.5">
                    <div className="flex-1 bg-slate-100 border border-slate-300 rounded-2xs relative">
                      <div className="absolute right-0.5 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-slate-400" />
                    </div>
                    <div className="flex-1 bg-slate-100 border border-slate-300 rounded-2xs relative">
                      <div className="absolute left-0.5 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-slate-400" />
                    </div>
                  </div>
                  <div className="w-full h-4 bg-slate-100 border border-slate-300 rounded-2xs mt-0.5 relative">
                    <div className="absolute inset-x-2 top-1 h-0.5 bg-slate-400" />
                  </div>
                </div>
              </div>
              {/* Right End Gable Panel */}
              <div className="w-1 h-full bg-slate-300 border-l border-slate-400" />
            </div>
            <ToeKick widthClass="w-20" />
          </div>
        </div>
      );
    }

    // 3D. Standard Pantry Cabinet 30" (96"H) - Default
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          <CrownMolding widthClass="w-22" />
          <div className="w-20 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-1 shadow-xs">
            {/* Upper Section */}
            <div className="w-full h-11 flex gap-0.5">
              <ShakerDoor handleSide="right" />
              <ShakerDoor handleSide="left" />
            </div>
            {/* Lower Section */}
            <div className="w-full flex-1 flex gap-0.5">
              <ShakerDoor handleSide="right" />
              <ShakerDoor handleSide="left" />
            </div>
          </div>
          <ToeKick widthClass="w-16" />
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. ISLAND CABINETS & SPECIALTY
  // =========================================================================
  if (cat === "island_cabinet") {
    // 4A. Island Bookcase End Cap 24"
    if (cid.includes("bookcase") || cid.includes("isl-bok")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            <CountertopSlab widthClass="w-24" />
            <div className="w-22 flex-1 bg-white border border-slate-300 p-1 flex flex-col justify-between shadow-xs rounded-xs relative">
              {/* Vertical Beadboard Grooves in Back */}
              <div className="absolute inset-1 flex justify-around pointer-events-none opacity-40">
                <div className="w-[1px] h-full bg-slate-300" />
                <div className="w-[1px] h-full bg-slate-300" />
                <div className="w-[1px] h-full bg-slate-300" />
              </div>
              {/* 3 Open Bookcase Shelves */}
              <div className="w-full flex-1 flex flex-col justify-around z-10">
                <div className="w-full flex justify-around items-end pb-0.5">
                  <div className="w-2 h-4 bg-amber-700 rounded-2xs" />
                  <div className="w-2 h-4.5 bg-sky-700 rounded-2xs" />
                  <div className="w-2 h-3.5 bg-emerald-700 rounded-2xs" />
                </div>
                <div className="w-full h-1 bg-slate-200 border-t border-b border-slate-300" />
                <div className="w-full flex justify-around items-end pb-0.5">
                  <div className="w-3 h-3 rounded-full bg-slate-200 border border-slate-400" />
                  <div className="w-3 h-3 rounded-full bg-slate-200 border border-slate-400" />
                </div>
                <div className="w-full h-1 bg-slate-200 border-t border-b border-slate-300" />
              </div>
            </div>
            <ToeKick widthClass="w-18" />
          </div>
        </div>
      );
    }

    // 4B. American Farmhouse Island 84" (Turned Posts & Wainscoting)
    if (cid.includes("farmhouse") || cid.includes("isl-fh")) {
      return (
        <div className={containerClass} title={item.name}>
          <div className="flex flex-col items-center h-full justify-between py-1">
            {/* Grand Cantilevered Quartz Countertop */}
            <div className="w-30 h-2.5 bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300 rounded-t-xs shadow-xs" />
            <div className="w-28 flex-1 flex justify-between items-stretch">
              {/* Turned Post Left */}
              <div className="w-2 h-full flex flex-col justify-between items-center py-0.5">
                <div className="w-2 h-2 rounded-full bg-amber-700 border border-amber-900" />
                <div className="w-1 flex-1 bg-amber-600" />
                <div className="w-2 h-2 rounded-full bg-amber-700 border border-amber-900" />
              </div>
              {/* Center Beadboard Wainscoting & Working Doors */}
              <div className="flex-1 bg-white border border-slate-300 mx-1 p-0.5 flex flex-col justify-between shadow-xs rounded-xs">
                <div className="w-full h-3 border border-slate-300 bg-[#f8fafc] rounded-2xs flex justify-around items-center">
                  <BrassBarHandle horizontal length="w-3" />
                  <BrassBarHandle horizontal length="w-3" />
                </div>
                <div className="w-full flex-1 flex gap-0.5 mt-0.5">
                  <ShakerDoor handleSide="right" />
                  <ShakerDoor handleSide="left" />
                </div>
              </div>
              {/* Turned Post Right */}
              <div className="w-2 h-full flex flex-col justify-between items-center py-0.5">
                <div className="w-2 h-2 rounded-full bg-amber-700 border border-amber-900" />
                <div className="w-1 flex-1 bg-amber-600" />
                <div className="w-2 h-2 rounded-full bg-amber-700 border border-amber-900" />
              </div>
            </div>
            <ToeKick widthClass="w-24" />
          </div>
        </div>
      );
    }

    // 4C. Seating / Prep Island - Default
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          <div className="w-30 h-2.5 bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300 rounded-t-xs shadow-xs" />
          <div className="w-28 flex-1 bg-white border border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
            <ShakerDoor handleSide="right" />
            <ShakerDoor handleSide="left" />
            <ShakerDoor handleSide="right" />
          </div>
          <ToeKick widthClass="w-24" />
        </div>
      </div>
    );
  }

  // Fallback for any other items
  return (
    <div className={containerClass} title={item.name}>
      <div className="w-20 h-16 border border-slate-300 bg-white p-1 rounded-xs flex flex-col justify-between shadow-xs">
        <div className="w-full h-full border border-slate-200 bg-[#f8fafc] rounded-2xs shadow-inner flex items-center justify-center">
          <span className="text-[9px] font-bold text-slate-600">{item.name}</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. ARCHITECTURAL AMERICAN BATHROOM PREVIEWS
// Renders high-fidelity architectural bathroom vanities, tubs, showers & fixtures
// ============================================================================
export interface AmericanBathroomPreviewProps {
  item: CatalogItem;
  className?: string;
  borderless?: boolean;
}

export function AmericanBathroomPreview({
  item,
  className = "w-full h-28 rounded-lg",
  borderless = false,
}: AmericanBathroomPreviewProps) {
  const cid = item.id.toLowerCase();
  const name = item.name.toLowerCase();

  const containerClass = `${className} relative overflow-hidden ${
    borderless
      ? "bg-transparent border-0 shadow-none p-0"
      : "bg-gradient-to-b from-slate-100 to-slate-200/90 border border-slate-300 shadow-2xs p-2"
  } flex items-center justify-center select-none`;

  // Brass Faucet Silhouette Helper
  const BrassFaucet = () => (
    <div className="flex flex-col items-center -mb-0.5 z-20">
      <div className="w-1.5 h-2.5 border-t-2 border-r-2 border-amber-500 rounded-tr-sm" />
      <div className="w-3 h-0.5 bg-amber-600 rounded-full" />
    </div>
  );

  // Undermount Oval Sink Basin Helper
  const Basin = () => (
    <div className="w-7 h-4 bg-gradient-to-b from-slate-100 to-white border border-slate-300 rounded-full shadow-inner flex items-center justify-center">
      <div className="w-1 h-1 rounded-full bg-slate-400" />
    </div>
  );

  // 1. Clawfoot Cast-Iron Soaking Tub
  if (cid.includes("clawfoot") || name.includes("clawfoot")) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          {/* Telephone Hand Shower Silhouette */}
          <div className="flex flex-col items-center -mb-1">
            <div className="w-2 h-3 border-t-2 border-l-2 border-amber-500 rounded-tl-md" />
          </div>
          {/* Porcelain Slipper Rolled Rim Tub Body */}
          <div className="w-26 h-12 bg-gradient-to-b from-white via-slate-50 to-slate-200 border-2 border-slate-300 rounded-b-2xl rounded-t-xs shadow-md p-1 flex flex-col justify-between relative">
            <div className="w-full h-2 border-b border-slate-300 rounded-full bg-slate-100 shadow-inner flex items-center justify-center">
              <div className="w-1 h-1 rounded-full bg-slate-400" />
            </div>
            <div className="w-full text-center text-[7px] font-bold text-slate-500 tracking-wider uppercase">Cast Iron</div>
          </div>
          {/* Ornate Imperial Ball-and-Claw Feet */}
          <div className="w-24 flex justify-between px-1 -mt-1 z-10">
            <div className="w-2.5 h-3 bg-amber-500 border border-amber-700 rounded-b-full shadow-xs" />
            <div className="w-2.5 h-3 bg-amber-500 border border-amber-700 rounded-b-full shadow-xs" />
          </div>
        </div>
      </div>
    );
  }

  // 2. Freestanding Modern Oval Soaking Tub
  if (cid.includes("tub-freestanding") || (cid.includes("soaking") && !cid.includes("clawfoot"))) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          {/* Floor-Mounted Gooseneck Tub Filler */}
          <div className="self-end pr-3 -mb-1">
            <div className="w-2 h-4 border-t-2 border-l-2 border-slate-700 rounded-tl-md" />
          </div>
          {/* Seamless Oval Tub Vessel */}
          <div className="w-28 h-14 bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300 rounded-3xl shadow-md p-1.5 flex flex-col justify-between items-center">
            <div className="w-22 h-6 border border-slate-300 rounded-full bg-slate-100 shadow-inner flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            </div>
          </div>
          <div className="w-18 h-1 bg-slate-400/40 rounded-full blur-[1px]" />
        </div>
      </div>
    );
  }

  // 3. Alcove Tub 60"
  if (cid.includes("alcove") || (cid.includes("tub") && !cid.includes("clawfoot") && !cid.includes("free"))) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          <div className="w-28 flex-1 border border-slate-300 bg-white rounded-t-xs shadow-md p-1 flex flex-col justify-between">
            <div className="w-full flex-1 border border-slate-300 rounded-xs bg-slate-100 shadow-inner flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            </div>
            {/* Front Skirt / Apron Panel */}
            <div className="w-full h-4 border-t border-slate-300 mt-1 bg-slate-50 flex items-center justify-center">
              <div className="w-20 h-0.5 bg-slate-300" />
            </div>
          </div>
          <div className="w-26 h-1 bg-slate-800 rounded-b-xs" />
        </div>
      </div>
    );
  }

  // 4. Black Grid Steel Walk-In Shower 48"
  if (cid.includes("bgrid") || (cid.includes("shower") && cid.includes("grid"))) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          {/* Overhead Matte Black Rain Showerhead */}
          <div className="flex flex-col items-center -mb-0.5">
            <div className="w-0.5 h-2 bg-slate-800" />
            <div className="w-6 h-1 bg-slate-900 rounded-full shadow-xs" />
          </div>
          {/* Crittall-Style Black Steel Grid Shower Enclosure */}
          <div className="w-24 flex-1 border-2 border-slate-900 bg-gradient-to-tr from-sky-200/40 to-white/70 rounded-t-xs shadow-md p-0.5 grid grid-cols-2 grid-rows-3 gap-0.5 relative overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="border border-slate-800/80 bg-sky-100/30" />
            ))}
            {/* Vertical Black Door Handle */}
            <div className="absolute right-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-slate-900 rounded-full shadow-xs" />
          </div>
          {/* Low-Profile Shower Curb / Base */}
          <div className="w-24 h-2 bg-slate-300 border-x border-b border-slate-400 rounded-b-xs" />
        </div>
      </div>
    );
  }

  // 5. Frameless Glass Walk-In Shower (48" & 60")
  if (cid.includes("shower") || cid.includes("shw")) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          {/* Overhead Rainhead */}
          <div className="flex flex-col items-center -mb-0.5">
            <div className="w-0.5 h-2 bg-amber-600" />
            <div className="w-6 h-1 bg-amber-500 rounded-full shadow-xs" />
          </div>
          {/* Frameless Glass Screen */}
          <div className="w-24 flex-1 border border-sky-300 bg-gradient-to-tr from-sky-200/50 via-sky-100/60 to-white/70 rounded-t-xs shadow-md p-1 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/50 to-transparent pointer-events-none" />
            {/* Brass Glass Hinges & Vertical Bar Handle */}
            <div className="w-1.5 h-2 bg-amber-500 rounded-2xs shadow-xs" />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-amber-500 rounded-full shadow-xs" />
            <div className="w-1.5 h-2 bg-amber-500 rounded-2xs shadow-xs" />
          </div>
          <div className="w-24 h-2 bg-white border border-slate-300 rounded-b-xs shadow-xs" />
        </div>
      </div>
    );
  }

  // 6. Beveled Pivot Vanity Mirror 30"
  if (cid.includes("mirror") || item.renderType === "bath_mirror") {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex items-center justify-center h-full py-1">
          {/* Left Solid Brass Wall Pivot Bracket */}
          <div className="w-1.5 h-4 bg-amber-500 border border-amber-700 rounded-l-xs shadow-xs -mr-0.5 z-20" />
          {/* Beveled Mirror Glass */}
          <div className="w-20 h-22 border-2 border-slate-300 bg-gradient-to-tr from-sky-200/60 via-white to-sky-100/80 rounded-xl shadow-md p-1 relative overflow-hidden flex items-center justify-center">
            <div className="absolute inset-1 border border-slate-300/80 rounded-lg pointer-events-none" />
            <div className="absolute -inset-full bg-gradient-to-tr from-transparent via-white/60 to-transparent rotate-45 pointer-events-none" />
            <div className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">BEVELED</div>
          </div>
          {/* Right Solid Brass Wall Pivot Bracket */}
          <div className="w-1.5 h-4 bg-amber-500 border border-amber-700 rounded-r-xs shadow-xs -ml-0.5 z-20" />
        </div>
      </div>
    );
  }

  // 7. Comfort-Height Elongated Toilet 20"
  if (cid.includes("toilet") || cid.includes("tlt")) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          {/* Water Tank with Dual-Flush Button */}
          <div className="w-14 h-9 border border-slate-300 bg-white rounded-t-sm shadow-sm flex flex-col items-center justify-start pt-1">
            <div className="w-4 h-1.5 bg-slate-300 rounded-full border border-slate-400 flex items-center justify-center">
              <div className="w-1.5 h-0.5 bg-slate-500 rounded-full" />
            </div>
          </div>
          {/* Elongated Bowl & Slow-Close Lid */}
          <div className="w-16 h-11 border border-slate-300 bg-gradient-to-b from-white to-slate-100 rounded-b-2xl rounded-t-xs shadow-md p-1 flex flex-col items-center -mt-1 z-10">
            <div className="w-10 h-7 border border-slate-200 rounded-full bg-slate-50 shadow-inner" />
          </div>
          <div className="w-12 h-1 bg-slate-800 rounded-b-xs" />
        </div>
      </div>
    );
  }

  // 8. Wall-Mounted Towel Warmer Rack 24"
  if (cid.includes("towel") || cid.includes("twl")) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-2">
          <div className="w-16 flex-1 border-x-2 border-slate-700 bg-transparent flex flex-col justify-around px-1 py-1 relative">
            <div className="w-full h-1 bg-gradient-to-r from-slate-400 via-white to-slate-400 rounded-full shadow-xs" />
            <div className="w-full h-1 bg-gradient-to-r from-slate-400 via-white to-slate-400 rounded-full shadow-xs" />
            <div className="w-full h-1 bg-gradient-to-r from-slate-400 via-white to-slate-400 rounded-full shadow-xs" />
            <div className="w-full h-1 bg-gradient-to-r from-slate-400 via-white to-slate-400 rounded-full shadow-xs" />
            {/* Folded Bath Towel */}
            <div className="absolute inset-x-2 top-3 h-5 bg-emerald-100 border border-emerald-300 rounded-xs shadow-xs flex items-center justify-center">
              <span className="text-[6px] font-bold text-emerald-800 uppercase">Plush Linen</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 9. Farmhouse Single Vanity 36" (Apron-front sink + slatted shelf)
  if (cid.includes("vanity-farmhouse") || (cid.includes("vanity") && cid.includes("fh"))) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          <BrassFaucet />
          {/* Calacatta Quartz Vanity Countertop */}
          <div className="w-26 h-2 bg-gradient-to-b from-white to-slate-200 border border-slate-300 rounded-t-xs shadow-xs" />
          {/* Exposed Farmhouse Basin */}
          <div className="w-24 h-5 bg-white border border-slate-300 rounded-xs shadow-xs flex items-center justify-center -mt-0.5 z-10">
            <Basin />
          </div>
          {/* Middle Shaker Drawer */}
          <div className="w-24 h-4 bg-white border border-slate-300 rounded-xs flex items-center justify-center">
            <div className="w-4 h-1 bg-amber-500 rounded-full shadow-xs" />
          </div>
          {/* Open Slatted Bottom Shelf with Folded Towels */}
          <div className="w-24 h-4 border border-slate-300 bg-slate-100 rounded-xs flex justify-around items-center px-1">
            <div className="w-4 h-2.5 bg-white border border-slate-300 rounded-2xs shadow-2xs" />
            <div className="w-4 h-2.5 bg-white border border-slate-300 rounded-2xs shadow-2xs" />
            <div className="w-4 h-2.5 bg-white border border-slate-300 rounded-2xs shadow-2xs" />
          </div>
          <div className="w-20 h-1 bg-slate-800 rounded-b-xs" />
        </div>
      </div>
    );
  }

  // 10. Double Sink Vanity (60" & 72")
  if (cid.includes("double") || cid.includes("60") || cid.includes("72")) {
    return (
      <div className={containerClass} title={item.name}>
        <div className="flex flex-col items-center h-full justify-between py-1">
          {/* Dual Faucets */}
          <div className="w-26 flex justify-around px-2">
            <BrassFaucet />
            <BrassFaucet />
          </div>
          {/* Marble Vanity Top */}
          <div className="w-28 h-2 bg-gradient-to-b from-white to-slate-200 border border-slate-300 rounded-t-xs shadow-xs flex justify-around items-center px-2">
            <div className="w-6 h-1 border border-slate-300 rounded-full bg-slate-100" />
            <div className="w-6 h-1 border border-slate-300 rounded-full bg-slate-100" />
          </div>
          {/* Vanity Carcass: Left Door, Center Drawer Stack, Right Door */}
          <div className="w-26 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex gap-0.5 shadow-xs">
            <div className="flex-1 bg-white border border-slate-300 p-0.5 rounded-xs flex items-center justify-end pr-1 shadow-xs">
              <div className="w-0.5 h-3 bg-amber-500 rounded-full" />
            </div>
            <div className="w-6 flex flex-col justify-between gap-0.5">
              <div className="w-full flex-1 bg-white border border-slate-300 rounded-2xs flex items-center justify-center">
                <div className="w-3 h-0.5 bg-amber-500 rounded-full" />
              </div>
              <div className="w-full flex-1 bg-white border border-slate-300 rounded-2xs flex items-center justify-center">
                <div className="w-3 h-0.5 bg-amber-500 rounded-full" />
              </div>
            </div>
            <div className="flex-1 bg-white border border-slate-300 p-0.5 rounded-xs flex items-center justify-start pl-1 shadow-xs">
              <div className="w-0.5 h-3 bg-amber-500 rounded-full" />
            </div>
          </div>
          <div className="w-22 h-1 bg-slate-800 rounded-b-xs" />
        </div>
      </div>
    );
  }

  // 11. Single Vanity 30" / 36" / 48" - Default
  return (
    <div className={containerClass} title={item.name}>
      <div className="flex flex-col items-center h-full justify-between py-1">
        <BrassFaucet />
        <div className="w-26 h-2 bg-gradient-to-b from-white to-slate-200 border border-slate-300 rounded-t-xs shadow-xs flex items-center justify-center">
          <div className="w-8 h-1 border border-slate-300 rounded-full bg-slate-100" />
        </div>
        <div className="w-24 flex-1 bg-slate-100 border border-slate-300 p-0.5 flex flex-col justify-between gap-0.5 shadow-xs">
          <div className="w-full h-4 border border-slate-300 bg-white rounded-xs flex items-center justify-center">
            <div className="w-4 h-0.5 bg-amber-500 rounded-full" />
          </div>
          <div className="w-full flex-1 flex gap-0.5">
            <div className="flex-1 bg-white border border-slate-300 p-0.5 rounded-xs flex items-center justify-end pr-1">
              <div className="w-0.5 h-3 bg-amber-500 rounded-full" />
            </div>
            <div className="flex-1 bg-white border border-slate-300 p-0.5 rounded-xs flex items-center justify-start pl-1">
              <div className="w-0.5 h-3 bg-amber-500 rounded-full" />
            </div>
          </div>
        </div>
        <div className="w-20 h-1 bg-slate-800 rounded-b-xs" />
      </div>
    </div>
  );
}

// ============================================================================
// 8. ARCHITECTURAL AMERICAN DECOR & ACCENTS PREVIEWS
// Renders high-fidelity architectural kitchen & home accessories
// ============================================================================
export interface AmericanDecorPreviewProps {
  item: CatalogItem;
  className?: string;
  borderless?: boolean;
}

export function AmericanDecorPreview({
  item,
  className = "w-full h-28 rounded-lg",
  borderless = false,
}: AmericanDecorPreviewProps) {
  const cid = item.id.toLowerCase();
  const name = item.name.toLowerCase();

  const containerClass = `${className} relative overflow-hidden ${
    borderless
      ? "bg-transparent border-0 shadow-none p-0"
      : "bg-gradient-to-b from-slate-50 via-slate-100 to-slate-200/90 border border-slate-300 shadow-2xs p-1.5"
  } flex items-center justify-center select-none`;

  // 1. Vintage Persian Runner Rug (30" x 96")
  if (cid.includes("runner") || cid.includes("rug")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 160 80" fill="none">
          <defs>
            <filter id="rugShadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.2" />
            </filter>
            <linearGradient id="persianGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7f1d1d" />
              <stop offset="50%" stopColor="#991b1b" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
          </defs>
          <g filter="url(#rugShadow)">
            {/* Fringe Ends */}
            <line x1="8" y1="14" x2="8" y2="66" stroke="#fef3c7" strokeWidth="2.5" strokeDasharray="1.5,1.5" />
            <line x1="152" y1="14" x2="152" y2="66" stroke="#fef3c7" strokeWidth="2.5" strokeDasharray="1.5,1.5" />
            {/* Rug Body */}
            <rect x="10" y="14" width="140" height="52" rx="1.5" fill="url(#persianGrad)" stroke="#450a0a" strokeWidth="1" />
            {/* Outer Navy Border */}
            <rect x="13" y="17" width="134" height="46" rx="1" fill="#1e3a8a" stroke="#d97706" strokeWidth="0.8" />
            {/* Inner Crimson Field */}
            <rect x="18" y="21" width="124" height="38" rx="0.5" fill="#881337" stroke="#fde68a" strokeWidth="0.6" strokeDasharray="2,2" />
            {/* 3 Traditional Persian Diamond Medallions */}
            {[45, 80, 115].map((mx, idx) => (
              <g key={idx}>
                {/* Stepped Diamond Outer */}
                <polygon points={`${mx},25 ${mx + 11},40 ${mx},55 ${mx - 11},40`} fill="#b45309" stroke="#fef08a" strokeWidth="0.75" />
                {/* Center Navy Star */}
                <polygon points={`${mx},29 ${mx + 7},40 ${mx},51 ${mx - 7},40`} fill="#1e1b4b" stroke="#ffffff" strokeWidth="0.5" />
                <circle cx={mx} cy="40" r="2.2" fill="#fbbf24" />
              </g>
            ))}
            {/* Corner Floral Motifs */}
            <circle cx="23" cy="26" r="2" fill="#d97706" />
            <circle cx="23" cy="54" r="2" fill="#d97706" />
            <circle cx="137" cy="26" r="2" fill="#d97706" />
            <circle cx="137" cy="54" r="2" fill="#d97706" />
          </g>
        </svg>
      </div>
    );
  }

  // 2. Ceiling Hanging Copper Pot Rack
  if (cid.includes("copper-cookware-rack") || cid.includes("pot-rack") || (cid.includes("copper") && cid.includes("rack")) || (cid.includes("pot") && cid.includes("rack"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="copperShine" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="35%" stopColor="#d97706" />
              <stop offset="70%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <filter id="potShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodOpacity="0.25" />
            </filter>
          </defs>
          <g filter="url(#potShadow)">
            {/* Ceiling Mounting Hooks & Chains */}
            <circle cx="32" cy="6" r="2" fill="#334155" />
            <circle cx="88" cy="6" r="2" fill="#334155" />
            <line x1="32" y1="8" x2="32" y2="24" stroke="#1e293b" strokeWidth="1.2" strokeDasharray="1.5,1.5" />
            <line x1="88" y1="8" x2="88" y2="24" stroke="#1e293b" strokeWidth="1.2" strokeDasharray="1.5,1.5" />
            {/* Wrought Iron Oval Rack */}
            <ellipse cx="60" cy="24" rx="44" ry="4.5" fill="#0f172a" stroke="#475569" strokeWidth="1" />
            <ellipse cx="60" cy="24" rx="40" ry="2.5" fill="#1e293b" />
            {/* Hanging Brass S-Hooks */}
            {[26, 48, 72, 94].map((hx, i) => (
              <path key={i} d={`M${hx} 26 Q${hx + 1.5} 30 ${hx} 33`} stroke="#d97706" strokeWidth="1.2" fill="none" />
            ))}
            {/* Pan 1: Small Saucepan */}
            <rect x="25" y="32" width="1.5" height="12" fill="#1e293b" />
            <ellipse cx="26" cy="46" rx="9" ry="8" fill="url(#copperShine)" stroke="#78350f" strokeWidth="0.8" />
            <circle cx="26" cy="46" r="5" fill="#b45309" opacity="0.6" />
            {/* Pan 2: Large Sauté Skillet */}
            <rect x="47" y="32" width="1.8" height="15" fill="#1e293b" />
            <ellipse cx="48" cy="50" rx="13" ry="11" fill="url(#copperShine)" stroke="#78350f" strokeWidth="0.8" />
            <ellipse cx="48" cy="50" rx="8" ry="7" fill="#b45309" opacity="0.6" />
            {/* Pan 3: Deep Stock Pot */}
            <rect x="71" y="32" width="1.8" height="14" fill="#1e293b" />
            <rect x="63" y="44" width="18" height="16" rx="3" fill="url(#copperShine)" stroke="#78350f" strokeWidth="0.8" />
            <rect x="62" y="47" width="20" height="2" rx="0.5" fill="#d97706" />
            {/* Pan 4: Oval Roaster */}
            <rect x="93" y="32" width="1.5" height="13" fill="#1e293b" />
            <ellipse cx="94" cy="47" rx="9.5" ry="8" fill="url(#copperShine)" stroke="#78350f" strokeWidth="0.8" />
          </g>
        </svg>
      </div>
    );
  }

  // 3. Monstera Deliciosa Plant (Architectural Floor Plant)
  if (cid.includes("monstera") || name.includes("monstera")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="monsteraShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="monsteraGradDeep" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#15803d" />
              <stop offset="70%" stopColor="#166534" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
            <linearGradient id="monsteraGradBright" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="60%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
            <linearGradient id="potGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <g filter="url(#monsteraShadow)">
            {/* Mid-Century Walnut Stand Legs */}
            <line x1="34" y1="62" x2="34" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="66" y1="62" x2="66" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="33" y1="78" x2="67" y2="78" stroke="#92400e" strokeWidth="2.5" />
            {/* Ceramic Cylinder Planter Pot */}
            <rect x="36" y="52" width="28" height="26" rx="2" fill="url(#potGrad)" stroke="#cbd5e1" strokeWidth="1" />
            <ellipse cx="50" cy="52" rx="14" ry="3" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.8" />
            {/* Dark Potting Soil */}
            <ellipse cx="50" cy="53" rx="12.5" ry="2.2" fill="#3e2723" />
            {/* Natural Arching Stems (Petioles) */}
            <path d="M50 53 Q40 40 28 26" stroke="#166534" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q58 36 72 24" stroke="#15803d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q48 30 50 14" stroke="#15803d" strokeWidth="2.0" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q34 46 16 42" stroke="#14532d" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q66 48 84 40" stroke="#166534" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            {/* Central Top Mature Monstera Leaf with Natural Perforations */}
            <g transform="translate(50, 14)">
              <path
                d="M0 -12 C10 -10 16 0 12 14 C10 18 6 22 0 24 C-6 22 -10 18 -12 14 C-16 0 -10 -10 0 -12 Z"
                fill="url(#monsteraGradBright)"
                stroke="#14532d"
                strokeWidth="0.75"
              />
              <line x1="0" y1="-10" x2="0" y2="22" stroke="#4ade80" strokeWidth="0.8" opacity="0.8" />
              {/* Slits / Fenestrations */}
              <ellipse cx="5" cy="2" rx="1.4" ry="4.5" fill="#f8fafc" opacity="0.95" transform="rotate(25 5 2)" />
              <ellipse cx="6" cy="11" rx="1.2" ry="3.5" fill="#f8fafc" opacity="0.95" transform="rotate(40 6 11)" />
              <ellipse cx="-5" cy="2" rx="1.4" ry="4.5" fill="#f8fafc" opacity="0.95" transform="rotate(-25 -5 2)" />
              <ellipse cx="-6" cy="11" rx="1.2" ry="3.5" fill="#f8fafc" opacity="0.95" transform="rotate(-40 -6 11)" />
            </g>
            {/* Left Arching Monstera Leaf */}
            <g transform="translate(28, 26) rotate(-28)">
              <path
                d="M0 -10 C9 -8 14 2 10 12 C8 16 5 19 0 20 C-5 19 -8 16 -10 12 C-14 2 -9 -8 0 -10 Z"
                fill="url(#monsteraGradDeep)"
                stroke="#14532d"
                strokeWidth="0.75"
              />
              <line x1="0" y1="-8" x2="0" y2="19" stroke="#86efac" strokeWidth="0.7" opacity="0.8" />
              <ellipse cx="4.5" cy="2" rx="1.2" ry="4" fill="#f8fafc" opacity="0.95" transform="rotate(30 4.5 2)" />
              <ellipse cx="-4.5" cy="3" rx="1.2" ry="4" fill="#f8fafc" opacity="0.95" transform="rotate(-30 -4.5 3)" />
            </g>
            {/* Right Arching Monstera Leaf */}
            <g transform="translate(72, 24) rotate(26)">
              <path
                d="M0 -10 C9 -8 14 2 10 12 C8 16 5 19 0 20 C-5 19 -8 16 -10 12 C-14 2 -9 -8 0 -10 Z"
                fill="url(#monsteraGradBright)"
                stroke="#14532d"
                strokeWidth="0.75"
              />
              <line x1="0" y1="-8" x2="0" y2="19" stroke="#4ade80" strokeWidth="0.7" opacity="0.8" />
              <ellipse cx="4.5" cy="2" rx="1.2" ry="4" fill="#f8fafc" opacity="0.95" transform="rotate(30 4.5 2)" />
              <ellipse cx="-4.5" cy="3" rx="1.2" ry="4" fill="#f8fafc" opacity="0.95" transform="rotate(-30 -4.5 3)" />
            </g>
            {/* Low Left Cascading Leaf */}
            <g transform="translate(16, 42) rotate(-55)">
              <path
                d="M0 -7 C7 -5 11 1 8 9 C6 12 4 14 0 15 C-4 14 -6 12 -8 9 C-11 1 -7 -5 0 -7 Z"
                fill="url(#monsteraGradDeep)"
                stroke="#0f3d1e"
                strokeWidth="0.6"
              />
              <line x1="0" y1="-6" x2="0" y2="14" stroke="#86efac" strokeWidth="0.6" opacity="0.8" />
            </g>
            {/* Low Right Cascading Leaf */}
            <g transform="translate(84, 40) rotate(52)">
              <path
                d="M0 -7 C7 -5 11 1 8 9 C6 12 4 14 0 15 C-4 14 -6 12 -8 9 C-11 1 -7 -5 0 -7 Z"
                fill="url(#monsteraGradDeep)"
                stroke="#0f3d1e"
                strokeWidth="0.6"
              />
              <line x1="0" y1="-6" x2="0" y2="14" stroke="#86efac" strokeWidth="0.6" opacity="0.8" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 4. Fiddle Leaf Fig Tree (60" Potted Architectural Tree)
  if (cid.includes("fiddle") || cid.includes("fig") || name.includes("fig")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="figShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="figLeafGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#15803d" />
              <stop offset="50%" stopColor="#166534" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
            <linearGradient id="figLeafLight" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="60%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
          </defs>
          <g filter="url(#figShadow)">
            {/* Walnut Wooden Plant Stand */}
            <line x1="35" y1="64" x2="35" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="65" y1="64" x2="65" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="34" y1="80" x2="66" y2="80" stroke="#92400e" strokeWidth="2.5" />
            {/* Ribbed Ceramic Pot */}
            <rect x="36" y="54" width="28" height="24" rx="2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <ellipse cx="50" cy="54" rx="14" ry="2.8" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.8" />
            <ellipse cx="50" cy="54.5" rx="12.5" ry="2.2" fill="#3e2723" />
            {/* Sculptural Woody Tree Trunk & Branches */}
            <path d="M50 54 Q49 42 50 34" stroke="#5c4033" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <path d="M50 34 Q42 26 36 18" stroke="#5c4033" strokeWidth="2.0" fill="none" strokeLinecap="round" />
            <path d="M50 34 Q58 26 64 16" stroke="#5c4033" strokeWidth="2.0" fill="none" strokeLinecap="round" />
            <path d="M50 34 Q50 22 50 12" stroke="#5c4033" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            {/* Layered Violin (Lyrate) Leaves */}
            {/* Top Leaves */}
            <path d="M50 8 C44 9 42 16 46 20 C43 23 45 28 50 28 C55 28 57 23 54 20 C58 16 56 9 50 8 Z" fill="url(#figLeafLight)" stroke="#14532d" strokeWidth="0.6" />
            <line x1="50" y1="9" x2="50" y2="28" stroke="#86efac" strokeWidth="0.7" />
            {/* Left Top Leaf */}
            <path d="M36 14 C30 16 30 23 34 26 C32 29 35 34 40 33 C44 32 45 27 42 24 C45 20 42 13 36 14 Z" fill="url(#figLeafGrad)" stroke="#14532d" strokeWidth="0.6" />
            <line x1="36" y1="15" x2="40" y2="33" stroke="#86efac" strokeWidth="0.6" />
            {/* Right Top Leaf */}
            <path d="M64 12 C58 13 58 20 62 23 C60 26 63 31 68 30 C72 29 73 24 70 21 C73 17 70 11 64 12 Z" fill="url(#figLeafLight)" stroke="#14532d" strokeWidth="0.6" />
            <line x1="64" y1="13" x2="68" y2="30" stroke="#86efac" strokeWidth="0.6" />
            {/* Mid-Tier Broad Leaves */}
            <path d="M26 24 C18 26 18 35 24 39 C21 43 25 50 32 48 C37 46 38 39 34 35 C38 30 34 22 26 24 Z" fill="url(#figLeafGrad)" stroke="#0f3d1e" strokeWidth="0.6" />
            <path d="M74 22 C66 23 66 32 72 36 C69 40 73 47 80 45 C85 43 86 36 82 32 C86 27 82 20 74 22 Z" fill="url(#figLeafGrad)" stroke="#0f3d1e" strokeWidth="0.6" />
            <path d="M48 24 C40 26 40 34 46 38 C43 42 47 48 53 47 C58 46 59 39 56 35 C60 30 56 23 48 24 Z" fill="url(#figLeafLight)" stroke="#14532d" strokeWidth="0.6" />
          </g>
        </svg>
      </div>
    );
  }

  // 5. Snake Plant (Sansevieria Variegated)
  if (cid.includes("snake") || name.includes("snake")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="snakeShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="snakeBladeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#15803d" />
              <stop offset="50%" stopColor="#166534" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
          </defs>
          <g filter="url(#snakeShadow)">
            {/* Modern Fluted White Pot on Wood Legs */}
            <line x1="36" y1="68" x2="36" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="64" y1="68" x2="64" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="35" y1="80" x2="65" y2="80" stroke="#92400e" strokeWidth="2.5" />
            <rect x="36" y="58" width="28" height="20" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <ellipse cx="50" cy="58" rx="14" ry="2.6" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.8" />
            <ellipse cx="50" cy="58.5" rx="12.5" ry="2" fill="#3e2723" />
            {/* Variegated Upright Sword Blades with Yellow Margins */}
            {[
              { x: 50, h: 50, arch: 0, w: 5.5 },
              { x: 44, h: 44, arch: -4, w: 5.0 },
              { x: 56, h: 46, arch: 4, w: 5.0 },
              { x: 38, h: 36, arch: -8, w: 4.8 },
              { x: 62, h: 38, arch: 8, w: 4.8 },
              { x: 33, h: 28, arch: -12, w: 4.2 },
              { x: 67, h: 30, arch: 12, w: 4.2 },
            ].map((blade, i) => {
              const topY = 58 - blade.h;
              const topX = blade.x + blade.arch;
              return (
                <g key={i}>
                  {/* Outer Golden Margin */}
                  <path
                    d={`M${blade.x - blade.w / 2} 58 Q${blade.x - blade.w / 2 + blade.arch * 0.4} ${topY + blade.h * 0.5} ${topX} ${topY} Q${blade.x + blade.w / 2 + blade.arch * 0.4} ${topY + blade.h * 0.5} ${blade.x + blade.w / 2} 58 Z`}
                    fill="#facc15"
                  />
                  {/* Inner Dark Green Banded Body */}
                  <path
                    d={`M${blade.x - blade.w / 2 + 1} 58 Q${blade.x - blade.w / 2 + 1 + blade.arch * 0.4} ${topY + blade.h * 0.5} ${topX} ${topY + 1.5} Q${blade.x + blade.w / 2 - 1 + blade.arch * 0.4} ${topY + blade.h * 0.5} ${blade.x + blade.w / 2 - 1} 58 Z`}
                    fill="url(#snakeBladeGrad)"
                  />
                  {/* Tiger Stripe Chevron Marks */}
                  <line x1={blade.x - 1} y1={topY + blade.h * 0.3} x2={blade.x + 1} y2={topY + blade.h * 0.3} stroke="#14532d" strokeWidth="0.8" />
                  <line x1={blade.x - 1.2} y1={topY + blade.h * 0.5} x2={blade.x + 1.2} y2={topY + blade.h * 0.5} stroke="#14532d" strokeWidth="0.8" />
                  <line x1={blade.x - 1} y1={topY + blade.h * 0.7} x2={blade.x + 1} y2={topY + blade.h * 0.7} stroke="#14532d" strokeWidth="0.8" />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    );
  }

  // 6. Fluted Glass Tabletop Flower Vase (Blush Peonies & Eucalyptus)
  if (cid.includes("table-flowers") || cid.includes("flower") || name.includes("flower")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="vaseShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="glassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.6" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.6" />
            </linearGradient>
            <linearGradient id="waterGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <g filter="url(#vaseShadow)">
            {/* Submerged Green Stems Inside Glass Vase */}
            <path d="M46 54 L44 82" stroke="#166534" strokeWidth="1.8" />
            <path d="M50 54 L50 84" stroke="#15803d" strokeWidth="1.8" />
            <path d="M54 54 L57 82" stroke="#14532d" strokeWidth="1.8" />
            {/* Water Inside Vase */}
            <rect x="36" y="58" width="28" height="26" rx="2" fill="url(#waterGrad)" />
            <ellipse cx="50" cy="58" rx="14" ry="2.5" fill="#38bdf8" opacity="0.6" />
            {/* Fluted Ribbed Glass Cylinder Vase */}
            <rect x="36" y="52" width="28" height="34" rx="2.5" fill="url(#glassGrad)" stroke="#7dd3fc" strokeWidth="1" />
            <ellipse cx="50" cy="52" rx="14" ry="2.8" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="0.8" />
            {/* Fluted Vertical Highlights on Glass */}
            <line x1="42" y1="53" x2="42" y2="84" stroke="#ffffff" strokeWidth="0.8" opacity="0.7" />
            <line x1="50" y1="53" x2="50" y2="84" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
            <line x1="58" y1="53" x2="58" y2="84" stroke="#ffffff" strokeWidth="0.8" opacity="0.7" />
            {/* Silver-Dollar Eucalyptus Sprigs */}
            <g stroke="#166534" strokeWidth="1.2" fill="#546c4f">
              <path d="M46 50 Q32 38 24 28" fill="none" />
              <ellipse cx="24" cy="28" rx="4.5" ry="3.5" fill="#546c4f" stroke="#334d30" strokeWidth="0.6" />
              <ellipse cx="30" cy="34" rx="4.2" ry="3.2" fill="#658060" stroke="#334d30" strokeWidth="0.6" />
              <ellipse cx="38" cy="42" rx="4.0" ry="3.0" fill="#546c4f" stroke="#334d30" strokeWidth="0.6" />
              <path d="M54 50 Q68 38 76 28" fill="none" />
              <ellipse cx="76" cy="28" rx="4.5" ry="3.5" fill="#546c4f" stroke="#334d30" strokeWidth="0.6" />
              <ellipse cx="70" cy="34" rx="4.2" ry="3.2" fill="#658060" stroke="#334d30" strokeWidth="0.6" />
              <ellipse cx="62" cy="42" rx="4.0" ry="3.0" fill="#546c4f" stroke="#334d30" strokeWidth="0.6" />
            </g>
            {/* Center Rose / Peony Blooms with Overlapping Petals */}
            {/* Left Blush Peony */}
            <g transform="translate(38, 38)">
              <circle cx="0" cy="0" r="10" fill="#fbcfe8" stroke="#f472b6" strokeWidth="0.8" />
              <circle cx="-1" cy="0" r="7.5" fill="#f472b6" opacity="0.5" />
              <circle cx="0" cy="0" r="5" fill="#db2777" opacity="0.4" />
              <circle cx="0" cy="0" r="2.5" fill="#fef08a" />
            </g>
            {/* Right White Garden Ranunculus */}
            <g transform="translate(62, 38)">
              <circle cx="0" cy="0" r="9.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
              <circle cx="0" cy="0" r="7" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="0.6" />
              <circle cx="0" cy="0" r="4.5" fill="#fef08a" opacity="0.6" />
              <circle cx="0" cy="0" r="2" fill="#eab308" />
            </g>
            {/* Crown Apex Rose */}
            <g transform="translate(50, 26)">
              <circle cx="0" cy="0" r="11" fill="#f472b6" stroke="#db2777" strokeWidth="0.8" />
              <circle cx="0" cy="0" r="8" fill="#fbcfe8" />
              <circle cx="0" cy="0" r="5" fill="#f43f5e" opacity="0.4" />
              <circle cx="0" cy="0" r="2.8" fill="#fef08a" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 7. Handcrafted Olive Branches & Urn
  if (cid.includes("olive") || name.includes("olive")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="oliveShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="charcoalUrn" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <g filter="url(#oliveShadow)">
            {/* Charcoal Stoneware Urn with Loop Handles */}
            <path d="M35 56 C32 64 34 78 40 86 L60 86 C66 78 68 64 65 56 Z" fill="url(#charcoalUrn)" stroke="#475569" strokeWidth="1" />
            <ellipse cx="50" cy="56" rx="15" ry="3" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
            {/* Loop Handles on Left & Right */}
            <path d="M34 60 C27 60 27 72 35 74" stroke="#334155" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M66 60 C73 60 73 72 65 74" stroke="#334155" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Natural Arching Olive Branches */}
            <path d="M50 56 Q36 38 20 20" stroke="#5c4033" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M50 56 Q52 34 54 12" stroke="#5c4033" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M50 56 Q66 38 82 22" stroke="#5c4033" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            {/* Silvery Sage Olive Leaves */}
            {[
              { x: 20, y: 20, r: -40 },
              { x: 26, y: 27, r: -35 },
              { x: 34, y: 36, r: -30 },
              { x: 54, y: 12, r: 0 },
              { x: 52, y: 22, r: 5 },
              { x: 51, y: 34, r: -5 },
              { x: 82, y: 22, r: 35 },
              { x: 74, y: 30, r: 30 },
              { x: 64, y: 40, r: 25 },
            ].map((lf, i) => (
              <g key={i} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.r})`}>
                <ellipse cx="0" cy="0" rx="3.0" ry="7.5" fill={i % 2 === 0 ? "#4d6b47" : "#748e63"} stroke="#2e422a" strokeWidth="0.5" />
                <line x1="0" y1="-6" x2="0" y2="6" stroke="#a7f3d0" strokeWidth="0.5" opacity="0.7" />
              </g>
            ))}
            {/* Dark Ripe Kalamata Olives */}
            <ellipse cx="28" cy="33" rx="2.2" ry="3.2" fill="#1c1917" stroke="#44403c" strokeWidth="0.5" />
            <ellipse cx="70" cy="36" rx="2.2" ry="3.2" fill="#1c1917" stroke="#44403c" strokeWidth="0.5" />
            <ellipse cx="49" cy="27" rx="2.2" ry="3.2" fill="#1c1917" stroke="#44403c" strokeWidth="0.5" />
          </g>
        </svg>
      </div>
    );
  }

  // 8. Footed Carrara Marble Fruit Bowl (or Lemon Pedestal Bowl)
  if (cid.includes("bowl") || cid.includes("fruit") || cid.includes("lemon")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <filter id="bowlShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.2" />
            </filter>
            <linearGradient id="marbleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <g filter="url(#bowlShadow)">
            {/* Footed Pedestal Base */}
            <ellipse cx="60" cy="70" rx="18" ry="4" fill="url(#marbleGrad)" stroke="#cbd5e1" strokeWidth="1" />
            <path d="M54 70 L56 56 L64 56 L66 70 Z" fill="url(#marbleGrad)" stroke="#cbd5e1" strokeWidth="0.8" />
            {/* Sculptural Footed Marble Bowl */}
            <path d="M24 40 C26 58 40 62 60 62 C80 62 94 58 96 40 Z" fill="url(#marbleGrad)" stroke="#cbd5e1" strokeWidth="1.2" />
            <ellipse cx="60" cy="40" rx="36" ry="6.5" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
            {/* Marble Veining Accents */}
            <path d="M38 46 Q48 54 62 52 T84 46" stroke="#94a3b8" strokeWidth="0.75" fill="none" opacity="0.6" />
            {/* Fresh Fruits: Granny Smith Apple, Lemons, Bosc Pear */}
            {/* Green Apple */}
            <g transform="translate(48, 34)">
              <circle cx="0" cy="0" r="9" fill="#65a30d" stroke="#3f6212" strokeWidth="0.8" />
              <circle cx="-2" cy="-2" r="3" fill="#84cc16" opacity="0.6" />
              <line x1="0" y1="-8" x2="1" y2="-12" stroke="#3e2723" strokeWidth="1.2" />
            </g>
            {/* Sunny Yellow Lemon with Leaf */}
            <g transform="translate(70, 35) rotate(15)">
              <ellipse cx="0" cy="0" rx="9" ry="7.5" fill="#facc15" stroke="#ca8a04" strokeWidth="0.8" />
              <ellipse cx="-2" cy="-2" r="2.5" fill="#fef08a" opacity="0.7" />
              <ellipse cx="8" cy="-5" rx="3.5" ry="1.8" fill="#15803d" transform="rotate(-30 8 -5)" />
            </g>
            {/* Front Lemon */}
            <g transform="translate(58, 42)">
              <ellipse cx="0" cy="0" rx="8.5" ry="6.5" fill="#eab308" stroke="#a16207" strokeWidth="0.8" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 9. Fine Art Gallery Paintings (Landscape, Abstract, Bauhaus)
  if (cid.includes("art") || cid.includes("canvas") || cid.includes("framed") || item.renderType === "decor_wall_art") {
    const isLandscape = cid.includes("landscape") || name.includes("landscape") || item.artStyle === "landscape";
    const isBauhaus = cid.includes("bauhaus") || name.includes("bauhaus") || item.artStyle === "bauhaus";

    return (
      <div className={containerClass} title={item.name}>
        <div className={`w-20 h-24 rounded-xs shadow-md p-1.5 flex flex-col justify-between relative overflow-hidden ${
          isLandscape
            ? "border-[3px] border-[#ca8a04] bg-[#fefce8]" // Champagne Brass Gallery Frame
            : isBauhaus
            ? "border-[3px] border-[#0f172a] bg-[#ffffff]" // Minimalist Black Metal Frame
            : "border-[3.5px] border-[#78350f] bg-[#fffbeb]" // Natural American Walnut Floating Frame
        }`}>
          {/* Inner Canvas */}
          <div className="w-full flex-1 border border-slate-300 rounded-2xs overflow-hidden relative bg-white">
            {isLandscape ? (
              // Fine Art Misty Pine Mountain Landscape
              <svg className="w-full h-full" viewBox="0 0 60 70" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="dawnSky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fed7aa" />
                    <stop offset="50%" stopColor="#ffedd5" />
                    <stop offset="100%" stopColor="#e0e7ff" />
                  </linearGradient>
                </defs>
                <rect width="60" height="70" fill="url(#dawnSky)" />
                {/* Sun Glow */}
                <circle cx="30" cy="28" r="10" fill="#fde047" opacity="0.6" />
                {/* Distant Mountains */}
                <polygon points="-5,50 20,32 45,52 65,40 65,70 -5,70" fill="#93c5fd" opacity="0.5" />
                <polygon points="-5,56 32,38 65,58 65,70 -5,70" fill="#3b82f6" opacity="0.4" />
                {/* Forefront Forest Evergreen Pines */}
                <polygon points="5,70 12,48 19,70" fill="#14532d" />
                <polygon points="16,70 24,42 32,70" fill="#166534" />
                <polygon points="28,70 38,46 48,70" fill="#14532d" />
                <polygon points="42,70 50,52 58,70" fill="#15803d" />
              </svg>
            ) : isBauhaus ? (
              // Bauhaus Modernist Arches
              <svg className="w-full h-full" viewBox="0 0 60 70" preserveAspectRatio="none">
                <rect width="60" height="70" fill="#f8fafc" />
                <path d="M10 70 C10 38 50 38 50 70 Z" fill="#1e3a8a" />
                <circle cx="30" cy="24" r="14" fill="#dc2626" />
                <path d="M20 70 C20 50 40 50 40 70 Z" fill="#facc15" />
                <line x1="5" y1="35" x2="55" y2="35" stroke="#0f172a" strokeWidth="1.5" />
              </svg>
            ) : (
              // Warm Minimalist Neutral Abstract Composition
              <svg className="w-full h-full" viewBox="0 0 60 70" preserveAspectRatio="none">
                <rect width="60" height="70" fill="#fafaf9" />
                <circle cx="30" cy="26" r="15" fill="#ea580c" opacity="0.85" />
                <path d="M12 70 C12 44 48 44 48 70 Z" fill="#78350f" opacity="0.9" />
                <circle cx="44" cy="20" r="6" fill="#1c1917" />
                <path d="M5 58 Q30 48 55 58" stroke="#1c1917" strokeWidth="1.2" fill="none" />
              </svg>
            )}
          </div>
          {/* Gallery Plaque Subtitle */}
          <div className="text-[6px] text-slate-500 font-serif text-center mt-1 truncate italic">
            {item.name}
          </div>
        </div>
      </div>
    );
  }

  // 10. Solid Walnut Floating Wall Display Shelf
  if (cid.includes("shelf") || name.includes("shelf")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 75" fill="none">
          <defs>
            <filter id="shelfShadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.25" />
            </filter>
            <linearGradient id="walnutWood" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#451a03" />
              <stop offset="50%" stopColor="#78350f" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <g filter="url(#shelfShadow)">
            {/* Trailing Ivy Leaves Hanging Down from Shelf */}
            <path d="M30 46 Q28 58 32 68" stroke="#166534" strokeWidth="1" fill="none" />
            <ellipse cx="28" cy="54" rx="2.5" ry="3.5" fill="#15803d" transform="rotate(-20 28 54)" />
            <ellipse cx="33" cy="62" rx="2.2" ry="3.0" fill="#22c55e" transform="rotate(25 33 62)" />
            <ellipse cx="31" cy="68" rx="2.0" ry="2.8" fill="#166534" />
            {/* Stack of 3 Art Books on Left */}
            <rect x="68" y="38" width="22" height="4" rx="0.5" fill="#1e3a8a" stroke="#0f172a" strokeWidth="0.5" />
            <rect x="70" y="34" width="20" height="4" rx="0.5" fill="#b91c1c" stroke="#450a0a" strokeWidth="0.5" />
            <rect x="72" y="30" width="18" height="4" rx="0.5" fill="#d97706" stroke="#78350f" strokeWidth="0.5" />
            {/* Miniature Potted Succulent */}
            <rect x="25" y="34" width="10" height="10" rx="1" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.75" />
            <circle cx="30" cy="32" r="4" fill="#10b981" stroke="#047857" strokeWidth="0.5" />
            {/* Donut Ceramic Vase */}
            <ellipse cx="50" cy="36" rx="6" ry="7" fill="#f5ebe0" stroke="#d5c7b8" strokeWidth="0.8" />
            <circle cx="50" cy="36" r="2.5" fill="#f8fafc" />
            {/* Solid Walnut Floating Shelf (2" Profile) */}
            <rect x="10" y="44" width="100" height="7" rx="1" fill="url(#walnutWood)" stroke="#270e02" strokeWidth="0.8" />
            <rect x="10" y="44" width="100" height="1.5" fill="#9a3412" opacity="0.4" />
          </g>
        </svg>
      </div>
    );
  }

  // 11. Sculptural Pampas Donut Ceramic Vase
  if (cid.includes("pampas") || (cid.includes("vase") && cid.includes("ceramic"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="pampasShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="donutStone" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fdfbf7" />
              <stop offset="50%" stopColor="#f5ebe0" />
              <stop offset="100%" stopColor="#e6ccb2" />
            </linearGradient>
          </defs>
          <g filter="url(#pampasShadow)">
            {/* Fluffy Cream Pampas Grass Plumes */}
            {[
              { angle: -22, x: 42, h: 42 },
              { angle: -8, x: 47, h: 48 },
              { angle: 6, x: 53, h: 50 },
              { angle: 20, x: 58, h: 44 },
            ].map((pm, i) => (
              <g key={i} transform={`translate(${pm.x}, 54) rotate(${pm.angle})`}>
                <line x1="0" y1="0" x2="0" y2={-pm.h} stroke="#d4a373" strokeWidth="1.2" />
                {/* Feathery Plume Envelope */}
                <ellipse cx="0" cy={-pm.h * 0.65} rx="4.5" ry={pm.h * 0.38} fill="#fef3c7" opacity="0.9" />
                <path
                  d={`M0 ${-pm.h} Q-4 ${-pm.h * 0.7} 0 ${-pm.h * 0.3} Q4 ${-pm.h * 0.7} 0 ${-pm.h}`}
                  fill="#fef9c3"
                  stroke="#fde68a"
                  strokeWidth="0.5"
                />
              </g>
            ))}
            {/* Nordic Ceramic Donut Ring Vase */}
            <circle cx="50" cy="64" r="19" fill="url(#donutStone)" stroke="#d5c7b8" strokeWidth="1" />
            <circle cx="50" cy="64" r="8" fill="#f8fafc" stroke="#d5c7b8" strokeWidth="0.8" />
            {/* Neck Opening */}
            <rect x="44" y="44" width="12" height="4" rx="1.5" fill="#f5ebe0" stroke="#d5c7b8" strokeWidth="0.8" />
          </g>
        </svg>
      </div>
    );
  }

  // 12. Artisan Cutting Boards Stack & Charcuterie
  if (cid.includes("cutting") || cid.includes("board") || cid.includes("charcuterie")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 110 80" fill="none">
          <defs>
            <filter id="boardShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
          </defs>
          <g filter="url(#boardShadow)">
            {/* Board 1: Round Maple Board with Hanging Hole */}
            <circle cx="38" cy="45" r="24" fill="#fed7aa" stroke="#c2410c" strokeWidth="1" />
            <circle cx="38" cy="26" r="3" fill="#ffffff" stroke="#c2410c" strokeWidth="0.8" />
            {/* Board 2: Carrara Marble Paddle with Brass Ring */}
            <rect x="42" y="22" width="26" height="44" rx="4" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
            <rect x="52" y="14" width="6" height="10" rx="1" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="55" cy="18" r="1.8" fill="#d97706" />
            <path d="M46 32 Q54 44 64 36" stroke="#94a3b8" strokeWidth="0.75" fill="none" opacity="0.6" />
            {/* Board 3: Walnut End-Grain Butcher Block */}
            <rect x="58" y="32" width="36" height="38" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1" />
            {/* End-grain checkerboard grid */}
            <g stroke="#451a03" strokeWidth="0.5" opacity="0.5">
              <line x1="58" y1="44" x2="94" y2="44" />
              <line x1="58" y1="56" x2="94" y2="56" />
              <line x1="70" y1="32" x2="70" y2="70" />
              <line x1="82" y1="32" x2="82" y2="70" />
            </g>
            {/* Carved Juice Groove */}
            <rect x="61" y="35" width="30" height="32" rx="1" stroke="#3b1502" strokeWidth="0.6" fill="none" opacity="0.7" />
          </g>
        </svg>
      </div>
    );
  }

  // 13. Glazed Stoneware Utensil Crock with Spoons & Whisk
  if (cid.includes("crock") || cid.includes("utensil")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 85" fill="none">
          <defs>
            <filter id="crockShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
          </defs>
          <g filter="url(#crockShadow)">
            {/* Utensils Rising Out of Crock */}
            {/* Beechwood Cooking Spoon */}
            <g transform="translate(42, 34) rotate(-14)">
              <rect x="-1" y="-24" width="2.2" height="26" fill="#d97706" rx="0.5" />
              <ellipse cx="0" cy="-26" rx="4.5" ry="6.5" fill="#f59e0b" stroke="#b45309" strokeWidth="0.75" />
            </g>
            {/* Silicone Turner Spatula */}
            <g transform="translate(58, 34) rotate(16)">
              <rect x="-1" y="-22" width="2" height="24" fill="#78350f" rx="0.5" />
              <rect x="-4.5" y="-30" width="9" height="10" rx="1.5" fill="#0284c7" stroke="#0369a1" strokeWidth="0.75" />
              <line x1="-2" y1="-28" x2="-2" y2="-22" stroke="#ffffff" strokeWidth="0.6" opacity="0.8" />
              <line x1="2" y1="-28" x2="2" y2="-22" stroke="#ffffff" strokeWidth="0.6" opacity="0.8" />
            </g>
            {/* Stainless Steel Wire Balloon Whisk */}
            <g transform="translate(50, 32)">
              <rect x="-1" y="-20" width="2" height="22" fill="#94a3b8" />
              <ellipse cx="0" cy="-25" rx="5" ry="8" stroke="#64748b" strokeWidth="0.8" fill="none" />
              <ellipse cx="0" cy="-25" rx="2.5" ry="8" stroke="#64748b" strokeWidth="0.8" fill="none" />
            </g>
            {/* Two-Tone Glazed Stoneware Crock Body */}
            <rect x="34" y="38" width="32" height="38" rx="3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            {/* Dipped Raw Clay Base */}
            <path d="M34 64 L34 73 C34 74.5 35.5 76 37 76 L63 76 C64.5 76 66 74.5 66 73 L66 64 Z" fill="#b45309" opacity="0.85" />
            {/* Top Rim & Stamped Kitchen Emblem */}
            <rect x="33" y="36" width="34" height="4" rx="1" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />
            <ellipse cx="50" cy="51" rx="8" ry="4" stroke="#94a3b8" strokeWidth="0.6" fill="none" />
            <text x="50" y="52.5" fontSize="4.5" fontFamily="serif" fill="#64748b" textAnchor="middle" fontWeight="bold">UTENSILS</text>
          </g>
        </svg>
      </div>
    );
  }

  // 14. Graduated Solid Brass Taper Candle Trio
  if (cid.includes("candle") || name.includes("candle")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 120 90" fill="none">
          <defs>
            <filter id="candleShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="35%" stopColor="#d4af37" />
              <stop offset="70%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <radialGradient id="flameGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.8" />
              <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g filter="url(#candleShadow)">
            {/* Table Surface Reflection Line */}
            <ellipse cx="60" cy="84" rx="48" ry="3.5" fill="#e2e8f0" opacity="0.6" />

            {/* Candle Trio: Staggered Heights (Left: 14" Tall, Center: 12" Medium, Right: 10" Short) */}
            {[
              { x: 32, baseW: 16, holderH: 34, waxH: 26, flameY: 17 },
              { x: 60, baseW: 15, holderH: 28, waxH: 24, flameY: 25 },
              { x: 88, baseW: 14, holderH: 22, waxH: 22, flameY: 33 },
            ].map((c, i) => (
              <g key={i}>
                {/* Stepped Weighted Brass Base */}
                <ellipse cx={c.x} cy="82" rx={c.baseW / 2} ry="3" fill="url(#brassGrad)" stroke="#78350f" strokeWidth="0.6" />
                <rect x={c.x - c.baseW / 2 + 1} y="80" width={c.baseW - 2} height="2" fill="url(#brassGrad)" />
                <ellipse cx={c.x} cy="80" rx={c.baseW / 2 - 1} ry="2.2" fill="#fef08a" opacity="0.7" />

                {/* Turned Baluster Slender Stem */}
                <line x1={c.x} y1="80" x2={c.x} y2={80 - c.holderH} stroke="url(#brassGrad)" strokeWidth="2.4" strokeLinecap="round" />
                {/* Decorative Baluster Bead Rings */}
                <circle cx={c.x} cy={80 - c.holderH * 0.3} r="2.2" fill="url(#brassGrad)" stroke="#78350f" strokeWidth="0.5" />
                <circle cx={c.x} cy={80 - c.holderH * 0.65} r="1.8" fill="url(#brassGrad)" stroke="#78350f" strokeWidth="0.5" />

                {/* Flared Tulip Candle Cup (Bobeche) */}
                <path
                  d={`M${c.x - 4} ${80 - c.holderH} C${c.x - 5} ${80 - c.holderH - 4} ${c.x - 3} ${80 - c.holderH - 5} ${c.x - 3.5} ${80 - c.holderH - 6} L${c.x + 3.5} ${80 - c.holderH - 6} C${c.x + 3} ${80 - c.holderH - 5} ${c.x + 5} ${80 - c.holderH - 4} ${c.x + 4} ${80 - c.holderH} Z`}
                  fill="url(#brassGrad)"
                  stroke="#78350f"
                  strokeWidth="0.6"
                />

                {/* Ivory Wax Taper Candle */}
                <rect
                  x={c.x - 2}
                  y={80 - c.holderH - 6 - c.waxH}
                  width="4"
                  height={c.waxH}
                  rx="0.8"
                  fill="#fffbeb"
                  stroke="#fef3c7"
                  strokeWidth="0.6"
                />
                <ellipse cx={c.x} cy={80 - c.holderH - 6 - c.waxH} rx="2" ry="0.8" fill="#ffffff" />

                {/* Cotton Wick */}
                <line
                  x1={c.x}
                  y1={80 - c.holderH - 6 - c.waxH}
                  x2={c.x}
                  y2={80 - c.holderH - 6 - c.waxH - 3}
                  stroke="#18181b"
                  strokeWidth="0.8"
                />

                {/* Soft Radial Ambient Halo Glow */}
                <circle cx={c.x} cy={c.flameY} r="9" fill="url(#flameGlow)" />

                {/* Teardrop Candle Flame with Inner Yellow Core */}
                <path
                  d={`M${c.x} ${c.flameY - 6} C${c.x + 2.5} ${c.flameY - 2} ${c.x + 2.5} ${c.flameY + 2} ${c.x} ${c.flameY + 3} C${c.x - 2.5} ${c.flameY + 2} ${c.x - 2.5} ${c.flameY - 2} ${c.x} ${c.flameY - 6} Z`}
                  fill="#f59e0b"
                />
                <path
                  d={`M${c.x} ${c.flameY - 3} C${c.x + 1.2} ${c.flameY} ${c.x + 1.2} ${c.flameY + 2} ${c.x} ${c.flameY + 2.5} C${c.x - 1.2} ${c.flameY + 2} ${c.x - 1.2} ${c.flameY} ${c.x} ${c.flameY - 3} Z`}
                  fill="#fef08a"
                />
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  }

  // 15. Culinary Herb Planters in Satin Brass Trough (Basil, Rosemary, Thyme)
  if (cid.includes("herb") || name.includes("herb")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 120 85" fill="none">
          <defs>
            <filter id="herbShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="brassTrayGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#d4af37" />
              <stop offset="50%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="clayGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#c2410c" />
              <stop offset="40%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
          </defs>
          <g filter="url(#herbShadow)">
            {/* Satin Brass Planter Trough Tray */}
            <rect x="14" y="66" width="92" height="12" rx="2" fill="url(#brassTrayGrad)" stroke="#78350f" strokeWidth="0.8" />
            <rect x="12" y="64" width="96" height="3" rx="1.5" fill="url(#brassTrayGrad)" stroke="#92400e" strokeWidth="0.6" />

            {/* 3 Terracotta Pots seated in Trough */}
            {[
              { x: 30, herb: "basil" },
              { x: 60, herb: "rosemary" },
              { x: 90, herb: "thyme" },
            ].map((p, idx) => (
              <g key={idx}>
                {/* Terracotta Pot */}
                <path
                  d={`M${p.x - 12} 48 L${p.x - 9} 70 L${p.x + 9} 70 L${p.x + 12} 48 Z`}
                  fill="url(#clayGrad)"
                  stroke="#7c2d12"
                  strokeWidth="0.8"
                />
                {/* Rolled Terracotta Rim */}
                <rect x={p.x - 13} y="46" width="26" height="3.5" rx="1.5" fill="url(#clayGrad)" stroke="#7c2d12" strokeWidth="0.6" />
                {/* Dark Rich Potting Soil */}
                <ellipse cx={p.x} cy="47.5" rx="11" ry="2.2" fill="#2b1810" />

                {/* Botanical Herbs Per Pot */}
                {p.herb === "basil" && (
                  // Sweet Genovese Basil with Rounded Glossy Emerald Leaves
                  <g>
                    <path d={`M${p.x} 47 Q${p.x - 3} 36 ${p.x - 2} 24`} stroke="#15803d" strokeWidth="1.6" fill="none" />
                    <path d={`M${p.x} 47 Q${p.x + 4} 38 ${p.x + 3} 26`} stroke="#15803d" strokeWidth="1.6" fill="none" />
                    {/* Layered Basil Leaves */}
                    {[
                      { lx: p.x - 7, ly: 38, rot: -35, rx: 4.8, ry: 6.5 },
                      { lx: p.x + 7, ly: 36, rot: 32, rx: 4.8, ry: 6.5 },
                      { lx: p.x - 5, ly: 28, rot: -20, rx: 4.2, ry: 5.8 },
                      { lx: p.x + 6, ly: 27, rot: 25, rx: 4.2, ry: 5.8 },
                      { lx: p.x, ly: 20, rot: 0, rx: 4.5, ry: 6.0 },
                    ].map((lf, li) => (
                      <g key={li} transform={`translate(${lf.lx}, ${lf.ly}) rotate(${lf.rot})`}>
                        <ellipse cx="0" cy="0" rx={lf.rx} ry={lf.ry} fill="#16a34a" stroke="#14532d" strokeWidth="0.6" />
                        <line x1="0" y1={-lf.ry + 1} x2="0" y2={lf.ry - 1} stroke="#86efac" strokeWidth="0.6" />
                        <ellipse cx="-1" cy="-1" rx={lf.rx * 0.4} ry={lf.ry * 0.4} fill="#22c55e" opacity="0.6" />
                      </g>
                    ))}
                  </g>
                )}

                {p.herb === "rosemary" && (
                  // Upright Fragrant Rosemary with Slender Needle Sprigs & Woody Stem
                  <g>
                    {/* Woody Branch Core */}
                    <path d={`M${p.x} 47 Q${p.x - 2} 32 ${p.x - 1} 16`} stroke="#5c4033" strokeWidth="1.6" fill="none" />
                    <path d={`M${p.x} 47 Q${p.x + 4} 34 ${p.x + 6} 20`} stroke="#5c4033" strokeWidth="1.4" fill="none" />
                    <path d={`M${p.x} 47 Q${p.x - 6} 36 ${p.x - 8} 24`} stroke="#5c4033" strokeWidth="1.3" fill="none" />
                    {/* Rosemary Needle Leaves */}
                    {[
                      { nx: p.x - 4, ny: 42, dx: -4, dy: -3 },
                      { nx: p.x + 3, ny: 40, dx: 4, dy: -3 },
                      { nx: p.x - 5, ny: 34, dx: -5, dy: -4 },
                      { nx: p.x + 4, ny: 32, dx: 5, dy: -4 },
                      { nx: p.x - 3, ny: 26, dx: -4, dy: -4 },
                      { nx: p.x + 3, ny: 24, dx: 4, dy: -4 },
                      { nx: p.x - 2, ny: 19, dx: -3, dy: -4 },
                      { nx: p.x + 2, ny: 18, dx: 3, dy: -4 },
                      { nx: p.x, ny: 14, dx: 0, dy: -5 },
                      // Side sprigs needles
                      { nx: p.x - 7, ny: 30, dx: -3, dy: -3 },
                      { nx: p.x + 6, ny: 28, dx: 3, dy: -3 },
                    ].map((nd, ni) => (
                      <line
                        key={ni}
                        x1={nd.nx}
                        y1={nd.ny}
                        x2={nd.nx + nd.dx}
                        y2={nd.ny + nd.dy}
                        stroke="#14532d"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    ))}
                  </g>
                )}

                {p.herb === "thyme" && (
                  // Dense French Culinary Thyme Mound with Tiny Rounded Leaflets
                  <g>
                    <path d={`M${p.x} 47 Q${p.x - 4} 35 ${p.x - 5} 25`} stroke="#4a3728" strokeWidth="1.2" fill="none" />
                    <path d={`M${p.x} 47 Q${p.x + 3} 36 ${p.x + 5} 24`} stroke="#4a3728" strokeWidth="1.2" fill="none" />
                    <path d={`M${p.x} 47 L${p.x} 22`} stroke="#4a3728" strokeWidth="1.2" fill="none" />
                    {/* Thyme Foliage Cloud Clusters */}
                    {[
                      { cx: p.x - 5, cy: 26, r: 5.5 },
                      { cx: p.x + 5, cy: 25, r: 5.5 },
                      { cx: p.x, cy: 20, r: 6.0 },
                      { cx: p.x - 6, cy: 36, r: 5.0 },
                      { cx: p.x + 6, cy: 35, r: 5.0 },
                      { cx: p.x, cy: 30, r: 6.5 },
                    ].map((cl, ci) => (
                      <g key={ci}>
                        <circle cx={cl.cx} cy={cl.cy} r={cl.r} fill="#15803d" opacity="0.9" />
                        <circle cx={cl.cx - 1} cy={cl.cy - 1} r={cl.r * 0.65} fill="#22c55e" opacity="0.8" />
                        <circle cx={cl.cx + 1} cy={cl.cy + 1} r={cl.r * 0.3} fill="#86efac" opacity="0.7" />
                      </g>
                    ))}
                  </g>
                )}
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  }

  // 16. Architectural Bird of Paradise Floor Plant 66" (Strelitzia Nicolai / Reginae)
  if (cid.includes("paradise") || cid.includes("bop") || name.includes("paradise")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 100 95" fill="none">
          <defs>
            <filter id="paradiseShadow" x="-20%" y="-15%" width="140%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="paradiseLeafLight" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="50%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
            <linearGradient id="paradiseLeafDark" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#15803d" />
              <stop offset="60%" stopColor="#166534" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
          </defs>
          <g filter="url(#paradiseShadow)">
            {/* Mid-Century American Walnut Plant Stand */}
            <line x1="33" y1="62" x2="33" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="67" y1="62" x2="67" y2="92" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="32" y1="78" x2="68" y2="78" stroke="#92400e" strokeWidth="2.5" />

            {/* Architectural Matte White Ceramic Planter Pot */}
            <rect x="35" y="52" width="30" height="26" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <ellipse cx="50" cy="52" rx="15" ry="3" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />
            {/* Dark Potting Soil & Pebble Mulch */}
            <ellipse cx="50" cy="52.8" rx="13.5" ry="2.2" fill="#2b1810" />
            <circle cx="43" cy="52.8" r="1.4" fill="#64748b" />
            <circle cx="56" cy="53" r="1.3" fill="#94a3b8" />
            <circle cx="49" cy="53.4" r="1.2" fill="#475569" />

            {/* Arching Graceful Stems (Petioles) */}
            <path d="M50 53 Q44 38 32 20" stroke="#14532d" strokeWidth="2.0" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q56 36 68 18" stroke="#15803d" strokeWidth="2.0" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q48 30 50 10" stroke="#15803d" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q34 42 18 32" stroke="#14532d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M50 53 Q66 44 82 30" stroke="#166534" strokeWidth="1.8" fill="none" strokeLinecap="round" />

            {/* Broad Majestic Banana Paddle Leaves */}
            {/* Center Tallest Paddle Leaf */}
            <g transform="translate(50, 10)">
              <path
                d="M0 -10 C7 -8 11 2 9 16 C7 24 4 28 0 30 C-4 28 -7 24 -9 16 C-11 2 -7 -8 0 -10 Z"
                fill="url(#paradiseLeafLight)"
                stroke="#14532d"
                strokeWidth="0.8"
              />
              <line x1="0" y1="-8" x2="0" y2="28" stroke="#86efac" strokeWidth="1.2" />
            </g>

            {/* Left Arching Paddle Leaf */}
            <g transform="translate(32, 20) rotate(-26)">
              <path
                d="M0 -9 C7 -7 11 3 9 15 C7 21 4 25 0 27 C-4 25 -7 21 -9 15 C-11 3 -7 -7 0 -9 Z"
                fill="url(#paradiseLeafDark)"
                stroke="#14532d"
                strokeWidth="0.8"
              />
              <line x1="0" y1="-7" x2="0" y2="25" stroke="#4ade80" strokeWidth="1.0" />
            </g>

            {/* Right Arching Paddle Leaf */}
            <g transform="translate(68, 18) rotate(24)">
              <path
                d="M0 -9 C7 -7 11 3 9 15 C7 21 4 25 0 27 C-4 25 -7 21 -9 15 C-11 3 -7 -7 0 -9 Z"
                fill="url(#paradiseLeafLight)"
                stroke="#14532d"
                strokeWidth="0.8"
              />
              <line x1="0" y1="-7" x2="0" y2="25" stroke="#86efac" strokeWidth="1.0" />
            </g>

            {/* Outer Left Paddle Leaf */}
            <g transform="translate(18, 32) rotate(-50)">
              <path
                d="M0 -8 C6 -6 9 2 7 12 C5 17 3 20 0 22 C-3 20 -5 17 -7 12 C-9 2 -6 -6 0 -8 Z"
                fill="url(#paradiseLeafDark)"
                stroke="#0f3d1e"
                strokeWidth="0.75"
              />
              <line x1="0" y1="-6" x2="0" y2="20" stroke="#4ade80" strokeWidth="0.9" />
            </g>

            {/* Outer Right Paddle Leaf */}
            <g transform="translate(82, 30) rotate(48)">
              <path
                d="M0 -8 C6 -6 9 2 7 12 C5 17 3 20 0 22 C-3 20 -5 17 -7 12 C-9 2 -6 -6 0 -8 Z"
                fill="url(#paradiseLeafDark)"
                stroke="#0f3d1e"
                strokeWidth="0.75"
              />
              <line x1="0" y1="-6" x2="0" y2="20" stroke="#4ade80" strokeWidth="0.9" />
            </g>

            {/* Iconic Strelitzia Crane Flower Bloom (Orange Crest & Cobalt Blue Tongue in Spathe) */}
            <g transform="translate(42, 34) rotate(-12)">
              {/* Boat-shaped Spathe Bract */}
              <path d="M-8 6 C0 6 12 4 18 -2 C12 0 2 2 -8 3 Z" fill="#334155" stroke="#1e293b" strokeWidth="0.6" />
              {/* Vivid Fiery Orange Erect Sepals / Crest */}
              <path d="M-4 3 L-1 -9 L2 2 Z" fill="#ea580c" />
              <path d="M0 2 L5 -12 L7 1 Z" fill="#f97316" />
              <path d="M4 1 L11 -8 L11 0 Z" fill="#ea580c" />
              {/* Electric Cobalt Blue Petal Tongue */}
              <path d="M0 2 L8 -5 L6 1 Z" fill="#2563eb" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 17. Cultured Japanese Juniper Bonsai Tree in Slate Ceramic Dish
  if (cid.includes("bonsai") || name.includes("bonsai")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 110 90" fill="none">
          <defs>
            <filter id="bonsaiShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="bonsaiSlateGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="40%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
          </defs>
          <g filter="url(#bonsaiShadow)">
            {/* Ceramic Dish Foot Pads */}
            <rect x="22" y="78" width="5" height="3" rx="0.8" fill="#0f172a" />
            <rect x="83" y="78" width="5" height="3" rx="0.8" fill="#0f172a" />

            {/* Dark Charcoal / Slate Oval Ceramic Bonsai Dish */}
            <ellipse cx="55" cy="74" rx="38" ry="8" fill="url(#bonsaiSlateGrad)" stroke="#475569" strokeWidth="0.8" />
            <ellipse cx="55" cy="72" rx="36" ry="6.5" fill="#1e293b" />

            {/* Rounded Velvet Moss Bed Cushions */}
            <ellipse cx="55" cy="71" rx="33" ry="5.5" fill="#365314" />
            <ellipse cx="44" cy="70" rx="14" ry="4" fill="#4d7c0f" />
            <ellipse cx="68" cy="71" rx="12" ry="3.5" fill="#3f6212" />

            {/* Miniature Natural Slate River Stones */}
            <ellipse cx="36" cy="69" rx="4" ry="2.2" fill="#64748b" stroke="#475569" strokeWidth="0.5" />
            <ellipse cx="76" cy="71" rx="3" ry="1.8" fill="#94a3b8" stroke="#475569" strokeWidth="0.5" />

            {/* Exposed Nebari Surface Roots */}
            <path d="M48 69 Q44 70 38 71" stroke="#3e2723" strokeWidth="2.0" strokeLinecap="round" />
            <path d="M52 69 Q58 70 64 71" stroke="#3e2723" strokeWidth="1.8" strokeLinecap="round" />

            {/* Serpentine S-Curved Sculptural Gnarled Bonsai Trunk */}
            <path
              d="M50 69 C48 58 60 52 56 42 C53 34 46 30 48 20 C49 14 53 10 52 8"
              stroke="#3e2723"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Wood Grain Highlights on Bark */}
            <path
              d="M51 68 C49 58 59 52 55 42 C52 34 47 30 49 20"
              stroke="#5c4033"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />

            {/* Branch 1 to Left Tier */}
            <path d="M56 46 Q42 45 32 44" stroke="#3e2723" strokeWidth="2.4" strokeLinecap="round" />
            {/* Branch 2 to Right Tier */}
            <path d="M54 36 Q68 34 78 32" stroke="#3e2723" strokeWidth="2.2" strokeLinecap="round" />
            {/* Branch 3 to Top Apex */}
            <path d="M48 22 Q46 16 48 10" stroke="#3e2723" strokeWidth="2.0" strokeLinecap="round" />

            {/* Tiered Horizontal Evergreen Cloud Foliage Pads */}
            {/* Lower Left Cloud Pad */}
            <g transform="translate(30, 44)">
              <ellipse cx="0" cy="0" rx="14" ry="5.5" fill="#14532d" />
              <ellipse cx="-2" cy="-1.5" rx="12" ry="4.5" fill="url(#cloudGrad)" />
              <ellipse cx="2" cy="-2.5" rx="8" ry="3.0" fill="#4ade80" opacity="0.6" />
            </g>

            {/* Middle Right Cloud Pad */}
            <g transform="translate(78, 32)">
              <ellipse cx="0" cy="0" rx="16" ry="6" fill="#14532d" />
              <ellipse cx="-2" cy="-1.5" rx="13" ry="5" fill="url(#cloudGrad)" />
              <ellipse cx="2" cy="-2.5" rx="9" ry="3.2" fill="#4ade80" opacity="0.6" />
            </g>

            {/* Mid-Level Center Back Cloud Pad */}
            <g transform="translate(60, 24)">
              <ellipse cx="0" cy="0" rx="11" ry="4.5" fill="#0f3d1e" />
              <ellipse cx="0" cy="-1" rx="9" ry="3.5" fill="url(#cloudGrad)" />
            </g>

            {/* Apex Crown Cloud Pad */}
            <g transform="translate(48, 10)">
              <ellipse cx="0" cy="0" rx="15" ry="6" fill="#14532d" />
              <ellipse cx="-1" cy="-2" rx="13" ry="4.8" fill="url(#cloudGrad)" />
              <ellipse cx="1" cy="-3" rx="8" ry="2.8" fill="#86efac" opacity="0.7" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 18. Enameled Cast-Iron Dutch Oven & Skillet Cookware Set
  if (cid.includes("cookware-set") || (cid.includes("cookware") && !cid.includes("rack")) || (cid.includes("cook") && !cid.includes("rack"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <filter id="cookwareShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="dutchOvenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="40%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id="ironGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3f3f46" />
              <stop offset="60%" stopColor="#27272a" />
              <stop offset="100%" stopColor="#18181b" />
            </linearGradient>
          </defs>
          <g filter="url(#cookwareShadow)">
            {/* Table Surface Reflection */}
            <ellipse cx="60" cy="74" rx="46" ry="3.5" fill="#e2e8f0" opacity="0.6" />

            {/* Item 1: Heavy Black Cast-Iron Skillet (Right Side) */}
            <g transform="translate(76, 56)">
              {/* Long Contoured Handle */}
              <rect x="18" y="-3.5" width="22" height="5" rx="2" fill="url(#ironGrad)" stroke="#09090b" strokeWidth="0.8" />
              {/* Hanging Teardrop Hole */}
              <circle cx="36" cy="-1" r="1.6" fill="#f8fafc" />
              {/* Skillet Pan Body */}
              <ellipse cx="0" cy="0" rx="20" ry="9" fill="url(#ironGrad)" stroke="#09090b" strokeWidth="1" />
              {/* Inner Cooking Surface */}
              <ellipse cx="0" cy="0" rx="17" ry="7.2" fill="#18181b" stroke="#27272a" strokeWidth="0.8" />
              {/* Pour Spout Left & Right */}
              <path d="M-19 -1 C-22 -1 -21 1 -18 2 Z" fill="#27272a" />
              <path d="M0 -8.5 C0 -10.5 2 -10.5 2 -7.5 Z" fill="#27272a" />
            </g>

            {/* Item 2: Luxury Royal Blue Enameled Cast-Iron Dutch Oven (Left Side Foreground) */}
            <g transform="translate(38, 52)">
              {/* Side Loop Handles */}
              <rect x="-24" y="-3" width="7" height="4" rx="2" fill="url(#dutchOvenGrad)" stroke="#1e3a8a" strokeWidth="0.8" />
              <rect x="17" y="-3" width="7" height="4" rx="2" fill="url(#dutchOvenGrad)" stroke="#1e3a8a" strokeWidth="0.8" />

              {/* Pot Base Body */}
              <path
                d="M-19 -4 C-19 14 -14 20 0 20 C14 20 19 14 19 -4 Z"
                fill="url(#dutchOvenGrad)"
                stroke="#172554"
                strokeWidth="1"
              />
              {/* Interior Cream Enameled Rim Peek */}
              <ellipse cx="0" cy="-4" rx="19" ry="4.5" fill="#fef9c3" stroke="#ca8a04" strokeWidth="0.6" />

              {/* Domed Heavy Cast-Iron Lid */}
              <path
                d="M-18 -4 C-18 -12 -10 -15 0 -15 C10 -15 18 -12 18 -4 Z"
                fill="url(#dutchOvenGrad)"
                stroke="#172554"
                strokeWidth="0.8"
              />
              <ellipse cx="0" cy="-4" rx="18.5" ry="3.5" fill="#1d4ed8" stroke="#172554" strokeWidth="0.6" />
              {/* Lid Glossy Glare Arc */}
              <path d="M-12 -9 Q0 -13 12 -9" stroke="#60a5fa" strokeWidth="1.2" fill="none" opacity="0.8" />

              {/* Polished Champagne Brass / Gold Lid Knob */}
              <ellipse cx="0" cy="-16" rx="4.5" ry="2.2" fill="#fde047" stroke="#b45309" strokeWidth="0.75" />
              <rect x="-1.5" y="-15" width="3" height="2" fill="#d97706" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 19. Rotating Acacia Wood & Glass Spice Carousel
  if (cid.includes("spice") || name.includes("spice")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-26" viewBox="0 0 110 90" fill="none">
          <defs>
            <filter id="spiceShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.22" />
            </filter>
            <linearGradient id="acaciaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="50%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <linearGradient id="jarGlassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#f8fafc" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <g filter="url(#spiceShadow)">
            {/* Turntable Revolving Wood Base */}
            <ellipse cx="55" cy="74" rx="36" ry="7.5" fill="url(#acaciaGrad)" stroke="#451a03" strokeWidth="1" />
            <rect x="19" y="72" width="72" height="3" fill="url(#acaciaGrad)" />
            <ellipse cx="55" cy="72" rx="36" ry="7.5" fill="#b45309" stroke="#451a03" strokeWidth="0.6" />

            {/* Central Turned Spindle Post */}
            <line x1="55" y1="72" x2="55" y2="24" stroke="url(#acaciaGrad)" strokeWidth="4.5" strokeLinecap="round" />
            {/* Top Satin Brass Ring Carrying Finial */}
            <circle cx="55" cy="20" r="5" fill="none" stroke="#d4af37" strokeWidth="1.8" />
            <ellipse cx="55" cy="24" rx="4" ry="1.5" fill="#d97706" />

            {/* 5 Visible Glass Spice Jars with Colorful Ground Spices */}
            {[
              { x: 28, y: 56, spice: "#dc2626", label: "Paprika" }, // Crimson Paprika
              { x: 42, y: 60, spice: "#eab308", label: "Curry" },   // Golden Turmeric
              { x: 55, y: 62, spice: "#15803d", label: "Oregano" }, // Green Herbs
              { x: 68, y: 60, spice: "#b45309", label: "Cinnamon" },// Cinnamon
              { x: 82, y: 56, spice: "#1c1917", label: "Pepper" },  // Black Pepper
            ].map((j, i) => (
              <g key={i}>
                {/* Glass Jar Body */}
                <rect x={j.x - 5.5} y={j.y - 18} width="11" height="20" rx="2" fill="url(#jarGlassGrad)" stroke="#94a3b8" strokeWidth="0.75" />
                {/* Colorful Ground Spice Fill Level */}
                <rect x={j.x - 4.5} y={j.y - 6} width="9" height="7.5" rx="1" fill={j.spice} />
                <ellipse cx={j.x} cy={j.y - 6} rx="4.5" ry="1.2" fill={j.spice} opacity="0.8" />
                {/* Acacia Wood Screw Cap */}
                <rect x={j.x - 5} y={j.y - 21} width="10" height="3.5" rx="1" fill="url(#acaciaGrad)" stroke="#451a03" strokeWidth="0.6" />
                {/* Glass Specular Glint */}
                <line x1={j.x - 3} y1={j.y - 17} x2={j.x - 3} y2={j.y + 1} stroke="#ffffff" strokeWidth="0.75" opacity="0.8" />
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  }

  // 20. Ceramic Countertop Canister Trio with Acacia Lids
  if (cid.includes("canister") || cid === "decor-countertop-canisters") {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <filter id="canShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodOpacity="0.2" />
            </filter>
          </defs>
          <g filter="url(#canShadow)">
            {/* Canister 1: Small (Tea / Salt) */}
            <rect x="18" y="44" width="22" height="28" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <rect x="17" y="40" width="24" height="5" rx="1.5" fill="#78350f" stroke="#451a03" strokeWidth="0.75" />
            <circle cx="29" cy="38" r="1.8" fill="#d97706" />
            <text x="29" y="59" fontSize="5" fontFamily="sans-serif" fill="#94a3b8" textAnchor="middle" fontWeight="bold">TEA</text>

            {/* Canister 2: Large (Flour) */}
            <rect x="46" y="32" width="28" height="40" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <rect x="45" y="27" width="30" height="6" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="0.75" />
            <circle cx="60" cy="24" r="2.2" fill="#d97706" />
            <text x="60" y="54" fontSize="6" fontFamily="sans-serif" fill="#94a3b8" textAnchor="middle" fontWeight="bold">FLOUR</text>

            {/* Canister 3: Medium (Sugar) */}
            <rect x="80" y="38" width="24" height="34" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <rect x="79" y="34" width="26" height="5" rx="1.8" fill="#78350f" stroke="#451a03" strokeWidth="0.75" />
            <circle cx="92" cy="31" r="2.0" fill="#d97706" />
            <text x="92" y="57" fontSize="5.5" fontFamily="sans-serif" fill="#94a3b8" textAnchor="middle" fontWeight="bold">SUGAR</text>
          </g>
        </svg>
      </div>
    );
  }

  // 21. Architectural Round Mirror (36" Brass Frame)
  if (cid.includes("mirror") || name.includes("mirror")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <filter id="mirrorShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.22" />
            </filter>
            <linearGradient id="mirrorGlass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="40%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id="brassFrame" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <g filter="url(#mirrorShadow)">
            {/* Outer Satin Brass Frame */}
            <circle cx="50" cy="40" r="32" fill="none" stroke="url(#brassFrame)" strokeWidth="3" />
            {/* Mirror Glass */}
            <circle cx="50" cy="40" r="30.5" fill="url(#mirrorGlass)" />
            {/* Glass Glint Reflection Lines */}
            <path d="M30 20 L44 14" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
            <path d="M26 30 L60 14" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
          </g>
        </svg>
      </div>
    );
  }

  // Default fallback for any custom decor
  return (
    <div className={containerClass} title={item.name}>
      <div className="w-16 h-16 border border-slate-300 bg-white rounded-md shadow-xs flex flex-col items-center justify-center p-1 text-center">
        <div className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center mb-1 text-amber-700">✦</div>
        <span className="text-[8.5px] font-bold text-slate-700 line-clamp-2 leading-tight">{item.name}</span>
      </div>
    </div>
  );
}

// =========================================================================
// 4. AUTHENTIC AMERICAN TABLES, CHAIRS & DINING SETS ARCHITECTURAL PREVIEWS
// =========================================================================
export function AmericanFurniturePreview({
  item,
  className = "w-full h-full",
  borderless = false,
}: {
  item: CatalogItem;
  className?: string;
  borderless?: boolean;
}) {
  const cid = (item.id || "").toLowerCase();
  const name = (item.name || "").toLowerCase();
  const containerClass = `${className} ${
    borderless
      ? "bg-transparent border-0 shadow-none p-0"
      : "bg-slate-50/90 rounded-md border border-slate-200/80 p-1 group-hover:bg-[#f0f7ff] transition-colors"
  } flex items-center justify-center relative overflow-hidden`;

  // -----------------------------------------------------------------------
  // 1. DINING SETS (TABLE SURROUNDED BY ACCURATELY ORIENTED CHAIRS)
  // -----------------------------------------------------------------------

  // 1A. American Farmhouse Dining Set (6 Windsor Spindle Chairs + Trestle Table)
  if (cid === "dining-set-rect-6" || (cid.includes("set") && cid.includes("farmhouse"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <filter id="setShadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodOpacity="0.2" />
            </filter>
            <linearGradient id="walnutWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="50%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="windsorWood" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#854d0e" />
              <stop offset="100%" stopColor="#5c2d11" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* North 3 Windsor Chairs (Facing table, seats visible, spindle backs at rear) */}
            {[-24, 0, 24].map((cx, i) => (
              <g key={`north-chr-${i}`} transform={`translate(${60 + cx}, 18)`}>
                {/* Windsor bow back hoop */}
                <path d="M-6 8 C-6 -2 6 -2 6 8" stroke="#78350f" strokeWidth="1.2" fill="none" />
                {/* Vertical spindles */}
                {[-3, -1, 1, 3].map((sx, si) => (
                  <line key={si} x1={sx} y1="0" x2={sx} y2="8" stroke="#92400e" strokeWidth="0.7" />
                ))}
                {/* Saddle seat pad */}
                <rect x="-6" y="7" width="12" height="4" rx="1.5" fill="url(#windsorWood)" />
                {/* Chair legs */}
                <line x1="-5" y1="11" x2="-6" y2="17" stroke="#451a03" strokeWidth="0.9" />
                <line x1="5" y1="11" x2="6" y2="17" stroke="#451a03" strokeWidth="0.9" />
              </g>
            ))}

            {/* Central American Farmhouse Trestle Table */}
            {/* Trestle End Bases */}
            <path d="M28 42 L24 60 M28 42 L32 60 M22 60 L34 60" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M92 42 L88 60 M92 42 L96 60 M86 60 L98 60" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
            {/* Keyed through-tenon stretcher beam */}
            <line x1="28" y1="52" x2="92" y2="52" stroke="#5c2d11" strokeWidth="2.0" />
            <rect x="25" y="50" width="3" height="4" fill="#381c0c" />
            <rect x="92" y="50" width="3" height="4" fill="#381c0c" />
            {/* Solid American Walnut Tabletop with breadboard ends */}
            <polygon points="14,40 106,40 112,30 8,30" fill="url(#walnutWood)" stroke="#381c0c" strokeWidth="0.9" />
            <polygon points="14,40 106,40 106,42.5 14,42.5" fill="#381c0c" />
            {/* Breadboard Joint Lines */}
            <line x1="24" y1="31" x2="27" y2="40" stroke="#381c0c" strokeWidth="0.6" opacity="0.6" />
            <line x1="96" y1="31" x2="93" y2="40" stroke="#381c0c" strokeWidth="0.6" opacity="0.6" />

            {/* South 3 Windsor Chairs (Facing North into table) */}
            {[-24, 0, 24].map((cx, i) => (
              <g key={`south-chr-${i}`} transform={`translate(${60 + cx}, 48)`}>
                {/* Splayed turned legs */}
                <line x1="-5" y1="12" x2="-6" y2="24" stroke="#451a03" strokeWidth="1.1" />
                <line x1="5" y1="12" x2="6" y2="24" stroke="#451a03" strokeWidth="1.1" />
                {/* Contoured saddle seat */}
                <rect x="-7" y="10" width="14" height="4.5" rx="1.8" fill="url(#windsorWood)" stroke="#381c0c" strokeWidth="0.6" />
                {/* Continuous bow back (rear) */}
                <path d="M-6.5 10 C-6.5 1 6.5 1 6.5 10" stroke="#78350f" strokeWidth="1.4" fill="none" />
                {[-4, -2, 0, 2, 4].map((sx, si) => (
                  <line key={si} x1={sx} y1="3" x2={sx} y2="10" stroke="#92400e" strokeWidth="0.8" />
                ))}
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  }

  // 1B. American Shaker Round Dining Set (4 Ladderback Chairs + Round Pedestal Table)
  if (cid === "dining-set-round-4" || (cid.includes("set") && cid.includes("round"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="shakerWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="60%" stopColor="#9a3412" />
              <stop offset="100%" stopColor="#7c2d12" />
            </linearGradient>
            <linearGradient id="marblePed" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* North Shaker Chair (Facing table) */}
            <g transform="translate(60, 16)">
              <line x1="-6" y1="0" x2="-6" y2="12" stroke="#7c2d12" strokeWidth="1.2" />
              <circle cx="-6" cy="0" r="1.1" fill="#b45309" />
              <line x1="6" y1="0" x2="6" y2="12" stroke="#7c2d12" strokeWidth="1.2" />
              <circle cx="6" cy="0" r="1.1" fill="#b45309" />
              <line x1="-5" y1="3" x2="5" y2="3" stroke="#9a3412" strokeWidth="1.0" />
              <line x1="-5" y1="6" x2="5" y2="6" stroke="#9a3412" strokeWidth="1.0" />
              <line x1="-5" y1="9" x2="5" y2="9" stroke="#9a3412" strokeWidth="1.0" />
              <rect x="-6" y="9" width="12" height="3" rx="1" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.5" />
            </g>

            {/* West Shaker Chair (Facing East into table) */}
            <g transform="translate(24, 38)">
              <line x1="-6" y1="-8" x2="-6" y2="10" stroke="#7c2d12" strokeWidth="1.2" />
              <circle cx="-6" cy="-8" r="1.1" fill="#b45309" />
              <rect x="-5" y="0" width="8" height="3.5" rx="1" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.5" />
              <line x1="-5" y1="3.5" x2="-7" y2="16" stroke="#7c2d12" strokeWidth="1.0" />
              <line x1="2" y1="3.5" x2="3" y2="16" stroke="#7c2d12" strokeWidth="1.0" />
            </g>

            {/* East Shaker Chair (Facing West into table) */}
            <g transform="translate(96, 38)">
              <line x1="6" y1="-8" x2="6" y2="10" stroke="#7c2d12" strokeWidth="1.2" />
              <circle cx="6" cy="-8" r="1.1" fill="#b45309" />
              <rect x="-3" y="0" width="8" height="3.5" rx="1" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.5" />
              <line x1="-2" y1="3.5" x2="-3" y2="16" stroke="#7c2d12" strokeWidth="1.0" />
              <line x1="4" y1="3.5" x2="6" y2="16" stroke="#7c2d12" strokeWidth="1.0" />
            </g>

            {/* Center Pedestal Base */}
            <path d="M58 46 L54 66 L66 66 L62 46 Z" fill="url(#shakerWood)" />
            <ellipse cx="60" cy="66" rx="14" ry="4" fill="#7c2d12" />

            {/* 3D Round Tabletop (Maple/Carrera Quartz) */}
            <ellipse cx="60" cy="40" rx="30" ry="14" fill="url(#marblePed)" stroke="#cbd5e1" strokeWidth="1.2" />
            <ellipse cx="60" cy="42" rx="30" ry="14" fill="none" stroke="#94a3b8" strokeWidth="1" />

            {/* South Shaker Chair (Facing North into table) */}
            <g transform="translate(60, 48)">
              <line x1="-7" y1="6" x2="-8" y2="22" stroke="#7c2d12" strokeWidth="1.2" />
              <line x1="7" y1="6" x2="8" y2="22" stroke="#7c2d12" strokeWidth="1.2" />
              <rect x="-7.5" y="4" width="15" height="5" rx="1.5" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.6" />
              <line x1="-7" y1="-6" x2="-7" y2="6" stroke="#7c2d12" strokeWidth="1.3" />
              <circle cx="-7" cy="-7" r="1.2" fill="#b45309" />
              <line x1="7" y1="-6" x2="7" y2="6" stroke="#7c2d12" strokeWidth="1.3" />
              <circle cx="7" cy="-7" r="1.2" fill="#b45309" />
              <line x1="-6" y1="-3" x2="6" y2="-3" stroke="#9a3412" strokeWidth="1.1" />
              <line x1="-6" y1="0.5" x2="6" y2="0.5" stroke="#9a3412" strokeWidth="1.1" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // 1C. American Mid-Century Oval Dining Set (6 Chairs + Oval Table)
  if (cid === "dining-set-oval-6" || (cid.includes("set") && cid.includes("oval"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="ovalWalnut" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#854d0e" />
              <stop offset="50%" stopColor="#713f12" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="barrelBoucle" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* North 3 Barrel Chairs */}
            {[-25, 0, 25].map((cx, i) => (
              <g key={`north-barr-${i}`} transform={`translate(${60 + cx}, 20)`}>
                <path d="M-6 6 C-6 0 6 0 6 6" stroke="#1e293b" strokeWidth="2.4" fill="none" />
                <ellipse cx="0" cy="6" rx="5.5" ry="3.5" fill="url(#barrelBoucle)" stroke="#94a3b8" strokeWidth="0.6" />
                <line x1="-4" y1="8" x2="-5" y2="14" stroke="#1e293b" strokeWidth="0.9" />
                <line x1="4" y1="8" x2="5" y2="14" stroke="#1e293b" strokeWidth="0.9" />
              </g>
            ))}

            {/* Splayed Solid Walnut Table Legs */}
            <line x1="38" y1="42" x2="30" y2="64" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="46" y1="42" x2="52" y2="64" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="82" y1="42" x2="90" y2="64" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="74" y1="42" x2="68" y2="64" stroke="#451a03" strokeWidth="2.4" strokeLinecap="round" />

            {/* American Mid-Century Oval Tabletop */}
            <ellipse cx="60" cy="40" rx="44" ry="16" fill="url(#ovalWalnut)" stroke="#381c0c" strokeWidth="1.2" />
            <ellipse cx="60" cy="42" rx="44" ry="16" fill="none" stroke="#271206" strokeWidth="0.9" />

            {/* South 3 Barrel Chairs (Facing table) */}
            {[-25, 0, 25].map((cx, i) => (
              <g key={`south-barr-${i}`} transform={`translate(${60 + cx}, 48)`}>
                <line x1="-5" y1="9" x2="-6" y2="20" stroke="#1e293b" strokeWidth="1.1" />
                <line x1="5" y1="9" x2="6" y2="20" stroke="#1e293b" strokeWidth="1.1" />
                <path d="M-6 8 C-6 1 6 1 6 8" stroke="#1e293b" strokeWidth="3" fill="none" />
                <ellipse cx="0" cy="9" rx="6" ry="4" fill="url(#barrelBoucle)" stroke="#cbd5e1" strokeWidth="0.7" />
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  }

  // 1D. American Gathering Island Table + 4 Stools
  if (cid === "dining-set-counter-4" || cid.includes("counter")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="islandWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#713f12" />
            </linearGradient>
            <linearGradient id="brassRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* North 2 Stools */}
            {[-18, 18].map((sx, i) => (
              <g key={`north-st-${i}`} transform={`translate(${60 + sx}, 18)`}>
                <ellipse cx="0" cy="6" rx="6" ry="2.5" fill="#451a03" />
                <line x1="-4" y1="7" x2="-5" y2="18" stroke="#1e293b" strokeWidth="1" />
                <line x1="4" y1="7" x2="5" y2="18" stroke="#1e293b" strokeWidth="1" />
              </g>
            ))}

            {/* High Counter Gathering Island Table */}
            {/* Heavy Square Legs */}
            <rect x="24" y="32" width="4.5" height="34" fill="#451a03" />
            <rect x="91.5" y="32" width="4.5" height="34" fill="#451a03" />
            <rect x="30" y="26" width="3" height="34" fill="#2e1403" />
            <rect x="87" y="26" width="3" height="34" fill="#2e1403" />
            {/* Lower Perimeter Footrest Stretcher */}
            <line x1="26" y1="56" x2="94" y2="56" stroke="#5c2d11" strokeWidth="2.5" />
            {/* Thick Solid Oak Counter Top */}
            <polygon points="18,34 102,34 108,24 24,24" fill="url(#islandWood)" stroke="#381c0c" strokeWidth="1" />
            <polygon points="18,34 102,34 102,38 18,38" fill="#451a03" />

            {/* South 2 Stools (Front) */}
            {[-18, 18].map((sx, i) => (
              <g key={`south-st-${i}`} transform={`translate(${60 + sx}, 44)`}>
                <ellipse cx="0" cy="14" rx="7" ry="3" fill="#78350f" stroke="#381c0c" strokeWidth="0.8" />
                <line x1="-5" y1="15" x2="-6" y2="30" stroke="#1e293b" strokeWidth="1.2" />
                <line x1="5" y1="15" x2="6" y2="30" stroke="#1e293b" strokeWidth="1.2" />
                {/* Brass circular footring */}
                <ellipse cx="0" cy="24" rx="5" ry="1.8" fill="none" stroke="url(#brassRing)" strokeWidth="1.4" />
              </g>
            ))}
          </g>
        </svg>
      </div>
    );
  }

  // 1E. American Breakfast Nook Bistro Set (2 Chairs + 36" Table)
  if (cid === "dining-set-bistro-2" || (cid.includes("set") && cid.includes("bistro"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="bistroMarble" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="60%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* North Spindle Chair */}
            <g transform="translate(60, 16)">
              <path d="M-6 8 C-6 0 6 0 6 8" stroke="#78350f" strokeWidth="1.2" fill="none" />
              {[-3, -1, 1, 3].map((sx, si) => (
                <line key={si} x1={sx} y1="1" x2={sx} y2="8" stroke="#92400e" strokeWidth="0.8" />
              ))}
              <rect x="-6" y="7" width="12" height="3" rx="1.2" fill="#78350f" />
            </g>

            {/* Fluted Cast Iron Pedestal Base */}
            <path d="M58 42 L56 64 L64 64 L62 42 Z" fill="#1e293b" />
            <ellipse cx="60" cy="64" rx="12" ry="3.5" fill="#0f172a" />

            {/* Carrera Marble Top with Brass Rim */}
            <ellipse cx="60" cy="38" rx="22" ry="10" fill="url(#bistroMarble)" stroke="#cbd5e1" strokeWidth="1.2" />
            <ellipse cx="60" cy="39.5" rx="22" ry="10" fill="none" stroke="#d97706" strokeWidth="0.8" />

            {/* South Spindle Chair */}
            <g transform="translate(60, 46)">
              <line x1="-5" y1="8" x2="-6" y2="20" stroke="#451a03" strokeWidth="1.1" />
              <line x1="5" y1="8" x2="6" y2="20" stroke="#451a03" strokeWidth="1.1" />
              <rect x="-6.5" y="6" width="13" height="4" rx="1.5" fill="#78350f" stroke="#381c0c" strokeWidth="0.6" />
              <path d="M-6 6 C-6 -2 6 -2 6 6" stroke="#78350f" strokeWidth="1.3" fill="none" />
              {[-3, -1, 1, 3].map((sx, si) => (
                <line key={si} x1={sx} y1="0" x2={sx} y2="6" stroke="#92400e" strokeWidth="0.8" />
              ))}
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // -----------------------------------------------------------------------
  // 2. AMERICAN DINING TABLES (STANDALONE)
  // -----------------------------------------------------------------------

  // 2A. American Farmhouse Trestle Table 84"
  if (cid === "dining-table-farmhouse-84" || cid.includes("farmhouse") || (cid.includes("trestle") && cid.includes("table"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="farmTrestleWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="50%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* Left Trestle Arch Base */}
            <path d="M26 34 L18 64 M26 34 L34 64 M14 64 L38 64" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
            {/* Right Trestle Arch Base */}
            <path d="M94 34 L86 64 M94 34 L102 64 M82 64 L106 64" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
            {/* Keyed Through-Tenon Stretcher with Real Wooden Pegs */}
            <rect x="22" y="48" width="76" height="4.5" fill="#5c2d11" stroke="#381c0c" strokeWidth="0.8" />
            <polygon points="20,46 22,46 22,54 20,54" fill="#271206" />
            <polygon points="98,46 100,46 100,54 98,54" fill="#271206" />

            {/* Heavy 3" Timber Top with Breadboard Ends */}
            <polygon points="10,34 110,34 118,20 2,20" fill="url(#farmTrestleWood)" stroke="#381c0c" strokeWidth="1.2" />
            <polygon points="10,34 110,34 110,38 10,38" fill="#381c0c" />
            {/* Breadboard Peg Pins */}
            <circle cx="16" cy="27" r="1.1" fill="#271206" />
            <circle cx="104" cy="27" r="1.1" fill="#271206" />
            <line x1="20" y1="21" x2="22" y2="33" stroke="#271206" strokeWidth="0.8" opacity="0.6" />
            <line x1="100" y1="21" x2="98" y2="33" stroke="#271206" strokeWidth="0.8" opacity="0.6" />
          </g>
        </svg>
      </div>
    );
  }

  // 2B. American Live-Edge Walnut Table 84"
  if (cid === "dining-table-live-edge-84" || cid.includes("live-edge")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="liveEdgeGrain" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#854d0e" />
              <stop offset="35%" stopColor="#713f12" />
              <stop offset="70%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* Black Steel Heavy Trapezoid Runner Legs */}
            <polygon points="26,34 32,34 26,65 18,65" fill="#1e293b" stroke="#0f172a" strokeWidth="0.8" />
            <polygon points="94,34 88,34 94,65 102,65" fill="#1e293b" stroke="#0f172a" strokeWidth="0.8" />
            <line x1="18" y1="65" x2="28" y2="65" stroke="#0f172a" strokeWidth="2.5" />
            <line x1="92" y1="65" x2="102" y2="65" stroke="#0f172a" strokeWidth="2.5" />

            {/* Natural Bookmatched Live Edge Slab Top */}
            <path
              d="M10 34 C25 35 45 33 60 34.5 C78 33 95 35 110 34 L118 20 C102 21 82 19 60 20.5 C38 19 20 21 2 20 Z"
              fill="url(#liveEdgeGrain)"
              stroke="#381c0c"
              strokeWidth="1.2"
            />
            {/* Front slab edge thickness */}
            <path
              d="M10 34 C25 35 45 33 60 34.5 C78 33 95 35 110 34 L110 38.5 C95 39.5 78 37.5 60 39 C45 37.5 25 39.5 10 38.5 Z"
              fill="#271206"
            />
            {/* Walnut Butterfly / Bowtie Joinery Key */}
            <polygon points="58,26 62,26 59,28 62,30 58,30 61,28" fill="#1c0d02" />
          </g>
        </svg>
      </div>
    );
  }

  // 2C. American Walnut Dining Table 72" (Beveled solid walnut, tapered legs, brass ferrules)
  if (cid === "dining-table-rect-72" || (cid.includes("table") && cid.includes("rect"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="walnutRect" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="50%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="brassTip" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* 4 Tapered Solid Walnut Legs with Brass Ferrules */}
            <polygon points="20,34 23,34 20,60 18,60" fill="#451a03" />
            <polygon points="20,60 18,60 18,64 20,64" fill="url(#brassTip)" />
            <polygon points="30,28 32.5,28 30,55 28.5,55" fill="#381c0c" />
            <polygon points="90,28 87.5,28 90,55 91.5,55" fill="#381c0c" />
            <polygon points="100,34 97,34 100,60 102,60" fill="#451a03" />
            <polygon points="100,60 102,60 102,64 100,64" fill="url(#brassTip)" />

            {/* Beveled Solid Walnut Tabletop */}
            <polygon points="12,34 108,34 116,22 4,22" fill="url(#walnutRect)" stroke="#381c0c" strokeWidth="1.2" />
            <polygon points="12,34 108,34 108,37 12,37" fill="#381c0c" />
          </g>
        </svg>
      </div>
    );
  }

  // 2D. American Shaker Round Pedestal Table 48"
  if (cid === "dining-table-round-48" || (cid.includes("round") && cid.includes("table"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="shakerRoundWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9a3412" />
              <stop offset="60%" stopColor="#7c2d12" />
              <stop offset="100%" stopColor="#431407" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* Arched Tripod Legs */}
            <path d="M48 62 C40 64 34 68 30 70 M72 62 C80 64 86 68 90 70 M60 62 L60 71" stroke="#431407" strokeWidth="3" strokeLinecap="round" />
            {/* Turned Central Baluster Column */}
            <path d="M57 38 L56 50 C54 54 54 58 56 62 L64 62 C66 58 66 54 64 50 L63 38 Z" fill="url(#shakerRoundWood)" stroke="#431407" strokeWidth="0.8" />
            {/* Solid Maple Round Tabletop */}
            <ellipse cx="60" cy="36" rx="38" ry="17" fill="url(#shakerRoundWood)" stroke="#431407" strokeWidth="1.2" />
            <ellipse cx="60" cy="38" rx="38" ry="17" fill="none" stroke="#2a0c04" strokeWidth="1" />
          </g>
        </svg>
      </div>
    );
  }

  // 2E. American Mid-Century Oval Table 72"
  if (cid === "dining-table-oval-72" || (cid.includes("oval") && cid.includes("table"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="midCenturyOval" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#854d0e" />
              <stop offset="50%" stopColor="#713f12" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* Splayed Organic Turned Legs */}
            <polygon points="34,38 37,38 27,65 24,65" fill="#451a03" />
            <polygon points="46,38 43,38 52,65 55,65" fill="#381c0c" />
            <polygon points="86,38 83,38 93,65 96,65" fill="#451a03" />
            <polygon points="74,38 77,38 68,65 65,65" fill="#381c0c" />

            {/* Sculpted Oval Walnut Top with Chamfered Edge */}
            <ellipse cx="60" cy="38" rx="48" ry="18" fill="url(#midCenturyOval)" stroke="#381c0c" strokeWidth="1.2" />
            <ellipse cx="60" cy="40.5" rx="48" ry="18" fill="none" stroke="#271206" strokeWidth="1" />
          </g>
        </svg>
      </div>
    );
  }

  // 2F. American Modern Glass Dining Table 60"
  if (cid === "dining-table-glass-60" || (cid.includes("glass") && cid.includes("table"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="glassTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f0f9ff" stopOpacity="0.85" />
              <stop offset="40%" stopColor="#e0f2fe" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="walnutBase" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* Architectural Walnut Interlocking Geometric Base (Visible through glass) */}
            <polygon points="38,36 44,36 68,64 62,64" fill="url(#walnutBase)" stroke="#381c0c" strokeWidth="0.8" />
            <polygon points="82,36 76,36 52,64 58,64" fill="url(#walnutBase)" stroke="#381c0c" strokeWidth="0.8" />
            <polygon points="46,64 74,64 72,66 48,66" fill="#271206" />

            {/* Heavy 1/2" Tempered Polished Beveled Glass Top */}
            <polygon points="12,36 108,36 116,22 4,22" fill="url(#glassTop)" stroke="#38bdf8" strokeWidth="1.2" />
            <polygon points="12,36 108,36 108,38.5 12,38.5" fill="#0284c7" opacity="0.4" />
            {/* Glass glint / edge light reflection */}
            <line x1="8" y1="23" x2="112" y2="23" stroke="#ffffff" strokeWidth="1.2" opacity="0.9" />
          </g>
        </svg>
      </div>
    );
  }

  // 2G. American Breakfast Nook Bistro Table 36"
  if (cid === "dining-table-bistro-36" || (cid.includes("bistro") && cid.includes("table"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 120 80" fill="none">
          <defs>
            <linearGradient id="bistroMarbleTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="brassBand" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)">
            {/* Matte Black Cast Iron Heavy Base */}
            <ellipse cx="60" cy="67" rx="18" ry="4.5" fill="#0f172a" />
            <path d="M57 36 L55 56 C53 60 53 64 56 67 L64 67 C67 64 67 60 65 56 L63 36 Z" fill="#1e293b" />
            {/* Polished White Carrera Marble Round Top */}
            <ellipse cx="60" cy="35" rx="34" ry="14" fill="url(#bistroMarbleTop)" stroke="#cbd5e1" strokeWidth="1" />
            {/* Solid Satin Brass Bullnose Outer Rim Band */}
            <ellipse cx="60" cy="37" rx="34" ry="14" fill="none" stroke="url(#brassBand)" strokeWidth="1.4" />
          </g>
        </svg>
      </div>
    );
  }

  // -----------------------------------------------------------------------
  // 3. AMERICAN DINING CHAIRS & STOOLS (STANDALONE)
  // -----------------------------------------------------------------------

  // 3A. American Windsor Spindle Chair
  if (cid === "dining-chair-wood" || cid.includes("windsor") || (cid.includes("wood") && cid.includes("chair"))) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <linearGradient id="windsorMaple" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="50%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)" transform="translate(10, 0)">
            {/* Splayed Turned Legs */}
            <line x1="28" y1="46" x2="22" y2="72" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="52" y1="46" x2="58" y2="72" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="32" y1="42" x2="28" y2="68" stroke="#381c0c" strokeWidth="1.8" />
            <line x1="48" y1="42" x2="52" y2="68" stroke="#381c0c" strokeWidth="1.8" />
            {/* H-Stretcher */}
            <line x1="25" y1="58" x2="55" y2="58" stroke="#5c2d11" strokeWidth="1.8" />

            {/* Contoured Solid Wood Saddle Seat */}
            <path d="M22 44 C22 42 26 40 40 40 C54 40 58 42 58 44 C58 47 54 48 40 48 C26 48 22 47 22 44 Z" fill="url(#windsorMaple)" stroke="#381c0c" strokeWidth="1.2" />

            {/* Continuous Steam-Bent Bow Back Hoop */}
            <path d="M25 43 C25 10 55 10 55 43" stroke="#5c2d11" strokeWidth="3" fill="none" strokeLinecap="round" />

            {/* 7 Slender Turned Spindles */}
            {[-12, -8, -4, 0, 4, 8, 12].map((ox, idx) => {
              const topY = 16 + Math.abs(ox) * 1.5;
              return (
                <line key={idx} x1={40 + ox} y1={topY} x2={40 + ox * 0.85} y2="42" stroke="#854d0e" strokeWidth="1.2" strokeLinecap="round" />
              );
            })}
          </g>
        </svg>
      </div>
    );
  }

  // 3B. American Shaker Ladderback Chair
  if (cid === "dining-chair-wishbone" || cid.includes("shaker") || cid.includes("ladderback")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <linearGradient id="shakerPostWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9a3412" />
              <stop offset="100%" stopColor="#7c2d12" />
            </linearGradient>
            <linearGradient id="rushWeave" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)" transform="translate(10, 0)">
            {/* Front Turned Legs */}
            <line x1="26" y1="46" x2="26" y2="72" stroke="#7c2d12" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="54" y1="46" x2="54" y2="72" stroke="#7c2d12" strokeWidth="2.4" strokeLinecap="round" />
            {/* Box Stretchers */}
            <line x1="26" y1="58" x2="54" y2="58" stroke="#9a3412" strokeWidth="1.6" />
            <line x1="26" y1="64" x2="54" y2="64" stroke="#9a3412" strokeWidth="1.6" />

            {/* Natural Woven Splint / Rush Seat */}
            <polygon points="23,46 57,46 53,41 27,41" fill="url(#rushWeave)" stroke="#ca8a04" strokeWidth="1.2" />
            <polygon points="23,46 57,46 57,49 23,49" fill="#ca8a04" />
            {/* Rush Herringbone Weave Pattern */}
            <line x1="26" y1="46" x2="40" y2="41" stroke="#a16207" strokeWidth="0.8" />
            <line x1="54" y1="46" x2="40" y2="41" stroke="#a16207" strokeWidth="0.8" />

            {/* 2 Tall Cylindrical Rear Posts with Carved Shaker Acorn Finials */}
            <line x1="27" y1="12" x2="27" y2="45" stroke="url(#shakerPostWood)" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="27" cy="10" rx="2.2" ry="3.2" fill="#b45309" stroke="#7c2d12" strokeWidth="0.6" />
            <line x1="53" y1="12" x2="53" y2="45" stroke="url(#shakerPostWood)" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="53" cy="10" rx="2.2" ry="3.2" fill="#b45309" stroke="#7c2d12" strokeWidth="0.6" />

            {/* 3 Steam-Bent Curved Ladder Rungs */}
            <path d="M28 18 Q40 16 52 18" stroke="#9a3412" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M28 26 Q40 24 52 26" stroke="#9a3412" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M28 34 Q40 32 52 34" stroke="#9a3412" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  // 3C. American Farmhouse X-Back Chair
  if (cid === "dining-chair-crossback" || cid.includes("crossback") || cid.includes("x-back")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <linearGradient id="oakWood" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="50%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="caneSeat" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)" transform="translate(10, 0)">
            {/* Sturdy Timber Legs */}
            <rect x="24" y="46" width="3" height="26" rx="1" fill="#451a03" />
            <rect x="53" y="46" width="3" height="26" rx="1" fill="#451a03" />
            <line x1="25" y1="60" x2="55" y2="60" stroke="#5c2d11" strokeWidth="1.8" />

            {/* Natural Woven Rattan Cane Seat */}
            <rect x="21" y="43" width="38" height="6" rx="2" fill="url(#caneSeat)" stroke="#b45309" strokeWidth="1" />

            {/* Upright Back Posts */}
            <rect x="24" y="14" width="3" height="30" rx="1" fill="url(#oakWood)" />
            <rect x="53" y="14" width="3" height="30" rx="1" fill="url(#oakWood)" />
            {/* Steam-Bent Arch Crest Rail */}
            <path d="M23 15 Q40 10 57 15" stroke="#451a03" strokeWidth="4" fill="none" strokeLinecap="round" />

            {/* Crossing Diagonal X-Slats */}
            <line x1="26" y1="18" x2="54" y2="42" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="54" y1="18" x2="26" y2="42" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  // 3D. American Mid-Century Barrel Chair
  if (cid === "dining-chair-boucle" || cid.includes("boucle") || cid.includes("barrel")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <linearGradient id="boucleFabric" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="brassShoe" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)" transform="translate(10, 0)">
            {/* Splayed Black Steel Legs with Brass Caps */}
            <polygon points="27,48 30,48 22,72 19,72" fill="#1e293b" />
            <polygon points="22,70 19,70 19,73 22,73" fill="url(#brassShoe)" />
            <polygon points="53,48 50,48 58,72 61,72" fill="#1e293b" />
            <polygon points="58,70 61,70 61,73 58,73" fill="url(#brassShoe)" />

            {/* Low-Slung Semicircular Curved Tub Barrel Back */}
            <path
              d="M17 40 C17 18 63 18 63 40"
              stroke="url(#boucleFabric)"
              strokeWidth="9"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M17 40 C17 18 63 18 63 40"
              stroke="#cbd5e1"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />

            {/* Plush Circular Cushion */}
            <ellipse cx="40" cy="46" rx="18" ry="7" fill="url(#boucleFabric)" stroke="#cbd5e1" strokeWidth="1.2" />
          </g>
        </svg>
      </div>
    );
  }

  // 3E. American Modern Wingback Dining Chair
  if (cid === "dining-chair-velvet" || cid.includes("velvet") || cid.includes("wingback")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <linearGradient id="emeraldVelvet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="50%" stopColor="#047857" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
            <linearGradient id="brassLeg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)" transform="translate(10, 0)">
            {/* Polished Brass Tapered Legs */}
            <polygon points="26,48 29,48 24,72 22,72" fill="url(#brassLeg)" />
            <polygon points="54,48 51,48 56,72 58,72" fill="url(#brassLeg)" />

            {/* Flaring Wingback Backrest */}
            <path
              d="M20 44 L16 18 C16 14 64 14 64 18 L60 44 Z"
              fill="url(#emeraldVelvet)"
              stroke="#064e3b"
              strokeWidth="1.2"
            />
            {/* Deep Tufted Channel Details */}
            <line x1="32" y1="17" x2="33" y2="44" stroke="#064e3b" strokeWidth="1" opacity="0.6" />
            <line x1="40" y1="16" x2="40" y2="44" stroke="#064e3b" strokeWidth="1" opacity="0.6" />
            <line x1="48" y1="17" x2="47" y2="44" stroke="#064e3b" strokeWidth="1" opacity="0.6" />

            {/* Deep Cushion Seat */}
            <rect x="20" y="44" width="40" height="7" rx="2.5" fill="url(#emeraldVelvet)" stroke="#064e3b" strokeWidth="1.2" />
          </g>
        </svg>
      </div>
    );
  }

  // 3F. American Swivel Bar Stool
  if (cid === "stool-bar-walnut" || cid.includes("stool")) {
    return (
      <div className={containerClass} title={item.name}>
        <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
          <defs>
            <linearGradient id="stoolWalnut" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#78350f" />
              <stop offset="50%" stopColor="#5c2d11" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="brassFootring" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <g filter="url(#setShadow)" transform="translate(10, 0)">
            {/* 4 Matte Black Steel Legs */}
            <line x1="32" y1="36" x2="22" y2="72" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="48" y1="36" x2="58" y2="72" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="36" y1="36" x2="30" y2="70" stroke="#334155" strokeWidth="1.8" />
            <line x1="44" y1="36" x2="50" y2="70" stroke="#334155" strokeWidth="1.8" />

            {/* Brass Circular Footring */}
            <ellipse cx="40" cy="56" rx="14" ry="4" fill="none" stroke="url(#brassFootring)" strokeWidth="2.2" />

            {/* 360 Degree Ball Bearing Swivel Plate */}
            <rect x="36" y="33" width="8" height="3" rx="1" fill="#0f172a" />

            {/* Carved Solid Walnut Ergonomic Saddle Seat */}
            <ellipse cx="40" cy="30" rx="18" ry="6.5" fill="url(#stoolWalnut)" stroke="#381c0c" strokeWidth="1.2" />
            <ellipse cx="40" cy="33" rx="18" ry="6.5" fill="none" stroke="#271206" strokeWidth="1" />
          </g>
        </svg>
      </div>
    );
  }

  // 3G. American Upholstered Dining Chair (Default)
  return (
    <div className={containerClass} title={item.name}>
      <svg className="w-full h-full max-h-24" viewBox="0 0 100 80" fill="none">
        <defs>
          <linearGradient id="upholsteredFabric" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
          <linearGradient id="taperedLeg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <g filter="url(#setShadow)" transform="translate(10, 0)">
          {/* Tapered Legs */}
          <polygon points="26,46 29,46 24,72 22,72" fill="url(#taperedLeg)" />
          <polygon points="54,46 51,46 56,72 58,72" fill="url(#taperedLeg)" />
          {/* Brass Ferrule Tips */}
          <rect x="22" y="68" width="3" height="4" fill="#d97706" />
          <rect x="55" y="68" width="3" height="4" fill="#d97706" />

          {/* Ergonomic Tailored Backrest */}
          <rect x="23" y="16" width="34" height="28" rx="3" fill="url(#upholsteredFabric)" stroke="#94a3b8" strokeWidth="1.2" />
          {/* Plush Upholstered Cushion */}
          <rect x="20" y="44" width="40" height="6.5" rx="2" fill="url(#upholsteredFabric)" stroke="#94a3b8" strokeWidth="1.2" />
        </g>
      </svg>
    </div>
  );
}






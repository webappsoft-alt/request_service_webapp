"use client";

import React from "react";
import { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";
import {
  AmericanCabinetPreview,
  AmericanBathroomPreview,
  AmericanDecorPreview,
  AmericanFurniturePreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";

interface CatalogItemVisualPreviewProps {
  item: CatalogItem;
  className?: string;
  finishColor?: string;
  doorStyle?: string;
  borderless?: boolean;
}

export function CatalogItemVisualPreview({
  item,
  className = "w-full h-16",
  finishColor,
  doorStyle,
  borderless = false,
}: CatalogItemVisualPreviewProps) {
  const cid = item.id.toLowerCase();
  const cat = item.category;
  const name = item.name.toLowerCase();

  // =========================================================================
  // 0. AUTHENTIC AMERICAN CABINETRY ARCHITECTURAL PREVIEWS
  // =========================================================================
  const catType = String(cat);
  if (
    catType === "base_cabinet" ||
    catType === "wall_cabinet" ||
    catType === "tall_cabinet" ||
    catType === "island_cabinet"
  ) {
    return (
      <AmericanCabinetPreview
        item={item}
        className={className}
        finishColor={finishColor}
        doorStyle={doorStyle}
        borderless={borderless}
      />
    );
  }

  // =========================================================================
  // 0B. AUTHENTIC AMERICAN BATHROOM VANITIES & FIXTURES PREVIEWS
  // =========================================================================
  if (
    catType === "vanity" ||
    catType === "bath_fixture" ||
    cid.startsWith("vanity-") ||
    cid.startsWith("bath-")
  ) {
    return (
      <AmericanBathroomPreview
        item={item}
        className={className}
        borderless={borderless}
      />
    );
  }

  // =========================================================================
  // 0C. AUTHENTIC AMERICAN DECOR & HOME ACCENTS PREVIEWS
  // =========================================================================
  if (
    catType === "decor" ||
    cid.startsWith("decor-") ||
    item.renderType?.startsWith("decor_")
  ) {
    return (
      <AmericanDecorPreview
        item={item}
        className={className}
        borderless={borderless}
      />
    );
  }

  // =========================================================================
  // 0D. AUTHENTIC AMERICAN TABLES, CHAIRS & DINING SETS PREVIEWS
  // =========================================================================
  const subCat = (item as any).subcategory;
  if (
    catType === "furniture" ||
    subCat === "table" ||
    subCat === "chair" ||
    subCat === "stool" ||
    subCat === "dining_set" ||
    cid.startsWith("dining-") ||
    cid.startsWith("stool-") ||
    (cid.includes("chair") && !cid.startsWith("decor-") && !cid.startsWith("bath-")) ||
    (cid.includes("table") && !cid.includes("flower") && !cid.startsWith("decor-"))
  ) {
    return (
      <AmericanFurniturePreview
        item={item}
        className={className}
        borderless={borderless}
      />
    );
  }

  // Universal 3D material palettes
  const strokeDark = "#1e293b";
  const strokeMedium = "#475569";
  const strokeLight = "#94a3b8";

  // Cabinet colors
  const cabTop = "#ffffff";
  const cabFront = "#f8fafc";
  const cabSide = "#cbd5e1";
  const cabPanel = "#eef2f6";
  const cabShadow = "#0f172a";
  const goldHandle = "#d97706";
  const goldLight = "#fbbf24";
  const brassTrim = "#d4af37";

  // Common drop shadow filter & defs
  const svgDefs = (
    <defs>
      {/* 3D Soft Drop Shadow */}
      <filter id="shadow3d" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow
          dx="0"
          dy="2"
          stdDeviation="1.5"
          floodColor="#0f172a"
          floodOpacity="0.18"
        />
      </filter>
      {/* Countertop Marble Veining Gradient */}
      <linearGradient id="marbleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="50%" stopColor="#f8fafc" />
        <stop offset="100%" stopColor="#e2e8f0" />
      </linearGradient>
      {/* Stainless Steel Shading */}
      <linearGradient id="stainlessGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#94a3b8" />
        <stop offset="35%" stopColor="#f1f5f9" />
        <stop offset="70%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#64748b" />
      </linearGradient>
      {/* Charcoal Matte Metal */}
      <linearGradient id="charcoalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#1e293b" />
        <stop offset="50%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
      {/* Brass Sheen */}
      <linearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#b45309" />
        <stop offset="40%" stopColor="#fef08a" />
        <stop offset="80%" stopColor="#d4af37" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
      {/* Wood Shiplap Tone */}
      <linearGradient id="woodGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#854d0e" />
        <stop offset="40%" stopColor="#ca8a04" />
        <stop offset="100%" stopColor="#713f12" />
      </linearGradient>
    </defs>
  );

  // =========================================================================
  // 0A. 3D DECOR & ACCENTS (VASES, ART, MIRRORS, SHELVES, PLANTS & TABLETOP)
  // =========================================================================
  if (
    (cat as any) === "decor" ||
    cid.startsWith("decor-") ||
    item.renderType?.startsWith("decor_")
  ) {
    // 0A1. PEONY & EUCALYPTUS FLOWER VASE (Fluted Glass Centerpiece with Peonies)
    if (
      cid.includes("table-flowers") ||
      cid.includes("peony") ||
      cid.includes("flower")
    ) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="16" ry="2.6" fill="#0f172a" opacity="0.14" />
            {/* Eucalyptus Sprigs & Stems */}
            <path d="M 44 32 Q 32 18 25 12" stroke="#4a6344" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <path d="M 44 32 Q 56 16 63 10" stroke="#4a6344" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <path d="M 44 32 L 44 14" stroke="#374f32" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="28" cy="14" r="3.2" fill="#86efac" opacity="0.85" />
            <circle cx="34" cy="20" r="3" fill="#6ee7b7" opacity="0.8" />
            <circle cx="58" cy="13" r="3.2" fill="#86efac" opacity="0.85" />
            <circle cx="52" cy="18" r="3" fill="#6ee7b7" opacity="0.8" />
            {/* Fluted Glass Vase Body with Stems Inside */}
            <path d="M 37 48 L 34 32 Q 33 26 40 24 L 48 24 Q 55 26 54 32 L 51 48 Z" fill="rgba(224, 242, 254, 0.6)" stroke="#0284c7" strokeWidth="1" />
            <line x1="41" y1="28" x2="40" y2="46" stroke="#374f32" strokeWidth="1" opacity="0.6" />
            <line x1="45" y1="27" x2="46" y2="46" stroke="#374f32" strokeWidth="1" opacity="0.6" />
            <ellipse cx="44" cy="24" rx="7" ry="1.8" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.8" />
            {/* Lush Peony & Ranunculus Blooms */}
            <circle cx="44" cy="16" r="6.5" fill="#f472b6" stroke="#db2777" strokeWidth="0.8" />
            <circle cx="44" cy="16" r="4.5" fill="#fbcfe8" />
            <circle cx="44" cy="16" r="2.5" fill="#fdf2f8" />
            <circle cx="37" cy="18" r="5.5" fill="#fda4af" stroke="#e11d48" strokeWidth="0.7" />
            <circle cx="37" cy="18" r="3.5" fill="#ffe4e6" />
            <circle cx="51" cy="17" r="5.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
            <circle cx="51" cy="17" r="3.5" fill="#fef9c3" />
            <circle cx="44" cy="10" r="4.5" fill="#fbcfe8" stroke="#f472b6" strokeWidth="0.7" />
          </svg>
        </div>
      );
    }

    // 0A2. DONUT VASE & PAMPAS GRASS
    if (cid.includes("pampas")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="18" ry="2.8" fill="#0f172a" opacity="0.12" />
            {/* Fluffy plumes */}
            <path d="M 44 26 Q 34 12 28 5" stroke="#e7e5e4" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 44 26 L 44 3" stroke="#f5f5f4" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 44 26 Q 54 12 60 6" stroke="#e7e5e4" strokeWidth="2.8" strokeLinecap="round" />
            {/* Donut Ceramic Vase Body */}
            <circle cx="44" cy="36" r="11" fill="#f5f5f4" stroke="#a8a29e" strokeWidth="1.2" />
            <circle cx="44" cy="36" r="5" fill="#f8fafc" stroke="#a8a29e" strokeWidth="1" />
          </svg>
        </div>
      );
    }

    // 0A3. OLIVE FOLIAGE IN CHARCOAL STONEWARE URN
    if (cid.includes("olive")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="16" ry="2.5" fill="#0f172a" opacity="0.14" />
            {/* Leafy branches */}
            <path d="M 44 26 Q 30 14 26 8" stroke="#4a3a2a" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <path d="M 44 26 Q 54 12 60 7" stroke="#4a3a2a" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <path d="M 44 26 L 44 4" stroke="#4a3a2a" strokeWidth="1.2" strokeLinecap="round" />
            {/* Olive leaves & dark olives */}
            <ellipse cx="28" cy="9" rx="3.5" ry="1.5" transform="rotate(-30 28 9)" fill="#546c4f" stroke="#364932" strokeWidth="0.6" />
            <circle cx="31" cy="13" r="1.5" fill="#1c1917" />
            <ellipse cx="58" cy="8" rx="3.5" ry="1.5" transform="rotate(25 58 8)" fill="#546c4f" stroke="#364932" strokeWidth="0.6" />
            <circle cx="55" cy="12" r="1.5" fill="#1c1917" />
            <ellipse cx="44" cy="5" rx="3.5" ry="1.5" transform="rotate(-75 44 5)" fill="#6a8463" />
            {/* Charcoal Fluted Urn Body */}
            <path d="M 36 48 L 33 34 Q 32 29 38 27 L 50 27 Q 56 29 55 34 L 52 48 Z" fill="#334155" stroke="#1e293b" strokeWidth="1.2" />
            <ellipse cx="44" cy="27" rx="6" ry="1.8" fill="#475569" stroke="#1e293b" strokeWidth="1" />
            <ellipse cx="44" cy="27" rx="3.8" ry="1" fill="#0f172a" />
          </svg>
        </div>
      );
    }

    // 0A4. FOOTED MARBLE FRUIT BOWL
    if (cid.includes("bowl")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="22" ry="3" fill="#0f172a" opacity="0.14" />
            {/* Pedestal Foot */}
            <ellipse cx="44" cy="44" rx="8" ry="2.2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
            <path d="M 40 44 L 40 37 L 48 37 L 48 44 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
            {/* Fresh Colorful Fruits */}
            <circle cx="37" cy="28" r="4.2" fill="#eab308" stroke="#ca8a04" strokeWidth="0.6" />
            <circle cx="49" cy="27" r="4.5" fill="#ef4444" stroke="#b91c1c" strokeWidth="0.6" />
            <circle cx="43" cy="24" r="4.8" fill="#f97316" stroke="#ea580c" strokeWidth="0.6" />
            {/* Marble Bowl Rim & Body */}
            <path d="M 22 30 Q 22 41 44 41 Q 66 41 66 30 Z" fill="url(#marbleGrad)" stroke={strokeMedium} strokeWidth="1.2" />
            <ellipse cx="44" cy="30" rx="22" ry="5.5" fill="#f8fafc" stroke={strokeMedium} strokeWidth="1.2" />
            <ellipse cx="44" cy="30" rx="19" ry="4" fill="#cbd5e1" opacity="0.6" />
          </svg>
        </div>
      );
    }

    // 0A5. BOTANICAL LANDSCAPE WALL ART
    if (cid.includes("landscape") || cid.includes("bot")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="24" ry="2.5" fill="#0f172a" opacity="0.12" />
            {/* Champagne Brass Floating Frame */}
            <rect x="20" y="6" width="44" height="38" rx="1.5" fill="#d4af37" stroke="#b45309" strokeWidth="1" />
            {/* Canvas Surface */}
            <rect x="22.5" y="8.5" width="39" height="33" fill="#fdfbf7" />
            {/* Landscape Art Scene: Rolling Hills, Pines, Sun */}
            <circle cx="48" cy="18" r="5" fill="#fbbf24" opacity="0.8" />
            <path d="M 22.5 34 Q 32 24 44 29 Q 54 32 61.5 28 L 61.5 41.5 L 22.5 41.5 Z" fill="#6b7c72" />
            <path d="M 22.5 37 Q 36 29 48 35 Q 56 34 61.5 32 L 61.5 41.5 L 22.5 41.5 Z" fill="#2e4438" />
            {/* Miniature Pine Tree Silhouettes */}
            <polygon points="34,26 31,31 37,31" fill="#1b2e23" />
            <polygon points="38,24 35,30 41,30" fill="#1b2e23" />
          </svg>
        </div>
      );
    }

    // 0A6. GEOMETRIC BAUHAUS WALL CANVAS
    if (cid.includes("bauhaus") || cid.includes("bau")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="24" ry="2.5" fill="#0f172a" opacity="0.12" />
            {/* Slim Black Gallery Frame */}
            <rect x="20" y="6" width="44" height="38" rx="1.5" fill="#18181b" stroke="#09090b" strokeWidth="1" />
            <rect x="22.5" y="8.5" width="39" height="33" fill="#f8fafc" />
            {/* Modern Bauhaus Composition */}
            <path d="M 28 36 L 28 22 A 8 8 0 0 1 44 22 L 44 36 Z" fill="#1d4ed8" opacity="0.9" />
            <circle cx="48" cy="22" r="7.5" fill="#c2410c" opacity="0.9" />
            <circle cx="36" cy="18" r="4" fill="#eab308" />
            <line x1="26" y1="36" x2="58" y2="36" stroke="#0f172a" strokeWidth="1.8" />
            <line x1="50" y1="12" x2="50" y2="40" stroke="#0f172a" strokeWidth="1.2" />
          </svg>
        </div>
      );
    }

    // 0A7. MODERN MINIMALIST CANVAS ART (Walnut Floating Frame)
    if (cid.includes("art") || item.renderType === "decor_wall_art") {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="24" ry="2.5" fill="#0f172a" opacity="0.12" />
            {/* Natural Walnut Frame */}
            <rect x="20" y="6" width="44" height="38" rx="1.5" fill="#5c3a21" stroke="#3b2314" strokeWidth="1" />
            <rect x="22.5" y="8.5" width="39" height="33" fill="#fdfbf7" />
            {/* Minimalist Organic Shapes */}
            <ellipse cx="40" cy="24" rx="12" ry="8" transform="rotate(-15 40 24)" fill="#d97706" opacity="0.85" />
            <circle cx="48" cy="27" r="7.5" fill="#334155" opacity="0.85" />
            <ellipse cx="34" cy="29" rx="5" ry="3.5" fill="#e2e8f0" />
            <path d="M 28 35 Q 40 20 54 28" stroke="#1e293b" strokeWidth="1.4" fill="none" />
          </svg>
        </div>
      );
    }

    // 0A8. FLOATING WALNUT DISPLAY SHELF
    if (cid.includes("shelf") || item.renderType === "decor_wall_shelf") {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="46" rx="30" ry="2.5" fill="#0f172a" opacity="0.12" />
            {/* Thick 3D Solid Walnut Shelf Plank */}
            <polygon points="14,31 66,31 74,25 22,25" fill="#854d0e" stroke="#54361e" strokeWidth="1" />
            <polygon points="14,31 66,31 66,36 14,36" fill="#713f12" stroke="#451a03" strokeWidth="1" />
            <polygon points="66,31 74,25 74,30 66,36" fill="#54361e" stroke="#451a03" strokeWidth="1" />
            {/* Styled Decor on the Shelf */}
            <path d="M 27 31 L 26 23 Q 26 20 29 19 L 31 19 Q 34 20 34 23 L 33 31 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
            <line x1="30" y1="19" x2="28" y2="13" stroke="#4a6344" strokeWidth="1" />
            <circle cx="28" cy="13" r="1.5" fill="#22c55e" />
            <rect x="42" y="27.5" width="16" height="3.5" rx="0.5" fill="#1e293b" stroke="#0f172a" strokeWidth="0.6" />
            <rect x="44" y="24" width="13" height="3.5" rx="0.5" fill="#d97706" stroke="#b45309" strokeWidth="0.6" />
            <path d="M 64 32 Q 67 36 65 42" stroke="#15803d" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <circle cx="66" cy="36" r="1.8" fill="#22c55e" />
            <circle cx="65" cy="41" r="1.5" fill="#16a34a" />
          </svg>
        </div>
      );
    }

    // 0A9. CIRCULAR BRASS WALL MIRROR
    if (cid.includes("mirror-round") || cid.includes("mirr-rnd")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="20" ry="2.2" fill="#0f172a" opacity="0.14" />
            <circle cx="44" cy="27" r="21" fill="#d97706" stroke="#b45309" strokeWidth="1.2" />
            <circle cx="44" cy="27" r="19.2" fill="#fbbf24" />
            <circle cx="44" cy="27" r="18" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="0.8" />
            <line x1="32" y1="36" x2="48" y2="14" stroke="#ffffff" strokeWidth="2.4" opacity="0.85" strokeLinecap="round" />
            <line x1="38" y1="39" x2="52" y2="20" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    // 0A10. SANSEVIERIA SNAKE PLANT
    if (cid.includes("snake")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="16" ry="2.6" fill="#0f172a" opacity="0.12" />
            <path d="M 44 36 Q 36 20 38 6 Q 42 18 44 36 Z" fill="#15803d" stroke="#facc15" strokeWidth="1" />
            <path d="M 44 36 Q 44 16 45 4 Q 46 16 44 36 Z" fill="#166534" stroke="#facc15" strokeWidth="1" />
            <path d="M 44 36 Q 52 20 50 7 Q 46 18 44 36 Z" fill="#15803d" stroke="#facc15" strokeWidth="1" />
            <path d="M 36 47 L 34 35 L 54 35 L 52 47 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="44" cy="35" rx="10" ry="2.2" fill="#292524" />
          </svg>
        </div>
      );
    }

    // 0A11. MONSTERA FLOOR PLANT
    if (cid.includes("monstera")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="18" ry="2.6" fill="#0f172a" opacity="0.14" />
            <path d="M 44 35 Q 36 20 28 14" stroke="#15803d" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M 44 35 Q 52 18 60 12" stroke="#15803d" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M 44 35 L 44 10" stroke="#166534" strokeWidth="1.8" strokeLinecap="round" />
            <ellipse cx="26" cy="14" rx="8" ry="6" transform="rotate(-30 26 14)" fill="#16a34a" stroke="#14532d" strokeWidth="0.8" />
            <line x1="22" y1="12" x2="26" y2="14" stroke="#f8fafc" strokeWidth="1.2" />
            <line x1="28" y1="11" x2="26" y2="14" stroke="#f8fafc" strokeWidth="1.2" />
            <ellipse cx="61" cy="12" rx="8" ry="6" transform="rotate(30 61 12)" fill="#16a34a" stroke="#14532d" strokeWidth="0.8" />
            <line x1="65" y1="10" x2="61" y2="12" stroke="#f8fafc" strokeWidth="1.2" />
            <line x1="59" y1="9" x2="61" y2="12" stroke="#f8fafc" strokeWidth="1.2" />
            <ellipse cx="44" cy="8" rx="8" ry="6" fill="#22c55e" stroke="#15803d" strokeWidth="0.8" />
            <path d="M 35 48 L 33 34 L 55 34 L 53 48 Z" fill="#c2410c" stroke="#9a3412" strokeWidth="1.2" />
            <ellipse cx="44" cy="34" rx="11" ry="2.4" fill="#7c2d12" />
          </svg>
        </div>
      );
    }

    // 0A12. BIRD OF PARADISE FLOOR PLANT 66"
    if (cid.includes("paradise") || cid.includes("bop")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="18" ry="2.6" fill="#0f172a" opacity="0.14" />
            <path d="M 44 36 L 36 10" stroke="#166534" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 44 36 L 44 4" stroke="#15803d" strokeWidth="2.0" strokeLinecap="round" />
            <path d="M 44 36 L 52 10" stroke="#166534" strokeWidth="1.8" strokeLinecap="round" />
            <ellipse cx="34" cy="10" rx="5" ry="9" transform="rotate(-20 34 10)" fill="#16a34a" stroke="#14532d" strokeWidth="0.8" />
            <ellipse cx="44" cy="6" rx="5.5" ry="10" fill="#22c55e" stroke="#15803d" strokeWidth="0.8" />
            <ellipse cx="54" cy="10" rx="5" ry="9" transform="rotate(20 54 10)" fill="#16a34a" stroke="#14532d" strokeWidth="0.8" />
            <path d="M 36 48 L 33 34 L 55 34 L 52 48 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="44" cy="34" rx="11" ry="2.2" fill="#292524" />
          </svg>
        </div>
      );
    }

    // 0A13. ZEN JUNIPER BONSAI
    if (cid.includes("bonsai") || cid.includes("bon-")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="22" ry="2.5" fill="#0f172a" opacity="0.12" />
            <path d="M 44 38 Q 32 32 36 24 Q 40 18 52 14" stroke="#713f12" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M 44 38 Q 32 32 36 24 Q 40 18 52 14" stroke="#a16207" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            <ellipse cx="32" cy="22" rx="7" ry="3.5" fill="#15803d" stroke="#14532d" strokeWidth="0.8" />
            <ellipse cx="54" cy="13" rx="9" ry="4" fill="#16a34a" stroke="#14532d" strokeWidth="0.8" />
            <ellipse cx="44" cy="17" rx="7" ry="3.5" fill="#22c55e" stroke="#15803d" strokeWidth="0.8" />
            <ellipse cx="44" cy="40" rx="18" ry="4.5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.2" />
            <ellipse cx="44" cy="39" rx="15" ry="3.2" fill="#4d7c0f" />
          </svg>
        </div>
      );
    }

    // 0A14. CHARCUTERIE SERVING BOARD
    if (cid.includes("board") || cid.includes("charcuterie")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="46" rx="28" ry="3.5" fill="#0f172a" opacity="0.12" />
            <rect x="18" y="22" width="42" height="20" rx="3" fill="#854d0e" stroke="#54361e" strokeWidth="1.2" />
            <rect x="60" y="28" width="10" height="8" rx="2" fill="#713f12" stroke="#54361e" strokeWidth="1" />
            <circle cx="66" cy="32" r="1.5" fill="#f8fafc" />
            <circle cx="28" cy="32" r="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
            <circle cx="28" cy="32" r="3.2" fill="#e2e8f0" />
            <line x1="40" y1="26" x2="52" y2="38" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="38" y1="24" x2="42" y2="28" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    // 0A15. SATIN BRASS CANDLESTICK TRIO
    if (cid.includes("candle")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="24" ry="3" fill="#0f172a" opacity="0.12" />
            <path d="M 28 46 L 36 46 L 33 28 L 31 28 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
            <rect x="31" y="14" width="2" height="14" fill="#fefce8" stroke="#cbd5e1" strokeWidth="0.5" />
            <ellipse cx="32" cy="11" rx="1.5" ry="2.5" fill="#ea580c" />
            <circle cx="32" cy="11.5" r="0.8" fill="#fef08a" />
            <path d="M 40 47 L 48 47 L 45 22 L 43 22 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
            <rect x="43" y="6" width="2" height="16" fill="#fefce8" stroke="#cbd5e1" strokeWidth="0.5" />
            <ellipse cx="44" cy="3.5" rx="1.8" ry="3" fill="#ea580c" />
            <circle cx="44" cy="4" r="1" fill="#fef08a" />
            <path d="M 52 46 L 60 46 L 57 32 L 55 32 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
            <rect x="55" y="20" width="2" height="12" fill="#fefce8" stroke="#cbd5e1" strokeWidth="0.5" />
            <ellipse cx="56" cy="17.5" rx="1.5" ry="2.2" fill="#ea580c" />
            <circle cx="56" cy="18" r="0.8" fill="#fef08a" />
          </svg>
        </div>
      );
    }

    // 0A16. CULINARY HERB PLANTER TRIO
    if (cid.includes("herb")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="26" ry="3" fill="#0f172a" opacity="0.12" />
            <rect x="18" y="40" width="48" height="6" rx="2" fill="#d97706" stroke="#92400e" strokeWidth="1" />
            {[26, 44, 62].map((cx, idx) => (
              <g key={idx}>
                <path d={`M ${cx - 7} 42 L ${cx - 6} 28 L ${cx + 6} 28 L ${cx + 7} 42 Z`} fill="#c2410c" stroke="#9a3412" strokeWidth="0.8" />
                <ellipse cx={cx} cy="28" rx="6" ry="1.8" fill="#7c2d12" />
                <circle cx={cx} cy="22" r="5" fill={idx === 0 ? "#15803d" : idx === 1 ? "#166534" : "#16a34a"} opacity="0.9" />
                <circle cx={cx - 2} cy="24" r="3.5" fill="#22c55e" opacity="0.75" />
                <circle cx={cx + 2} cy="23" r="3.5" fill="#15803d" opacity="0.75" />
              </g>
            ))}
          </svg>
        </div>
      );
    }

    // 0A17. CAST-IRON ENAMELED COOKWARE SET
    if (cid.includes("cookware") || cid.includes("cook")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="26" ry="3" fill="#0f172a" opacity="0.14" />
            <line x1="16" y1="36" x2="28" y2="39" stroke="#18181b" strokeWidth="2.5" strokeLinecap="round" />
            <ellipse cx="36" cy="40" rx="10" ry="4.5" fill="#27272a" stroke="#18181b" strokeWidth="1.2" />
            <path d="M 44 46 L 40 30 L 68 30 L 64 46 Z" fill="#14532d" stroke="#052e16" strokeWidth="1.2" />
            <ellipse cx="54" cy="30" rx="14" ry="4" fill="#166534" stroke="#052e16" strokeWidth="1" />
            <path d="M 40 30 Q 54 22 68 30 Z" fill="#15803d" stroke="#052e16" strokeWidth="1" />
            <ellipse cx="54" cy="24" rx="2.2" ry="1.2" fill="#d97706" />
          </svg>
        </div>
      );
    }

    // 0A18. ROTATING SPICE CAROUSEL
    if (cid.includes("spice")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="24" ry="3" fill="#0f172a" opacity="0.14" />
            <ellipse cx="44" cy="44" rx="22" ry="5.5" fill="#334155" stroke="#1e293b" strokeWidth="1.2" />
            {[-12, -4, 4, 12].map((ox, i) => (
              <g key={i}>
                <rect x={44 + ox - 3} y="25" width="6" height="15" rx="1" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" opacity="0.85" />
                <rect x={44 + ox - 2.5} y="28" width="5" height="10" fill={["#b45309", "#15803d", "#b91c1c", "#ca8a04"][i]} />
                <rect x={44 + ox - 3.5} y="22" width="7" height="3" rx="0.8" fill="#78350f" stroke="#451a03" strokeWidth="0.6" />
              </g>
            ))}
          </svg>
        </div>
      );
    }

    // 0A19. FIDDLE LEAF FIG TREE (Default Potted Botanical Plant)
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse cx="44" cy="50" rx="20" ry="2.8" fill="#0f172a" opacity="0.14" />
          <path d="M 44 34 L 44 20 Q 42 12 34 8" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M 44 26 Q 48 16 56 10" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M 44 20 L 44 6" stroke="#451a03" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <ellipse cx="32" cy="7" rx="5" ry="3.5" fill="#15803d" stroke="#14532d" strokeWidth="0.8" />
          <ellipse cx="26" cy="11" rx="4.5" ry="3" fill="#16a34a" />
          <ellipse cx="38" cy="12" rx="4" ry="2.8" fill="#22c55e" />
          <ellipse cx="58" cy="9" rx="5" ry="3.5" fill="#15803d" stroke="#14532d" strokeWidth="0.8" />
          <ellipse cx="52" cy="14" rx="4.5" ry="3" fill="#16a34a" />
          <ellipse cx="62" cy="15" rx="4" ry="2.8" fill="#22c55e" />
          <ellipse cx="44" cy="5" rx="5" ry="3.5" fill="#15803d" stroke="#14532d" strokeWidth="0.8" />
          <ellipse cx="40" cy="10" rx="4" ry="2.8" fill="#22c55e" />
          <ellipse cx="48" cy="9" rx="4" ry="2.8" fill="#16a34a" />
          <path d="M 33 48 L 30 33 L 58 33 L 55 48 Z" fill="#ffffff" stroke={strokeDark} strokeWidth="1.2" />
          <ellipse cx="44" cy="33" rx="14" ry="3.8" fill="#292524" stroke={strokeDark} strokeWidth="1" />
          <ellipse cx="44" cy="33" rx="11" ry="2.5" fill="#1c1917" />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 0B. 3D BATHROOM FIXTURES & VANITIES
  // =========================================================================
  if (
    cat === "vanity" ||
    cat === "bath_fixture" ||
    cid.startsWith("bath-") ||
    cid.startsWith("vanity-") ||
    item.renderType?.startsWith("vanity_") ||
    item.renderType?.startsWith("bathtub_") ||
    item.renderType?.startsWith("shower_") ||
    item.renderType?.startsWith("toilet_") ||
    item.renderType === "towel_rack" ||
    item.renderType === "bath_mirror"
  ) {
    const isLinen = cid.includes("linen") || name.includes("linen") || (cat === "tall_cabinet" && (cid.startsWith("vanity-") || cid.startsWith("bath-")));
    const isShower = cid.includes("shower") || item.renderType === "shower_glass";
    const isFreestandingTub = (cid.includes("freestanding") || (cid.includes("tub") && !cid.includes("alcove")) || item.renderType === "bathtub_freestanding") && !isShower;
    const isAlcoveTub = (cid.includes("alcove") || item.renderType === "bathtub_alcove") && !isShower;
    const isToilet = cid.includes("toilet") || item.renderType === "toilet_elongated";
    const isTowelWarmer = cid.includes("towel") || item.renderType === "towel_rack";
    const isLedMirror = (cid.includes("mirror") || item.renderType === "bath_mirror") && !isShower;
    const isDoubleVanity =
      !isShower &&
      !isLinen &&
      !isFreestandingTub &&
      !isAlcoveTub &&
      !isToilet &&
      !isTowelWarmer &&
      !isLedMirror &&
      (cid.includes("double") || item.renderType === "vanity_double" || ((cid.includes("vanity") || cat === "vanity") && (cid.includes("60") || cid.includes("72"))));
    const isVanity =
      !isLinen &&
      !isShower &&
      !isFreestandingTub &&
      !isAlcoveTub &&
      !isToilet &&
      !isTowelWarmer &&
      !isLedMirror &&
      !isDoubleVanity &&
      (cat === "vanity" || (cid.includes("vanity") && !cid.includes("linen")) || item.renderType?.startsWith("vanity_"));

    // 0B0. TALL BATHROOM LINEN TOWER (18"W x 84"H)
    if (isLinen) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse
              cx="43"
              cy="51"
              rx="17"
              ry="2.2"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Toe Kick */}
            <polygon points="28,49 48,49 53,45 33,45" fill="#1e293b" />

            {/* Slim 18" Tower Carcass */}
            <polygon
              points="27,5 49,5 54,1 32,1"
              fill="#f8fafc"
              stroke={strokeMedium}
              strokeWidth="0.8"
            />
            <polygon
              points="49,5 54,1 54,43 49,47"
              fill={cabSide}
              stroke={strokeLight}
              strokeWidth="1"
            />
            <polygon
              points="27,5 49,5 49,47 27,47"
              fill={cabFront}
              stroke={strokeMedium}
              strokeWidth="1.2"
            />

            {/* Upper Framed Door with Clear Glass Insert */}
            <rect
              x="29"
              y="7"
              width="18"
              height="23"
              rx="0.8"
              fill={cabPanel}
              stroke={strokeLight}
              strokeWidth="0.8"
            />
            <rect
              x="31"
              y="9"
              width="14"
              height="19"
              rx="0.5"
              fill="#f0f9ff"
              stroke="#bae6fd"
              strokeWidth="0.6"
              opacity="0.8"
            />
            {/* Glass Shelves & Neatly Stacked Soft Rolled Linen Towels */}
            <line
              x1="31"
              y1="15"
              x2="45"
              y2="15"
              stroke="#93c5fd"
              strokeWidth="0.6"
            />
            <rect
              x="33"
              y="11.5"
              width="10"
              height="3"
              rx="0.8"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="0.4"
            />
            <line
              x1="31"
              y1="21"
              x2="45"
              y2="21"
              stroke="#93c5fd"
              strokeWidth="0.6"
            />
            <rect
              x="33"
              y="17.5"
              width="10"
              height="3"
              rx="0.8"
              fill="#ccfbf1"
              stroke="#5eead4"
              strokeWidth="0.4"
            />
            {/* Brass vertical handle */}
            <line
              x1="44.5"
              y1="16"
              x2="44.5"
              y2="23"
              stroke={goldHandle}
              strokeWidth="1.4"
              strokeLinecap="round"
            />

            {/* Lower 3 Linen Drawers */}
            <rect
              x="29"
              y="31.5"
              width="18"
              height="4.2"
              rx="0.5"
              fill={cabPanel}
              stroke={strokeLight}
              strokeWidth="0.6"
            />
            <line
              x1="36"
              y1="33.6"
              x2="40"
              y2="33.6"
              stroke={goldHandle}
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            <rect
              x="29"
              y="36.5"
              width="18"
              height="4.2"
              rx="0.5"
              fill={cabPanel}
              stroke={strokeLight}
              strokeWidth="0.6"
            />
            <line
              x1="36"
              y1="38.6"
              x2="40"
              y2="38.6"
              stroke={goldHandle}
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            <rect
              x="29"
              y="41.5"
              width="18"
              height="4.2"
              rx="0.5"
              fill={cabPanel}
              stroke={strokeLight}
              strokeWidth="0.6"
            />
            <line
              x1="36"
              y1="43.6"
              x2="40"
              y2="43.6"
              stroke={goldHandle}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    }

    // 0B1. BACKLIT LED VANITY MIRROR
    if (isLedMirror) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="22" ry="2.5" fill="#0f172a" opacity="0.12" />
            <rect x="23" y="6" width="38" height="38" rx="3" fill="#fef08a" opacity="0.45" />
            <rect x="25" y="8" width="34" height="34" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
            <rect x="26.5" y="9.5" width="31" height="31" rx="1.5" fill="#f0f9ff" stroke="#e2e8f0" strokeWidth="0.8" />
            <line x1="30" y1="36" x2="52" y2="14" stroke="#ffffff" strokeWidth="2.4" opacity="0.9" strokeLinecap="round" />
            <line x1="36" y1="38" x2="55" y2="19" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
            <circle cx="44" cy="35" r="1.5" fill="#38bdf8" opacity="0.8" />
          </svg>
        </div>
      );
    }

    // 0B2. DOUBLE SINK MASTER VANITY 60" - 72"
    if (isDoubleVanity) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="34" ry="3.5" fill="#0f172a" opacity="0.14" />
            <polygon points="12,48 68,48 74,43 18,43" fill="#1e293b" />
            <polygon points="72,12 80,6 80,41 72,46" fill={cabSide} stroke={strokeLight} strokeWidth="1" />
            <polygon points="8,12 72,12 72,46 8,46" fill={cabFront} stroke={strokeMedium} strokeWidth="1.2" />
            <polygon points="6,9 74,9 82,3 14,3" fill="url(#marbleGrad)" stroke={strokeMedium} strokeWidth="1" />
            <polygon points="6,9 74,9 74,12 6,12" fill="#e2e8f0" stroke={strokeMedium} strokeWidth="0.8" />
            <polygon points="74,9 82,3 82,6 74,12" fill="#cbd5e1" stroke={strokeMedium} strokeWidth="0.8" />
            <ellipse cx="26" cy="7" rx="8" ry="2.6" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.7" />
            <circle cx="26" cy="7" r="1" fill="#475569" />
            <path d="M 26 5 L 26 1 Q 26 -2 24 -2 Q 22 -2 22 0 L 22 2" stroke="#d97706" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            <ellipse cx="54" cy="7" rx="8" ry="2.6" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.7" />
            <circle cx="54" cy="7" r="1" fill="#475569" />
            <path d="M 54 5 L 54 1 Q 54 -2 52 -2 Q 50 -2 50 0 L 50 2" stroke="#d97706" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            <rect x="11" y="16" width="18" height="26" rx="0.8" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <line x1="26" y1="23" x2="26" y2="33" stroke={goldHandle} strokeWidth="1.8" strokeLinecap="round" />
            <rect x="32" y="16" width="16" height="7.5" rx="0.6" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <line x1="36" y1="19.7" x2="44" y2="19.7" stroke={goldHandle} strokeWidth="1.6" strokeLinecap="round" />
            <rect x="32" y="25" width="16" height="7.5" rx="0.6" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <line x1="36" y1="28.7" x2="44" y2="28.7" stroke={goldHandle} strokeWidth="1.6" strokeLinecap="round" />
            <rect x="32" y="34" width="16" height="8" rx="0.6" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <line x1="36" y1="38" x2="44" y2="38" stroke={goldHandle} strokeWidth="1.6" strokeLinecap="round" />
            <rect x="51" y="16" width="18" height="26" rx="0.8" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <line x1="54" y1="23" x2="54" y2="33" stroke={goldHandle} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    // 0B3. SINGLE SINK VANITY 30" - 48"
    if (isVanity) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="28" ry="3" fill="#0f172a" opacity="0.14" />
            <polygon points="18,48 58,48 64,43 24,43" fill="#1e293b" />
            <polygon points="62,12 72,5 72,41 62,46" fill={cabSide} stroke={strokeLight} strokeWidth="1" />
            <polygon points="14,12 62,12 62,46 14,46" fill={cabFront} stroke={strokeMedium} strokeWidth="1.2" />
            <polygon points="12,9 64,9 74,3 22,3" fill="url(#marbleGrad)" stroke={strokeMedium} strokeWidth="1" />
            <polygon points="12,9 64,9 64,12 12,12" fill="#e2e8f0" stroke={strokeMedium} strokeWidth="0.8" />
            <polygon points="64,9 74,3 74,6 64,12" fill="#cbd5e1" stroke={strokeMedium} strokeWidth="0.8" />
            <ellipse cx="40" cy="7" rx="10" ry="3" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
            <circle cx="40" cy="7" r="1.1" fill="#475569" />
            <path d="M 40 5 L 40 0 Q 40 -3 37 -3 Q 34 -3 34 -1 L 34 1" stroke="#d97706" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <rect x="17" y="16" width="20" height="26" rx="0.8" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <rect x="19.5" y="19" width="15" height="20" rx="0.5" fill={cabTop} stroke="#cbd5e1" strokeWidth="0.6" />
            <line x1="33" y1="24" x2="33" y2="34" stroke={goldHandle} strokeWidth="1.8" strokeLinecap="round" />
            <rect x="39" y="16" width="20" height="26" rx="0.8" fill={cabPanel} stroke={strokeLight} strokeWidth="0.8" />
            <rect x="41.5" y="19" width="15" height="20" rx="0.5" fill={cabTop} stroke="#cbd5e1" strokeWidth="0.6" />
            <line x1="43" y1="24" x2="43" y2="34" stroke={goldHandle} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    // 0B4. FREESTANDING SOAKING BATHTUB 66"
    if (isFreestandingTub) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="32" ry="3.5" fill="#0f172a" opacity="0.14" />
            <path d="M 18 47 L 18 20 Q 18 14 24 14 L 28 15" stroke="#94a3b8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <line x1="22" y1="22" x2="22" y2="28" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M 16 26 Q 14 47 44 47 Q 74 47 72 26 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="44" cy="26" rx="28" ry="8.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="44" cy="26" rx="24" ry="6.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="0.8" />
            <ellipse cx="44" cy="28" rx="20" ry="4.5" fill="#bae6fd" opacity="0.6" />
            <circle cx="44" cy="28.5" r="1.3" fill="#475569" />
          </svg>
        </div>
      );
    }

    // 0B5. ALCOVE APRON BATHTUB 60"
    if (isAlcoveTub) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="30" ry="3.2" fill="#0f172a" opacity="0.14" />
            <polygon points="12,18 68,18 76,11 20,11" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
            <polygon points="68,18 76,11 76,41 68,47" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
            <polygon points="12,18 68,18 68,47 12,47" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="42" cy="15" rx="22" ry="4.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="0.8" />
            <ellipse cx="42" cy="16" rx="18" ry="3" fill="#bae6fd" opacity="0.6" />
            <rect x="16" y="24" width="48" height="19" rx="1" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="0.8" />
          </svg>
        </div>
      );
    }

    // 0B6. WALK-IN GLASS SHOWER ENCLOSURE 48" - 60"
    if (isShower) {
      const isMasterShower =
        cid.includes("walkin") ||
        cid.includes("60") ||
        name.includes("master");

      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx={isMasterShower ? 34 : 28}
              ry="3.4"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Low-profile shower base threshold */}
            <polygon
              points={
                isMasterShower
                  ? "12,46 70,46 78,40 20,40"
                  : "18,46 64,46 72,40 26,40"
              }
              fill="#f8fafc"
              stroke="#94a3b8"
              strokeWidth="1"
            />
            <polygon
              points={
                isMasterShower
                  ? "12,46 70,46 70,48 12,48"
                  : "18,46 64,46 64,48 18,48"
              }
              fill="#e2e8f0"
              stroke="#94a3b8"
              strokeWidth="0.8"
            />
            <polygon
              points={
                isMasterShower
                  ? "70,46 78,40 78,42 70,48"
                  : "64,46 72,40 72,42 64,48"
              }
              fill="#cbd5e1"
              stroke="#94a3b8"
              strokeWidth="0.8"
            />

            {/* Linear floor drain */}
            <line
              x1={isMasterShower ? "30" : "38"}
              y1="43"
              x2={isMasterShower ? "60" : "52"}
              y2="43"
              stroke="#475569"
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Overhead Rain Shower Head(s) */}
            {isMasterShower ? (
              <>
                {/* Left Shower Head */}
                <path
                  d="M 26 6 L 36 6 L 36 10"
                  stroke="#64748b"
                  strokeWidth="1.6"
                  fill="none"
                  strokeLinecap="round"
                />
                <rect
                  x="31"
                  y="10"
                  width="10"
                  height="2.2"
                  rx="0.5"
                  fill="#475569"
                  stroke="#334155"
                  strokeWidth="0.6"
                />
                <line
                  x1="33"
                  y1="13"
                  x2="33"
                  y2="17"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
                <line
                  x1="36"
                  y1="13"
                  x2="36"
                  y2="18"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
                <line
                  x1="39"
                  y1="13"
                  x2="39"
                  y2="17"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />

                {/* Right Shower Head */}
                <path
                  d="M 48 6 L 58 6 L 58 10"
                  stroke="#64748b"
                  strokeWidth="1.6"
                  fill="none"
                  strokeLinecap="round"
                />
                <rect
                  x="53"
                  y="10"
                  width="10"
                  height="2.2"
                  rx="0.5"
                  fill="#475569"
                  stroke="#334155"
                  strokeWidth="0.6"
                />
                <line
                  x1="55"
                  y1="13"
                  x2="55"
                  y2="17"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
                <line
                  x1="58"
                  y1="13"
                  x2="58"
                  y2="18"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
                <line
                  x1="61"
                  y1="13"
                  x2="61"
                  y2="17"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
              </>
            ) : (
              <>
                <path
                  d="M 30 6 L 44 6 L 44 10"
                  stroke="#64748b"
                  strokeWidth="1.8"
                  fill="none"
                  strokeLinecap="round"
                />
                <rect
                  x="38"
                  y="10"
                  width="12"
                  height="2.5"
                  rx="0.5"
                  fill="#475569"
                  stroke="#334155"
                  strokeWidth="0.6"
                />
                <line
                  x1="41"
                  y1="14"
                  x2="41"
                  y2="18"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
                <line
                  x1="44"
                  y1="14"
                  x2="44"
                  y2="19"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
                <line
                  x1="47"
                  y1="14"
                  x2="47"
                  y2="18"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                  strokeDasharray="1 2"
                />
              </>
            )}

            {/* Frameless Glass Panel Enclosure */}
            <polygon
              points={
                isMasterShower
                  ? "20,9 74,9 74,44 20,44"
                  : "26,10 68,10 68,44 26,44"
              }
              fill="rgba(224, 242, 254, 0.45)"
              stroke="#0284c7"
              strokeWidth="1.2"
            />
            {/* Glass diagonal glare reflections */}
            <line
              x1={isMasterShower ? "26" : "30"}
              y1="14"
              x2={isMasterShower ? "40" : "40"}
              y2="38"
              stroke="#ffffff"
              strokeWidth="1.4"
              opacity="0.75"
              strokeLinecap="round"
            />
            {isMasterShower && (
              <line
                x1="52"
                y1="14"
                x2="66"
                y2="38"
                stroke="#ffffff"
                strokeWidth="1.2"
                opacity="0.6"
                strokeLinecap="round"
              />
            )}

            {/* Chrome Handle Bar */}
            <rect
              x={isMasterShower ? "68" : "62"}
              y="24"
              width="2"
              height="8"
              rx="1"
              fill="#475569"
              stroke="#334155"
              strokeWidth="0.5"
            />
            {/* Wall mounting hinges */}
            <rect
              x={isMasterShower ? "19" : "25"}
              y="14"
              width="2"
              height="3"
              fill="#334155"
            />
            <rect
              x={isMasterShower ? "19" : "25"}
              y="38"
              width="2"
              height="3"
              fill="#334155"
            />
          </svg>
        </div>
      );
    }

    // 0B7. ELONGATED COMFORT-HEIGHT TOILET
    if (isToilet) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="20" ry="2.8" fill="#0f172a" opacity="0.14" />
            <path d="M 37 49 L 36 34 L 52 34 L 51 49 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
            <ellipse cx="44" cy="34" rx="14" ry="7" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="44" cy="34" rx="11" ry="5" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />
            <ellipse cx="44" cy="35" rx="8" ry="3.2" fill="#bae6fd" opacity="0.6" />
            <rect x="33" y="10" width="22" height="20" rx="1.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="31" y="8" width="26" height="4" rx="1" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
            <ellipse cx="44" cy="9.5" rx="2.5" ry="1.2" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.6" />
            <circle cx="44" cy="9.5" r="0.7" fill="#0284c7" />
          </svg>
        </div>
      );
    }

    // 0B8. HEATED TOWEL WARMER RACK 24"
    if (isTowelWarmer) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="50" rx="20" ry="2.2" fill="#0f172a" opacity="0.1" />
            <line x1="30" y1="8" x2="30" y2="46" stroke="#64748b" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="58" y1="8" x2="58" y2="46" stroke="#64748b" strokeWidth="2.4" strokeLinecap="round" />
            {[14, 20, 26, 32, 38, 44].map((by) => (
              <line key={by} x1="30" y1={by} x2="58" y2={by} stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" />
            ))}
            <rect x="34" y="23" width="20" height="18" rx="1.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" />
            <line x1="34" y1="28" x2="54" y2="28" stroke="#f1f5f9" strokeWidth="1" />
          </svg>
        </div>
      );
    }
  }

  // =========================================================================
  // 1. CHIMNEYS & RANGE HOODS (3D ISOMETRIC CANOPY, FLUE DUCT & LIGHTING)
  // =========================================================================
  if (
    cid.includes("hood") ||
    name.includes("hood") ||
    cid.includes("chimney") ||
    name.includes("chimney")
  ) {
    const isTBox = cid.includes("tbox") || name.includes("t-box");
    const isGlass = cid.includes("glass") || name.includes("glass");
    const isBrass = cid.includes("brass") || name.includes("brass");
    const isWood = cid.includes("wood") || name.includes("wood") || cid.includes("mantel") || name.includes("mantel");
    const isPro = cid.includes("pro") || name.includes("48");

    // 1A. MODERN T-BOX CHIMNEY HOOD (3D Architectural Floating Slab)
    if (isTBox) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            {/* Ground Shadow */}
            <ellipse
              cx="44"
              cy="49"
              rx="28"
              ry="3"
              fill="#0f172a"
              opacity="0.12"
            />

            {/* Vertical Chimney Flue */}
            {/* Flue Top Face */}
            <polygon
              points="34,6 48,6 54,2 40,2"
              fill="#e2e8f0"
              stroke={strokeMedium}
              strokeWidth="0.8"
            />
            {/* Flue Front Face */}
            <polygon
              points="34,6 48,6 48,27 34,27"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1"
            />
            {/* Flue Right Side Face */}
            <polygon
              points="48,6 54,2 54,23 48,27"
              fill="#64748b"
              stroke={strokeDark}
              strokeWidth="1"
            />

            {/* Floating T-Box Slab Canopy */}
            {/* Canopy Top Surface */}
            <polygon
              points="12,27 64,27 74,18 22,18"
              fill="#f8fafc"
              stroke={strokeMedium}
              strokeWidth="1"
            />
            {/* Canopy Front Face */}
            <polygon
              points="12,27 64,27 64,39 12,39"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            {/* Canopy Right Side Return */}
            <polygon
              points="64,27 74,18 74,30 64,39"
              fill="#475569"
              stroke={strokeDark}
              strokeWidth="1.2"
            />

            {/* Touch LED Cyan Light Strip on Front Face */}
            <rect
              x="26"
              y="32"
              width="24"
              height="2.5"
              rx="1.2"
              fill="#0f172a"
            />
            <circle cx="32" cy="33.2" r="0.8" fill="#38bdf8" />
            <circle cx="38" cy="33.2" r="0.8" fill="#38bdf8" />
            <circle cx="44" cy="33.2" r="0.8" fill="#38bdf8" />

            {/* Underside Downlight Glow */}
            <polygon
              points="16,39 60,39 66,45 22,45"
              fill="#fef08a"
              opacity="0.25"
            />
          </svg>
        </div>
      );
    }

    // 1B. CURVED GLASS CANOPY CHIMNEY HOOD (3D Translucent Glass Arch)
    if (isGlass) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="49"
              rx="26"
              ry="3"
              fill="#0f172a"
              opacity="0.1"
            />

            {/* Stainless Flue Shaft */}
            <polygon
              points="36,6 48,6 54,2 42,2"
              fill="#e2e8f0"
              stroke={strokeMedium}
              strokeWidth="0.8"
            />
            <polygon
              points="36,6 48,6 48,25 36,25"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="48,6 54,2 54,21 48,25"
              fill="#64748b"
              stroke={strokeDark}
              strokeWidth="1"
            />

            {/* Central Motor Pod */}
            <polygon
              points="32,25 52,25 58,20 38,20"
              fill="#cbd5e1"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <polygon
              points="32,25 52,25 52,32 32,32"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="52,25 58,20 58,27 52,32"
              fill="#475569"
              stroke={strokeDark}
              strokeWidth="1"
            />

            {/* Sweeping 3D Curved Tempered Glass Canopy */}
            {/* Front Glass Arc Curve */}
            <path
              d="M 12 36 Q 42 24 72 36"
              stroke="#0284c7"
              strokeWidth="2.5"
              fill="none"
              opacity="0.85"
            />
            {/* Glass Depth Side Arc */}
            <path
              d="M 20 28 Q 48 18 78 28"
              stroke="#38bdf8"
              strokeWidth="1.2"
              fill="none"
              opacity="0.45"
            />
            {/* Glass Surface Translucent Mesh */}
            <path
              d="M 12 36 Q 42 24 72 36 L 78 28 Q 48 18 20 28 Z"
              fill="#38bdf8"
              opacity="0.18"
            />
            <path
              d="M 12 36 L 20 28 M 72 36 L 78 28"
              stroke="#0284c7"
              strokeWidth="1"
              opacity="0.7"
            />

            {/* Dual Underside Spot Halogens */}
            <circle cx="38" cy="32" r="1.5" fill="#fef08a" />
            <circle cx="46" cy="32" r="1.5" fill="#fef08a" />
          </svg>
        </div>
      );
    }

    // 1C. PYRAMID BRASS & CHARCOAL CHIMNEY HOOD (3D Luxury Two-Tone)
    if (isBrass) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="49"
              rx="28"
              ry="3"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Upper Flue Crown Molding in Solid Brass */}
            <polygon
              points="34,4 48,4 54,1 40,1"
              fill="#fef08a"
              stroke="#b45309"
              strokeWidth="0.8"
            />
            <polygon
              points="34,4 48,4 48,7 34,7"
              fill="url(#brassGrad)"
              stroke="#78350f"
              strokeWidth="0.8"
            />
            <polygon
              points="48,4 54,1 54,4 48,7"
              fill="#b45309"
              stroke="#78350f"
              strokeWidth="0.8"
            />

            {/* Charcoal Flue Shaft */}
            <polygon
              points="35,7 47,7 47,18 35,18"
              fill="url(#charcoalGrad)"
              stroke="#0f172a"
              strokeWidth="1"
            />
            <polygon
              points="47,7 53,4 53,15 47,18"
              fill="#0f172a"
              stroke="#0f172a"
              strokeWidth="1"
            />

            {/* 3D Sloped Charcoal Pyramid Canopy */}
            {/* Sloped Front Face */}
            <polygon
              points="12,34 64,34 47,18 35,18"
              fill="url(#charcoalGrad)"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            {/* Sloped Right Side Face */}
            <polygon
              points="64,34 74,25 53,15 47,18"
              fill="#0f172a"
              stroke="#0f172a"
              strokeWidth="1.2"
            />

            {/* Decorative Solid Brass Horizontal Mid-Band */}
            <polygon
              points="23,26 56,26 56,28 23,28"
              fill="url(#brassGrad)"
              stroke="#b45309"
              strokeWidth="0.6"
            />
            <polygon
              points="56,26 64,20 64,22 56,28"
              fill="#b45309"
              stroke="#b45309"
              strokeWidth="0.6"
            />
            {/* Rivets */}
            <circle cx="28" cy="27" r="0.6" fill="#fef08a" />
            <circle cx="39" cy="27" r="0.6" fill="#fef08a" />
            <circle cx="51" cy="27" r="0.6" fill="#fef08a" />

            {/* Heavy Brass Bottom Trim Rim */}
            <polygon
              points="10,34 66,34 76,25 20,25"
              fill="#fef08a"
              stroke="#b45309"
              strokeWidth="0.8"
            />
            <polygon
              points="10,34 66,34 66,41 10,41"
              fill="url(#brassGrad)"
              stroke="#78350f"
              strokeWidth="1.2"
            />
            <polygon
              points="66,34 76,25 76,32 66,41"
              fill="#92400e"
              stroke="#78350f"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      );
    }

    // 1D. RUSTIC WOOD BOX SHIPLAP CHIMNEY HOOD (3D Timber Beam Mantle)
    if (isWood) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="49"
              rx="28"
              ry="3"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Vertical Wood Shiplap Shaft */}
            {/* Top Ceiling Plate */}
            <polygon
              points="26,6 54,6 62,1 34,1"
              fill="#d97706"
              stroke="#78350f"
              strokeWidth="0.8"
            />
            {/* Front Shiplap Face with plank shadow lines */}
            <polygon
              points="26,6 54,6 54,32 26,32"
              fill="url(#woodGrad)"
              stroke="#451a03"
              strokeWidth="1.2"
            />
            {/* Shiplap Horizontal Grooves */}
            <line
              x1="26"
              y1="12"
              x2="54"
              y2="12"
              stroke="#451a03"
              strokeWidth="1"
            />
            <line
              x1="26"
              y1="18"
              x2="54"
              y2="18"
              stroke="#451a03"
              strokeWidth="1"
            />
            <line
              x1="26"
              y1="24"
              x2="54"
              y2="24"
              stroke="#451a03"
              strokeWidth="1"
            />
            <line
              x1="26"
              y1="30"
              x2="54"
              y2="30"
              stroke="#451a03"
              strokeWidth="1"
            />
            {/* Right Side Shiplap Return */}
            <polygon
              points="54,6 62,1 62,27 54,32"
              fill="#78350f"
              stroke="#451a03"
              strokeWidth="1.2"
            />
            <line
              x1="54"
              y1="12"
              x2="62"
              y2="7"
              stroke="#451a03"
              strokeWidth="0.8"
            />
            <line
              x1="54"
              y1="18"
              x2="62"
              y2="13"
              stroke="#451a03"
              strokeWidth="0.8"
            />
            <line
              x1="54"
              y1="24"
              x2="62"
              y2="19"
              stroke="#451a03"
              strokeWidth="0.8"
            />

            {/* Chunky Natural Solid Timber Beam Mantle */}
            {/* Top Mantle Ledge */}
            <polygon
              points="10,32 66,32 76,23 20,23"
              fill="#ca8a04"
              stroke="#78350f"
              strokeWidth="1"
            />
            {/* Front Beam Face */}
            <polygon
              points="10,32 66,32 66,42 10,42"
              fill="#854d0e"
              stroke="#451a03"
              strokeWidth="1.4"
            />
            {/* Right End-Grain Beam Face */}
            <polygon
              points="66,32 76,23 76,33 66,42"
              fill="#451a03"
              stroke="#451a03"
              strokeWidth="1.4"
            />
          </svg>
        </div>
      );
    }

    // 1E. COMMERCIAL PRO CHIMNEY HOOD 48" (3D Twin Duct Powerhouse)
    if (isPro) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="49"
              rx="32"
              ry="3.5"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Left Chimney Flue */}
            <polygon
              points="26,6 36,6 41,2 31,2"
              fill="#e2e8f0"
              stroke={strokeMedium}
              strokeWidth="0.8"
            />
            <polygon
              points="26,6 36,6 36,20 26,20"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="36,6 41,2 41,16 36,20"
              fill="#64748b"
              stroke={strokeDark}
              strokeWidth="1"
            />

            {/* Right Chimney Flue */}
            <polygon
              points="46,6 56,6 61,2 51,2"
              fill="#e2e8f0"
              stroke={strokeMedium}
              strokeWidth="0.8"
            />
            <polygon
              points="46,6 56,6 56,20 46,20"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="56,6 61,2 61,16 56,20"
              fill="#64748b"
              stroke={strokeDark}
              strokeWidth="1"
            />

            {/* Wide Pro Canopy */}
            {/* Sloped Front Face */}
            <polygon
              points="8,35 70,35 56,20 26,20"
              fill="url(#stainlessGrad)"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            {/* Sloped Right Cheek Return */}
            <polygon
              points="70,35 78,26 61,16 56,20"
              fill="#475569"
              stroke={strokeDark}
              strokeWidth="1.2"
            />

            {/* Heavy Front Commercial Rim */}
            <polygon
              points="6,35 72,35 72,42 6,42"
              fill="#334155"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            <polygon
              points="72,35 80,26 80,33 72,42"
              fill="#1e293b"
              stroke={strokeDark}
              strokeWidth="1.2"
            />

            {/* Dual Amber Heat Lamps on Underside */}
            <circle cx="30" cy="38.5" r="1.8" fill="#f59e0b" />
            <circle cx="48" cy="38.5" r="1.8" fill="#f59e0b" />
          </svg>
        </div>
      );
    }

    // 1F. CLASSIC PYRAMID CHIMNEY HOOD 36" (DEFAULT 3D PYRAMID)
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="49"
            rx="28"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Stainless Flue Shaft */}
          {/* Top Face */}
          <polygon
            points="35,5 47,5 53,1 41,1"
            fill="#e2e8f0"
            stroke={strokeMedium}
            strokeWidth="0.8"
          />
          {/* Front Face */}
          <polygon
            points="35,5 47,5 47,20 35,20"
            fill="url(#stainlessGrad)"
            stroke={strokeDark}
            strokeWidth="1"
          />
          {/* Right Side Face */}
          <polygon
            points="47,5 53,1 53,16 47,20"
            fill="#64748b"
            stroke={strokeDark}
            strokeWidth="1"
          />

          {/* 3D Sloped Pyramid Canopy */}
          {/* Sloped Front Face */}
          <polygon
            points="12,35 64,35 47,20 35,20"
            fill="url(#stainlessGrad)"
            stroke={strokeDark}
            strokeWidth="1.2"
          />
          {/* Sloped Right Side Face */}
          <polygon
            points="64,35 74,25 53,16 47,20"
            fill="#475569"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* Front Rim with Touch Buttons */}
          <polygon
            points="10,35 66,35 66,42 10,42"
            fill="#334155"
            stroke={strokeDark}
            strokeWidth="1.2"
          />
          <polygon
            points="66,35 76,25 76,32 66,42"
            fill="#1e293b"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* LED Touch Control Buttons */}
          <circle cx="34" cy="38.5" r="1.1" fill="#38bdf8" />
          <circle cx="39" cy="38.5" r="1.1" fill="#94a3b8" />
          <circle cx="44" cy="38.5" r="1.1" fill="#94a3b8" />

          {/* Underside Downlight Glow */}
          <polygon
            points="14,42 62,42 68,46 20,46"
            fill="#fef08a"
            opacity="0.25"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 2. 3D BASE CABINETS (BEVELED COUNTERTOP, SHAKER DOORS, BRASS PULLS, TOE-KICK)
  // =========================================================================
  if (cat === "base_cabinet") {
    const is3Drawer = cid.includes("drawer") || name.includes("drawer");
    const isCorner = cid.includes("corner") || name.includes("corner");
    const isSingle =
      cid.includes("12") ||
      cid.includes("15") ||
      cid.includes("18") ||
      cid.includes("24");

    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          {/* Ground Shadow */}
          <ellipse
            cx="44"
            cy="50"
            rx="28"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* 3D Recessed Toe-Kick */}
          <polygon points="18,48 58,48 64,43 24,43" fill="#1e293b" />

          {/* Cabinet Box Left & Right Depth Sides */}
          <polygon
            points="62,12 72,5 72,41 62,46"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />

          {/* Cabinet Front Face */}
          <polygon
            points="14,12 62,12 62,46 14,46"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {is3Drawer ? (
            /* 3-Drawer Front Stacks */
            <>
              {/* Drawer 1 (Top Cutlery) */}
              <rect
                x="17"
                y="14"
                width="42"
                height="8"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="18"
                x2="43"
                y2="18"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Drawer 2 (Middle Pot Drawer) */}
              <rect
                x="17"
                y="24"
                width="42"
                height="9.5"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="28.5"
                x2="43"
                y2="28.5"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Drawer 3 (Bottom Deep Drawer) */}
              <rect
                x="17"
                y="35"
                width="42"
                height="9.5"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="39.5"
                x2="43"
                y2="39.5"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          ) : isSingle ? (
            /* Single Shaker Door + Top Drawer */
            <>
              {/* Top Drawer */}
              <rect
                x="17"
                y="14"
                width="42"
                height="8"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="18"
                x2="43"
                y2="18"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Lower Shaker Door */}
              <rect
                x="17"
                y="24"
                width="42"
                height="20"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="20"
                y="27"
                width="36"
                height="14"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <line
                x1="50"
                y1="29"
                x2="50"
                y2="37"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          ) : (
            /* Double Shaker Doors + Top Cutlery Drawer */
            <>
              {/* Top Drawer */}
              <rect
                x="17"
                y="14"
                width="42"
                height="8"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="18"
                x2="43"
                y2="18"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Left Door */}
              <rect
                x="17"
                y="24"
                width="20"
                height="20"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="19.5"
                y="27"
                width="15"
                height="14"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <line
                x1="33"
                y1="29"
                x2="33"
                y2="37"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Right Door */}
              <rect
                x="39"
                y="24"
                width="20"
                height="20"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="41.5"
                y="27"
                width="15"
                height="14"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <line
                x1="43"
                y1="29"
                x2="43"
                y2="37"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          )}

          {/* 3D Overhanging Polished Countertop Slab */}
          {/* Top Surface */}
          <polygon
            points="12,9 64,9 74,3 22,3"
            fill="url(#marbleGrad)"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Front Beveled Edge */}
          <polygon
            points="12,9 64,9 64,12 12,12"
            fill="#e2e8f0"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Right Beveled Edge */}
          <polygon
            points="64,9 74,3 74,6 64,12"
            fill="#cbd5e1"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Polished White Reflection Streak */}
          <line
            x1="18"
            y1="7"
            x2="42"
            y2="7"
            stroke="#ffffff"
            strokeWidth="1"
            opacity="0.8"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 3. 3D WALL CABINETS (UPPER FLOATING STORAGE WITH SHAKER OR GLASS FRONT)
  // =========================================================================
  if (
    cat === "wall_cabinet" ||
    (cid.includes("wall-") &&
      (cat as any) !== "decor" &&
      cat !== "bath_fixture" &&
      !cid.startsWith("decor-") &&
      !cid.startsWith("bath-"))
  ) {
    const isGlass = cid.includes("glass") || name.includes("glass");
    const isOpen =
      cid.includes("open") || name.includes("open") || name.includes("shelf");

    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="22"
            ry="2.5"
            fill="#0f172a"
            opacity="0.08"
          />

          {/* Top Crown Return */}
          <polygon
            points="16,6 60,6 68,1 24,1"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Right Side Depth Face */}
          <polygon
            points="60,6 68,1 68,39 60,44"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />
          {/* Bottom Under-Cabinet Return */}
          <polygon
            points="16,44 60,44 68,39 24,39"
            fill="#94a3b8"
            stroke={strokeLight}
            strokeWidth="0.8"
          />

          {/* Front Cabinet Face */}
          <polygon
            points="16,6 60,6 60,44 16,44"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {isOpen ? (
            /* Open Floating Shelving */
            <>
              <rect
                x="19"
                y="9"
                width="38"
                height="32"
                rx="0.5"
                fill="#e2e8f0"
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              {/* Horizontal Shelves */}
              <line
                x1="19"
                y1="19"
                x2="57"
                y2="19"
                stroke={strokeDark}
                strokeWidth="1.8"
              />
              <line
                x1="19"
                y1="29"
                x2="57"
                y2="29"
                stroke={strokeDark}
                strokeWidth="1.8"
              />
              {/* Decorative items on shelves */}
              <rect
                x="24"
                y="14"
                width="6"
                height="5"
                rx="0.5"
                fill="#cbd5e1"
              />
              <rect
                x="42"
                y="24"
                width="8"
                height="5"
                rx="0.5"
                fill="#f8fafc"
              />
            </>
          ) : isGlass ? (
            /* 3D Glass Door Front with Interior Wooden Shelves & Mullions Visible Inside */
            <>
              {/* Left Door */}
              <rect
                x="18"
                y="8"
                width="19.5"
                height="33"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="20.5"
                y="10.5"
                width="14.5"
                height="28"
                rx="0.5"
                fill="#e0f2fe"
                opacity="0.75"
                stroke="#38bdf8"
                strokeWidth="0.8"
              />
              <line
                x1="20.5"
                y1="19"
                x2="35"
                y2="19"
                stroke="#94a3b8"
                strokeWidth="1"
                opacity="0.8"
              />
              <line
                x1="20.5"
                y1="30"
                x2="35"
                y2="30"
                stroke="#94a3b8"
                strokeWidth="1"
                opacity="0.8"
              />
              {/* Mullion glazing bars */}
              <line
                x1="27.75"
                y1="10.5"
                x2="27.75"
                y2="38.5"
                stroke="#cbd5e1"
                strokeWidth="0.7"
              />
              <line
                x1="20.5"
                y1="24.5"
                x2="35"
                y2="24.5"
                stroke="#cbd5e1"
                strokeWidth="0.7"
              />
              {/* Reflection sheen */}
              <line
                x1="23"
                y1="14"
                x2="31"
                y2="34"
                stroke="#ffffff"
                strokeWidth="1.2"
                opacity="0.6"
                strokeLinecap="round"
              />
              <line
                x1="33"
                y1="31"
                x2="33"
                y2="38"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Right Door */}
              <rect
                x="38.5"
                y="8"
                width="19.5"
                height="33"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="41"
                y="10.5"
                width="14.5"
                height="28"
                rx="0.5"
                fill="#e0f2fe"
                opacity="0.75"
                stroke="#38bdf8"
                strokeWidth="0.8"
              />
              <line
                x1="41"
                y1="19"
                x2="55.5"
                y2="19"
                stroke="#94a3b8"
                strokeWidth="1"
                opacity="0.8"
              />
              <line
                x1="41"
                y1="30"
                x2="55.5"
                y2="30"
                stroke="#94a3b8"
                strokeWidth="1"
                opacity="0.8"
              />
              {/* Mullion glazing bars */}
              <line
                x1="48.25"
                y1="10.5"
                x2="48.25"
                y2="38.5"
                stroke="#cbd5e1"
                strokeWidth="0.7"
              />
              <line
                x1="41"
                y1="24.5"
                x2="55.5"
                y2="24.5"
                stroke="#cbd5e1"
                strokeWidth="0.7"
              />
              {/* Reflection sheen */}
              <line
                x1="43.5"
                y1="14"
                x2="51.5"
                y2="34"
                stroke="#ffffff"
                strokeWidth="1.2"
                opacity="0.6"
                strokeLinecap="round"
              />
              <line
                x1="43.5"
                y1="31"
                x2="43.5"
                y2="38"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          ) : (
            /* Solid Double Shaker Doors */
            <>
              {/* Left Door */}
              <rect
                x="18"
                y="8"
                width="19.5"
                height="33"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="21"
                y="11"
                width="13.5"
                height="27"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <line
                x1="33"
                y1="31"
                x2="33"
                y2="38"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Right Door */}
              <rect
                x="38.5"
                y="8"
                width="19.5"
                height="33"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="41.5"
                y="11"
                width="13.5"
                height="27"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <line
                x1="43.5"
                y1="31"
                x2="43.5"
                y2="38"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4A. 3D DOUBLE OVEN / MICROWAVE TALL TOWER (30"W x 96"H)
  // =========================================================================
  if (cid.includes("oven") || name.includes("oven")) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="22"
            ry="2.5"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Toe Kick */}
          <polygon points="26,49 52,49 58,45 32,45" fill="#1e293b" />

          {/* Top Crown Return */}
          <polygon
            points="24,5 54,5 60,1 30,1"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="0.8"
          />
          {/* Right Side Depth */}
          <polygon
            points="54,5 60,1 60,43 54,47"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />

          {/* Front Face Frame */}
          <polygon
            points="24,5 54,5 54,47 24,47"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {/* Upper Flap / Storage Cabinet */}
          <rect
            x="26.5"
            y="6.5"
            width="25"
            height="6.5"
            rx="0.6"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="9.8"
            x2="42"
            y2="9.8"
            stroke={goldHandle}
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Upper Microwave / Speed Oven Unit */}
          <rect
            x="26"
            y="14.5"
            width="26"
            height="12"
            rx="0.8"
            fill="url(#stainlessGrad)"
            stroke="#475569"
            strokeWidth="0.8"
          />
          {/* Black Glass Door Window */}
          <rect
            x="28"
            y="16"
            width="16"
            height="9"
            rx="0.5"
            fill="#090d16"
            stroke="#334155"
            strokeWidth="0.5"
          />
          {/* Cyan Digital Clock / Timer */}
          <rect
            x="45.5"
            y="16"
            width="5"
            height="2.5"
            rx="0.4"
            fill="#0369a1"
          />
          <line
            x1="46.5"
            y1="17.2"
            x2="49.5"
            y2="17.2"
            stroke="#38bdf8"
            strokeWidth="0.6"
          />
          {/* Sleek Stainless Handle */}
          <line
            x1="29.5"
            y1="23.5"
            x2="42.5"
            y2="23.5"
            stroke="#f1f5f9"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <line
            x1="29.5"
            y1="23.5"
            x2="42.5"
            y2="23.5"
            stroke="#334155"
            strokeWidth="0.5"
            strokeLinecap="round"
          />

          {/* Lower Main Convection Oven Unit */}
          <rect
            x="26"
            y="28"
            width="26"
            height="14"
            rx="0.8"
            fill="url(#stainlessGrad)"
            stroke="#475569"
            strokeWidth="0.8"
          />
          {/* Black Glass Oven Door */}
          <rect
            x="28"
            y="29.5"
            width="22"
            height="11"
            rx="0.5"
            fill="#090d16"
            stroke="#334155"
            strokeWidth="0.5"
          />
          {/* Oven interior warm glow & wire rack */}
          <rect
            x="30"
            y="32"
            width="18"
            height="6.5"
            rx="0.3"
            fill="#1e1b18"
            stroke="#f59e0b"
            strokeWidth="0.4"
            strokeDasharray="2,2"
            opacity="0.6"
          />
          {/* Digital Status Indicator */}
          <circle cx="39" cy="30.5" r="0.7" fill="#38bdf8" />
          {/* Horizontal Stainless Bar Handle */}
          <line
            x1="31"
            y1="33"
            x2="47"
            y2="33"
            stroke="#f1f5f9"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line
            x1="31"
            y1="33"
            x2="47"
            y2="33"
            stroke="#334155"
            strokeWidth="0.6"
            strokeLinecap="round"
          />

          {/* Bottom Baking Sheet / Storage Drawer */}
          <rect
            x="26.5"
            y="43"
            width="25"
            height="3.5"
            rx="0.6"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="44.8"
            x2="42"
            y2="44.8"
            stroke={goldHandle}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4B. 3D CLASSICAL ROUND PILLAR / FLUTED COLUMN (12" x 108")
  // =========================================================================
  if (
    (cat === "pillar" || cid.includes("pillar") || cid.includes("column")) &&
    (cid.includes("round") || name.includes("round") || cid.includes("column"))
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="50"
            rx="18"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Stepped Square Base Plinth */}
          <polygon
            points="32,49 54,49 60,45 38,45"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="32,46 54,46 60,42 38,42"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />

          {/* Circular Molded Base Torus Ring */}
          <ellipse
            cx="46"
            cy="42"
            rx="10"
            ry="2.2"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <ellipse
            cx="46"
            cy="41"
            rx="9"
            ry="2"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.7"
          />

          {/* Cylindrical Fluted Column Shaft */}
          <defs>
            <linearGradient
              id="pillarRoundGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="25%" stopColor="#f8fafc" />
              <stop offset="60%" stopColor="#ffffff" />
              <stop offset="90%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <rect
            x="38"
            y="11"
            width="16"
            height="30"
            fill="url(#pillarRoundGrad)"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          {/* Classical Fluting Grooves */}
          <line
            x1="41"
            y1="12"
            x2="41"
            y2="40"
            stroke="#cbd5e1"
            strokeWidth="0.7"
          />
          <line
            x1="44"
            y1="12"
            x2="44"
            y2="40"
            stroke="#cbd5e1"
            strokeWidth="0.7"
          />
          <line
            x1="48"
            y1="12"
            x2="48"
            y2="40"
            stroke="#cbd5e1"
            strokeWidth="0.7"
          />
          <line
            x1="51"
            y1="12"
            x2="51"
            y2="40"
            stroke="#94a3b8"
            strokeWidth="0.7"
          />

          {/* Top Capital Necking Astragal Ring */}
          <ellipse
            cx="46"
            cy="11"
            rx="9"
            ry="2"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.7"
          />
          <ellipse
            cx="46"
            cy="9.5"
            rx="10"
            ry="2.2"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />

          {/* Top Square Abacus Crown Block */}
          <polygon
            points="34,8 56,8 62,4 40,4"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="34,8 56,8 56,5 34,5"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="56,8 62,4 62,2 56,5"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4C. 3D SQUARE ARCHITECTURAL PILLAR (12" x 108")
  // =========================================================================
  if (
    (cat === "pillar" ||
      cid.includes("pillar") ||
      cid.includes("column") ||
      cid.includes("col-sq")) &&
    (cid.includes("square") || name.includes("square"))
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="18"
            ry="2.5"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Stepped Base Plinth */}
          <polygon
            points="30,49 52,49 58,44 36,44"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="32,46 50,46 55,42 37,42"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="50,46 55,42 55,44 50,48"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />

          {/* Main Column Body */}
          <polygon
            points="34,10 48,10 48,43 34,43"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="1"
          />
          <polygon
            points="48,10 54,6 54,39 48,43"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="1"
          />

          {/* Recessed Architectural Panel Beads */}
          <rect
            x="36"
            y="13"
            width="9.5"
            height="27"
            rx="0.5"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="0.6"
          />
          {/* Mid-rail decorative molding band */}
          <polygon
            points="33.5,27 48.5,27 54.5,23 39.5,23"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.7"
          />
          <polygon
            points="33.5,28.5 48.5,28.5 48.5,27 33.5,27"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth="0.6"
          />
          <polygon
            points="48.5,28.5 54.5,24.5 54.5,23 48.5,27"
            fill="#94a3b8"
            stroke="#64748b"
            strokeWidth="0.6"
          />

          {/* Crown Capital Molding */}
          <polygon
            points="30,9 52,9 58,4 36,4"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="30,11 52,11 52,9 30,9"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="52,11 58,6 58,4 52,9"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4D. 3D STRUCTURAL CORNER POST (16" x 108")
  // =========================================================================
  if (
    cid.includes("corner") &&
    (cid.includes("post") ||
      cid.includes("col") ||
      name.includes("corner post"))
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="20"
            ry="2.6"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Corner Post Base Molding */}
          <polygon
            points="28,48 48,48 57,41 37,41"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="48,48 57,41 57,43 48,50"
            fill="#94a3b8"
            stroke="#64748b"
            strokeWidth="0.8"
          />

          {/* Substantial 16" Corner Shaft (Left face in light, Right face in shadow) */}
          <polygon
            points="30,9 47,9 47,45 30,45"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
          <polygon
            points="47,9 56,3 56,39 47,45"
            fill="#cbd5e1"
            stroke="#64748b"
            strokeWidth="1.2"
          />

          {/* Architectural Chamfered Corner Highlight */}
          <line
            x1="47"
            y1="9"
            x2="47"
            y2="45"
            stroke="#ffffff"
            strokeWidth="1"
          />

          {/* Structural Corner Head Trim / Ceiling Plate */}
          <polygon
            points="27,9 48,9 57,3 36,3"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="27,9 48,9 48,7 27,7"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="48,9 57,3 57,1 48,7"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4E. 3D WALL BUMP-OUT CHASE / DUCT PARTITION (24" x 108")
  // =========================================================================
  if (
    cid.includes("bumpout") ||
    cid.includes("chase") ||
    cid.includes("bmp") ||
    name.includes("bump-out")
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="24"
            ry="2.6"
            fill="#0f172a"
            opacity="0.12"
          />

          {/* Drywall Wall Bump-out Wide Enclosure */}
          <polygon
            points="22,7 54,7 61,2 29,2"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />
          <polygon
            points="22,7 54,7 54,47 22,47"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
          <polygon
            points="54,7 61,2 61,42 54,47"
            fill="#cbd5e1"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />

          {/* Baseboard Trim along bottom */}
          <polygon
            points="21,47 55,47 55,44 21,44"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="0.7"
          />
          <polygon
            points="55,47 62,42 62,39 55,44"
            fill="#94a3b8"
            stroke="#64748b"
            strokeWidth="0.7"
          />

          {/* Subtle architectural vertical seam indicating plumbing/duct chase */}
          <line
            x1="38"
            y1="8"
            x2="38"
            y2="44"
            stroke="#e2e8f0"
            strokeWidth="0.8"
            strokeDasharray="3,3"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4F. 3D TALL BATHROOM LINEN TOWER (18"W x 84"H)
  // =========================================================================
  if (cid.includes("linen") || name.includes("linen")) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="43"
            cy="51"
            rx="17"
            ry="2.2"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Toe Kick */}
          <polygon points="28,49 48,49 53,45 33,45" fill="#1e293b" />

          {/* Slim 18" Tower Carcass */}
          <polygon
            points="27,5 49,5 54,1 32,1"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="0.8"
          />
          <polygon
            points="49,5 54,1 54,43 49,47"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />
          <polygon
            points="27,5 49,5 49,47 27,47"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {/* Upper Framed Door with Clear Glass Insert */}
          <rect
            x="29"
            y="7"
            width="18"
            height="23"
            rx="0.8"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.8"
          />
          <rect
            x="31"
            y="9"
            width="14"
            height="19"
            rx="0.5"
            fill="#f0f9ff"
            stroke="#bae6fd"
            strokeWidth="0.6"
            opacity="0.8"
          />
          {/* Glass Shelves & Neatly Stacked Soft Rolled Linen Towels */}
          <line
            x1="31"
            y1="15"
            x2="45"
            y2="15"
            stroke="#93c5fd"
            strokeWidth="0.6"
          />
          <rect
            x="33"
            y="11.5"
            width="10"
            height="3"
            rx="0.8"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="0.4"
          />
          <line
            x1="31"
            y1="21"
            x2="45"
            y2="21"
            stroke="#93c5fd"
            strokeWidth="0.6"
          />
          <rect
            x="33"
            y="17.5"
            width="10"
            height="3"
            rx="0.8"
            fill="#ccfbf1"
            stroke="#5eead4"
            strokeWidth="0.4"
          />
          {/* Brass vertical handle */}
          <line
            x1="44.5"
            y1="16"
            x2="44.5"
            y2="23"
            stroke={goldHandle}
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Lower 3 Linen Drawers */}
          <rect
            x="29"
            y="31.5"
            width="18"
            height="4.2"
            rx="0.5"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="33.6"
            x2="40"
            y2="33.6"
            stroke={goldHandle}
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          <rect
            x="29"
            y="36.5"
            width="18"
            height="4.2"
            rx="0.5"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="38.6"
            x2="40"
            y2="38.6"
            stroke={goldHandle}
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          <rect
            x="29"
            y="41.5"
            width="18"
            height="4.2"
            rx="0.5"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="43.6"
            x2="40"
            y2="43.6"
            stroke={goldHandle}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4G. 3D TALL GLASS DISPLAY PANTRY 30"
  // =========================================================================
  if (
    cid.includes("glass") &&
    (cid.includes("pantry") ||
      cid.includes("tall") ||
      name.includes("glass display"))
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="22"
            ry="2.5"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Toe Kick */}
          <polygon points="26,49 52,49 58,45 32,45" fill="#1e293b" />

          {/* Top Crown Return */}
          <polygon
            points="24,5 54,5 60,1 30,1"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="0.8"
          />
          <polygon
            points="54,5 60,1 60,43 54,47"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />
          <polygon
            points="24,5 54,5 54,47 24,47"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {/* Upper Glass Mullion Section */}
          <rect
            x="26.5"
            y="7"
            width="25"
            height="26"
            rx="0.8"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.8"
          />
          <rect
            x="28.5"
            y="9"
            width="21"
            height="22"
            rx="0.5"
            fill="#f0f9ff"
            stroke="#bae6fd"
            strokeWidth="0.6"
            opacity="0.85"
          />
          {/* Illuminated Glass Shelves */}
          <line
            x1="28.5"
            y1="16"
            x2="49.5"
            y2="16"
            stroke="#38bdf8"
            strokeWidth="0.7"
            opacity="0.8"
          />
          <line
            x1="28.5"
            y1="23"
            x2="49.5"
            y2="23"
            stroke="#38bdf8"
            strokeWidth="0.7"
            opacity="0.8"
          />
          {/* Display China Stacks */}
          <rect
            x="31"
            y="13"
            width="7"
            height="2.5"
            rx="0.4"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="0.4"
          />
          <rect
            x="40"
            y="20"
            width="8"
            height="2.5"
            rx="0.4"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="0.4"
          />
          {/* Center Mullion Divider */}
          <line
            x1="39"
            y1="9"
            x2="39"
            y2="31"
            stroke={cabPanel}
            strokeWidth="1.2"
          />
          {/* Handles */}
          <line
            x1="37"
            y1="20"
            x2="37"
            y2="27"
            stroke={goldHandle}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <line
            x1="41"
            y1="20"
            x2="41"
            y2="27"
            stroke={goldHandle}
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Lower 2 Drawers */}
          <rect
            x="26.5"
            y="35"
            width="25"
            height="5.5"
            rx="0.6"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="37.8"
            x2="42"
            y2="37.8"
            stroke={goldHandle}
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          <rect
            x="26.5"
            y="41.5"
            width="25"
            height="5.5"
            rx="0.6"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.6"
          />
          <line
            x1="36"
            y1="44.2"
            x2="42"
            y2="44.2"
            stroke={goldHandle}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4H. 3D TALL BROOM & UTILITY CLOSET 18"
  // =========================================================================
  if (cid.includes("broom") || name.includes("broom")) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="43"
            cy="51"
            rx="17"
            ry="2.2"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Toe Kick */}
          <polygon points="28,49 48,49 53,45 33,45" fill="#1e293b" />

          {/* Slender Carcass */}
          <polygon
            points="27,5 49,5 54,1 32,1"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="0.8"
          />
          <polygon
            points="49,5 54,1 54,43 49,47"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />
          <polygon
            points="27,5 49,5 49,47 27,47"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {/* Full-Height Shaker Door */}
          <rect
            x="29"
            y="7"
            width="18"
            height="39"
            rx="0.8"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.8"
          />
          <rect
            x="31"
            y="9.5"
            width="14"
            height="34"
            rx="0.5"
            fill={cabTop}
            stroke="#cbd5e1"
            strokeWidth="0.6"
          />
          {/* Long Vertical Handle */}
          <line
            x1="44"
            y1="22"
            x2="44"
            y2="32"
            stroke={goldHandle}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 4I. 3D TALL UTILITY / PANTRY (FULL 84"-96" TOWER WITH DUAL SHAKER SECTIONS)
  // =========================================================================
  if (
    cat === "tall_cabinet" ||
    cid.includes("tall") ||
    cid.includes("pantry")
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="22"
            ry="2.5"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Toe Kick */}
          <polygon points="26,49 52,49 58,45 32,45" fill="#1e293b" />

          {/* Top Crown Return */}
          <polygon
            points="24,5 54,5 60,1 30,1"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="0.8"
          />
          {/* Right Side Depth */}
          <polygon
            points="54,5 60,1 60,43 54,47"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />

          {/* Front Face */}
          <polygon
            points="24,5 54,5 54,47 24,47"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {/* Upper Section Shaker Door */}
          <rect
            x="26.5"
            y="7"
            width="25"
            height="20"
            rx="0.8"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.8"
          />
          <rect
            x="29"
            y="9.5"
            width="20"
            height="15"
            rx="0.5"
            fill={cabTop}
            stroke="#cbd5e1"
            strokeWidth="0.6"
          />
          <line
            x1="47.5"
            y1="13"
            x2="47.5"
            y2="21"
            stroke={goldHandle}
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Lower Section Shaker Door / Drawers */}
          <rect
            x="26.5"
            y="29"
            width="25"
            height="16"
            rx="0.8"
            fill={cabPanel}
            stroke={strokeLight}
            strokeWidth="0.8"
          />
          <rect
            x="29"
            y="31.5"
            width="20"
            height="11"
            rx="0.5"
            fill={cabTop}
            stroke="#cbd5e1"
            strokeWidth="0.6"
          />
          <line
            x1="47.5"
            y1="33"
            x2="47.5"
            y2="40"
            stroke={goldHandle}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 5. 3D REFRIGERATOR (FRENCH DOOR STAINLESS TOWER WITH WATER DISPENSER)
  // =========================================================================
  if (cid.includes("fridge") || name.includes("refrigerator")) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="51"
            rx="24"
            ry="3"
            fill="#0f172a"
            opacity="0.16"
          />

          {/* Top Depth Plane */}
          <polygon
            points="22,6 56,6 64,1 30,1"
            fill="#cbd5e1"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Right Side Depth in Shadow */}
          <polygon
            points="56,6 64,1 64,44 56,49"
            fill="#475569"
            stroke={strokeDark}
            strokeWidth="1"
          />

          {/* Front Body */}
          <polygon
            points="22,6 56,6 56,49 22,49"
            fill="url(#stainlessGrad)"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* Upper French Doors */}
          {/* Left Door */}
          <rect
            x="23.5"
            y="7.5"
            width="15"
            height="26"
            rx="0.8"
            fill="#f8fafc"
            stroke={strokeLight}
            strokeWidth="0.7"
          />
          {/* Long Vertical Round Tubular Handle */}
          <line
            x1="36"
            y1="12"
            x2="36"
            y2="30"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="36"
            y1="12"
            x2="36"
            y2="30"
            stroke="#f1f5f9"
            strokeWidth="0.8"
            strokeLinecap="round"
          />

          {/* Ice / Water Dispenser on Left Door */}
          <rect x="26.5" y="14" width="7" height="9" rx="0.8" fill="#1e293b" />
          <rect
            x="28"
            y="17"
            width="4"
            height="4"
            rx="0.5"
            fill="#38bdf8"
            opacity="0.7"
          />

          {/* Right Door */}
          <rect
            x="39.5"
            y="7.5"
            width="15"
            height="26"
            rx="0.8"
            fill="#f8fafc"
            stroke={strokeLight}
            strokeWidth="0.7"
          />
          <line
            x1="41.5"
            y1="12"
            x2="41.5"
            y2="30"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="41.5"
            y1="12"
            x2="41.5"
            y2="30"
            stroke="#f1f5f9"
            strokeWidth="0.8"
            strokeLinecap="round"
          />

          {/* Bottom Freezer Pull-out Drawer */}
          <rect
            x="23.5"
            y="35"
            width="31"
            height="12.5"
            rx="0.8"
            fill="#f8fafc"
            stroke={strokeLight}
            strokeWidth="0.8"
          />
          {/* Horizontal Towel Bar Handle */}
          <line
            x1="31"
            y1="38"
            x2="47"
            y2="38"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="31"
            y1="38"
            x2="47"
            y2="38"
            stroke="#f1f5f9"
            strokeWidth="0.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 5B. 3D OVER-RANGE MICROWAVE 30" (VENTILATION SLOTS, GLASS WINDOW, KEYPAD)
  // =========================================================================
  if (cid.includes("micro") || name.toLowerCase().includes("microwave")) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="48"
            rx="26"
            ry="2.5"
            fill="#0f172a"
            opacity="0.12"
          />

          {/* Top Depth Surface with Ventilation Grille */}
          <polygon
            points="16,14 62,14 68,8 22,8"
            fill="#cbd5e1"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          <line
            x1="26"
            y1="11"
            x2="58"
            y2="11"
            stroke="#334155"
            strokeWidth="0.8"
          />
          <line
            x1="28"
            y1="12.5"
            x2="60"
            y2="12.5"
            stroke="#334155"
            strokeWidth="0.8"
          />

          {/* Right Side Depth */}
          <polygon
            points="62,14 68,8 68,36 62,42"
            fill="#475569"
            stroke={strokeDark}
            strokeWidth="1"
          />

          {/* Front Body */}
          <polygon
            points="16,14 62,14 62,42 16,42"
            fill="url(#stainlessGrad)"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* Tinted Black Glass Door */}
          <rect
            x="18"
            y="16"
            width="30"
            height="24"
            rx="1.2"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="0.8"
          />
          <rect
            x="20"
            y="18"
            width="23"
            height="20"
            rx="0.6"
            fill="#1e293b"
            opacity="0.6"
          />
          <ellipse
            cx="31.5"
            cy="28"
            rx="8"
            ry="4"
            stroke="#475569"
            strokeWidth="0.6"
            fill="none"
          />
          {/* Vertical Door Handle */}
          <line
            x1="45.5"
            y1="20"
            x2="45.5"
            y2="36"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="45.5"
            y1="20"
            x2="45.5"
            y2="36"
            stroke="#f8fafc"
            strokeWidth="1.0"
            strokeLinecap="round"
          />

          {/* Right-Side Digital Touch Keypad */}
          <rect
            x="50"
            y="16"
            width="10.5"
            height="24"
            rx="0.8"
            fill="#1e293b"
          />
          {/* Cyan Digital Clock LED */}
          <rect
            x="51.5"
            y="18"
            width="7.5"
            height="3.5"
            rx="0.4"
            fill="#090d16"
          />
          <text
            x="55.2"
            y="20.8"
            fill="#38bdf8"
            fontSize="2.8"
            fontWeight="bold"
            textAnchor="middle"
            fontFamily="monospace"
          >
            12:00
          </text>
          {/* Keypad Buttons Grid */}
          {[23.5, 26.5, 29.5, 32.5].map((ky, rIdx) => (
            <g key={rIdx}>
              <circle cx="53.5" cy={ky} r="0.8" fill="#64748b" />
              <circle cx="57" cy={ky} r="0.8" fill="#64748b" />
            </g>
          ))}
          {/* Green Start & Red Stop */}
          <rect x="52" y="36" width="3" height="1.8" rx="0.3" fill="#22c55e" />
          <rect x="56" y="36" width="3" height="1.8" rx="0.3" fill="#ef4444" />

          {/* Underside Range Downlights */}
          <circle cx="28" cy="42" r="1.4" fill="#fef08a" />
          <circle cx="50" cy="42" r="1.4" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 6. 3D RANGE / COOKTOP / OVEN (CAST IRON BURNER GRATES, KNOBS, OVEN WINDOW)
  // =========================================================================
  if (
    cid.includes("range") ||
    cid.includes("cooktop") ||
    name.includes("range") ||
    name.includes("stove") ||
    name.includes("cooktop")
  ) {
    const isCooktopOnly =
      (item as any)?.renderType === "appliance_cooktop" ||
      cid.includes("cooktop") ||
      name.toLowerCase().includes("cooktop") ||
      cid === "appliance-range-36";

    if (isCooktopOnly) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="42"
              cy="38"
              rx="28"
              ry="4"
              fill="#0f172a"
              opacity="0.1"
            />

            {/* 3D Angled Black Glass Cooktop Slab */}
            <polygon
              points="12,24 58,15 72,24 26,33"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <polygon
              points="12,24 26,33 26,35 12,26"
              fill="#1e293b"
              stroke="#334155"
              strokeWidth="0.8"
            />
            <polygon
              points="26,33 72,24 72,26 26,35"
              fill="#1e293b"
              stroke="#334155"
              strokeWidth="0.8"
            />

            {/* 5 Induction Burner Rings */}
            <ellipse
              cx="28"
              cy="26"
              rx="4.5"
              ry="2.2"
              stroke="#f59e0b"
              strokeWidth="1"
              fill="#1e293b"
            />
            <ellipse
              cx="56"
              cy="21"
              rx="4.5"
              ry="2.2"
              stroke="#f59e0b"
              strokeWidth="1"
              fill="#1e293b"
            />
            <ellipse
              cx="42"
              cy="23.5"
              rx="6"
              ry="3"
              stroke="#f59e0b"
              strokeWidth="1.2"
              fill="#1e293b"
            />
            <ellipse
              cx="32"
              cy="29"
              rx="3.5"
              ry="1.8"
              stroke="#f59e0b"
              strokeWidth="1"
              fill="#1e293b"
            />
            <ellipse
              cx="52"
              cy="26"
              rx="3.5"
              ry="1.8"
              stroke="#f59e0b"
              strokeWidth="1"
              fill="#1e293b"
            />

            {/* Front Touch Slider Glow */}
            <line
              x1="36"
              y1="31"
              x2="48"
              y2="29"
              stroke="#38bdf8"
              strokeWidth="1"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    }

    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="50"
            rx="28"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Top Cooktop Surface */}
          <polygon
            points="16,11 60,11 68,4 24,4"
            fill="#0f172a"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* 4 Cast Iron Burners with Grate Crossbars */}
          <ellipse
            cx="30"
            cy="8"
            rx="4.5"
            ry="2"
            stroke="#f59e0b"
            strokeWidth="1"
            fill="#1e293b"
          />
          <ellipse
            cx="50"
            cy="8"
            rx="4.5"
            ry="2"
            stroke="#f59e0b"
            strokeWidth="1"
            fill="#1e293b"
          />

          {/* Right Side Depth */}
          <polygon
            points="60,11 68,4 68,40 60,47"
            fill="#475569"
            stroke={strokeDark}
            strokeWidth="1"
          />

          {/* Front Body */}
          <polygon
            points="16,11 60,11 60,47 16,47"
            fill="url(#stainlessGrad)"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* Front Control Panel Strip with 5 Metallic Dial Knobs */}
          <rect x="18" y="13" width="40" height="5.5" rx="0.5" fill="#1e293b" />
          {[22, 27, 38, 49, 54].map((kx, i) => (
            <circle
              key={i}
              cx={kx}
              cy="15.8"
              r="1.3"
              fill="#cbd5e1"
              stroke="#475569"
              strokeWidth="0.5"
            />
          ))}

          {/* Oven Tinted Glass Window */}
          <rect
            x="20"
            y="21"
            width="36"
            height="18"
            rx="1.5"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1"
          />
          <line
            x1="24"
            y1="30"
            x2="52"
            y2="30"
            stroke="#f59e0b"
            strokeWidth="0.8"
            opacity="0.6"
          />
          {/* Oven Horizontal Bar Handle */}
          <line
            x1="22"
            y1="23.5"
            x2="54"
            y2="23.5"
            stroke="#f8fafc"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Lower Storage Drawer */}
          <rect
            x="20"
            y="41"
            width="36"
            height="4.5"
            rx="0.5"
            fill="#cbd5e1"
            stroke={strokeLight}
            strokeWidth="0.6"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 7. 3D DISHWASHER (STAINLESS STEEL SLAB WITH TOWEL-BAR HANDLE)
  // =========================================================================
  if (cid.includes("dishwasher") || name.includes("dishwasher")) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="50"
            rx="26"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Top Edge */}
          <polygon
            points="18,10 60,10 68,4 26,4"
            fill="#cbd5e1"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Right Side Depth */}
          <polygon
            points="60,10 68,4 68,41 60,47"
            fill="#475569"
            stroke={strokeDark}
            strokeWidth="1"
          />

          {/* Front Body */}
          <polygon
            points="18,10 60,10 60,47 18,47"
            fill="url(#stainlessGrad)"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* Top Digital Control Strip */}
          <rect x="20" y="12" width="38" height="5" rx="0.8" fill="#1e293b" />
          <circle cx="24" cy="14.5" r="1.1" fill="#22c55e" />
          <line
            x1="30"
            y1="14.5"
            x2="42"
            y2="14.5"
            stroke="#94a3b8"
            strokeWidth="1"
            strokeLinecap="round"
          />

          {/* Horizontal Towel-Bar Handle */}
          <line
            x1="24"
            y1="21"
            x2="54"
            y2="21"
            stroke="#334155"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <line
            x1="24"
            y1="21"
            x2="54"
            y2="21"
            stroke="#f8fafc"
            strokeWidth="1"
            strokeLinecap="round"
          />

          {/* Recessed Black Toe Kick */}
          <rect x="21" y="44" width="36" height="2.5" fill="#0f172a" />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 8. 3D SINKS & PLUMBING (APRON FRONT FARMHOUSE & UNDERMOUNT BASINS)
  // =========================================================================
  // =========================================================================
  // 8. 3D SINKS & PLUMBING (APRON FRONT FARMHOUSE, DOUBLE, SINGLE 32, PREP 18)
  // =========================================================================
  if (
    (cat === "sink_faucet" || cid.includes("sink") || name.includes("sink")) &&
    (cat as any) !== "vanity" &&
    cat !== "bath_fixture" &&
    !cid.startsWith("vanity-") &&
    !cid.startsWith("bath-")
  ) {
    const isApron = cid.includes("apron") || name.includes("farmhouse");
    const isPrep =
      cid.includes("prep") || name.includes("prep") || name.includes("18");
    const isDouble =
      !isApron &&
      !isPrep &&
      (cid.includes("double") || name.includes("double"));

    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="50"
            rx="28"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Toe Kick */}
          <polygon points="18,48 58,48 64,43 24,43" fill="#1e293b" />

          {/* Cabinet Side Depth */}
          <polygon
            points="62,12 72,5 72,41 62,46"
            fill={cabSide}
            stroke={strokeLight}
            strokeWidth="1"
          />

          {/* Cabinet Front Face */}
          <polygon
            points="14,12 62,12 62,46 14,46"
            fill={cabFront}
            stroke={strokeMedium}
            strokeWidth="1.2"
          />

          {isApron ? (
            /* Farmhouse Fireclay Apron Front Bowl Projecting Forward */
            <>
              {/* Protruding Apron Front Slab */}
              <polygon
                points="15,11 61,11 61,25 15,25"
                fill="#ffffff"
                stroke={strokeDark}
                strokeWidth="1.2"
              />
              <polygon
                points="61,11 67,7 67,21 61,25"
                fill="#e2e8f0"
                stroke={strokeDark}
                strokeWidth="1"
              />

              {/* Inner Basin Cavity with metallic drain */}
              <polygon
                points="19,11 57,11 63,7 25,7"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
              <ellipse cx="40" cy="9.5" rx="3.5" ry="1.5" fill="#64748b" />
              <circle cx="40" cy="9.5" r="1.2" fill="#0f172a" />

              {/* Lower Double Shaker Doors */}
              <rect
                x="18"
                y="28"
                width="19"
                height="15"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="20.5"
                y="30.5"
                width="14"
                height="10"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <circle cx="34" cy="35" r="1.3" fill={goldHandle} />

              <rect
                x="39"
                y="28"
                width="19"
                height="15"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="41.5"
                y="30.5"
                width="14"
                height="10"
                rx="0.5"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <circle cx="42" cy="35" r="1.3" fill={goldHandle} />

              {/* Commercial Victorian Bridge Faucet */}
              <line
                x1="34"
                y1="5"
                x2="34"
                y2="1"
                stroke="#475569"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <line
                x1="46"
                y1="5"
                x2="46"
                y2="1"
                stroke="#475569"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <line
                x1="34"
                y1="2"
                x2="46"
                y2="2"
                stroke="#475569"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M 40 2 L 40 -2 Q 40 -5 36 -5 Q 33 -5 33 -2 L 33 0"
                stroke="#334155"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 40 2 L 40 -2 Q 40 -5 36 -5 Q 33 -5 33 -2 L 33 0"
                stroke="#cbd5e1"
                strokeWidth="1.2"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : isPrep ? (
            /* Bar / Prep Sink 18" (Single Shaker Door + Compact Bowl) */
            <>
              {/* Countertop */}
              <polygon
                points="12,9 64,9 74,3 22,3"
                fill="url(#marbleGrad)"
                stroke={strokeMedium}
                strokeWidth="1"
              />
              <polygon
                points="12,9 64,9 64,12 12,12"
                fill="#e2e8f0"
                stroke={strokeMedium}
                strokeWidth="1"
              />
              <polygon
                points="64,9 74,3 74,6 64,12"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="1"
              />

              {/* Compact Prep Basin */}
              <ellipse
                cx="38"
                cy="7"
                rx="7"
                ry="2.8"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
              <circle cx="38" cy="7" r="1.1" fill="#475569" />

              {/* 1 Single Shaker Door */}
              <rect
                x="20"
                y="16"
                width="36"
                height="26"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <rect
                x="23.5"
                y="19"
                width="29"
                height="20"
                rx="0.6"
                fill={cabTop}
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
              <line
                x1="51"
                y1="24"
                x2="51"
                y2="34"
                stroke={goldHandle}
                strokeWidth="2.0"
                strokeLinecap="round"
              />

              {/* Slimline Bar Faucet */}
              <path
                d="M 40 5 L 40 1 Q 40 -2 37 -2 Q 34 -2 34 0 L 34 2"
                stroke="#64748b"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 40 5 L 40 1 Q 40 -2 37 -2 Q 34 -2 34 0 L 34 2"
                stroke="#cbd5e1"
                strokeWidth="1.0"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : isDouble ? (
            /* Double Bowl Undermount Sink */
            <>
              {/* Countertop with Dual Basin Cutouts */}
              <polygon
                points="12,9 64,9 74,3 22,3"
                fill="url(#marbleGrad)"
                stroke={strokeMedium}
                strokeWidth="1"
              />
              <polygon
                points="12,9 64,9 64,12 12,12"
                fill="#e2e8f0"
                stroke={strokeMedium}
                strokeWidth="1"
              />
              <polygon
                points="64,9 74,3 74,6 64,12"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="1"
              />

              {/* Left Undermount Basin */}
              <ellipse
                cx="30"
                cy="7"
                rx="7"
                ry="3"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
              <circle cx="30" cy="7" r="1.2" fill="#475569" />

              {/* Right Undermount Basin */}
              <ellipse
                cx="48"
                cy="7"
                rx="7"
                ry="3"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
              <circle cx="48" cy="7" r="1.2" fill="#475569" />

              {/* Lower Shaker Doors */}
              <rect
                x="17"
                y="16"
                width="20"
                height="26"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="24"
                x2="33"
                y2="34"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <rect
                x="39"
                y="16"
                width="20"
                height="26"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="43"
                y1="24"
                x2="43"
                y2="34"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* 3D Arched Commercial Gooseneck Pull-Down Faucet */}
              <path
                d="M 40 5 L 40 1 Q 40 -3 36 -3 Q 32 -3 32 1 L 32 3"
                stroke="#64748b"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 40 5 L 40 1 Q 40 -3 36 -3 Q 32 -3 32 1 L 32 3"
                stroke="#cbd5e1"
                strokeWidth="1.2"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="32" cy="3" r="1.2" fill="#0f172a" />
              <line
                x1="42"
                y1="2"
                x2="44"
                y2="0"
                stroke="#64748b"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </>
          ) : (
            /* Single Basin Undermount 32" */
            <>
              <polygon
                points="12,9 64,9 74,3 22,3"
                fill="url(#marbleGrad)"
                stroke={strokeMedium}
                strokeWidth="1"
              />
              <polygon
                points="12,9 64,9 64,12 12,12"
                fill="#e2e8f0"
                stroke={strokeMedium}
                strokeWidth="1"
              />
              <polygon
                points="64,9 74,3 74,6 64,12"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="1"
              />

              {/* Wide Single Basin with X-crease */}
              <ellipse
                cx="38"
                cy="7"
                rx="12"
                ry="3.5"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
              <line
                x1="28"
                y1="5"
                x2="38"
                y2="7"
                stroke="#94a3b8"
                strokeWidth="0.6"
              />
              <line
                x1="48"
                y1="5"
                x2="38"
                y2="7"
                stroke="#94a3b8"
                strokeWidth="0.6"
              />
              <circle cx="38" cy="7" r="1.4" fill="#475569" />

              <rect
                x="17"
                y="16"
                width="20"
                height="26"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="33"
                y1="24"
                x2="33"
                y2="34"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <rect
                x="39"
                y="16"
                width="20"
                height="26"
                rx="0.8"
                fill={cabPanel}
                stroke={strokeLight}
                strokeWidth="0.8"
              />
              <line
                x1="43"
                y1="24"
                x2="43"
                y2="34"
                stroke={goldHandle}
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Contemporary Pull-Down Faucet */}
              <path
                d="M 40 5 L 40 1 Q 40 -3 36 -3 Q 32 -3 32 1 L 32 3"
                stroke="#64748b"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 40 5 L 40 1 Q 40 -3 36 -3 Q 32 -3 32 1 L 32 3"
                stroke="#cbd5e1"
                strokeWidth="1.2"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="32" cy="3" r="1.2" fill="#0f172a" />
            </>
          )}
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 9. 3D TABLES & CHAIRS (PAIRED SETS, TABLES, CHAIRS & STOOLS)
  // =========================================================================
  if (
    (cat === "furniture" ||
      cid.includes("stool") ||
      cid.includes("chair") ||
      (cid.includes("table") && !cid.includes("flower")) ||
      cid.includes("set")) &&
    (cat as any) !== "decor" &&
    cat !== "bath_fixture" &&
    !cid.startsWith("decor-") &&
    !cid.startsWith("bath-")
  ) {
    const isSet = cid.includes("set");
    const isRoundTable = cid.includes("round") && cid.includes("table");
    const isOvalTable = cid.includes("oval") && cid.includes("table");
    const isGlassTable = cid.includes("glass") && cid.includes("table");
    const isFarmhouseTable =
      (cid.includes("farmhouse") ||
        cid.includes("farm") ||
        cid.includes("trestle")) &&
      cid.includes("table");
    const isBistroTable =
      (cid.includes("bistro") || cid.includes("cafe")) && cid.includes("table");
    const isTable = cid.includes("table") && !isSet;
    const isWishboneChair = cid.includes("wishbone");
    const isVelvetChair = cid.includes("velvet");
    const isChair = cid.includes("chair") && !isSet;

    // 9A. TABLE & CHAIR PAIRS / SETS (Dining Table Surrounded by Chairs)
    if (isSet) {
      const isRoundSet = cid.includes("round") || cid.includes("bistro");
      const isOvalSet = cid.includes("oval");
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="34"
              ry="3.5"
              fill="#0f172a"
              opacity="0.16"
            />

            {/* Rear Chairs */}
            <rect
              x="24"
              y="9"
              width="10"
              height="9"
              rx="1.5"
              fill="#f1f5f9"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <rect
              x="50"
              y="9"
              width="10"
              height="9"
              rx="1.5"
              fill="#f1f5f9"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <path
              d="M 23 11 C 23 5 35 5 35 11"
              stroke="#334155"
              strokeWidth="1.4"
              fill="none"
            />
            <path
              d="M 49 11 C 49 5 61 5 61 11"
              stroke="#334155"
              strokeWidth="1.4"
              fill="none"
            />

            {isRoundSet ? (
              /* Round Pedestal Table in Center */
              <>
                <ellipse
                  cx="44"
                  cy="44"
                  rx="12"
                  ry="3"
                  fill="#cbd5e1"
                  stroke={strokeMedium}
                  strokeWidth="0.8"
                />
                <rect x="42" y="27" width="4" height="17" fill="#64748b" />
                <ellipse
                  cx="44"
                  cy="27"
                  rx="22"
                  ry="8"
                  fill="url(#marbleGrad)"
                  stroke={strokeDark}
                  strokeWidth="1.2"
                />
                <ellipse
                  cx="44"
                  cy="28.5"
                  rx="22"
                  ry="7.5"
                  fill="#e2e8f0"
                  stroke={strokeMedium}
                  strokeWidth="0.6"
                />
              </>
            ) : isOvalSet ? (
              /* Oval Table in Center */
              <>
                <line
                  x1="26"
                  y1="26"
                  x2="22"
                  y2="46"
                  stroke="#b45309"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <line
                  x1="62"
                  y1="26"
                  x2="66"
                  y2="46"
                  stroke="#b45309"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <line
                  x1="32"
                  y1="24"
                  x2="30"
                  y2="44"
                  stroke="#78350f"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <line
                  x1="56"
                  y1="24"
                  x2="58"
                  y2="44"
                  stroke="#78350f"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse
                  cx="44"
                  cy="23"
                  rx="27"
                  ry="8.5"
                  fill="url(#woodGrad)"
                  stroke={strokeDark}
                  strokeWidth="1.2"
                />
                <ellipse
                  cx="44"
                  cy="25"
                  rx="27"
                  ry="8"
                  fill="#713f12"
                  stroke={strokeDark}
                  strokeWidth="0.6"
                />
              </>
            ) : (
              /* Rectangular Table in Center */
              <>
                {/* 4 Legs */}
                <rect x="18" y="26" width="3" height="20" fill="#334155" />
                <rect x="63" y="26" width="3" height="20" fill="#334155" />
                <rect x="25" y="20" width="2.5" height="18" fill="#1e293b" />
                <rect x="69" y="20" width="2.5" height="18" fill="#1e293b" />
                {/* 3D Tabletop Surface */}
                <polygon
                  points="14,24 62,24 74,16 26,16"
                  fill="url(#woodGrad)"
                  stroke={strokeDark}
                  strokeWidth="1.2"
                />
                <polygon
                  points="14,24 62,24 62,27 14,27"
                  fill="#713f12"
                  stroke={strokeDark}
                  strokeWidth="1"
                />
                <polygon
                  points="62,24 74,16 74,19 62,27"
                  fill="#54361e"
                  stroke={strokeDark}
                  strokeWidth="1"
                />
              </>
            )}

            {/* Front Chairs */}
            <rect
              x="20"
              y="29"
              width="11"
              height="9"
              rx="1.5"
              fill="#ffffff"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <line
              x1="22"
              y1="38"
              x2="21"
              y2="48"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <line
              x1="29"
              y1="38"
              x2="30"
              y2="48"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <path
              d="M 19 32 C 19 25 32 25 32 32"
              stroke="#1e293b"
              strokeWidth="1.6"
              fill="none"
            />

            <rect
              x="53"
              y="29"
              width="11"
              height="9"
              rx="1.5"
              fill="#ffffff"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <line
              x1="55"
              y1="38"
              x2="54"
              y2="48"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <line
              x1="62"
              y1="38"
              x2="63"
              y2="48"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <path
              d="M 52 32 C 52 25 65 25 65 32"
              stroke="#1e293b"
              strokeWidth="1.6"
              fill="none"
            />
          </svg>
        </div>
      );
    }

    // 9B. ROUND PEDESTAL DINING TABLE
    if (isRoundTable) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="26"
              ry="3.5"
              fill="#0f172a"
              opacity="0.15"
            />
            {/* Fluted Base Ring */}
            <ellipse
              cx="44"
              cy="46"
              rx="14"
              ry="3.5"
              fill="#334155"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <ellipse cx="44" cy="45" rx="11" ry="2.5" fill="#475569" />
            {/* Central Fluted Pedestal Column */}
            <path
              d="M 40 45 L 41 26 L 47 26 L 48 45 Z"
              fill="#1e293b"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <line
              x1="44"
              y1="26"
              x2="44"
              y2="45"
              stroke="#475569"
              strokeWidth="1"
            />
            {/* Round Tabletop */}
            <ellipse
              cx="44"
              cy="23"
              rx="26"
              ry="9"
              fill="url(#marbleGrad)"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            <path
              d="M 18 23 A 26 9 0 0 0 70 23 L 70 26 A 26 9 0 0 1 18 26 Z"
              fill="#cbd5e1"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
          </svg>
        </div>
      );
    }

    // 9B2. SCANDINAVIAN OVAL DINING TABLE
    if (isOvalTable) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="29"
              ry="3.5"
              fill="#0f172a"
              opacity="0.15"
            />
            {/* Tapered splayed legs */}
            <line
              x1="24"
              y1="26"
              x2="19"
              y2="48"
              stroke="#b45309"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line
              x1="64"
              y1="26"
              x2="69"
              y2="48"
              stroke="#b45309"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line
              x1="33"
              y1="24"
              x2="31"
              y2="46"
              stroke="#78350f"
              strokeWidth="2.0"
              strokeLinecap="round"
            />
            <line
              x1="55"
              y1="24"
              x2="57"
              y2="46"
              stroke="#78350f"
              strokeWidth="2.0"
              strokeLinecap="round"
            />
            {/* Elliptical Tabletop */}
            <ellipse
              cx="44"
              cy="23"
              rx="30"
              ry="9"
              fill="url(#woodGrad)"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            <path
              d="M 14 23 A 30 9 0 0 0 74 23 L 74 26 A 30 9 0 0 1 14 26 Z"
              fill="#713f12"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
          </svg>
        </div>
      );
    }

    // 9B3. FARMHOUSE TRESTLE TABLE (RUSTIC TIMBER & X-BRACE)
    if (isFarmhouseTable) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="32"
              ry="3.5"
              fill="#0f172a"
              opacity="0.15"
            />
            {/* Trestle Feet */}
            <polygon points="16,49 28,49 27,46 17,46" fill="#451a03" />
            <polygon points="56,49 68,49 67,46 57,46" fill="#451a03" />
            {/* X-Brace Pedestals */}
            <line
              x1="18"
              y1="26"
              x2="26"
              y2="46"
              stroke="#78350f"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="26"
              y1="26"
              x2="18"
              y2="46"
              stroke="#54361e"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="58"
              y1="26"
              x2="66"
              y2="46"
              stroke="#78350f"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="66"
              y1="26"
              x2="58"
              y2="46"
              stroke="#54361e"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Center Stretcher Beam */}
            <rect
              x="22"
              y="35"
              width="40"
              height="3"
              fill="#451a03"
              stroke="#1e293b"
              strokeWidth="0.6"
            />
            {/* Heavy Rustic Tabletop */}
            <polygon
              points="10,22 68,22 78,14 20,14"
              fill="url(#woodGrad)"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            <polygon
              points="10,22 68,22 68,27 10,27"
              fill="#451a03"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="68,22 78,14 78,19 68,27"
              fill="#291203"
              stroke={strokeDark}
              strokeWidth="1"
            />
          </svg>
        </div>
      );
    }

    // 9B4. CONTEMPORARY GLASS & STEEL TABLE
    if (isGlassTable) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="30"
              ry="3.5"
              fill="#0f172a"
              opacity="0.12"
            />
            {/* Matte Black Steel Geometric Legs */}
            <line
              x1="20"
              y1="24"
              x2="16"
              y2="48"
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="64"
              y1="24"
              x2="68"
              y2="48"
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="28"
              y1="18"
              x2="26"
              y2="45"
              stroke="#1e293b"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="72"
              y1="18"
              x2="74"
              y2="45"
              stroke="#1e293b"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Glass Top with Translucent Reflections */}
            <polygon
              points="12,22 66,22 76,14 22,14"
              fill="rgba(224, 242, 254, 0.75)"
              stroke="#0284c7"
              strokeWidth="1.2"
            />
            <polygon
              points="12,22 66,22 66,25 12,25"
              fill="#bae6fd"
              stroke="#0284c7"
              strokeWidth="0.8"
            />
            <polygon
              points="66,22 76,14 76,17 66,25"
              fill="#7dd3fc"
              stroke="#0284c7"
              strokeWidth="0.8"
            />
            {/* Diagonal glare */}
            <line
              x1="30"
              y1="20"
              x2="52"
              y2="16"
              stroke="#ffffff"
              strokeWidth="1.5"
              opacity="0.9"
            />
          </svg>
        </div>
      );
    }

    // 9B5. FRENCH BISTRO CAFÉ TABLE
    if (isBistroTable) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="20"
              ry="3"
              fill="#0f172a"
              opacity="0.15"
            />
            {/* Cast Iron Ornate Tripod Feet */}
            <path
              d="M 44 44 Q 38 48 30 50"
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 44 44 Q 50 48 58 50"
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 44 44 L 44 51"
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Fluted Central Column */}
            <rect x="42.5" y="25" width="3" height="20" fill="#1e293b" />
            <ellipse cx="44" cy="35" rx="2.5" ry="1.2" fill="#d4af37" />
            {/* Brass Rim Marble Tabletop */}
            <ellipse
              cx="44"
              cy="23"
              rx="20"
              ry="7"
              fill="url(#marbleGrad)"
              stroke="#d4af37"
              strokeWidth="1.4"
            />
            <path
              d="M 24 23 A 20 7 0 0 0 64 23 L 64 25.5 A 20 7 0 0 1 24 25.5 Z"
              fill="#b45309"
              stroke="#d4af37"
              strokeWidth="0.8"
            />
          </svg>
        </div>
      );
    }

    // 9C. RECTANGULAR DINING TABLE
    if (isTable) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="30"
              ry="3.5"
              fill="#0f172a"
              opacity="0.15"
            />

            {/* 4 Corner Legs */}
            <rect x="16" y="24" width="3" height="24" fill="#334155" />
            <rect x="65" y="24" width="3" height="24" fill="#334155" />
            <rect x="25" y="18" width="2.5" height="22" fill="#1e293b" />
            <rect x="71" y="18" width="2.5" height="22" fill="#1e293b" />

            {/* 3D Tabletop Surface */}
            <polygon
              points="12,22 66,22 76,14 22,14"
              fill="url(#marbleGrad)"
              stroke={strokeMedium}
              strokeWidth="1"
            />
            <polygon
              points="12,22 66,22 66,26 12,26"
              fill="#e2e8f0"
              stroke={strokeMedium}
              strokeWidth="1"
            />
            <polygon
              points="66,22 76,14 76,18 66,26"
              fill="#cbd5e1"
              stroke={strokeMedium}
              strokeWidth="1"
            />
          </svg>
        </div>
      );
    }

    // 9D1. WISHBONE CHAIR (STEAM-BENT BACK, Y-SPLAT, PAPER CORD SEAT)
    if (isWishboneChair) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="18"
              ry="3"
              fill="#0f172a"
              opacity="0.14"
            />
            {/* Steam-bent Horseshoe Arm/Back Rail */}
            <path
              d="M 28 22 C 28 8 60 8 60 22"
              stroke="#b45309"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            {/* Iconic Y-Back Splat */}
            <line
              x1="44"
              y1="12"
              x2="44"
              y2="20"
              stroke="#78350f"
              strokeWidth="1.8"
            />
            <line
              x1="44"
              y1="20"
              x2="38"
              y2="30"
              stroke="#78350f"
              strokeWidth="1.6"
            />
            <line
              x1="44"
              y1="20"
              x2="50"
              y2="30"
              stroke="#78350f"
              strokeWidth="1.6"
            />
            {/* Woven Paper Cord Seat */}
            <polygon
              points="27,30 57,30 62,26 32,26"
              fill="#fef08a"
              stroke="#ca8a04"
              strokeWidth="1"
            />
            <polygon
              points="27,30 57,30 57,33 27,33"
              fill="#eab308"
              stroke="#ca8a04"
              strokeWidth="0.8"
            />
            {/* 4 Tapered Wood Legs */}
            <line
              x1="29"
              y1="33"
              x2="26"
              y2="49"
              stroke="#b45309"
              strokeWidth="2.0"
              strokeLinecap="round"
            />
            <line
              x1="55"
              y1="33"
              x2="58"
              y2="49"
              stroke="#b45309"
              strokeWidth="2.0"
              strokeLinecap="round"
            />
            <line
              x1="33"
              y1="30"
              x2="32"
              y2="47"
              stroke="#78350f"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="60"
              y1="28"
              x2="62"
              y2="46"
              stroke="#78350f"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    }

    // 9D2. LUXURY VELVET ARMCHAIR (JEWEL-TONE EMERALD BUCKET, BRASS LEGS)
    if (isVelvetChair) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="18"
              ry="3"
              fill="#0f172a"
              opacity="0.14"
            />
            {/* Curved Velvet Barrel Backrest */}
            <path
              d="M 26 24 C 26 10 62 10 62 24 L 59 32 L 29 32 Z"
              fill="#065f46"
              stroke="#047857"
              strokeWidth="1.2"
            />
            {/* Plush Cushion */}
            <polygon
              points="26,30 58,30 63,26 31,26"
              fill="#10b981"
              stroke="#047857"
              strokeWidth="1"
            />
            <polygon
              points="26,30 58,30 58,34 26,34"
              fill="#047857"
              stroke="#064e3b"
              strokeWidth="0.8"
            />
            {/* Brushed Brass Splayed Legs */}
            <line
              x1="28"
              y1="34"
              x2="24"
              y2="49"
              stroke="#fbbf24"
              strokeWidth="2.0"
              strokeLinecap="round"
            />
            <line
              x1="56"
              y1="34"
              x2="60"
              y2="49"
              stroke="#fbbf24"
              strokeWidth="2.0"
              strokeLinecap="round"
            />
            <line
              x1="33"
              y1="31"
              x2="32"
              y2="47"
              stroke="#d97706"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="61"
              y1="29"
              x2="63"
              y2="46"
              stroke="#d97706"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    }

    // 9D. MODERN ERGONOMIC DINING CHAIR (Cushion, Curved Backrest, 4 Legs)
    if (isChair) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="18"
              ry="3"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Curved Backrest with Spindles/Shell */}
            <path
              d="M 28 14 C 28 6 60 6 60 14 L 58 28 L 30 28 Z"
              fill="#334155"
              stroke={strokeDark}
              strokeWidth="1.2"
            />
            <path
              d="M 31 15 C 31 9 57 9 57 15"
              stroke="#94a3b8"
              strokeWidth="1"
              fill="none"
            />

            {/* Upholstered Seat Cushion */}
            <polygon
              points="26,30 58,30 64,26 32,26"
              fill="#f8fafc"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="26,30 58,30 58,34 26,34"
              fill="#cbd5e1"
              stroke={strokeDark}
              strokeWidth="0.8"
            />
            <polygon
              points="58,30 64,26 64,30 58,34"
              fill="#94a3b8"
              stroke={strokeDark}
              strokeWidth="0.8"
            />

            {/* 4 Tapered Legs */}
            <line
              x1="28"
              y1="34"
              x2="25"
              y2="49"
              stroke="#b45309"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="56"
              y1="34"
              x2="59"
              y2="49"
              stroke="#b45309"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="34"
              y1="32"
              x2="33"
              y2="47"
              stroke="#78350f"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <line
              x1="61"
              y1="30"
              x2="63"
              y2="46"
              stroke="#78350f"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    }

    // 9E. LUXURY BAR STOOL (ROUND CARVED WOOD SEAT, HAIRPIN METAL LEGS, FOOTREST RING)
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="50"
            rx="20"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Curved Low Lumbar Backrest */}
          <path
            d="M 33 13 Q 44 9 55 13"
            stroke="#451a03"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 33 13 Q 44 9 55 13"
            stroke="#ca8a04"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
          <line
            x1="36"
            y1="13"
            x2="36"
            y2="24"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <line
            x1="52"
            y1="13"
            x2="52"
            y2="24"
            stroke="#1e293b"
            strokeWidth="1.2"
          />

          {/* Round Carved Walnut Seat (3D Ellipse with Thickness) */}
          <ellipse
            cx="44"
            cy="24"
            rx="14"
            ry="4.5"
            fill="#854d0e"
            stroke="#451a03"
            strokeWidth="1.2"
          />
          <path
            d="M 30 24 A 14 4.5 0 0 0 58 24 L 58 26.5 A 14 4.5 0 0 1 30 26.5 Z"
            fill="#451a03"
          />

          {/* 4 Splayed Metal Hairpin Legs */}
          <line
            x1="34"
            y1="26"
            x2="28"
            y2="49"
            stroke="#1e293b"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="54"
            y1="26"
            x2="60"
            y2="49"
            stroke="#1e293b"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="39"
            y1="26"
            x2="36"
            y2="47"
            stroke="#334155"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <line
            x1="49"
            y1="26"
            x2="52"
            y2="47"
            stroke="#334155"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* 3D Round Footrest Ring */}
          <ellipse
            cx="44"
            cy="39"
            rx="10"
            ry="2.2"
            stroke="#0f172a"
            strokeWidth="1.8"
            fill="none"
          />
          <ellipse
            cx="44"
            cy="39"
            rx="10"
            ry="2.2"
            stroke="#475569"
            strokeWidth="0.8"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 10. 3D DECOR & ACCENTS (POTTED PLANTS, CERAMIC VASES, FRUIT BOWLS)
  // =========================================================================
  if (
    (cat as any) === "decor" ||
    cid.includes("plant") ||
    cid.includes("fig") ||
    cid.includes("vase") ||
    cid.includes("bowl") ||
    cid.includes("art")
  ) {
    const isVase = cid.includes("vase");
    const isBowl = cid.includes("bowl");
    const isArt = cid.includes("art");

    // 10A1. ARTISAN LIVE-EDGE SERVING BOARD
    if (cid.includes("board") || cid.includes("charcuterie")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="46" rx="28" ry="3.5" fill="#0f172a" opacity="0.12" />
            {/* Paddle Board Body */}
            <rect x="18" y="22" width="42" height="20" rx="3" fill="#854d0e" stroke="#54361e" strokeWidth="1.2" />
            <rect x="60" y="28" width="10" height="8" rx="2" fill="#713f12" stroke="#54361e" strokeWidth="1" />
            <circle cx="66" cy="32" r="1.5" fill="#f8fafc" />
            {/* Marble Cellar */}
            <circle cx="28" cy="32" r="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
            <circle cx="28" cy="32" r="3.2" fill="#e2e8f0" />
            {/* Brass Cheese Knife */}
            <line x1="40" y1="26" x2="52" y2="38" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="38" y1="24" x2="42" y2="28" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    // 10A2. SATIN BRASS TAPER CANDLE TRIO
    if (cid.includes("candle")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="24" ry="3" fill="#0f172a" opacity="0.12" />
            {/* Candlestick 1 (Left, Medium) */}
            <path d="M 28 46 L 36 46 L 33 28 L 31 28 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
            <rect x="31" y="14" width="2" height="14" fill="#fefce8" stroke="#cbd5e1" strokeWidth="0.5" />
            <ellipse cx="32" cy="11" rx="1.5" ry="2.5" fill="#ea580c" />
            <circle cx="32" cy="11.5" r="0.8" fill="#fef08a" />

            {/* Candlestick 2 (Center, Tall) */}
            <path d="M 40 47 L 48 47 L 45 22 L 43 22 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
            <rect x="43" y="6" width="2" height="16" fill="#fefce8" stroke="#cbd5e1" strokeWidth="0.5" />
            <ellipse cx="44" cy="3.5" rx="1.8" ry="3" fill="#ea580c" />
            <circle cx="44" cy="4" r="1" fill="#fef08a" />

            {/* Candlestick 3 (Right, Short) */}
            <path d="M 52 46 L 60 46 L 57 32 L 55 32 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
            <rect x="55" y="20" width="2" height="12" fill="#fefce8" stroke="#cbd5e1" strokeWidth="0.5" />
            <ellipse cx="56" cy="17.5" rx="1.5" ry="2.2" fill="#ea580c" />
            <circle cx="56" cy="18" r="0.8" fill="#fef08a" />
          </svg>
        </div>
      );
    }

    // 10A3. CULINARY HERB PLANTER TRIO
    if (cid.includes("herb")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="26" ry="3" fill="#0f172a" opacity="0.12" />
            {/* Brass Tray */}
            <rect x="18" y="40" width="48" height="6" rx="2" fill="#d97706" stroke="#92400e" strokeWidth="1" />
            {/* 3 Terracotta Pots with Herbs */}
            {[26, 44, 62].map((cx, idx) => (
              <g key={idx}>
                <path d={`M ${cx - 7} 42 L ${cx - 6} 28 L ${cx + 6} 28 L ${cx + 7} 42 Z`} fill="#c2410c" stroke="#9a3412" strokeWidth="0.8" />
                <ellipse cx={cx} cy="28" rx="6" ry="1.8" fill="#7c2d12" />
                <circle cx={cx} cy="22" r="5" fill={idx === 0 ? "#15803d" : idx === 1 ? "#166534" : "#16a34a"} opacity="0.9" />
                <circle cx={cx - 2} cy="24" r="3.5" fill="#22c55e" opacity="0.75" />
                <circle cx={cx + 2} cy="23" r="3.5" fill="#15803d" opacity="0.75" />
              </g>
            ))}
          </svg>
        </div>
      );
    }

    // 10A4. ZEN JUNIPER BONSAI IN SLATE DISH
    if (cid.includes("bonsai")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="26" ry="3.5" fill="#0f172a" opacity="0.14" />
            {/* Dark Slate Dish */}
            <ellipse cx="44" cy="44" rx="24" ry="4.5" fill="#334155" stroke="#1e293b" strokeWidth="1.2" />
            <ellipse cx="44" cy="43" rx="21" ry="3.5" fill="#15803d" />
            {/* Gnarled Bonsai Trunk */}
            <path d="M 40 43 Q 48 34 38 24 Q 42 16 52 14" stroke="#451a03" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M 38 24 Q 30 20 26 18" stroke="#451a03" strokeWidth="2" strokeLinecap="round" fill="none" />
            {/* Tiered Foliage Cloud Pads */}
            <ellipse cx="26" cy="17" rx="8" ry="4" fill="#166534" stroke="#14532d" strokeWidth="0.8" />
            <ellipse cx="52" cy="13" rx="9" ry="4.5" fill="#15803d" stroke="#14532d" strokeWidth="0.8" />
            <ellipse cx="42" cy="22" rx="7" ry="3.5" fill="#166534" />
          </svg>
        </div>
      );
    }

    // 10A5. ENAMELED COOKWARE SET
    if (cid.includes("cookware") || cid.includes("cook")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="26" ry="3.5" fill="#0f172a" opacity="0.14" />
            <rect x="22" y="24" width="26" height="20" rx="3" fill="#0f766e" stroke="#134e4a" strokeWidth="1.2" />
            <ellipse cx="35" cy="24" rx="13" ry="3" fill="#14b8a6" stroke="#134e4a" strokeWidth="1" />
            <ellipse cx="35" cy="22" rx="12" ry="2.5" fill="#0f766e" />
            <circle cx="35" cy="20" r="2" fill="#d97706" />
            <ellipse cx="58" cy="38" rx="12" ry="5" fill="#1c1917" stroke="#000" strokeWidth="1" />
            <ellipse cx="58" cy="37" rx="10" ry="4" fill="#292524" />
            <rect x="68" y="36" width="10" height="2.5" rx="1" fill="#1c1917" />
          </svg>
        </div>
      );
    }

    // 10A6. CERAMIC & WOOD SPICE CAROUSEL
    if (cid.includes("spice")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="48" rx="24" ry="4" fill="#0f172a" opacity="0.14" />
            <ellipse cx="44" cy="44" rx="22" ry="4" fill="#292524" stroke="#1c1917" strokeWidth="1.2" />
            {[-14, -5, 5, 14].map((ox, i) => (
              <g key={i}>
                <rect x={44 + ox - 4} y="22" width="8" height="18" rx="1.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" fillOpacity="0.8" />
                <rect x={44 + ox - 3} y="26" width="6" height="13" fill={["#b45309", "#15803d", "#991b1b", "#ca8a04"][i]} />
                <rect x={44 + ox - 4.5} y="19" width="9" height="3.5" rx="1" fill="#92400e" stroke="#78350f" strokeWidth="0.6" />
              </g>
            ))}
          </svg>
        </div>
      );
    }

    // 10A0. SCULPTURAL DONUT VASE WITH PAMPAS
    if (cid.includes("pampas")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="18" ry="2.8" fill="#0f172a" opacity="0.12" />
            <path d="M 44 26 Q 36 14 30 6" stroke="#d6d3d1" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 44 26 L 44 4" stroke="#e7e5e4" strokeWidth="3" strokeLinecap="round" />
            <path d="M 44 26 Q 52 14 58 7" stroke="#d6d3d1" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="44" cy="36" r="11" fill="#f5f5f4" stroke="#a8a29e" strokeWidth="1.2" />
            <circle cx="44" cy="36" r="5" fill="#f8fafc" stroke="#a8a29e" strokeWidth="1" />
          </svg>
        </div>
      );
    }

    // 10A00. SANSEVIERIA SNAKE PLANT
    if (cid.includes("snake")) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
            {svgDefs}
            <ellipse cx="44" cy="49" rx="16" ry="2.6" fill="#0f172a" opacity="0.12" />
            <path d="M 44 36 Q 36 20 38 6 Q 42 18 44 36 Z" fill="#15803d" stroke="#facc15" strokeWidth="0.9" />
            <path d="M 44 36 Q 44 16 45 4 Q 46 16 44 36 Z" fill="#166534" stroke="#facc15" strokeWidth="0.9" />
            <path d="M 44 36 Q 52 20 50 7 Q 46 18 44 36 Z" fill="#15803d" stroke="#facc15" strokeWidth="0.9" />
            <path d="M 36 47 L 34 35 L 54 35 L 52 47 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <ellipse cx="44" cy="35" rx="10" ry="2.2" fill="#292524" />
          </svg>
        </div>
      );
    }

    // 10A. ARTISAN CERAMIC VASE WITH OLIVE FOLIAGE
    if (isVase) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="16"
              ry="2.5"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Organic Olive Foliage Branches */}
            <path
              d="M 44 26 Q 30 14 26 8"
              stroke="#4a3a2a"
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 44 26 Q 54 12 60 7"
              stroke="#4a3a2a"
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 44 26 L 44 4"
              stroke="#4a3a2a"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Lush Leaf Pods */}
            <ellipse
              cx="28"
              cy="9"
              rx="3.5"
              ry="1.5"
              transform="rotate(-30 28 9)"
              fill="#546c4f"
              stroke="#364932"
              strokeWidth="0.6"
            />
            <ellipse
              cx="36"
              cy="14"
              rx="3.5"
              ry="1.5"
              transform="rotate(-15 36 14)"
              fill="#6a8463"
            />
            <ellipse
              cx="58"
              cy="8"
              rx="3.5"
              ry="1.5"
              transform="rotate(25 58 8)"
              fill="#546c4f"
              stroke="#364932"
              strokeWidth="0.6"
            />
            <ellipse
              cx="50"
              cy="13"
              rx="3.5"
              ry="1.5"
              transform="rotate(35 50 13)"
              fill="#6a8463"
            />
            <ellipse
              cx="44"
              cy="5"
              rx="3.5"
              ry="1.5"
              transform="rotate(-75 44 5)"
              fill="#6a8463"
            />

            {/* Ceramic Stoneware Vase Body */}
            {/* Fluted Belly */}
            <path
              d="M 36 48 L 33 34 Q 32 29 38 27 L 50 27 Q 56 29 55 34 L 52 48 Z"
              fill="#334155"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            {/* Rolled Neck Lip */}
            <ellipse
              cx="44"
              cy="27"
              rx="6"
              ry="1.8"
              fill="#475569"
              stroke="#1e293b"
              strokeWidth="1"
            />
            <ellipse cx="44" cy="27" rx="3.8" ry="1" fill="#0f172a" />
          </svg>
        </div>
      );
    }

    // 10B. MARBLE FRUIT BOWL
    if (isBowl) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="48"
              rx="22"
              ry="3"
              fill="#0f172a"
              opacity="0.14"
            />

            {/* Pedestal Foot */}
            <ellipse
              cx="44"
              cy="44"
              rx="8"
              ry="2.2"
              fill="#cbd5e1"
              stroke="#94a3b8"
              strokeWidth="1"
            />
            <path
              d="M 40 44 L 40 37 L 48 37 L 48 44 Z"
              fill="#e2e8f0"
              stroke="#94a3b8"
              strokeWidth="0.8"
            />

            {/* Fresh Colorful Fruits */}
            <circle
              cx="37"
              cy="28"
              r="4.2"
              fill="#eab308"
              stroke="#ca8a04"
              strokeWidth="0.6"
            />
            <circle
              cx="49"
              cy="27"
              r="4.5"
              fill="#ef4444"
              stroke="#b91c1c"
              strokeWidth="0.6"
            />
            <circle
              cx="43"
              cy="24"
              r="4.8"
              fill="#f97316"
              stroke="#ea580c"
              strokeWidth="0.6"
            />

            {/* Marble Bowl Rim & Body */}
            <path
              d="M 22 30 Q 22 41 44 41 Q 66 41 66 30 Z"
              fill="url(#marbleGrad)"
              stroke={strokeMedium}
              strokeWidth="1.2"
            />
            <ellipse
              cx="44"
              cy="30"
              rx="22"
              ry="5.5"
              fill="#f8fafc"
              stroke={strokeMedium}
              strokeWidth="1.2"
            />
            <ellipse
              cx="44"
              cy="30"
              rx="19"
              ry="4"
              fill="#cbd5e1"
              opacity="0.6"
            />
          </svg>
        </div>
      );
    }

    // 10C. GALLERY CANVAS ART
    if (isArt) {
      return (
        <div
          className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
        >
          <svg
            viewBox="0 0 84 54"
            className="w-full h-full max-h-13"
            fill="none"
          >
            {svgDefs}
            <ellipse
              cx="44"
              cy="50"
              rx="26"
              ry="2.5"
              fill="#0f172a"
              opacity="0.1"
            />

            {/* 3D Stretched Canvas Depth Edge */}
            <polygon
              points="62,7 68,3 68,39 62,44"
              fill="#475569"
              stroke={strokeDark}
              strokeWidth="1"
            />
            <polygon
              points="18,7 62,7 68,3 24,3"
              fill="#cbd5e1"
              stroke={strokeLight}
              strokeWidth="0.8"
            />

            {/* Canvas Front Painting Surface */}
            <polygon
              points="18,7 62,7 62,44 18,44"
              fill="#ffffff"
              stroke={strokeDark}
              strokeWidth="1.2"
            />

            {/* Modern Abstract Geometric Art */}
            <rect x="22" y="11" width="36" height="29" fill="#f1f5f9" />
            <circle cx="34" cy="22" r="8" fill="#0284c7" opacity="0.85" />
            <polygon points="32,36 52,24 54,38" fill="#f59e0b" opacity="0.85" />
            <line
              x1="24"
              y1="28"
              x2="54"
              y2="18"
              stroke="#1e293b"
              strokeWidth="1.4"
            />
          </svg>
        </div>
      );
    }

    // 10D. POTTED FICUS TREE / BOTANICAL PLANT
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="50"
            rx="20"
            ry="2.8"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Branching Tree Stems */}
          <path
            d="M 44 34 L 44 20 Q 42 12 34 8"
            stroke="#451a03"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 44 26 Q 48 16 56 10"
            stroke="#451a03"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 44 20 L 44 6"
            stroke="#451a03"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />

          {/* Multi-layered Foliage Leaves */}
          <ellipse
            cx="32"
            cy="7"
            rx="5"
            ry="3.5"
            fill="#15803d"
            stroke="#14532d"
            strokeWidth="0.8"
          />
          <ellipse cx="26" cy="11" rx="4.5" ry="3" fill="#16a34a" />
          <ellipse cx="38" cy="12" rx="4" ry="2.8" fill="#22c55e" />

          <ellipse
            cx="58"
            cy="9"
            rx="5"
            ry="3.5"
            fill="#15803d"
            stroke="#14532d"
            strokeWidth="0.8"
          />
          <ellipse cx="52" cy="14" rx="4.5" ry="3" fill="#16a34a" />
          <ellipse cx="62" cy="15" rx="4" ry="2.8" fill="#22c55e" />

          <ellipse
            cx="44"
            cy="5"
            rx="5"
            ry="3.5"
            fill="#15803d"
            stroke="#14532d"
            strokeWidth="0.8"
          />
          <ellipse cx="40" cy="10" rx="4" ry="2.8" fill="#22c55e" />
          <ellipse cx="48" cy="9" rx="4" ry="2.8" fill="#16a34a" />

          {/* 3D Modern Ceramic Planter Pot */}
          <path
            d="M 33 48 L 30 33 L 58 33 L 55 48 Z"
            fill="#ffffff"
            stroke={strokeDark}
            strokeWidth="1.2"
          />
          {/* Soil Cavity */}
          <ellipse
            cx="44"
            cy="33"
            rx="14"
            ry="3.8"
            fill="#292524"
            stroke={strokeDark}
            strokeWidth="1"
          />
          <ellipse cx="44" cy="33" rx="11" ry="2.5" fill="#1c1917" />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 11. 3D ARCHITECTURAL PARTITION WALLS & PILLARS
  // =========================================================================
  if (
    (cat === "pillar" ||
      cid.includes("wall-") ||
      (name.includes("wall") && !name.includes("cabinet"))) &&
    (cat as any) !== "decor" &&
    cat !== "bath_fixture" &&
    !cid.startsWith("decor-") &&
    !cid.startsWith("bath-")
  ) {
    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="49"
            rx="28"
            ry="3"
            fill="#0f172a"
            opacity="0.14"
          />

          {/* Top Wall Surface */}
          <polygon
            points="12,18 64,18 72,11 20,11"
            fill="#f8fafc"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          {/* Side Thickness Return */}
          <polygon
            points="64,18 72,11 72,39 64,46"
            fill="#64748b"
            stroke={strokeDark}
            strokeWidth="1.2"
          />
          {/* Front Wall Surface */}
          <polygon
            points="12,18 64,18 64,46 12,46"
            fill="#cbd5e1"
            stroke={strokeDark}
            strokeWidth="1.2"
          />

          {/* Baseboard Trim Molding */}
          <polygon
            points="12,43 64,43 64,46 12,46"
            fill="#f8fafc"
            stroke={strokeDark}
            strokeWidth="0.8"
          />
          <polygon
            points="64,43 72,36 72,39 64,46"
            fill="#94a3b8"
            stroke={strokeDark}
            strokeWidth="0.8"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 12. 3D ISOMETRIC COUNTERTOP SLABS
  // =========================================================================
  if (cat === "countertop" || cid.includes("countertop")) {
    const isWaterfall = cid.includes("waterfall") || name.includes("waterfall");

    return (
      <div
        className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
      >
        <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
          {svgDefs}
          <ellipse
            cx="44"
            cy="48"
            rx="30"
            ry="3"
            fill="#0f172a"
            opacity="0.12"
          />

          {/* Top Slab Surface */}
          <polygon
            points="12,22 58,12 72,22 26,32"
            fill="url(#marbleGrad)"
            stroke={strokeMedium}
            strokeWidth="1.2"
          />
          {/* Front Beveled Edge */}
          <polygon
            points="12,22 26,32 26,35 12,25"
            fill="#e2e8f0"
            stroke={strokeMedium}
            strokeWidth="1"
          />
          <polygon
            points="26,32 72,22 72,25 26,35"
            fill="#cbd5e1"
            stroke={strokeMedium}
            strokeWidth="1"
          />

          {isWaterfall && (
            <>
              {/* Left Waterfall Drop to Floor */}
              <polygon
                points="12,25 12,46 15,44 15,24"
                fill="#cbd5e1"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
              {/* Right Waterfall Drop to Floor */}
              <polygon
                points="72,25 72,44 69,46 69,24"
                fill="#94a3b8"
                stroke={strokeMedium}
                strokeWidth="0.8"
              />
            </>
          )}

          {/* Polished Reflection Streak */}
          <line
            x1="24"
            y1="21"
            x2="52"
            y2="21"
            stroke="#ffffff"
            strokeWidth="1.2"
            opacity="0.9"
          />
        </svg>
      </div>
    );
  }

  // =========================================================================
  // 13. DEFAULT 3D ISOMETRIC BOX (FALLBACK FOR ANY OTHER ITEM)
  // =========================================================================
  return (
    <div
      className={`${className} bg-slate-50/90 rounded-md border border-slate-200/80 flex items-center justify-center p-1 group-hover:bg-[#f0f7ff] transition-colors`}
    >
      <svg viewBox="0 0 84 54" className="w-full h-full max-h-13" fill="none">
        {svgDefs}
        <ellipse cx="44" cy="49" rx="26" ry="3" fill="#0f172a" opacity="0.14" />
        {/* Top Face */}
        <polygon
          points="18,14 58,14 66,7 26,7"
          fill="#f8fafc"
          stroke={strokeMedium}
          strokeWidth="1"
        />
        {/* Side Face */}
        <polygon
          points="58,14 66,7 66,39 58,46"
          fill="#cbd5e1"
          stroke={strokeLight}
          strokeWidth="1"
        />
        {/* Front Face */}
        <polygon
          points="18,14 58,14 58,46 18,46"
          fill="#ffffff"
          stroke={strokeMedium}
          strokeWidth="1.2"
        />
        <rect
          x="22"
          y="18"
          width="32"
          height="24"
          rx="0.8"
          fill={cabPanel}
          stroke={strokeLight}
          strokeWidth="0.8"
        />
        <line
          x1="34"
          y1="26"
          x2="42"
          y2="26"
          stroke={goldHandle}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

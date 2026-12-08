"use client";

import React from "react";
import {
  Minus,
  Plus,
  Maximize2,
  Undo2,
  Redo2,
  Layers,
  Box,
  Split,
  Play,
  Pause,
  DraftingCompass,
} from "lucide-react";

interface BottomToolbar2DProps {
  // Used only to leave room for the item panel overlay in 3D Move mode.
  isToolboxOpen?: boolean;
  activeTool?: "view" | "move";

  // Center: 2D, 3D, Split and Zoom options
  designMode?: "2d" | "3d" | "split" | "elevation";
  onSelectDesignMode?: (mode: "2d" | "3d" | "split" | "elevation") => void;
  zoom: number; // percentage, e.g. 100
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;

  // Right side controls
  isAutoRotate?: boolean;
  onToggleAutoRotate?: () => void;
  showCeiling?: boolean;
  onToggleCeiling?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  areAllWallsActive?: boolean;
  onToggleAllWalls?: () => void;
  onHelp?: () => void;
}

export function BottomToolbar2D({
  isToolboxOpen = false,
  activeTool = "view",
  zoom = 100,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  designMode = "2d",
  onSelectDesignMode,
  showCeiling = false,
  onToggleCeiling,
  isAutoRotate = false,
  onToggleAutoRotate,
}: BottomToolbar2DProps) {
  const isToolboxOverlayVisible =
    designMode === "3d" && activeTool === "move" && isToolboxOpen;

  return (
    <div
      role="toolbar"
      aria-label="Design controls"
      aria-orientation="horizontal"
      tabIndex={0}
      className={`h-12 bg-white border-t border-[#cbd5e1] ${
        isToolboxOverlayVisible ? "pl-20 pr-2" : "px-2 sm:px-4"
      } flex items-center justify-start text-xs text-slate-700 shrink-0 select-none shadow-2xs z-20 w-full overflow-x-auto overscroll-x-contain touch-pan-x`}
    >
      <div className="mx-auto flex w-max min-w-full flex-nowrap items-center justify-start gap-1.5 xl:justify-center sm:gap-2">
        {/* 1. Center: 2D, 3D, Split and Zoom Options */}
        <div className="flex shrink-0 flex-nowrap items-center gap-1 bg-slate-100/90 p-1 sm:p-0.5 rounded-xl border border-slate-200 shadow-2xs">
          {/* 2D Plan */}
          <button
            type="button"
            onClick={() => onSelectDesignMode?.("2d")}
            className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg font-semibold transition-all cursor-pointer sm:px-3 ${
              designMode === "2d"
                ? "bg-[#003f7d] text-white shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
            title="Switch to 2D Plan"
            aria-label="Switch to 2D plan"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">2D Plan</span>
            <span className="sm:hidden">2D</span>
          </button>

          {/* 3D View */}
          <button
            type="button"
            onClick={() => onSelectDesignMode?.("3d")}
            className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg font-semibold transition-all cursor-pointer sm:px-3 ${
              designMode === "3d"
                ? "bg-[#003f7d] text-white shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
            title="Switch to 3D View"
            aria-label="Switch to 3D view"
          >
            <Box className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">3D View</span>
            <span className="sm:hidden">3D</span>
          </button>

          {/* Split View */}
          <button
            type="button"
            onClick={() => onSelectDesignMode?.("split")}
            className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg font-semibold transition-all cursor-pointer sm:px-3 ${
              designMode === "split"
                ? "bg-[#003f7d] text-white shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
            title="Switch to Split View"
            aria-label="Switch to split view"
          >
            <Split className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Split</span>
          </button>

          {/* Elevation View */}
          <button
            type="button"
            onClick={() => onSelectDesignMode?.("elevation")}
            className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg font-semibold transition-all cursor-pointer sm:px-3 ${
              designMode === "elevation"
                ? "bg-[#003f7d] text-white shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
            title="Architectural drawings: floor plan and elevations"
            aria-label="Switch to architectural drawings"
          >
            <DraftingCompass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Drawings</span>
          </button>

          <div className="hidden w-[1px] h-4 bg-slate-300 mx-1 sm:block" />

          {/* Zoom Out */}
          <button
            type="button"
            onClick={onZoomOut}
            className="p-0.5 sm:p-1 hover:bg-slate-200/80 rounded-md text-slate-700 cursor-pointer transition-colors"
            title="Zoom Out"
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          {/* Zoom Level */}
          <span className="font-mono text-xs w-8 sm:w-9 text-center font-bold text-slate-800">
            {Math.round(zoom)}%
          </span>

          {/* Zoom In */}
          <button
            type="button"
            onClick={onZoomIn}
            className="p-0.5 sm:p-1 hover:bg-slate-200/80 rounded-md text-slate-700 cursor-pointer transition-colors"
            title="Zoom In"
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <div className="hidden w-[1px] h-4 bg-slate-300 mx-1 sm:block" />

          {/* Fit to View */}
          <button
            type="button"
            onClick={onResetZoom}
            className="p-0.5 sm:p-1 hover:bg-slate-200/80 rounded-md text-slate-700 cursor-pointer transition-colors"
            title="Fit Room to Screen"
            aria-label="Fit room to screen"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 2. Actions & 3D Options: 360 Play & Ceiling (3D & Split only), Undo & Redo (Universal) */}
        <div className="flex shrink-0 items-center gap-1 bg-slate-100/90 p-1 sm:p-0.5 rounded-xl border border-slate-200 shadow-2xs">
          {/* Play 360° / Pause 360° - only in 3D / Split */}
          {(designMode === "3d" || designMode === "split") && onToggleAutoRotate && (
            <button
              type="button"
              onClick={onToggleAutoRotate}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                isAutoRotate
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
              title={isAutoRotate ? "Pause" : "Play"}
              aria-label={isAutoRotate ? "Pause 360 rotation" : "Play 360 rotation"}
            >
              {isAutoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{isAutoRotate ? "Pause" : "Play"}</span>
            </button>
          )}

          {/* Ceiling ON / OFF - only in 3D / Split */}
          {(designMode === "3d" || designMode === "split") && onToggleCeiling && (
            <button
              type="button"
              onClick={onToggleCeiling}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                showCeiling
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
              title={showCeiling ? "Turn Ceiling OFF" : "Turn Ceiling ON"}
              aria-label={showCeiling ? "Turn ceiling off" : "Turn ceiling on"}
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{showCeiling ? "Ceiling ON" : "Ceiling OFF"}</span>
            </button>
          )}

          {(designMode === "3d" || designMode === "split") && (onToggleAutoRotate || onToggleCeiling) && (
            <div className="w-[1px] h-4 bg-slate-300 mx-0.5" />
          )}

          {/* Undo */}
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="p-1 rounded-md hover:bg-slate-200/80 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            title="Undo [Ctrl+Z]"
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>

          {/* Redo */}
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="p-1 rounded-md hover:bg-slate-200/80 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            title="Redo [Ctrl+Y]"
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

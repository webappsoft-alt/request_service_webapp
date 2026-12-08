"use client";

import React from "react";
import {
  LayoutGrid,
  Columns,
  RotateCcw,
  Hand,
  Search,
  ChevronDown,
  Home,
  Play,
  Circle,
  ChevronRight,
} from "lucide-react";

interface BottomControls3DProps {
  onSwitchToPlan?: () => void;
  onOrbitMode?: () => void;
  onPanMode?: () => void;
  onZoomMode?: () => void;
  onCameraPreset?: (preset: "home" | "walkthrough" | "top") => void;
  activeMode?: string;
}

export function BottomControls3D({
  onSwitchToPlan,
  onOrbitMode,
  onPanMode,
  onZoomMode,
  onCameraPreset,
  activeMode = "orbit",
}: BottomControls3DProps) {
  return (
    <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none select-none z-20">
      {/* Left Bottom Floating Bar */}
      <div className="pointer-events-auto bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-md p-1 flex items-center gap-0.5 text-xs">
        <button
          onClick={onSwitchToPlan}
          className="px-2.5 py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 font-medium cursor-pointer"
          title="Switch to 2D Plan"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-slate-600" />
          <span>Plan</span>
        </button>

        <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

        <button
          onClick={onOrbitMode}
          className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
            activeMode === "orbit"
              ? "bg-[#eef3f9] text-[#003f7d] font-bold"
              : "text-slate-700 hover:bg-slate-100"
          }`}
          title="3D Orbit Camera"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Orbit</span>
        </button>

        <button
          onClick={onPanMode}
          className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
            activeMode === "pan"
              ? "bg-[#eef3f9] text-[#003f7d] font-bold"
              : "text-slate-700 hover:bg-slate-100"
          }`}
          title="Pan Scene"
        >
          <Hand className="h-3.5 w-3.5" />
          <span>Pan</span>
        </button>

        <button
          onClick={onZoomMode}
          className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
            activeMode === "zoom"
              ? "bg-[#eef3f9] text-[#003f7d] font-bold"
              : "text-slate-700 hover:bg-slate-100"
          }`}
          title="Zoom Mode"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Zoom</span>
        </button>

        <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

        <button className="px-2 py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer">
          <span>View</span>
          <ChevronDown className="h-3 w-3 text-slate-500" />
        </button>
      </div>

      {/* Center Camera Presets matching Page 3 */}
      <div className="pointer-events-auto bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-md p-1 flex items-center gap-1">
        <button
          onClick={() => onCameraPreset && onCameraPreset("home")}
          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 hover:text-[#003f7d] cursor-pointer"
          title="Default Perspective Home View"
        >
          <Home className="h-4 w-4" />
        </button>

        <button
          onClick={() => onCameraPreset && onCameraPreset("walkthrough")}
          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 hover:text-[#003f7d] cursor-pointer"
          title="Eye-Level Walkthrough View"
        >
          <Play className="h-4 w-4" />
        </button>

        <button
          onClick={() => onCameraPreset && onCameraPreset("top")}
          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 hover:text-[#003f7d] cursor-pointer"
          title="Top-Down Overhead View"
        >
          <Circle className="h-4 w-4" />
        </button>

        <button
          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="Next Camera View"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

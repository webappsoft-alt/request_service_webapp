"use client";

import React, { useState } from "react";
import { MaterialPalette } from "@/modules/kitchen-rooms/types/design";
import {
  MousePointer,
  Move,
  RotateCw,
  Search,
  MessageSquare,
  Ruler,
  Sun,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  RotateCcw,
  Hand,
  ChevronDown,
  Home,
  Play,
  Circle,
  Sparkles,
  Info,
  Maximize2,
  Box,
  Eye,
} from "lucide-react";
import { toast } from "sonner";

interface RealKitchenViewProps {
  materials: MaterialPalette;
  selectedHardware?: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
  onSwitchToPlan?: () => void;
  onSwitchToWebGL?: () => void;
  isWebGLAvailable?: boolean;
}

export function RealKitchenView({
  materials,
  selectedHardware = "gold-pull",
  onSwitchToPlan,
  onSwitchToWebGL,
  isWebGLAvailable = true,
}: RealKitchenViewProps) {
  const [activeTool, setActiveTool] = useState<string>("view");
  const [activeMode, setActiveMode] = useState<string>("orbit");
  const [cameraPreset, setCameraPreset] = useState<"home" | "island" | "range" | "top">("home");
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [lightingPreset, setLightingPreset] = useState<"daylight" | "warm_evening" | "accent">("daylight");
  const [isToolboxCollapsed, setIsToolboxCollapsed] = useState(false);

  // Dynamic image matching based on cabinet color & finish
  const getKitchenSceneStyle = () => {
    const cabColor = materials.cabinetFinish.color.toLowerCase();
    const isNavy = cabColor.includes("16253b") || cabColor.includes("003f7d") || materials.cabinetFinish.name.toLowerCase().includes("navy");
    const isGray = cabColor.includes("9e9a95") || cabColor.includes("cbd5e1") || materials.cabinetFinish.name.toLowerCase().includes("gray");
    const isWood = cabColor.includes("d4b996") || cabColor.includes("c29b68") || materials.cabinetFinish.name.toLowerCase().includes("wood");
    const isCream = cabColor.includes("e6e2dc") || materials.cabinetFinish.name.toLowerCase().includes("cream") || materials.cabinetFinish.name.toLowerCase().includes("off-white");

    if (isNavy) {
      return {
        filter: "hue-rotate(200deg) saturate(1.2) contrast(1.05)",
        overlayColor: "rgba(22, 37, 59, 0.12)",
      };
    }
    if (isGray) {
      return {
        filter: "saturate(0.7) contrast(1.02)",
        overlayColor: "rgba(120, 120, 120, 0.1)",
      };
    }
    if (isWood) {
      return {
        filter: "sepia(0.2) saturate(1.1) contrast(1.02)",
        overlayColor: "rgba(180, 130, 80, 0.1)",
      };
    }
    if (isCream) {
      return {
        filter: "sepia(0.08) brightness(1.02)",
        overlayColor: "rgba(235, 230, 220, 0.08)",
      };
    }

    // Default Crisp White Shaker as seen in client screenshot Page 3
    return {
      filter: "none",
      overlayColor: "transparent",
    };
  };

  const sceneStyle = getKitchenSceneStyle();

  return (
    <div className="relative w-full h-full bg-[#1e293b] overflow-hidden select-none flex items-center justify-center">
      {/* 1. Real Kitchen High-Fidelity Scene Image Container (matching client PDF Page 3) */}
      <div className="relative w-full h-full overflow-hidden flex items-center justify-center bg-slate-950">
        <div
          className="w-full h-full bg-cover bg-center transition-all duration-500 ease-out"
          style={{
            backgroundImage:
              cameraPreset === "top"
                ? "url('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85')"
                : cameraPreset === "island"
                ? "url('https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1800&q=85')"
                : "url('https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1800&q=85')",
            filter: sceneStyle.filter,
            transform:
              cameraPreset === "island"
                ? "scale(1.15) translate(-4%, -2%)"
                : cameraPreset === "range"
                ? "scale(1.2) translate(10%, -8%)"
                : "scale(1)",
          }}
        />

        {/* Dynamic color tint overlay for cabinet customization */}
        <div
          className="absolute inset-0 pointer-events-none transition-colors duration-500 mix-blend-multiply"
          style={{ backgroundColor: sceneStyle.overlayColor }}
        />

        {/* Lighting preset ambient vignette */}
        {lightingPreset === "warm_evening" && (
          <div className="absolute inset-0 pointer-events-none bg-amber-500/10 mix-blend-color-burn" />
        )}

        {/* Interactive Hotspots / Annotations matching Page 3 features */}
        {showAnnotations && (
          <>
            {/* Hotspot 1: Center Island */}
            <div
              onClick={() => setActiveHotspot(activeHotspot === "island" ? null : "island")}
              className="absolute left-[45%] top-[58%] -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer group"
            >
              <div className="w-6 h-6 rounded-full bg-white/90 text-[#003f7d] shadow-lg flex items-center justify-center font-bold text-xs border border-[#003f7d] animate-pulse">
                1
              </div>
              {activeHotspot === "island" && (
                <div className="absolute left-8 top-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-xs p-3 rounded-xl border border-slate-200 shadow-xl text-xs w-56 text-slate-800 animate-in fade-in">
                  <div className="font-bold text-[#003f7d] text-xs">Center Kitchen Island</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    72"W × 36"D with {materials.countertop.name} waterfall edge & undermount basin.
                  </div>
                </div>
              )}
            </div>

            {/* Hotspot 2: Gas Range & Chimney Hood */}
            <div
              onClick={() => setActiveHotspot(activeHotspot === "range" ? null : "range")}
              className="absolute left-[38%] top-[34%] -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer group"
            >
              <div className="w-6 h-6 rounded-full bg-white/90 text-[#003f7d] shadow-lg flex items-center justify-center font-bold text-xs border border-[#003f7d] animate-pulse">
                2
              </div>
              {activeHotspot === "range" && (
                <div className="absolute left-8 top-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-xs p-3 rounded-xl border border-slate-200 shadow-xl text-xs w-56 text-slate-800 animate-in fade-in">
                  <div className="font-bold text-[#003f7d] text-xs">Cooking Suite</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    30" Pro Gas Convection Range & 600 CFM stainless pyramid chimney hood.
                  </div>
                </div>
              )}
            </div>

            {/* Hotspot 3: Shaker Cabinetry */}
            <div
              onClick={() => setActiveHotspot(activeHotspot === "cabinets" ? null : "cabinets")}
              className="absolute left-[24%] top-[22%] -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer group"
            >
              <div className="w-6 h-6 rounded-full bg-white/90 text-[#003f7d] shadow-lg flex items-center justify-center font-bold text-xs border border-[#003f7d] animate-pulse">
                3
              </div>
              {activeHotspot === "cabinets" && (
                <div className="absolute left-8 top-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-xs p-3 rounded-xl border border-slate-200 shadow-xl text-xs w-56 text-slate-800 animate-in fade-in">
                  <div className="font-bold text-[#003f7d] text-xs">Upper Wall Cabinets</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Solid maple modern shaker doors with soft-close hinges and {selectedHardware.replace("-", " ")} hardware.
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* 2. Top Controls: Mode Switcher [ Photorealistic Presentation vs 3D WebGL ] */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
        <div className="bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-slate-200 shadow-md flex items-center gap-1 text-xs">
          <button className="px-3 py-1 rounded-lg font-bold text-xs bg-[#003f7d] text-white shadow-2xs flex items-center gap-1.5 cursor-pointer">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Photorealistic 3D</span>
          </button>

          {isWebGLAvailable && (
            <button
              onClick={onSwitchToWebGL}
              className="px-3 py-1 rounded-lg font-medium text-xs text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Switch to interactive Three.js Orbit Engine"
            >
              <Box className="h-3.5 w-3.5 text-slate-500" />
              <span>Interactive Orbit</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Left Floating Vertical Tool Strip matching Page 3 */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 flex flex-col bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-lg p-1.5 space-y-1 select-none">
        {[
          { id: "view", label: "View", icon: Eye },
          { id: "move", label: "Move", icon: Move },
          { id: "rotate", label: "Rotate", icon: RotateCw },
          { id: "zoom", label: "Zoom", icon: Search },
          { id: "annotations", label: "Annotations", icon: MessageSquare },
          { id: "measurements", label: "Measurements", icon: Ruler },
          { id: "lighting", label: "Lighting", icon: Sun },
        ].map((tool) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;

          return (
            <button
              key={tool.id}
              onClick={() => {
                setActiveTool(tool.id);
                if (tool.id === "annotations") {
                  setShowAnnotations(!showAnnotations);
                  toast.info(showAnnotations ? "Annotations hidden." : "Click hotspots (1, 2, 3) to view specifications.");
                } else if (tool.id === "lighting") {
                  setLightingPreset((p) => (p === "daylight" ? "warm_evening" : "daylight"));
                  toast.info("Toggled lighting ambiance.");
                } else if (tool.id === "measurements") {
                  toast.info("Island Width: 72\" | Height: 34.5\" | Depth: 36\"");
                }
              }}
              className={`flex flex-col items-center justify-center w-12 py-2 rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
                isActive
                  ? "bg-[#eef3f9] text-[#003f7d] font-bold shadow-2xs border border-[#003f7d]/30"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
              title={tool.label}
            >
              <Icon className={`h-4 w-4 mb-1 ${isActive ? "text-[#003f7d]" : "text-slate-600"}`} />
              <span className="leading-tight">{tool.label}</span>
            </button>
          );
        })}

        <div className="pt-1 border-t border-slate-200 flex justify-center">
          <button
            onClick={() => setIsToolboxCollapsed(!isToolboxCollapsed)}
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            title="Collapse Toolbar"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4. Bottom Controls: Left Floating Bar + Center Camera Shortcuts matching Page 3 */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none select-none z-20">
        {/* Left Bottom Floating Bar matching client screenshot Page 3 */}
        <div className="pointer-events-auto bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-md p-1 flex items-center gap-0.5 text-xs">
          <button
            onClick={onSwitchToPlan}
            className="px-2.5 py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 font-medium cursor-pointer"
            title="Switch to 2D Plan"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-slate-600" />
            <span className="hidden sm:inline">Plan</span>
          </button>

          <button
            onClick={() => {
              setActiveMode("orbit");
              setCameraPreset("home");
            }}
            className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
              activeMode === "orbit"
                ? "bg-[#eef3f9] text-[#1976d2] font-bold ring-1 ring-[#1976d2]/30"
                : "text-slate-700 hover:bg-slate-100"
            }`}
            title="3D Orbit View"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#1976d2]" />
            <span>Orbit</span>
          </button>

          <button
            onClick={() => {
              setActiveMode("pan");
              setCameraPreset("island");
            }}
            className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
              activeMode === "pan"
                ? "bg-[#eef3f9] text-[#1976d2] font-bold"
                : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Pan View"
          >
            <Hand className="h-3.5 w-3.5 text-slate-600" />
            <span>Pan</span>
          </button>

          <button
            onClick={() => {
              setActiveMode("zoom");
              setCameraPreset((p) => (p === "island" ? "range" : "island"));
            }}
            className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
              activeMode === "zoom"
                ? "bg-[#eef3f9] text-[#1976d2] font-bold"
                : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Zoom View"
          >
            <Search className="h-3.5 w-3.5 text-slate-600" />
            <span>Zoom</span>
          </button>

          <div className="w-[1px] h-4 bg-slate-200 mx-0.5" />

          <button
            onClick={onSwitchToPlan}
            className="px-2 py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
            title="Switch to 2D Plan"
          >
            <Box className="h-3.5 w-3.5 text-slate-600" />
            <span>2D Plan</span>
          </button>
        </div>

        {/* Center Camera Preset Bar matching Page 3 */}
        <div className="pointer-events-auto bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-md p-1.5 flex items-center gap-2">
          <button
            onClick={() => {
              setCameraPreset("home");
              toast.info("Perspective: Home View");
            }}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              cameraPreset === "home" ? "bg-[#eef3f9] text-[#1976d2]" : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Home Eye-Level View"
          >
            <Home className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              setCameraPreset("island");
              toast.info("Perspective: Island Walkthrough");
            }}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              cameraPreset === "island" ? "bg-[#eef3f9] text-[#1976d2]" : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Walkthrough / Close-Up"
          >
            <Play className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              setCameraPreset("top");
              toast.info("Perspective: Overhead Top-Down View");
            }}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              cameraPreset === "top" ? "bg-[#eef3f9] text-[#1976d2]" : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Top-Down Bird's Eye View"
          >
            <Circle className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              setCameraPreset((p) =>
                p === "home" ? "island" : p === "island" ? "range" : "home"
              );
            }}
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Next Angle"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 5. 3D ViewCube in bottom right of canvas matching Page 3 */}
        <div className="pointer-events-auto bg-[#18181b]/90 backdrop-blur-xs p-2 rounded-xl border border-white/20 shadow-xl cursor-pointer hover:scale-105 transition-transform">
          <svg viewBox="0 0 50 50" className="w-12 h-12">
            {/* Top Face */}
            <polygon
              points="25,4 46,15 25,26 4,15"
              fill="#27272a"
              stroke="#52525b"
              strokeWidth="1.2"
              className="hover:fill-[#3f3f46] transition-colors"
            />
            <text x="23" y="18" fill="#e4e4e7" fontSize="9" fontWeight="bold">
              T
            </text>

            {/* Front Face */}
            <polygon
              points="4,15 25,26 25,48 4,37"
              fill="#18181b"
              stroke="#52525b"
              strokeWidth="1.2"
              className="hover:fill-[#27272a] transition-colors"
            />
            <text x="12" y="36" fill="#e4e4e7" fontSize="9" fontWeight="bold">
              R
            </text>

            {/* Right Face */}
            <polygon
              points="25,26 46,15 46,37 25,48"
              fill="#27272a"
              stroke="#52525b"
              strokeWidth="1.2"
              className="hover:fill-[#3f3f46] transition-colors"
            />
            <text x="33" y="36" fill="#e4e4e7" fontSize="9" fontWeight="bold">
              F
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

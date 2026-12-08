"use client";

import React, { useState } from "react";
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
  Eye,
} from "lucide-react";

export type Tool3D =
  | "view"
  | "move"
  | "rotate"
  | "zoom"
  | "annotations"
  | "measurements"
  | "lighting";

interface Toolbar3DVerticalProps {
  activeTool: Tool3D;
  onSelectTool: (tool: Tool3D) => void;
}

export function Toolbar3DVertical({ activeTool, onSelectTool }: Toolbar3DVerticalProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const tools: { id: Tool3D; label: string; icon: React.ElementType }[] = [
    { id: "view", label: "View", icon: Eye },
    { id: "move", label: "Move", icon: Move },
    { id: "rotate", label: "Rotate", icon: RotateCw },
    { id: "zoom", label: "Zoom", icon: Search },
    { id: "annotations", label: "Annotations", icon: MessageSquare },
    { id: "measurements", label: "Measurements", icon: Ruler },
    { id: "lighting", label: "Lighting", icon: Sun },
  ];

  if (isCollapsed) {
    return (
      <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20">
        <button
          onClick={() => setIsCollapsed(false)}
          className="bg-white/95 backdrop-blur-xs p-2 rounded-r-lg border border-slate-300 shadow-md text-slate-700 hover:text-[#003f7d] cursor-pointer"
          title="Expand 3D Tools"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 flex flex-col bg-white/95 backdrop-blur-xs rounded-xl border border-slate-200 shadow-lg p-1.5 space-y-1 select-none">
      {tools.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;

        return (
          <button
            key={tool.id}
            onClick={() => onSelectTool(tool.id)}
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
          onClick={() => setIsCollapsed(true)}
          className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          title="Collapse Toolbar"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import {
  RotateCw,
  CopyPlus,
  Trash2,
  Ungroup,
  Sliders,
  X,
  Package,
} from "lucide-react";
import { DesignObject } from "@/modules/kitchen-rooms/types/design";

export interface SelectedItemToolbarProps {
  object: DesignObject;
  onRotate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onUngroup?: () => void;
  onOpenInspector?: () => void;
  onClose: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export function SelectedItemToolbar({
  object,
  onRotate,
  onDuplicate,
  onDelete,
  onUngroup,
  onOpenInspector,
  onClose,
  className = "",
  style,
}: SelectedItemToolbarProps) {
  const isDiningSet =
    object.catalogId?.includes("set") ||
    object.subcategory === "dining_set" ||
    (object as any).renderType?.includes("dining_set") ||
    Boolean(object.name?.toLowerCase().includes("dining set")) ||
    Boolean(object.name?.toLowerCase().includes("bistro set")) ||
    Boolean(object.name?.toLowerCase().includes("table +"));

  const displayName = object.name || object.catalogId || "Selected Item";
  const categoryLabel = (object.category || "Item")
    .replace(/_/g, " ")
    .toUpperCase();

  return (
    <div
      style={style}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.2)] border border-slate-200/90 p-3 w-[220px] text-slate-800 select-none z-50 animate-in fade-in zoom-in-95 duration-150 pointer-events-auto flex flex-col gap-2 ${className}`}
    >
      {/* Header with Title, Category and Close */}
      <div className="flex items-start justify-between gap-1 border-b border-slate-100 pb-2">
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <h4
              className="text-xs font-bold text-slate-800 truncate"
              title={displayName}
            >
              {displayName}
            </h4>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[10px] font-semibold tracking-wider text-slate-400">
              {categoryLabel}
            </span>
            <span className="text-[10px] text-slate-300">•</span>
            <span className="text-[10px] font-medium text-slate-500">
              {object.dimensions.width}"×{object.dimensions.depth}"×{object.dimensions.height}"
            </span>
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition shrink-0 cursor-pointer"
          title="Deselect"
          aria-label="Close options"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex flex-col gap-1">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRotate();
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
          title="Rotate 90 degrees clockwise"
        >
          <RotateCw className="w-3.5 h-3.5 text-blue-600" />
          <span>Rotate 90°</span>
          <span className="ml-auto text-[10px] text-slate-400 font-mono">
            {object.rotation || 0}°
          </span>
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          title="Make a duplicate copy"
        >
          <CopyPlus className="w-3.5 h-3.5 text-slate-600" />
          <span>Duplicate</span>
        </button>

        {isDiningSet && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onUngroup?.();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition cursor-pointer"
            title="Separate table and chairs into individual objects"
          >
            <Ungroup className="w-3.5 h-3.5 text-emerald-600" />
            <span>Ungroup Set</span>
          </button>
        )}

        {onOpenInspector && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenInspector();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            title="Open property inspector drawer for full custom dimensions & materials"
          >
            <Sliders className="w-3.5 h-3.5 text-slate-500" />
            <span>Customize Style</span>
          </button>
        )}

        <div className="h-[1px] bg-slate-100 my-0.5" />

        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          title="Delete selected item"
        >
          <Trash2 className="w-3.5 h-3.5 text-rose-500" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}

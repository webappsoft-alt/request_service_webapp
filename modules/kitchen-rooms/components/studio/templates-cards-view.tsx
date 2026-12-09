"use client";

import React from "react";
import {
  ROOM_TEMPLATES,
  RoomTemplate,
} from "@/modules/kitchen-rooms/types/templates";
import {
  CookingPot,
  Bath,
  ArrowRight,
  Maximize2,
  Layers,
} from "lucide-react";
import { TemplateBlueprint } from "@/modules/kitchen-rooms/components/studio/template-preview-blueprint";

interface TemplatesCardsViewProps {
  category: "kitchen" | "bathroom";
  onSelectCategory: (category: "kitchen" | "bathroom") => void;
  onSelectTemplate: (template: RoomTemplate) => void;
  onBackToOverview?: () => void;
}

export const TemplatesCardsView: React.FC<TemplatesCardsViewProps> = ({
  category,
  onSelectCategory,
  onSelectTemplate,
  onBackToOverview,
}) => {
  const templates = ROOM_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="h-full min-w-0 w-full bg-[#f8fafc] flex flex-col overflow-y-auto p-4 sm:p-6 xl:p-8 space-y-4 sm:space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner (Border and shadow removed as requested) */}
      <div className="bg-white rounded-2xl px-4 sm:px-6 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Choose a {category === "kitchen" ? "Kitchen" : "Bathroom"} Template
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Select a verified architectural layout ready to customize in 2D & 3D
          </p>
        </div>

        {/* Category Switcher Pills */}
        <div className="flex max-w-full flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl">
          <button
            onClick={() => onSelectCategory("kitchen")}
            className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              category === "kitchen"
                ? "bg-[#003f7d] text-white font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200"
            }`}
          >
            <CookingPot className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Kitchen Templates</span>
            <span className="sm:hidden">Kitchen</span>
          </button>
          <button
            onClick={() => onSelectCategory("bathroom")}
            className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              category === "bathroom"
                ? "bg-[#003f7d] text-white font-bold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200"
            }`}
          >
            <Bath className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Bathroom Templates</span>
            <span className="sm:hidden">Bathroom</span>
          </button>
        </div>
      </div>

      {/* Cards Grid (Clean Flat Bordered Modern Architectural Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
        {templates.map((template) => {
          const widthFt = Math.round(template.dimensions.widthInches / 12);
          const lengthFt = Math.round(template.dimensions.lengthInches / 12);
          const sqFt = Math.round(
            (template.dimensions.widthInches * template.dimensions.lengthInches) / 144
          );

          return (
            <div
              key={template.id}
              onClick={() => onSelectTemplate(template)}
              className="bg-white rounded-2xl border border-slate-200/80 hover:border-[#003f7d]/60 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden group cursor-pointer"
            >
              {/* Top: Architectural Layout Blueprint Canvas (Edge-to-edge, zero padding) */}
              <div className="w-full h-36 border-b border-slate-100/90 relative overflow-hidden bg-slate-50/60 flex items-center justify-center">
                <TemplateBlueprint
                  templateId={template.id}
                  category={template.category}
                  borderless
                  className="w-full h-full"
                />
              </div>

              {/* Card Header & Content */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                        template.category === "kitchen"
                          ? "text-[#003f7d] bg-blue-50 border border-blue-100"
                          : "text-teal-800 bg-teal-50 border border-teal-100"
                      }`}
                    >
                      {template.category === "kitchen" ? (
                        <CookingPot className="h-3 w-3" />
                      ) : (
                        <Bath className="h-3 w-3" />
                      )}
                      <span>{template.category}</span>
                    </span>

                    <span className="text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200/80 px-2.5 py-0.5 rounded-md flex items-center gap-1">
                      <Maximize2 className="h-3 w-3 text-slate-400" />
                      <span>{widthFt}&apos; × {lengthFt}&apos; · {sqFt} sq ft</span>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors leading-snug">
                    {template.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-normal mt-1.5 line-clamp-2 leading-relaxed">
                    {template.description}
                  </p>
                </div>

                {/* Specs & Materials Pills */}
                <div className="pt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                  <span className="bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-md flex items-center gap-1.5 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: template.materials.cabinetFinish.color }}
                    />
                    <span className="truncate max-w-[130px]">{template.materials.cabinetFinish.name}</span>
                  </span>

                  <span className="bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-md flex items-center gap-1.5 font-medium">
                    <Layers className="h-3 w-3 text-slate-400" />
                    <span>{template.objects.length} Fixtures</span>
                  </span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex items-center justify-end">
                <div className="px-4 py-2 rounded-xl bg-[#003f7d] group-hover:bg-[#002f5e] text-white text-xs font-bold transition-all flex items-center gap-1.5">
                  <span>Open Template</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Plus,
  FolderOpen,
  LayoutGrid,
  ArrowRight,
  Maximize2,
  Clock,
  User,
  Compass,
  CookingPot,
  Bath,
  Layers,
  PenTool,
} from "lucide-react";
import { ROOM_TEMPLATES, RoomTemplate } from "@/modules/kitchen-rooms/types/templates";
import {
  getStoredRecentProjects,
  fetchCombinedRecentProjects,
  RecentProjectItem,
} from "@/modules/kitchen-rooms/lib/projects/project-storage";

interface WelcomeStudioHubProps {
  onCreateFromScratch: () => void;
  onSelectTemplate: (template: RoomTemplate) => void;
  onLoadRecentProject: (id: string) => void;
  onBrowseTemplates: () => void;
  onBrowseRecent: () => void;
}

export const WelcomeStudioHub: React.FC<WelcomeStudioHubProps> = ({
  onCreateFromScratch,
  onSelectTemplate,
  onLoadRecentProject,
  onBrowseTemplates,
  onBrowseRecent,
}) => {
  const featuredTemplate = ROOM_TEMPLATES[0]; // Modern L-Shape with Island
  const uShapeTemplate = ROOM_TEMPLATES.find((t) => t.id === "kitchen-u-shape-chef") || ROOM_TEMPLATES[1];
  const bathTemplate = ROOM_TEMPLATES.find((t) => t.roomType === "master_bathroom") || ROOM_TEMPLATES[2];

  const [latestProject, setLatestProject] = useState<RecentProjectItem | null>(null);

  useEffect(() => {
    // Populate client-side to prevent SSR hydration mismatch
    const list = getStoredRecentProjects();
    if (list[0]) setLatestProject(list[0]);

    let mounted = true;
    fetchCombinedRecentProjects().then((combined) => {
      if (mounted && combined[0]) setLatestProject(combined[0]);
    });
    const handleUpdate = () => {
      if (mounted) {
        const updatedList = getStoredRecentProjects();
        setLatestProject(updatedList[0] || null);
      }
    };
    window.addEventListener("rs_projects_updated", handleUpdate);
    return () => {
      mounted = false;
      window.removeEventListener("rs_projects_updated", handleUpdate);
    };
  }, []);

  return (
    <div className="h-full w-full bg-gradient-to-b from-slate-50/70 via-white to-slate-50/50 flex flex-col overflow-y-auto">
      {/* Top Welcome Header */}
      <div className="border-b border-slate-200/80 bg-white/70 backdrop-blur-md px-8 py-5 shrink-0">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#eef3f9] text-[#003f7d] text-[11px] font-medium rounded-full tracking-wide">
              <Compass className="h-3.5 w-3.5 text-[#003f7d]" />
              <span>Studio Workspace</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-slate-800">
              Welcome to Design Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-normal leading-relaxed">
              Start on a blank floor plan, open an existing draft, or load an architectural layout.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onCreateFromScratch}
              className="px-3.5 py-2 rounded-lg bg-[#003f7d] hover:bg-[#002d5a] text-white text-xs font-medium transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Blank Canvas</span>
            </button>
            <button
              onClick={onBrowseTemplates}
              className="px-3.5 py-2 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#003f7d]" />
              <span>All Templates</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-6xl w-full mx-auto p-6 md:p-8 space-y-7 flex-1">
        {/* Section 1: Visual Hero Cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 font-normal">
            <span>Choose how you want to begin</span>
            <span className="text-slate-400">Click any card to start</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Start from Scratch */}
            <div
              onClick={onCreateFromScratch}
              className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#003f7d]/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden relative"
            >
              {/* Visual Blueprint Thumbnail */}
              <div className="h-36 bg-gradient-to-br from-slate-50 to-[#f0f5fa] border-b border-slate-100 p-4 flex items-center justify-center relative overflow-hidden">
                {/* Blueprint grid effect */}
                <div
                  className="absolute inset-0 opacity-40"
                  style={{
                    backgroundImage: "radial-gradient(#94a3b8 1px, transparent 1px)",
                    backgroundSize: "16px 16px",
                  }}
                />
                {/* Minimalist drafting frame */}
                <div className="relative w-40 h-24 rounded-lg border border-dashed border-[#003f7d]/40 bg-white/70 backdrop-blur-xs flex flex-col items-center justify-center p-2 group-hover:border-[#003f7d] transition-colors">
                  <div className="w-8 h-8 rounded-full bg-[#eef3f9] text-[#003f7d] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <PenTool className="h-4 w-4" />
                  </div>
                  <span className="text-[10px] text-slate-500 font-medium mt-1.5">
                    14&apos; 0&quot; × 12&apos; 0&quot;
                  </span>
                  <span className="text-[9px] text-[#003f7d] font-normal">
                    Empty Canvas
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors">
                    Create from Scratch
                  </h3>
                  <p className="text-xs text-slate-500 font-normal leading-relaxed mt-1">
                    Start on a blank floor plan with no pre-set walls. Freely draft partitions, place cabinets, and arrange appliances.
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                  <span>Open Blank Canvas</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>

            {/* Card 2: Featured Starter Layout */}
            <div
              onClick={() => onSelectTemplate(featuredTemplate)}
              className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#003f7d]/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden relative"
            >
              {/* Visual Floorplan Thumbnail */}
              <div className="h-36 bg-gradient-to-br from-slate-50 to-[#f0f5fa] border-b border-slate-100 p-4 flex items-center justify-center relative overflow-hidden">
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    backgroundImage: "radial-gradient(#94a3b8 1px, transparent 1px)",
                    backgroundSize: "16px 16px",
                  }}
                />
                {/* Architectural L-Shape schematic preview */}
                <div className="relative w-40 h-24 rounded-lg border border-slate-300/80 bg-white/80 backdrop-blur-xs p-2 flex flex-col justify-between group-hover:border-[#003f7d] transition-colors">
                  <div className="flex justify-between items-start">
                    {/* L-Shape run top */}
                    <div className="w-24 h-3 bg-[#003f7d]/20 border border-[#003f7d]/40 rounded-xs" />
                    <span className="text-[9px] text-slate-400 font-medium">9&apos; Ceiling</span>
                  </div>
                  {/* Island in center */}
                  <div className="self-center w-16 h-5 bg-[#003f7d]/25 border border-[#003f7d]/50 rounded-xs flex items-center justify-center">
                    <span className="text-[8px] text-[#003f7d] font-medium">Island</span>
                  </div>
                  <div className="flex justify-between items-end text-[9px] text-slate-400 font-normal">
                    <span>L-Shape Run</span>
                    <span className="text-[#003f7d] font-medium">Kitchen</span>
                  </div>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors">
                      {featuredTemplate.name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 font-normal leading-relaxed mt-1">
                    Pre-arranged 14&apos; × 12&apos; kitchen with center quartz island, pro cooktop, double sink under window, and bar seating.
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                  <span>Load Starter Template</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>

            {/* Card 3: Recent Project */}
            {latestProject ? (
              <div
                onClick={() => onLoadRecentProject(latestProject.id)}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#003f7d]/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden relative"
              >
                {/* Visual Project Thumbnail */}
                <div className="h-36 bg-gradient-to-br from-slate-50 to-[#f0f5fa] border-b border-slate-100 p-4 flex items-center justify-center relative overflow-hidden">
                  <div
                    className="absolute inset-0 opacity-30"
                    style={{
                      backgroundImage: "radial-gradient(#94a3b8 1px, transparent 1px)",
                      backgroundSize: "16px 16px",
                    }}
                  />
                  {/* Project badge representation */}
                  <div className="relative w-40 h-24 rounded-lg border border-slate-300/80 bg-white/80 backdrop-blur-xs p-2.5 flex flex-col justify-between group-hover:border-[#003f7d] transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="w-6 h-6 rounded-md bg-[#eef3f9] text-[#003f7d] font-bold text-[10px] flex items-center justify-center uppercase">
                        {(latestProject.client || latestProject.title || "PR").slice(0, 2)}
                      </div>
                      <span className="flex items-center gap-1 text-[9px] text-emerald-600 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Active
                      </span>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium text-slate-700 truncate">
                        {latestProject.title}
                      </div>
                      <div className="text-[9px] text-slate-400 font-normal">
                        {latestProject.dimensions}
                      </div>
                    </div>
                    <div className="text-[9px] text-slate-400 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      <span suppressHydrationWarning>{latestProject.updatedAt}</span>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors truncate">
                      {latestProject.title}
                    </h3>
                    <p className="text-xs text-slate-500 font-normal leading-relaxed mt-1 line-clamp-2">
                      {latestProject.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                    <span>Resume Active Draft</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            ) : (
              <div
                onClick={onBrowseRecent}
                className="bg-white rounded-2xl border border-dashed border-slate-300 hover:border-[#003f7d]/60 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden relative"
              >
                <div className="h-36 bg-slate-50 border-b border-slate-100 p-4 flex flex-col items-center justify-center text-center">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 group-hover:bg-[#003f7d] group-hover:text-white transition-colors flex items-center justify-center mb-2">
                    <FolderOpen className="h-4.5 w-4.5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">No Recent Projects</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">Your created designs will appear here</span>
                </div>

                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors">
                      Recent Projects
                    </h3>
                    <p className="text-xs text-slate-500 font-normal leading-relaxed mt-1">
                      Browse all saved room floor plans and 3D configurations once you start designing.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                    <span>View Projects</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Curated Starter Layouts */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-slate-800">
                Architectural Starter Layouts
              </h2>
              <p className="text-xs text-slate-400 font-normal mt-0.5">
                Load fully pre-configured rooms with appliances, electrical, and cabinetry
              </p>
            </div>
            <button
              onClick={onBrowseTemplates}
              className="text-xs font-medium text-[#003f7d] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View All Templates</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Template Mini-Card 1 */}
            <div
              onClick={() => onSelectTemplate(featuredTemplate)}
              className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-[#003f7d]/50 hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-medium text-[#003f7d] bg-[#eef3f9] px-2 py-0.5 rounded">
                    Kitchen
                  </span>
                  <h4 className="text-xs font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors mt-1.5">
                    {featuredTemplate.name}
                  </h4>
                </div>
                <span className="text-[11px] text-slate-400 font-normal">
                  14&apos; × 12&apos;
                </span>
              </div>
              <p className="text-xs text-slate-500 font-normal leading-relaxed line-clamp-2">
                L-Shape kitchen layout with waterfall quartz island, pro cooktop & window sink.
              </p>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                <span>Load Template</span>
                <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* Template Mini-Card 2 */}
            <div
              onClick={() => onSelectTemplate(uShapeTemplate)}
              className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-[#003f7d]/50 hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-medium text-[#003f7d] bg-[#eef3f9] px-2 py-0.5 rounded">
                    Chef&apos;s Kitchen
                  </span>
                  <h4 className="text-xs font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors mt-1.5">
                    {uShapeTemplate.name}
                  </h4>
                </div>
                <span className="text-[11px] text-slate-400 font-normal">
                  16&apos; × 14&apos;
                </span>
              </div>
              <p className="text-xs text-slate-500 font-normal leading-relaxed line-clamp-2">
                Full 3-wall wrap layout with pro cooktop, double wall oven & apron sink.
              </p>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                <span>Load Template</span>
                <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* Template Mini-Card 3 */}
            <div
              onClick={() => onSelectTemplate(bathTemplate)}
              className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-[#003f7d]/50 hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-medium text-[#003f7d] bg-[#eef3f9] px-2 py-0.5 rounded">
                    Bathroom
                  </span>
                  <h4 className="text-xs font-semibold text-slate-800 group-hover:text-[#003f7d] transition-colors mt-1.5">
                    {bathTemplate.name}
                  </h4>
                </div>
                <span className="text-[11px] text-slate-400 font-normal">
                  12&apos; × 10&apos;
                </span>
              </div>
              <p className="text-xs text-slate-500 font-normal leading-relaxed line-clamp-2">
                72&quot; double vanity, backlit mirror, freestanding soaking tub & glass shower.
              </p>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-[#003f7d]">
                <span>Load Template</span>
                <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Simple 3-Step Guide */}
        <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-3.5 w-3.5 text-[#003f7d]" />
            <span className="text-xs font-medium text-slate-700">
              How the Studio Works
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-medium flex items-center justify-center shrink-0 text-[11px]">
                1
              </span>
              <div>
                <h4 className="font-medium text-slate-800">Draft Layout & Walls</h4>
                <p className="text-slate-500 mt-0.5 leading-relaxed text-[11px] font-normal">
                  Draw perimeter walls or island partitions. Drag doors and windows with automatic snapping.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-medium flex items-center justify-center shrink-0 text-[11px]">
                2
              </span>
              <div>
                <h4 className="font-medium text-slate-800">Add Cabinets & Appliances</h4>
                <p className="text-slate-500 mt-0.5 leading-relaxed text-[11px] font-normal">
                  Place base runs, wall cabinets, sinks, and cooktops with collision avoidance.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-medium flex items-center justify-center shrink-0 text-[11px]">
                3
              </span>
              <div>
                <h4 className="font-medium text-slate-800">3D Finishing & Materials</h4>
                <p className="text-slate-500 mt-0.5 leading-relaxed text-[11px] font-normal">
                  Inspect in 3D orbit view, customize countertop quartz and flooring, and review instant estimates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

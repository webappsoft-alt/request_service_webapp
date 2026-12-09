"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  FolderOpen,
  LayoutGrid,
  ChevronRight,
  CookingPot,
  Bath,
  Search,
  Box,
  LayoutDashboard,
  LogOut,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  loadAllProjectDesignBundles,
  PROJECT_MATERIALS_UPDATED_EVENT,
  type ProjectDesignBundle,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import {
  fetchCombinedRecentProjects,
  getStoredRecentProjects,
  type RecentProjectItem,
} from "@/modules/kitchen-rooms/lib/projects/project-storage";

interface StartingSidebarProps {
  setupMode: "overview" | "menu" | "scratch" | "templates" | "recent";
  onSetSetupMode: (mode: "overview" | "menu" | "scratch" | "templates" | "recent") => void;
  selectedTemplateCategory: "kitchen" | "bathroom";
  onSelectTemplateCategory: (cat: "kitchen" | "bathroom") => void;
  onCreateFromScratch: () => void;
  isMobileOpen?: boolean;
  userName?: string;
  userRole?: string;
  userAvatar?: string;
  onLogout?: () => void;
}

export const StartingSidebar: React.FC<StartingSidebarProps> = ({
  setupMode,
  onSetSetupMode,
  selectedTemplateCategory,
  onSelectTemplateCategory,
  onCreateFromScratch,
  isMobileOpen = false,
  onLogout,
}) => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(setupMode === "templates");
  const [userDesigns, setUserDesigns] = useState<
    Array<{
      project: RecentProjectItem;
      uploadsCount: number;
      previewsCount: number;
      latestPreviewUrl?: string;
    }>
  >([]);
  const templatesRef = React.useRef<HTMLDivElement>(null);
  const navButtonLayout = `justify-center lg:justify-start px-1 lg:px-3 py-2.5 gap-0 lg:gap-3 ${
    isMobileOpen ? "max-md:justify-start max-md:gap-3 max-md:px-3" : ""
  }`;
  const subNavButtonLayout = `justify-center lg:justify-start px-1 lg:px-3 py-2 gap-0 lg:gap-2.5 ${
    isMobileOpen ? "max-md:justify-start max-md:gap-2.5 max-md:px-3" : ""
  }`;
  const navLabelClass = isMobileOpen
    ? "hidden truncate max-md:inline lg:inline"
    : "hidden truncate lg:inline";

  useEffect(() => {
    let cancelled = false;
    const refreshDesigns = async () => {
      try {
        const [bundles, localProjects] = await Promise.all([
          loadAllProjectDesignBundles().catch(() => []),
          Promise.resolve(getStoredRecentProjects()),
        ]);
        if (cancelled) return;
        const projects =
          localProjects.length > 0
            ? localProjects
            : await fetchCombinedRecentProjects().catch(() => []);
        if (cancelled) return;

        const bundleMap = new Map<string, ProjectDesignBundle>();
        bundles.forEach((b) => bundleMap.set(b.projectId, b));

        const items = projects
          .map((proj) => {
            const b = bundleMap.get(proj.id);
            return {
              project: proj,
              uploadsCount: b?.uploads.length || 0,
              previewsCount: b?.generatedPreviews.length || 0,
              latestPreviewUrl: b?.generatedPreviews[0]?.imageDataUrl,
            };
          })
          .sort(
            (a, b) =>
              b.previewsCount +
              b.uploadsCount -
              (a.previewsCount + a.uploadsCount),
          )
          .slice(0, 4);
        setUserDesigns(items);
      } catch {
        // Ignore storage read errors in SSR/private mode
      }
    };

    const handleUpdated = () => {
      void refreshDesigns();
    };
    window.addEventListener(PROJECT_MATERIALS_UPDATED_EVENT, handleUpdated);
    window.addEventListener("rs_projects_updated", handleUpdated);
    void refreshDesigns();

    return () => {
      cancelled = true;
      window.removeEventListener(
        PROJECT_MATERIALS_UPDATED_EVENT,
        handleUpdated,
      );
      window.removeEventListener("rs_projects_updated", handleUpdated);
    };
  }, []);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (templatesRef.current && !templatesRef.current.contains(event.target as Node)) {
        // Keep open if currently in templates mode
        if (setupMode !== "templates") {
          setIsTemplatesOpen(false);
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [setupMode]);

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      toast.info("Logged out of Studio session");
    }
  };

  return (
    <aside
      className={`shrink-0 bg-white border-r border-[#cbd5e1] flex-col justify-between text-slate-800 select-none ${
        isMobileOpen
          ? "fixed top-14 bottom-0 left-0 z-[60] flex h-auto w-[85vw] max-w-[260px] shadow-xl md:static md:z-20 md:h-full md:w-14 md:max-w-none md:shadow-xs lg:w-[260px]"
          : "hidden h-full w-14 md:flex md:static md:z-20 lg:w-[260px]"
      }`}
    >
      {/* Top Header matching navbar height (h-14) */}
      <div
        className={`h-14 px-1 lg:px-4 flex items-center justify-center lg:justify-start border-b border-[#cbd5e1] shrink-0 ${
          isMobileOpen ? "max-md:justify-start max-md:px-4" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => onSetSetupMode("overview")}
          aria-label="Kitchen Planner Studio Plan"
          title="Kitchen Planner Studio Plan"
          className={`flex items-center justify-center lg:justify-start gap-2.5 text-left w-full cursor-pointer hover:opacity-90 transition-opacity ${
            isMobileOpen ? "max-md:justify-start" : ""
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-[#003f7d] text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
            <Box className="h-4.5 w-4.5" />
          </div>
          <div className={`${isMobileOpen ? "hidden max-md:flex lg:flex" : "hidden lg:flex"} flex-col min-w-0`}>
            <span className="font-bold text-sm tracking-tight text-slate-900 leading-tight truncate">
              Kitchen Planner
            </span>
            <span className="text-[10px] text-slate-500 font-medium leading-none">
              Studio Plan
            </span>
          </div>
        </button>
      </div>

      {/* Main Navigation Links */}
      <div
        className={`flex-1 px-1 lg:px-3.5 py-4 space-y-4 overflow-y-auto lg:overflow-visible ${
          isMobileOpen ? "max-md:px-3" : ""
        }`}
      >
        {/* Quick Search Bar */}
        <div className="hidden px-0.5 lg:block">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors border border-slate-200 text-slate-600 focus-within:border-[#003f7d] focus-within:ring-1 focus-within:ring-[#003f7d]/20">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search shortcuts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-hidden text-xs text-slate-800 placeholder-slate-400 w-full font-medium"
            />
          </div>
        </div>

        {/* Project Shortcuts Group */}
        <div className="space-y-1 pt-1">
          <div className="hidden px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider lg:block">
            Project shortcuts
          </div>

          {/* 1. Overview Tab - Default Root */}
          <button
            type="button"
            onClick={() => onSetSetupMode("overview")}
            aria-label="Overview"
            title="Overview"
            className={`w-full ${navButtonLayout} rounded-xl font-medium text-xs flex items-center transition-colors cursor-pointer group ${
              setupMode === "overview" || setupMode === "menu"
                ? "bg-[#003f7d] text-white font-semibold shadow-xs"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <LayoutDashboard
              className={`h-4 w-4 shrink-0 transition-colors ${
                setupMode === "overview" || setupMode === "menu"
                  ? "text-white"
                  : "text-slate-500 group-hover:text-slate-800"
              }`}
            />
            <span className={navLabelClass}>Overview</span>
            <span
              className={`hidden ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                isMobileOpen ? "max-md:inline-flex lg:inline-flex" : "lg:inline-flex"
              } ${
                setupMode === "overview" || setupMode === "menu"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              Home
            </span>
          </button>

          {/* 2. Create from Scratch */}
          <button
            type="button"
            onClick={onCreateFromScratch}
            aria-label="Create from Scratch"
            title="Create from Scratch"
            className={`w-full ${navButtonLayout} rounded-xl font-medium text-xs flex items-center transition-colors cursor-pointer group ${
              setupMode === "scratch"
                ? "bg-[#003f7d] text-white font-semibold shadow-xs"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Plus
              className={`h-4 w-4 shrink-0 transition-colors ${
                setupMode === "scratch"
                  ? "text-white"
                  : "text-slate-500 group-hover:text-slate-800"
              }`}
            />
            <span className={navLabelClass}>Create from Scratch</span>
            <span
              className={`hidden ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                isMobileOpen ? "max-md:inline-flex lg:inline-flex" : "lg:inline-flex"
              } ${
                setupMode === "scratch"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              New
            </span>
          </button>

          {/* 3. Room Templates - Only Inline Dropdown (No duplicate floating popup) */}
          <div ref={templatesRef} className="relative">
            <button
              type="button"
              onClick={() => {
                // Room Templates parent toggles its inline options
                setIsTemplatesOpen((prev) => !prev);
              }}
              aria-label="Room Templates"
              title="Room Templates"
              className={`w-full ${navButtonLayout} rounded-xl text-xs font-medium flex items-center transition-all cursor-pointer group ${
                setupMode === "templates"
                  ? "bg-[#eef3f9] text-[#003f7d] font-semibold border border-[#003f7d]/20"
                  : isTemplatesOpen
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <LayoutGrid
                className={`h-4 w-4 shrink-0 transition-colors ${
                  setupMode === "templates"
                    ? "text-[#003f7d]"
                    : "text-slate-500 group-hover:text-slate-800"
                }`}
              />
              <span className={navLabelClass}>Room Templates</span>
              <ChevronRight
                className={`hidden h-4 w-4 ml-auto shrink-0 transition-transform duration-200 lg:block ${
                  setupMode === "templates" || isTemplatesOpen
                    ? "rotate-90 text-[#003f7d]"
                    : "text-slate-400 group-hover:text-slate-700"
                }`}
              />
            </button>

            {/* Inline Sub-options in Sidebar (Clickable Options with Primary Active Color) */}
            {(setupMode === "templates" || isTemplatesOpen) && (
              <div className="pl-3.5 pr-1 pt-1 space-y-1 animate-in fade-in-50 duration-150">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTemplateCategory("kitchen");
                    onSetSetupMode("templates");
                  }}
                  aria-label="Kitchen Layouts"
                  title="Kitchen Layouts"
                  className={`w-full ${subNavButtonLayout} rounded-lg text-xs font-medium flex items-center transition-colors cursor-pointer ${
                    setupMode === "templates" && selectedTemplateCategory === "kitchen"
                      ? "bg-[#003f7d] text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <CookingPot
                    className={`h-3.5 w-3.5 shrink-0 ${
                      setupMode === "templates" && selectedTemplateCategory === "kitchen"
                        ? "text-white"
                        : "text-[#003f7d]"
                    }`}
                  />
                  <span className={navLabelClass}>Kitchen Layouts</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectTemplateCategory("bathroom");
                    onSetSetupMode("templates");
                  }}
                  aria-label="Bathroom Layouts"
                  title="Bathroom Layouts"
                  className={`w-full ${subNavButtonLayout} rounded-lg text-xs font-medium flex items-center transition-colors cursor-pointer ${
                    setupMode === "templates" && selectedTemplateCategory === "bathroom"
                      ? "bg-[#003f7d] text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Bath
                    className={`h-3.5 w-3.5 shrink-0 ${
                      setupMode === "templates" && selectedTemplateCategory === "bathroom"
                        ? "text-white"
                        : "text-[#003f7d]"
                    }`}
                  />
                  <span className={navLabelClass}>Bathroom Layouts</span>
                </button>
              </div>
            )}
          </div>

          {/* 4. Recent Projects */}
          <button
            onClick={() => onSetSetupMode("recent")}
            aria-label="Recent Projects"
            title="Recent Projects"
            className={`w-full ${navButtonLayout} rounded-xl text-xs font-medium flex items-center transition-colors cursor-pointer group ${
              setupMode === "recent"
                ? "bg-[#003f7d] text-white font-semibold shadow-xs"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <FolderOpen
              className={`h-4 w-4 shrink-0 transition-colors ${
                setupMode === "recent"
                  ? "text-white"
                  : "text-slate-500 group-hover:text-slate-800"
              }`}
            />
            <span className={navLabelClass}>Recent Projects</span>
          </button>

          {/* 5. User Specific Designs (Surfaced in Sidebar Menu) */}
          {userDesigns.length > 0 && (
            <div className="hidden lg:block pt-3 space-y-1.5 border-t border-slate-100 mt-3">
              <div className="px-3 py-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Your Designs
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  {userDesigns.length}
                </span>
              </div>
              <div className="space-y-1">
                {userDesigns
                  .filter(
                    ({ project }) =>
                      !searchQuery.trim() ||
                      project.title
                        .toLowerCase()
                        .includes(searchQuery.trim().toLowerCase()),
                  )
                  .map(
                    ({
                      project: proj,
                      uploadsCount,
                      previewsCount,
                      latestPreviewUrl,
                    }) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => router.push(kitchenPath(`/canvas/${proj.id}`))}
                        className="w-full px-2.5 py-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50 text-left flex items-center gap-2.5 transition-all cursor-pointer group"
                      >
                        {latestPreviewUrl ? (
                          <img
                            src={latestPreviewUrl}
                            alt={proj.title}
                            className="h-8 w-8 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-lg bg-[#eef3f9] text-[#003f7d] flex items-center justify-center shrink-0">
                            {proj.category === "Bathroom" ? (
                              <Bath className="h-3.5 w-3.5" />
                            ) : (
                              <CookingPot className="h-3.5 w-3.5" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-slate-800 group-hover:text-[#003f7d]">
                            {proj.title}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                            <span className="truncate">
                              {proj.dimensions.split("•")[0].trim()}
                            </span>
                            {(uploadsCount > 0 || previewsCount > 0) && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1 text-[9px] font-bold text-[#003f7d]">
                                <Sparkles className="h-2.5 w-2.5" />
                                {uploadsCount + previewsCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ),
                  )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Logout Button Only */}
      <div className="p-1 lg:p-3 border-t border-slate-200 bg-slate-50/80 shrink-0">
        <button
          onClick={handleLogout}
          aria-label="Log out of session"
          className={`w-full py-2 px-1 lg:px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 hover:text-rose-600 text-xs font-semibold flex items-center justify-center gap-0 lg:gap-2 transition-colors cursor-pointer border border-slate-200/90 shadow-2xs group ${
            isMobileOpen ? "max-md:justify-start max-md:gap-2 max-md:px-3" : ""
          }`}
          title="Log out of session"
        >
          <LogOut className="h-4 w-4 text-slate-500 group-hover:text-rose-600 transition-colors" />
          <span className={navLabelClass}>Log Out</span>
        </button>
      </div>
    </aside>
  );
};

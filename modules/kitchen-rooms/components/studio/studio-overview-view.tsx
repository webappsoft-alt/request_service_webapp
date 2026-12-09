"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  FolderOpen,
  ArrowRight,
  Clock,
  ChevronRight,
  CookingPot,
  Bath,
  Bell,
  TrendingUp,
  Layers,
  CheckCircle2,
  Calendar,
  MessageSquare,
  FileText,
  Sparkles,
} from "lucide-react";

import { RoomTemplate } from "@/modules/kitchen-rooms/types/templates";
import {
  getStoredRecentProjects,
  fetchCombinedRecentProjects,
  RecentProjectItem,
} from "@/modules/kitchen-rooms/lib/projects/project-storage";

interface StudioOverviewViewProps {
  onCreateFromScratch: () => void;
  onSelectTemplates: (category?: "kitchen" | "bathroom") => void;
  onSelectRecent: () => void;
  onLoadRecentProject: (id: string) => void;
  onSelectTemplate?: (template: RoomTemplate) => void;
}

// Compute dynamic chart data from real database projects
function computeTimelineData(
  projects: RecentProjectItem[],
  period: "week" | "month" | "all"
): { label: string; count: number; height: number }[] {
  const now = new Date();

  if (period === "week") {
    // 7 days ending today
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const bars: { label: string; count: number; height: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dayLabel = dayNames[d.getDay()];

      const count = projects.filter((p) => {
        const pDate = new Date(p.createdAt || p.rawUpdatedAt);
        return (
          !isNaN(pDate.getTime()) &&
          pDate.getDate() === d.getDate() &&
          pDate.getMonth() === d.getMonth() &&
          pDate.getFullYear() === d.getFullYear()
        );
      }).length;

      bars.push({ label: dayLabel, count, height: 0 });
    }

    const maxCount = Math.max(...bars.map((b) => b.count), 1);
    return bars.map((b) => ({
      ...b,
      height: b.count > 0 ? Math.max(20, Math.round((b.count / maxCount) * 100)) : 8,
    }));
  }

  if (period === "month") {
    // 4 weeks of the current month
    const bars = [
      { label: "Week 1", count: 0, height: 0 },
      { label: "Week 2", count: 0, height: 0 },
      { label: "Week 3", count: 0, height: 0 },
      { label: "Week 4", count: 0, height: 0 },
    ];

    projects.forEach((p) => {
      const pDate = new Date(p.createdAt || p.rawUpdatedAt);
      if (
        !isNaN(pDate.getTime()) &&
        pDate.getMonth() === now.getMonth() &&
        pDate.getFullYear() === now.getFullYear()
      ) {
        const day = pDate.getDate();
        const weekIdx = Math.min(Math.floor((day - 1) / 7), 3);
        bars[weekIdx].count++;
      }
    });

    const maxCount = Math.max(...bars.map((b) => b.count), 1);
    return bars.map((b) => ({
      ...b,
      height: b.count > 0 ? Math.max(20, Math.round((b.count / maxCount) * 100)) : 8,
    }));
  }

  // "all" - past 5 months
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const bars: { label: string; count: number; height: number }[] = [];

  for (let i = 4; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mIdx = d.getMonth();
    const y = d.getFullYear();

    const count = projects.filter((p) => {
      const pDate = new Date(p.createdAt || p.rawUpdatedAt);
      return !isNaN(pDate.getTime()) && pDate.getMonth() === mIdx && pDate.getFullYear() === y;
    }).length;

    bars.push({ label: monthNames[mIdx], count, height: 0 });
  }

  const maxCount = Math.max(...bars.map((b) => b.count), 1);
  return bars.map((b) => ({
    ...b,
    height: b.count > 0 ? Math.max(20, Math.round((b.count / maxCount) * 100)) : 8,
  }));
}

export const StudioOverviewView: React.FC<StudioOverviewViewProps> = ({
  onCreateFromScratch,
  onSelectRecent,
  onLoadRecentProject,
}) => {
  const [recentProjects, setRecentProjects] = useState<RecentProjectItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timelinePeriod, setTimelinePeriod] = useState<"week" | "month" | "all">("week");

  useEffect(() => {
    // Populate on client mount to eliminate server/client hydration mismatch
    const local = getStoredRecentProjects();
    setRecentProjects(local);
    if (local.length > 0) {
      setIsLoading(false);
    }

    let mounted = true;
    fetchCombinedRecentProjects()
      .then((list) => {
        if (mounted) {
          setRecentProjects(list);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setIsLoading(false);
      });

    const handleUpdate = () => {
      if (mounted) setRecentProjects(getStoredRecentProjects());
    };
    window.addEventListener("rs_projects_updated", handleUpdate);
    return () => {
      mounted = false;
      window.removeEventListener("rs_projects_updated", handleUpdate);
    };
  }, []);

  // Real Database Statistics
  const totalProjects = recentProjects.length;
  const kitchenCount = recentProjects.filter((p) => p.category === "Kitchen").length;
  const bathroomCount = recentProjects.filter((p) => p.category === "Bathroom").length;
  const kitchenPct = totalProjects > 0 ? Math.round((kitchenCount / totalProjects) * 100) : 0;
  const bathroomPct = totalProjects > 0 ? Math.round((bathroomCount / totalProjects) * 100) : 0;

  // Projects created or updated in current month
  const createdThisMonth = useMemo(() => {
    const now = new Date();
    return recentProjects.filter((p) => {
      const dStr = p.createdAt || p.rawUpdatedAt;
      if (!dStr) return false;
      const d = new Date(dStr);
      return !isNaN(d.getTime()) && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
  }, [recentProjects]);

  // Configured room designs (items placed > 0)
  const configuredCount = useMemo(() => {
    return recentProjects.filter((p) => (p.itemsCount || 0) > 0).length;
  }, [recentProjects]);
  const configuredPct = totalProjects > 0 ? Math.round((configuredCount / totalProjects) * 100) : 0;

  // Real Dynamic Timeline Bars
  const chartBars = useMemo(() => {
    return computeTimelineData(recentProjects, timelinePeriod);
  }, [recentProjects, timelinePeriod]);
  const totalInPeriod = chartBars.reduce((sum, item) => sum + item.count, 0);

  // SVG circle circumference = 2 * PI * 38 ≈ 238.76
  const circumference = 238.76;
  const kitchenStroke = totalProjects > 0 ? (kitchenPct / 100) * circumference : 0;
  const bathroomStroke = totalProjects > 0 ? (bathroomPct / 100) * circumference : 0;

  return (
    <div className="h-full min-w-0 w-full bg-[#f8fafc] flex flex-col overflow-y-auto p-3 sm:p-5 xl:p-8 space-y-3 sm:space-y-5 animate-in fade-in-50 duration-200">
      {/* 1. Header Card (Flat borderless, shadowless style) */}
      <div className="bg-white rounded-2xl px-4 sm:px-6 py-4 sm:py-5 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Studio Overview
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-500 mt-1 font-medium">
              Welcome back! Here is an overview of your active design projects, creation trends, and client updates.
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateFromScratch}
            className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#003f7d] hover:bg-[#003264] text-white text-xs sm:text-sm font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Create from Scratch</span>
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Row (Dynamic values from DB) */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] sm:text-[11px] leading-snug font-semibold uppercase tracking-wider text-slate-500">
              Total Projects
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#003f7d] flex items-center justify-center">
              <FolderOpen className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">{totalProjects}</div>
          <div className="text-[11px] sm:text-xs leading-relaxed text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            <TrendingUp className="h-3 w-3" />
            <span>
              {createdThisMonth > 0
                ? `+${createdThisMonth} created this month`
                : "All drafts up to date"}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] sm:text-[11px] leading-snug font-semibold uppercase tracking-wider text-slate-500">
              Kitchen Designs
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#003f7d] flex items-center justify-center">
              <CookingPot className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">{kitchenCount}</div>
          <div className="text-[11px] sm:text-xs leading-relaxed text-slate-500 font-medium mt-1">
            {kitchenPct}% of total room projects
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] sm:text-[11px] leading-snug font-semibold uppercase tracking-wider text-slate-500">
              Bathroom Designs
            </span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center">
              <Bath className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">{bathroomCount}</div>
          <div className="text-[11px] sm:text-xs leading-relaxed text-slate-500 font-medium mt-1">
            {bathroomPct}% of total room projects
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] sm:text-[11px] leading-snug font-semibold uppercase tracking-wider text-slate-500">
              Draft Status
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">{configuredPct}%</div>
          <div className="text-[11px] sm:text-xs leading-relaxed text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            <span>
              {configuredCount > 0
                ? `${configuredCount} of ${totalProjects} rooms configured`
                : "Active room drafts"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Graphs Row: Timeline Graph + Donut Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 sm:gap-5">
        {/* Graph A: Projects Created Timeline (Bar Chart) */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#003f7d]" />
                <span>Projects Created Over Time</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Volume of room layouts drafted across studio sessions ({totalInPeriod} projects in period).
              </p>
            </div>

            {/* Period Tabs: Week / Month / All Time */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setTimelinePeriod("week")}
                className={`whitespace-nowrap px-2 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  timelinePeriod === "week"
                    ? "bg-[#003f7d] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setTimelinePeriod("month")}
                className={`whitespace-nowrap px-2 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  timelinePeriod === "month"
                    ? "bg-[#003f7d] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => setTimelinePeriod("all")}
                className={`whitespace-nowrap px-2 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  timelinePeriod === "all"
                    ? "bg-[#003f7d] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Time
              </button>
            </div>
          </div>

          {/* Visual Bar Chart */}
          <div className="pt-6 pb-2">
            <div className="h-44 w-full flex items-end justify-between gap-3 px-2">
              {chartBars.map((item, index) => (
                <div key={index} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[11px] font-bold text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.count}
                  </span>
                  <div className="w-full max-w-[42px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end">
                    <div
                      style={{ height: `${item.height}%` }}
                      className={`w-full rounded-t-xl transition-all duration-300 relative ${
                        item.count > 0
                          ? "bg-[#003f7d] group-hover:bg-[#002f5e]"
                          : "bg-slate-200/60"
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 mt-1">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Graph B: Donut Chart (Kitchen vs Bathroom) */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-5 flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#003f7d]" />
              <span>Room Type Distribution</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Breakdown of active kitchens vs bathrooms.
            </p>
          </div>

          {/* Donut Chart SVG */}
          <div className="py-4 flex flex-col items-center justify-center relative">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                {/* Background Track */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="#f1f5f9"
                  strokeWidth="14"
                />
                {/* Kitchen Segment */}
                {totalProjects > 0 && kitchenStroke > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#003f7d"
                    strokeWidth="14"
                    strokeDasharray={`${kitchenStroke} ${circumference}`}
                    strokeDashoffset="0"
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                )}
                {/* Bathroom Segment */}
                {totalProjects > 0 && bathroomStroke > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#0284c7"
                    strokeWidth="14"
                    strokeDasharray={`${bathroomStroke} ${circumference}`}
                    strokeDashoffset={`-${kitchenStroke}`}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                )}
              </svg>

              {/* Center Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-slate-900 leading-none">{totalProjects}</span>
                <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-1">
                  Projects
                </span>
              </div>
            </div>
          </div>

          {/* Donut Legend */}
          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#003f7d]" />
                <span className="font-semibold text-slate-700">Kitchen Layouts</span>
              </div>
              <span className="font-bold text-slate-900">{kitchenCount} ({kitchenPct}%)</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0284c7]" />
                <span className="font-semibold text-slate-700">Bathroom Layouts</span>
              </div>
              <span className="font-bold text-slate-900">{bathroomCount} ({bathroomPct}%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Row: Recent Projects + Real Activity Updates */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 sm:gap-5">
        {/* Left Side: Recent Projects */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#003f7d]" />
                  <span>Recent Projects</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click to quickly resume editing your latest room drafts.
                </p>
              </div>
              <button
                type="button"
                onClick={onSelectRecent}
                className="text-xs font-bold text-[#003f7d] hover:text-[#002d5a] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Clean project list: name + category + time */}
            <div className="divide-y divide-slate-100 mt-1">
              {isLoading && recentProjects.length === 0 ? (
                <div className="space-y-3 py-2 animate-pulse">
                  {[...Array(4)].map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between py-2 px-2">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-slate-200 shrink-0" />
                        <div className="space-y-1.5 flex-1">
                          <div className="h-3.5 w-44 bg-slate-200 rounded" />
                          <div className="h-2.5 w-28 bg-slate-100 rounded" />
                        </div>
                      </div>
                      <div className="h-3 w-16 bg-slate-100 rounded shrink-0 ml-4" />
                    </div>
                  ))}
                </div>
              ) : recentProjects.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <p className="font-semibold text-slate-600">No recent projects yet</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Projects you create or edit will automatically appear here.
                  </p>
                </div>
              ) : (
                recentProjects.slice(0, 5).map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onLoadRecentProject(proj.id)}
                    className="w-full py-3 px-2 flex items-center justify-between hover:bg-slate-50/80 rounded-xl transition-colors cursor-pointer group text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 group-hover:bg-[#003f7d] group-hover:text-white transition-colors flex items-center justify-center shrink-0">
                        {proj.category === "Kitchen" ? (
                          <CookingPot className="h-4 w-4" />
                        ) : (
                          <Bath className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors truncate">
                          {proj.title}
                        </div>
                        <div className="text-[11px] text-slate-400 font-medium">
                          {proj.category} Design • {proj.dimensions}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span suppressHydrationWarning className="text-[11px] font-semibold text-slate-500">
                        {proj.updatedAt}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#003f7d] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Studio Notifications / Real Updates */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#003f7d]" />
                  <span>Studio Activity</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Recent project updates and layout configurations from database.
                </p>
              </div>
            </div>

            {/* Dynamic Real Notifications List */}
            <div className="divide-y divide-slate-100 mt-1">
              {isLoading && recentProjects.length === 0 ? (
                <div className="space-y-3 py-2 animate-pulse">
                  {[...Array(3)].map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between py-2 px-2">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-slate-200 shrink-0" />
                        <div className="space-y-1.5 flex-1">
                          <div className="h-3.5 w-36 bg-slate-200 rounded" />
                          <div className="h-2.5 w-48 bg-slate-100 rounded" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentProjects.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <p className="font-semibold text-slate-600">No activity yet</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Database project updates will appear here automatically.
                  </p>
                </div>
              ) : (
                recentProjects.slice(0, 5).map((proj) => (
                  <button
                    key={`activity-${proj.id}`}
                    type="button"
                    onClick={() => onLoadRecentProject(proj.id)}
                    className="w-full py-3 px-2 flex items-center justify-between hover:bg-slate-50/80 rounded-xl transition-colors cursor-pointer group text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 group-hover:bg-[#003f7d] group-hover:text-white transition-colors flex items-center justify-center shrink-0">
                        {proj.category === "Kitchen" ? (
                          <CookingPot className="h-4 w-4" />
                        ) : (
                          <Bath className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors truncate">
                          {proj.title}
                        </div>
                        <div className="text-[11px] text-slate-400 font-medium truncate">
                          {proj.itemsCount > 0
                            ? `${proj.itemsCount} fixtures configured • ${proj.client || "Client Draft"}`
                            : `Draft room layout • ${proj.client || "Client Draft"}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span suppressHydrationWarning className="text-[11px] font-semibold text-slate-500">
                        {proj.updatedAt}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#003f7d] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

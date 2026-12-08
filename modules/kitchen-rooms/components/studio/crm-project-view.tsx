"use client";

import React from "react";
import {
  Users,
  FolderKanban,
  UserCheck,
  CheckSquare,
  MessageSquare,
  Calendar,
  FileText,
  BarChart3,
  LayoutTemplate,
  Package,
  ShieldCheck,
  Search,
  Bell,
  ChevronDown,
  ArrowRight,
  Sparkles,
  Info,
  Star,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
  ChevronLeft,
  Menu,
} from "lucide-react";
import { Badge } from "@/modules/kitchen-rooms/components/ui/badge";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";

interface CrmProjectViewProps {
  onOpenStudio: () => void;
  onOpenTab?: (tab: "design" | "materials" | "quotes" | "review" | "notes") => void;
}

export function CrmProjectView({ onOpenStudio, onOpenTab }: CrmProjectViewProps) {
  return (
    <div className="flex flex-col h-full bg-[#f8fafc] text-foreground select-none overflow-hidden">
      {/* Top Browser URL Bar Mockup */}
      <div className="hidden bg-[#e2e8f0] border-b border-[#cbd5e1] px-3 py-1.5 sm:flex items-center justify-between text-xs text-muted-foreground shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5 items-center mr-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
          </div>
          <div className="bg-white px-3 py-0.5 rounded-t text-[11px] font-medium text-foreground border-t border-x border-[#cbd5e1] flex items-center gap-1.5 shadow-2xs">
            <div className="w-2 h-2 rounded-full bg-[#003f7d]" />
            <span>KitchenPlan CRM</span>
            <span className="text-muted-foreground ml-1 text-[10px]">×</span>
          </div>
        </div>
        <div className="bg-white px-3 py-1 rounded-md border border-[#cbd5e1] text-[11px] font-mono text-muted-foreground flex items-center gap-2 max-w-md w-full justify-center shadow-2xs">
          <span className="text-[#003f7d] font-bold">🔒</span>
          <span className="truncate">https://app.kitchenplancrm.com/projects/1287</span>
        </div>
        <div className="w-16" />
      </div>

      {/* CRM Platform Header */}
      <header className="h-14 bg-white border-b border-[#e2e8f0] px-2 sm:px-4 flex items-center justify-between gap-2 shrink-0 shadow-2xs">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#003f7d] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              <FolderKanban className="h-4 w-4" />
            </div>
            <div className="hidden font-bold text-sm tracking-tight text-[#0f172a] uppercase sm:block">
              KitchenPlan <span className="text-[#003f7d]">CRM</span>
            </div>
          </div>
          <button aria-label="Toggle CRM navigation" title="Toggle CRM navigation" className="shrink-0 p-1.5 rounded-md hover:bg-slate-100 text-slate-500 cursor-pointer">
            <Menu className="h-4 w-4" />
          </button>

          <div className="hidden w-[1px] h-5 bg-slate-200 mx-1 md:block" />

          {/* Breadcrumb Navigation */}
          <div className="hidden items-center gap-2 text-xs lg:flex">
            <button className="text-slate-600 hover:text-slate-900 font-medium flex items-center gap-1 cursor-pointer">
              <ChevronLeft className="h-3.5 w-3.5" /> Back to Projects
            </button>
            <span className="text-slate-300">/</span>
            <span className="text-slate-500">Projects</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-500">1287</span>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-slate-900">Overview</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="relative hidden md:block">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search project..."
              className="pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs w-48 focus:outline-none focus:ring-1 focus:ring-[#003f7d]"
            />
          </div>
          <button className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 relative cursor-pointer">
            <Bell className="h-4 w-4" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#003f7d]" />
          </button>
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="w-7 h-7 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-xs font-bold text-slate-700">
              SJ
            </div>
            <span className="text-xs font-semibold text-slate-800 hidden sm:inline">Sarah Johnson</span>
            <ChevronDown className="h-3 w-3 text-slate-500" />
          </div>
        </div>
      </header>

      {/* Main CRM Body Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left CRM Sidebar */}
        <aside className="w-14 md:w-56 bg-white border-r border-[#e2e8f0] flex flex-col justify-between shrink-0 p-1.5 md:p-3 overflow-y-auto">
          <div className="space-y-4">
            <div>
              <span className="hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1 md:block">
                Main
              </span>
              <nav className="space-y-0.5">
                {[
                  { label: "Customers", icon: Users, badge: null, active: false },
                  { label: "Projects", icon: FolderKanban, badge: null, active: true },
                  { label: "Leads", icon: UserCheck, badge: null, active: false },
                  { label: "Tasks", icon: CheckSquare, badge: null, active: false },
                  { label: "Messages", icon: MessageSquare, badge: "3", active: false },
                  { label: "Calendar", icon: Calendar, badge: null, active: false },
                  { label: "Files", icon: FileText, badge: null, active: false },
                  { label: "Reports", icon: BarChart3, badge: null, active: false },
                ].map((item) => (
                  <button
                    key={item.label}
                    aria-label={item.label}
                    title={item.label}
                    className={`w-full flex items-center justify-center md:justify-between px-1 md:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      item.active
                        ? "bg-blue-50 text-[#003f7d] font-semibold"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-center gap-0 md:gap-2.5">
                      <item.icon className={`h-4 w-4 ${item.active ? "text-[#003f7d]" : "text-slate-500"}`} />
                      <span className="hidden md:inline">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="hidden text-[10px] bg-[#003f7d] text-white px-1.5 py-0.2 rounded-full font-bold md:inline">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>

            <div>
              <span className="hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1 md:block">
                Workspace
              </span>
              <nav className="space-y-0.5">
                {[
                  { label: "Templates", icon: LayoutTemplate },
                  { label: "Products", icon: Package },
                  { label: "Team", icon: ShieldCheck },
                ].map((item) => (
                  <button
                    key={item.label}
                    aria-label={item.label}
                    title={item.label}
                    className="w-full flex items-center justify-center md:justify-start gap-0 md:gap-2.5 px-1 md:px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <item.icon className="h-4 w-4 text-slate-500" />
                    <span className="hidden md:inline">{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>

          <div className="hidden pt-3 border-t border-slate-100 md:flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-800">Main Street Kitchens</div>
              <div className="text-[11px] text-slate-400">Administrator</div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </div>
        </aside>

        {/* Main Project Overview Content */}
        <main className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 max-w-6xl mx-auto w-full">
          {/* Project Title & Status Badge */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                1287 — Smith Kitchen Remodel
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Comprehensive layout remodeling and cabinetry modernization.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#003f7d] border border-blue-200">
                <span className="w-2 h-2 rounded-full bg-[#003f7d] animate-pulse" />
                Design in Progress
              </span>
            </div>
          </div>

          {/* Customer & Job Info Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Thumbnail Photo */}
            <div className="md:col-span-3">
              <div className="relative aspect-4/3 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shadow-2xs group">
                {/* Visual placeholder matching kitchen remodel photo in Page 1 */}
                <div
                  className="w-full h-full bg-cover bg-center transition-transform group-hover:scale-105 duration-300"
                  style={{
                    backgroundImage:
                      "url('https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80')",
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent flex items-end p-2.5">
                  <span className="text-[10px] font-semibold text-white uppercase tracking-wider">
                    Existing Kitchen Site
                  </span>
                </div>
              </div>
            </div>

            {/* Customer Details */}
            <div className="md:col-span-5 space-y-2 border-y md:border-y-0 md:border-r border-slate-100 py-3 md:py-0 md:pr-4">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Jennifer Smith</h3>
                <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
              </div>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  <a href="mailto:jennifer.smith@email.com" className="hover:text-[#003f7d] hover:underline">
                    jennifer.smith@email.com
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>(415) 555-0187</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>123 Oak Street, San Francisco, CA</span>
                </div>
              </div>
            </div>

            {/* Project Parameters */}
            <div className="md:col-span-4 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Project:</span>
                <span className="font-semibold text-slate-800">Kitchen Remodel</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Room:</span>
                <span className="font-semibold text-slate-800">Kitchen</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Status:</span>
                <span className="font-semibold text-[#003f7d]">Design In Progress</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500 font-medium">Last Updated:</span>
                <span className="text-slate-700">May 14, 2024 by Sarah Johnson</span>
              </div>
            </div>
          </div>

          {/* Primary Action Hero Banner matching Client PDF Page 1 */}
          <div
            onClick={onOpenStudio}
            className="group relative overflow-hidden bg-gradient-to-r from-[#003f7d] to-[#002f5e] hover:from-[#00356b] hover:to-[#002244] text-white p-6 rounded-xl shadow-md cursor-pointer transition-all duration-200 border border-[#002f5e]/20"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-white backdrop-blur-xs">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <h2 className="text-xl font-bold tracking-tight">Open Design Studio</h2>
                  <ArrowRight className="h-5 w-5 transform group-hover:translate-x-1.5 transition-transform" />
                </div>
                <p className="text-xs text-white/80">
                  Continue designing this kitchen project with 2D Floor Planning, 3D Rendering, and Elevation Views.
                </p>
              </div>

              <Button
                variant="secondary"
                className="bg-white text-[#003f7d] hover:bg-slate-100 font-bold text-xs px-5 shadow-xs h-9 shrink-0 gap-2 cursor-pointer"
              >
                Launch Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Quick Action Cards Grid matching Page 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              onClick={onOpenStudio}
              className="bg-white p-4 rounded-xl border border-slate-200 hover:border-[#003f7d] hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#003f7d] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <FileText className="h-4 w-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors">
                View Plans & Docs
              </h4>
              <p className="text-[11px] text-slate-500 mt-1">Floor plans, notes, and docs</p>
            </div>

            <div
              onClick={() => onOpenTab && onOpenTab("materials")}
              className="bg-white p-4 rounded-xl border border-slate-200 hover:border-[#003f7d] hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Sparkles className="h-4 w-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Mood Board
              </h4>
              <p className="text-[11px] text-slate-500 mt-1">View design inspiration & styles</p>
            </div>

            <div
              onClick={() => onOpenTab && onOpenTab("materials")}
              className="bg-white p-4 rounded-xl border border-slate-200 hover:border-[#003f7d] hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Package className="h-4 w-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                Product Selections
              </h4>
              <p className="text-[11px] text-slate-500 mt-1">12 items selected</p>
            </div>

            <div
              onClick={() => onOpenTab && onOpenTab("notes")}
              className="bg-white p-4 rounded-xl border border-slate-200 hover:border-[#003f7d] hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#003f7d] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <MessageSquare className="h-4 w-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors">
                Activity & Notes
              </h4>
              <p className="text-[11px] text-slate-500 mt-1">View project activity & field notes</p>
            </div>
          </div>

          {/* CRM Phase Info Callout matching Page 1 */}
          <div className="bg-blue-50/60 border border-blue-200/80 rounded-xl p-4 flex items-start gap-3">
            <Info className="h-4 w-4 text-[#003f7d] shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">Project Notice: </span>
              This project is currently in the design phase. Use Design Studio to collaborate with the customer and finalize selections.
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

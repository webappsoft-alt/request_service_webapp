"use client";

import React from "react";
import { Plus, LayoutGrid, FolderOpen, CookingPot, Bath, Sparkles } from "lucide-react";

interface SimpleWelcomeViewProps {
  onCreateFromScratch?: () => void;
  onSelectTemplates?: () => void;
  onSelectRecent?: () => void;
}

export const SimpleWelcomeView: React.FC<SimpleWelcomeViewProps> = ({
  onCreateFromScratch,
  onSelectTemplates,
  onSelectRecent,
}) => {
  return (
    <div className="h-full w-full bg-white flex flex-col items-center justify-center p-6 md:p-12 overflow-y-auto animate-in fade-in duration-200">
      <div className="max-w-2xl w-full mx-auto space-y-8 text-center">
        {/* Main Header */}
        <div className="space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#002f5e]/10 text-[#002f5e] mx-auto flex items-center justify-center shadow-2xs">
            <Sparkles className="h-7 w-7 text-[#002f5e] stroke-[1.8]" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome to Design Studio
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-normal leading-relaxed max-w-md mx-auto">
            Choose an option from the sidebar or click below to start planning your custom kitchen or bathroom floor plan.
          </p>
        </div>

        {/* 3 Quick Action Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          {/* Card 1: Create from Scratch */}
          <button
            type="button"
            onClick={onCreateFromScratch}
            className="p-5 rounded-2xl border-2 border-slate-200/90 hover:border-[#002f5e] hover:bg-blue-50/20 bg-white transition-all cursor-pointer group shadow-2xs flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#002f5e] group-hover:bg-[#002f5e] group-hover:text-white transition-colors flex items-center justify-center mb-3">
                <Plus className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#002f5e] transition-colors">
                Create from Scratch
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Set custom room width, length & ceiling height from a blank canvas.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-[#002f5e]">
              <span>Start Blank →</span>
            </div>
          </button>

          {/* Card 2: Room Templates */}
          <button
            type="button"
            onClick={onSelectTemplates}
            className="p-5 rounded-2xl border-2 border-slate-200/90 hover:border-[#002f5e] hover:bg-blue-50/20 bg-white transition-all cursor-pointer group shadow-2xs flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#002f5e] group-hover:bg-[#002f5e] group-hover:text-white transition-colors flex items-center justify-center mb-3">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#002f5e] transition-colors">
                Room Templates
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Browse pre-designed layouts with kitchen & bathroom cabinetry ready.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-[#002f5e]">
              <span>Browse Templates →</span>
            </div>
          </button>

          {/* Card 3: Recent Projects */}
          <button
            type="button"
            onClick={onSelectRecent}
            className="p-5 rounded-2xl border-2 border-slate-200/90 hover:border-[#002f5e] hover:bg-blue-50/20 bg-white transition-all cursor-pointer group shadow-2xs flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#002f5e] group-hover:bg-[#002f5e] group-hover:text-white transition-colors flex items-center justify-center mb-3">
                <FolderOpen className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#002f5e] transition-colors">
                Recent Projects
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Resume active client drafts and architectural specifications.
              </p>
            </div>
            <div className="mt-4 text-xs font-bold text-[#002f5e]">
              <span>View Drafts →</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

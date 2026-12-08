"use client";

import React, { useState } from "react";
import {
  Sparkles,
  LayoutGrid,
  Maximize2,
  Check,
  ArrowRight,
  ArrowLeft,
  X,
  Palette,
  CheckCircle2,
  CookingPot,
  Bath,
  Ruler,
  FolderPlus,
  SkipForward,
} from "lucide-react";
import { RoomTemplate, ROOM_TEMPLATES } from "@/modules/kitchen-rooms/types/templates";
import { MaterialPalette } from "@/modules/kitchen-rooms/types/design";

export interface NewProjectConfig {
  projectName: string;
  roomType: "kitchen" | "bathroom";
  dimensions: {
    widthInches: number;
    lengthInches: number;
    heightInches: number;
  };
  preferredColor?: {
    id: string;
    name: string;
    color: string;
    type: "paint" | "wood" | "metal";
  };
  preferredWallColor?: {
    id: string;
    name: string;
    color: string;
  };
  preferredFloor?: {
    id: string;
    name: string;
    color: string;
  };
  preferredCeiling?: {
    id: string;
    name: string;
    color: string;
  };
}

interface NewProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplyTemplate: (template: RoomTemplate, customProjectName?: string) => void;
  onCreateProject: (config: NewProjectConfig) => void;
  defaultProjectName?: string;
}

type WizardStep = "step1_name_choice" | "templates" | "dimensions" | "colors" | "summary";

const PRESET_CABINET_COLORS = [
  { id: "warm-white", name: "Warm White Shaker", color: "#F8F7F2", type: "paint" as const, desc: "Classic & Bright" },
  { id: "slate-gray", name: "Slate Gray Matte", color: "#64748B", type: "paint" as const, desc: "Modern & Sleek" },
  { id: "deep-navy", name: "Deep Navy Blue", color: "#003f7d", type: "paint" as const, desc: "Bold & Elegant" },
  { id: "warm-taupe", name: "Warm Taupe / Cashmere", color: "#D6CEBE", type: "paint" as const, desc: "Cozy & Neutral" },
  { id: "scandi-oak", name: "Scandinavian Oak", color: "#D8BA8E", type: "wood" as const, desc: "Natural Grain" },
  { id: "forest-sage", name: "Forest Sage Green", color: "#4A6B56", type: "paint" as const, desc: "Earthy Farmhouse" },
  { id: "matte-charcoal", name: "Matte Charcoal", color: "#2B2D2F", type: "paint" as const, desc: "Contemporary Luxe" },
];

const PRESET_WALL_COLORS = [
  { id: "pure-white", name: "Pure White", color: "#FFFFFF" },
  { id: "linen-gray", name: "Soft Linen Gray", color: "#F1F5F9" },
  { id: "warm-ivory", name: "Warm Ivory", color: "#FAF7F2" },
  { id: "greige-mist", name: "Modern Greige", color: "#E2E8F0" },
];

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  open,
  onOpenChange,
  onApplyTemplate,
  onCreateProject,
  defaultProjectName = "Smith Kitchen Remodel",
}) => {
  const [step, setStep] = useState<WizardStep>("step1_name_choice");
  const [projectName, setProjectName] = useState<string>(defaultProjectName);
  const [roomType, setRoomType] = useState<"kitchen" | "bathroom">("kitchen");
  const [templateCategory, setTemplateCategory] = useState<"all" | "kitchen" | "bathroom">("all");

  // Dimensions state in inches
  const [widthFeet, setWidthFeet] = useState<number>(14);
  const [widthInchesRemainder, setWidthInchesRemainder] = useState<number>(0);

  const [lengthFeet, setLengthFeet] = useState<number>(12);
  const [lengthInchesRemainder, setLengthInchesRemainder] = useState<number>(0);

  const [heightFeet, setHeightFeet] = useState<number>(9);
  const [heightInchesRemainder, setHeightInchesRemainder] = useState<number>(0);

  // Preferred color states
  const [selectedCabinetColor, setSelectedCabinetColor] = useState(PRESET_CABINET_COLORS[0]);
  const [selectedWallColor, setSelectedWallColor] = useState(PRESET_WALL_COLORS[1]);
  const [skippedColorPreferences, setSkippedColorPreferences] = useState<boolean>(false);

  // Compute calculated dimensions
  const totalWidthInches = Math.max(72, widthFeet * 12 + widthInchesRemainder);
  const totalLengthInches = Math.max(72, lengthFeet * 12 + lengthInchesRemainder);
  const totalHeightInches = Math.max(72, heightFeet * 12 + heightInchesRemainder);
  const floorAreaSqFt = Math.round((totalWidthInches * totalLengthInches) / 144);

  if (!open) return null;

  const handleClose = () => {
    onOpenChange(false);
    // Reset to step 1 on next open
    setTimeout(() => {
      setStep("step1_name_choice");
      setSkippedColorPreferences(false);
    }, 200);
  };

  const handleSelectTemplateAndLaunch = (template: RoomTemplate) => {
    onApplyTemplate(template, projectName.trim() || undefined);
    handleClose();
  };

  const handleConfirmCreateProject = () => {
    onCreateProject({
      projectName: projectName.trim() || "Custom Room Project",
      roomType,
      dimensions: {
        widthInches: totalWidthInches,
        lengthInches: totalLengthInches,
        heightInches: totalHeightInches,
      },
      preferredColor: skippedColorPreferences ? undefined : selectedCabinetColor,
      preferredWallColor: skippedColorPreferences ? undefined : selectedWallColor,
    });
    handleClose();
  };

  const filteredTemplates = ROOM_TEMPLATES.filter((t) => {
    if (templateCategory === "all") return true;
    return t.category === templateCategory;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 select-none">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={handleClose}
      />

      {/* Modal Dialog Card */}
      <div className="relative z-50 w-full max-w-2xl bg-white border border-slate-300 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        {/* Header Bar */}
        <div className="bg-[#002f5e] text-white px-6 py-4 flex items-center justify-between shrink-0 shadow-xs border-b border-[#002244]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-cyan-300 shrink-0">
              {step === "templates" ? (
                <LayoutGrid className="h-5 w-5" />
              ) : step === "dimensions" ? (
                <Ruler className="h-5 w-5" />
              ) : step === "colors" ? (
                <Palette className="h-5 w-5" />
              ) : step === "summary" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <FolderPlus className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                {step === "step1_name_choice" && "New Project Setup"}
                {step === "templates" && "Select Room Template"}
                {step === "dimensions" && "Set Room Dimensions"}
                {step === "colors" && "Palette & Finish Preferences"}
                {step === "summary" && "Confirm Project Details"}
              </h2>
              <p className="text-xs text-blue-100/80 font-normal">
                {step === "step1_name_choice" && "Step 1: Project name & starting path"}
                {step === "templates" && "Click any template to open directly on canvas"}
                {step === "dimensions" && "Step 2: Custom room width, length & ceiling height"}
                {step === "colors" && "Step 3: Default color preferences (optional & skippable)"}
                {step === "summary" && "Review your configuration and launch studio"}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* =========================================================================
              STEP 1: PROJECT NAME & CHOICE (USE TEMPLATE OR CREATE NEW)
              ========================================================================= */}
          {step === "step1_name_choice" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Field 1: Project Name */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 tracking-wide uppercase flex items-center justify-between">
                  <span>Project Name</span>
                  <span className="text-[11px] font-normal text-slate-400">Required</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g., Smith Kitchen Remodel, Master Bathroom Suite"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003f7d] focus:border-[#003f7d] transition-all bg-slate-50/50 hover:bg-white"
                  />
                </div>
              </div>

              {/* Room Category Toggle */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 tracking-wide uppercase">
                  Room Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRoomType("kitchen")}
                    className={`py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      roomType === "kitchen"
                        ? "border-[#003f7d] bg-[#003f7d]/10 text-[#003f7d] ring-1 ring-[#003f7d]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <CookingPot className="h-4 w-4" />
                    <span>Kitchen Design</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomType("bathroom")}
                    className={`py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      roomType === "bathroom"
                        ? "border-[#003f7d] bg-[#003f7d]/10 text-[#003f7d] ring-1 ring-[#003f7d]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <Bath className="h-4 w-4" />
                    <span>Bathroom Suite</span>
                  </button>
                </div>
              </div>

              {/* Choices: Use Template OR Create New */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  How would you like to start?
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Option A: Use Template */}
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateCategory(roomType);
                      setStep("templates");
                    }}
                    className="p-4 rounded-xl border-2 border-slate-200/90 bg-white hover:border-[#003f7d] hover:bg-[#f0f7ff]/40 text-left transition-all group cursor-pointer shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#003f7d] group-hover:bg-[#003f7d] group-hover:text-white flex items-center justify-center transition-colors">
                          <LayoutGrid className="h-5 w-5" />
                        </div>
                        <span className="text-[10px] font-bold text-[#003f7d] bg-blue-50 px-2 py-0.5 rounded-full">
                          Fast Start
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 group-hover:text-[#003f7d] transition-colors">
                        Use Template
                      </h3>
                      <p className="text-xs text-slate-500 font-normal mt-1 leading-relaxed">
                        Choose pre-designed kitchen or bathroom layouts with cabinets, appliances & openings ready to edit.
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-semibold text-[#003f7d]">
                      <span>Browse Templates</span>
                      <ArrowRight className="h-3.5 w-3.5 ml-1 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>

                  {/* Option B: Create New */}
                  <button
                    type="button"
                    onClick={() => setStep("dimensions")}
                    className="p-4 rounded-xl border-2 border-slate-200/90 bg-white hover:border-[#003f7d] hover:bg-[#f0f7ff]/40 text-left transition-all group cursor-pointer shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center transition-colors">
                          <Maximize2 className="h-5 w-5" />
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Custom Size
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 group-hover:text-[#003f7d] transition-colors">
                        Create New
                      </h3>
                      <p className="text-xs text-slate-500 font-normal mt-1 leading-relaxed">
                        Start from scratch by specifying room width, length, and ceiling height with custom color preferences.
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-semibold text-emerald-700 group-hover:text-[#003f7d]">
                      <span>Set Height & Width</span>
                      <ArrowRight className="h-3.5 w-3.5 ml-1 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              BRANCH A: TEMPLATES PICKER (DIRECT CANVAS LAUNCH)
              ========================================================================= */}
          {step === "templates" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("step1_name_choice")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003f7d] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Project Name</span>
                </button>

                {/* Filter tags */}
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTemplateCategory("all")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      templateCategory === "all" ? "bg-white text-slate-800 shadow-2xs" : "text-slate-500"
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateCategory("kitchen")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      templateCategory === "kitchen" ? "bg-white text-[#003f7d] shadow-2xs" : "text-slate-500"
                    }`}
                  >
                    Kitchens
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateCategory("bathroom")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      templateCategory === "bathroom" ? "bg-white text-[#003f7d] shadow-2xs" : "text-slate-500"
                    }`}
                  >
                    Bathrooms
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                {filteredTemplates.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => handleSelectTemplateAndLaunch(template)}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-[#003f7d] hover:shadow-md transition-all text-left group cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d] bg-[#eef3f9] px-2 py-0.5 rounded-md">
                          {template.category}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {Math.round(template.dimensions.widthInches / 12)}' × {Math.round(template.dimensions.lengthInches / 12)}'
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 group-hover:text-[#003f7d] transition-colors">
                        {template.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-normal mt-1 line-clamp-2 leading-relaxed">
                        {template.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#003f7d]">
                      <span>Open in Canvas</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              BRANCH B: STEP 2: ROOM DIMENSIONS (WIDTH, LENGTH & HEIGHT)
              ========================================================================= */}
          {step === "dimensions" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("step1_name_choice")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003f7d] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Starting Choice</span>
                </button>
                <span className="text-xs font-bold text-slate-400">Step 2 of 4</span>
              </div>

              {/* Real-time Dimension Preview Card */}
              <div className="bg-[#f0f7ff] border border-blue-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d]">
                    Configured Room Size
                  </div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {widthFeet}' {widthInchesRemainder}" W × {lengthFeet}' {lengthInchesRemainder}" L
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Ceiling: {heightFeet}' {heightInchesRemainder}" H • Area: ~{floorAreaSqFt} sq ft ({totalWidthInches}" × {totalLengthInches}")
                  </div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-white border border-blue-200 flex items-center justify-center text-[#003f7d] shadow-2xs font-bold text-xs">
                  {floorAreaSqFt} <span className="text-[9px] font-normal text-slate-500 ml-0.5">sqft</span>
                </div>
              </div>

              {/* 1. ROOM WIDTH */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Room Width (Left to Right)
                  </label>
                  <span className="text-xs font-semibold text-[#003f7d]">
                    {totalWidthInches} inches total
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-500 mb-1 block">Feet</label>
                    <input
                      type="number"
                      min="6"
                      max="60"
                      value={widthFeet}
                      onChange={(e) => setWidthFeet(Math.max(6, parseInt(e.target.value) || 6))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003f7d]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 mb-1 block">Inches</label>
                    <input
                      type="number"
                      min="0"
                      max="11"
                      value={widthInchesRemainder}
                      onChange={(e) => setWidthInchesRemainder(Math.max(0, Math.min(11, parseInt(e.target.value) || 0)))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003f7d]"
                    />
                  </div>
                </div>
                {/* Presets */}
                <div className="flex gap-2 pt-1">
                  {[10, 12, 14, 16, 18].map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => {
                        setWidthFeet(ft);
                        setWidthInchesRemainder(0);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-all cursor-pointer ${
                        widthFeet === ft && widthInchesRemainder === 0
                          ? "bg-[#003f7d] text-white border-[#003f7d]"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      {ft} ft
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. ROOM LENGTH / DEPTH */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Room Length / Depth (Top to Bottom)
                  </label>
                  <span className="text-xs font-semibold text-[#003f7d]">
                    {totalLengthInches} inches total
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-500 mb-1 block">Feet</label>
                    <input
                      type="number"
                      min="6"
                      max="60"
                      value={lengthFeet}
                      onChange={(e) => setLengthFeet(Math.max(6, parseInt(e.target.value) || 6))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003f7d]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 mb-1 block">Inches</label>
                    <input
                      type="number"
                      min="0"
                      max="11"
                      value={lengthInchesRemainder}
                      onChange={(e) => setLengthInchesRemainder(Math.max(0, Math.min(11, parseInt(e.target.value) || 0)))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003f7d]"
                    />
                  </div>
                </div>
                {/* Presets */}
                <div className="flex gap-2 pt-1">
                  {[10, 12, 14, 16, 20].map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => {
                        setLengthFeet(ft);
                        setLengthInchesRemainder(0);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-all cursor-pointer ${
                        lengthFeet === ft && lengthInchesRemainder === 0
                          ? "bg-[#003f7d] text-white border-[#003f7d]"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      {ft} ft
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. CEILING HEIGHT */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Ceiling Height
                  </label>
                  <span className="text-xs font-semibold text-[#003f7d]">
                    {totalHeightInches} inches total
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { ft: 8, label: "8' 0\" Standard (96\")" },
                    { ft: 9, label: "9' 0\" High (108\")" },
                    { ft: 10, label: "10' 0\" Grand (120\")" },
                  ].map((preset) => (
                    <button
                      key={preset.ft}
                      type="button"
                      onClick={() => {
                        setHeightFeet(preset.ft);
                        setHeightInchesRemainder(0);
                      }}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all cursor-pointer text-center ${
                        heightFeet === preset.ft && heightInchesRemainder === 0
                          ? "bg-[#003f7d] text-white border-[#003f7d] shadow-2xs"
                          : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              BRANCH B: STEP 3: PREFERENCE COLORS (SKIPPABLE)
              ========================================================================= */}
          {step === "colors" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("dimensions")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003f7d] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Dimensions</span>
                </button>
                <span className="text-xs font-bold text-slate-400">Step 3 of 4</span>
              </div>

              {/* Notice that this step is skippable */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>
                    Choose a preferred color for your default cabinetry and room walls. You can skip this step anytime.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSkippedColorPreferences(true);
                    setStep("summary");
                  }}
                  className="shrink-0 font-bold text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Skip</span>
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Cabinet Finish Swatches */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Preferred Cabinetry Finish
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {PRESET_CABINET_COLORS.map((swatch) => {
                    const isSelected = selectedCabinetColor.id === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => setSelectedCabinetColor(swatch)}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#003f7d] bg-[#f0f7ff] shadow-2xs ring-1 ring-[#003f7d]"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-lg shrink-0 border border-black/15 shadow-xs flex items-center justify-center"
                          style={{ backgroundColor: swatch.color }}
                        >
                          {isSelected && (
                            <Check
                              className={`h-4 w-4 ${
                                swatch.id === "warm-white" || swatch.id === "scandi-oak"
                                  ? "text-slate-900"
                                  : "text-white"
                              }`}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-800 truncate">
                            {swatch.name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-normal truncate">
                            {swatch.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wall Paint Swatches */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Preferred Wall Color
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRESET_WALL_COLORS.map((wall) => {
                    const isSelected = selectedWallColor.id === wall.id;
                    return (
                      <button
                        key={wall.id}
                        type="button"
                        onClick={() => setSelectedWallColor(wall)}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#003f7d] bg-[#f0f7ff] shadow-2xs ring-1 ring-[#003f7d]"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div
                          className="w-6 h-6 rounded-md shrink-0 border border-slate-300 shadow-2xs"
                          style={{ backgroundColor: wall.color }}
                        />
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {wall.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              BRANCH B: STEP 4: DATA SUMMARY & DIRECT CANVAS LAUNCH
              ========================================================================= */}
          {step === "summary" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("colors")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003f7d] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Colors</span>
                </button>
                <span className="text-xs font-bold text-slate-400">Step 4 of 4: Review</span>
              </div>

              <div className="text-xs text-slate-500 font-normal">
                Here is the configuration you selected in the previous steps. Click{" "}
                <strong className="text-slate-800">Create Project & Open Canvas</strong> to start designing!
              </div>

              {/* Summary Overview Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                {/* 1. Project Info */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Project Name
                    </span>
                    <span className="text-base font-bold text-slate-900">
                      {projectName.trim() || "Custom Room Project"}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#003f7d] bg-[#eef3f9] px-3 py-1 rounded-full uppercase tracking-wider">
                    {roomType === "kitchen" ? "Kitchen" : "Bathroom"}
                  </span>
                </div>

                {/* 2. Room Dimensions */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Width (X-Axis)
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      {widthFeet}' {widthInchesRemainder}" ({totalWidthInches}")
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Length / Depth (Y-Axis)
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      {lengthFeet}' {lengthInchesRemainder}" ({totalLengthInches}")
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Ceiling Height
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      {heightFeet}' {heightInchesRemainder}" ({totalHeightInches}")
                    </span>
                  </div>
                </div>

                {/* 3. Area and Materials */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Room Area
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      ~{floorAreaSqFt} sq ft total
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Default Cabinet Finish
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <div
                        className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                        style={{
                          backgroundColor: skippedColorPreferences
                            ? "#F8F7F2"
                            : selectedCabinetColor.color,
                        }}
                      />
                      <span className="text-xs font-semibold text-slate-800">
                        {skippedColorPreferences ? "Default White Shaker" : selectedCabinetColor.name}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0">
          {step === "step1_name_choice" ? (
            <button
              type="button"
              onClick={handleClose}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          ) : step === "templates" ? (
            <button
              type="button"
              onClick={() => setStep("step1_name_choice")}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              Back
            </button>
          ) : step === "dimensions" ? (
            <>
              <button
                type="button"
                onClick={() => setStep("step1_name_choice")}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep("colors")}
                className="px-5 py-2.5 rounded-xl bg-[#003f7d] hover:bg-[#003264] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>Continue to Colors</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : step === "colors" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setSkippedColorPreferences(true);
                  setStep("summary");
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Skip Colors
              </button>
              <button
                type="button"
                onClick={() => {
                  setSkippedColorPreferences(false);
                  setStep("summary");
                }}
                className="px-5 py-2.5 rounded-xl bg-[#003f7d] hover:bg-[#003264] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>Review Summary</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep("colors")}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                Back to Edit
              </button>
              <button
                type="button"
                onClick={handleConfirmCreateProject}
                className="px-6 py-2.5 rounded-xl bg-[#003f7d] hover:bg-[#003264] text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <span>Create Project & Open Canvas</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

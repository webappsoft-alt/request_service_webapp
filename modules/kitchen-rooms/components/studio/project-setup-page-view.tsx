"use client";

import React, { useState } from "react";
import {
  X,
  CookingPot,
  Bath,
  Box,
  Ruler,
  Check,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  LayoutGrid,
  Maximize2,
  Sparkles,
  Loader2,
  Layers,
  Palette,
} from "lucide-react";
import { NewProjectConfig } from "@/modules/kitchen-rooms/components/studio/new-project-modal";
import { ROOM_TEMPLATES, RoomTemplate } from "@/modules/kitchen-rooms/types/templates";
import { TemplateBlueprint } from "@/modules/kitchen-rooms/components/studio/template-preview-blueprint";

interface ProjectSetupPageViewProps {
  onCreateProject: (config: NewProjectConfig) => void;
  onApplyTemplate?: (template: RoomTemplate, customProjectName?: string) => void;
  onSelectTemplates?: () => void;
  onClose?: () => void;
  defaultProjectName?: string;
  defaultRoomType?: "kitchen" | "bathroom";
}

export interface SurfaceDesignOption {
  id: string;
  name: string;
  type: string;
  color: string;
  desc: string;
  style: React.CSSProperties;
}

// Floor Design Options (Architectural Textures)
const FLOOR_OPTIONS: SurfaceDesignOption[] = [
  {
    id: "natural-oak",
    name: "Natural Oak Plank",
    type: "Hardwood",
    color: "#D8BA8E",
    desc: "Warm natural grain planks",
    style: {
      backgroundColor: "#d4a373",
      backgroundImage: `repeating-linear-gradient(90deg, #d4a373 0px, #d4a373 34px, #a87445 35px, #a87445 36px), linear-gradient(to bottom, rgba(255,255,255,0.2) 0%, rgba(0,0,0,0.12) 100%)`,
      backgroundSize: "36px 100%, 100% 100%",
    },
  },
  {
    id: "herringbone-parquet",
    name: "Herringbone Parquet",
    type: "Parquet",
    color: "#C59B6D",
    desc: "Classic zig-zag wood parquet",
    style: {
      backgroundColor: "#b88958",
      backgroundImage: `linear-gradient(135deg, rgba(0,0,0,0.15) 25%, transparent 25%), linear-gradient(225deg, rgba(0,0,0,0.15) 25%, transparent 25%), linear-gradient(45deg, rgba(0,0,0,0.15) 25%, transparent 25%), linear-gradient(315deg, rgba(0,0,0,0.15) 25%, #9e7042 25%)`,
      backgroundPosition: "10px 0, 10px 0, 0 0, 0 0",
      backgroundSize: "20px 20px",
    },
  },
  {
    id: "calacatta-marble",
    name: "Calacatta Italian Marble",
    type: "Natural Stone",
    color: "#F0EFEB",
    desc: "Polished stone with soft veining",
    style: {
      backgroundColor: "#f6f5f1",
      backgroundImage: `radial-gradient(circle at 35% 30%, rgba(185,165,135,0.4) 0%, transparent 45%), radial-gradient(circle at 75% 70%, rgba(150,150,150,0.3) 0%, transparent 40%), linear-gradient(125deg, #ffffff 0%, #f0ede5 60%, #e6dfd2 100%)`,
    },
  },
  {
    id: "modern-tile",
    name: "Porcelain Tile Grid",
    type: "Ceramic",
    color: "#B8C1CC",
    desc: "Large minimalist tiles with grout",
    style: {
      backgroundColor: "#bcc4cd",
      backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.2) 1.5px, transparent 1.5px), linear-gradient(to bottom, rgba(0,0,0,0.2) 1.5px, transparent 1.5px)`,
      backgroundSize: "28px 28px",
    },
  },
  {
    id: "slate-charcoal",
    name: "Charcoal Cleft Slate",
    type: "Cleft Slate",
    color: "#3B424D",
    desc: "Textured contemporary cleft stone",
    style: {
      backgroundColor: "#2e343d",
      backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0.07) 25%, transparent 25%), linear-gradient(225deg, rgba(255,255,255,0.07) 25%, transparent 25%), linear-gradient(45deg, #252a32 50%, #363e49 50%)`,
      backgroundSize: "18px 18px",
    },
  },
  {
    id: "smoked-walnut",
    name: "Smoked Dark Walnut",
    type: "Hardwood",
    color: "#4A3525",
    desc: "Deep rich luxury wood grain",
    style: {
      backgroundColor: "#3e291b",
      backgroundImage: `repeating-linear-gradient(90deg, #3e291b 0px, #3e291b 32px, #24160d 33px, #24160d 34px), linear-gradient(to bottom, rgba(255,255,255,0.12) 0%, rgba(0,0,0,0.22) 100%)`,
      backgroundSize: "34px 100%, 100% 100%",
    },
  },
];

// Ceiling Design Options (Architectural Finishes)
const CEILING_OPTIONS: SurfaceDesignOption[] = [
  {
    id: "smooth-white",
    name: "Smooth Matte Plaster",
    type: "Plaster",
    color: "#FFFFFF",
    desc: "Clean modern flat seamless ceiling",
    style: {
      backgroundColor: "#ffffff",
      backgroundImage: `linear-gradient(180deg, #ffffff 0%, #f1f4f8 100%)`,
    },
  },
  {
    id: "coffered-beams",
    name: "Recessed Coffered Beams",
    type: "Architectural Grid",
    color: "#F5F5F3",
    desc: "Architectural grid recessed beams",
    style: {
      backgroundColor: "#f5f6f8",
      backgroundImage: `linear-gradient(to right, #cbd5e1 3px, transparent 3px), linear-gradient(to bottom, #cbd5e1 3px, transparent 3px), linear-gradient(135deg, #ffffff 0%, #e2e8f0 100%)`,
      backgroundSize: "32px 32px, 32px 32px, 100% 100%",
    },
  },
  {
    id: "acoustic-wood-slats",
    name: "Acoustic Oak Slats",
    type: "Wood Slats",
    color: "#E0CCA8",
    desc: "Linear acoustic slats on dark felt",
    style: {
      backgroundColor: "#18181b",
      backgroundImage: `repeating-linear-gradient(90deg, #d8b080 0px, #d8b080 10px, #18181b 10px, #18181b 14px)`,
      backgroundSize: "14px 100%",
    },
  },
  {
    id: "wood-shiplap",
    name: "White Wood Shiplap",
    type: "Wood Planks",
    color: "#FAF8F5",
    desc: "Coastal groove ceiling planks",
    style: {
      backgroundColor: "#f8fafc",
      backgroundImage: `repeating-linear-gradient(180deg, #ffffff 0px, #ffffff 18px, #cbd5e1 19px, #e2e8f0 20px)`,
      backgroundSize: "100% 20px",
    },
  },
  {
    id: "concrete-loft",
    name: "Exposed Loft Concrete",
    type: "Raw Concrete",
    color: "#B2B8BE",
    desc: "Modern industrial loft surface",
    style: {
      backgroundColor: "#a0a9b3",
      backgroundImage: `radial-gradient(circle at 40% 40%, rgba(255,255,255,0.25) 0%, transparent 50%), linear-gradient(135deg, #94a3b8 0%, #cbd5e1 50%, #8392a5 100%)`,
    },
  },
];

// Wall Design Options (Architectural Wall Surfaces)
const WALL_OPTIONS: SurfaceDesignOption[] = [
  {
    id: "pure-white",
    name: "Pure White Matte",
    type: "Plaster Paint",
    color: "#FFFFFF",
    desc: "Bright modern seamless drywall",
    style: {
      backgroundColor: "#ffffff",
      backgroundImage: `linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)`,
    },
  },
  {
    id: "wainscoting-molding",
    name: "Classic Wainscoting",
    type: "Panel Molding",
    color: "#FAF7F2",
    desc: "Architectural wall panel frames",
    style: {
      backgroundColor: "#f8fafc",
      backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.08) 2px, transparent 2px), linear-gradient(to bottom, rgba(0,0,0,0.08) 2px, transparent 2px), linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%)`,
      backgroundSize: "34px 42px, 34px 42px, 100% 100%",
    },
  },
  {
    id: "subway-tile",
    name: "White Subway Tile",
    type: "Ceramic Tile",
    color: "#F1F5F9",
    desc: "Beveled brick-bond subway tiles",
    style: {
      backgroundColor: "#f8fafc",
      backgroundImage: `repeating-linear-gradient(0deg, #cbd5e1 0px, #cbd5e1 1.5px, transparent 1.5px, transparent 16px), repeating-linear-gradient(90deg, #cbd5e1 0px, #cbd5e1 1.5px, transparent 1.5px, transparent 32px)`,
      backgroundSize: "32px 16px",
    },
  },
  {
    id: "vertical-slat-wall",
    name: "Vertical Oak Slat Wall",
    type: "Wood Slats",
    color: "#D8BA8E",
    desc: "Scandi acoustic slat accent",
    style: {
      backgroundColor: "#0f172a",
      backgroundImage: `repeating-linear-gradient(90deg, #c59b6d 0px, #c59b6d 8px, #0f172a 8px, #0f172a 12px)`,
      backgroundSize: "12px 100%",
    },
  },
  {
    id: "linen-stucco",
    name: "Textured Linen Greige",
    type: "Tactile Stucco",
    color: "#E2E8F0",
    desc: "Subtle tactile weave plaster",
    style: {
      backgroundColor: "#e2e8f0",
      backgroundImage: `linear-gradient(45deg, rgba(0,0,0,0.04) 25%, transparent 25%), linear-gradient(-45deg, rgba(0,0,0,0.04) 25%, transparent 25%), linear-gradient(180deg, #eceff3 0%, #dfe4ea 100%)`,
      backgroundSize: "8px 8px, 8px 8px, 100% 100%",
    },
  },
  {
    id: "navy-accent",
    name: "Deep Navy Architectural",
    type: "Accent Paint",
    color: "#002f5e",
    desc: "Dramatic deep navy statement wall",
    style: {
      backgroundColor: "#002f5e",
      backgroundImage: `linear-gradient(180deg, #0a3a6e 0%, #001f40 100%)`,
    },
  },
];

export const ProjectSetupPageView: React.FC<ProjectSetupPageViewProps> = ({
  onCreateProject,
  onApplyTemplate,
  onClose,
  defaultProjectName = "",
  defaultRoomType = "kitchen",
}) => {
  // Navigation Steps:
  // 1: Name input
  // 2: Starting choice ("scratch" vs "template")
  // 3A: If template -> Template browser
  // 3B: If scratch -> Dimensions (Width, Length, Height)
  // 4B: If scratch -> Color preferences (Floor, Ceiling, Walls)
  // 5B: If scratch -> Review summary & Launch
  const [step, setStep] = useState<1 | 2 | "templates" | "dimensions" | "colors" | "summary">(1);

  // Form State
  const [projectName, setProjectName] = useState<string>(defaultProjectName);
  const [roomType, setRoomType] = useState<"kitchen" | "bathroom">(defaultRoomType || "kitchen");
  const [startMethod, setStartMethod] = useState<"scratch" | "template">("scratch");
  const [templateCategory, setTemplateCategory] = useState<"all" | "kitchen" | "bathroom">("all");

  // Loading state in continue button
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Scratch dimensions (supports decimals, e.g. 14.5 ft)
  const [widthFeet, setWidthFeet] = useState<string>("14");
  const [lengthFeet, setLengthFeet] = useState<string>("12");
  const [heightFeet, setHeightFeet] = useState<string>("9");

  // Color & design preferences
  const [selectedFloor, setSelectedFloor] = useState(FLOOR_OPTIONS[0]);
  const [selectedCeiling, setSelectedCeiling] = useState(CEILING_OPTIONS[0]);
  const [selectedWall, setSelectedWall] = useState(WALL_OPTIONS[1]);

  const numericWidthFeet = parseFloat(widthFeet) || 0;
  const numericLengthFeet = parseFloat(lengthFeet) || 0;
  const numericHeightFeet = parseFloat(heightFeet) || 0;

  const totalWidthInches = Math.round(Math.max(72, numericWidthFeet * 12));
  const totalLengthInches = Math.round(Math.max(72, numericLengthFeet * 12));
  const totalHeightInches = Math.round(Math.max(72, numericHeightFeet * 12));
  const floorAreaSqFt = Math.round((totalWidthInches * totalLengthInches) / 144);

  // Step 1 Continue with Validation (at least 3 characters) & Loading Animation
  const handleStep1Continue = () => {
    if (projectName.trim().length < 3) return;

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setStep(2);
    }, 450);
  };

  // Step 2 Continue
  const handleStep2Continue = () => {
    if (startMethod === "template") {
      setTemplateCategory(roomType);
      setStep("templates");
    } else {
      setStep("dimensions");
    }
  };

  // Handle template selection
  const handleSelectTemplate = (tmpl: RoomTemplate) => {
    if (onApplyTemplate) {
      onApplyTemplate(tmpl, projectName.trim() || undefined);
    }
  };

  // Final project creation from scratch
  const handleFinalCreateProject = () => {
    onCreateProject({
      projectName: projectName.trim() || "New Room Project",
      roomType: roomType,
      dimensions: {
        widthInches: totalWidthInches,
        lengthInches: totalLengthInches,
        heightInches: totalHeightInches,
      },
      preferredWallColor: {
        id: selectedWall.id,
        name: selectedWall.name,
        color: selectedWall.color,
      },
      preferredFloor: {
        id: selectedFloor.id,
        name: selectedFloor.name,
        color: selectedFloor.color,
      },
      preferredCeiling: {
        id: selectedCeiling.id,
        name: selectedCeiling.name,
        color: selectedCeiling.color,
      },
    });
  };

  const filteredTemplates = ROOM_TEMPLATES.filter((t) => {
    if (templateCategory === "all") return true;
    return t.category === templateCategory;
  });

  return (
    <div className="h-full w-full bg-white text-slate-900 flex flex-col overflow-hidden relative select-none animate-in fade-in duration-200">
      
      {/* Top Header Row with enlarged Cross Icon & Title */}
      <div className="flex items-center gap-3 px-4 sm:px-8 xl:px-14 pt-4 sm:pt-8 z-20 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="text-slate-600 hover:text-slate-900 transition-colors cursor-pointer p-1.5 -ml-1.5 rounded-xl hover:bg-slate-100"
          title="Cancel"
        >
          <X className="h-7 w-7 stroke-[2.2]" />
        </button>
        <span className="text-xl sm:text-2xl font-semibold text-slate-800 tracking-tight">
          Create a project
        </span>
      </div>

      {/* Main Container: Left Form + Right Studio 3D Cards */}
      <div className="flex-1 flex flex-col 2xl:flex-row items-center justify-between px-4 sm:px-8 xl:px-24 py-4 sm:py-8 z-10 overflow-y-auto">
        
        {/* Left Side: Dynamic Form Pages */}
        <div
          className={`w-full my-auto py-4 transition-all duration-300 ${
            step === 2 || step === "templates"
              ? "lg:max-w-2xl xl:max-w-[740px]"
              : "lg:max-w-xl"
          }`}
        >

          {/* =========================================================================
              PHASE 1: PROJECT NAME (with >= 3 chars validation & button loading)
              ========================================================================= */}
          {step === 1 && (
            <div className="space-y-8 animate-in fade-in duration-150">
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-slate-900 tracking-tight leading-[1.2]">
                Let's start with a name for<br />
                your project
              </h1>

              <div className="space-y-4 pt-2">
                <div>
                  <input
                    type="text"
                    autoFocus
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && projectName.trim().length >= 3 && !isLoading) {
                        handleStep1Continue();
                      }
                    }}
                    placeholder="Enter your project name"
                    className="w-full bg-transparent border-0 border-b-2 border-slate-300 focus:border-[#005bb5] focus:outline-hidden pb-3 text-2xl sm:text-3xl text-slate-900 placeholder:text-slate-400 font-normal transition-colors"
                  />
                  {projectName.length > 0 && projectName.trim().length < 3 && (
                    <p className="text-xs text-rose-500 font-medium mt-2">
                      Please enter at least 3 characters.
                    </p>
                  )}
                </div>

                {/* Room Category Selection */}
                <div className="pt-2 space-y-2">
                  <label className="text-xs font-bold text-slate-700 tracking-wide uppercase">
                    Room Type
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setRoomType("kitchen")}
                      className={`py-3 px-2 sm:px-4 rounded-xl border-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 sm:gap-2.5 transition-all cursor-pointer ${
                        roomType === "kitchen"
                          ? "border-[#005bb5] bg-blue-50/70 text-[#005bb5] shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <CookingPot className="h-4 w-4" />
                      <span>Kitchen Design</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomType("bathroom")}
                      className={`py-3 px-2 sm:px-4 rounded-xl border-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 sm:gap-2.5 transition-all cursor-pointer ${
                        roomType === "bathroom"
                          ? "border-[#005bb5] bg-blue-50/70 text-[#005bb5] shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Bath className="h-4 w-4" />
                      <span>Bathroom Suite</span>
                    </button>
                  </div>
                </div>

                {/* Continue Button directly under the field, aligned to the right */}
                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    disabled={projectName.trim().length < 3 || isLoading}
                    onClick={handleStep1Continue}
                    className={`min-w-[130px] px-9 py-2.5 rounded-full text-sm font-semibold transition-all shadow-md flex items-center justify-center gap-2 ${
                      projectName.trim().length >= 3 && !isLoading
                        ? "bg-[#005bb5] hover:bg-[#004a94] text-white shadow-[#005bb5]/25 cursor-pointer"
                        : "bg-[#8cb5db] text-white/90 cursor-not-allowed shadow-none"
                    }`}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                        <span>Continuing...</span>
                      </>
                    ) : (
                      <span>Continue</span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              PHASE 2: CHOOSE "CREATE FROM SCRATCH" OR "USE A TEMPLATE"
              ========================================================================= */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  How would you like to start?
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  Start from a blank custom size canvas or choose an architect-verified starter layout.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 px-1 pb-1">
                {/* Option 1: Create from Scratch */}
                <div
                  onClick={() => setStartMethod("scratch")}
                  className={`p-6 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between group relative ${
                    startMethod === "scratch"
                      ? "border-[#005bb5] bg-gradient-to-b from-blue-50/70 via-white to-white ring-4 ring-[#005bb5]/15 shadow-xl shadow-[#005bb5]/10 -translate-y-0.5"
                      : "border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-md hover:bg-slate-50/40"
                  }`}
                >
                  <div>
                    {/* Header: Icon & Selection indicator */}
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                          startMethod === "scratch"
                            ? "bg-gradient-to-br from-[#005bb5] to-[#003870] text-white shadow-md shadow-[#005bb5]/25"
                            : "bg-blue-50 text-[#005bb5] group-hover:bg-blue-100/70"
                        }`}
                      >
                        <Ruler className="h-6 w-6 stroke-[2.2]" />
                      </div>

                      {startMethod === "scratch" ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#005bb5] text-white text-[11px] font-bold shadow-xs">
                          <Check className="h-3.5 w-3.5 stroke-[3]" /> Selected
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full border-2 border-slate-300 group-hover:border-[#005bb5] transition-colors" />
                      )}
                    </div>

                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#005bb5] transition-colors">
                        Create from Scratch
                      </h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#005bb5] bg-blue-50 px-2 py-0.5 rounded-md">
                        Custom
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Build your exact room dimensions with custom ceiling heights, architectural flooring, and surface materials.
                    </p>

                    {/* Feature perks */}
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#005bb5] shrink-0" />
                        <span>Exact room width, length & height</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#005bb5] shrink-0" />
                        <span>Hardwood, marble & tile finishes</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#005bb5] shrink-0" />
                        <span>Blank 2D/3D studio canvas</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#005bb5]">
                    <span>Configure room dimensions</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>

                {/* Option 2: Use Template */}
                <div
                  onClick={() => setStartMethod("template")}
                  className={`p-6 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between group relative ${
                    startMethod === "template"
                      ? "border-[#005bb5] bg-gradient-to-b from-indigo-50/70 via-white to-white ring-4 ring-[#005bb5]/15 shadow-xl shadow-[#005bb5]/10 -translate-y-0.5"
                      : "border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-md hover:bg-slate-50/40"
                  }`}
                >
                  <div>
                    {/* Header: Icon & Selection indicator */}
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                          startMethod === "template"
                            ? "bg-gradient-to-br from-indigo-600 to-blue-700 text-white shadow-md shadow-indigo-600/25"
                            : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100/70"
                        }`}
                      >
                        <LayoutGrid className="h-6 w-6 stroke-[2.2]" />
                      </div>

                      {startMethod === "template" ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#005bb5] text-white text-[11px] font-bold shadow-xs">
                          <Check className="h-3.5 w-3.5 stroke-[3]" /> Selected
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full border-2 border-slate-300 group-hover:border-[#005bb5] transition-colors" />
                      )}
                    </div>

                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#005bb5] transition-colors">
                        Use a Template
                      </h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                        Pre-built
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Start from curated kitchen & bathroom architectural layouts with cabinets, islands, appliances, and decor ready.
                    </p>

                    {/* Feature perks */}
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span>Pre-designed kitchen & bath layouts</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span>Pre-placed cabinetry, islands & sinks</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span>Instant 1-click launch into 3D view</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#005bb5]">
                    <span>Browse designer layouts</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={handleStep2Continue}
                  className="px-8 py-2.5 rounded-full bg-[#005bb5] hover:bg-[#004a94] text-white text-xs font-semibold shadow-md shadow-[#005bb5]/20 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =========================================================================
              PHASE 3A: TEMPLATES LIST (If user chose "Use a Template")
              ========================================================================= */}
          {step === "templates" && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Select a Starter Template
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click any design layout to initialize your studio canvas in 2D & 3D.
                  </p>
                </div>

                {/* Filter tags with count badges */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0 self-start sm:self-auto">
                  {(
                    [
                      { id: "all", label: "All", count: ROOM_TEMPLATES.length },
                      { id: "kitchen", label: "Kitchen", count: ROOM_TEMPLATES.filter((t) => t.category === "kitchen").length },
                      { id: "bathroom", label: "Bathroom", count: ROOM_TEMPLATES.filter((t) => t.category === "bathroom").length },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTemplateCategory(cat.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        templateCategory === cat.id
                          ? "bg-[#005bb5] text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          templateCategory === cat.id
                            ? "bg-white/20 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {cat.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Templates Grid with CAD Blueprint Schematics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pt-3 px-1.5 pb-4">
                {filteredTemplates.map((template) => {
                  const widthFt = Math.round(template.dimensions.widthInches / 12);
                  const lengthFt = Math.round(template.dimensions.lengthInches / 12);
                  const sqFt = Math.round(
                    (template.dimensions.widthInches * template.dimensions.lengthInches) / 144
                  );

                  return (
                    <div
                      key={template.id}
                      onClick={() => handleSelectTemplate(template)}
                      className="rounded-2xl border-2 border-slate-200/90 bg-white hover:border-[#005bb5] hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 overflow-hidden text-left group cursor-pointer flex flex-col justify-between"
                    >
                      {/* Top: Architectural Layout Preview (Clean Light Canvas, Edge-to-edge) */}
                      <div className="w-full h-32 bg-slate-50/60 border-b border-slate-100 relative overflow-hidden flex items-center justify-center">
                        <TemplateBlueprint
                          templateId={template.id}
                          category={template.category}
                          borderless
                          className="w-full h-full"
                        />
                      </div>

                      {/* Middle: Content & Specs */}
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          {/* Category Badge & Dimensions */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                template.category === "kitchen"
                                  ? "text-amber-800 bg-amber-50 border border-amber-200/70"
                                  : "text-teal-800 bg-teal-50 border border-teal-200/70"
                              }`}
                            >
                              {template.category === "kitchen" ? (
                                <CookingPot className="h-3 w-3" />
                              ) : (
                                <Bath className="h-3 w-3" />
                              )}
                              <span>{template.category}</span>
                            </span>

                            <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                              {widthFt}' × {lengthFt}' · {sqFt} sq ft
                            </span>
                          </div>

                          {/* Template Name */}
                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#005bb5] transition-colors leading-snug">
                            {template.name}
                          </h4>

                          {/* Short Description */}
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {template.description}
                          </p>
                        </div>

                        {/* Finish & Fixture Specs */}
                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/10 shadow-2xs shrink-0"
                              style={{ backgroundColor: template.materials.cabinetFinish.color }}
                            />
                            <span className="truncate max-w-[110px]">{template.materials.cabinetFinish.name}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                            <Layers className="h-3 w-3 text-slate-400" />
                            <span>{template.objects.length} items</span>
                          </span>
                        </div>
                      </div>

                      {/* Footer CTA */}
                      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#005bb5] group-hover:bg-blue-50/70 transition-colors">
                        <span>Use this template</span>
                        <div className="w-6 h-6 rounded-full bg-white shadow-2xs border border-slate-200/80 flex items-center justify-center text-[#005bb5] group-hover:bg-[#005bb5] group-hover:text-white group-hover:border-[#005bb5] transition-all">
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Back to Step 2 */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Options</span>
                </button>
              </div>
            </div>
          )}

          {/* =========================================================================
              PHASE 3B: DIMENSIONS (If user chose "Create from Scratch")
              ========================================================================= */}
          {step === "dimensions" && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Room Dimensions
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Specify width, height, and ceiling height for{" "}
                  <strong className="text-slate-800 font-semibold">{projectName}</strong>.
                </p>
              </div>

              <div className="space-y-4">
                {/* Row 1: Width & Height */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Width */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                      Width
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={widthFeet}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) {
                            setWidthFeet(val);
                          }
                        }}
                        placeholder="14"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#005bb5]"
                      />
                      <span className="absolute right-3.5 top-2.5 text-xs font-medium text-slate-400">ft</span>
                    </div>
                  </div>

                  {/* Height */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                      Height
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={lengthFeet}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) {
                            setLengthFeet(val);
                          }
                        }}
                        placeholder="12"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#005bb5]"
                      />
                      <span className="absolute right-3.5 top-2.5 text-xs font-medium text-slate-400">ft</span>
                    </div>
                  </div>
                </div>

                {/* Row 2: Ceiling Height */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Ceiling Height
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={heightFeet}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) {
                          setHeightFeet(val);
                        }
                      }}
                      placeholder="9"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#005bb5]"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs font-medium text-slate-400">ft</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStep("colors")}
                  className="px-8 py-2.5 rounded-full bg-[#005bb5] hover:bg-[#004a94] text-white text-xs font-semibold shadow-md shadow-[#005bb5]/20 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =========================================================================
              PHASE 4B: SURFACE & MATERIAL DESIGNS (Floor, Ceiling, Walls)
              ========================================================================= */}
          {step === "colors" && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Surface & Material Designs
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Choose architectural textures and finishes for your floor, ceiling, and wall surfaces.
                </p>
              </div>

              {/* Scrollable Container flowing vertically */}
              <div className="space-y-6 max-h-[440px] overflow-y-auto pr-2">
                {/* 1. Floor Design Cards */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      1. Flooring Designs
                    </label>
                    <span className="text-[11px] font-semibold text-[#005bb5] bg-blue-50 px-2 py-0.5 rounded-md">
                      Selected: {selectedFloor.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {FLOOR_OPTIONS.map((floor) => {
                      const isSelected = selectedFloor.id === floor.id;
                      return (
                        <button
                          key={floor.id}
                          type="button"
                          onClick={() => setSelectedFloor(floor)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${
                            isSelected
                              ? "border-[#005bb5] bg-blue-50/40 ring-2 ring-[#005bb5]/20 shadow-xs"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
                          }`}
                        >
                          <div
                            className="w-full h-12 rounded-lg border border-black/10 mb-2 relative overflow-hidden shadow-inner shrink-0"
                            style={floor.style}
                          >
                            {isSelected && (
                              <div className="absolute top-1 right-1 bg-[#005bb5] text-white p-0.5 rounded-full shadow-xs">
                                <Check className="h-3 w-3 stroke-[2.5]" />
                              </div>
                            )}
                          </div>
                          <div>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                              {floor.type}
                            </span>
                            <div className="text-[12px] font-bold text-slate-800 leading-snug">
                              {floor.name}
                            </div>
                            <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                              {floor.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Ceiling Design Cards */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      2. Ceiling Finishes
                    </label>
                    <span className="text-[11px] font-semibold text-[#005bb5] bg-blue-50 px-2 py-0.5 rounded-md">
                      Selected: {selectedCeiling.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {CEILING_OPTIONS.map((ceil) => {
                      const isSelected = selectedCeiling.id === ceil.id;
                      return (
                        <button
                          key={ceil.id}
                          type="button"
                          onClick={() => setSelectedCeiling(ceil)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${
                            isSelected
                              ? "border-[#005bb5] bg-blue-50/40 ring-2 ring-[#005bb5]/20 shadow-xs"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
                          }`}
                        >
                          <div
                            className="w-full h-12 rounded-lg border border-black/10 mb-2 relative overflow-hidden shadow-inner shrink-0"
                            style={ceil.style}
                          >
                            {isSelected && (
                              <div className="absolute top-1 right-1 bg-[#005bb5] text-white p-0.5 rounded-full shadow-xs">
                                <Check className="h-3 w-3 stroke-[2.5]" />
                              </div>
                            )}
                          </div>
                          <div>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                              {ceil.type}
                            </span>
                            <div className="text-[12px] font-bold text-slate-800 leading-snug">
                              {ceil.name}
                            </div>
                            <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                              {ceil.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Wall Design Cards */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      3. Wall Designs & Finishes
                    </label>
                    <span className="text-[11px] font-semibold text-[#005bb5] bg-blue-50 px-2 py-0.5 rounded-md">
                      Selected: {selectedWall.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {WALL_OPTIONS.map((wall) => {
                      const isSelected = selectedWall.id === wall.id;
                      return (
                        <button
                          key={wall.id}
                          type="button"
                          onClick={() => setSelectedWall(wall)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${
                            isSelected
                              ? "border-[#005bb5] bg-blue-50/40 ring-2 ring-[#005bb5]/20 shadow-xs"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
                          }`}
                        >
                          <div
                            className="w-full h-12 rounded-lg border border-black/10 mb-2 relative overflow-hidden shadow-inner shrink-0"
                            style={wall.style}
                          >
                            {isSelected && (
                              <div className="absolute top-1 right-1 bg-[#005bb5] text-white p-0.5 rounded-full shadow-xs">
                                <Check className="h-3 w-3 stroke-[2.5]" />
                              </div>
                            )}
                          </div>
                          <div>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                              {wall.type}
                            </span>
                            <div className="text-[12px] font-bold text-slate-800 leading-snug">
                              {wall.name}
                            </div>
                            <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                              {wall.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep("dimensions")}
                  className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStep("summary")}
                  className="px-8 py-2.5 rounded-full bg-[#005bb5] hover:bg-[#004a94] text-white text-xs font-semibold shadow-md shadow-[#005bb5]/20 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =========================================================================
              PHASE 5B: SUMMARY & FINAL CREATE PROJECT
              ========================================================================= */}
          {step === "summary" && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Review & Create
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Confirm your configurations and launch your custom design studio canvas.
                </p>
              </div>

              {/* Summary Cards */}
              <div className="rounded-2xl bg-slate-50/70 p-5 space-y-4 text-xs">
                {/* Header: Project Name & Room Type */}
                <div className="flex flex-col gap-3 pb-2 border-b border-slate-200/60 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#005bb5] flex items-center justify-center font-bold text-sm shrink-0">
                      {roomType === "kitchen" ? (
                        <CookingPot className="h-4 w-4" />
                      ) : (
                        <Bath className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-black block">
                        Project name
                      </span>
                      <div className="break-words text-base font-bold text-slate-900 leading-tight mt-0.5">
                        {projectName}
                      </div>
                    </div>
                  </div>
                  <span className="self-start px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#005bb5] border border-blue-100 flex items-center gap-1.5 sm:self-auto">
                    {roomType === "kitchen" ? (
                      <>
                        <CookingPot className="h-3 w-3" />
                        <span>Kitchen Design</span>
                      </>
                    ) : (
                      <>
                        <Bath className="h-3 w-3" />
                        <span>Bathroom Suite</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Dimensions Grid (3 clean metric tiles without borders) */}
                <div>
                  <span className="text-xs font-bold text-black block mb-2">
                    Room dimensions
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-xl bg-white shadow-xs">
                      <div className="text-[11px] font-semibold text-black">Width</div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {widthFeet} ft
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{totalWidthInches}" in</div>
                    </div>

                    <div className="p-3 rounded-xl bg-white shadow-xs">
                      <div className="text-[11px] font-semibold text-black">Length</div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {lengthFeet} ft
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{totalLengthInches}" in</div>
                    </div>

                    <div className="p-3 rounded-xl bg-white shadow-xs">
                      <div className="text-[11px] font-semibold text-black">Ceiling height</div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {heightFeet} ft
                      </div>
                      <div className="text-[10px] text-[#005bb5] font-semibold mt-0.5">~{floorAreaSqFt} sq ft</div>
                    </div>
                  </div>
                </div>

                {/* Surface Finishes (3 visual material cards without borders) */}
                <div>
                  <span className="text-xs font-bold text-black block mb-2">
                    Selected surfaces & finishes
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {/* Flooring */}
                    <div className="p-2.5 rounded-xl bg-white shadow-xs flex flex-col justify-between">
                      <div
                        className="w-full h-8 rounded-lg mb-2 relative overflow-hidden shadow-inner"
                        style={selectedFloor.style}
                      />
                      <div>
                        <span className="text-[10px] font-bold text-black block">
                          Flooring
                        </span>
                        <div className="text-[11px] font-bold text-slate-800 leading-snug truncate mt-0.5">
                          {selectedFloor.name}
                        </div>
                      </div>
                    </div>

                    {/* Ceiling */}
                    <div className="p-2.5 rounded-xl bg-white shadow-xs flex flex-col justify-between">
                      <div
                        className="w-full h-8 rounded-lg mb-2 relative overflow-hidden shadow-inner"
                        style={selectedCeiling.style}
                      />
                      <div>
                        <span className="text-[10px] font-bold text-black block">
                          Ceiling
                        </span>
                        <div className="text-[11px] font-bold text-slate-800 leading-snug truncate mt-0.5">
                          {selectedCeiling.name}
                        </div>
                      </div>
                    </div>

                    {/* Wall */}
                    <div className="p-2.5 rounded-xl bg-white shadow-xs flex flex-col justify-between">
                      <div
                        className="w-full h-8 rounded-lg mb-2 relative overflow-hidden shadow-inner"
                        style={selectedWall.style}
                      />
                      <div>
                        <span className="text-[10px] font-bold text-black block">
                          Wall surface
                        </span>
                        <div className="text-[11px] font-bold text-slate-800 leading-snug truncate mt-0.5">
                          {selectedWall.name}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setStep("colors")}
                  className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={handleFinalCreateProject}
                  className="px-9 py-2.5 rounded-full bg-[#005bb5] hover:bg-[#004a94] text-white text-xs font-bold shadow-lg shadow-[#005bb5]/25 flex items-center gap-2 transition-all cursor-pointer"
                >
                  <span>Create Project</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Right Side: Floating 3D Cards with generous spacing and unclipped layout */}
        <div className="hidden 2xl:flex w-[480px] h-[520px] relative items-center justify-center shrink-0 select-none">
          {/* Subtle Ambient Backlights */}
          <div className="absolute w-80 h-80 rounded-full bg-[#005bb5]/10 blur-3xl -top-10 -right-10 pointer-events-none" />
          <div className="absolute w-80 h-80 rounded-full bg-blue-100/60 blur-3xl bottom-0 right-10 pointer-events-none" />

          {/* Card 1: Kitchen Design Suite (Top Right - White Background) */}
          <div
            className="absolute top-0 right-4 w-[280px] p-5 rounded-2xl bg-white border border-slate-200/90 text-slate-800 shadow-xl shadow-slate-200/80 transform -rotate-3 hover:-translate-y-1 hover:shadow-2xl transition-all duration-300"
          >
            <div className="flex items-center gap-3.5 mb-2.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#005bb5] to-[#003f7d] flex items-center justify-center text-white shrink-0 shadow-md shadow-[#005bb5]/20">
                <CookingPot className="h-6 w-6 stroke-[2.2] text-white" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-bold text-[#005bb5] uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-md inline-block mb-0.5">
                  Pro Suite
                </span>
                <h3 className="text-sm font-bold text-slate-900 truncate leading-tight">
                  Kitchen Design
                </h3>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Smart modular cabinetry, center islands & built-in appliances.
            </p>
          </div>

          {/* Card 2: 3D Room Studio (Center Right - Studio Blue Primary Color with z-index elevation) */}
          <div
            className="absolute top-[170px] right-20 w-[290px] p-5 rounded-2xl bg-gradient-to-br from-[#005bb5] to-[#003870] border border-blue-400/30 text-white shadow-2xl shadow-[#003870]/30 transform rotate-3 hover:-translate-y-1 transition-all duration-300 z-10"
          >
            <div className="flex items-center gap-3.5 mb-2.5">
              <div className="w-12 h-12 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center text-white shrink-0 shadow-sm">
                <Box className="h-6 w-6 stroke-[2.2] text-white" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-bold text-cyan-200 uppercase tracking-wider bg-white/10 px-2 py-0.5 rounded-md inline-block mb-0.5">
                  Interactive
                </span>
                <h3 className="text-sm font-bold text-white truncate leading-tight">
                  3D Room Studio
                </h3>
              </div>
            </div>
            <p className="text-xs text-blue-100/80 leading-relaxed">
              Photorealistic 3D visualization with real-time room walkthroughs.
            </p>
          </div>

          {/* Card 3: 2D Floor Planner (Bottom Right - White Background) */}
          <div
            className="absolute top-[345px] right-6 w-[280px] p-5 rounded-2xl bg-white border border-slate-200/90 text-slate-800 shadow-xl shadow-slate-200/80 transform -rotate-2 hover:-translate-y-1 hover:shadow-2xl transition-all duration-300"
          >
            <div className="flex items-center gap-3.5 mb-2.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#004b93] to-[#002f5e] flex items-center justify-center text-white shrink-0 shadow-md shadow-[#002f5e]/20">
                <Ruler className="h-6 w-6 stroke-[2.2] text-white" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-bold text-[#004b93] uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-md inline-block mb-0.5">
                  Precision
                </span>
                <h3 className="text-sm font-bold text-slate-900 truncate leading-tight">
                  2D Floor Plan
                </h3>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Architectural boundary walls, openings & live dimensions.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
};

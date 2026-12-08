"use client";

import React, { useState } from "react";
import {
  Sparkles,
  X,
  Send,
  Wand2,
  Check,
  RefreshCw,
  Palette,
  Maximize2,
  Layers,
  ArrowRight,
  Bot,
  User,
  Sliders,
  CheckCircle2,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { Input } from "@/modules/kitchen-rooms/components/ui/input";
import { Badge } from "@/modules/kitchen-rooms/components/ui/badge";
import { ProjectDesign, MaterialPalette, RoomDimensions } from "@/modules/kitchen-rooms/types/design";
import { toast } from "sonner";

interface AIDesignAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDesign;
  onApplyMaterials: (mats: Partial<MaterialPalette>) => void;
  onApplyPresetAction?: (actionName: string) => void;
}

interface MessageItem {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
  suggestedAction?: {
    title: string;
    description: string;
    materialsUpdate?: Partial<MaterialPalette>;
    category: "materials" | "layout" | "style";
  };
}

const QUICK_PROMPTS = [
  {
    id: "p1",
    label: "Warm White & Calacatta Quartz",
    prompt: "Switch to warm white shaker cabinets with Calacatta quartz countertops and satin brass hardware.",
    action: {
      title: "Warm Classic Makeover",
      description: "Applies warm white shaker finish, calacatta quartz, and brushed brass fixtures.",
      materialsUpdate: {
        cabinetFinish: { id: "warm-white", name: "Warm White Shaker", color: "#F8F7F2", type: "paint" as const },
        countertop: { id: "calacatta-aurora", name: "Calacatta Aurora Quartz", color: "#F1F0EA", material: "quartz" as const, pricePerSqFt: 85 },
      },
      category: "materials" as const,
    },
  },
  {
    id: "p2",
    label: "Modern Matte Slate & Oak",
    prompt: "Transform room with sleek slate gray cabinets, white oak flooring, and polished chrome fixtures.",
    action: {
      title: "Modern European Aesthetic",
      description: "Applies matte slate gray cabinetry, natural wide-plank oak flooring, and chrome accents.",
      materialsUpdate: {
        cabinetFinish: { id: "slate-gray", name: "Matte Slate Gray", color: "#475569", type: "paint" as const },
        flooring: { id: "light-oak", name: "Light Oak Wide Plank", color: "#D8C2A7", material: "hardwood_oak" as const },
      },
      category: "materials" as const,
    },
  },
  {
    id: "p3",
    label: "Deep Navy & Marble Accents",
    prompt: "Apply luxury deep navy blue cabinet finish with Italian Carrara marble countertop.",
    action: {
      title: "High-Contrast Coastal Luxury",
      description: "Applies rich navy blue cabinetry contrasted with bright white Carrara marble.",
      materialsUpdate: {
        cabinetFinish: { id: "navy-blue", name: "Deep Navy Blue", color: "#003f7d", type: "paint" as const },
        countertop: { id: "carrara-marble", name: "Italian Carrara Marble", color: "#EAEAEA", material: "marble" as const, pricePerSqFt: 95 },
      },
      category: "materials" as const,
    },
  },
  {
    id: "p4",
    label: "Subway Backsplash & Linen Walls",
    prompt: "Add classic white subway tile backsplash with warm linen wall paint.",
    action: {
      title: "Subway Tile & Warm Neutrals",
      description: "Updates backsplash with 3x6 ceramic subway tile and soft linen wall tone.",
      materialsUpdate: {
        backsplash: { id: "subway-tile", name: "Classic White Subway", color: "#FFFFFF", material: "subway_tile" as const },
        wallPaint: { id: "soft-linen", name: "Soft Linen Neutral", color: "#F8FAFC" },
      },
      category: "materials" as const,
    },
  },
];

export function AIDesignAssistantModal({
  isOpen,
  onClose,
  project,
  onApplyMaterials,
  onApplyPresetAction,
}: AIDesignAssistantModalProps) {
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: "m0",
      sender: "assistant",
      text: `Hello! I'm your AI Remodeling Assistant for "${project.name}". How can I help refine your kitchen or bathroom design today? You can choose a quick style transformation below or describe any adjustment.`,
      timestamp: "Just now",
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleSendPrompt = (textToSend?: string) => {
    const query = (textToSend || inputPrompt).trim();
    if (!query) return;

    const userMsg: MessageItem = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: query,
      timestamp: "Just now",
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt("");
    setIsProcessing(true);

    // Simulate smart AI architectural parsing
    setTimeout(() => {
      let replyText = "";
      let suggestedAction: MessageItem["suggestedAction"];

      const lower = query.toLowerCase();

      if (lower.includes("white") || lower.includes("calacatta") || lower.includes("light")) {
        replyText = "I have prepared a Warm White & Calacatta Quartz palette. It reflects natural sunlight across the room and pairs beautifully with brass or matte black pulls.";
        suggestedAction = {
          title: "Apply Warm White & Calacatta Quartz",
          description: "Warm white cabinetry (Benjamin Moore OC-122) + Calacatta Aurora Quartz countertop.",
          materialsUpdate: {
            cabinetFinish: { id: "warm-white", name: "Warm White Shaker", color: "#F8F7F2", type: "paint" },
            countertop: { id: "calacatta-aurora", name: "Calacatta Aurora Quartz", color: "#F1F0EA", material: "quartz", pricePerSqFt: 85 },
          },
          category: "materials",
        };
      } else if (lower.includes("slate") || lower.includes("gray") || lower.includes("grey") || lower.includes("modern")) {
        replyText = "Here is a contemporary slate gray configuration with wide-plank white oak flooring, offering high contrast and durability.";
        suggestedAction = {
          title: "Apply Modern Slate Gray & Oak",
          description: "Slate gray finish + natural wide-plank white oak floor.",
          materialsUpdate: {
            cabinetFinish: { id: "slate-gray", name: "Matte Slate Gray", color: "#475569", type: "paint" },
            flooring: { id: "light-oak", name: "Light Oak Wide Plank", color: "#D8C2A7", material: "hardwood_oak" },
          },
          category: "materials",
        };
      } else if (lower.includes("navy") || lower.includes("blue") || lower.includes("coastal")) {
        replyText = "I've matched a deep coastal navy blue for the cabinetry with bright Italian Carrara marble countertops.";
        suggestedAction = {
          title: "Apply Coastal Navy & Carrara Marble",
          description: "Deep navy finish + Carrara marble slab.",
          materialsUpdate: {
            cabinetFinish: { id: "navy-blue", name: "Deep Navy Blue", color: "#003f7d", type: "paint" },
            countertop: { id: "carrara-marble", name: "Carrara Marble", color: "#EAEAEA", material: "marble", pricePerSqFt: 95 },
          },
          category: "materials",
        };
      } else {
        replyText = `Understood! I've analyzed your room dimensions (${Math.round(project.dimensions.widthInches / 12)}' × ${Math.round(project.dimensions.lengthInches / 12)}') and existing layout. Here is a recommended architectural palette upgrade:`;
        suggestedAction = {
          title: "Recommended Architectural Finish Package",
          description: "Applies coordinated cabinetry, countertop, and flooring palette.",
          materialsUpdate: {
            cabinetFinish: { id: "warm-white", name: "Warm White Shaker", color: "#F8F7F2", type: "paint" },
            countertop: { id: "calacatta-aurora", name: "Calacatta Quartz", color: "#F1F0EA", material: "quartz", pricePerSqFt: 85 },
            backsplash: { id: "subway-tile", name: "Classic White Subway", color: "#FFFFFF", material: "subway_tile" },
          },
          category: "materials",
        };
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: "assistant",
          text: replyText,
          timestamp: "Just now",
          suggestedAction,
        },
      ]);
      setIsProcessing(false);
    }, 600);
  };

  const handleApplyAction = (action?: MessageItem["suggestedAction"]) => {
    if (!action) return;
    if (action.materialsUpdate) {
      onApplyMaterials(action.materialsUpdate);
      toast.success(`AI Applied: ${action.title}!`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-2xl h-[650px] max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header matching Page 8 */}
        <div className="px-6 py-4 bg-[#003f7d] text-white flex items-center justify-between shrink-0 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-300 border border-white/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">AI Design Assistant</h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
                  Feature 42
                </span>
              </div>
              <p className="text-xs text-blue-100/80">
                Natural-language design adjustments, smart finish packages & layout guidance
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Style Chips */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0 scrollbar-none">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 shrink-0 mr-1">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>Quick Presets:</span>
          </div>
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.id}
              onClick={() => handleSendPrompt(qp.prompt)}
              className="text-xs shrink-0 px-3 py-1 bg-white hover:bg-blue-50 hover:text-[#003f7d] hover:border-blue-300 text-slate-700 font-medium rounded-full border border-slate-200 shadow-2xs transition-all cursor-pointer"
            >
              {qp.label}
            </button>
          ))}
        </div>

        {/* Conversation Stream */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-3 ${
                m.sender === "user" ? "flex-row-reverse" : "flex-row"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold shadow-2xs ${
                  m.sender === "user"
                    ? "bg-slate-800 text-white"
                    : "bg-[#003f7d] text-white"
                }`}
              >
                {m.sender === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[80%] rounded-2xl p-4 text-xs shadow-xs leading-relaxed ${
                  m.sender === "user"
                    ? "bg-slate-800 text-white rounded-tr-xs"
                    : "bg-white text-slate-800 border border-slate-200 rounded-tl-xs"
                }`}
              >
                <p className="whitespace-pre-line">{m.text}</p>

                {/* Suggested Action Preview Card if returned */}
                {m.suggestedAction && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2 bg-blue-50/50 p-3 rounded-xl border border-blue-100">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-[#003f7d]">
                        <Wand2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>{m.suggestedAction.title}</span>
                      </div>
                      <span className="text-[10px] font-semibold uppercase px-1.5 py-0.2 rounded bg-blue-100 text-[#003f7d]">
                        {m.suggestedAction.category}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600">
                      {m.suggestedAction.description}
                    </p>

                    <Button
                      size="sm"
                      onClick={() => handleApplyAction(m.suggestedAction)}
                      className="mt-1 w-full bg-[#003f7d] hover:bg-[#002f5e] text-white font-bold h-7 text-xs rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Apply to 2D & 3D Design</span>
                    </Button>
                  </div>
                )}

                <span className="text-[10px] text-slate-400 block mt-1.5">
                  {m.timestamp}
                </span>
              </div>
            </div>
          ))}

          {isProcessing && (
            <div className="flex items-center gap-2 text-xs text-slate-500 italic pl-11">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#003f7d]" />
              <span>Analyzing design geometry & calculating recommendations...</span>
            </div>
          )}
        </div>

        {/* Input Footer */}
        <div className="p-4 bg-white border-t border-slate-200 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendPrompt();
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              placeholder="Ask AI to adjust materials, swap styles, or check clearances..."
              className="flex-1 text-xs h-10 rounded-xl border-slate-200 focus-visible:ring-[#003f7d]"
            />
            <Button
              type="submit"
              disabled={!inputPrompt.trim() || isProcessing}
              className="h-10 px-4 bg-[#003f7d] hover:bg-[#002f5e] text-white font-bold rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}


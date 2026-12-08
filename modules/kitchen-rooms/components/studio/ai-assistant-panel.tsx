"use client";

import React, { useState } from "react";
import { Sparkles, ChevronUp, ChevronDown, Send, Check, CornerDownLeft, RefreshCw, X } from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";

interface AIAssistantPanelProps {
  onClose?: () => void;
  onApplyPreset?: (action: string) => void;
}

export function AIAssistantPanel({ onClose, onApplyPreset }: AIAssistantPanelProps) {
  const [messages, setMessages] = useState<{ sender: "user" | "ai"; text: string; showComparison?: boolean }[]>([
    {
      sender: "user",
      text: "Make the island 12 inches longer and change cabinets to navy blue",
    },
    {
      sender: "ai",
      text: "Got it! I've updated the island to be 12 inches longer and changed all cabinets to navy blue.",
      showComparison: true,
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState("");
  const [activeCompare, setActiveCompare] = useState<"before" | "after">("after");

  const handleSend = () => {
    if (!inputPrompt.trim()) return;
    const userMsg = inputPrompt;
    setMessages((prev) => [...prev, { sender: "user", text: userMsg }]);
    setInputPrompt("");

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: `Applied requested adjustment: "${userMsg}". Design model and bill of materials updated.`,
          showComparison: true,
        },
      ]);
      if (onApplyPreset) onApplyPreset(userMsg);
    }, 600);
  };

  return (
    <div className="w-80 bg-white border border-[#969FAB] rounded-lg shadow-sm flex flex-col h-full overflow-hidden select-none text-xs">
      {/* Header matching Page 8 */}
      <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-[#003f7d]/10 text-[#003f7d] flex items-center justify-center">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <h3 className="text-xs font-bold text-slate-900">AI Design Assistant</h3>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Chat Thread */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {messages.map((msg, i) => (
          <div key={i} className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[90%] p-2.5 rounded-xl text-xs leading-relaxed ${
                msg.sender === "user"
                  ? "bg-[#003f7d] text-white rounded-br-xs"
                  : "bg-slate-100 text-slate-800 rounded-bl-xs border border-slate-200"
              }`}
            >
              {msg.text}
            </div>

            {/* Before / After Comparison Toggle matching Page 8 */}
            {msg.showComparison && (
              <div className="mt-2.5 w-full bg-slate-50 border border-slate-200 rounded-lg p-2 space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <button
                    onClick={() => setActiveCompare("before")}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                      activeCompare === "before"
                        ? "bg-slate-800 text-white shadow-2xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {activeCompare === "before" && <Check className="h-3 w-3" />}
                    Before
                  </button>
                  <button
                    onClick={() => setActiveCompare("after")}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                      activeCompare === "after"
                        ? "bg-[#003f7d] text-white shadow-2xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {activeCompare === "after" && <Check className="h-3 w-3" />}
                    After
                  </button>
                </div>

                <div className="aspect-16/10 rounded overflow-hidden border border-slate-200 relative bg-slate-200">
                  <div
                    className="w-full h-full bg-cover bg-center transition-all duration-300"
                    style={{
                      backgroundImage:
                        activeCompare === "after"
                          ? "url('https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80')"
                          : "url('https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=600&q=80')",
                    }}
                  />
                  <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">
                    {activeCompare === "after" ? "Updated Island & Navy" : "Original Layout"}
                  </span>
                </div>

                <p className="text-[10px] text-slate-500 text-center">
                  Changes applied successfully. Let me know if you'd like any adjustments!
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input Box matching Page 8 */}
      <div className="p-3 border-t border-slate-200 bg-white space-y-2">
        <div className="relative">
          <input
            type="text"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask anything about your design..."
            className="w-full pr-8 pl-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#003f7d]"
          />
          <button
            onClick={handleSend}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#003f7d] hover:text-[#002b56] cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="text-[10px] text-slate-400 text-center leading-tight">
          AI suggestions may not be construction ready. Always review measurements and materials.
        </p>
      </div>
    </div>
  );
}

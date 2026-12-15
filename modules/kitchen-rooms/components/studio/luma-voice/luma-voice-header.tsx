"use client";

import React from "react";
import { AudioLines, MessageSquareText, Volume2, VolumeX } from "lucide-react";
import { DesignAssistantMark } from "./design-assistant-mark";

export type LumaAssistantMode = "chat" | "voice";

interface LumaVoiceHeaderProps {
  assistantMode: LumaAssistantMode;
  onChangeAssistantMode: (mode: LumaAssistantMode) => void;
  isVoiceMuted: boolean;
  onToggleMute: () => void;
}

export function LumaVoiceHeader({
  assistantMode,
  onChangeAssistantMode,
  isVoiceMuted,
  onToggleMute,
}: LumaVoiceHeaderProps) {
  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1 px-2 py-1 rounded-lg transition-all cursor-pointer ${
      active
        ? "bg-white text-[#003f7d] font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.12)]"
        : "text-slate-500 hover:text-slate-800"
    }`;

  return (
    <header className="w-[calc(100%_+_2rem)] -mx-4 -mt-4 flex items-center justify-between gap-2 rounded-t-[28px] border-b border-slate-100 bg-white px-4 pb-3 pt-4 sm:w-[calc(100%_+_2.5rem)] sm:-mx-5 sm:-mt-5 sm:px-5 sm:pt-5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#1179B8,#003F7D_62%,#022C55)] text-white shadow-[0_3px_8px_rgba(0,63,125,0.28)] ring-1 ring-white/80">
          <DesignAssistantMark className="size-5" />
        </span>
        <div className="text-left min-w-0">
          <h3 className="whitespace-nowrap text-[13px] font-semibold leading-tight text-slate-900 tracking-tight">
            RS Remodeling AI
          </h3>
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {/* Chat vs Voice Mode Switch */}
        <div
          className="inline-flex items-center rounded-xl bg-slate-100 p-0.5 text-[10.5px] font-medium"
          role="tablist"
          aria-label="Assistant mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={assistantMode === "chat"}
            onClick={() => onChangeAssistantMode("chat")}
            className={tabClass(assistantMode === "chat")}
          >
            <MessageSquareText className="w-3 h-3" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={assistantMode === "voice"}
            onClick={() => onChangeAssistantMode("voice")}
            className={tabClass(assistantMode === "voice")}
          >
            <AudioLines className="w-3 h-3" />
            <span>Voice</span>
          </button>
        </div>

        {/* Speaker Output Toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isVoiceMuted
              ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          }`}
          title={isVoiceMuted ? "Unmute RS Remodeling AI voice" : "Mute RS Remodeling AI voice"}
          aria-label={isVoiceMuted ? "Unmute RS Remodeling AI voice" : "Mute RS Remodeling AI voice"}
        >
          {isVoiceMuted ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  );
}

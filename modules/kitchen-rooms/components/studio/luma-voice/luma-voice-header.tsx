"use client";

import React from "react";
import { AudioLines, MessageSquareText, Volume2, VolumeX } from "lucide-react";
import { LumaMiniOrb } from "./luma-three-orb";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "error" | "closed";
export type LumaAssistantMode = "chat" | "voice";

interface LumaVoiceHeaderProps {
  assistantMode: LumaAssistantMode;
  onChangeAssistantMode: (mode: LumaAssistantMode) => void;
  connectionStatus: ConnectionStatus;
  isCallActive: boolean;
  isSpeaking: boolean;
  /** True while the mic is already capturing (also during the connecting phase). */
  isListening?: boolean;
  isVoiceMuted: boolean;
  onToggleMute: () => void;
}

export function LumaVoiceHeader({
  assistantMode,
  onChangeAssistantMode,
  connectionStatus,
  isCallActive,
  isSpeaking,
  isListening = false,
  isVoiceMuted,
  onToggleMute,
}: LumaVoiceHeaderProps) {
  const isRealtime = connectionStatus === "connected";
  const isConnecting = connectionStatus === "connecting";
  const isError = connectionStatus === "error";

  const statusText =
    assistantMode === "chat"
      ? isVoiceMuted
        ? "Text replies · Audio muted"
        : "Online · Ready to help"
      : isError || connectionStatus === "closed"
        ? "Connection unavailable"
        : isConnecting
          ? // Never claim to be listening before the live session is up.
            "Connecting..."
          : isRealtime && isCallActive
            ? "Connected · Listening"
            : isCallActive
              ? "Starting voice..."
              : "Voice paused";

  const dotClass =
    assistantMode === "chat"
      ? "bg-emerald-500"
      : isError || connectionStatus === "closed"
        ? "bg-rose-500"
        : isConnecting || (isCallActive && !isRealtime)
          ? "bg-amber-400 animate-pulse"
          : isRealtime && isCallActive
            ? "bg-emerald-500 animate-pulse"
            : "bg-slate-300";

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
      active
        ? "bg-white text-[#003f7d] font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.12)]"
        : "text-slate-500 hover:text-slate-800"
    }`;

  return (
    <header className="w-full flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
      <div className="flex items-center gap-2.5 min-w-0">
        <LumaMiniOrb
          active={assistantMode === "chat" || (isCallActive && !isError)}
          speaking={isSpeaking}
        />
        <div className="text-left min-w-0">
          <h3 className="text-[14px] font-semibold text-slate-900 tracking-tight truncate">
            RS Remodeling AI
          </h3>
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 leading-tight truncate">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} aria-hidden />
            <span className="truncate">{statusText}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {/* Chat vs Voice Mode Switch */}
        <div
          className="inline-flex items-center rounded-xl bg-slate-100 p-0.5 text-[11px] font-medium"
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
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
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

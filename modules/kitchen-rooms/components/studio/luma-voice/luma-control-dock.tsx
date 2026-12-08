"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, Pause, Play, Send, Trash2, X } from "lucide-react";
import { formatAudioClock, type GeneratedChatImage } from "./luma-captions-drawer";

const PREVIEW_SPEEDS = [1, 1.5, 2] as const;

/** The chat box grows with its text up to this many lines, then scrolls. */
const MAX_INPUT_ROWS = 3;

interface LumaControlDockProps {
  textInput: string;
  onTextInputChange: (val: string) => void;
  onSendMessage: (e: React.FormEvent) => void;
  isSending?: boolean;
  // WhatsApp-style voice recording + pause/preview state
  recordingState: "idle" | "recording" | "paused";
  isTranscribingClip?: boolean;
  liveWaveform: number[];
  recordingDurationSec: number;
  pausedPreviewUrl?: string | null;
  pausedPeaks?: number[];
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onCancelRecording: () => void;
  onSendRecording: () => void;
  activeEditImage?: GeneratedChatImage | null;
  onClearEditImage?: () => void;
}

export function LumaControlDock({
  textInput,
  onTextInputChange,
  onSendMessage,
  isSending = false,
  recordingState,
  isTranscribingClip = false,
  liveWaveform,
  recordingDurationSec,
  pausedPreviewUrl,
  pausedPeaks,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onCancelRecording,
  onSendRecording,
  activeEditImage,
  onClearEditImage,
}: LumaControlDockProps) {
  const canSendText = textInput.trim().length > 0 && !isSending && !isTranscribingClip;

  // Paused draft preview playback state (Play/Pause + 1x/1.5x/2x speed before sending)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Grow the chat box to fit its text (up to MAX_INPUT_ROWS lines).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const style = window.getComputedStyle(el);
    const lineHeight = parseFloat(style.lineHeight) || 16;
    const chrome =
      parseFloat(style.paddingTop) +
      parseFloat(style.paddingBottom) +
      parseFloat(style.borderTopWidth) +
      parseFloat(style.borderBottomWidth);
    const maxHeight = lineHeight * MAX_INPUT_ROWS + chrome;
    el.style.height = "auto";
    // scrollHeight includes padding but not borders.
    const contentHeight =
      el.scrollHeight +
      parseFloat(style.borderTopWidth) +
      parseFloat(style.borderBottomWidth);
    el.style.height = `${Math.min(contentHeight, maxHeight)}px`;
    el.style.overflowY = contentHeight > maxHeight + 1 ? "auto" : "hidden";
  }, [textInput, recordingState]);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  useEffect(() => {
    if (activeEditImage?.id && recordingState === "idle") {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [activeEditImage?.id, recordingState]);
  const [previewSpeedIdx, setPreviewSpeedIdx] = useState(0);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewTime, setPreviewTime] = useState(0);

  const previewSpeed = PREVIEW_SPEEDS[previewSpeedIdx];

  useEffect(() => {
    if (recordingState !== "paused" || !pausedPreviewUrl) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      setIsPlayingPreview(false);
      setPreviewProgress(0);
      setPreviewTime(0);
      return;
    }

    const audio = new Audio(pausedPreviewUrl);
    previewAudioRef.current = audio;
    audio.playbackRate = previewSpeed;

    audio.ontimeupdate = () => {
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : recordingDurationSec;
      setPreviewTime(audio.currentTime);
      setPreviewProgress(dur > 0 ? Math.min(1, audio.currentTime / dur) : 0);
    };

    audio.onended = () => {
      setIsPlayingPreview(false);
      setPreviewProgress(0);
      setPreviewTime(0);
    };

    return () => {
      audio.pause();
      audio.src = "";
      previewAudioRef.current = null;
    };
  }, [recordingState, pausedPreviewUrl, recordingDurationSec]);

  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = previewSpeed;
    }
  }, [previewSpeed]);

  const handleTogglePreviewPlay = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (isPlayingPreview) {
      audio.pause();
      setIsPlayingPreview(false);
    } else {
      audio.playbackRate = previewSpeed;
      audio
        .play()
        .then(() => setIsPlayingPreview(true))
        .catch(() => setIsPlayingPreview(false));
    }
  };

  if (recordingState !== "idle") {
    const isPaused = recordingState === "paused";
    const bars =
      isPaused && pausedPeaks && pausedPeaks.length > 0
        ? pausedPeaks
        : liveWaveform.length > 0
          ? liveWaveform
          : Array.from({ length: 28 }, () => 0.18);
    const activePreviewBars = isPaused ? Math.round(previewProgress * bars.length) : bars.length;

    return (
      <div className="w-full pt-3 border-t border-slate-100 space-y-2.5">
        {/* Live / Paused WhatsApp Waveform Bar */}
        <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3 py-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={handleTogglePreviewPlay}
              disabled={!pausedPreviewUrl}
              className="w-7 h-7 rounded-full bg-[#003f7d]/10 hover:bg-[#003f7d]/20 text-[#003f7d] flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-40"
              title={isPlayingPreview ? "Pause preview" : "Listen before sending"}
              aria-label={isPlayingPreview ? "Pause preview" : "Listen before sending"}
            >
              {isPlayingPreview ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>
          ) : (
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
          )}

          {/* Waveform Vertical Lines */}
          <div className="flex items-center justify-between gap-[2px] h-6 flex-1 min-w-0">
            {bars.slice(-28).map((amp, idx) => {
              const heightPx = Math.max(4, Math.round(amp * 22));
              const isLit = isPaused ? idx < activePreviewBars : true;
              return (
                <span
                  key={idx}
                  style={{ height: `${heightPx}px` }}
                  className={`w-[2.5px] rounded-full transition-all duration-75 ${
                    isPaused
                      ? isLit
                        ? "bg-[#003f7d]"
                        : "bg-slate-300"
                      : "bg-[#003f7d]/80"
                  }`}
                />
              );
            })}
          </div>

          <span className="text-[11px] font-medium text-slate-600 tabular-nums shrink-0">
            {formatAudioClock(isPlayingPreview ? previewTime : recordingDurationSec)}
          </span>

          {isPaused && (
            <button
              type="button"
              onClick={() => setPreviewSpeedIdx((p) => (p + 1) % PREVIEW_SPEEDS.length)}
              className="px-1.5 py-0.5 rounded-md bg-slate-200/80 hover:bg-slate-300/80 text-[10.5px] font-semibold text-slate-700 tabular-nums cursor-pointer shrink-0"
              title="Playback speed"
            >
              {previewSpeed}x
            </button>
          )}
        </div>

        {/* WhatsApp Recording Controls: Cancel | Pause/Resume | Send */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={onCancelRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-xs font-medium cursor-pointer transition-colors"
            title="Cancel and discard voice recording"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>

          {isPaused ? (
            <button
              type="button"
              onClick={onResumeRecording}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200/80 text-red-600 flex items-center justify-center cursor-pointer transition-colors"
              title="Resume recording"
              aria-label="Resume recording"
            >
              <Mic className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPauseRecording}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200/80 text-red-600 flex items-center justify-center cursor-pointer transition-colors"
              title="Pause recording to listen"
              aria-label="Pause recording to listen"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onSendRecording}
            disabled={isTranscribingClip}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
            title="Send voice message"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pt-2 space-y-2">
      {activeEditImage && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#003f7d]/20 bg-[#003f7d]/5 px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={activeEditImage.imageDataUrl}
              alt={activeEditImage.title}
              className="w-7 h-7 rounded-md object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-[#003f7d] truncate">
                Editing: {activeEditImage.title}
              </p>
              <p className="text-[9.5px] text-slate-500 truncate">
                Describe the changes you want to apply to this image
              </p>
            </div>
          </div>
          {onClearEditImage && (
            <button
              type="button"
              onClick={onClearEditImage}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer shrink-0"
              title="Cancel image editing"
              aria-label="Cancel image editing"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
      <form
        onSubmit={onSendMessage}
        className="flex items-end gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition-colors focus-within:border-[#003f7d]/50 focus-within:ring-4 focus-within:ring-[#003f7d]/[0.07]"
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={textInput}
          onChange={(e) => onTextInputChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter adds a new line.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSendText) e.currentTarget.form?.requestSubmit();
            }
          }}
          disabled={isTranscribingClip}
          placeholder={
            isTranscribingClip
              ? "Transcribing your voice message..."
              : activeEditImage
                ? `Describe changes to ${activeEditImage.title}...`
                : "Type a message to RS Remodeling AI..."
          }
          className="flex-1 min-w-0 resize-none overflow-hidden bg-transparent px-2 py-2 text-[12.5px] leading-4 text-slate-900 placeholder:text-slate-400 border border-transparent focus:outline-none disabled:opacity-70"
        />

        <button
          type="button"
          onClick={onStartRecording}
          disabled={isTranscribingClip || isSending}
          className="w-8.5 h-8.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-[#003f7d] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          title="Record a voice message"
          aria-label="Record a voice message"
        >
          <Mic className="w-4 h-4" />
        </button>

        <button
          type="submit"
          disabled={!canSendText}
          className="w-8.5 h-8.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          title="Send message"
          aria-label="Send message"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}

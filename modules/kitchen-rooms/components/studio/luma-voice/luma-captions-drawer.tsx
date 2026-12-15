"use client";

import type { CeilingSpec, DoorSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import React, { useEffect, useRef, useState } from "react";
import { AudioLines, Check, Layers, Pause, Pencil, Play, X } from "lucide-react";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";
import { DesignAssistantMark } from "./design-assistant-mark";
import type { ParametricObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
import type { CabinetSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/cabinet-spec";
import { describeApplianceSpec, type ApplianceSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/appliance-spec";
import type { WindowSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/window-spec";

export interface ActionReceiptItem {
  ok: boolean;
  text: string;
}

export interface GeneratedChatImage {
  id: string;
  /** Temporary image data during generation or the Firebase URL after restore. */
  imageDataUrl: string;
  imageUrl?: string;
  imageStoragePath?: string;
  projectAssetId?: string;
  title: string;
  itemType: string;
  prompt: string;
  isEdit?: boolean;
  savedUploadId?: string;
  appliedTarget?: string;
  /** 3D model spec the image was generated from (objects only). */
  objectSpec?: ParametricObjectSpec;
  /** Why no 3D model exists for this image, when one was expected. */
  objectSpecNote?: string;
  /** 3D ceiling / door / window / cabinet design read from this image (built as real geometry). */
  ceilingSpec?: CeilingSpec;
  doorSpec?: DoorSpec;
  windowSpec?: WindowSpec;
  cabinetSpec?: CabinetSpec;
  /** Problem with the ceiling / door / window / cabinet model, shown to the user. */
  archSpecNote?: string;
  /** Catalog appliance (type, finish, style) read from an appliance image. */
  applianceSpec?: ApplianceSpec;
  /** Why the appliance image has no 3D appliance. */
  applianceSpecNote?: string;
}

/** An image request still running: `total - done` placeholders are shown. */
export interface PendingImageJob {
  id: string;
  label: string;
  total: number;
  done: number;
  isEdit?: boolean;
}

export interface CaptionTurn {
  id?: string;
  sender: "user" | "assistant";
  text: string;
  createdAt?: string;
  audioUrl?: string;
  waveform?: number[];
  durationSec?: number;
  isVoiceMessage?: boolean;
  /** Verified tool outcomes for this reply (read from the real room state). */
  receipt?: ActionReceiptItem[];
  generatedImage?: GeneratedChatImage;
}

export type AgentPhase = "idle" | "thinking" | "applying" | "verifying";

const PHASE_LABEL: Record<Exclude<AgentPhase, "idle">, string> = {
  thinking: "Understanding your request…",
  applying: "Applying changes to your room…",
  verifying: "Checking the result…",
};

const SPEED_OPTIONS = [1, 1.5, 2] as const;

export function formatAudioClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const DEFAULT_ASSISTANT_WAVEFORM = [
  0.35, 0.65, 0.45, 0.85, 0.55, 0.9, 0.7, 0.4, 0.75, 0.95, 0.6, 0.5, 0.82,
  0.42, 0.68, 0.88, 0.52, 0.72, 0.48, 0.8, 0.6, 0.38,
];

function VoiceMessageAudioBar({
  audioUrl,
  waveform,
  durationSec,
  isUser,
}: {
  audioUrl: string;
  waveform?: number[];
  durationSec?: number;
  isUser: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [resolvedDuration, setResolvedDuration] = useState(durationSec || 0);

  const bars =
    waveform && waveform.length > 0 ? waveform.slice(0, 24) : DEFAULT_ASSISTANT_WAVEFORM;
  const speed = SPEED_OPTIONS[speedIdx];

  useEffect(() => {
    const el = new Audio(audioUrl);
    audioRef.current = el;
    el.playbackRate = speed;

    el.onloadedmetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setResolvedDuration(el.duration);
      }
    };
    el.ontimeupdate = () => {
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : resolvedDuration;
      setCurrentTime(el.currentTime);
      setProgress(dur > 0 ? Math.min(1, el.currentTime / dur) : 0);
    };
    // Another voice took over (VoiceCoordinator paused this replay).
    el.onpause = () => setIsPlaying(false);
    el.onended = () => {
      VoiceCoordinator.releasePlayback(el);
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    return () => {
      VoiceCoordinator.releasePlayback(el);
      el.pause();
      el.src = "";
      audioRef.current = null;
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.playbackRate = speed;
      VoiceCoordinator.claimPlayback(el);
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const cycleSpeed = () => {
    setSpeedIdx((prev) => (prev + 1) % SPEED_OPTIONS.length);
  };

  const activeBars = Math.round(progress * bars.length);

  return (
    <div className="flex items-center gap-2 py-1">
      <button
        type="button"
        onClick={togglePlay}
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
          isUser
            ? "bg-white/20 hover:bg-white/30 text-white"
            : "bg-[#003f7d]/10 hover:bg-[#003f7d]/20 text-[#003f7d]"
        }`}
        aria-label={isPlaying ? "Pause voice note" : "Play voice note"}
      >
        {isPlaying ? (
          <Pause className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
        )}
      </button>

      {/* Waveform Lines */}
      <div className="flex items-center gap-[2px] h-5 flex-1 min-w-[96px]">
        {bars.map((amp, i) => {
          const isLit = i < activeBars;
          const heightPx = Math.max(4, Math.round(amp * 18));
          return (
            <span
              key={i}
              style={{ height: `${heightPx}px` }}
              className={`w-[2.5px] rounded-full transition-colors ${
                isUser
                  ? isLit
                    ? "bg-white"
                    : "bg-white/40"
                  : isLit
                    ? "bg-[#003f7d]"
                    : "bg-slate-300"
              }`}
            />
          );
        })}
      </div>

      <span
        className={`text-[10px] tabular-nums shrink-0 ${
          isUser ? "text-white/80" : "text-slate-500"
        }`}
      >
        {formatAudioClock(isPlaying ? currentTime : resolvedDuration)}
      </span>

      <button
        type="button"
        onClick={cycleSpeed}
        className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums shrink-0 cursor-pointer transition-colors ${
          isUser
            ? "bg-white/20 hover:bg-white/30 text-white"
            : "bg-slate-200/80 hover:bg-slate-300/80 text-slate-700"
        }`}
        title="Change playback speed"
      >
        {speed}x
      </button>
    </div>
  );
}

interface LumaCaptionsDrawerProps {
  history: CaptionTurn[];
  liveCaption: string;
  isSpeaking: boolean;
  isProcessing: boolean;
  phase?: AgentPhase;
  /** Shown as a distinct prompt while a destructive action awaits a yes/no. */
  awaitingConfirmation?: boolean;
  editingImageId?: string | null;
  /** Images being generated right now, drawn as placeholder cards. */
  pendingImages?: PendingImageJob[];
  onSelectImageForEdit?: (image: GeneratedChatImage) => void;
  onApplyGeneratedImage?: (image: GeneratedChatImage) => void;
}

const inch = (n: number) => `${Math.round(n)}"`;

/** Size and key build facts of the 3D model, shown under the image. */
function specSummary(img: GeneratedChatImage): string {
  if (img.objectSpec) {
    const s = img.objectSpec;
    return `${inch(s.width)} W × ${inch(s.depth)} D × ${inch(s.height)} H`;
  }
  if (img.applianceSpec) return describeApplianceSpec(img.applianceSpec);
  if (img.cabinetSpec) {
    const s = img.cabinetSpec;
    const sink = s.sinkBasins
      ? ` · ${s.sinkBasins === 1 ? "single" : "double"}-basin sink${s.faucet ? " with faucet" : ""}`
      : "";
    return `${inch(s.width)} W × ${inch(s.depth)} D × ${inch(s.height)} H · ${s.frontStyle.replace(/_/g, " ")} · ${s.finishColor}${sink}`;
  }
  if (img.doorSpec) {
    const s = img.doorSpec;
    return `${inch(s.width)} W × ${inch(s.height)} H · ${s.leafCount === 2 ? "double" : "single"} · ${s.leafColor}`;
  }
  if (img.windowSpec) {
    const s = img.windowSpec;
    return `${inch(s.width)} W × ${inch(s.height)} H · ${s.windowType.replace(/_/g, " ")}${s.unitCount > 1 ? ` ×${s.unitCount}` : ""} · ${s.frameColor}`;
  }
  if (img.ceilingSpec) {
    const s = img.ceilingSpec;
    return `${s.style.replace(/_/g, " ")}${s.style === "coffered" || s.style === "beamed" ? ` · ${inch(s.cofferSize)} bays` : ""}${s.centerFixture !== "none" ? ` · ${s.centerFixture.replace(/_/g, " ")}` : ""}`;
  }
  return "";
}

export function getApplyButtonLabel(
  itemType: string,
  appliedTarget?: string,
  hasModel?: boolean,
  hasAppliance?: boolean,
): string {
  if (appliedTarget) {
    if (appliedTarget === "3D Cabinet") return "Placed";
    return hasModel || hasAppliance ? `Placed ${appliedTarget}` : `Placed in ${appliedTarget}`;
  }
  if (hasModel) return "Place 3D Model";
  if (hasAppliance) return "Place 3D Appliance";
  const lower = itemType.trim().toLowerCase();
  if (/cabinet|\bisland\b|\bpantry\b/.test(lower)) return "Place";
  if (/\bwindows?\b/.test(lower)) return "Apply to Window";
  if (/\bdoors?\b/.test(lower)) return "Apply to Door";
  if (lower.includes("ceiling")) return "Place in Ceiling";
  if (lower.includes("counter")) return "Use Countertop";
  if (lower.includes("floor")) return "Place in Flooring";
  if (lower.includes("backsplash")) return "Place in Backsplash";
  if (lower.includes("wall finish") || lower === "wall") return "Place on Walls";
  return "Place in Design";
}

/** Small brand avatar shown beside every assistant message. */
export function AssistantAvatar({ pulse = false }: { pulse?: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0a5cad] to-[#002f5e] text-[13px] leading-none text-white shadow-sm ring-2 ring-white ${
        pulse ? "animate-pulse" : ""
      }`}
    >
      <DesignAssistantMark className="h-5 w-5" />
    </span>
  );
}

/** Renders **bold** spans inside a line of text. */
function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={`${keyPrefix}-${i}`} className="font-semibold text-slate-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={`${keyPrefix}-${i}`}>{part}</React.Fragment>
    ),
  );
}

const BULLET_RE = /^\s*(?:[-•*]|\d+[.)])\s+/;

/** Light formatting for assistant replies: paragraphs, bullet / numbered lists and bold. */
function FormattedText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length === 0) return;
    const k = `p${blocks.length}`;
    blocks.push(
      <p key={k}>
        {para.map((l, i) => (
          <React.Fragment key={i}>
            {i > 0 && <br />}
            {renderInline(l, `${k}-${i}`)}
          </React.Fragment>
        ))}
      </p>,
    );
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const k = `l${blocks.length}`;
    const items = list.items.map((item, i) => (
      <li key={i} className="flex gap-2">
        <span
          aria-hidden
          className={
            list!.ordered
              ? "min-w-[1rem] shrink-0 text-[11px] font-semibold tabular-nums text-[#003f7d]"
              : "mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#003f7d]/60"
          }
        >
          {list!.ordered ? `${i + 1}.` : ""}
        </span>
        <span className="min-w-0">{renderInline(item, `${k}-${i}`)}</span>
      </li>
    ));
    blocks.push(
      list.ordered ? (
        <ol key={k} className="space-y-1">
          {items}
        </ol>
      ) : (
        <ul key={k} className="space-y-1">
          {items}
        </ul>
      ),
    );
    list = null;
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushPara();
      flushList();
      continue;
    }
    if (BULLET_RE.test(line)) {
      flushPara();
      const ordered = /^\s*\d/.test(line);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push(line.replace(BULLET_RE, ""));
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();

  return <div className="space-y-2">{blocks}</div>;
}

export function LumaCaptionsDrawer({
  history,
  liveCaption,
  isSpeaking,
  isProcessing,
  phase = "thinking",
  awaitingConfirmation = false,
  editingImageId,
  pendingImages = [],
  onSelectImageForEdit,
  onApplyGeneratedImage,
}: LumaCaptionsDrawerProps) {
  const pendingSlots = pendingImages.flatMap((job) =>
    Array.from({ length: Math.max(0, job.total - job.done) }, (_, i) => ({
      key: `${job.id}-${i}`,
      label: job.isEdit
        ? "Updating image"
        : job.total > 1
          ? `Creating ${job.label.toLowerCase()} image ${job.done + i + 1} of ${job.total}`
          : `Creating ${job.label.toLowerCase()} image`,
    })),
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tailStart = Math.max(0, history.length - 60);
  const displayTurns = history.filter(
    (turn, idx) => idx >= tailStart || Boolean(turn.generatedImage),
  );

  const lastAssistantText =
    [...displayTurns].reverse().find((t) => t.sender === "assistant")?.text || "";
  const showStreamingDraft =
    isSpeaking &&
    Boolean(liveCaption.trim()) &&
    liveCaption.trim() !== lastAssistantText.trim();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [displayTurns.length, liveCaption, isProcessing, pendingSlots.length]);

  return (
    <div
      ref={scrollRef}
      className="w-full flex-1 min-h-0 overflow-x-hidden overflow-y-auto px-1 py-2 text-left luma-chat-scroll"
    >
      {displayTurns.length === 0 && !isProcessing && (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
          <AssistantAvatar />
          <p className="text-[13px] font-semibold text-slate-800">How can I help with your design?</p>
          <p className="text-[11.5px] leading-relaxed text-slate-500">
            Ask me to add cabinets, change finishes, or show you options from the catalog.
          </p>
        </div>
      )}

      {displayTurns.map((turn, idx) => {
        const isUser = turn.sender === "user";
        const prev = displayTurns[idx - 1];
        const startsGroup = !prev || prev.sender !== turn.sender;
        const failed = turn.receipt?.filter((r) => !r.ok).length ?? 0;
        const isGeneratedImageTitle =
          Boolean(turn.generatedImage) &&
          turn.text.trim() === turn.generatedImage?.title.trim();
        return (
          <div
            key={turn.id || `${idx}-${turn.sender}`}
            className={`flex gap-2 luma-msg-enter ${isUser ? "justify-end" : "justify-start"} ${
              startsGroup ? (idx === 0 ? "" : "mt-4") : "mt-1.5"
            }`}
          >
            {!isUser &&
              (startsGroup ? <AssistantAvatar /> : <span aria-hidden className="w-7 shrink-0" />)}
            <div className={`flex w-full min-w-0 flex-col ${isUser ? "items-end max-w-[82%]" : "items-start max-w-[calc(100%-2.25rem)]"}`}>
              {startsGroup && !isUser && (
                <span className="mb-1 px-0.5 text-[10.5px] font-semibold text-slate-500">
                  RS Remodeling AI
                </span>
              )}
            <div
              className={`min-w-0 max-w-full px-3.5 py-2.5 text-[12.5px] leading-relaxed break-words ${
                turn.generatedImage ? "w-full" : ""
              } ${
                isUser
                  ? "bg-[#003f7d] text-white rounded-2xl rounded-br-md shadow-sm whitespace-pre-wrap"
                  : turn.generatedImage
                    ? "bg-transparent text-slate-700"
                    : "bg-white text-slate-700 rounded-2xl rounded-tl-md shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              }`}
            >
              {turn.audioUrl && (
                <div className={turn.text && !turn.isVoiceMessage ? "mb-1.5 pb-1.5 border-b border-current/15" : ""}>
                  <VoiceMessageAudioBar
                    audioUrl={turn.audioUrl}
                    waveform={turn.waveform}
                    durationSec={turn.durationSec}
                    isUser={isUser}
                  />
                </div>
              )}
              {isUser && turn.isVoiceMessage && !turn.audioUrl && (
                <div className={turn.text ? "mb-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-white/85" : "flex items-center gap-1.5 text-[11.5px] font-medium text-white/85"}>
                  <AudioLines className="h-4 w-4" aria-hidden="true" />
                  <span>Voice message</span>
                </div>
              )}
              {turn.text &&
                (isUser && turn.isVoiceMessage ? (
                  <details className="text-[11.5px]">
                    <summary className="cursor-pointer font-medium text-white/75 hover:text-white">
                      Show transcript
                    </summary>
                    <p className="mt-1 border-t border-white/20 pt-1.5">
                      {turn.text}
                    </p>
                  </details>
                ) : isUser ? (
                  <div>{turn.text}</div>
                ) : (
                  <div className={isGeneratedImageTitle ? "font-bold text-slate-900" : ""}>
                    <FormattedText text={turn.text} />
                  </div>
                ))}
              {!isUser && turn.receipt && turn.receipt.length > 0 && (
                <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-2.5 py-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Changes applied
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-px text-[10px] font-semibold ${
                        failed > 0 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {failed > 0
                        ? `${turn.receipt.length - failed}/${turn.receipt.length} done`
                        : `${turn.receipt.length} done`}
                    </span>
                  </div>
                  <ul className="space-y-1 px-2.5 py-2" aria-label="Changes applied">
                    {turn.receipt.slice(0, 8).map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-[11.5px] leading-snug text-slate-700">
                        <span
                          aria-hidden
                          className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                            r.ok ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                          }`}
                        >
                          {r.ok ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : <X className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span className="sr-only">{r.ok ? "Done:" : "Failed:"}</span>
                        <span className={r.ok ? "" : "text-rose-700"}>{r.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {turn.generatedImage && (
                <div className="mt-2 w-full min-w-0 max-w-full space-y-2 overflow-hidden">
                  <div className="relative w-full max-w-full overflow-hidden">
                    <img
                      src={turn.generatedImage.imageDataUrl}
                      alt={turn.generatedImage.title || turn.generatedImage.itemType}
                      className="block h-auto w-full object-contain"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-700 border border-slate-200/80 shadow-2xs">
                      {turn.generatedImage.itemType}
                    </span>
                    {(turn.generatedImage.objectSpec ||
                      turn.generatedImage.ceilingSpec ||
                      turn.generatedImage.doorSpec ||
                      turn.generatedImage.windowSpec ||
                      turn.generatedImage.cabinetSpec ||
                      turn.generatedImage.applianceSpec) && (
                      <span className="absolute top-1.5 right-1.5 rounded-md bg-[#003f7d] px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow-2xs">
                        {turn.generatedImage.ceilingSpec
                          ? "3D ceiling ready"
                          : turn.generatedImage.doorSpec
                            ? "3D door ready"
                            : turn.generatedImage.windowSpec
                              ? "3D window ready"
                              : turn.generatedImage.cabinetSpec
                                ? "3D cabinet ready"
                                : turn.generatedImage.applianceSpec
                                ? "3D appliance ready"
                                : "3D model ready"}
                      </span>
                    )}
                  </div>
                  {specSummary(turn.generatedImage) && (
                    <div className="break-words text-[10px] text-slate-500">{specSummary(turn.generatedImage)}</div>
                  )}
                  {!turn.generatedImage.objectSpec && turn.generatedImage.objectSpecNote && (
                    <div className="text-[10px] text-amber-700">
                      {turn.generatedImage.objectSpecNote}
                    </div>
                  )}
                  {turn.generatedImage.applianceSpecNote && !turn.generatedImage.applianceSpec && (
                    <div className="text-[10px] text-amber-700">
                      {turn.generatedImage.applianceSpecNote}
                    </div>
                  )}
                  {turn.generatedImage.archSpecNote && (
                    <div className="text-[10px] text-amber-700">
                      {turn.generatedImage.archSpecNote}
                    </div>
                  )}
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {onSelectImageForEdit && (
                      <button
                        type="button"
                        onClick={() => onSelectImageForEdit(turn.generatedImage!)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                          editingImageId === turn.generatedImage.id
                            ? "border-[#003f7d] bg-[#003f7d] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                        title="Refine or edit this image with a follow-up prompt"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>
                          {editingImageId === turn.generatedImage.id ? "Editing" : "Edit"}
                        </span>
                      </button>
                    )}
                    {onApplyGeneratedImage && (
                      <button
                        type="button"
                        onClick={() => onApplyGeneratedImage(turn.generatedImage!)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold bg-[#003f7d] hover:bg-[#002f5e] text-white transition-colors cursor-pointer"
                        title={turn.generatedImage.objectSpec ? "Place this as a 3D model in the room" : "Place this generated design into 2D & 3D"}
                      >
                        <Layers className="w-3 h-3" />
                        <span>
                          {getApplyButtonLabel(
                            turn.generatedImage.itemType,
                            turn.generatedImage.appliedTarget,
                            Boolean(turn.generatedImage.objectSpec),
                            Boolean(turn.generatedImage.applianceSpec),
                          )}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
            </div>
          </div>
        );
      })}

      {awaitingConfirmation && !isProcessing && (
        <div
          role="status"
          className="mx-auto mt-4 flex w-fit items-center gap-1.5 px-3 py-1 rounded-full border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-medium"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden />
          Waiting for your confirmation
        </div>
      )}

      {showStreamingDraft && (
        <div className="mt-4 flex gap-2 justify-start">
          <AssistantAvatar pulse />
          <div className="max-w-[86%] px-3.5 py-2.5 rounded-2xl rounded-tl-md bg-white text-slate-700 text-[12.5px] leading-relaxed">
            {liveCaption}
            <span className="ml-0.5 inline-block h-3 w-[2px] translate-y-0.5 bg-[#003f7d]/60 animate-pulse" aria-hidden />
          </div>
        </div>
      )}

      {pendingSlots.length > 0 && (
        <div className="mt-4 flex gap-2 justify-start" role="status" aria-live="polite">
          <AssistantAvatar pulse />
          <div className="w-[86%] space-y-2">
            {pendingSlots.map((slot) => (
              <div
                key={slot.key}
                data-testid="image-placeholder"
                className="rounded-2xl rounded-tl-md border border-slate-200/80 bg-white p-2"
              >
                <div className="luma-skeleton h-52 w-full rounded-lg">
                  <span className="sr-only">{slot.label}</span>
                </div>
                <div className="mt-2 space-y-1.5 px-0.5 pb-0.5" aria-hidden>
                  <div className="luma-skeleton h-2.5 w-2/3 rounded-full" />
                  <div className="luma-skeleton h-7 w-full rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isProcessing && !showStreamingDraft && pendingSlots.length === 0 && (
        <div className="mt-4 flex gap-2 justify-start">
          <AssistantAvatar pulse />
          <div
            role="status"
            aria-live="polite"
            className="flex items-center px-4 py-3 rounded-2xl rounded-tl-md bg-white"
          >
            <span className="flex items-center gap-1" aria-hidden>
              <span className="w-1.5 h-1.5 rounded-full bg-[#003f7d]/70 animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#003f7d]/70 animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#003f7d]/70 animate-bounce" />
            </span>
            <span className="sr-only">{PHASE_LABEL[phase === "idle" ? "thinking" : phase]}</span>
          </div>
        </div>
      )}
    </div>
  );
}

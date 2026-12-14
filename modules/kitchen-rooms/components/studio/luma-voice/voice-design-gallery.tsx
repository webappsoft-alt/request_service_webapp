"use client";

import React, { useState } from "react";
import { ArrowLeft, Check, Layers, Mic, MicOff, X } from "lucide-react";
import {
  getApplyButtonLabel,
  type GeneratedChatImage,
  type PendingImageJob,
  type CaptionTurn,
} from "./luma-captions-drawer";

interface GeneratedDesignsPageProps {
  /** The latest set of generated designs (options 1..N). */
  images: GeneratedChatImage[];
  /** Image requests still running; one skeleton card per missing image. */
  pending: PendingImageJob[];
  onApply: (image: GeneratedChatImage) => void;
  onBack: () => void;
  /** Voice call status shown in the footer ("Listening…", "Speaking…"). */
  statusLabel: string;
  /** What the assistant is saying right now. */
  caption?: string;
  isCallActive: boolean;
  onToggleMic: () => void;
}

const titleCase = (s: string) => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function selectGeneratedDesigns(
  turns: CaptionTurn[],
  imageIds: string[],
): GeneratedChatImage[] {
  const imagesById = new Map<string, GeneratedChatImage>();
  for (const turn of turns) {
    if (turn.generatedImage) {
      imagesById.set(turn.generatedImage.id, turn.generatedImage);
    }
  }
  return imageIds.flatMap((id) => {
    const image = imagesById.get(id);
    return image ? [image] : [];
  });
}

/**
 * Generated designs on their own page of the assistant panel (like the
 * catalog shelf), so voice requests such as "generate door designs" open a
 * gallery of options the user can compare and apply by voice or by tap.
 */
export function GeneratedDesignsPage({
  images,
  pending,
  onApply,
  onBack,
  statusLabel,
  caption,
  isCallActive,
  onToggleMic,
}: GeneratedDesignsPageProps) {
  const [preview, setPreview] = useState<GeneratedChatImage | null>(null);
  const placeholders = pending.reduce((n, job) => n + Math.max(0, job.total - job.done), 0);
  const multiple = images.length + placeholders > 1;
  const kind = pending[0]?.label || images[0]?.itemType || "";
  const title = kind && kind !== "design" ? `${titleCase(kind)} Designs` : "Generated Designs";

  return (
    <div className="pointer-events-auto relative w-full max-w-[412px] sm:w-[404px] h-[calc(100dvh-11rem)] sm:h-full max-h-[calc(100dvh-11rem)] sm:max-h-full bg-white rounded-[28px] p-4 border border-slate-200/80 ring-1 ring-slate-900/[0.06] shadow-[0_24px_64px_-12px_rgba(0,35,80,0.22),0_4px_20px_-4px_rgba(15,23,42,0.08)] flex flex-col overflow-hidden luma-panel-enter">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-xs font-medium text-slate-700 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#003f7d]" />
          <span>Back to voice</span>
        </button>
        <span className="text-xs font-semibold text-slate-900 truncate">{title}</span>
      </div>

      {multiple && images.length > 0 && (
        <p className="mb-2 shrink-0 text-left text-[11px] text-slate-500">
          Tap a design or say <span className="font-semibold text-slate-700">“apply option 2”</span>.
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-2.5">
          {images.map((img, i) => {
            const applied = Boolean(img.appliedTarget);
            return (
              <div
                key={img.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition-colors luma-msg-enter ${
                  applied ? "border-emerald-300" : "border-slate-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreview(img)}
                  className="relative block w-full cursor-zoom-in"
                  title="View larger"
                >
                  <img
                    src={img.imageDataUrl}
                    alt={img.title || img.itemType}
                    className="block aspect-square w-full object-cover"
                  />
                  {multiple && (
                    <span className="absolute left-1.5 top-1.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-2xs">
                      Option {i + 1}
                    </span>
                  )}
                  {applied && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
                <div className="space-y-1.5 p-2">
                  <p className="truncate text-left text-[11px] font-semibold text-slate-800" title={img.title}>
                    {img.title.replace(/\s*\(Option \d+\)\s*$/i, "")}
                  </p>
                  <button
                    type="button"
                    onClick={() => onApply(img)}
                    className={`flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      applied
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "bg-[#003f7d] text-white hover:bg-[#002f5e]"
                    }`}
                  >
                    <Layers className="h-3 w-3 shrink-0" />
                    <span className="truncate">
                      {getApplyButtonLabel(
                        img.itemType,
                        img.appliedTarget,
                        Boolean(img.objectSpec),
                        Boolean(img.applianceSpec),
                      )}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
          {Array.from({ length: placeholders }).map((_, i) => (
            <div
              key={`pending-${i}`}
              data-testid="image-placeholder"
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="luma-skeleton aspect-square w-full">
                <span className="sr-only">Creating design</span>
              </div>
              <div className="space-y-1.5 p-2" aria-hidden>
                <div className="luma-skeleton h-2.5 w-3/4 rounded-full" />
                <div className="luma-skeleton h-6 w-full rounded-lg" />
              </div>
            </div>
          ))}
        </div>
        {images.length === 0 && placeholders === 0 && (
          <p className="mt-8 text-center text-[12px] text-slate-400">
            No designs yet. Ask, for example, “generate 3 door designs”.
          </p>
        )}
      </div>

      {/* Voice footer: status, what the assistant says, mic */}
      <div className="mt-3 flex shrink-0 items-center gap-3 border-t border-slate-100 pt-3 text-left">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-[#003f7d]">{statusLabel}</p>
          {caption && <p className="line-clamp-2 text-[11.5px] leading-snug text-slate-500">{caption}</p>}
        </div>
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all cursor-pointer active:scale-95 ${
            isCallActive
              ? "bg-gradient-to-br from-[#0a5cad] to-[#002f5e] text-white shadow-[0_8px_20px_-6px_rgba(0,63,125,0.6)]"
              : "border border-slate-200 bg-white text-[#003f7d] shadow-sm"
          }`}
          title={isCallActive ? "Pause voice mic" : "Activate voice mic"}
          aria-label={isCallActive ? "Pause voice mic" : "Activate voice mic"}
        >
          {isCallActive ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
        </button>
      </div>

      {preview && (
        <div
          className="absolute inset-x-4 top-16 z-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
          role="dialog"
          aria-label={preview.title}
        >
          <img src={preview.imageDataUrl} alt={preview.title} className="block max-h-80 w-full bg-slate-50 object-contain" />
          <div className="flex items-center justify-between gap-2 p-2">
            <p className="truncate text-[11.5px] font-semibold text-slate-800">{preview.title}</p>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

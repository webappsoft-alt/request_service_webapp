"use client";

import React, { useState } from "react";
import { Check, Crosshair, Loader2, MapPin, MessageSquare, RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { ChangeOrderItem, DesignMarkupPin, ProposalApproval } from "@/modules/kitchen-rooms/types/design";

interface ClientFeedbackSidebarProps {
  approval?: ProposalApproval;
  activeChangeOrder?: ChangeOrderItem | null;
  onClose: () => void;
  onFocusObject?: (objectId: string) => void;
  onMarkPinDone: (pinId: string) => void;
  onRejectPin: (pinId: string, reason: string) => void;
  onReopenPin: (pinId: string) => void;
  onMarkFeedbackDone: () => void;
  onRejectFeedback: (reason: string) => void;
  onReopenFeedback: () => void;
  onApplyAllWithAI?: () => void;
  isApplyingAiChanges?: boolean;
}

export function ClientFeedbackSidebar({
  approval,
  activeChangeOrder,
  onClose,
  onFocusObject,
  onMarkPinDone,
  onRejectPin,
  onReopenPin,
  onMarkFeedbackDone,
  onRejectFeedback,
  onReopenFeedback,
  onApplyAllWithAI,
  isApplyingAiChanges = false,
}: ClientFeedbackSidebarProps) {
  const [rejectingPinId, setRejectingPinId] = useState<string | null>(null);
  const [pinRejectReason, setPinRejectReason] = useState("");
  const [isRejectingOverall, setIsRejectingOverall] = useState(false);
  const [overallRejectReason, setOverallRejectReason] = useState("");
  const [showAllPins, setShowAllPins] = useState(false);

  const allPins: DesignMarkupPin[] = approval?.markupPins || [];
  const coScopedPins = activeChangeOrder
    ? allPins.filter(
        (p) =>
          p.changeOrderId === activeChangeOrder.id ||
          activeChangeOrder.sourceCommentIds?.includes(p.id),
      )
    : allPins;
  const pins =
    activeChangeOrder && !showAllPins && coScopedPins.length > 0
      ? coScopedPins
      : allPins;
  const hasFeedback = Boolean(approval?.clientFeedback);
  const overallStatus = approval?.clientFeedbackStatus || "open";
  const openCount =
    pins.filter((p) => !p.resolved && p.resolutionStatus !== "done" && p.resolutionStatus !== "rejected").length +
    (hasFeedback && overallStatus === "open" ? 1 : 0);

  return (
    <aside className="w-full lg:w-[340px] shrink-0 h-full bg-white rounded-lg border border-[#003f7d]/20 shadow-xs flex flex-col overflow-hidden z-30">
      {/* Header */}
      <div className="bg-[#003f7d] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold truncate">
              {activeChangeOrder
                ? `${activeChangeOrder.number} · Client Changes`
                : "Client Change Requests"}
            </h3>
            <p className="text-[11px] text-white/75 truncate">
              {openCount > 0
                ? `${openCount} pending action${openCount > 1 ? "s" : ""}`
                : "All items reviewed"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md hover:bg-white/15 cursor-pointer shrink-0"
          aria-label="Close client feedback sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Feedback & Comments List */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/50 text-xs">
        {activeChangeOrder && (
          <div className="bg-[#003f7d]/5 border border-[#003f7d]/20 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#003f7d] truncate">
                {activeChangeOrder.number} · {activeChangeOrder.title}
              </span>
              {allPins.length > coScopedPins.length && (
                <button
                  type="button"
                  onClick={() => setShowAllPins((v) => !v)}
                  className="text-[10px] font-semibold text-[#003f7d] hover:underline cursor-pointer shrink-0"
                >
                  {showAllPins ? "CO Only" : `Show All (${allPins.length})`}
                </button>
              )}
            </div>
            {(activeChangeOrder.clientNotes || activeChangeOrder.reason) && (
              <p className="text-[11px] text-slate-700 whitespace-pre-wrap leading-relaxed">
                {activeChangeOrder.clientNotes || activeChangeOrder.reason}
              </p>
            )}
          </div>
        )}
        {/* Overall Client Request */}
        {hasFeedback && (
          <div className="bg-white border border-[#003f7d]/20 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#003f7d]">
                Overall Request
                {approval?.signerName ? ` · ${approval.signerName}` : ""}
              </span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  overallStatus === "done"
                    ? "bg-[#003f7d] text-white border-[#003f7d]"
                    : overallStatus === "rejected"
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-[#003f7d]/10 text-[#003f7d] border-[#003f7d]/25"
                }`}
              >
                {overallStatus === "done"
                  ? "Done"
                  : overallStatus === "rejected"
                    ? "Rejected"
                    : "Open"}
              </span>
            </div>

            <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
              {approval?.clientFeedback}
            </p>

            {overallStatus === "rejected" && approval?.ownerReply && (
              <div className="rounded-lg bg-red-50/70 border border-red-200/70 px-2.5 py-2 text-[11px] text-red-900">
                <span className="font-semibold">Reject Reason: </span>
                <span>{approval.ownerReply}</span>
              </div>
            )}

            {overallStatus === "open" ? (
              isRejectingOverall ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const reason = overallRejectReason.trim();
                    if (!reason) return;
                    onRejectFeedback(reason);
                    setOverallRejectReason("");
                    setIsRejectingOverall(false);
                  }}
                  className="space-y-2 pt-1 border-t border-slate-100"
                >
                  <textarea
                    required
                    rows={2}
                    autoFocus
                    value={overallRejectReason}
                    onChange={(e) => setOverallRejectReason(e.target.value)}
                    placeholder="Enter reason for rejecting this request..."
                    className="w-full rounded-lg bg-slate-50 border border-[#003f7d]/25 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#003f7d] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsRejectingOverall(false);
                        setOverallRejectReason("");
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!overallRejectReason.trim()}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Confirm Reject
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={onMarkFeedbackDone}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#003f7d] hover:bg-[#002f5e] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>Mark Done</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRejectingOverall(true)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 text-[11px] font-semibold cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Reject</span>
                  </button>
                </div>
              )
            ) : (
              <div className="flex justify-end pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onReopenFeedback}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#003f7d] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reopen</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Item Comments */}
        {pins.length === 0 && !hasFeedback ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 text-center text-slate-500">
            No client change requests or item comments yet.
          </div>
        ) : (
          [...pins]
            .map((pin, idx) => ({ pin, number: idx + 1 }))
            .sort(
              (a, b) =>
                new Date(b.pin.createdAt).getTime() -
                new Date(a.pin.createdAt).getTime(),
            )
            .map(({ pin, number }) => {
            const status =
              pin.resolutionStatus ||
              (pin.resolved ? "done" : "open");
            const isRejectFormOpen = rejectingPinId === pin.id;

            return (
              <div
                key={pin.id}
                className="bg-white border border-[#003f7d]/20 rounded-xl p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <span className="font-semibold text-[#003f7d] block truncate">
                      #{number} · {pin.objectName || "General Comment"}
                    </span>
                    {!pin.objectName && !pin.objectId && pin.point && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-medium">
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">
                          {pin.point.label ||
                            `${(pin.point.x / 12).toFixed(1)}' × ${((pin.point.z ?? pin.point.y) / 12).toFixed(1)}'`}
                        </span>
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 block">
                      {pin.author} ·{" "}
                      {new Date(pin.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                      status === "done"
                        ? "bg-[#003f7d] text-white border-[#003f7d]"
                        : status === "rejected"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-[#003f7d]/10 text-[#003f7d] border-[#003f7d]/25"
                    }`}
                  >
                    {status === "done"
                      ? "Done"
                      : status === "rejected"
                        ? "Rejected"
                        : "Open"}
                  </span>
                </div>

                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {pin.comment}
                </p>

                {pin.objectId && onFocusObject && (
                  <button
                    type="button"
                    onClick={() => onFocusObject(pin.objectId!)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#003f7d] hover:underline cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>Focus Item on Canvas</span>
                  </button>
                )}

                {status === "rejected" && pin.resolutionReason && (
                  <div className="rounded-lg bg-red-50/70 border border-red-200/70 px-2.5 py-2 text-[11px] text-red-900">
                    <span className="font-semibold">Reject Reason: </span>
                    <span>{pin.resolutionReason}</span>
                  </div>
                )}

                {status === "open" ? (
                  isRejectFormOpen ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const reason = pinRejectReason.trim();
                        if (!reason) return;
                        onRejectPin(pin.id, reason);
                        setPinRejectReason("");
                        setRejectingPinId(null);
                      }}
                      className="space-y-2 pt-1.5 border-t border-slate-100"
                    >
                      <textarea
                        required
                        rows={2}
                        autoFocus
                        value={pinRejectReason}
                        onChange={(e) => setPinRejectReason(e.target.value)}
                        placeholder="Give reason for rejecting this comment..."
                        className="w-full rounded-lg bg-slate-50 border border-[#003f7d]/25 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#003f7d] focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingPinId(null);
                            setPinRejectReason("");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!pinRejectReason.trim()}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Confirm Reject
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2 pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onMarkPinDone(pin.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#003f7d] hover:bg-[#002f5e] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark Done</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingPinId(pin.id);
                          setPinRejectReason("");
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 text-[11px] font-semibold cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )
                ) : (
                  <div className="flex justify-end pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onReopenPin(pin.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#003f7d] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reopen</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer CTA */}
      {onApplyAllWithAI && openCount > 0 && (
        <div className="p-3 border-t border-slate-200/80 bg-white shrink-0">
          <Button
            type="button"
            size="sm"
            disabled={isApplyingAiChanges}
            onClick={onApplyAllWithAI}
            className="w-full h-9 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shadow-none gap-1.5 disabled:opacity-70"
          >
            {isApplyingAiChanges ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isApplyingAiChanges
                ? "Applying AI Changes..."
                : "Apply All Changes with AI"}
            </span>
          </Button>
        </div>
      )}
    </aside>
  );
}

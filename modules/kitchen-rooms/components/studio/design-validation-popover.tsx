"use client";

import React, { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
  MapPin,
  Wand2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { DesignObject, DesignValidationIssue, ProjectDesign } from "@/modules/kitchen-rooms/types/design";
import { validateProjectDesign } from "@/modules/kitchen-rooms/lib/validation/design-validator";
import { computeCountertopRuns } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";
import { autoFixIssue, autoFixAllIssues } from "@/modules/kitchen-rooms/lib/validation/design-autofix";

interface DesignValidationPopoverProps {
  project: ProjectDesign;
  onSelectObject?: (id: string) => void;
  onHighlightAlert?: (issue: DesignValidationIssue | null) => void;
  activeAlertId?: string | null;
  onUpdateProjectObjects?: (objects: DesignObject[]) => void;
}

export function DesignValidationPopover({
  project,
  onSelectObject,
  onHighlightAlert,
  activeAlertId,
  onUpdateProjectObjects,
}: DesignValidationPopoverProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const report = useMemo(() => validateProjectDesign(project), [project]);
  const countertopSummary = useMemo(
    () => computeCountertopRuns(project.objects, project.materials),
    [project.objects, project.materials]
  );

  const totalAlerts = report.errors + report.warnings;
  if (totalAlerts === 0) return null;

  const handleAlertClick = (issue: DesignValidationIssue) => {
    onHighlightAlert?.(issue);
    if (issue.objectId && onSelectObject) {
      onSelectObject(issue.objectId);
    }
  };

  const handleAutoFixSingle = (issue: DesignValidationIssue) => {
    if (!onUpdateProjectObjects) {
      toast.error("Auto-fix unavailable: update handler not provided.");
      return;
    }

    const result = autoFixIssue(project, issue);
    if (result.fixed) {
      if (result.updatedObjects) {
        onUpdateProjectObjects(result.updatedObjects);
      } else if (result.addedObject) {
        onUpdateProjectObjects([...(project.objects || []), result.addedObject]);
      }
      toast.success(result.message);
      if (activeAlertId === issue.id) {
        onHighlightAlert?.(null);
      }
    } else {
      toast.info(result.message || "Manual adjustment recommended for this issue.");
    }
  };

  const handleAutoFixAll = () => {
    if (!onUpdateProjectObjects) return;
    const { fixedCount, finalObjects } = autoFixAllIssues(project, report.issues);
    if (fixedCount > 0) {
      onUpdateProjectObjects(finalObjects);
      toast.success(`Auto-fixed ${fixedCount} issue${fixedCount === 1 ? "" : "s"} successfully!`);
      onHighlightAlert?.(null);
    } else {
      toast.info("No auto-fixable issues found.");
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] font-semibold transition-all cursor-pointer shadow-2xs ${
          report.errors > 0
            ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
            : report.warnings > 0
            ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
            : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
        }`}
        title="Parametric Fit, Clearance & Countertop Cutout Checks"
      >
        {report.errors > 0 ? (
          <ShieldAlert className="w-3.5 h-3.5 animate-pulse text-rose-600" />
        ) : report.warnings > 0 ? (
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        )}
        <span className="hidden md:inline">
          {totalAlerts > 0 ? `${totalAlerts} Fit ${totalAlerts === 1 ? "Alert" : "Alerts"}` : "Fit OK"}
        </span>
      </button>

      {/* Full-view Portalled Popover - Never clipped by toolbar overflow-x */}
      {open &&
        mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            {/* Backdrop Dismiss */}
            <div
              className="fixed inset-0 z-[99998] bg-black/10 backdrop-blur-[0.5px]"
              onClick={() => setOpen(false)}
            />

            {/* Popover Card */}
            <div className="fixed bottom-16 right-4 sm:right-28 w-[380px] max-w-[calc(100vw-32px)] max-h-[82vh] bg-white border border-slate-200 rounded-2xl shadow-2xl z-[99999] flex flex-col overflow-hidden text-left animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/90 backdrop-blur-sm">
                <div>
                  <div className="flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                    <h4 className="text-xs font-bold text-slate-900">
                      Clearance &amp; Parametric Checks
                    </h4>
                  </div>
                  <p className="text-[10.5px] text-slate-500 mt-0.5">
                    {countertopSummary.runs.length} countertop run
                    {countertopSummary.runs.length === 1 ? "" : "s"} ·{" "}
                    {countertopSummary.totalNetSqFt} net sq.ft ({countertopSummary.cutoutCount} cutouts)
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {report.issues.length > 0 && onUpdateProjectObjects && (
                    <button
                      type="button"
                      onClick={handleAutoFixAll}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[10.5px] font-bold shadow-xs transition-all cursor-pointer"
                      title="Automatically resolve all fit clearances and room bounds"
                    >
                      <Sparkles className="w-3 h-3" />
                      Auto Fix All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Issues List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {report.issues.length === 0 ? (
                  <div className="p-4 text-center text-xs text-emerald-700 bg-emerald-50/70 rounded-xl border border-emerald-200">
                    <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-600" />
                    All clearances, door swings, room bounds, and cabinet dimensions pass checks.
                  </div>
                ) : (
                  report.issues.map((issue) => {
                    const isActive = activeAlertId === issue.id;
                    const isError = issue.severity === "error";

                    return (
                      <div
                        key={issue.id}
                        className={`w-full text-left p-3 rounded-xl border transition-all ${
                          isActive
                            ? "ring-2 ring-rose-500 shadow-md bg-white border-rose-300"
                            : isError
                            ? "bg-rose-50/60 border-rose-200/80 hover:bg-rose-50"
                            : "bg-amber-50/60 border-amber-200/80 hover:bg-amber-50"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {isError ? (
                            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-[12px] font-bold text-slate-900 leading-tight">
                                {issue.title}
                              </p>
                              <span
                                className={`text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                                  isError
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {isError ? "Error" : "Warning"}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                              {issue.message}
                            </p>

                            {issue.point && (
                              <p className="text-[10px] text-slate-500 font-mono mt-1">
                                Point: ({issue.point.x}&quot;, {issue.point.y ?? 0}&quot;, {issue.point.z}&quot;)
                              </p>
                            )}

                            {issue.suggestion && (
                              <div className="text-[10.5px] text-slate-600 italic mt-1.5 bg-white/80 px-2 py-1 rounded-md border border-slate-200/60 flex items-start gap-1">
                                <span className="shrink-0 mt-0.5">💡</span>
                                <span>{issue.suggestion}</span>
                              </div>
                            )}

                            {/* Action Buttons: Spotlight & Auto Fix */}
                            <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-slate-200/60">
                              <button
                                type="button"
                                onClick={() => handleAlertClick(issue)}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[10.5px] font-bold transition-all cursor-pointer ${
                                  isActive
                                    ? "bg-blue-600 text-white shadow-xs"
                                    : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                                }`}
                                title="Spotlight landmark light at this exact point"
                              >
                                <MapPin className="w-3 h-3" />
                                {isActive ? "Spotlight Active" : "Spotlight"}
                              </button>

                              {onUpdateProjectObjects && (
                                <button
                                  type="button"
                                  onClick={() => handleAutoFixSingle(issue)}
                                  className="flex items-center gap-1.5 px-3 py-1 rounded-md text-[10.5px] font-bold text-emerald-800 bg-emerald-100/90 hover:bg-emerald-200 active:scale-95 transition-all cursor-pointer ml-auto shadow-2xs border border-emerald-300/60"
                                  title="Automatically fix this issue"
                                >
                                  <Wand2 className="w-3 h-3 text-emerald-700" />
                                  Auto Fix
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import {
  FolderOpen,
  Clock,
  ArrowRight,
  Maximize2,
  Plus,
  Layers,
  User,
  Trash2,
  Loader2,
  CookingPot,
  Bath,
} from "lucide-react";
import { toast } from "sonner";
import {
  getStoredRecentProjects,
  fetchCombinedRecentProjects,
  deleteRecentProject,
  RecentProjectItem,
} from "@/modules/kitchen-rooms/lib/projects/project-storage";
import { DeleteConfirmationModal } from "@/modules/kitchen-rooms/components/common";

interface RecentProjectsCardsViewProps {
  onLoadRecentProject: (id: string) => void;
  onCreateFromScratch: () => void;
  onBackToOverview?: () => void;
}

export const RecentProjectsCardsView: React.FC<RecentProjectsCardsViewProps> = ({
  onLoadRecentProject,
  onCreateFromScratch,
  onBackToOverview,
}) => {
  const [projects, setProjects] = useState<RecentProjectItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<RecentProjectItem | null>(null);

  useEffect(() => {
    // Populate client-side to prevent SSR hydration mismatch
    const local = getStoredRecentProjects();
    setProjects(local);
    if (local.length > 0) {
      setIsLoading(false);
    }

    let mounted = true;
    fetchCombinedRecentProjects()
      .then((combined) => {
        if (mounted) {
          setProjects(combined);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setIsLoading(false);
      });

    const handleUpdate = () => {
      if (mounted) {
        setProjects(getStoredRecentProjects());
      }
    };

    window.addEventListener("rs_projects_updated", handleUpdate);
    return () => {
      mounted = false;
      window.removeEventListener("rs_projects_updated", handleUpdate);
    };
  }, []);

  const handleOpenDelete = (e: React.MouseEvent, proj: RecentProjectItem) => {
    e.stopPropagation();
    setProjectToDelete(proj);
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    const id = projectToDelete.id;
    setDeletingId(id);
    try {
      const updated = await deleteRecentProject(id);
      setProjects(updated);
      toast.success(`Project "${projectToDelete.title}" deleted`);
      setProjectToDelete(null);
    } catch (err) {
      toast.error("Failed to delete project. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="h-full min-w-0 w-full bg-[#f8fafc] flex flex-col overflow-y-auto p-4 sm:p-6 xl:p-8 space-y-4 sm:space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner Card (Border and shadow removed as requested) */}
      <div className="bg-white rounded-2xl px-4 sm:px-6 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Recent Projects & Client Drafts
            </h2>
            {isLoading && (
              <Loader2 className="h-4 w-4 animate-spin text-[#002f5e]" />
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Jump back into active floor plans, 3D room configurations, and client revisions
          </p>
        </div>

        <button
          onClick={onCreateFromScratch}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#002f5e] hover:bg-[#002244] text-white text-xs font-bold transition-all shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Project</span>
        </button>
      </div>

      {/* Loading Skeleton Cards Grid */}
      {isLoading && projects.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6 animate-in fade-in-50 duration-200">
          {[...Array(6)].map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200/80 flex flex-col justify-between overflow-hidden animate-pulse"
            >
              <div className="h-32 bg-slate-100/70 border-b border-slate-100 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-24 bg-slate-200/70 rounded-full" />
                  <div className="h-6 w-6 bg-slate-200/70 rounded-lg" />
                </div>
                <div className="mx-auto h-7 w-36 bg-slate-200/60 rounded-lg" />
              </div>

              <div className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 bg-slate-200/70 rounded-md shrink-0" />
                  <div className="h-3.5 w-32 bg-slate-200/60 rounded" />
                </div>
                <div className="h-5 w-48 bg-slate-200/80 rounded-md" />
                <div className="h-3.5 w-full bg-slate-100 rounded" />
                <div className="flex items-center justify-between pt-2">
                  <div className="h-6 w-20 bg-slate-100 rounded-md" />
                  <div className="h-6 w-24 bg-slate-100 rounded-md" />
                </div>
              </div>

              <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex items-center justify-end">
                <div className="h-8 w-28 bg-slate-200/70 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 sm:p-12 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#f0f5fa] text-[#002f5e] flex items-center justify-center">
            <FolderOpen className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">No Projects Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              You haven&apos;t created or loaded any room projects yet. Start a new blank canvas or customize a starter template.
            </p>
          </div>
          <button
            onClick={onCreateFromScratch}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#002f5e] text-white text-xs font-bold hover:bg-[#002244] transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Project</span>
          </button>
        </div>
      ) : (
        /* Projects Cards Grid (Clean Flat Bordered Architectural Design) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
          {projects.map((proj) => (
            <div
              key={proj.id}
              onClick={() => onLoadRecentProject(proj.id)}
              className="bg-white rounded-2xl border border-slate-200/80 hover:border-[#003f7d]/60 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden group cursor-pointer"
            >
              {/* Visual Blueprint / Layout Header */}
              <div className="h-32 bg-gradient-to-br from-slate-50 via-[#f0f5fa] to-slate-100/70 border-b border-slate-100/90 relative p-3.5 flex flex-col justify-between overflow-hidden">
                {/* Subtle blueprint grid overlay */}
                <div
                  className="absolute inset-0 opacity-40 pointer-events-none"
                  style={{
                    backgroundImage: "radial-gradient(#94a3b8 1px, transparent 1px)",
                    backgroundSize: "14px 14px",
                  }}
                />

                {/* Top Badge & Delete Button Row */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#003f7d] bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full border border-blue-100 flex items-center gap-1.5">
                    {proj.category === "Kitchen" ? (
                      <CookingPot className="h-3 w-3 text-[#003f7d]" />
                    ) : (
                      <Bath className="h-3 w-3 text-[#003f7d]" />
                    )}
                    <span>{proj.type}</span>
                  </span>

                  <button
                    type="button"
                    title="Delete project"
                    onClick={(e) => handleOpenDelete(e, proj)}
                    disabled={deletingId === proj.id}
                    className="p-1.5 text-slate-400 hover:text-rose-600 bg-white/90 hover:bg-rose-50 rounded-lg border border-slate-200/70 transition-all cursor-pointer opacity-80 group-hover:opacity-100"
                  >
                    {deletingId === proj.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-500" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Center Blueprint Spec Frame */}
                <div className="relative z-10 flex items-center justify-center my-auto">
                  <div className="px-3.5 py-1.5 rounded-lg border border-slate-200/80 bg-white/90 backdrop-blur-xs flex items-center gap-2 group-hover:border-[#003f7d]/40 transition-colors">
                    <Maximize2 className="h-3.5 w-3.5 text-[#003f7d]" />
                    <span className="text-xs font-semibold text-slate-700 tracking-tight">
                      {proj.dimensions}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                    <div className="w-5 h-5 rounded-md bg-[#eef3f9] text-[#003f7d] font-bold text-[9px] flex items-center justify-center uppercase shrink-0">
                      {(proj.client || proj.title || "PR").slice(0, 2)}
                    </div>
                    <span className="truncate">{proj.client}</span>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-400 shrink-0 font-normal">{proj.revision}</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors truncate mt-1.5">
                    {proj.title}
                  </h3>

                  <p className="text-xs text-slate-500 font-normal mt-1.5 line-clamp-2 leading-relaxed">
                    {proj.summary}
                  </p>
                </div>

                {/* Specs Pills */}
                <div className="pt-2 flex items-center justify-between text-[11px] text-slate-600">
                  <span className="bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-md flex items-center gap-1.5 font-medium">
                    <Layers className="h-3 w-3 text-slate-400" />
                    <span>{proj.itemsCount} Items</span>
                  </span>

                  <span className="bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-md flex items-center gap-1.5 font-medium">
                    <Clock className="h-3 w-3 text-slate-400" />
                    <span suppressHydrationWarning>{proj.updatedAt}</span>
                  </span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLoadRecentProject(proj.id);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open Draft</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Common Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={!!projectToDelete}
        onClose={() => {
          if (!deletingId) setProjectToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        itemName={projectToDelete?.title}
        title="Delete Project?"
        confirmText="Delete"
        isLoading={!!deletingId}
      />
    </div>
  );
};

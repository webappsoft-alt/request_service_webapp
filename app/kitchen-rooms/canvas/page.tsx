"use client";

import { RoomPhotoViews } from "@/modules/kitchen-rooms/components/studio/room-photo-views";
import { kitchenPath, kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useRouter, useParams } from "next/navigation";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";
import {
  ChangeOrderItem,
  DesignObject,
  DesignValidationIssue,
} from "@/modules/kitchen-rooms/types/design";
import { ClientFeedbackSidebar } from "@/modules/kitchen-rooms/components/studio/client-feedback-sidebar";
import { Planner2D } from "@/modules/kitchen-rooms/components/editor/planner-2d";
import { Viewer3D } from "@/modules/kitchen-rooms/components/editor/viewer-3d";
import { PropertyInspector } from "@/modules/kitchen-rooms/components/editor/property-inspector";
import {
  StudioNavbar,
  StudioTab,
  DesignViewMode,
} from "@/modules/kitchen-rooms/components/studio/studio-navbar";
import { Toolbox2D } from "@/modules/kitchen-rooms/components/studio/toolbox-2d";
import { BottomToolbar2D } from "@/modules/kitchen-rooms/components/studio/bottom-toolbar-2d";
import { MaterialsSelectorView } from "@/modules/kitchen-rooms/components/studio/materials-selector-view";
import {
  EstimateProposalView,
  EstimateSubTab,
} from "@/modules/kitchen-rooms/components/studio/estimate-proposal-view";
import { ClientReviewPortal } from "@/modules/kitchen-rooms/components/studio/client-review-portal";
import {
  getAssignedWall,
  WallSelection,
} from "@/modules/kitchen-rooms/components/studio/elevation-view";
import {
  exportEstimateCSV,
  exportFloorPlanSVG,
  exportProjectPDFPackage,
} from "@/modules/kitchen-rooms/lib/export/project-exporter";
import {
  buildCommercialEstimate,
  createEstimateSnapshot,
} from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";
import { summarizeDesignDiff } from "@/modules/kitchen-rooms/lib/estimating/change-order-ai";
import { ProjectApi } from "@/modules/kitchen-rooms/lib/api/project-api";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import { getStoredRecentProjects } from "@/modules/kitchen-rooms/lib/projects/project-storage";
import type { UploadChatEditPayload } from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import { CrmProjectView } from "@/modules/kitchen-rooms/components/studio/crm-project-view";
import { UniversalNotesPanel } from "@/modules/kitchen-rooms/components/notes/universal-notes-panel";
import { AIDesignAssistantSidebar } from "@/modules/kitchen-rooms/components/studio/ai-design-assistant-sidebar";
import type {
  ActionDispatcherContext,
  Camera3DCommand,
} from "@/modules/kitchen-rooms/lib/ai/action-registry";
import {
  PREWARM_TTL_MS,
  type PrefetchedRealtimeSession,
} from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";
import { RealtimeStandby } from "@/modules/kitchen-rooms/lib/voice/realtime-standby";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";
import { executeToolCall } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { getGlobalAgentContext } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import {
  Plus,
  Sliders,
  Layers,
  Box,
  Split,
  Square,
  X,
  Lock,
  Unlock,
  GitPullRequest,
  Check,
  RotateCcw,
  Sparkles,
  Loader2,
  MessageSquare,
  Copy,
  Menu,
} from "lucide-react";
import { toast } from "sonner";
import { calculateStackedElevation, findNearestFreeFloorSpot, isFloorItem, isWallMountedItem } from "@/modules/kitchen-rooms/lib/object-stacking";

export default function CanvasPage() {
  const router = useRouter();
  const routeParams = useParams();
  const activeRouteProjectId = routeParams?.id as string | undefined;

  const {
    project,
    getLatestProject,
    setProject,
    updateDimensions,
    updateMaterials,
    addObject,
    addMultipleObjects,
    addDesignObject,
    updateObject,
    deleteObject,
    addOpening,
    updateOpening,
    deleteOpening,
    applyTemplate,
    applyTemplateInPlace,
    applyLayout,
    toggleWall,
    toggleSolidWall,
    setAllWalls,
    addIslandWall,
    clearRoom,
    loadRecentProject,
    loadProjectFromDb,
    undo,
    redo,
    canUndo,
    canRedo,
    updateProjectName,
    saveCurrentProject,
    selectedObjectId,
    setSelectedObjectId,
    selectedOpeningId,
    setSelectedOpeningId,
    beginHistoryBatch,
    endHistoryBatch,
  } = useProject();

  // Top-Level Navigation Tab (Design, Materials, Quotes, Review, Notes, etc.)
  const [activeTab, setActiveTabState] = useState<StudioTab>("design");
  const [quotesSubTab, setQuotesSubTab] = useState<EstimateSubTab>("proposal");

  const handleSelectTab = useCallback((tab: StudioTab) => {
    setActiveTabState(tab);
    if (tab !== "design") {
      setIsMobileToolboxOpen(false);
    }
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("canvas_active_tab", tab);
        const params = new URLSearchParams(window.location.search);
        if (tab !== "design") {
          params.set("step", tab);
        } else {
          params.delete("step");
        }
        const qs = params.toString();
        const targetUrl = qs
          ? `${window.location.pathname}?${qs}`
          : window.location.pathname;
        window.history.replaceState(null, "", targetUrl);
      } catch {
        // Ignore fallback
      }
    }
  }, []);

  const setActiveTab = handleSelectTab;

  const [coDraftTitle, setCoDraftTitle] = useState("");
  const [coDraftImpact, setCoDraftImpact] = useState("");
  const [coDraftReason, setCoDraftReason] = useState("");
  const [coDraftCostOverride, setCoDraftCostOverride] = useState<string | null>(
    null,
  );
  const [coDraftAmountOverride, setCoDraftAmountOverride] = useState<
    string | null
  >(null);
  const [isGeneratingCoAi, setIsGeneratingCoAi] = useState(false);
  const [isClientFeedbackOpen, setIsClientFeedbackOpen] = useState(false);
  const lastAutoOpenedFeedbackRef = useRef<string | null>(null);
  const lastClientSyncAtRef = useRef<number>(0);
  const hasUserEditedCoPricesRef = useRef(false);
  const lastSyncedCoDraftIdRef = useRef<string | null>(null);
  const lockToastCooldownRef = useRef<number>(0);

  const activeCoDraft = project.proposalApproval?.activeChangeOrderDraft;
  const isApprovedContractLocked =
    project.proposalApproval?.status === "approved" && !activeCoDraft;
  const pendingChangeOrders = useMemo(
    () => (project.changeOrders || []).filter((co) => co.status === "pending"),
    [project.changeOrders],
  );
  const activeChangeOrder = useMemo(
    () =>
      activeCoDraft?.targetChangeOrderId
        ? (project.changeOrders || []).find(
            (co) => co.id === activeCoDraft.targetChangeOrderId,
          ) || null
        : null,
    [activeCoDraft?.targetChangeOrderId, project.changeOrders],
  );

  const liveEstimate = useMemo(
    () => buildCommercialEstimate(project),
    [project],
  );

  const clientPins = useMemo(
    () => project.proposalApproval?.markupPins || [],
    [project.proposalApproval?.markupPins],
  );
  const openClientPins = useMemo(
    () =>
      clientPins.filter(
        (p) =>
          !p.resolved &&
          p.resolutionStatus !== "done" &&
          p.resolutionStatus !== "rejected",
      ),
    [clientPins],
  );
  const hasClientChangesRequested =
    project.proposalApproval?.clientDecision === "changes_requested" &&
    project.proposalApproval?.clientFeedbackStatus !== "done" &&
    project.proposalApproval?.clientFeedbackStatus !== "rejected";
  const hasClientFeedbackBar =
    Boolean(project.proposalApproval?.clientFeedback) ||
    Boolean(project.proposalApproval?.ownerReply) ||
    Boolean(project.proposalApproval?.clientFeedbackStatus) ||
    hasClientChangesRequested ||
    pendingChangeOrders.length > 0 ||
    Boolean(activeChangeOrder) ||
    clientPins.length > 0;

  useEffect(() => {
    if (hasClientChangesRequested || openClientPins.length > 0) {
      const key = `${project.id}:${project.proposalApproval?.reviewedAt || "req"}:${openClientPins.length}`;
      if (lastAutoOpenedFeedbackRef.current !== key) {
        lastAutoOpenedFeedbackRef.current = key;
        setIsClientFeedbackOpen(true);
      }
    }
  }, [
    hasClientChangesRequested,
    openClientPins.length,
    project.id,
    project.proposalApproval?.reviewedAt,
  ]);

  const handleMarkPinDone = useCallback(
    (pinId: string) => {
      setProject((prev) => ({
        ...prev,
        proposalApproval: {
          ...(prev.proposalApproval || { status: "pending" }),
          markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
            p.id === pinId
              ? {
                  ...p,
                  resolved: true,
                  resolutionStatus: "done" as const,
                  resolutionReason: undefined,
                  resolvedAt: new Date().toISOString(),
                }
              : p,
          ),
        },
        updatedAt: new Date().toISOString(),
      }));
      toast.success("Comment marked Done.");
    },
    [setProject],
  );

  const handleRejectPin = useCallback(
    (pinId: string, reason: string) => {
      setProject((prev) => ({
        ...prev,
        proposalApproval: {
          ...(prev.proposalApproval || { status: "pending" }),
          markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
            p.id === pinId
              ? {
                  ...p,
                  resolved: true,
                  resolutionStatus: "rejected" as const,
                  resolutionReason: reason,
                  resolvedAt: new Date().toISOString(),
                }
              : p,
          ),
        },
        updatedAt: new Date().toISOString(),
      }));
      toast.info("Comment marked Rejected with reason.");
    },
    [setProject],
  );

  const handleReopenPin = useCallback(
    (pinId: string) => {
      setProject((prev) => ({
        ...prev,
        proposalApproval: {
          ...(prev.proposalApproval || { status: "pending" }),
          markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
            p.id === pinId
              ? {
                  ...p,
                  resolved: false,
                  resolutionStatus: "open" as const,
                  resolutionReason: undefined,
                  resolvedAt: undefined,
                }
              : p,
          ),
        },
        updatedAt: new Date().toISOString(),
      }));
    },
    [setProject],
  );

  const handleMarkFeedbackDone = useCallback(() => {
    setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        clientFeedbackStatus: "done",
        ownerReply: undefined,
        ownerRepliedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    }));
    toast.success("Client change request marked Done.");
  }, [setProject]);

  const handleRejectFeedback = useCallback(
    (reason: string) => {
      setProject((prev) => ({
        ...prev,
        proposalApproval: {
          ...(prev.proposalApproval || { status: "pending" }),
          clientFeedbackStatus: "rejected",
          ownerReply: reason,
          ownerRepliedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      }));
      toast.info("Client change request marked Rejected with reason.");
    },
    [setProject],
  );

  const handleReopenFeedback = useCallback(() => {
    setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        clientFeedbackStatus: "open",
        ownerReply: undefined,
      },
      updatedAt: new Date().toISOString(),
    }));
  }, [setProject]);

  const handleSendUpdatedDesignToClient = useCallback(async () => {
    const existingToken = project.proposalApproval?.shareToken;
    const token =
      existingToken ||
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
        : `rev${Date.now().toString(36)}`);

    const updatedApproval = {
      ...(project.proposalApproval || { status: "pending" as const }),
      status:
        project.proposalApproval?.status === "approved"
          ? ("approved" as const)
          : ("sent" as const),
      clientDecision:
        project.proposalApproval?.clientDecision === "changes_requested"
          ? undefined
          : project.proposalApproval?.clientDecision,
      sentAt: new Date().toISOString(),
      shareToken: token,
      shareEnabled: true,
    };

    const nextProj = {
      ...project,
      status:
        project.status === "approved" || project.status === "in_production"
          ? project.status
          : ("estimate_sent" as const),
      proposalApproval: updatedApproval,
      updatedAt: new Date().toISOString(),
    };

    setProject(nextProj);
    setIsClientFeedbackOpen(false);

    if (
      nextProj.id &&
      nextProj.id !== "proj-blank" &&
      !nextProj.id.startsWith("proj-1287")
    ) {
      try {
        await ProjectApi.saveRoomDesign(nextProj.id, {
          widthInches: nextProj.dimensions?.widthInches || 168,
          lengthInches: nextProj.dimensions?.lengthInches || 144,
          heightInches: nextProj.dimensions?.heightInches || 108,
          theme: nextProj.materials?.cabinetFinish?.id || "warm_wood",
          materialsJson: nextProj.materials,
          objectsJson: nextProj.objects || [],
          wallsJson: {
            openings: nextProj.openings || [],
            activeWalls: nextProj.dimensions?.activeWalls,
          },
        });
        await ProjectApi.saveEstimate(nextProj.id, {
          subtotal: liveEstimate.summary.customerSubtotal,
          taxAmount: liveEstimate.summary.taxAmount,
          totalAmount: liveEstimate.summary.revisedContractTotal,
          marginPercent: liveEstimate.summary.grossMarginPct,
          bomItemsJson: liveEstimate.lines,
          laborJson: {
            laborHoursTotal: liveEstimate.summary.laborHoursTotal,
            laborHourlyRate: liveEstimate.settings.laborHourlyRate,
            laborSellTotal: liveEstimate.summary.laborSellTotal,
            estimateSettings: nextProj.estimateSettings,
            estimateSnapshots: nextProj.estimateSnapshots || [],
            changeOrders: nextProj.changeOrders || [],
            proposalApproval: updatedApproval,
            summary: liveEstimate.summary,
          },
          notes: `Rev ${nextProj.revision} · ${nextProj.name}`,
        });
      } catch {
        // Auto-save fallback handles transient DB failures
      }
    }

    const shareUrl = `${window.location.origin}${kitchenPath(`/share/${token}`)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Updated design saved & share link copied for client.");
    } catch {
      toast.success(`Updated design saved · Share link: /share/${token}`);
    }
  }, [liveEstimate, project, setProject]);

  const liveCoDiff = useMemo(
    () =>
      activeCoDraft
        ? summarizeDesignDiff(activeCoDraft.baselineSnapshot, {
            objects: project.objects || [],
            materials: project.materials,
            openings: project.openings || [],
            dimensions: project.dimensions,
          })
        : null,
    [
      activeCoDraft,
      project.objects,
      project.materials,
      project.openings,
      project.dimensions,
    ],
  );

  const liveCoCostDelta = activeCoDraft
    ? Number(
        (
          liveEstimate.summary.internalCostTotal -
          activeCoDraft.baseInternalCost
        ).toFixed(2),
      )
    : 0;
  const liveCoAmountDelta = activeCoDraft
    ? Number(
        (
          liveEstimate.summary.grandTotal - activeCoDraft.baseGrandTotal
        ).toFixed(2),
      )
    : 0;

  // Sync local CO form inputs whenever activeCoDraft is started/switched
  useEffect(() => {
    if (!activeCoDraft) {
      lastSyncedCoDraftIdRef.current = null;
      hasUserEditedCoPricesRef.current = false;
      setCoDraftTitle("");
      setCoDraftImpact("");
      setCoDraftReason("");
      setCoDraftCostOverride(null);
      setCoDraftAmountOverride(null);
      return;
    }
    if (lastSyncedCoDraftIdRef.current !== activeCoDraft.id) {
      lastSyncedCoDraftIdRef.current = activeCoDraft.id;
      hasUserEditedCoPricesRef.current = false;
      setCoDraftTitle(activeCoDraft.title || "");
      setCoDraftImpact(activeCoDraft.designImpact || "");
      setCoDraftReason(activeCoDraft.reason || "");
      setCoDraftCostOverride(
        typeof activeCoDraft.manualCostDelta === "number"
          ? String(activeCoDraft.manualCostDelta)
          : null,
      );
      setCoDraftAmountOverride(
        typeof activeCoDraft.manualAmountDelta === "number"
          ? String(activeCoDraft.manualAmountDelta)
          : null,
      );
    }
  }, [activeCoDraft]);

  // If the user hasn't manually overridden price inputs and makes a CAD change in 2D/3D,
  // auto-sync pricing with the live CAD delta instead of keeping stale initial values.
  const hasLiveCadPriceDiff =
    Math.abs(liveCoAmountDelta) > 0.01 || Math.abs(liveCoCostDelta) > 0.01;
  const effectiveCoCostDelta =
    coDraftCostOverride !== null &&
    (hasUserEditedCoPricesRef.current || !hasLiveCadPriceDiff)
      ? Number(coDraftCostOverride) || 0
      : liveCoCostDelta;
  const effectiveCoAmountDelta =
    coDraftAmountOverride !== null &&
    (hasUserEditedCoPricesRef.current || !hasLiveCadPriceDiff)
      ? Number(coDraftAmountOverride) || 0
      : liveCoAmountDelta;

  const notifyContractLocked = useCallback(() => {
    const now = Date.now();
    if (now - lockToastCooldownRef.current > 2800) {
      lockToastCooldownRef.current = now;
      toast.info(
        "Approved contract is locked. Start a Change Order edit or unlock draft above to modify.",
      );
    }
  }, []);

  const guardEdit = useCallback(
    <T extends (...args: any[]) => any>(fn: T) => {
      return ((...args: Parameters<T>) => {
        if (isApprovedContractLocked) {
          notifyContractLocked();
          return;
        }
        return fn(...args);
      }) as T;
    },
    [isApprovedContractLocked, notifyContractLocked],
  );

  const handleUpdateProjectObjects = useCallback(
    (newObjects: DesignObject[]) => {
      if (isApprovedContractLocked) {
        notifyContractLocked();
        return;
      }
      setProject((prev) => ({
        ...prev,
        objects: newObjects,
        updatedAt: new Date().toISOString(),
      }));
    },
    [setProject, isApprovedContractLocked, notifyContractLocked],
  );

  const handleStartDesignChangeOrder = useCallback(() => {
    hasUserEditedCoPricesRef.current = false;
    setCoDraftTitle("");
    setCoDraftImpact("");
    setCoDraftReason("");
    setCoDraftCostOverride(null);
    setCoDraftAmountOverride(null);
    setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "approved" }),
        activeChangeOrderDraft: {
          id: `co-draft-${Date.now()}`,
          startedAt: new Date().toISOString(),
          baseGrandTotal: liveEstimate.summary.grandTotal,
          baseInternalCost: liveEstimate.summary.internalCostTotal,
          baselineSnapshot: {
            objects: JSON.parse(JSON.stringify(prev.objects || [])),
            materials: JSON.parse(JSON.stringify(prev.materials)),
            openings: JSON.parse(JSON.stringify(prev.openings || [])),
            dimensions: JSON.parse(JSON.stringify(prev.dimensions)),
          },
        },
      },
      updatedAt: new Date().toISOString(),
    }));
    toast.info(
      "Change order edit mode active — update your 2D/3D design, then click Save & submit.",
    );
  }, [
    liveEstimate.summary.grandTotal,
    liveEstimate.summary.internalCostTotal,
    setProject,
  ]);

  const handleOpenChangeOrderInDesign = useCallback(
    (co: ChangeOrderItem) => {
      hasUserEditedCoPricesRef.current = false;

      setProject((prev) => {
        const currentDraft = prev.proposalApproval?.activeChangeOrderDraft;
        // Revert any unsaved draft before switching to another pending Change Order
        const cleanBase = currentDraft
          ? {
              objects: JSON.parse(
                JSON.stringify(currentDraft.baselineSnapshot.objects || []),
              ),
              materials: JSON.parse(
                JSON.stringify(currentDraft.baselineSnapshot.materials),
              ),
              openings: JSON.parse(
                JSON.stringify(currentDraft.baselineSnapshot.openings || []),
              ),
              dimensions: JSON.parse(
                JSON.stringify(currentDraft.baselineSnapshot.dimensions),
              ),
            }
          : {
              objects: JSON.parse(JSON.stringify(prev.objects || [])),
              materials: JSON.parse(JSON.stringify(prev.materials)),
              openings: JSON.parse(JSON.stringify(prev.openings || [])),
              dimensions: JSON.parse(JSON.stringify(prev.dimensions)),
            };

        const baselineSnapshot = co.beforeSnapshot
          ? JSON.parse(JSON.stringify(co.beforeSnapshot))
          : cleanBase;

        const baseEst = buildCommercialEstimate({
          ...prev,
          objects: baselineSnapshot.objects || [],
          materials: baselineSnapshot.materials,
          openings: baselineSnapshot.openings || [],
          dimensions: baselineSnapshot.dimensions,
        });

        const matchingAfterSnap = co.afterSnapshotId
          ? (prev.estimateSnapshots || []).find(
              (s) => s.id === co.afterSnapshotId,
            )?.snapshotData
          : undefined;

        const targetWorkspace = matchingAfterSnap
          ? JSON.parse(JSON.stringify(matchingAfterSnap))
          : cleanBase;

        const nextDraftId = `co-draft-${co.id}-${Date.now()}`;
        return {
          ...prev,
          objects: targetWorkspace.objects || [],
          materials: targetWorkspace.materials,
          openings: targetWorkspace.openings || [],
          dimensions: targetWorkspace.dimensions,
          proposalApproval: {
            ...(prev.proposalApproval || { status: "approved" }),
            activeChangeOrderDraft: {
              id: nextDraftId,
              targetChangeOrderId: co.id,
              targetChangeOrderNumber: co.number,
              title: co.title,
              designImpact: co.designImpact,
              reason: co.reason,
              manualCostDelta: co.costDelta,
              manualAmountDelta: co.amountDelta,
              startedAt: new Date().toISOString(),
              baseGrandTotal: baseEst.summary.grandTotal,
              baseInternalCost: baseEst.summary.internalCostTotal,
              baselineSnapshot,
            },
          },
          updatedAt: new Date().toISOString(),
        };
      });

      handleSelectTab("design");
      setIsClientFeedbackOpen(true);
      toast.info(
        `Opened ${co.number} (${co.title}) in Design studio — review client changes in the right sidebar, then Save & submit CO.`,
      );
    },
    [handleSelectTab, setProject],
  );

  const handleCancelDesignChangeOrder = useCallback(() => {
    if (!activeCoDraft) return;
    const base = activeCoDraft.baselineSnapshot;
    setCoDraftTitle("");
    setCoDraftImpact("");
    setCoDraftReason("");
    setCoDraftCostOverride(null);
    setCoDraftAmountOverride(null);
    setProject((prev) => ({
      ...prev,
      objects: JSON.parse(JSON.stringify(base.objects || [])),
      materials: JSON.parse(JSON.stringify(base.materials)),
      openings: JSON.parse(JSON.stringify(base.openings || [])),
      dimensions: JSON.parse(JSON.stringify(base.dimensions)),
      proposalApproval: prev.proposalApproval
        ? { ...prev.proposalApproval, activeChangeOrderDraft: undefined }
        : undefined,
      updatedAt: new Date().toISOString(),
    }));
    toast.info("Change order edits discarded and design reverted to baseline.");
  }, [activeCoDraft, setProject]);

  const handleAiGenerateActiveCo = useCallback(async () => {
    if (!activeCoDraft) return;
    setIsGeneratingCoAi(true);
    try {
      const res = await fetch(kitchenApiUrl("/ai/change-order"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: project.name,
          roomType: project.roomType,
          diff: liveCoDiff,
          liveCostDelta: liveCoCostDelta,
          liveAmountDelta: liveCoAmountDelta,
          currentTitle: coDraftTitle,
          currentDesignImpact: coDraftImpact,
          currentReason: coDraftReason,
          existingCostDelta: effectiveCoCostDelta,
          existingAmountDelta: effectiveCoAmountDelta,
        }),
      });
      if (!res.ok) throw new Error("AI generation failed");
      const data = await res.json();
      if (data.title) setCoDraftTitle(data.title);
      if (data.designImpact) setCoDraftImpact(data.designImpact);
      if (data.reason) setCoDraftReason(data.reason);
      if (typeof data.costDelta === "number") {
        setCoDraftCostOverride(String(data.costDelta));
      }
      if (typeof data.amountDelta === "number") {
        setCoDraftAmountOverride(String(data.amountDelta));
      }
      if (!hasLiveCadPriceDiff) {
        hasUserEditedCoPricesRef.current = true;
      }
      toast.success("AI generated change order title, description & pricing.");
    } catch {
      toast.error("Could not auto-generate change order details.");
    } finally {
      setIsGeneratingCoAi(false);
    }
  }, [
    activeCoDraft,
    coDraftImpact,
    coDraftReason,
    coDraftTitle,
    effectiveCoAmountDelta,
    effectiveCoCostDelta,
    hasLiveCadPriceDiff,
    liveCoAmountDelta,
    liveCoCostDelta,
    liveCoDiff,
    project.name,
    project.roomType,
  ]);

  const handleSaveDesignChangeOrder = useCallback(() => {
    if (!activeCoDraft) return;
    const costDelta = Number(effectiveCoCostDelta.toFixed(2));
    const delta = Number(effectiveCoAmountDelta.toFixed(2));
    const prevCount = activeCoDraft.baselineSnapshot.objects?.length || 0;
    const currCount = project.objects?.length || 0;
    const countDiff = currCount - prevCount;

    const resolvedTitle =
      coDraftTitle.trim() ||
      (liveCoDiff?.hasDesignChanges
        ? "Design layout update"
        : "Change order update");
    const resolvedImpact =
      coDraftImpact.trim() ||
      (liveCoDiff?.hasDesignChanges
        ? liveCoDiff.summaryText
        : countDiff !== 0
          ? `${countDiff > 0 ? `Adds ${countDiff}` : `Removes ${Math.abs(countDiff)}`} ${Math.abs(countDiff) === 1 ? "item" : "items"} · Updated 2D/3D layout`
          : "Updated layout, finishes, or pricing");
    const resolvedReason =
      coDraftReason.trim() || "Post-approval client change request";

    const afterSnap = createEstimateSnapshot(
      project,
      liveEstimate,
      resolvedTitle || `Change order revision (${currCount} items)`,
      "sent",
    );

    const existingTarget = activeCoDraft.targetChangeOrderId
      ? (project.changeOrders || []).find(
          (c) => c.id === activeCoDraft.targetChangeOrderId,
        )
      : undefined;

    const nextNum = (project.changeOrders?.length || 0) + 1;
    const savedNumber = existingTarget
      ? existingTarget.number
      : `CO-${String(nextNum).padStart(3, "0")}`;

    setCoDraftTitle("");
    setCoDraftImpact("");
    setCoDraftReason("");
    setCoDraftCostOverride(null);
    setCoDraftAmountOverride(null);

    setProject((prev) => {
      const prevCos = prev.changeOrders || [];
      let nextCos: ChangeOrderItem[];
      if (existingTarget) {
        nextCos = prevCos.map((co) =>
          co.id === existingTarget.id
            ? {
                ...co,
                title: resolvedTitle,
                designImpact: resolvedImpact,
                reason: resolvedReason,
                type:
                  liveCoDiff?.hasDesignChanges || co.type === "design_revision"
                    ? "design_revision"
                    : co.type,
                costDelta,
                amountDelta: delta,
                beforeSnapshot: activeCoDraft.baselineSnapshot,
                afterSnapshotId: afterSnap.id,
              }
            : co,
        );
      } else {
        const newCo: ChangeOrderItem = {
          id: `co-${Date.now()}`,
          number: savedNumber,
          title: resolvedTitle,
          designImpact: resolvedImpact,
          reason: resolvedReason,
          type: "design_revision",
          costDelta,
          amountDelta: delta,
          status: "pending",
          createdAt: new Date().toISOString(),
          beforeSnapshot: activeCoDraft.baselineSnapshot,
          afterSnapshotId: afterSnap.id,
        };
        nextCos = [newCo, ...prevCos];
      }

      return {
        ...prev,
        changeOrders: nextCos,
        estimateSnapshots: [afterSnap, ...(prev.estimateSnapshots || [])],
        proposalApproval: prev.proposalApproval
          ? { ...prev.proposalApproval, activeChangeOrderDraft: undefined }
          : undefined,
        revision: prev.revision + 1,
        updatedAt: new Date().toISOString(),
      };
    });

    setQuotesSubTab("change_orders");
    handleSelectTab("quotes");
    toast.success(
      `Saved ${savedNumber} (${delta >= 0 ? "+" : ""}${formatCurrency(delta)}) — moved to Change orders.`,
    );
  }, [
    activeCoDraft,
    coDraftImpact,
    coDraftReason,
    coDraftTitle,
    effectiveCoAmountDelta,
    effectiveCoCostDelta,
    handleSelectTab,
    liveCoDiff,
    liveEstimate,
    project,
    setProject,
  ]);

  const handleUnlockContractDraft = useCallback(() => {
    setProject((prev) => ({
      ...prev,
      status: "draft",
      proposalApproval: prev.proposalApproval
        ? {
            ...prev.proposalApproval,
            status: "pending",
            activeChangeOrderDraft: undefined,
          }
        : undefined,
      updatedAt: new Date().toISOString(),
    }));
    toast.info("Proposal unlocked for direct draft editing.");
  }, [setProject]);

  const fetchedProjectIdRef = useRef<string | null>(null);

  // Track DB loading state when opening a project from route
  const [isDbLoading, setIsDbLoading] = useState(() => {
    if (!activeRouteProjectId) return false;
    if (
      project?.id === activeRouteProjectId &&
      Array.isArray(project?.objects) &&
      project.objects.length > 0
    ) {
      return false;
    }
    if (typeof window !== "undefined") {
      try {
        const stored = getStoredRecentProjects();
        const match = stored.find((p) => p.id === activeRouteProjectId);
        if (match?.fullDesign?.objects?.length) return false;
        const saved = localStorage.getItem("rs_kitchen_project");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.id === activeRouteProjectId && parsed?.objects?.length)
            return false;
        }
      } catch {}
    }
    return true;
  });

  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isProjectLoading = Boolean(
    !isMounted ||
    isDbLoading ||
    (activeRouteProjectId && project?.id !== activeRouteProjectId),
  );

  // When visiting /canvas/[id] or on browser refresh, load total 2D & 3D project state from DB strictly ONCE
  useEffect(() => {
    if (
      activeRouteProjectId &&
      fetchedProjectIdRef.current !== activeRouteProjectId
    ) {
      fetchedProjectIdRef.current = activeRouteProjectId;
      // If the project is already loaded in memory with its placed objects, skip redundant fetch
      if (
        project?.id === activeRouteProjectId &&
        Array.isArray(project.objects) &&
        project.objects.length > 0
      ) {
        setIsDbLoading(false);
        return;
      }

      // Check if project is available in local cache for instant non-blocking hydration
      let hasLocalCache = false;
      try {
        const stored = getStoredRecentProjects();
        const match = stored.find((p) => p.id === activeRouteProjectId);
        if (match?.fullDesign?.objects?.length) {
          hasLocalCache = true;
        } else {
          const saved = localStorage.getItem("rs_kitchen_project");
          if (saved) {
            const parsed = JSON.parse(saved);
            if (
              parsed?.id === activeRouteProjectId &&
              parsed?.objects?.length
            ) {
              hasLocalCache = true;
            }
          }
        }
      } catch {}

      if (!hasLocalCache) {
        setIsDbLoading(true);
      }
      loadProjectFromDb(activeRouteProjectId).finally(() => {
        setIsDbLoading(false);
      });
    }
  }, [activeRouteProjectId, loadProjectFromDb, project?.id]);

  // Live sync client share-link updates (feedback, comments, signatures, CO decisions) on focus
  useEffect(() => {
    const targetId = activeRouteProjectId || project?.id;
    if (
      !targetId ||
      targetId === "proj-blank" ||
      targetId.startsWith("proj-1287") ||
      targetId.startsWith("proj-local-")
    ) {
      return;
    }

    const syncFromDb = async () => {
      const now = Date.now();
      if (now - lastClientSyncAtRef.current < 2000) return;
      lastClientSyncAtRef.current = now;
      try {
        const res = await ProjectApi.getProjectById(targetId);
        if (!res?.success || !res.data) return;
        const dbProj = res.data;
        const dbEstimate = Array.isArray(dbProj.estimates)
          ? dbProj.estimates[0]
          : null;
        const estMeta =
          dbEstimate?.laborJson && typeof dbEstimate.laborJson === "object"
            ? dbEstimate.laborJson
            : {};
        const dbApproval = estMeta.proposalApproval;
        const dbCos = Array.isArray(estMeta.changeOrders)
          ? estMeta.changeOrders
          : undefined;
        const dbSnaps = Array.isArray(estMeta.estimateSnapshots)
          ? estMeta.estimateSnapshots
          : undefined;
        if (!dbApproval && !dbCos) return;

        setProject((prev) => {
          if (prev.id !== targetId) return prev;
          const localApproval = prev.proposalApproval;
          const dbReviewed = dbApproval?.reviewedAt || "";
          const localReviewed = localApproval?.reviewedAt || "";
          const dbPins = dbApproval?.markupPins || [];
          const localPins = localApproval?.markupPins || [];
          const dbClientReplyCount = dbPins.reduce(
            (n: number, p: any) =>
              n +
              (p.replies?.filter((r: any) => r.role === "client").length || 0),
            0,
          );
          const localClientReplyCount = localPins.reduce(
            (n: number, p: any) =>
              n +
              (p.replies?.filter((r: any) => r.role === "client").length || 0),
            0,
          );

          const hasNewerReview = Boolean(
            dbReviewed && (!localReviewed || dbReviewed > localReviewed),
          );
          const hasNewPinsOrReplies =
            dbPins.length > localPins.length ||
            dbClientReplyCount > localClientReplyCount;
          const hasNewApproval =
            dbApproval?.status === "approved" &&
            localApproval?.status !== "approved";
          const hasCoUpdates =
            Boolean(dbCos) &&
            (dbCos.length !== (prev.changeOrders || []).length ||
              JSON.stringify(
                dbCos.map((c: any) => [c.id, c.status, c.amountDelta]),
              ) !==
                JSON.stringify(
                  (prev.changeOrders || []).map((c) => [
                    c.id,
                    c.status,
                    c.amountDelta,
                  ]),
                ));

          if (
            !hasNewerReview &&
            !hasNewPinsOrReplies &&
            !hasNewApproval &&
            !hasCoUpdates
          ) {
            return prev;
          }

          // Merge DB pin additions & client replies while preserving any local owner replies/resolved flags
          const localPinMap = new Map(localPins.map((p) => [p.id, p]));
          const mergedPins = dbPins.map((dp: any) => {
            const lp = localPinMap.get(dp.id);
            if (!lp) return dp;
            const seenReplyIds = new Set(
              (dp.replies || []).map((r: any) => r.id),
            );
            const combinedReplies = [
              ...(dp.replies || []),
              ...(lp.replies || []).filter((r) => !seenReplyIds.has(r.id)),
            ];
            return {
              ...dp,
              resolved: lp.resolved ?? dp.resolved,
              resolutionStatus: lp.resolutionStatus ?? dp.resolutionStatus,
              resolutionReason: lp.resolutionReason ?? dp.resolutionReason,
              resolvedAt: lp.resolvedAt ?? dp.resolvedAt,
              changeOrderId: dp.changeOrderId ?? lp.changeOrderId,
              replies: combinedReplies,
            };
          });

          return {
            ...prev,
            status:
              dbApproval?.status === "approved"
                ? "approved"
                : dbApproval?.clientDecision === "changes_requested"
                  ? "draft"
                  : prev.status,
            changeOrders: dbCos || prev.changeOrders,
            estimateSnapshots:
              dbSnaps && dbSnaps.length > (prev.estimateSnapshots || []).length
                ? dbSnaps
                : prev.estimateSnapshots,
            proposalApproval: {
              ...(localApproval || { status: "pending" }),
              ...dbApproval,
              clientFeedbackStatus: hasNewerReview
                ? "open"
                : localApproval?.clientFeedbackStatus ||
                  dbApproval?.clientFeedbackStatus,
              ownerReply: hasNewerReview
                ? undefined
                : localApproval?.ownerReply || dbApproval?.ownerReply,
              ownerRepliedAt:
                localApproval?.ownerRepliedAt || dbApproval?.ownerRepliedAt,
              markupPins: mergedPins,
              activeChangeOrderDraft: localApproval?.activeChangeOrderDraft,
            },
          };
        });
      } catch {
        // Silent background sync
      }
    };

    void syncFromDb();
    window.addEventListener("focus", syncFromDb);
    return () => window.removeEventListener("focus", syncFromDb);
  }, [activeRouteProjectId, project?.id, setProject]);

  // View Mode: "2d" | "3d" | "split" - starts as "2d" for SSR hydration safety, restored to persisted view on mount
  const [designMode, setDesignMode] = useState<DesignViewMode>("2d");
  const captureSceneImage = useCallback(async () => {
    if (designMode === "elevation") {
      throw new Error("Switch to the 2D or 3D view to capture the design.");
    }

    const viewportId =
      designMode === "3d" || designMode === "split"
        ? "canvas-3d-viewport"
        : "canvas-2d-viewport";
    const sceneCanvas = document.querySelector<HTMLCanvasElement>(
      `#${viewportId} canvas`,
    );
    if (!sceneCanvas) {
      throw new Error("The active design canvas is not available yet.");
    }

    const imageBlob = await new Promise<Blob>((resolve, reject) => {
      sceneCanvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not capture the active design canvas."));
      }, "image/png");
    });
    return new File([imageBlob], "scene.png", { type: "image/png" });
  }, [designMode]);

  // Keep browser URL synchronized with project.id, activeTab and designMode so refresh always reloads this project and view section
  useEffect(() => {
    if (project?.id && typeof window !== "undefined") {
      const targetPath = kitchenPath(`/canvas/${project.id}`);
      const params = new URLSearchParams(window.location.search);
      if (activeTab !== "design") {
        params.set("step", activeTab);
      } else {
        params.delete("step");
      }
      if (designMode !== "2d") {
        params.set("view", designMode);
      } else {
        params.delete("view");
      }
      const qs = params.toString();
      const targetUrl = qs ? `${targetPath}?${qs}` : targetPath;
      const currentFullUrl = `${window.location.pathname}${window.location.search}`;
      if (currentFullUrl !== targetUrl) {
        window.history.replaceState(null, "", targetUrl);
      }
    }
  }, [project?.id, activeTab, designMode]);

  // Right Panel / Toolbox state
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);
  const [isMaterialsOpen, setIsMaterialsOpen] = useState(true);
  const [isToolboxOpen, setIsToolboxOpen] = useState(true);
  const [isMobileToolboxOpen, setIsMobileToolboxOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<"item" | "room">("room");
  const [selectedHardware, setSelectedHardware] = useState<
    "gold-bar" | "gold-pull" | "matte-black" | "nickel"
  >("gold-pull");
  const [zoomAction, setZoomAction] = useState<{
    type: "in" | "out" | "fit";
    id: number;
  } | null>(null);
  const [cameraCommand, setCameraCommand] = useState<Camera3DCommand | null>(
    null,
  );
  const [currentZoomPct, setCurrentZoomPct] = useState(100);
  const [showCeiling, setShowCeiling] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [activeTool3D, setActiveTool3D] = useState<"view" | "move">("move");
  const [isLightingOpen, setIsLightingOpen] = useState(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [pendingChatEditUpload, setPendingChatEditUpload] =
    useState<UploadChatEditPayload | null>(null);
  const [isApplyingAiChanges, setIsApplyingAiChanges] = useState(false);
  const [prewarmedRealtimeSession, setPrewarmedRealtimeSession] = useState<
    | (PrefetchedRealtimeSession & { fetchedAt: number; projectId?: string })
    | null
  >(null);
  // Bumped to retry a failed pre-warm (network blip, server restart).
  const [prewarmAttempt, setPrewarmAttempt] = useState(0);

  // Bumped whenever the background voice connection changes (built, used,
  // expired, dropped) or a live voice session ends.
  const [standbyVersion, setStandbyVersion] = useState(0);
  useEffect(
    () => RealtimeStandby.subscribe(() => setStandbyVersion((v) => v + 1)),
    [],
  );

  // Keep ONE fresh voice key whenever it is needed: it feeds the background
  // connection below and is the fallback while that connection is not ready.
  // No key is minted while the background connection is ready or a voice
  // session is live (each key costs an OpenAI call and a voiceSession row).
  const prewarmUsable =
    !!prewarmedRealtimeSession &&
    prewarmedRealtimeSession.projectId === project?.id &&
    Date.now() - prewarmedRealtimeSession.fetchedAt < PREWARM_TTL_MS;
  useEffect(() => {
    if (!project?.id || project.id === "proj-blank") return;
    if (prewarmedRealtimeSession && prewarmUsable) {
      const t = setTimeout(
        () => setPrewarmedRealtimeSession(null),
        Math.max(
          0,
          PREWARM_TTL_MS - (Date.now() - prewarmedRealtimeSession.fetchedAt),
        ),
      );
      return () => clearTimeout(t);
    }
    if (RealtimeStandby.isReady(project.id) || VoiceCoordinator.hasRealtime())
      return;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const projectId = project.id;
    const retryLater = () => {
      if (cancelled || prewarmAttempt >= 5) return;
      retryTimer = setTimeout(
        () => setPrewarmAttempt((n) => n + 1),
        Math.min(30000, 3000 * 2 ** prewarmAttempt),
      );
    };
    fetch(kitchenApiUrl("/ai/realtime-session"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId,
        projectContext: {
          projectId,
          name: project.name,
          roomType: project.roomType,
          dimensions: project.dimensions,
          objectsCount: project.objects?.length || 0,
        },
      }),
    })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) return retryLater();
        const data = await res.json();
        const value = data.value || data.client_secret?.value;
        if (cancelled) return;
        if (!value) return retryLater();
        setPrewarmAttempt(0);
        setPrewarmedRealtimeSession({
          value,
          dbSessionId: data.dbSessionId,
          systemInstructions: data.systemInstructions,
          fetchedAt: Date.now(),
          projectId,
        });
      })
      .catch(() => retryLater());
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, prewarmUsable, prewarmAttempt, standbyVersion]);

  // Go one step further than a key: open the whole OpenAI voice connection in
  // the background while the room loads, so opening voice only attaches the
  // mic. A fresh key is handed to the standby; the key effect above then mints
  // another one as a fallback. Re-run whenever the standby is used, expires,
  // drops, or a live voice session ends.
  useEffect(() => {
    if (!project?.id || project.id === "proj-blank") return;
    if (!prewarmedRealtimeSession || !prewarmUsable) return;
    if (!RealtimeStandby.canPrepare(project.id)) return;
    const key = prewarmedRealtimeSession;
    setPrewarmedRealtimeSession(null);
    void RealtimeStandby.prepare(key, project.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, prewarmUsable, standbyVersion]);
  useEffect(() => () => RealtimeStandby.discard(), [project?.id]);

  useEffect(() => {
    if (!project?.id || project.id === "proj-blank") return;
    void ProjectApi.getProjectConversation(project.id, 100).catch((error) => {
      console.warn("[Conversation History] Preload failed:", error);
    });
  }, [project?.id]);

  const [activeValidationAlert, setActiveValidationAlert] =
    useState<DesignValidationIssue | null>(null);

  const handleSelectDesignMode = useCallback(
    (mode: DesignViewMode) => {
      setDesignMode(mode);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("canvas_design_mode", mode);
          const params = new URLSearchParams(window.location.search);
          if (mode !== "2d") {
            params.set("view", mode);
          } else {
            params.delete("view");
          }
          const qs = params.toString();
          const targetUrl = qs
            ? `${window.location.pathname}?${qs}`
            : window.location.pathname;
          window.history.replaceState(null, "", targetUrl);
        } catch {
          // Ignore fallback
        }
      }
      if (mode === "elevation") {
        setIsMobileToolboxOpen(false);
      }
      if (mode === "3d") {
        setActiveTool3D("move");
        setIsToolboxOpen(true);
      } else {
        rightPanelPinnedRef.current = false;
        setIsRightPanelOpen(false);
        setActiveTool3D("move");
        setIsToolboxOpen(true);
      }
    },
    [setSelectedObjectId, setSelectedOpeningId],
  );

  // Active elevation wall tracking for Elevation View
  const [activeElevationWall, setActiveElevationWall] =
    useState<WallSelection>("north");

  const handleAddObjectToElevation = (
    item: CatalogItem,
    wall: WallSelection,
    customOffset?: number,
  ) => {
    const isWallCab =
      item.category === "wall_cabinet" ||
      (item.subcategory || "").includes("wall");
    const isHood =
      (item.category as string) === "chimney" ||
      item.id.includes("hood") ||
      item.name.toLowerCase().includes("hood");

    const itemW = item.defaultDimensions?.width || 36;
    const itemH = isWallCab
      ? item.defaultDimensions?.height || 36
      : item.defaultDimensions?.height || 34.5;
    const itemD = isWallCab
      ? item.defaultDimensions?.depth || 12
      : item.defaultDimensions?.depth || 24;

    const wallLen =
      wall === "north" || wall === "south"
        ? project.dimensions.widthInches || 168
        : project.dimensions.lengthInches || 144;

    // Find existing objects on this wall
    const existingOnWall = project.objects.filter((o) => {
      const w = getAssignedWall(o, project.dimensions);
      return w === wall;
    });

    let u = customOffset;
    const sameTierExisting = existingOnWall
      .filter((o) => {
        const oIsWallCab = o.category === "wall_cabinet";
        return isWallCab ? oIsWallCab : !oIsWallCab;
      })
      .map((o) => {
        const oWidth = o.dimensions.width;
        let itemU = 0;
        if (wall === "north") itemU = o.position.x;
        else if (wall === "south")
          itemU =
            (project.dimensions.widthInches || 168) - (o.position.x + oWidth);
        else if (wall === "east") itemU = o.position.z;
        else if (wall === "west")
          itemU =
            (project.dimensions.lengthInches || 144) - (o.position.z + oWidth);
        return { itemU, span: oWidth };
      })
      .sort((a, b) => a.itemU - b.itemU);

    if (typeof u === "number") {
      // Prevent dropping inside existing cabinets (move over / snap adjacent)
      for (const obs of sameTierExisting) {
        if (u < obs.itemU + obs.span && u + itemW > obs.itemU) {
          const dropCenter = u + itemW / 2;
          const obsCenter = obs.itemU + obs.span / 2;
          if (dropCenter < obsCenter) {
            u = Math.max(0, obs.itemU - itemW);
          } else {
            u = Math.min(wallLen - itemW, obs.itemU + obs.span);
          }
        }
      }
    } else {
      if (sameTierExisting.length > 0) {
        const last = sameTierExisting[sameTierExisting.length - 1];
        u = Math.min(wallLen - itemW, last.itemU + last.span);
      } else {
        u = 0;
      }
    }

    u = Math.max(0, Math.min(wallLen - itemW, u));

    let posX = 0;
    let posZ = 0;
    let rotation = 0;

    if (wall === "north") {
      posX = u;
      posZ = 0;
      rotation = 0;
    } else if (wall === "south") {
      posX = (project.dimensions.widthInches || 168) - (u + itemW);
      posZ = (project.dimensions.lengthInches || 144) - itemD;
      rotation = 180;
    } else if (wall === "east") {
      posX = (project.dimensions.widthInches || 168) - itemD;
      posZ = u;
      rotation = 270;
    } else if (wall === "west") {
      posX = 0;
      posZ = (project.dimensions.lengthInches || 144) - (u + itemW);
      rotation = 90;
    }

    const posY = isWallCab ? 54 : isHood ? 66 : 0;

    const newObj: DesignObject = {
      id: `obj-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      catalogId: item.id,
      name: item.name,
      category: item.category as any,
      position: { x: posX, y: posY, z: posZ },
      rotation,
      dimensions: { width: itemW, height: itemH, depth: itemD },
      doorStyle: "shaker",
      unitPrice: item.price || 350,
      laborHours: 1.5,
    };

    addDesignObject(newObj);
    handleSelectObject(newObj.id);
  };

  const handleAddObject = (item: CatalogItem) => {
    if (designMode === "elevation") {
      handleAddObjectToElevation(item, activeElevationWall);
    } else {
      addObject(item);
    }
  };

  // A catalog card dragged onto the 2D plan: floor items land centred on
  // the drop point; counter items sit at the height of whatever is under
  // them; wall-mounted items keep their automatic wall placement.
  const handleDropCatalogItemOnPlan = (item: CatalogItem, roomX: number, roomZ: number) => {
    const candidate = { category: item.category, catalogId: item.id, name: item.name };
    if (isWallMountedItem(candidate)) {
      addObject(item, { x: roomX - item.defaultDimensions.width / 2, z: roomZ });
      toast.success(`Added ${item.name}`);
      return;
    }
    let x = Math.round(roomX - item.defaultDimensions.width / 2);
    let z = Math.round(roomZ - item.defaultDimensions.depth / 2);
    const onFloor = isFloorItem(candidate);
    if (onFloor) {
      // Never drop a floor item inside another one: take the nearest free spot.
      const spot = findNearestFreeFloorSpot(item.defaultDimensions, x, z, project.dimensions, project.objects);
      if (!spot) {
        toast.error(`No free floor space for ${item.name}. Move or remove something first.`);
        return;
      }
      x = spot.x;
      z = spot.z;
    }
    const y = onFloor
      ? 0
      : calculateStackedElevation({ ...candidate, dimensions: item.defaultDimensions }, x, z, project.objects);
    addObject(item, { x, y, z });
    toast.success(`Added ${item.name}`);
  };

  // Restore persisted view mode ("2d" | "3d" | "split" | "elevation") on initial load / refresh
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view") as DesignViewMode | null;
      const savedView = localStorage.getItem(
        "canvas_design_mode",
      ) as DesignViewMode | null;
      const targetView = urlView || savedView;
      if (
        targetView === "3d" ||
        targetView === "split" ||
        targetView === "2d" ||
        targetView === "elevation"
      ) {
        if (targetView !== "2d") {
          handleSelectDesignMode(targetView);
        }
      }
    } catch {
      // Ignore fallback
    }
  }, [handleSelectDesignMode]);

  // Restore persisted active step / tab ("design" | "materials" | "quotes" | "review" | "notes" | "crm") on initial load / refresh
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlStep = (params.get("step") ||
        params.get("tab")) as StudioTab | null;
      const savedStep = localStorage.getItem(
        "canvas_active_tab",
      ) as StudioTab | null;
      const targetStep = urlStep || savedStep;
      const validSteps: StudioTab[] = [
        "design",
        "materials",
        "quotes",
        "review",
        "notes",
        "crm",
      ];
      if (targetStep && validSteps.includes(targetStep)) {
        setActiveTabState(targetStep);
      }
    } catch {
      // Ignore fallback
    }
  }, []);

  // Ensure right panel is strictly closed whenever not in 3D mode
  useEffect(() => {
    if (designMode !== "3d") {
      rightPanelPinnedRef.current = false;
      setIsRightPanelOpen(false);
    }
  }, [designMode]);

  const handleSelectTool = (tool: "view" | "move") => {
    setActiveTool3D(tool);
    if (tool === "view") {
      setIsToolboxOpen(false);
      setSelectedObjectId(null);
      setSelectedOpeningId(null);
      setSelectedSurface(null);
      rightPanelPinnedRef.current = false;
      setIsRightPanelOpen(false);
    } else if (tool === "move") {
      setIsToolboxOpen(true);
    }
  };

  const handleToggleCeiling = () => {
    const next = !showCeiling;
    setShowCeiling(next);
    toast.info(next ? "Ceiling: ON" : "Ceiling: OFF");
  };

  const handleToggleAutoRotate = () => {
    if (designMode !== "3d" && designMode !== "split") {
      handleSelectDesignMode("3d");
    }
    setAutoRotate((prev) => !prev);
  };

  const handleZoomIn = () => {
    setZoomAction({ type: "in", id: Date.now() });
  };

  const handleZoomOut = () => {
    setZoomAction({ type: "out", id: Date.now() });
  };

  const handleFitToView = () => {
    setZoomAction({ type: "fit", id: Date.now() });
  };

  const handleMoveCamera3D = (cmd: Camera3DCommand) => {
    if (designMode !== "3d" && designMode !== "split") {
      handleSelectDesignMode("3d");
    }
    setCameraCommand(cmd);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          if (canRedo) redo();
        } else {
          if (canUndo) undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        if (canRedo) redo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo, canUndo, canRedo]);

  const [selectedSurface, setSelectedSurface] = useState<
    "wall" | "floor" | "ceiling" | null
  >(null);
  const lastSurfaceOpenAtRef = useRef<number>(0);
  // Retains the right-side inspector once opened (e.g. by right-clicking the ceiling) until explicitly dismissed by the user
  const rightPanelPinnedRef = useRef<boolean>(false);

  const handleToggleRightPanel = useCallback((open: boolean) => {
    rightPanelPinnedRef.current = open;
    if (open) {
      lastSurfaceOpenAtRef.current = performance.now();
    }
    setIsRightPanelOpen(open);
  }, []);

  const selectedObject =
    project.objects.find((o) => o.id === selectedObjectId) || null;
  const selectedOpening =
    project.openings.find((o) => o.id === selectedOpeningId) || null;

  const handleSelectObject = (id: string | null, openRightPanel = false) => {
    setSelectedObjectId(id);
    if (id) {
      setSelectedOpeningId(null);
      setSelectedSurface(null);
      if (designMode === "3d" && openRightPanel) {
        rightPanelPinnedRef.current = true;
        setIsRightPanelOpen(true);
      } else if (!openRightPanel && !rightPanelPinnedRef.current) {
        setIsRightPanelOpen(false);
      }
      setInspectorTab("item");
    } else if (
      !rightPanelPinnedRef.current &&
      performance.now() - lastSurfaceOpenAtRef.current > 600
    ) {
      setIsRightPanelOpen(false);
    }
  };

  const handleSelectOpening = (id: string | null, openRightPanel = false) => {
    setSelectedOpeningId(id);
    if (id) {
      setSelectedObjectId(null);
      setSelectedSurface(null);
      if (designMode === "3d" && openRightPanel) {
        rightPanelPinnedRef.current = true;
        setIsRightPanelOpen(true);
      } else if (!openRightPanel && !rightPanelPinnedRef.current) {
        setIsRightPanelOpen(false);
      }
    } else if (
      !rightPanelPinnedRef.current &&
      performance.now() - lastSurfaceOpenAtRef.current > 600
    ) {
      setIsRightPanelOpen(false);
    }
  };

  const handleSelectSurface = (
    surface: "wall" | "floor" | "ceiling" | null,
    openRightPanel?: boolean,
  ) => {
    setSelectedSurface(surface);
    if (surface) {
      setSelectedObjectId(null);
      setSelectedOpeningId(null);
      if (designMode === "3d" && openRightPanel === true) {
        lastSurfaceOpenAtRef.current = performance.now();
        rightPanelPinnedRef.current = true;
        setIsRightPanelOpen(true);
      } else if (
        openRightPanel === false &&
        !rightPanelPinnedRef.current &&
        performance.now() - lastSurfaceOpenAtRef.current > 600
      ) {
        setIsRightPanelOpen(false);
      }
    } else if (
      openRightPanel === false &&
      !rightPanelPinnedRef.current &&
      performance.now() - lastSurfaceOpenAtRef.current > 600
    ) {
      setIsRightPanelOpen(false);
    }
  };

  const handleSelectCollection = (collectionId: string) => {
    if (collectionId === "white") {
      updateMaterials({
        cabinetFinish: {
          id: "warm-white",
          name: "Warm White Shaker",
          color: "#F8F7F2",
          type: "paint",
        },
      });
    } else if (collectionId === "gray") {
      updateMaterials({
        cabinetFinish: {
          id: "slate-gray",
          name: "Slate Gray Shaker",
          color: "#64748B",
          type: "paint",
        },
      });
    } else if (collectionId === "blue") {
      updateMaterials({
        cabinetFinish: {
          id: "navy-blue",
          name: "Deep Navy Shaker",
          color: "#003f7d",
          type: "paint",
        },
      });
    }
  };

  const handleEditUploadInChat = useCallback((payload: UploadChatEditPayload) => {
    setPendingChatEditUpload(payload);
    rightPanelPinnedRef.current = false;
    setIsRightPanelOpen(false);
    setActiveTab("design");
    setIsAIAssistantOpen(true);
  }, []);

  const handleToggleAIAssistant = () => {
    const next = !isAIAssistantOpen;
    setIsAIAssistantOpen(next);
    if (next) {
      // When AI assistant is opened, hide property/materials inspector
      rightPanelPinnedRef.current = false;
      setIsRightPanelOpen(false);
      setActiveTab("design");
    } else {
      // Instant hard-stop for all AI audio/speech when closing
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
      if (typeof document !== "undefined") {
        try {
          document.querySelectorAll("audio").forEach((el) => {
            try {
              el.pause();
              el.currentTime = 0;
              if (el.srcObject) {
                const s = el.srcObject as MediaStream;
                s.getTracks?.().forEach((t) => t.stop());
                el.srcObject = null;
              }
              el.src = "";
            } catch {}
          });
        } catch {}
      }
    }
  };

  const safeUpdateDimensions = guardEdit(updateDimensions);
  const safeUpdateMaterials = guardEdit(
    (nextMats: Parameters<typeof updateMaterials>[0]) => {
      // The ceiling stays hidden until the user turns it on with the Ceiling button.
      updateMaterials(nextMats);
    },
  );
  const safeAddObject = guardEdit(addObject);
  const safeAddMultipleObjects = guardEdit(addMultipleObjects);
  const safeAddDesignObject = guardEdit(addDesignObject);
  const safeUpdateObject = guardEdit(updateObject);
  const safeDeleteObject = guardEdit(deleteObject);
  const safeAddOpening = guardEdit(addOpening);
  const safeUpdateOpening = guardEdit(updateOpening);
  const safeDeleteOpening = guardEdit(deleteOpening);
  // Inside the editor a template replaces THIS project's room (undoable);
  // it never forks the work into a new project behind the user's back.
  const safeApplyTemplate = guardEdit(applyTemplateInPlace);
  const safeApplyLayout = guardEdit(applyLayout);
  const safeToggleWall = guardEdit(toggleWall);
  const safeToggleSolidWall = guardEdit(toggleSolidWall);
  const safeSetAllWalls = guardEdit(setAllWalls);
  const safeAddIslandWall = guardEdit(addIslandWall);
  const safeClearRoom = guardEdit(clearRoom);
  const safeUndo = guardEdit(undo);
  const safeRedo = guardEdit(redo);
  const safeHandleAddObject = guardEdit(handleAddObject);
  const safeDropCatalogItemOnPlan = guardEdit(handleDropCatalogItemOnPlan);
  const safeHandleSelectCollection = guardEdit(handleSelectCollection);

  const handleSelectPendingChangeOrder = useCallback(
    (selectedValue: string) => {
      if (!selectedValue) return;
      if (selectedValue === "__new__") {
        handleStartDesignChangeOrder();
        return;
      }
      const co = pendingChangeOrders.find((c) => c.id === selectedValue);
      if (co) {
        handleOpenChangeOrderInDesign(co);
      }
    },
    [
      pendingChangeOrders,
      handleStartDesignChangeOrder,
      handleOpenChangeOrderInDesign,
    ],
  );

  const renderContractBanner = () => {
    if (activeCoDraft) {
      const barDescription =
        coDraftImpact.trim() ||
        (liveCoDiff?.hasDesignChanges ? liveCoDiff.summaryText : "");
      return (
        <>
          <div className="bg-[#003f7d] text-white px-4 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 text-xs flex-wrap min-w-0">
              <GitPullRequest className="w-4 h-4 shrink-0" />
              <span className="font-semibold shrink-0">
                {activeCoDraft.targetChangeOrderNumber
                  ? `Editing ${activeCoDraft.targetChangeOrderNumber}`
                  : "New Change Order"}
              </span>
              <span className="text-white/80 tabular-nums shrink-0">
                Baseline: {formatCurrency(activeCoDraft.baseGrandTotal)} ·
                Change:{" "}
                <strong className="text-white">
                  {effectiveCoAmountDelta >= 0 ? "+" : ""}
                  {formatCurrency(effectiveCoAmountDelta)}
                </strong>
              </span>
              {barDescription && (
                <span
                  className="text-white/75 truncate max-w-sm hidden xl:inline"
                  title={barDescription}
                >
                  · {barDescription}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={coDraftTitle}
                  onChange={(e) => setCoDraftTitle(e.target.value)}
                  placeholder="Change title or click AI"
                  className="rounded-lg bg-white/15 placeholder:text-white/60 text-white pl-2.5 pr-16 py-1 text-xs w-56 sm:w-64 border border-transparent focus:border-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAiGenerateActiveCo}
                  disabled={isGeneratingCoAi}
                  title="Generate title, description & pricing with AI"
                  className="absolute right-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isGeneratingCoAi ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>AI</span>
                </button>
              </div>

              <select
                aria-label="Select pending change order"
                value={activeCoDraft.targetChangeOrderId || "__new__"}
                onChange={(e) => handleSelectPendingChangeOrder(e.target.value)}
                className="rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/20 px-2.5 py-1 text-xs font-medium cursor-pointer focus:border-white focus:outline-none max-w-[220px]"
              >
                <option value="__new__" className="text-slate-900 bg-white">
                  + New Change Order
                </option>
                {pendingChangeOrders.map((co) => (
                  <option
                    key={co.id}
                    value={co.id}
                    className="text-slate-900 bg-white"
                  >
                    {co.number} · {co.title} ({co.amountDelta >= 0 ? "+" : ""}
                    {formatCurrency(co.amountDelta)})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleSaveDesignChangeOrder}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white text-[#003f7d] hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save &amp; Submit CO</span>
              </button>
              <button
                type="button"
                onClick={handleCancelDesignChangeOrder}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Cancel &amp; Revert</span>
              </button>
            </div>
          </div>
        </>
      );
    }

    if (isApprovedContractLocked) {
      return (
        <div className="bg-[#003f7d]/5 border-b border-[#003f7d]/20 px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-2 text-[#003f7d]">
            <Lock className="w-3.5 h-3.5 text-[#003f7d] shrink-0" />
            <span className="font-medium">
              Approved Contract Locked (
              {formatCurrency(liveEstimate.summary.baseQuoteTotal)})
            </span>
            <span className="text-[#003f7d]/75 hidden sm:inline">
              · Layout and finishes are frozen to protect the signed proposal.
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <select
              aria-label="Select pending change order"
              value=""
              onChange={(e) => handleSelectPendingChangeOrder(e.target.value)}
              className="h-7 rounded-lg bg-white border border-[#003f7d]/25 hover:border-[#003f7d] text-[#003f7d] px-2.5 text-xs font-semibold cursor-pointer focus:border-[#003f7d] focus:outline-none max-w-[260px]"
            >
              <option value="">
                Pending COs ({pendingChangeOrders.length})
              </option>
              {pendingChangeOrders.map((co) => (
                <option key={co.id} value={co.id}>
                  {co.number} · {co.title} ({co.amountDelta >= 0 ? "+" : ""}
                  {formatCurrency(co.amountDelta)})
                </option>
              ))}
              <option value="__new__">+ New Change Order</option>
            </select>
            <button
              type="button"
              onClick={handleUnlockContractDraft}
              className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-white border border-[#003f7d]/25 hover:bg-[#003f7d]/5 text-[#003f7d] font-medium cursor-pointer"
            >
              <Unlock className="w-3 h-3" />
              <span>Unlock Draft</span>
            </button>
          </div>
        </div>
      );
    }

    if (pendingChangeOrders.length > 0) {
      return (
        <div className="bg-[#003f7d]/5 border-b border-[#003f7d]/20 px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-2 text-[#003f7d]">
            <GitPullRequest className="w-3.5 h-3.5 text-[#003f7d] shrink-0" />
            <span className="font-medium">
              Pending Client Change Orders ({pendingChangeOrders.length})
            </span>
            <span className="text-[#003f7d]/75 hidden sm:inline">
              · Select a change order to open its edit mode and view client
              comments.
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <select
              aria-label="Select pending change order"
              value=""
              onChange={(e) => handleSelectPendingChangeOrder(e.target.value)}
              className="h-7 rounded-lg bg-white border border-[#003f7d]/25 hover:border-[#003f7d] text-[#003f7d] px-2.5 text-xs font-semibold cursor-pointer focus:border-[#003f7d] focus:outline-none max-w-[260px]"
            >
              <option value="">
                Pending COs ({pendingChangeOrders.length})
              </option>
              {pendingChangeOrders.map((co) => (
                <option key={co.id} value={co.id}>
                  {co.number} · {co.title} ({co.amountDelta >= 0 ? "+" : ""}
                  {formatCurrency(co.amountDelta)})
                </option>
              ))}
              <option value="__new__">+ New Change Order</option>
            </select>
          </div>
        </div>
      );
    }

    return null;
  };

  const handleApplyClientChangesWithAI = async () => {
    if (isApplyingAiChanges) return;
    if (isApprovedContractLocked) {
      toast.error(
        pendingChangeOrders.length > 0
          ? "Select a pending change order from the top bar first to edit the locked design."
          : "Unlock draft or start a change order before applying AI changes.",
      );
      return;
    }
    const allPins = project.proposalApproval?.markupPins || [];
    const scopedPins = activeChangeOrder
      ? allPins.filter(
          (p) =>
            p.changeOrderId === activeChangeOrder.id ||
            activeChangeOrder.sourceCommentIds?.includes(p.id),
        )
      : allPins;
    const openPins = (scopedPins.length > 0 ? scopedPins : allPins).filter(
      (p) =>
        !p.resolved &&
        p.resolutionStatus !== "done" &&
        p.resolutionStatus !== "rejected",
    );

    const lines: string[] = [];
    if (activeChangeOrder?.clientNotes || activeChangeOrder?.reason) {
      lines.push(
        `Change Order ${activeChangeOrder.number} Notes: ${activeChangeOrder.clientNotes || activeChangeOrder.reason}`,
      );
    } else if (
      project.proposalApproval?.clientFeedback &&
      (project.proposalApproval?.clientFeedbackStatus || "open") === "open"
    ) {
      lines.push(
        `Overall Client Feedback: ${project.proposalApproval.clientFeedback}`,
      );
    }

    openPins.forEach((p, idx) => {
      const target = p.objectName
        ? `Item "${p.objectName}"${p.objectId ? ` (id: ${p.objectId})` : ""}`
        : p.point?.label
          ? `Location "${p.point.label}"`
          : "Room Design";
      lines.push(`${idx + 1}. [${target}]: ${p.comment}`);
    });

    if (lines.length === 0) {
      toast.error("No open client comments to apply.");
      return;
    }

    const prompt = `Apply all of the following requested client changes directly to the current room design using tool calls:\n${lines.join("\n")}`;

    setIsApplyingAiChanges(true);
    try {
      const res = await fetch(kitchenApiUrl("/ai/assistant"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ sender: "user", text: prompt }],
          projectContext: {
            mode: "batch_client_changes",
            name: project.name,
            roomType: project.roomType || "kitchen",
            dimensions: project.dimensions,
            objectsCount: project.objects.length,
            placedObjects: project.objects.map((o) => ({
              id: o.id,
              catalogId: o.catalogId,
              name: o.name,
              category: o.category,
              dimensions: o.dimensions,
              position: o.position,
              doorStyle: o.doorStyle,
              finishColor: o.finishColor,
            })),
            activeWalls: project.dimensions.activeWalls,
            materials: project.materials,
          },
        }),
      });

      if (!res.ok) {
        throw new Error("AI assistant request failed");
      }

      const data = await res.json();
      const dispatcherContext: ActionDispatcherContext = {
        // Live getter so consecutive batch actions see each other's changes.
        get project() {
          return getLatestProject();
        },
        liveProject: true,
        onApplyMaterials: safeUpdateMaterials,
        onUpdateDimensions: safeUpdateDimensions,
        onAddObject: safeAddObject,
        onUpdateObject: safeUpdateObject,
        onDeleteObject: safeDeleteObject,
        onAddMultipleObjects: safeAddMultipleObjects,
        onAddOpening: safeAddOpening,
        onUpdateOpening: safeUpdateOpening,
        onDeleteOpening: safeDeleteOpening,
        onClearRoom: safeClearRoom,
        onApplyLayout: (layoutType: string) =>
          safeApplyLayout(
            layoutType as
              | "single"
              | "galley"
              | "l_shape"
              | "u_shape"
              | "island"
              | "empty",
          ),
        onSetAllWalls: safeSetAllWalls,
        onToggleWall: safeToggleWall,
        onSelectTab: setActiveTab,
        onApplyTemplate: safeApplyTemplate,
        onSelectDesignMode: (mode) => handleSelectDesignMode(mode),
        onMoveCamera3D: handleMoveCamera3D,
        onZoomIn: handleZoomIn,
        onZoomOut: handleZoomOut,
        onFitToView: handleFitToView,
        onToggleLighting: () => setIsLightingOpen((p) => !p),
        onToggleCeiling: handleToggleCeiling,
        onToggleAutoRotate: handleToggleAutoRotate,
        onUndo: safeUndo,
        onRedo: safeRedo,
        onSelectHardware: setSelectedHardware,
        selectedObjectId,
        onSelectObject: (id) => handleSelectObject(id, false),
      };

      const agentCtx = getGlobalAgentContext();
      let appliedCount = 0;

      const NON_MUTATING_TOOLS = new Set([
        "show_catalog_shelf",
        "set_viewport_mode",
        "set_3d_camera",
      ]);

      if (Array.isArray(data.actions) && data.actions.length > 0) {
        for (const act of data.actions) {
          if (!act?.action) continue;
          const result = await executeToolCall(act.action, act.toolArgs && typeof act.toolArgs === "object" ? act.toolArgs : act, {
            contextManager: agentCtx,
            dispatcherContext,
            dedupCooldownMs: 0,
          });
          if (
            result.success &&
            !result.skipped &&
            !NON_MUTATING_TOOLS.has(act.action)
          ) {
            appliedCount += 1;
          }
        }
      } else if (typeof data.reply === "string") {
        const jsonMatch = data.reply.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[1]);
            if (parsed?.action) {
              const result = await executeToolCall(parsed.action, parsed, {
                contextManager: agentCtx,
                dispatcherContext,
                dedupCooldownMs: 0,
              });
              if (result.success && !result.skipped) {
                appliedCount += 1;
              }
            }
          } catch {
            // ignore non-JSON fallback
          }
        }
      }

      if (appliedCount > 0) {
        const now = new Date().toISOString();
        const appliedPinIds = new Set(openPins.map((p) => p.id));
        const shouldMarkOverallDone =
          !activeChangeOrder &&
          Boolean(project.proposalApproval?.clientFeedback) &&
          (project.proposalApproval?.clientFeedbackStatus || "open") === "open";

        setProject((prev) => ({
          ...prev,
          proposalApproval: {
            ...(prev.proposalApproval || { status: "pending" }),
            ...(shouldMarkOverallDone
              ? {
                  clientFeedbackStatus: "done" as const,
                  ownerReply: undefined,
                  ownerRepliedAt: now,
                }
              : {}),
            markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
              appliedPinIds.has(p.id)
                ? {
                    ...p,
                    resolved: true,
                    resolutionStatus: "done" as const,
                    resolutionReason: undefined,
                    resolvedAt: now,
                  }
                : p,
            ),
          },
          updatedAt: now,
        }));

        toast.success(
          `Applied ${appliedCount} AI design change${appliedCount > 1 ? "s" : ""} and updated comment status to Done.`,
        );
      } else {
        toast.info(
          data.reply ||
            "AI reviewed the comments, but no automatic design actions matched.",
        );
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to apply changes with AI.");
    } finally {
      setIsApplyingAiChanges(false);
    }
  };

  const showDesktopToolbox =
    designMode === "2d" ||
    (designMode !== "elevation" && activeTool3D === "move" && isToolboxOpen);
  const showMobileToolbox = designMode !== "elevation" && isMobileToolboxOpen;

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-background text-foreground relative">
      {/* CRM Hub View */}
      {activeTab === "crm" && (
        <CrmProjectView
          onOpenStudio={() => {
            setActiveTab("design");
            handleSelectDesignMode("2d");
          }}
          onOpenTab={(tab) => {
            if (tab === "design") setActiveTab("design");
            else if (tab === "materials") setActiveTab("materials");
            else if (tab === "quotes") setActiveTab("quotes");
            else if (tab === "review") setActiveTab("review");
            else if (tab === "notes") setActiveTab("notes");
          }}
        />
      )}

      {/* Materials & Finish Selector */}
      {activeTab === "materials" && (
        <div className="flex flex-col h-full overflow-hidden bg-background">
          <StudioNavbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            designMode={designMode}
            onSelectDesignMode={handleSelectDesignMode}
            projectName={project.name}
            isLoadingProject={isProjectLoading}
            onUpdateProjectName={updateProjectName}
            roomType={project.roomType}
            dimensions={project.dimensions}
            objectCount={project.objects?.length || 0}
            onSave={saveCurrentProject}
            onExportPDF={() => exportProjectPDFPackage(project)}
            onExportSVG={() => exportFloorPlanSVG(project)}
            onExportCSV={() => exportEstimateCSV(project)}
            onPreview={() => setActiveTab("review")}
            onOpenAIAssistant={handleToggleAIAssistant}
          />
          <div className="flex-1 overflow-hidden flex flex-col">
            {renderContractBanner()}
            <div className="relative min-h-0 flex-1 flex overflow-hidden">
              <div className="flex-1 overflow-hidden">
                <MaterialsSelectorView
                  project={project}
                  materials={project.materials}
                  onApplyMaterials={safeUpdateMaterials}
                  onUpdateObject={safeUpdateObject}
                  onUpdateObjects={handleUpdateProjectObjects}
                  hideHeader={true}
                  isLoading={isProjectLoading}
                  onNavigateStep={(step) => {
                    if (step === "plan") {
                      setActiveTab("design");
                      handleSelectDesignMode("2d");
                    } else if (step === "design") {
                      setActiveTab("design");
                      handleSelectDesignMode("3d");
                    } else if (step === "review") {
                      setActiveTab("review");
                    }
                  }}
                />
              </div>
              {hasClientFeedbackBar && isClientFeedbackOpen && (
                <div className="absolute inset-3 z-50 min-w-0 md:relative md:inset-auto md:z-auto md:p-3 md:pl-0 md:shrink-0 md:bg-[#f8fafc]">
                  <ClientFeedbackSidebar
                    approval={project.proposalApproval}
                    activeChangeOrder={activeChangeOrder}
                    onClose={() => setIsClientFeedbackOpen(false)}
                    onFocusObject={(objId) => {
                      setActiveTab("design");
                      handleSelectObject(objId, true);
                    }}
                    onMarkPinDone={handleMarkPinDone}
                    onRejectPin={handleRejectPin}
                    onReopenPin={handleReopenPin}
                    onMarkFeedbackDone={handleMarkFeedbackDone}
                    onRejectFeedback={handleRejectFeedback}
                    onReopenFeedback={handleReopenFeedback}
                    onApplyAllWithAI={handleApplyClientChangesWithAI}
                    isApplyingAiChanges={isApplyingAiChanges}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quotes & Estimate View */}
      {activeTab === "quotes" && (
        <div className="flex flex-col h-full overflow-hidden bg-background">
          <StudioNavbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            designMode={designMode}
            onSelectDesignMode={handleSelectDesignMode}
            projectName={project.name}
            isLoadingProject={isProjectLoading}
            onUpdateProjectName={updateProjectName}
            roomType={project.roomType}
            dimensions={project.dimensions}
            objectCount={project.objects?.length || 0}
            onSave={saveCurrentProject}
            onExportPDF={() => exportProjectPDFPackage(project)}
            onExportSVG={() => exportFloorPlanSVG(project)}
            onExportCSV={() => exportEstimateCSV(project)}
            onPreview={() => setActiveTab("review")}
            onOpenAIAssistant={handleToggleAIAssistant}
          />
          <div className="flex-1 overflow-hidden">
            <EstimateProposalView
              onSendProposal={() => setActiveTab("review")}
              onStartDesignChangeOrder={() => setActiveTab("design")}
              onOpenChangeOrderInDesign={handleOpenChangeOrderInDesign}
              activeSubTab={quotesSubTab}
              onSelectSubTab={setQuotesSubTab}
            />
          </div>
        </div>
      )}

      {/* Customer Approval Portal */}
      {activeTab === "review" && (
        <div className="flex flex-col h-full overflow-hidden bg-background">
          <StudioNavbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            designMode={designMode}
            onSelectDesignMode={handleSelectDesignMode}
            projectName={project.name}
            isLoadingProject={isProjectLoading}
            onUpdateProjectName={updateProjectName}
            roomType={project.roomType}
            dimensions={project.dimensions}
            objectCount={project.objects?.length || 0}
            onSave={saveCurrentProject}
            onExportPDF={() => exportProjectPDFPackage(project)}
            onExportSVG={() => exportFloorPlanSVG(project)}
            onExportCSV={() => exportEstimateCSV(project)}
            onPreview={() => setActiveTab("review")}
            onOpenAIAssistant={handleToggleAIAssistant}
          />
          <div className="flex-1 overflow-hidden">
            <ClientReviewPortal
              hideHeader={true}
              onBackToStudio={() => setActiveTab("design")}
              onBackToQuotes={() => setActiveTab("quotes")}
            />
          </div>
        </div>
      )}

      {/* CRM Notes */}
      {activeTab === "notes" && (
        <div className="flex flex-col h-full overflow-hidden bg-background">
          <StudioNavbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            designMode={designMode}
            onSelectDesignMode={handleSelectDesignMode}
            projectName={project.name}
            isLoadingProject={isProjectLoading}
            onUpdateProjectName={updateProjectName}
            roomType={project.roomType}
            dimensions={project.dimensions}
            objectCount={project.objects?.length || 0}
            onSave={saveCurrentProject}
            onOpenAIAssistant={handleToggleAIAssistant}
          />
          <div className="flex-1 p-4 overflow-hidden">
            <UniversalNotesPanel
              entityType="DesignProject"
              entityId={project.id}
            />
          </div>
        </div>
      )}

      {/* Main Design Studio Workspace */}
      <div
        className={`flex flex-col h-full overflow-hidden ${activeTab === "design" ? "flex" : "hidden"}`}
      >
        <StudioNavbar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          designMode={designMode}
          onSelectDesignMode={handleSelectDesignMode}
          projectName={project.name}
          isLoadingProject={isProjectLoading}
          onUpdateProjectName={updateProjectName}
          roomType={project.roomType}
          dimensions={project.dimensions}
          objectCount={project.objects?.length || 0}
          onSave={saveCurrentProject}
          onExportPDF={() => exportProjectPDFPackage(project)}
          onExportSVG={() => exportFloorPlanSVG(project)}
          onExportCSV={() => exportEstimateCSV(project)}
          onPreview={() => setActiveTab("review")}
          onCreateFromScratch={() => router.push(kitchenPath("/create-project"))}
          onOpenAIAssistant={handleToggleAIAssistant}
        />

        {renderContractBanner()}

        <div className="flex-1 flex overflow-hidden p-1.5 sm:p-3 gap-1.5 sm:gap-3 relative bg-[#f1f5f9]">
          {/* Left Toolbox - Hidden by default on mobile; shown in 2D and 3D Move mode on desktop */}
          {/* Drawings is view-only: no editing toolbox there. */}
          {(showDesktopToolbox || showMobileToolbox) && (
            <>
              {showMobileToolbox && (
                <button
                  type="button"
                  aria-label="Close design tools menu"
                  onClick={() => setIsMobileToolboxOpen(false)}
                  className="absolute inset-0 z-40 bg-slate-950/30 md:hidden"
                />
              )}
              <aside
                className={`${
                  showMobileToolbox ? "flex" : "hidden"
                } ${
                  showDesktopToolbox ? "md:flex" : "md:hidden"
                } max-md:absolute max-md:left-1.5 max-md:top-1.5 max-md:bottom-1.5 max-md:z-50 max-md:shadow-2xl max-md:rounded-lg max-md:overflow-visible max-md:border max-md:border-slate-300 max-md:bg-[#002f5e] ${
                  designMode === "3d"
                    ? "md:absolute md:left-3 md:top-3 md:bottom-3 md:z-40 md:shadow-2xl md:rounded-lg md:overflow-visible md:border md:border-slate-300 md:bg-[#002f5e] md:animate-in md:slide-in-from-left md:duration-200"
                    : "md:shrink-0 md:w-[72px] md:h-full md:rounded-lg md:overflow-visible md:border md:border-slate-300 md:bg-[#002f5e] md:shadow-xs md:relative md:z-30"
                }`}
              >
                <Toolbox2D
                  roomType={project.roomType}
                  onAddObject={(item) => safeHandleAddObject(item)}
                  dimensions={project.dimensions}
                  onUpdateDimensions={safeUpdateDimensions}
                  openings={project.openings}
                  onAddOpening={safeAddOpening}
                  onUpdateOpening={safeUpdateOpening}
                  onDeleteOpening={safeDeleteOpening}
                  selectedOpeningId={selectedOpeningId}
                  onSelectOpening={handleSelectOpening}
                  onApplyTemplate={safeApplyTemplate}
                  onClearRoom={safeClearRoom}
                  onCreateFromScratch={() => router.push(kitchenPath("/create-project"))}
                  projectName={project.name}
                  onClose={() => {
                    setIsMobileToolboxOpen(false);
                    setIsToolboxOpen(false);
                  }}
                  onRequestCloseMobileMenu={() => setIsMobileToolboxOpen(false)}
                  projectId={project.id}
                  designMode={designMode}
                  captureSceneImage={captureSceneImage}
                  onApplyLayout={safeApplyLayout}
                  onToggleSolidWall={safeToggleSolidWall}
                  onToggleWall={safeToggleWall}
                  onSetAllWalls={safeSetAllWalls}
                  onAddIslandWall={safeAddIslandWall}
                  onSelectCollection={safeHandleSelectCollection}
                  onBackToStartMenu={() => router.push(kitchenPath("/"))}
                  onLoadRecentProject={loadRecentProject}
                  materials={project.materials}
                  onUpdateMaterials={safeUpdateMaterials}
                  onEditUploadInChat={handleEditUploadInChat}
                  getLatestProject={getLatestProject}
                  onAddDesignObjects={safeAddMultipleObjects}
                  onSelectDesignMode={handleSelectDesignMode}
                />
              </aside>
            </>
          )}

          {/* Center Canvas / Scene Workspace */}
          <main className="flex-1 h-full min-w-0 relative bg-white rounded-lg shadow-xs overflow-hidden flex flex-col">
            {/* Mobile Menu Icon to open the Design Tools Sidebar */}
            {designMode !== "elevation" && !isMobileToolboxOpen && (
              <button
                type="button"
                onClick={() => setIsMobileToolboxOpen(true)}
                aria-label="Open design tools menu"
                title="Open design tools menu"
                className="absolute left-2.5 top-2.5 z-30 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-xs transition-colors hover:bg-slate-50 hover:text-slate-900 active:scale-95 md:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
            {/* Elevation View Layer - kept co-mounted for zero-latency instant switching */}
            <div
              className={`relative flex-1 min-h-0 w-full h-full overflow-hidden ${
                designMode === "elevation" ? "block" : "hidden"
              }`}
            >
              {/* Realistic photos of the room, one for each wall (no 3D view). */}
              {designMode === "elevation" && (
                <div className="absolute inset-0">
                  <RoomPhotoViews project={project} selectedHardware={selectedHardware} />
                </div>
              )}
            </div>

            {/* 2D & 3D Interactive Design Workspace - kept co-mounted for zero-latency instant switching */}
            <div
              className={`flex-1 min-h-0 w-full h-full ${
                designMode === "elevation"
                  ? "hidden"
                  : designMode === "split"
                    ? "grid grid-cols-1 lg:grid-cols-2 gap-2 p-2 bg-slate-100"
                    : "relative flex flex-col"
              }`}
            >
              {/* 2D Floor Plan Canvas */}
              <div
                id="canvas-2d-viewport"
                className={`h-full flex flex-col overflow-hidden ${
                  designMode === "2d"
                    ? "w-full h-full flex-1"
                    : designMode === "split"
                      ? "w-full h-full min-h-0 min-w-0 rounded-lg bg-white relative flex flex-col shadow-xs"
                      : "absolute inset-0 pointer-events-none opacity-0 -z-50"
                }`}
              >
                <div className="flex-1 relative overflow-hidden">
                  <Planner2D
                    dimensions={project.dimensions}
                    onUpdateDimensions={safeUpdateDimensions}
                    openings={project.openings}
                    objects={project.objects}
                    selectedObjectId={selectedObjectId}
                    onSelectObject={handleSelectObject}
                    selectedOpeningId={selectedOpeningId}
                    onSelectOpening={handleSelectOpening}
                    onUpdateOpening={safeUpdateOpening}
                    onDeleteOpening={safeDeleteOpening}
                    onAddOpening={safeAddOpening}
                    onUpdateObject={safeUpdateObject}
                    onDeleteObject={safeDeleteObject}
                    onAddDesignObject={safeAddDesignObject}
                    onDropCatalogItem={safeDropCatalogItemOnPlan}
                    cabinetColor={project.materials.cabinetFinish.color}
                    wallColor={project.materials.wallPaint?.color || "#F8FAFC"}
                    wallDesign={project.materials.wallPaint?.design || "paint"}
                    wallName={
                      project.materials.wallPaint?.name || "Soft Linen Gray"
                    }
                    floorColor={project.materials.flooring?.color || "#D4B996"}
                    floorDesign={
                      project.materials.flooring?.material || "hardwood_oak"
                    }
                    isActive={designMode === "2d" || designMode === "split"}
                    zoomAction={zoomAction}
                    onScaleChange={setCurrentZoomPct}
                    activeTool={activeTool3D}
                    activeValidationAlert={activeValidationAlert}
                    onDismissAlert={() => setActiveValidationAlert(null)}
                    onSelectSurface={handleSelectSurface}
                    roomType={project.roomType}
                    projectName={project.name}
                    projectId={project.id}
                    ceilingName={project.materials.ceiling?.name}
                    ceilingCustomUploadId={
                      project.materials.ceiling?.customUploadId
                    }
                    floorCustomUploadId={
                      project.materials.flooring?.customUploadId
                    }
                    countertopCustomUploadId={
                      project.materials.countertop?.customUploadId
                    }
                  />
                </div>
              </div>

              {/* 3D Visualizer Scene */}
              <div
                id="canvas-3d-viewport"
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes("application/json")) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                }}
                onDrop={(e) => {
                  const json = e.dataTransfer.getData("application/json");
                  if (!json) return;
                  e.preventDefault();
                  try {
                    const item = JSON.parse(json) as CatalogItem;
                    if (!item?.id || !item.defaultDimensions) return;
                    safeHandleAddObject(item);
                    toast.success(`Added ${item.name}`);
                  } catch {
                    // Not a catalog card.
                  }
                }}
                className={`h-full overflow-hidden ${
                  designMode === "3d"
                    ? "w-full h-full flex-1 relative"
                    : designMode === "split"
                      ? "w-full h-full min-h-0 min-w-0 rounded-lg bg-white relative shadow-xs"
                      : "absolute inset-0 pointer-events-none opacity-0 -z-50"
                }`}
              >
                <Viewer3D
                  projectId={project.id}
                  dimensions={project.dimensions}
                  objects={project.objects}
                  materials={project.materials}
                  openings={project.openings}
                  selectedObjectId={selectedObjectId}
                  onSelectObject={handleSelectObject}
                  selectedOpeningId={selectedOpeningId}
                  onSelectOpening={handleSelectOpening}
                  onUpdateOpening={safeUpdateOpening}
                  onDeleteOpening={safeDeleteOpening}
                  onAddOpening={safeAddOpening}
                  onUpdateObject={safeUpdateObject}
                  syncWhileDragging={designMode === "split"}
                  onInteractionStart={beginHistoryBatch}
                  onInteractionEnd={endHistoryBatch}
                  onDeleteObject={safeDeleteObject}
                  onAddDesignObject={safeAddDesignObject}
                  onUpdateMaterials={safeUpdateMaterials}
                  onUpdateDimensions={safeUpdateDimensions}
                  selectedHardware={selectedHardware}
                  onSelectHardware={setSelectedHardware}
                  onSwitchToPlan={() => handleSelectDesignMode("2d")}
                  isPresentationMode={false}
                  isRightPanelOpen={isRightPanelOpen && !isAIAssistantOpen}
                  onToggleRightPanel={handleToggleRightPanel}
                  isMaterialsOpen={isMaterialsOpen}
                  onToggleMaterials={setIsMaterialsOpen}
                  isToolboxOpen={isToolboxOpen}
                  onToggleToolbox={setIsToolboxOpen}
                  activeInspectorTab={inspectorTab}
                  onSelectInspectorTab={setInspectorTab}
                  isActive={
                    activeTab === "design" &&
                    (designMode === "3d" || designMode === "split")
                  }
                  zoomAction={zoomAction}
                  cameraCommand={cameraCommand}
                  onScaleChange={setCurrentZoomPct}
                  showCeiling={showCeiling}
                  onToggleCeiling={handleToggleCeiling}
                  autoRotate={autoRotate}
                  onToggleAutoRotate={handleToggleAutoRotate}
                  activeTool={activeTool3D}
                  onSelectTool={handleSelectTool}
                  lightingPanelOpen={isLightingOpen}
                  onToggleLighting={() => setIsLightingOpen((p) => !p)}
                  isLoading={isDbLoading}
                  selectedSurface={selectedSurface}
                  onSelectSurface={handleSelectSurface}
                  activeValidationAlert={activeValidationAlert}
                  onDismissAlert={() => setActiveValidationAlert(null)}
                />
              </div>
            </div>

            {/* Bottom Toolbar with unified controls: 2D, 3D, Split, Elevations, Play 360, Ceiling, Zoom, Fit, Undo, Redo */}
            <BottomToolbar2D
              isToolboxOpen={isToolboxOpen}
              activeTool={activeTool3D}
              zoom={currentZoomPct}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onResetZoom={handleFitToView}
              onUndo={safeUndo}
              onRedo={safeRedo}
              canUndo={canUndo}
              canRedo={canRedo}
              designMode={designMode}
              onSelectDesignMode={handleSelectDesignMode}
              showCeiling={showCeiling}
              onToggleCeiling={handleToggleCeiling}
              isAutoRotate={autoRotate}
              onToggleAutoRotate={handleToggleAutoRotate}
            />

            {/* Client Feedback Right-Sidebar Reopen Pill */}
            {hasClientFeedbackBar &&
              !isClientFeedbackOpen &&
              !isAIAssistantOpen && (
                <button
                  type="button"
                  onClick={() => setIsClientFeedbackOpen(true)}
                  className={`absolute right-2.5 sm:right-4 ${
                    designMode === "3d" || designMode === "split"
                      ? "top-13 sm:top-16"
                      : "top-2.5 sm:top-3.5"
                  } z-30 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-[11px] sm:text-xs font-semibold shadow-md cursor-pointer transition-colors`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>
                    {openClientPins.length +
                      (hasClientChangesRequested ? 1 : 0) >
                    0
                      ? `Client Requests (${openClientPins.length + (hasClientChangesRequested ? 1 : 0)})`
                      : `Client Records (${clientPins.length + (project.proposalApproval?.clientFeedback ? 1 : 0)})`}
                  </span>
                </button>
              )}

            {/* Floating AI Assistant Launcher / Close Toggle */}
            <button
              type="button"
              onClick={handleToggleAIAssistant}
              className={`${
                isAIAssistantOpen
                  ? "w-10 sm:w-12 p-0 justify-center z-50"
                  : "gap-1.5 sm:gap-2 pl-3 pr-3.5 sm:pl-4 sm:pr-5 z-30"
              } h-9 sm:h-12 absolute right-2.5 sm:right-4 bottom-13.5 sm:bottom-16 flex items-center transition-all duration-200 cursor-pointer shadow-[0_8px_25px_rgba(0,47,94,0.35)] hover:shadow-[0_12px_32px_rgba(0,47,94,0.5)] active:scale-95 border border-white/20 bg-[#002f5e] hover:bg-[#002447] text-white rounded-full group hover:scale-105`}
              title={
                isAIAssistantOpen ? "Close RS Remodeling AI" : "Open RS Remodeling AI"
              }
              aria-label={
                isAIAssistantOpen ? "Close RS Remodeling AI" : "Open RS Remodeling AI"
              }
            >
              {isAIAssistantOpen ? (
                <X className="w-5 h-5 sm:w-6.5 sm:h-6.5 text-white transition-transform duration-200 group-hover:rotate-90" />
              ) : (
                <>
                  <span className="whitespace-nowrap text-xs sm:text-sm font-normal">
                    RS Remodeling AI
                  </span>
                  <span
                    className="shrink-0 text-base sm:text-lg leading-none transition-transform duration-200 group-hover:scale-110"
                    aria-hidden="true"
                  >
                    ✨
                  </span>
                </>
              )}
            </button>
          </main>

          {/* Right Sidebar Drawer Inspector - strictly for 3D View mode */}
          {designMode === "3d" && !isAIAssistantOpen && isRightPanelOpen && (
            <aside className="absolute left-2 right-2 sm:left-auto sm:right-3 top-2 sm:top-3 bottom-[52px] sm:bottom-[60px] w-auto sm:w-[360px] z-40 bg-white rounded-t-xl rounded-b-none shadow-[0_10px_40px_rgba(0,0,0,0.16)] flex flex-col min-h-0 overflow-hidden">
              <div className="w-full sm:w-[360px] h-full min-h-0 flex flex-col overflow-hidden">
                <PropertyInspector
                  projectId={project.id}
                  roomType={project.roomType}
                  dimensions={project.dimensions}
                  onUpdateDimensions={safeUpdateDimensions}
                  selectedObject={selectedObject}
                  onUpdateObject={safeUpdateObject}
                  onDeleteObject={safeDeleteObject}
                  selectedOpening={selectedOpening}
                  onUpdateOpening={safeUpdateOpening}
                  onDeleteOpening={safeDeleteOpening}
                  selectedSurface={selectedSurface}
                  onSelectSurface={handleSelectSurface}
                  materials={project.materials}
                  onUpdateMaterials={safeUpdateMaterials}
                  onAddObject={safeAddObject}
                  onClose={() => {
                    rightPanelPinnedRef.current = false;
                    setIsRightPanelOpen(false);
                    setSelectedObjectId(null);
                    setSelectedOpeningId(null);
                    setSelectedSurface(null);
                  }}
                  inspectorTab={inspectorTab}
                  onTabChange={setInspectorTab}
                  onToggleToolbox={() => {
                    setIsToolboxOpen(true);
                    setIsMobileToolboxOpen(true);
                  }}
                />
              </div>
            </aside>
          )}

          {/* Right Sidebar: Client Change Requests & Item Comments */}
          {hasClientFeedbackBar &&
            isClientFeedbackOpen &&
            !isAIAssistantOpen &&
            !(designMode === "3d" && isRightPanelOpen) && (
              <div className="absolute inset-x-2 inset-y-2 sm:inset-y-3 sm:left-auto sm:right-3 z-40 w-auto sm:w-[340px] min-w-0 md:relative md:inset-auto md:w-[340px] md:max-w-none">
                <ClientFeedbackSidebar
                  approval={project.proposalApproval}
                  activeChangeOrder={activeChangeOrder}
                  onClose={() => setIsClientFeedbackOpen(false)}
                  onFocusObject={(objId) => handleSelectObject(objId, true)}
                  onMarkPinDone={handleMarkPinDone}
                  onRejectPin={handleRejectPin}
                  onReopenPin={handleReopenPin}
                  onMarkFeedbackDone={handleMarkFeedbackDone}
                  onRejectFeedback={handleRejectFeedback}
                  onReopenFeedback={handleReopenFeedback}
                  onApplyAllWithAI={handleApplyClientChangesWithAI}
                  isApplyingAiChanges={isApplyingAiChanges}
                />
              </div>
            )}

          {/* Antigravity AI Design Assistant Side Panel */}
          {isAIAssistantOpen && (
            <AIDesignAssistantSidebar
              isOpen={isAIAssistantOpen}
              onClose={() => setIsAIAssistantOpen(false)}
              project={project}
              onApplyMaterials={safeUpdateMaterials}
              onUpdateDimensions={safeUpdateDimensions}
              onAddObject={safeAddObject}
              onUpdateObject={safeUpdateObject}
              onDeleteObject={safeDeleteObject}
              onAddMultipleObjects={safeAddMultipleObjects}
              onAddOpening={safeAddOpening}
              onClearRoom={safeClearRoom}
              onApplyLayout={safeApplyLayout}
              onSetAllWalls={safeSetAllWalls}
              onToggleWall={safeToggleWall}
              onSelectTab={setActiveTab}
              onApplyTemplate={safeApplyTemplate}
              designMode={designMode}
              onSelectDesignMode={handleSelectDesignMode}
              onMoveCamera3D={handleMoveCamera3D}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onFitToView={handleFitToView}
              onToggleLighting={() => setIsLightingOpen((p) => !p)}
              onToggleCeiling={handleToggleCeiling}
              onEnsureCeilingVisible={() => setShowCeiling(true)}
              onToggleAutoRotate={handleToggleAutoRotate}
              onUndo={safeUndo}
              onRedo={safeRedo}
              canUndo={canUndo}
              canRedo={canRedo}
              onUpdateOpening={safeUpdateOpening}
              onDeleteOpening={safeDeleteOpening}
              selectedHardware={selectedHardware}
              onSelectHardware={setSelectedHardware}
              selectedObjectId={selectedObjectId}
              onSelectObject={handleSelectObject}
              externalPrefetchedSession={
                prewarmUsable ? prewarmedRealtimeSession : null
              }
              onConsumeExternalPrefetch={() =>
                setPrewarmedRealtimeSession(null)
              }
              pendingEditUpload={pendingChatEditUpload}
              onConsumePendingEditUpload={() => setPendingChatEditUpload(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Check,
  Copy,
  Edit3,
  FileText,
  GitCompareArrows,
  Layers,
  Lock,
  MapPin,
  MessageSquare,
  Maximize2,
  Minimize2,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Split,
  X,
} from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { Planner2D } from "@/modules/kitchen-rooms/components/editor/planner-2d";
import { Viewer3D } from "@/modules/kitchen-rooms/components/editor/viewer-3d";
import {
  ComparisonDesignOption,
  DesignComparisonView,
} from "@/modules/kitchen-rooms/components/studio/design-comparison-view";
import {
  DEFAULT_ESTIMATE_SETTINGS,
  buildCommercialEstimate,
  createEstimateSnapshot,
} from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";
import { ProjectApi } from "@/modules/kitchen-rooms/lib/api/project-api";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import {
  ChangeOrderItem,
  DesignMarkupPin,
  DesignMarkupPoint,
  ProjectDesign,
  ProposalApproval,
} from "@/modules/kitchen-rooms/types/design";
import { toast } from "sonner";

export interface PublicSharePayload {
  project: Pick<
    ProjectDesign,
    | "id"
    | "name"
    | "clientName"
    | "roomType"
    | "status"
    | "revision"
    | "dimensions"
    | "openings"
    | "objects"
    | "materials"
    | "updatedAt"
  >;
  quoteSummary: {
    grandTotal: number;
    baseQuoteTotal: number;
    approvedChangeOrdersTotal: number;
    revisedContractTotal: number;
    customerSubtotal?: number;
    materialSellTotal?: number;
    laborSellTotal?: number;
    discountAmount?: number;
    taxAmount: number;
    lineCount: number;
    countertopSqFt: number;
  };
  quoteLines?: Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    totalPrice: number;
  }>;
  designOptions?: Array<Omit<ComparisonDesignOption, "roomType" | "projectName">>;
  changeOrders: Array<
    Pick<
      ChangeOrderItem,
      | "id"
      | "number"
      | "title"
      | "reason"
      | "designImpact"
      | "type"
      | "amountDelta"
      | "status"
      | "createdAt"
      | "approvedAt"
    >
  >;
  proposalApproval: Pick<
    ProposalApproval,
    | "status"
    | "approvedAt"
    | "signerName"
    | "signatureText"
    | "signatureDataUrl"
    | "clientDecision"
    | "clientFeedback"
    | "clientFeedbackStatus"
    | "reviewedAt"
    | "ownerReply"
    | "ownerRepliedAt"
    | "lockedGrandTotal"
    | "markupPins"
  >;
}

interface ClientReviewPortalProps {
  onBackToStudio?: () => void;
  onBackToQuotes?: () => void;
  hideHeader?: boolean;
  publicData?: PublicSharePayload;
  onPublicAction?: (payload: Record<string, any>) => Promise<void>;
}

type ReviewDecision = "approve" | "changes" | "reject";

export function ClientReviewPortal({
  onBackToStudio,
  onBackToQuotes,
  hideHeader = false,
  publicData,
  onPublicAction,
}: ClientReviewPortalProps) {
  const studioCtx = useProject();
  const isPublicShareMode = Boolean(publicData);

  const activeProject = publicData ? publicData.project : studioCtx.project;
  const activeApproval = publicData
    ? publicData.proposalApproval
    : studioCtx.project.proposalApproval;

  const settings = !publicData
    ? studioCtx.project.estimateSettings || DEFAULT_ESTIMATE_SETTINGS
    : DEFAULT_ESTIMATE_SETTINGS;
  const studioEstimate = useMemo(
    () =>
      publicData
        ? null
        : buildCommercialEstimate(studioCtx.project, settings),
    [publicData, studioCtx.project, settings],
  );

  const quoteSummary = publicData
    ? publicData.quoteSummary
    : {
        grandTotal: studioEstimate!.summary.grandTotal,
        baseQuoteTotal: studioEstimate!.summary.baseQuoteTotal,
        approvedChangeOrdersTotal:
          studioEstimate!.summary.approvedChangeOrdersTotal,
        revisedContractTotal: studioEstimate!.summary.revisedContractTotal,
        customerSubtotal: studioEstimate!.summary.customerSubtotal,
        materialSellTotal: studioEstimate!.summary.materialSellTotal,
        laborSellTotal: studioEstimate!.summary.laborSellTotal,
        discountAmount: studioEstimate!.summary.discountAmount,
        taxAmount: studioEstimate!.summary.taxAmount,
        lineCount: studioEstimate!.lines.length,
        countertopSqFt: studioEstimate!.countertopSummary.totalNetSqFt,
      };

  const quoteLines = publicData
    ? publicData.quoteLines || []
    : studioEstimate!.lines.map((line) => ({
        id: line.id,
        name: line.name,
        description: line.description,
        category: line.category,
        quantity: line.quantity,
        unit: line.unit,
        unitPrice: line.unitPrice,
        totalPrice: line.totalPrice,
      }));

  const existingDecision: ReviewDecision =
    activeApproval?.clientDecision === "rejected"
      ? "reject"
      : activeApproval?.clientDecision === "changes_requested"
        ? "changes"
        : "approve";

  const [decision, setDecision] = useState<ReviewDecision>(existingDecision);
  const [reviewerName, setReviewerName] = useState(
    activeApproval?.signerName || activeProject.clientName || "",
  );
  const [signerEmail, setSignerEmail] = useState(
    !publicData
      ? studioCtx.project.proposalApproval?.signerEmail ||
          studioCtx.project.clientEmail ||
          ""
      : "",
  );
  const [signatureText, setSignatureText] = useState(
    activeApproval?.signerName || activeProject.clientName || "",
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [hasDrawnSignature, setHasDrawnSignature] = useState(false);
  const [comments, setComments] = useState(
    activeApproval?.clientFeedback || "",
  );

  const [previewViewMode, setPreviewViewMode] = useState<"3d" | "2d" | "split">("3d");
  const [isPlaying360, setIsPlaying360] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedCommentRef, setSelectedCommentRef] = useState<{
    objectId?: string;
    objectName?: string;
    point?: DesignMarkupPoint;
  } | null>(null);
  const [pinCommentDraft, setPinCommentDraft] = useState("");
  const [rejectingPinId, setRejectingPinId] = useState<string | null>(null);
  const [pinRejectReason, setPinRejectReason] = useState("");
  const [isRejectingOverall, setIsRejectingOverall] = useState(false);
  const [overallRejectReason, setOverallRejectReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingComment, setIsAddingComment] = useState(false);
  const [isComparingOptions, setIsComparingOptions] = useState(false);
  const [isEditingReview, setIsEditingReview] = useState(
    !activeApproval?.reviewedAt && activeApproval?.status !== "approved",
  );

  const previewRef = useRef<HTMLDivElement | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingSigRef = useRef(false);

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const isAlreadyReviewed =
    !isEditingReview &&
    Boolean(activeApproval?.reviewedAt || activeApproval?.status === "approved");

  const roomLabel =
    activeProject.roomType === "bathroom" ? "bathroom" : "kitchen";
  const roomWFeet = (activeProject.dimensions.widthInches / 12)
    .toFixed(1)
    .replace(/\.0$/, "");
  const roomLFeet = (activeProject.dimensions.lengthInches / 12)
    .toFixed(1)
    .replace(/\.0$/, "");
  const roomHFeet = (activeProject.dimensions.heightInches / 12)
    .toFixed(1)
    .replace(/\.0$/, "");

  const markupPins = activeApproval?.markupPins || [];
  const comparisonOptions = useMemo<ComparisonDesignOption[]>(() => {
    const saved = publicData
      ? (publicData.designOptions || []).map((opt) => ({
          ...opt,
          roomType: activeProject.roomType,
          projectName: activeProject.name,
        }))
      : (studioCtx.project.estimateSnapshots || [])
          .filter((s) => Boolean(s.snapshotData))
          .map((s) => ({
            id: s.id,
            label: s.label || `Option v${s.version}`,
            badge: s.isOfficialApproved ? "Approved" : `v${s.version}`,
            createdAt: s.createdAt,
            grandTotal: s.grandTotal,
            lineCount: s.lineCount,
            dimensions: s.snapshotData!.dimensions,
            objects: s.snapshotData!.objects,
            openings: s.snapshotData!.openings,
            materials: s.snapshotData!.materials,
            roomType: activeProject.roomType,
            projectName: activeProject.name,
          }));

    if (saved.length === 0) return [];

    const currentOpt: ComparisonDesignOption = {
      id: "__current__",
      label: `Current Proposal (Rev ${activeProject.revision})`,
      badge: activeApproval?.status === "approved" ? "Approved" : "Current",
      grandTotal: quoteSummary.revisedContractTotal,
      lineCount: quoteSummary.lineCount,
      dimensions: activeProject.dimensions,
      objects: activeProject.objects,
      openings: activeProject.openings,
      materials: activeProject.materials,
      roomType: activeProject.roomType,
      projectName: activeProject.name,
    };

    return [currentOpt, ...saved];
  }, [
    publicData,
    studioCtx.project.estimateSnapshots,
    activeProject,
    activeApproval?.status,
    quoteSummary.revisedContractTotal,
    quoteSummary.lineCount,
  ]);
  const activeCurrentComments = useMemo(
    () =>
      markupPins.filter(
        (p) =>
          !p.changeOrderId &&
          !p.resolved &&
          p.resolutionStatus !== "done" &&
          p.resolutionStatus !== "rejected",
      ),
    [markupPins],
  );

  const handlePickSceneTarget = (payload: {
    objectId?: string;
    objectName?: string;
    point: DesignMarkupPoint;
  }) => {
    const hasItem = Boolean(payload.objectId || payload.objectName);
    setSelectedCommentRef({
      objectId: payload.objectId,
      objectName: payload.objectName,
      point: hasItem ? undefined : payload.point,
    });
  };

  const handleOpenContextComments = (payload: {
    objectId?: string;
    objectName: string;
  }) => {
    const hasItem = Boolean(
      payload.objectId ||
        (payload.objectName && payload.objectName !== "General Room Layout"),
    );
    setSelectedCommentRef((prev) => ({
      objectId: payload.objectId,
      objectName:
        payload.objectName && payload.objectName !== "General Room Layout"
          ? payload.objectName
          : undefined,
      point: hasItem ? undefined : prev?.point,
    }));
    commentInputRef.current?.focus();
  };

  // Signature canvas pointer helpers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    isDrawingSigRef.current = true;
    const { x, y } = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#003f7d";
    setHasDrawnSignature(true);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSigRef.current) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    isDrawingSigRef.current = false;
  };

  const handleClearSig = () => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasDrawnSignature(false);
  };

  const handleToggleFullscreen = async () => {
    if (!previewRef.current) return;
    try {
      if (!document.fullscreenElement && !isFullscreen) {
        if (previewRef.current.requestFullscreen) {
          await previewRef.current.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleCopyShareLink = async () => {
    if (publicData) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard");
      } catch {
        toast.info("Copy the URL from your browser address bar");
      }
      return;
    }

    const existingToken = studioCtx.project.proposalApproval?.shareToken;
    const token =
      existingToken ||
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
        : `rev${Date.now().toString(36)}`);

    const updatedApproval: ProposalApproval = {
      ...(studioCtx.project.proposalApproval || { status: "pending" }),
      shareToken: token,
      shareEnabled: true,
    };

    const nextProj: ProjectDesign = {
      ...studioCtx.project,
      proposalApproval: updatedApproval,
      updatedAt: new Date().toISOString(),
    };

    studioCtx.setProject(nextProj);

    // Flush estimate immediately so the public /share/[token] link resolves without delay
    if (nextProj.id && nextProj.id !== "proj-blank" && studioEstimate) {
      try {
        await ProjectApi.saveEstimate(nextProj.id, {
          subtotal: studioEstimate.summary.customerSubtotal,
          taxAmount: studioEstimate.summary.taxAmount,
          totalAmount: studioEstimate.summary.revisedContractTotal,
          marginPercent: studioEstimate.summary.grossMarginPct,
          bomItemsJson: studioEstimate.lines,
          laborJson: {
            laborHoursTotal: studioEstimate.summary.laborHoursTotal,
            laborHourlyRate: studioEstimate.settings.laborHourlyRate,
            laborSellTotal: studioEstimate.summary.laborSellTotal,
            estimateSettings: nextProj.estimateSettings,
            estimateSnapshots: nextProj.estimateSnapshots || [],
            changeOrders: nextProj.changeOrders || [],
            proposalApproval: updatedApproval,
            summary: studioEstimate.summary,
          },
          notes: `Rev ${nextProj.revision} · ${nextProj.name}`,
        });
      } catch {
        // Fallback auto-save handles offline state
      }
    }

    const shareUrl = `${window.location.origin}${kitchenPath(`/share/${token}`)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Private client share link copied to clipboard");
    } catch {
      toast.success(`Share link ready: /share/${token}`);
    }
  };

  const handleAddMarkupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPublicShareMode) return;
    const comment = pinCommentDraft.trim();
    if (!comment) return;

    const pinAuthor =
      reviewerName.trim() || activeProject.clientName || "Client";
    const refObjectId = selectedCommentRef?.objectId || undefined;
    const refObjectName = selectedCommentRef?.objectName || undefined;
    const refPoint = selectedCommentRef?.point || undefined;

    if (publicData && onPublicAction) {
      setIsAddingComment(true);
      try {
        await onPublicAction({
          action: "add_markup_pin",
          objectId: refObjectId,
          objectName: refObjectName,
          point: refPoint,
          comment,
          author: pinAuthor,
        });
        setPinCommentDraft("");
        setSelectedCommentRef(null);
        toast.success("Comment saved");
      } finally {
        setIsAddingComment(false);
      }
      return;
    }

    const nextPin: DesignMarkupPin = {
      id: `pin-${Date.now()}`,
      objectId: refObjectId,
      objectName: refObjectName,
      point: refPoint,
      comment,
      author: pinAuthor,
      createdAt: new Date().toISOString(),
    };
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        markupPins: [...(prev.proposalApproval?.markupPins || []), nextPin],
      },
      updatedAt: new Date().toISOString(),
    }));
    setPinCommentDraft("");
    setSelectedCommentRef(null);
    toast.success("Comment saved");
  };

  const handleMarkPinDone = (pinId: string) => {
    if (isPublicShareMode) return;
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
          p.id === pinId
            ? {
                ...p,
                resolved: true,
                resolutionStatus: "done",
                resolutionReason: undefined,
                resolvedAt: new Date().toISOString(),
              }
            : p,
        ),
      },
      updatedAt: new Date().toISOString(),
    }));
    toast.success("Comment marked done");
  };

  const handleRejectPin = (pinId: string) => {
    if (isPublicShareMode) return;
    const reason = pinRejectReason.trim();
    if (!reason) {
      toast.error("Please provide a reason for rejecting");
      return;
    }
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
          p.id === pinId
            ? {
                ...p,
                resolved: true,
                resolutionStatus: "rejected",
                resolutionReason: reason,
                resolvedAt: new Date().toISOString(),
              }
            : p,
        ),
      },
      updatedAt: new Date().toISOString(),
    }));
    setRejectingPinId(null);
    setPinRejectReason("");
    toast.success("Comment rejected with reason");
  };

  const handleReopenPin = (pinId: string) => {
    if (isPublicShareMode) return;
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        markupPins: (prev.proposalApproval?.markupPins || []).map((p) =>
          p.id === pinId
            ? {
                ...p,
                resolved: false,
                resolutionStatus: "open",
                resolutionReason: undefined,
                resolvedAt: undefined,
              }
            : p,
        ),
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleMarkFeedbackDone = () => {
    if (isPublicShareMode) return;
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        clientFeedbackStatus: "done",
        ownerReply: undefined,
        ownerRepliedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    }));
    toast.success("Client request marked done");
  };

  const handleRejectFeedback = () => {
    if (isPublicShareMode) return;
    const reason = overallRejectReason.trim();
    if (!reason) {
      toast.error("Please provide a reason for rejecting");
      return;
    }
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        clientFeedbackStatus: "rejected",
        ownerReply: reason,
        ownerRepliedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    }));
    setIsRejectingOverall(false);
    setOverallRejectReason("");
    toast.success("Client request rejected with reason");
  };

  const handleReopenFeedback = () => {
    if (isPublicShareMode) return;
    studioCtx.setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        clientFeedbackStatus: "open",
        ownerReply: undefined,
        ownerRepliedAt: undefined,
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleRequestReview = async () => {
    if (activeCurrentComments.length === 0 || isSubmitting) return;
    const cleanName =
      reviewerName.trim() || activeProject.clientName || "Client";
    const cleanFeedback = comments.trim();

    if (publicData && onPublicAction) {
      setIsSubmitting(true);
      try {
        await onPublicAction({
          action: "request_changes",
          signerName: cleanName,
          comments: cleanFeedback || undefined,
        });
        setIsEditingReview(false);
        toast.success(
          `Change order created with ${activeCurrentComments.length} comment${activeCurrentComments.length > 1 ? "s" : ""} and sent for review.`,
        );
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const cleanName =
      reviewerName.trim() || activeProject.clientName || "Client";
    const cleanFeedback = comments.trim();

    if (decision === "approve") {
      if (!acceptedTerms) {
        toast.error("Please accept the proposal terms to sign and approve.");
        return;
      }
      const sigDataUrl =
        hasDrawnSignature && sigCanvasRef.current
          ? sigCanvasRef.current.toDataURL("image/png")
          : undefined;
      const finalSigText = signatureText.trim() || cleanName;

      if (publicData && onPublicAction) {
        setIsSubmitting(true);
        try {
          await onPublicAction({
            action: "approve_proposal",
            signerName: cleanName,
            signerEmail: signerEmail.trim(),
            signatureText: finalSigText,
            signatureDataUrl: sigDataUrl,
            comments: cleanFeedback || undefined,
            acceptedTerms: true,
          });
          setIsEditingReview(false);
          toast.success("Design and proposal signed & approved.");
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      const snap = createEstimateSnapshot(
        studioCtx.project,
        studioEstimate!,
        `Signed quote rev ${studioCtx.project.revision}`,
        "approved",
      );
      snap.isOfficialApproved = true;

      studioCtx.setProject((prev) => ({
        ...prev,
        status: "approved",
        estimateSnapshots: [
          snap,
          ...(prev.estimateSnapshots || []).map((s) => ({
            ...s,
            isOfficialApproved: false,
          })),
        ],
        proposalApproval: {
          ...(prev.proposalApproval || { status: "approved" }),
          status: "approved",
          approvedAt: now,
          reviewedAt: now,
          signerName: cleanName,
          signerEmail:
            signerEmail.trim() ||
            prev.proposalApproval?.signerEmail ||
            prev.clientEmail ||
            "",
          signatureText: finalSigText,
          signatureDataUrl: sigDataUrl,
          lockedGrandTotal: quoteSummary.grandTotal,
          approvedSnapshotId: snap.id,
          clientDecision: "approved",
          clientFeedback: cleanFeedback || prev.proposalApproval?.clientFeedback,
        },
        updatedAt: now,
      }));
      setIsEditingReview(false);
      toast.success("Design and proposal signed, approved & locked!");
      return;
    }

    if (decision === "changes") {
      const unlinkedPins = markupPins.filter(
        (p) =>
          !p.changeOrderId &&
          !p.resolved &&
          p.resolutionStatus !== "done" &&
          p.resolutionStatus !== "rejected",
      );
      if (unlinkedPins.length === 0 && !cleanFeedback) {
        toast.error("Add at least one comment or describe the changes before sending.");
        return;
      }
    }

    if (publicData && onPublicAction) {
      setIsSubmitting(true);
      try {
        await onPublicAction({
          action:
            decision === "changes" ? "request_changes" : "decline_proposal",
          signerName: cleanName,
          comments: cleanFeedback || undefined,
        });
        setIsEditingReview(false);
        toast.success(
          decision === "changes"
            ? "Change order created from your comments and sent to your designer."
            : "Proposal marked as declined.",
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (decision === "changes") {
      studioCtx.setProject((prev) => {
        const existingPins = prev.proposalApproval?.markupPins || [];
        const unlinkedPins = existingPins.filter(
          (p) =>
            !p.changeOrderId &&
            !p.resolved &&
            p.resolutionStatus !== "done" &&
            p.resolutionStatus !== "rejected",
        );
        const prevCos = prev.changeOrders || [];
        const coId = `co-${Date.now()}`;
        const coNumber = `CO-${String(prevCos.length + 1).padStart(3, "0")}`;
        const newCo: ChangeOrderItem = {
          id: coId,
          number: coNumber,
          title:
            unlinkedPins.length > 0
              ? `Client Change Request (${unlinkedPins.length} comment${unlinkedPins.length > 1 ? "s" : ""})`
              : cleanFeedback.slice(0, 56) || "Client Change Request",
          reason:
            cleanFeedback ||
            unlinkedPins
              .map((p, idx) => `#${idx + 1}${p.objectName ? ` (${p.objectName})` : ""}: ${p.comment}`)
              .join(" | "),
          designImpact:
            unlinkedPins.length > 0
              ? `${unlinkedPins.length} client comment${unlinkedPins.length > 1 ? "s" : ""} bundled`
              : cleanFeedback || "Client requested design adjustments",
          type: "design_revision",
          costDelta: 0,
          amountDelta: 0,
          status: "pending",
          createdAt: now,
          sourceCommentIds: unlinkedPins.map((p) => p.id),
          clientNotes: cleanFeedback || undefined,
          clientAuthor: cleanName,
          beforeSnapshot: {
            objects: JSON.parse(JSON.stringify(prev.objects || [])),
            materials: JSON.parse(JSON.stringify(prev.materials)),
            openings: JSON.parse(JSON.stringify(prev.openings || [])),
            dimensions: JSON.parse(JSON.stringify(prev.dimensions)),
          },
        };
        const linkedIds = new Set(unlinkedPins.map((p) => p.id));
        const wasApproved = prev.proposalApproval?.status === "approved";
        return {
          ...prev,
          status: wasApproved ? prev.status : "draft",
          changeOrders: [newCo, ...prevCos],
          proposalApproval: {
            ...(prev.proposalApproval || { status: "pending" }),
            status: wasApproved ? "approved" : "pending",
            reviewedAt: now,
            signerName: cleanName,
            clientDecision: "changes_requested",
            clientFeedback: cleanFeedback || prev.proposalApproval?.clientFeedback,
            clientFeedbackStatus: "open",
            ownerReply: undefined,
            ownerRepliedAt: undefined,
            markupPins: existingPins.map((p) =>
              linkedIds.has(p.id) ? { ...p, changeOrderId: coId } : p,
            ),
          },
          updatedAt: now,
        };
      });
      setIsEditingReview(false);
      toast.success("Change order created from comments and sent to studio.");
      return;
    }

    studioCtx.setProject((prev) => ({
      ...prev,
      status: "draft",
      proposalApproval: {
        ...(prev.proposalApproval || { status: "pending" }),
        status: "pending",
        reviewedAt: now,
        signerName: cleanName,
        clientDecision: "rejected",
        clientFeedback: cleanFeedback || prev.proposalApproval?.clientFeedback,
      },
      updatedAt: now,
    }));
    setIsEditingReview(false);
    toast.success("Review status set to declined.");
  };

  const decisionMeta =
    decision === "approve"
      ? {
          headline: "Approve & sign this design proposal",
          subtext: `Locks layout, finishes, and fixed contract price of ${formatCurrency(quoteSummary.revisedContractTotal)}.`,
          submitLabel: "Sign & approve proposal",
          submitClass: "bg-[#003f7d] hover:bg-[#002f5e] text-white",
        }
      : decision === "changes"
        ? {
            headline: "Request design or finish adjustments",
            subtext:
              "Returns the design to draft and sends your comments & item pins to the designer.",
            submitLabel: "Send change request",
            submitClass: "bg-[#003f7d] hover:bg-[#002f5e] text-white",
          }
        : {
            headline: "Decline current proposal",
            subtext:
              "Marks this option as declined so your designer can prepare a fresh direction.",
            submitLabel: "Submit declined review",
            submitClass: "bg-red-600 hover:bg-red-700 text-white",
          };

  const currentStatusBadge =
    activeApproval?.status === "approved"
      ? {
          label: "Approved & Locked",
          dot: "bg-emerald-500",
          text: "text-emerald-700",
        }
      : activeApproval?.clientDecision === "changes_requested"
        ? {
            label: "Changes Requested",
            dot: "bg-amber-500",
            text: "text-amber-700",
          }
        : activeApproval?.clientDecision === "rejected"
          ? {
              label: "Declined",
              dot: "bg-red-500",
              text: "text-red-700",
            }
          : {
              label: "Awaiting Review",
              dot: "bg-[#003f7d]",
              text: "text-slate-700",
            };

  return (
    <div className="flex flex-col h-full bg-[#f8fafc] text-slate-900 overflow-y-auto">
      {!hideHeader && (
        <header className="h-16 bg-white border-b border-slate-100 px-3 sm:px-6 flex items-center justify-between shrink-0">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#003f7d] text-white flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="max-w-[55vw] truncate font-semibold text-sm text-slate-900 sm:max-w-none">
                {activeProject.name}
              </div>
              <div className="text-xs text-slate-500">Client design review</div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5 text-[#003f7d]" />
              <span>Private client review</span>
            </span>
            {onBackToStudio && !isPublicShareMode && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onBackToStudio}
                className="text-xs h-8 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 cursor-pointer shadow-none"
              >
                Back to Studio
              </Button>
            )}
          </div>
        </header>
      )}

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
        {!isPublicShareMode && (
          <div className="bg-[#003f7d]/5 border border-[#003f7d]/20 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center gap-2.5 text-[#003f7d]">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-semibold">Owner Preview Mode</span>{" "}
                <span className="text-[#003f7d]/80">
                  · Client review, markup pins, and E-Signatures are completed strictly on the private shareable link.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Client Share Link</span>
            </button>
          </div>
        )}

        {/* Heading & Share Bar */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Review your {roomLabel} design
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${currentStatusBadge.text}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${currentStatusBadge.dot}`}
                />
                {currentStatusBadge.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              {activeProject.name}
              {activeProject.clientName
                ? ` · Prepared for ${activeProject.clientName}`
                : ""}{" "}
              · Revision {activeProject.revision}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {comparisonOptions.length >= 2 && (
              <button
                type="button"
                onClick={() => setIsComparingOptions((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isComparingOptions
                    ? "bg-[#003f7d] text-white"
                    : "bg-slate-100 hover:bg-slate-200/70 text-slate-700"
                }`}
              >
                <GitCompareArrows className="w-3.5 h-3.5" />
                <span>
                  {isComparingOptions ? "Exit Compare" : "Compare Options"}
                </span>
              </button>
            )}
            {isPublicShareMode ? (
              <button
                type="button"
                onClick={handleRequestReview}
                disabled={activeCurrentComments.length === 0 || isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
                title={
                  activeCurrentComments.length === 0
                    ? "Add at least one comment to request a review"
                    : "Convert active comments into a change order and send to your designer"
                }
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isSubmitting
                    ? "Sending..."
                    : activeCurrentComments.length > 0
                      ? `Request Review (${activeCurrentComments.length})`
                      : "Request Review"}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#003f7d]" />
                  <span>Copy Client Share Link</span>
                </button>
                {onBackToQuotes && (
                  <button
                    type="button"
                    onClick={onBackToQuotes}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#003f7d]" />
                    <span>View Itemized Quote</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Side-by-Side Design Comparison (when active) */}
        {isComparingOptions && comparisonOptions.length >= 2 ? (
          <DesignComparisonView
            options={comparisonOptions}
            title="Compare Design Options Side-by-Side"
            subtitle={`Compare layouts, finishes, and pricing for your ${roomLabel}.`}
            defaultLeftId={comparisonOptions[1]?.id}
            defaultRightId={comparisonOptions[0]?.id}
            onClose={() => setIsComparingOptions(false)}
          />
        ) : (
        /* Live 2D / 3D Room Preview Card + Separate Right Comments Sidebar Card */
        <div className="flex flex-col lg:flex-row items-stretch gap-5">
          {/* Left Card: Standalone 2D / 3D Viewport */}
          <div className="flex-1 min-w-0 bg-white rounded-2xl overflow-hidden border border-slate-200/75 shadow-xs">
            <div
              ref={previewRef}
              className={
                isFullscreen &&
                (typeof document === "undefined" || !document.fullscreenElement)
                  ? "fixed inset-0 z-50 bg-[#f5f7fb]"
                  : "relative h-[460px] sm:h-[540px] lg:h-[620px] w-full bg-[#f5f7fb] overflow-hidden"
              }
            >
              <div
                className={`w-full h-full ${
                  previewViewMode === "split"
                    ? "grid grid-cols-1 lg:grid-cols-2 gap-2 p-2 bg-slate-100"
                    : "relative"
                }`}
              >
                {/* 2D Floor Plan View */}
                <div
                  className={
                    previewViewMode === "2d"
                      ? "w-full h-full relative"
                      : previewViewMode === "split"
                        ? "w-full h-full min-h-0 min-w-0 rounded-xl bg-white relative overflow-hidden"
                        : "absolute inset-0 pointer-events-none opacity-0 -z-50"
                  }
                >
                  <Planner2D
                    dimensions={activeProject.dimensions}
                    openings={activeProject.openings}
                    objects={activeProject.objects}
                    selectedObjectId={selectedCommentRef?.objectId || null}
                    onSelectObject={() => {}}
                    onUpdateObject={() => {}}
                    onDeleteObject={() => {}}
                    cabinetColor={activeProject.materials.cabinetFinish.color}
                    wallColor={activeProject.materials.wallPaint?.color || "#F8FAFC"}
                    wallDesign={activeProject.materials.wallPaint?.design || "paint"}
                    wallName={activeProject.materials.wallPaint?.name || "Soft Linen Gray"}
                    floorColor={activeProject.materials.flooring?.color || "#D4B996"}
                    floorDesign={activeProject.materials.flooring?.material || "hardwood_oak"}
                    isActive={previewViewMode === "2d" || previewViewMode === "split"}
                    activeTool="view"
                    lockViewport={true}
                    onContextMenuItem={handleOpenContextComments}
                    onPickSceneTarget={handlePickSceneTarget}
                    activeCommentPoint={selectedCommentRef?.point || null}
                    commentPins={markupPins.map((p, idx) => ({
                      id: p.id,
                      index: idx + 1,
                      objectId: p.objectId,
                      point: p.point,
                      resolutionStatus: p.resolutionStatus,
                      resolved: p.resolved,
                    }))}
                    roomType={activeProject.roomType}
                    projectName={activeProject.name}
                  />
                </div>

                {/* 3D Visualizer View */}
                <div
                  className={
                    previewViewMode === "3d"
                      ? "w-full h-full relative"
                      : previewViewMode === "split"
                        ? "w-full h-full min-h-0 min-w-0 rounded-xl bg-white relative overflow-hidden"
                        : "absolute inset-0 pointer-events-none opacity-0 -z-50"
                  }
                >
                  <Viewer3D
                    dimensions={activeProject.dimensions}
                    objects={activeProject.objects}
                    materials={activeProject.materials}
                    openings={activeProject.openings}
                    selectedObjectId={selectedCommentRef?.objectId || null}
                    onSelectObject={() => {}}
                    isPresentationMode={true}
                    activeTool="view"
                    autoRotate={isPlaying360}
                    showCeiling={false}
                    isActive={previewViewMode === "3d" || previewViewMode === "split"}
                    initialCameraMode="inside"
                    onContextMenuItem={handleOpenContextComments}
                    onPickSceneTarget={handlePickSceneTarget}
                  />
                </div>
              </div>

              {/* Top-Left Controls: 360° Tour */}
              <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-2 flex-wrap">
                {previewViewMode !== "2d" && (
                  <button
                    type="button"
                    onClick={() => setIsPlaying360((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-800 text-xs font-medium cursor-pointer transition-colors shadow-xs"
                  >
                    {isPlaying360 ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#003f7d]" />
                        <span>Pause Tour</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#003f7d]" />
                        <span>360° Tour</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Top-Right View Mode Switcher: 3D View / 2D Plan / Split View */}
              <div className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 shadow-xs">
                <button
                  type="button"
                  onClick={() => setPreviewViewMode("3d")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    previewViewMode === "3d"
                      ? "bg-[#003f7d] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>3D View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewMode("2d")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    previewViewMode === "2d"
                      ? "bg-[#003f7d] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>2D Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewMode("split")}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    previewViewMode === "split"
                      ? "bg-[#003f7d] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Split className="w-3.5 h-3.5" />
                  <span>Split View</span>
                </button>
              </div>

              {/* Working Fullscreen Toggle */}
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="absolute bottom-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-800 text-xs font-medium cursor-pointer transition-colors shadow-xs"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5 text-[#003f7d]" />
                    <span>Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5 text-[#003f7d]" />
                    <span>Fullscreen View</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Card: Separate Comments Sidebar */}
          <aside className="w-full lg:w-[370px] shrink-0 bg-white rounded-2xl border border-slate-200/75 shadow-xs flex flex-col overflow-hidden h-[500px] lg:h-[620px]">
            {/* Minimal Studio Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-white shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-[#003f7d]/10 text-[#003f7d] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 truncate">
                  Comments
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums shrink-0">
                {markupPins.length}
              </span>
            </div>

            {/* Clean Composer (No dropdown — direct click selection + optional reference) */}
            {isPublicShareMode && (
              <form
                onSubmit={handleAddMarkupPin}
                className="p-4 border-b border-slate-100 bg-white shrink-0 space-y-2.5 text-xs"
              >
                <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 focus-within:border-[#003f7d] focus-within:bg-white transition-colors p-3 space-y-2.5">
                  {selectedCommentRef?.objectName && (
                    <div className="flex items-center gap-1.5 pb-2 border-b border-slate-200/60">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#003f7d]/10 text-[#003f7d] text-[11px] font-medium max-w-full">
                        <Box className="w-3 h-3 shrink-0" />
                        <span className="truncate">{selectedCommentRef.objectName}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedCommentRef(null)}
                          className="hover:text-rose-600 cursor-pointer shrink-0"
                          aria-label="Remove item reference"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    </div>
                  )}

                  <textarea
                    ref={commentInputRef}
                    rows={2}
                    required
                    value={pinCommentDraft}
                    onChange={(e) => setPinCommentDraft(e.target.value)}
                    placeholder="Write a comment..."
                    className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none"
                  />

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-400 truncate">
                      {selectedCommentRef?.objectName || selectedCommentRef?.point
                        ? "Reference attached"
                        : "Select item or point (optional)"}
                    </span>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isAddingComment || !pinCommentDraft.trim()}
                      className="h-7 px-3 rounded-lg bg-[#003f7d] hover:bg-[#002f5e] text-white text-[11px] font-semibold cursor-pointer shadow-none shrink-0"
                    >
                      {isAddingComment ? "Saving..." : "Add Comment"}
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {/* Scrollable Comments Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50/50 text-xs">
              {markupPins.length === 0 ? (
                <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center px-4">
                  <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-2">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-medium text-slate-600">
                    No comments yet
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 max-w-[220px]">
                    {isPublicShareMode
                      ? "Leave general feedback above or select an item or point directly in the room."
                      : "Client comments and studio statuses will appear here."}
                  </p>
                </div>
              ) : (
                [...markupPins]
                  .map((pin, idx) => ({ pin, number: idx + 1 }))
                  .sort(
                    (a, b) =>
                      new Date(b.pin.createdAt).getTime() -
                      new Date(a.pin.createdAt).getTime(),
                  )
                  .map(({ pin, number }) => {
                  const pinStatus =
                    pin.resolutionStatus ?? (pin.resolved ? "done" : "open");
                  const isFocused =
                    Boolean(pin.objectId && selectedCommentRef?.objectId === pin.objectId) ||
                    Boolean(
                      pin.point &&
                        selectedCommentRef?.point &&
                        pin.point.x === selectedCommentRef.point.x &&
                        (pin.point.z ?? pin.point.y) ===
                          (selectedCommentRef.point.z ?? selectedCommentRef.point.y),
                    );
                  return (
                    <div
                      key={pin.id}
                      onClick={() => {
                        if (pin.objectId || pin.point) {
                          setSelectedCommentRef({
                            objectId: pin.objectId,
                            objectName: pin.objectName,
                            point: pin.point,
                          });
                        }
                      }}
                      className={`bg-white rounded-xl p-3.5 space-y-2 border transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                        pin.objectId || pin.point ? "cursor-pointer" : ""
                      } ${
                        isFocused
                          ? "border-[#003f7d] ring-2 ring-[#003f7d]/10"
                          : "border-slate-200/80 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold shrink-0 tabular-nums">
                            {number}
                          </span>
                          <span className="font-semibold text-slate-900 truncate">
                            {pin.objectName || "General Comment"}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            pinStatus === "done"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                              : pinStatus === "rejected"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/70"
                                : "bg-slate-100 text-slate-600 border border-slate-200/70"
                          }`}
                        >
                          {pinStatus === "done"
                            ? "Done"
                            : pinStatus === "rejected"
                              ? "Rejected"
                              : "Open"}
                        </span>
                      </div>

                      {!pin.objectName && !pin.objectId && pin.point && (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50/70 text-emerald-700 text-[10px] font-medium max-w-full">
                          <MapPin className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">
                            {pin.point.label ||
                              `${(pin.point.x / 12).toFixed(1)}' × ${((pin.point.z ?? pin.point.y) / 12).toFixed(1)}'`}
                          </span>
                        </div>
                      )}

                      <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {pin.comment}
                      </p>

                      <div className="text-[11px] text-slate-400">
                        {pin.author} ·{" "}
                        {new Date(pin.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </div>

                      {pinStatus === "rejected" && pin.resolutionReason && (
                        <div className="rounded-lg bg-rose-50 border border-rose-200/80 px-2.5 py-2 text-[11px] text-rose-900 space-y-0.5">
                          <div className="font-semibold text-rose-700">Reject Reason</div>
                          <p className="whitespace-pre-wrap">{pin.resolutionReason}</p>
                        </div>
                      )}

                      {!isPublicShareMode && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="pt-2 border-t border-slate-100 space-y-2"
                        >
                          {pinStatus === "open" ? (
                            rejectingPinId === pin.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleRejectPin(pin.id);
                                }}
                                className="space-y-1.5"
                              >
                                <input
                                  type="text"
                                  value={pinRejectReason}
                                  onChange={(e) => setPinRejectReason(e.target.value)}
                                  placeholder="Reason for rejecting this comment..."
                                  className="w-full rounded-lg bg-white px-2.5 py-1.5 text-xs text-slate-900 border border-rose-300 focus:border-rose-500 focus:outline-none"
                                  autoFocus
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingPinId(null);
                                      setPinRejectReason("");
                                    }}
                                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={!pinRejectReason.trim()}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    Confirm Reject
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleMarkPinDone(pin.id)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Mark Done
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingPinId(pin.id);
                                    setPinRejectReason("");
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            )
                          ) : (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleReopenPin(pin.id)}
                                className="text-[11px] font-semibold text-[#003f7d] hover:underline cursor-pointer"
                              >
                                Reopen
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
        )}

        {/* Clean Client-Focused Project & Finishes Summary */}
        <section className="bg-white rounded-2xl border border-slate-200/75 shadow-xs p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                Design &amp; Quote Summary
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Approved scope overview, room dimensions, and selected finishes for your {roomLabel}.
              </p>
            </div>
            <div className="flex items-baseline gap-2.5 sm:text-right">
              <span className="text-xs text-slate-500">Quoted Total</span>
              <span className="text-xl sm:text-2xl font-bold text-[#003f7d] tabular-nums">
                {formatCurrency(quoteSummary.revisedContractTotal)}
              </span>
            </div>
          </div>

          {/* Key Client Highlights */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl bg-slate-50/80 border border-slate-200/60 p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                Total Investment
              </div>
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {formatCurrency(quoteSummary.revisedContractTotal)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                Includes {formatCurrency(quoteSummary.taxAmount)} est. tax
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/60 p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                Room Dimensions
              </div>
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {roomWFeet}&apos; × {roomLFeet}&apos;
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                {roomHFeet}&apos; ceiling height
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/60 p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                Included Items
              </div>
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {activeProject.objects.length} Placed Units
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                {quoteSummary.lineCount} scope line items
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/60 p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                Countertop Surface
              </div>
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {quoteSummary.countertopSqFt} sq ft
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {activeProject.materials.countertop.name}
              </div>
            </div>
          </div>

          {/* Selected Materials & Finishes */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700">
              Selected Materials &amp; Finishes
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                {
                  label: "Cabinetry Finish",
                  name: activeProject.materials.cabinetFinish?.name || "Custom Finish",
                  color: activeProject.materials.cabinetFinish?.color || "#F8F7F2",
                },
                {
                  label: "Countertop",
                  name: activeProject.materials.countertop?.name || "Quartz",
                  color: activeProject.materials.countertop?.color || "#F1F0EA",
                },
                {
                  label: "Backsplash",
                  name: activeProject.materials.backsplash?.name || "Tile",
                  color: activeProject.materials.backsplash?.color || "#E2E8F0",
                },
                {
                  label: "Flooring",
                  name: activeProject.materials.flooring?.name || "Hardwood",
                  color: activeProject.materials.flooring?.color || "#D8C2A7",
                },
                {
                  label: "Wall Paint",
                  name: activeProject.materials.wallPaint?.name || "Soft Linen",
                  color: activeProject.materials.wallPaint?.color || "#F8FAFC",
                },
              ].map((mat) => (
                <div
                  key={mat.label}
                  className="flex items-center gap-3 rounded-xl border border-slate-200/75 bg-white p-3"
                >
                  <span
                    className="w-8 h-8 rounded-lg shrink-0 border border-slate-200/80 shadow-2xs"
                    style={{ backgroundColor: mat.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">{mat.label}</div>
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {mat.name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Itemized Pricing Table */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-slate-900">
                  Included Items &amp; Pricing Breakdown
                </h3>
                <p className="text-[11px] text-slate-500">
                  Complete itemized scope for your {roomLabel} design
                </p>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {quoteLines.length} line items
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 px-3.5">Item &amp; Specification</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {quoteLines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-slate-400"
                      >
                        No line items in this quote yet.
                      </td>
                    </tr>
                  ) : (
                    quoteLines.map((line) => (
                      <tr
                        key={line.id}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="py-2.5 px-3.5">
                          <div className="font-medium text-slate-900">
                            {line.name}
                          </div>
                          {line.description && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {line.description}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium capitalize">
                            {line.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                          {Number.isInteger(line.quantity)
                            ? line.quantity
                            : line.quantity.toFixed(1)}{" "}
                          {line.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 tabular-nums whitespace-nowrap">
                          {formatCurrency(line.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(line.totalPrice)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-slate-50/80 border-t border-slate-200/80 text-xs">
                  {typeof quoteSummary.laborSellTotal === "number" &&
                    quoteSummary.laborSellTotal > 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-2 px-3.5 text-right text-slate-600"
                        >
                          Installation &amp; Trade Labor
                        </td>
                        <td className="py-2 px-3.5 text-right font-medium text-slate-800 tabular-nums">
                          {formatCurrency(quoteSummary.laborSellTotal)}
                        </td>
                      </tr>
                    )}
                  {typeof quoteSummary.discountAmount === "number" &&
                    quoteSummary.discountAmount > 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-2 px-3.5 text-right text-emerald-700"
                        >
                          Discount
                        </td>
                        <td className="py-2 px-3.5 text-right font-medium text-emerald-700 tabular-nums">
                          -{formatCurrency(quoteSummary.discountAmount)}
                        </td>
                      </tr>
                    )}
                  {typeof quoteSummary.customerSubtotal === "number" && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-2 px-3.5 text-right text-slate-600"
                      >
                        Project Subtotal
                      </td>
                      <td className="py-2 px-3.5 text-right font-medium text-slate-900 tabular-nums">
                        {formatCurrency(quoteSummary.customerSubtotal)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td
                      colSpan={4}
                      className="py-2 px-3.5 text-right text-slate-600"
                    >
                      Estimated Tax
                    </td>
                    <td className="py-2 px-3.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatCurrency(quoteSummary.taxAmount)}
                    </td>
                  </tr>
                  {quoteSummary.approvedChangeOrdersTotal !== 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-2 px-3.5 text-right text-slate-600"
                      >
                        Approved Change Orders
                      </td>
                      <td className="py-2 px-3.5 text-right font-medium text-slate-900 tabular-nums">
                        {quoteSummary.approvedChangeOrdersTotal > 0 ? "+" : ""}
                        {formatCurrency(quoteSummary.approvedChangeOrdersTotal)}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-200 bg-white">
                    <td
                      colSpan={4}
                      className="py-3 px-3.5 text-right font-semibold text-slate-900"
                    >
                      Total Investment
                    </td>
                    <td className="py-3 px-3.5 text-right text-sm font-bold text-[#003f7d] tabular-nums">
                      {formatCurrency(quoteSummary.revisedContractTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </section>

        {/* Saved Client Review Notes & Studio Resolution Records (always visible, including after approval or rejection) */}
        {(activeApproval?.clientFeedback ||
          activeApproval?.ownerReply ||
          activeApproval?.clientFeedbackStatus) &&
          (() => {
            const overallStatus =
              activeApproval?.clientFeedbackStatus ??
              (activeApproval?.ownerReply ? "rejected" : "open");
            return (
              <div className="bg-white border border-[#003f7d]/15 rounded-2xl p-5 sm:p-6 text-xs text-slate-700 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">
                    Client Review Notes &amp; Studio Record
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      overallStatus === "done"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : overallStatus === "rejected"
                          ? "bg-rose-600 text-white border-rose-600"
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

                {activeApproval?.clientFeedback && (
                  <p className="whitespace-pre-wrap text-slate-800 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    {activeApproval.clientFeedback}
                  </p>
                )}

                {activeApproval?.ownerReply && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 space-y-1">
                    <div className="text-rose-700 font-semibold">
                      Reject Reason
                    </div>
                    <p className="text-rose-900 whitespace-pre-wrap">
                      {activeApproval.ownerReply}
                    </p>
                  </div>
                )}

                {!isPublicShareMode && (
                  <div className="pt-1">
                    {overallStatus === "open" ? (
                      isRejectingOverall ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleRejectFeedback();
                          }}
                          className="space-y-2"
                        >
                          <input
                            type="text"
                            value={overallRejectReason}
                            onChange={(e) => setOverallRejectReason(e.target.value)}
                            placeholder="Reason for rejecting this change request..."
                            className="w-full rounded-xl bg-white px-3 py-1.5 text-xs text-slate-900 border border-rose-300 focus:border-rose-500 focus:outline-none"
                            autoFocus
                          />
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setIsRejectingOverall(false);
                                setOverallRejectReason("");
                              }}
                              className="h-8 px-3 rounded-xl text-xs cursor-pointer shadow-none"
                            >
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              size="sm"
                              disabled={!overallRejectReason.trim()}
                              className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-none"
                            >
                              Confirm Reject
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleMarkFeedbackDone}
                            className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-none"
                          >
                            Mark Done
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setIsRejectingOverall(true);
                              setOverallRejectReason("");
                            }}
                            className="h-8 px-3 rounded-xl border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer shadow-none"
                          >
                            Reject
                          </Button>
                        </div>
                      )
                    ) : (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleReopenFeedback}
                          className="text-xs font-semibold text-[#003f7d] hover:underline cursor-pointer"
                        >
                          Reopen
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

        {/* Review Decision & E-Signature Card */}
        {isAlreadyReviewed ? (
          <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div
                  className={`inline-flex items-center gap-2 text-sm font-semibold ${currentStatusBadge.text}`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${currentStatusBadge.dot}`}
                  />
                  <span>{currentStatusBadge.label}</span>
                </div>
                <p className="text-xs text-slate-500">
                  Submitted by{" "}
                  <span className="font-medium text-slate-800">
                    {activeApproval?.signerName ||
                      activeProject.clientName ||
                      "Client"}
                  </span>
                  {activeApproval?.reviewedAt &&
                    ` on ${new Date(
                      activeApproval.reviewedAt,
                    ).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}`}
                  {activeApproval?.lockedGrandTotal
                    ? ` · Signed base ${formatCurrency(activeApproval.lockedGrandTotal)}`
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isPublicShareMode && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (activeApproval?.status === "approved") {
                        setDecision("changes");
                      }
                      setIsEditingReview(true);
                    }}
                    className="text-xs h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 font-medium cursor-pointer shadow-none gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {activeApproval?.status === "approved"
                        ? "Request Changes"
                        : "Update Review"}
                    </span>
                  </Button>
                )}
                {onBackToQuotes && !isPublicShareMode && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={onBackToQuotes}
                    className="text-xs h-9 px-4 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white font-semibold cursor-pointer shadow-none"
                  >
                    Go to Quotes &amp; Proposal
                  </Button>
                )}
              </div>
            </div>

            {activeApproval?.signatureDataUrl ? (
              <div className="bg-slate-50 rounded-xl p-3 flex items-center justify-center">
                <img
                  src={activeApproval.signatureDataUrl}
                  alt="Client signature"
                  className="max-h-14 object-contain"
                />
              </div>
            ) : (
              activeApproval?.signatureText && (
                <div className="bg-slate-50 rounded-xl py-2.5 px-3 text-center font-serif italic text-base text-slate-800">
                  {activeApproval.signatureText}
                </div>
              )
            )}
          </div>
        ) : !isPublicShareMode ? (
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#003f7d]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
                <PenTool className="w-4 h-4 text-[#003f7d]" />
                <span>Client Signature Required on Share Link</span>
              </h2>
              <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
                To keep approvals authentic, owners cannot sign on behalf of clients inside the studio. Copy and send the private client link so your client can review, drop comments, and electronically sign this proposal ({formatCurrency(quoteSummary.revisedContractTotal)}).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Button
                type="button"
                size="sm"
                onClick={handleCopyShareLink}
                className="text-xs h-9 px-4 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white font-semibold cursor-pointer shadow-none gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Client Share Link</span>
              </Button>
              {onBackToQuotes && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onBackToQuotes}
                  className="text-xs h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 font-medium cursor-pointer shadow-none"
                >
                  Go to Quotes &amp; Proposal
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitDecision}
            className="bg-white rounded-2xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  {decisionMeta.headline}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {decisionMeta.subtext}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {activeApproval?.status !== "approved" && (
                  <button
                    type="button"
                    onClick={() => setDecision("approve")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      decision === "approve"
                        ? "bg-[#003f7d] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Approve &amp; Sign</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDecision("changes")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    decision === "changes"
                      ? "bg-[#003f7d] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Request Changes</span>
                </button>

                {activeApproval?.status !== "approved" && (
                  <button
                    type="button"
                    onClick={() => setDecision("reject")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      decision === "reject"
                        ? "bg-red-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Decline</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700 block">
                  Full name
                </span>
                <input
                  type="text"
                  required={decision === "approve"}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Client full name"
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none"
                />
              </label>

              {decision === "approve" ? (
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-700 block">
                    Email address (optional)
                  </span>
                  <input
                    type="email"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none"
                  />
                </label>
              ) : (
                <div className="hidden sm:block" />
              )}

              <label className="sm:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {decision === "changes"
                      ? "Requested changes"
                      : "Additional comments (optional)"}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {comments.length}/500
                  </span>
                </div>
                <textarea
                  value={comments}
                  onChange={(e) => setComments(e.target.value.slice(0, 500))}
                  placeholder={
                    decision === "changes"
                      ? "Specify layout adjustments, cabinet dimensions, or finish swaps..."
                      : "Share any feedback or notes for the project record..."
                  }
                  rows={3}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-900 border border-transparent focus:border-[#003f7d] focus:outline-none"
                />
              </label>
            </div>

            {decision === "approve" && (
              <div className="bg-slate-50/90 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5 text-[#003f7d]" />
                    <span>E-signature acceptance</span>
                  </span>
                  {hasDrawnSignature && (
                    <button
                      type="button"
                      onClick={handleClearSig}
                      className="text-xs text-[#003f7d] hover:underline cursor-pointer"
                    >
                      Clear signature
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <canvas
                    ref={sigCanvasRef}
                    width={360}
                    height={88}
                    onPointerDown={handleSigPointerDown}
                    onPointerMove={handleSigPointerMove}
                    onPointerUp={handleSigPointerUp}
                    onPointerLeave={handleSigPointerUp}
                    className="w-full h-22 rounded-xl bg-white cursor-crosshair touch-none border border-slate-200/70"
                  />
                  <div className="flex flex-col justify-between gap-2">
                    <input
                      type="text"
                      placeholder="Typed signature fallback"
                      value={signatureText}
                      onChange={(e) => setSignatureText(e.target.value)}
                      className="w-full rounded-xl bg-white px-3 py-2 text-sm font-serif italic text-slate-800 border border-transparent focus:border-[#003f7d] focus:outline-none"
                    />
                    <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 rounded accent-[#003f7d]"
                      />
                      <span>
                        I accept the design layout, selected finishes, and fixed
                        contract total of{" "}
                        <strong>
                          {formatCurrency(quoteSummary.revisedContractTotal)}
                        </strong>
                        .
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Decisions sync directly with project quote status and revision
                  records.
                </span>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                {activeApproval?.reviewedAt && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsEditingReview(false)}
                    className="h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-xs font-medium text-slate-700 cursor-pointer shadow-none"
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    isSubmitting ||
                    (decision === "approve" &&
                      (!reviewerName.trim() || !acceptedTerms))
                  }
                  className={`h-9 px-5 rounded-xl text-xs font-semibold cursor-pointer shadow-none ${decisionMeta.submitClass}`}
                >
                  {isSubmitting ? "Saving..." : decisionMeta.submitLabel}
                </Button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

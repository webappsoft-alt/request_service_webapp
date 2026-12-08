"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, { useMemo, useState } from "react";
import {
  FileText,
  Box,
  Layers,
  Sparkles,
  Wrench,
  Calendar,
  ShieldCheck,
  Flame,
  Droplets,
  History,
  RotateCcw,
  Plus,
  Eye,
  Clock,
  FileSpreadsheet,
  SlidersHorizontal,
  GitPullRequest,
  Check,
  Send,
  Copy,
} from "lucide-react";
import { ProjectApi } from "@/modules/kitchen-rooms/lib/api/project-api";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";
import { toast } from "sonner";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { CatalogItem, CATALOG_ITEMS } from "@/modules/kitchen-rooms/types/catalog";
import {
  CountertopPreview,
  FloorDesignPreview,
  WallDesignPreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";
import {
  ChangeOrderItem,
  EstimateLineCategory,
  EstimateSettings,
  EstimateSnapshot,
} from "@/modules/kitchen-rooms/types/design";
import {
  DEFAULT_ESTIMATE_SETTINGS,
  StructuredEstimateLine,
  buildCommercialEstimate,
  createEstimateSnapshot,
  formatQuantityUnit,
} from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";
import { CatalogItemVisualPreview } from "./catalog-item-preview";
import {
  ChangeOrdersPanel,
  EstimateBuilderPanel,
  RevisionComparisonPanel,
  SignatureAcceptanceCard,
} from "./estimate-subpanels";

const CATEGORY_LABELS: Record<string, string> = {
  all: "All Items",
  cabinetry: "Cabinetry",
  surfaces: "Surfaces",
  appliances: "Appliances",
  fixtures: "Fixtures",
  trim: "Trim & Panels",
  custom: "Custom",
};

const SNAPSHOT_STATUS: Record<
  string,
  { label: string; dot: string; text: string }
> = {
  approved: {
    label: "Approved",
    dot: "bg-emerald-500",
    text: "text-emerald-700",
  },
  sent: { label: "Sent to Client", dot: "bg-blue-500", text: "text-blue-700" },
  draft: { label: "Draft", dot: "bg-slate-400", text: "text-slate-600" },
};

function formatSentenceCase(raw: string): string {
  const cleaned = raw.replace(/_/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

function computeDesignStateSignature(data?: {
  objects?: any[];
  dimensions?: any;
  openings?: any[];
  materials?: any;
}): string {
  if (!data) return "";
  return JSON.stringify({
    d: data.dimensions,
    m: data.materials,
    o: (data.objects || []).map((o) => ({
      id: o.id,
      c: o.catalogId,
      p: [
        Math.round(o.position?.x || 0),
        Math.round(o.position?.y || 0),
        Math.round(o.position?.z || 0),
      ],
      r: o.rotation || 0,
      w: o.dimensions?.width,
      h: o.dimensions?.height,
      dp: o.dimensions?.depth,
      fc: o.finishColor,
      ds: o.doorStyle,
    })),
    op: (data.openings || []).map((op) => ({
      id: op.id,
      w: op.wall,
      off: op.offsetInches,
      wd: op.widthInches,
      ht: op.heightInches,
    })),
  });
}

export type EstimateSubTab =
  | "proposal"
  | "builder"
  | "bom"
  | "snapshots"
  | "change_orders";

interface EstimateProposalViewProps {
  onSendProposal?: () => void;
  onStartDesignChangeOrder?: () => void;
  onOpenChangeOrderInDesign?: (co: ChangeOrderItem) => void;
  activeSubTab?: EstimateSubTab;
  onSelectSubTab?: (tab: EstimateSubTab) => void;
}

export function EstimateProposalView({
  onSendProposal,
  onStartDesignChangeOrder,
  onOpenChangeOrderInDesign,
  activeSubTab: controlledSubTab,
  onSelectSubTab,
}: EstimateProposalViewProps) {
  const { project, setProject } = useProject();
  const [internalSubTab, setInternalSubTab] =
    useState<EstimateSubTab>("proposal");
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (next: EstimateSubTab) => {
    setInternalSubTab(next);
    onSelectSubTab?.(next);
  };
  const [bomFilterCategory, setBomFilterCategory] = useState<string>("all");
  const [expandedSnapshotId, setExpandedSnapshotId] = useState<string | null>(
    null,
  );
  const [snapshotLabelInput, setSnapshotLabelInput] = useState<string>("");
  const [lastActivatedSnapshotId, setLastActivatedSnapshotId] = useState<
    string | null
  >(null);

  const estimate = useMemo(() => buildCommercialEstimate(project), [project]);
  const { settings, lines, summary, countertopSummary } = estimate;

  const liveDesignSignature = useMemo(
    () => computeDesignStateSignature(project),
    [project],
  );
  const activeSnapshotId = useMemo(() => {
    const snaps = project.estimateSnapshots || [];
    if (lastActivatedSnapshotId) {
      const preferred = snaps.find((s) => s.id === lastActivatedSnapshotId);
      if (
        preferred?.snapshotData &&
        computeDesignStateSignature(preferred.snapshotData) ===
          liveDesignSignature
      ) {
        return preferred.id;
      }
    }
    const matching = snaps.find(
      (s) =>
        s.snapshotData &&
        computeDesignStateSignature(s.snapshotData) === liveDesignSignature,
    );
    return matching?.id || null;
  }, [project.estimateSnapshots, lastActivatedSnapshotId, liveDesignSignature]);

  const isLocked = project.proposalApproval?.status === "approved";
  const changeOrders = project.changeOrders || [];

  const handleUpdateEstimateSettings = (
    updater: (prev: EstimateSettings) => EstimateSettings,
  ) => {
    setProject((prev) => ({
      ...prev,
      estimateSettings: updater(
        prev.estimateSettings || DEFAULT_ESTIMATE_SETTINGS,
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleCreateManualSnapshot = () => {
    const label =
      snapshotLabelInput.trim() || `Design rev ${project.revision} snapshot`;
    const snap = createEstimateSnapshot(project, estimate, label, "draft");
    setLastActivatedSnapshotId(snap.id);
    setProject((prev) => ({
      ...prev,
      revision: prev.revision + 1,
      estimateSnapshots: [snap, ...(prev.estimateSnapshots || [])],
      updatedAt: new Date().toISOString(),
    }));
    setSnapshotLabelInput("");
    toast.success(`Saved revision v${snap.version}`);
  };

  const handleSetSnapshotStatus = (
    snapId: string,
    nextStatus: EstimateSnapshot["status"],
  ) => {
    setProject((prev) => {
      const nextSnaps = (prev.estimateSnapshots || []).map((s) => {
        if (s.id === snapId) {
          return {
            ...s,
            status: nextStatus,
            isOfficialApproved: nextStatus === "approved",
          };
        }
        return nextStatus === "approved"
          ? { ...s, isOfficialApproved: false }
          : s;
      });
      const target = nextSnaps.find((s) => s.id === snapId);
      return {
        ...prev,
        estimateSnapshots: nextSnaps,
        status:
          nextStatus === "approved"
            ? "approved"
            : nextStatus === "sent"
              ? "estimate_sent"
              : prev.status,
        proposalApproval:
          nextStatus === "approved" && target
            ? {
                status: "approved",
                approvedAt: new Date().toISOString(),
                signerName: prev.clientName || "Designer approved",
                signerEmail: prev.clientEmail || "",
                signatureText: prev.clientName || "Approved",
                lockedGrandTotal: target.grandTotal,
                approvedSnapshotId: target.id,
              }
            : prev.proposalApproval,
        updatedAt: new Date().toISOString(),
      };
    });
    toast.success(
      nextStatus === "approved"
        ? "Marked as official approved revision"
        : `Updated revision status to ${nextStatus}`,
    );
  };

  const handleRestoreSnapshot = (snap: EstimateSnapshot) => {
    if (!snap.snapshotData) {
      toast.error("Snapshot data is not available for this revision.");
      return;
    }
    const data = snap.snapshotData;
    setLastActivatedSnapshotId(snap.id);
    setProject((prev) => ({
      ...prev,
      objects: JSON.parse(JSON.stringify(data.objects || [])),
      materials: JSON.parse(JSON.stringify(data.materials)),
      openings: JSON.parse(JSON.stringify(data.openings || [])),
      dimensions: JSON.parse(JSON.stringify(data.dimensions)),
      revision: prev.revision + 1,
      updatedAt: new Date().toISOString(),
    }));
    toast.success(`Restored revision v${snap.version} (${snap.label}) as active design`);
  };

  const handleApproveProposal = (payload: {
    signerName: string;
    signerEmail: string;
    signatureText: string;
    signatureDataUrl?: string;
  }) => {
    const snap = createEstimateSnapshot(
      project,
      estimate,
      `Approved quote rev ${project.revision}`,
      "approved",
    );
    snap.isOfficialApproved = true;
    setLastActivatedSnapshotId(snap.id);

    setProject((prev) => ({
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
        status: "approved",
        approvedAt: new Date().toISOString(),
        signerName: payload.signerName,
        signerEmail: payload.signerEmail,
        signatureText: payload.signatureText,
        signatureDataUrl: payload.signatureDataUrl,
        lockedGrandTotal: summary.grandTotal,
        approvedSnapshotId: snap.id,
      },
      updatedAt: new Date().toISOString(),
    }));
    toast.success("Proposal signed, approved, and locked!");
  };

  const handleUnlockProposal = () => {
    setProject((prev) => ({
      ...prev,
      status: "draft",
      proposalApproval: prev.proposalApproval
        ? { ...prev.proposalApproval, status: "pending" }
        : undefined,
      updatedAt: new Date().toISOString(),
    }));
    toast.info("Proposal unlocked for revisions.");
  };

  const handleCopyClientShareLink = async () => {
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
      sentAt: project.proposalApproval?.sentAt || new Date().toISOString(),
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

    if (nextProj.id && nextProj.id !== "proj-blank") {
      try {
        await ProjectApi.saveEstimate(nextProj.id, {
          subtotal: estimate.summary.customerSubtotal,
          taxAmount: estimate.summary.taxAmount,
          totalAmount: estimate.summary.revisedContractTotal,
          marginPercent: estimate.summary.grossMarginPct,
          bomItemsJson: estimate.lines,
          laborJson: {
            laborHoursTotal: estimate.summary.laborHoursTotal,
            laborHourlyRate: estimate.settings.laborHourlyRate,
            laborSellTotal: estimate.summary.laborSellTotal,
            estimateSettings: nextProj.estimateSettings,
            estimateSnapshots: nextProj.estimateSnapshots || [],
            changeOrders: nextProj.changeOrders || [],
            proposalApproval: updatedApproval,
            summary: estimate.summary,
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

  const handleAddChangeOrder = (
    item: Omit<ChangeOrderItem, "id" | "number" | "createdAt" | "status">,
  ) => {
    const nextNum = changeOrders.length + 1;
    const newCo: ChangeOrderItem = {
      id: `co-${Date.now()}`,
      number: `CO-${String(nextNum).padStart(3, "0")}`,
      title: item.title,
      reason: item.reason,
      designImpact: item.designImpact,
      costDelta: item.costDelta,
      amountDelta: item.amountDelta,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    setProject((prev) => ({
      ...prev,
      changeOrders: [newCo, ...(prev.changeOrders || [])],
      updatedAt: new Date().toISOString(),
    }));
    toast.success(`Recorded change order ${newCo.number}`);
  };

  const handleUpdateChangeOrderStatus = (
    id: string,
    status: ChangeOrderItem["status"],
  ) => {
    const targetCo = changeOrders.find((c) => c.id === id);
    setProject((prev) => {
      const nextCos = (prev.changeOrders || []).map((co) =>
        co.id === id
          ? {
              ...co,
              status,
              approvedAt:
                status === "approved"
                  ? new Date().toISOString()
                  : co.approvedAt,
            }
          : co,
      );

      if (
        status === "rejected" &&
        targetCo?.type === "design_revision" &&
        targetCo.beforeSnapshot
      ) {
        const before = targetCo.beforeSnapshot;
        return {
          ...prev,
          objects: JSON.parse(JSON.stringify(before.objects || [])),
          materials: JSON.parse(JSON.stringify(before.materials)),
          openings: JSON.parse(JSON.stringify(before.openings || [])),
          dimensions: JSON.parse(JSON.stringify(before.dimensions)),
          changeOrders: nextCos,
          revision: prev.revision + 1,
          updatedAt: new Date().toISOString(),
        };
      }

      return {
        ...prev,
        changeOrders: nextCos,
        updatedAt: new Date().toISOString(),
      };
    });
    toast.success(
      status === "rejected" && targetCo?.type === "design_revision"
        ? "Change order rejected and design reverted to previous baseline."
        : `Change order marked ${status}`,
    );
  };

  const handleDeleteChangeOrder = (id: string) => {
    const targetCo = changeOrders.find((c) => c.id === id);
    setProject((prev) => {
      const nextCos = (prev.changeOrders || []).filter((co) => co.id !== id);
      if (
        targetCo?.status === "pending" &&
        targetCo.type === "design_revision" &&
        targetCo.beforeSnapshot
      ) {
        const before = targetCo.beforeSnapshot;
        return {
          ...prev,
          objects: JSON.parse(JSON.stringify(before.objects || [])),
          materials: JSON.parse(JSON.stringify(before.materials)),
          openings: JSON.parse(JSON.stringify(before.openings || [])),
          dimensions: JSON.parse(JSON.stringify(before.dimensions)),
          changeOrders: nextCos,
          revision: prev.revision + 1,
          updatedAt: new Date().toISOString(),
        };
      }
      return {
        ...prev,
        changeOrders: nextCos,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleStartDesignChangeOrder = () => {
    if (project.proposalApproval?.activeChangeOrderDraft) {
      toast.info("Resumed active change order in Design studio.");
      onStartDesignChangeOrder?.();
      return;
    }
    setProject((prev) => ({
      ...prev,
      proposalApproval: {
        ...(prev.proposalApproval || { status: "approved" }),
        activeChangeOrderDraft: {
          id: `co-draft-${Date.now()}`,
          startedAt: new Date().toISOString(),
          baseGrandTotal: summary.grandTotal,
          baseInternalCost: summary.internalCostTotal,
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
    toast.info("Change order workspace active — update your 2D/3D design, then save.");
    onStartDesignChangeOrder?.();
  };

  // Thumbnail with pure white background and scaled preview so fixed-width architectural previews never clip
  const getLineThumbnail = (line: StructuredEstimateLine) => {
    const sourceObj =
      line.sourceObjectIds && line.sourceObjectIds.length > 0
        ? project.objects.find((o) => o.id === line.sourceObjectIds[0])
        : undefined;

    const matchCatalog = CATALOG_ITEMS.find(
      (c) =>
        c.id === line.sku ||
        c.id === sourceObj?.catalogId ||
        c.name.toLowerCase() === line.name.toLowerCase(),
    );

    const previewItem: CatalogItem | null =
      matchCatalog ||
      (sourceObj
        ? ({
            id: sourceObj.catalogId || sourceObj.id,
            name: sourceObj.name,
            category: sourceObj.category,
            dimensions: sourceObj.dimensions,
            price: line.unitPrice,
            renderType: sourceObj.renderType,
            subcategory: sourceObj.subcategory,
          } as unknown as CatalogItem)
        : null);

    const isHardwareOrTrimLine =
      line.sku.startsWith("HDW-") || line.sku.startsWith("TRIM-");

    if (previewItem && !isHardwareOrTrimLine) {
      return (
        <div className="w-12 h-11 bg-white rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
          <div
            className="w-28 h-24 shrink-0 flex items-center justify-center"
            style={{ transform: "scale(0.42)", transformOrigin: "center" }}
          >
            <CatalogItemVisualPreview
              item={previewItem}
              finishColor={sourceObj?.finishColor || project.materials?.cabinetFinish?.color}
              doorStyle={sourceObj?.doorStyle}
              className="w-28 h-24"
              borderless={true}
            />
          </div>
        </div>
      );
    }

    if (line.id === "bom-countertop") {
      return (
        <div className="w-12 h-11 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
          <CountertopPreview
            material={project.materials.countertop.material}
            color={project.materials.countertop.color}
            name={project.materials.countertop.name}
            className="w-12 h-11 rounded-lg"
          />
        </div>
      );
    }

    if (line.id === "bom-flooring") {
      return (
        <div className="w-12 h-11 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
          <FloorDesignPreview
            material={project.materials.flooring.material}
            color={project.materials.flooring.color}
            className="w-12 h-11 rounded-lg"
          />
        </div>
      );
    }

    if (line.id === "bom-backsplash") {
      return (
        <div className="w-12 h-11 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
          <WallDesignPreview
            design={project.materials.backsplash.material}
            color={project.materials.backsplash.color}
            className="w-12 h-11 rounded-lg"
          />
        </div>
      );
    }

    if (line.sku === "HDW-CAB-PULL") {
      return (
        <div className="w-12 h-11 bg-slate-50 rounded-lg flex items-center justify-center shrink-0">
          <svg viewBox="0 0 40 32" className="w-8 h-7" fill="none">
            <rect x="6" y="13" width="28" height="3.5" rx="1.5" fill="#94a3b8" />
            <rect x="9" y="16" width="3" height="5" rx="0.8" fill="#64748b" />
            <rect x="28" y="16" width="3" height="5" rx="0.8" fill="#64748b" />
          </svg>
        </div>
      );
    }

    if (line.sku === "HDW-HINGE-SC") {
      return (
        <div className="w-12 h-11 bg-slate-50 rounded-lg flex items-center justify-center shrink-0">
          <svg viewBox="0 0 40 32" className="w-8 h-7" fill="none">
            <circle cx="13" cy="16" r="5.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
            <rect x="18" y="13.5" width="15" height="5" rx="1.2" fill="#94a3b8" />
            <circle cx="29" cy="16" r="1.3" fill="#475569" />
          </svg>
        </div>
      );
    }

    if (line.sku === "TRIM-END-PANEL" || line.sku === "TRIM-FILLER" || line.sku === "TRIM-ADJ-SHELF") {
      return (
        <div className="w-12 h-11 bg-slate-50 rounded-lg flex items-center justify-center shrink-0">
          <svg viewBox="0 0 40 32" className="w-8 h-7" fill="none">
            <rect x="8" y="7" width="24" height="18" rx="1.5" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.2" />
            <line x1="12" y1="13" x2="28" y2="13" stroke="#94a3b8" strokeWidth="1.2" />
            <line x1="12" y1="19" x2="28" y2="19" stroke="#94a3b8" strokeWidth="1.2" />
          </svg>
        </div>
      );
    }

    if (line.category === "surfaces") {
      return (
        <div className="w-12 h-11 bg-amber-50 rounded-lg flex items-center justify-center shrink-0 text-amber-600">
          <Sparkles className="h-5 w-5" />
        </div>
      );
    }

    if (line.category === "appliances") {
      return (
        <div className="w-12 h-11 bg-purple-50 rounded-lg flex items-center justify-center shrink-0 text-purple-600">
          <Flame className="h-5 w-5" />
        </div>
      );
    }

    if (line.category === "fixtures") {
      return (
        <div className="w-12 h-11 bg-teal-50 rounded-lg flex items-center justify-center shrink-0 text-teal-600">
          <Droplets className="h-5 w-5" />
        </div>
      );
    }

    return (
      <div className="w-12 h-11 bg-slate-100 rounded-lg flex items-center justify-center shrink-0 text-[#003f7d]">
        <Box className="h-5 w-5" />
      </div>
    );
  };

  // Group line items by trade category
  const tradeSections = useMemo(() => {
    const sections: {
      id: string;
      title: string;
      subtitle: string;
      category: EstimateLineCategory;
      icon: React.ComponentType<{ className?: string }>;
      colorClass: string;
      items: StructuredEstimateLine[];
      subtotal: number;
    }[] = [
      {
        id: "cabinetry",
        title: "Custom cabinetry & millwork",
        subtitle: `${project.materials.cabinetFinish.name} · Factory furniture finish`,
        category: "cabinetry",
        icon: Box,
        colorClass: "text-[#003f7d]",
        items: lines.filter((l) => l.category === "cabinetry"),
        subtotal: lines
          .filter((l) => l.category === "cabinetry")
          .reduce((sum, l) => sum + l.totalPrice, 0),
      },
      {
        id: "surfaces",
        title: "Countertops & architectural surfaces",
        subtitle: `${project.materials.countertop.name} · Diamond-polished 3cm slab (${countertopSummary.totalNetSqFt} sq ft)`,
        category: "surfaces",
        icon: Sparkles,
        colorClass: "text-amber-700",
        items: lines.filter((l) => l.category === "surfaces"),
        subtotal: lines
          .filter((l) => l.category === "surfaces")
          .reduce((sum, l) => sum + l.totalPrice, 0),
      },
      {
        id: "appliances",
        title: "Appliances & ventilation",
        subtitle: "Integrated kitchen equipment & ventilation hoods",
        category: "appliances",
        icon: Flame,
        colorClass: "text-purple-700",
        items: lines.filter((l) => l.category === "appliances"),
        subtotal: lines
          .filter((l) => l.category === "appliances")
          .reduce((sum, l) => sum + l.totalPrice, 0),
      },
      {
        id: "fixtures",
        title: "Plumbing fixtures & hardware",
        subtitle: "Basins, architectural faucets & bathroom accessories",
        category: "fixtures",
        icon: Droplets,
        colorClass: "text-teal-700",
        items: lines.filter(
          (l) => l.category === "fixtures" || l.category === "trim",
        ),
        subtotal: lines
          .filter((l) => l.category === "fixtures" || l.category === "trim")
          .reduce((sum, l) => sum + l.totalPrice, 0),
      },
      {
        id: "custom",
        title: "Custom scope items",
        subtitle: "Client-requested custom work & modifications",
        category: "custom",
        icon: Layers,
        colorClass: "text-slate-700",
        items: lines.filter((l) => l.category === "custom"),
        subtotal: lines
          .filter((l) => l.category === "custom")
          .reduce((sum, l) => sum + l.totalPrice, 0),
      },
    ];

    return sections.filter((s) => s.items.length > 0);
  }, [lines, project.materials, countertopSummary]);

  const lastUpdatedDate = new Date(
    project.updatedAt || Date.now(),
  ).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const snapshots = project.estimateSnapshots || [];

  // Filtered lines for Itemized BOM subtab
  const filteredBomLines = useMemo(() => {
    if (bomFilterCategory === "all") return lines;
    return lines.filter((l) => l.category === bomFilterCategory);
  }, [lines, bomFilterCategory]);

  const totalVal = summary.grandTotal || 1;
  const matPercent = Math.min(
    100,
    Math.max(0, Math.round((summary.materialSellTotal / totalVal) * 100)),
  );
  const laborPercent = Math.min(
    100 - matPercent,
    Math.max(0, Math.round((summary.laborSellTotal / totalVal) * 100)),
  );
  const otherPercent = Math.max(0, 100 - matPercent - laborPercent);
  const logisticsAndTaxTotal =
    summary.taxAmount +
    summary.wasteAmount +
    summary.overheadAmount +
    summary.markupAmount;

  const roomWFeet = Math.round((project.dimensions?.widthInches || 168) / 12);
  const roomLFeet = Math.round((project.dimensions?.lengthInches || 144) / 12);
  const roomHFeet = Math.round((project.dimensions?.heightInches || 108) / 12);

  return (
    <div className="flex flex-col h-full bg-[#f8fafc] text-slate-900 overflow-hidden print:h-auto print:overflow-visible print:bg-white">
      {/* Main workspace body */}
      <main className="flex-1 overflow-y-auto w-full p-5 sm:p-7 space-y-6 print:p-0">
        {/* Header & sub-tab navigation */}
        <div className="space-y-3 border-b border-slate-200/80 pb-4 print:hidden">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-[#003f7d]" />
              <span>Project Quote &amp; Proposal</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Prepared for {project.clientName || "Client"} ·{" "}
              {project.name || "Kitchen"} renovation · Guaranteed fixed-price
              specification
            </p>
          </div>

          {/* Sub-tab navigation */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => setActiveSubTab("proposal")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "proposal"
                  ? "bg-[#003f7d] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Quote &amp; Proposal</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("builder")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "builder"
                  ? "bg-[#003f7d] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Estimate Builder</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("bom")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "bom"
                  ? "bg-[#003f7d] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Itemized BOM ({lines.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("snapshots")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "snapshots"
                  ? "bg-[#003f7d] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Revisions ({snapshots.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("change_orders")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "change_orders"
                  ? "bg-[#003f7d] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <GitPullRequest className="w-3.5 h-3.5" />
              <span>Change Orders ({changeOrders.length})</span>
            </button>

            <span className="ml-auto text-xs text-slate-400 hidden sm:inline-block">
              Revision {project.revision} · Updated {lastUpdatedDate}
            </span>
          </div>
        </div>

        {activeSubTab === "builder" ? (
          <EstimateBuilderPanel
            settings={settings}
            estimate={estimate}
            isLocked={isLocked}
            onUnlockProposal={handleUnlockProposal}
            onGoToChangeOrders={() => setActiveSubTab("change_orders")}
            onUpdateSettings={handleUpdateEstimateSettings}
          />
        ) : activeSubTab === "change_orders" ? (
          <ChangeOrdersPanel
            changeOrders={changeOrders}
            isLocked={isLocked}
            hasActiveDraft={Boolean(project.proposalApproval?.activeChangeOrderDraft)}
            originalQuoteTotal={summary.baseQuoteTotal}
            approvedDeltaTotal={summary.approvedChangeOrdersTotal}
            revisedTotal={summary.revisedContractTotal}
            onAddChangeOrder={handleAddChangeOrder}
            onUpdateChangeOrderStatus={handleUpdateChangeOrderStatus}
            onDeleteChangeOrder={handleDeleteChangeOrder}
            onStartDesignChangeOrder={handleStartDesignChangeOrder}
            onOpenChangeOrderInDesign={onOpenChangeOrderInDesign}
          />
        ) : activeSubTab === "snapshots" ? (
          /* =============================================================== */
          /* REVISION SNAPSHOTS TAB                                          */
          /* =============================================================== */
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl">
              <div>
                <h2 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                  <History className="w-4 h-4 text-[#003f7d]" />
                  Project revision history &amp; approval control
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Save versions of your design and quote, compare two revisions
                  side-by-side, or mark an official approved version.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
                <input
                  type="text"
                  placeholder="Optional label (e.g. Island option B)"
                  value={snapshotLabelInput}
                  onChange={(e) => setSnapshotLabelInput(e.target.value)}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-800 w-56 border border-transparent focus:border-[#003f7d] focus:outline-none"
                />
                <Button
                  size="sm"
                  onClick={handleCreateManualSnapshot}
                  className="text-xs gap-1.5 h-9 bg-[#003f7d] hover:bg-[#002f5e] text-white font-semibold rounded-xl px-4 cursor-pointer shadow-none"
                >
                  <Plus className="w-4 h-4" />
                  <span>Save New Revision</span>
                </Button>
              </div>
            </div>

            <RevisionComparisonPanel
              snapshots={snapshots}
              currentOption={{
                id: "__current__",
                label: `Current Workspace (Rev ${project.revision})`,
                badge: "Live",
                grandTotal: summary.grandTotal,
                lineCount: lines.length,
                dimensions: project.dimensions,
                objects: project.objects,
                openings: project.openings,
                materials: project.materials,
                roomType: project.roomType,
                projectName: project.name,
              }}
            />

            {snapshots.length > 0 && !activeSnapshotId && (
              <div className="bg-slate-100/80 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Current workspace has unsaved revision changes
                  </span>{" "}
                  · Design revision {project.revision} ({formatCurrency(summary.grandTotal)}) differs from saved versions below.
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateManualSnapshot}
                  className="h-8 px-3.5 rounded-xl bg-[#003f7d] hover:bg-[#002f5e] text-white text-xs font-semibold cursor-pointer shadow-none shrink-0"
                >
                  Save Active Workspace
                </Button>
              </div>
            )}

            {snapshots.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mx-auto">
                  <History className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-semibold text-slate-800">
                  No revisions saved yet
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Save a revision to capture a snapshot of your current design
                  and quote for future comparison.
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCreateManualSnapshot}
                  className="text-xs font-medium rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 cursor-pointer mt-2 shadow-none"
                >
                  Create Initial Baseline
                </Button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {snapshots.map((snap) => {
                  const isExpanded = expandedSnapshotId === snap.id;
                  const isCurrentActive = activeSnapshotId === snap.id;
                  const snapDate = new Date(snap.createdAt).toLocaleString(
                    "en-US",
                    {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  );
                  const statusMeta =
                    SNAPSHOT_STATUS[snap.status] || SNAPSHOT_STATUS.draft;

                  return (
                    <div
                      key={snap.id}
                      className={`bg-white rounded-2xl p-5 border ${
                        isCurrentActive
                          ? "border-[#003f7d]"
                          : "border-slate-200/80"
                      }`}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          setExpandedSnapshotId(isExpanded ? null : snap.id)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setExpandedSnapshotId(isExpanded ? null : snap.id);
                          }
                        }}
                        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer rounded-xl -m-1.5 p-1.5 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-semibold text-sm shrink-0 tabular-nums ${
                              isCurrentActive
                                ? "bg-[#003f7d] text-white"
                                : "bg-slate-100 text-[#003f7d]"
                            }`}
                          >
                            v{snap.version}
                          </div>
                          <div>
                            <div className="flex items-center gap-3 flex-wrap">
                              <h3 className="text-sm font-semibold text-slate-900">
                                {snap.label}
                              </h3>
                              {isCurrentActive && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003f7d]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#003f7d]" />
                                  Currently Active
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.text}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`}
                                />
                                {snap.isOfficialApproved
                                  ? "Official Approved"
                                  : statusMeta.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 text-xs text-slate-400 mt-1 flex-wrap">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                {snapDate}
                              </span>
                              <span>·</span>
                              <span>Design revision {snap.designRevision}</span>
                              <span>·</span>
                              <span>Margin {snap.grossMarginPct}%</span>
                              {snap.summaryNote && (
                                <>
                                  <span>·</span>
                                  <span>{snap.summaryNote}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-3 shrink-0 lg:self-center border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100 flex-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-right mr-1">
                            <span className="text-base font-semibold text-slate-900 tabular-nums block">
                              {formatCurrency(snap.grandTotal)}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {snap.lineCount} items
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {snap.status === "draft" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  handleSetSnapshotStatus(snap.id, "sent")
                                }
                                className="text-xs h-8 px-2.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200/70 cursor-pointer font-medium shadow-none gap-1"
                              >
                                <Send className="w-3 h-3" />
                                <span>Mark Sent</span>
                              </Button>
                            )}
                            {!snap.isOfficialApproved && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  handleSetSnapshotStatus(snap.id, "approved")
                                }
                                className="text-xs h-8 px-2.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer font-medium shadow-none gap-1"
                              >
                                <Check className="w-3 h-3" />
                                <span>Approve</span>
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setExpandedSnapshotId(
                                  isExpanded ? null : snap.id,
                                )
                              }
                              className="text-xs h-8 px-2.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200/70 cursor-pointer font-medium shadow-none gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{isExpanded ? "Hide" : "Inspect"}</span>
                            </Button>

                            <Button
                              size="sm"
                              onClick={() => handleRestoreSnapshot(snap)}
                              disabled={!snap.snapshotData || isCurrentActive}
                              className={`text-xs h-8 px-3 rounded-lg font-semibold gap-1 shadow-none ${
                                isCurrentActive
                                  ? "bg-slate-100 text-slate-500 cursor-default"
                                  : "bg-[#003f7d] hover:bg-[#002f5e] text-white cursor-pointer"
                              }`}
                              title={
                                isCurrentActive
                                  ? "This revision matches your current active studio workspace"
                                  : "Load this saved version back into the active studio workspace"
                              }
                            >
                              {isCurrentActive ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Active Now</span>
                                </>
                              ) : (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Restore</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (() => {
                        // Group inventory items by normalized name + dimensions
                        const groupedObjects = (() => {
                          const map = new Map<
                            string,
                            {
                              name: string;
                              category: string;
                              width: number;
                              height: number;
                              qty: number;
                            }
                          >();
                          for (const item of snap.snapshotData?.objects || []) {
                            const cleanName = (item.name || item.catalogId)
                              .replace(/\s+#\d+$/, "")
                              .replace(/\s+\(Copy\)$/i, "")
                              .trim();
                            const key = `${cleanName}::${Math.round(item.dimensions?.width || 0)}::${Math.round(item.dimensions?.height || 0)}`;
                            const cur = map.get(key);
                            if (cur) {
                              cur.qty += 1;
                            } else {
                              map.set(key, {
                                name: cleanName,
                                category: item.category,
                                width: item.dimensions?.width || 0,
                                height: item.dimensions?.height || 0,
                                qty: 1,
                              });
                            }
                          }
                          return Array.from(map.values());
                        })();

                        return (
                          <div className="mt-4 pt-3 border-t border-[#003f7d]/15 bg-[#003f7d]/[0.03] border border-[#003f7d]/20 rounded-xl p-4 space-y-4">
                            {snap.snapshotData?.materials && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pb-2 border-b border-[#003f7d]/15">
                                <div className="bg-white border border-[#003f7d]/15 rounded-lg p-2.5">
                                  <span className="text-slate-400 block">Cabinet Finish</span>
                                  <span className="font-medium text-slate-800">
                                    {snap.snapshotData.materials.cabinetFinish?.name || "—"}
                                  </span>
                                </div>
                                <div className="bg-white border border-[#003f7d]/15 rounded-lg p-2.5">
                                  <span className="text-slate-400 block">Countertop</span>
                                  <span className="font-medium text-slate-800">
                                    {snap.snapshotData.materials.countertop?.name || "—"}
                                  </span>
                                </div>
                                <div className="bg-white border border-[#003f7d]/15 rounded-lg p-2.5">
                                  <span className="text-slate-400 block">Flooring</span>
                                  <span className="font-medium text-slate-800">
                                    {snap.snapshotData.materials.flooring?.name || "—"}
                                  </span>
                                </div>
                              </div>
                            )}

                            <div className="text-xs font-medium text-slate-700">
                              Snapshot Layout Inventory ({snap.snapshotData?.objects?.length || 0} items)
                            </div>
                            {groupedObjects.length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                {groupedObjects.map((item, i) => (
                                  <div
                                    key={i}
                                    className="p-2.5 bg-white border border-[#003f7d]/15 rounded-lg flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-medium text-slate-800 block truncate">
                                        {item.name}
                                      </span>
                                      <span className="text-[11px] text-slate-400">
                                        {formatSentenceCase(item.category)} ·{" "}
                                        {item.width}&quot; × {item.height}&quot;
                                      </span>
                                    </div>
                                    <span className="text-xs font-semibold text-[#003f7d] tabular-nums shrink-0">
                                      {item.qty}×
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-xs text-slate-400">
                                No discrete object data stored in this snapshot.
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeSubTab === "bom" ? (
          /* =============================================================== */
          /* ITEMIZED BILL OF MATERIALS (BOM) TAB                            */
          /* =============================================================== */
          <div className="space-y-5">
            <div className="bg-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#003f7d]" />
                  Itemized bill of materials
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Catalog specifications, hardware, shelves, installation hours,
                  and unit pricing for {project.name || "this project"}.
                </p>
              </div>

              {/* Filter buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                {[
                  "all",
                  "cabinetry",
                  "surfaces",
                  "appliances",
                  "fixtures",
                  "trim",
                  "custom",
                ].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setBomFilterCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      bomFilterCategory === cat
                        ? "bg-[#003f7d] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                    }`}
                  >
                    {cat === "all"
                      ? `All items (${lines.length})`
                      : CATEGORY_LABELS[cat] || formatSentenceCase(cat)}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-xs font-medium text-slate-400 border-b border-slate-100">
                      <th className="pb-3 font-medium">
                        Item &amp; catalog specification
                      </th>
                      <th className="pb-3 font-medium w-28">Category</th>
                      <th className="pb-3 font-medium text-right w-28">
                        Quantity
                      </th>
                      <th className="pb-3 font-medium text-right w-28">
                        Unit rate
                      </th>
                      <th className="pb-3 font-medium text-right w-28">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredBomLines.map((line) => (
                      <tr
                        key={line.id}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            {getLineThumbnail(line)}
                            <div>
                              <div className="font-medium text-slate-900 text-sm">
                                {line.name}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                SKU {line.sku}
                                {line.laborHours > 0 &&
                                  ` · ${line.laborHours.toFixed(1)} hrs install`}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-slate-500">
                          {CATEGORY_LABELS[line.category] ||
                            formatSentenceCase(line.category)}
                        </td>
                        <td className="py-3 text-right text-slate-700 font-medium tabular-nums">
                          {formatQuantityUnit(line.quantity, line.unit)}
                        </td>
                        <td className="py-3 text-right text-slate-500 tabular-nums">
                          {formatCurrency(line.unitPrice)}
                        </td>
                        <td className="py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(line.totalPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* =============================================================== */
          /* MAIN PROPOSAL & QUOTE VIEW                                      */
          /* =============================================================== */
          <div className="space-y-6">
            {/* 1. Unified Executive Metrics Bar */}
            <div className="bg-white rounded-2xl p-5 sm:p-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x lg:divide-slate-100">
                <div className="lg:pr-6">
                  <div className="text-xs font-medium text-slate-500">
                    Total project quote
                  </div>
                  <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
                    {formatCurrency(summary.grandTotal)}
                  </div>
                  <div className="text-xs text-emerald-700 font-medium mt-1">
                    Fixed-price proposal · Valid 30 days
                  </div>
                </div>

                <div className="lg:px-6">
                  <div className="text-xs font-medium text-slate-500">
                    Materials &amp; surfaces
                  </div>
                  <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
                    {formatCurrency(summary.materialSellTotal)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {matPercent}% of quote · {lines.length} line items
                  </div>
                </div>

                <div className="lg:px-6">
                  <div className="text-xs font-medium text-slate-500">
                    Trade installation
                  </div>
                  <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
                    {formatCurrency(summary.laborSellTotal)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {summary.laborHoursTotal} trade hours at $
                    {settings.laborHourlyRate}/hr
                  </div>
                </div>

                <div className="lg:pl-6">
                  <div className="text-xs font-medium text-slate-500">
                    Logistics &amp; sales tax
                  </div>
                  <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums mt-1">
                    {formatCurrency(logisticsAndTaxTotal)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Freight, {settings.wasteMarginPct}% waste &amp;{" "}
                    {settings.taxPct}% tax
                  </div>
                </div>
              </div>

              {/* Integrated Cost Allocation Bar */}
              <div className="pt-4 mt-4 border-t border-slate-100">
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                  <div
                    style={{ width: `${matPercent}%` }}
                    className="bg-[#003f7d] h-full"
                    title={`Materials & surfaces: ${matPercent}%`}
                  />
                  <div
                    style={{ width: `${laborPercent}%` }}
                    className="bg-emerald-600 h-full"
                    title={`Trade installation: ${laborPercent}%`}
                  />
                  <div
                    style={{ width: `${otherPercent}%` }}
                    className="bg-slate-400 h-full"
                    title={`Logistics, waste & tax: ${otherPercent}%`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500 mt-2.5">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#003f7d]" />
                    Materials &amp; surfaces ({matPercent}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    Trade installation ({laborPercent}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                    Logistics, overhead &amp; tax ({otherPercent}%)
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Master-Detail Architectural Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left Column (8 cols): Specifications, Scope Document & Payment Schedule */}
              <div className="xl:col-span-8 space-y-6">
                {/* 2.1 Room & Material Specification Strip */}
                <div className="bg-white rounded-2xl p-5 sm:p-6">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Room &amp; finish specifications
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3.5 pt-3.5 border-t border-slate-100">
                    <div>
                      <div className="text-xs text-slate-400">
                        Room footprint
                      </div>
                      <div className="text-sm font-medium text-slate-900 mt-0.5 tabular-nums">
                        {roomWFeet}&apos; × {roomLFeet}&apos;
                      </div>
                      <div className="text-xs text-slate-400">
                        {roomHFeet}&apos; ceiling height
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-400">
                        Cabinetry finish
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 bg-slate-200"
                          style={{
                            backgroundColor:
                              project.materials.cabinetFinish.color,
                          }}
                        />
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {project.materials.cabinetFinish.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatSentenceCase(
                          project.materials.cabinetFinish.type,
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-400">
                        Countertop surface
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 bg-slate-200"
                          style={{
                            backgroundColor: project.materials.countertop.color,
                          }}
                        />
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {project.materials.countertop.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {countertopSummary.totalNetSqFt} sq ft net slab
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-400">
                        Flooring &amp; backsplash
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 bg-slate-200"
                          style={{
                            backgroundColor: project.materials.flooring.color,
                          }}
                        />
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {project.materials.flooring.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {project.materials.backsplash.name}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2.2 Itemized Scope of Work by Trade */}
                <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-6">
                  <div className="flex items-baseline justify-between border-b border-slate-100 pb-3.5">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Scope of work &amp; itemized pricing
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Architectural components placed in your room layout with
                        trade installation hours.
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 shrink-0 tabular-nums">
                      {lines.length} line items
                    </span>
                  </div>

                  <div className="space-y-6">
                    {tradeSections.map((section) => {
                      const SectionIcon = section.icon;
                      return (
                        <div key={section.id} className="space-y-2.5">
                          {/* Trade Header */}
                          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center ${section.colorClass}`}
                              >
                                <SectionIcon className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <h4 className="text-xs sm:text-sm font-semibold text-slate-900">
                                  {section.title}
                                </h4>
                                <p className="text-xs text-slate-400">
                                  {section.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="text-sm font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(section.subtotal)}
                            </span>
                          </div>

                          {/* Specification Table */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="text-xs font-medium text-slate-400 border-b border-slate-100">
                                  <th className="pb-2 font-medium">
                                    Item specification
                                  </th>
                                  <th className="pb-2 font-medium text-right w-28">
                                    Qty
                                  </th>
                                  <th className="pb-2 font-medium text-right w-24">
                                    Unit rate
                                  </th>
                                  <th className="pb-2 font-medium text-right w-24">
                                    Amount
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-xs">
                                {section.items.map((line) => (
                                  <tr
                                    key={line.id}
                                    className="hover:bg-slate-50/60 transition-colors"
                                  >
                                    <td className="py-2.5 pr-4">
                                      <div className="flex items-center gap-3">
                                        {getLineThumbnail(line)}
                                        <div>
                                          <div className="font-medium text-slate-900 text-xs sm:text-sm">
                                            {line.name}
                                          </div>
                                          <div className="text-xs text-slate-400 mt-0.5">
                                            {line.description ||
                                              `${formatQuantityUnit(line.quantity, line.unit)} specified`}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-2.5 text-right text-slate-600 font-medium tabular-nums">
                                      {formatQuantityUnit(line.quantity, line.unit)}
                                    </td>
                                    <td className="py-2.5 text-right text-slate-500 tabular-nums">
                                      {formatCurrency(line.unitPrice)}
                                    </td>
                                    <td className="py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                                      {formatCurrency(line.totalPrice)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}

                    {/* Trade Labor Line */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                          <Wrench className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-semibold text-slate-900">
                            Certified trade installation &amp; assembly
                          </div>
                          <div className="text-xs text-slate-400">
                            {summary.laborHoursTotal} total hours at $
                            {settings.laborHourlyRate}/hr certified trade rate
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(summary.laborSellTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2.3 Turnkey Payment Schedule */}
                <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#003f7d]" />
                      <span>Payment schedule</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Progress installments tied directly to fabrication and
                      jobsite milestones.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-1">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
                          1
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          Deposit · 50%
                        </span>
                      </div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums pl-7">
                        {formatCurrency(summary.grandTotal * 0.5)}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed pl-7">
                        Due upon shop drawing approval &amp; production release
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
                          2
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          Delivery · 30%
                        </span>
                      </div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums pl-7">
                        {formatCurrency(summary.grandTotal * 0.3)}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed pl-7">
                        Due on delivery of custom cabinetry &amp; quartz stone
                        slabs
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
                          3
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          Completion · 20%
                        </span>
                      </div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums pl-7">
                        {formatCurrency(summary.grandTotal * 0.2)}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed pl-7">
                        Due upon final quality walkthrough &amp; project
                        sign-off
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column (4 cols): Sticky Commercial Ledger & Sign-off Card */}
              <div className="xl:col-span-4 sticky top-4 space-y-5 print:hidden">
                <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Commercial summary
                    </h3>
                    <span className="text-xs text-slate-400">
                      Revision {project.revision}
                    </span>
                  </div>

                  {/* Client & Project Details */}
                  <div className="space-y-2 text-xs border-b border-slate-100 pb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Prepared for</span>
                      <span className="font-medium text-slate-800">
                        {project.clientName || "Client project"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Project</span>
                      <span className="font-medium text-slate-800">
                        {project.name || "Kitchen renovation"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Issue date</span>
                      <span className="font-medium text-slate-800">
                        {lastUpdatedDate}
                      </span>
                    </div>
                  </div>

                  {/* Financial Build-up Ledger */}
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Materials &amp; cabinetry</span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatCurrency(summary.materialSellTotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>
                        Installation labor ({summary.laborHoursTotal} hrs)
                      </span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatCurrency(summary.laborSellTotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Waste allowance ({settings.wasteMarginPct}%)</span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatCurrency(summary.wasteAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Logistics &amp; project management</span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatCurrency(
                          summary.overheadAmount + summary.markupAmount,
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Estimated sales tax ({settings.taxPct}%)</span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatCurrency(summary.taxAmount)}
                      </span>
                    </div>
                    {summary.discountAmount > 0 && (
                      <div className="flex items-center justify-between text-emerald-700">
                        <span>Studio discount</span>
                        <span className="font-medium tabular-nums">
                          -{formatCurrency(summary.discountAmount)}
                        </span>
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        {summary.approvedChangeOrdersTotal !== 0
                          ? "Base Signed Quote"
                          : "Total Investment"}
                      </span>
                      <span className="text-xl font-bold text-[#003f7d] tabular-nums">
                        {formatCurrency(summary.baseQuoteTotal)}
                      </span>
                    </div>

                    {summary.approvedChangeOrdersTotal !== 0 && (
                      <>
                        <div className="flex items-center justify-between text-slate-600 pt-1">
                          <span>Approved Change Orders</span>
                          <span className="font-medium text-slate-900 tabular-nums">
                            {summary.approvedChangeOrdersTotal >= 0 ? "+" : ""}
                            {formatCurrency(summary.approvedChangeOrdersTotal)}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between">
                          <span className="text-sm font-semibold text-slate-900">
                            Revised Contract Total
                          </span>
                          <span className="text-lg font-bold text-slate-900 tabular-nums">
                            {formatCurrency(summary.revisedContractTotal)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 text-xs text-slate-400">
                    Fixed-price commercial proposal · Valid for 30 days
                  </div>
                </div>

                {/* Client Approval Status & Share Link Card */}
                <SignatureAcceptanceCard
                  approval={project.proposalApproval}
                  grandTotal={summary.grandTotal}
                  onCopyShareLink={handleCopyClientShareLink}
                  onOpenClientReview={onSendProposal}
                  onUnlockProposal={handleUnlockProposal}
                />

                {/* Craftsmanship Warranty Card */}
                <div className="bg-white rounded-2xl p-5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-xs text-slate-900">
                      10-year craftsmanship guarantee
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Custom cabinetry joinery, soft-close hardware, and quartz
                      countertop seams are backed by our studio warranty with a
                      30-day price lock.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

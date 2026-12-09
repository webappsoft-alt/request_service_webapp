"use client";
import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Save,
  Eye,
  Download,
  ChevronDown,
  Edit,
  Palette,
  FileSpreadsheet,
  FolderKanban,
  Clock,
  Bell,
  User,
  Settings,
  LogOut,
  Sparkles,
  MessageSquare,
  FileText,
  CheckCheck,
  Check,
  Layers,
  ArrowRight,
  ChevronRight,
  RefreshCw,
  Menu,
  X,
} from "lucide-react";
import { toast } from "sonner";

export type StudioTab =
  | "design"
  | "materials"
  | "quotes"
  | "review"
  | "crm"
  | "notes";
export type DesignViewMode = "2d" | "3d" | "split" | "elevation";

export interface WorkflowStep {
  tab: StudioTab;
  stepNumber: number;
  label: string;
  nextButtonLabel: string;
  prevButtonLabel?: string;
  nextStepTab?: StudioTab;
  prevStepTab?: StudioTab;
  description: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    tab: "design",
    stepNumber: 1,
    label: "Design",
    nextButtonLabel: "Next Step: Materials",
    nextStepTab: "materials",
    description: "2D & 3D Planning",
  },
  {
    tab: "materials",
    stepNumber: 2,
    label: "Materials",
    nextButtonLabel: "Next Step: Quotes",
    prevButtonLabel: "Back: Design",
    nextStepTab: "quotes",
    prevStepTab: "design",
    description: "Finishes & Swatches",
  },
  {
    tab: "quotes",
    stepNumber: 3,
    label: "Quotes",
    nextButtonLabel: "Next Step: Review",
    prevButtonLabel: "Back: Materials",
    nextStepTab: "review",
    prevStepTab: "materials",
    description: "Pricing & Estimates",
  },
  {
    tab: "review",
    stepNumber: 4,
    label: "Review",
    nextButtonLabel: "Final Stage",
    prevButtonLabel: "Back: Quotes",
    description: "Customer Approval",
  },
];

export interface StudioNavbarProps {
  isCanvas?: boolean;
  pageTitle?: string;
  pageSubtitle?: string;
  activeTab?: StudioTab;
  onSelectTab?: (tab: StudioTab) => void;
  designMode?: DesignViewMode;
  onSelectDesignMode?: (mode: DesignViewMode) => void;
  projectName?: string;
  isLoadingProject?: boolean;
  onUpdateProjectName?: (name: string) => void;
  roomType?: "kitchen" | "bathroom" | string;
  dimensions?: {
    widthInches?: number;
    lengthInches?: number;
    heightInches?: number;
  };
  objectCount?: number;
  onSave?: () => void | Promise<void>;
  isSaving?: boolean;
  onExport?: () => void;
  onExportPDF?: () => void;
  onExportSVG?: () => void;
  onExportCSV?: () => void;
  onPreview?: () => void;
  onCreateFromScratch?: () => void;
  hideBrand?: boolean;
  breadcrumbParent?: { label: string; href: string };
  onOpenNotifications?: () => void;
  onOpenAIAssistant?: () => void;
  onToggleMobileSidebar?: () => void;
  isMobileSidebarOpen?: boolean;
}

const NAVBAR_NOTIFICATIONS = [
  {
    id: "n1",
    title: "Client Feedback Received",
    description: 'Marcus Vance approved the island layout with 36" cooktop.',
    time: "15m ago",
    unread: true,
    type: "review",
    tag: "Client Review",
  },
  {
    id: "n2",
    title: "3D Walls & Lighting Synced",
    description: "Jennifer Smith project architectural heights synchronized.",
    time: "1h ago",
    unread: true,
    type: "measurement",
    tag: "3D Sync",
  },
  {
    id: "n3",
    title: "Material Quote Generated",
    description: "Cabinetry & quartz estimate Rev 2.0 ready for Sarah Jenkins.",
    time: "3h ago",
    unread: false,
    type: "quote",
    tag: "Price Estimate",
  },
];

export function StudioNavbar({
  isCanvas = true,
  pageTitle = "Overview",
  pageSubtitle,
  activeTab = "design",
  onSelectTab,
  designMode = "2d",
  onSelectDesignMode,
  projectName,
  isLoadingProject = false,
  onUpdateProjectName,
  roomType = "kitchen",
  dimensions,
  objectCount,
  onSave,
  isSaving = false,
  onExport,
  onExportPDF,
  onExportSVG,
  onExportCSV,
  onPreview,
  onCreateFromScratch,
  hideBrand = false,
  breadcrumbParent,
  onOpenNotifications,
  onOpenAIAssistant,
  onToggleMobileSidebar,
  isMobileSidebarOpen = false,
}: StudioNavbarProps) {
  const isBathroom = Boolean(roomType?.toLowerCase().includes("bath"));

  // Breadcrumb Origin (detect where canvas was opened from)
  const [parentBreadcrumb, setParentBreadcrumb] = useState<{
    label: string;
    href: string;
  }>(() => {
    if (breadcrumbParent) return breadcrumbParent;
    return { label: "Projects", href: "/recent-projects" };
  });

  useEffect(() => {
    if (breadcrumbParent) {
      setParentBreadcrumb(breadcrumbParent);
      return;
    }
    try {
      const storedLabel = sessionStorage.getItem("canvas_origin_label");
      const storedHref = sessionStorage.getItem("canvas_origin_href");
      if (storedLabel && storedHref) {
        setParentBreadcrumb({ label: storedLabel, href: storedHref });
        return;
      }
      if (typeof document !== "undefined" && document.referrer) {
        const ref = document.referrer.toLowerCase();
        if (ref.includes("/templates")) {
          setParentBreadcrumb({ label: "Templates", href: "/templates" });
          return;
        }
        if (ref.includes("/recent-projects")) {
          setParentBreadcrumb({ label: "Recent Projects", href: "/recent-projects" });
          return;
        }
        if (ref.includes("/create-project")) {
          setParentBreadcrumb({ label: "Projects", href: "/recent-projects" });
          return;
        }
        if (ref.includes("/") || ref.includes("/dashboard")) {
          setParentBreadcrumb({ label: "Projects", href: "/" });
          return;
        }
      }
    } catch {
      // ignore
    }
  }, [breadcrumbParent]);

  // Inline Project Title Editing
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(
    projectName || (isBathroom ? "Bathroom Project" : "Kitchen Project"),
  );
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Sync tempTitle when projectName changes from outside
  useEffect(() => {
    if (!isEditingTitle) {
      setTempTitle(
        projectName || (isBathroom ? "Bathroom Project" : "Kitchen Project"),
      );
    }
  }, [projectName, isEditingTitle, isBathroom]);

  // Focus and select input on editing mode enter
  useEffect(() => {
    if (isEditingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [isEditingTitle]);

  const handleCommitTitle = () => {
    setIsEditingTitle(false);
    const trimmed = tempTitle.trim();
    if (trimmed && trimmed !== projectName) {
      if (onUpdateProjectName) {
        onUpdateProjectName(trimmed);
      } else {
        toast.success(`Project renamed to "${trimmed}"`);
      }
    } else {
      setTempTitle(
        projectName || (isBathroom ? "Bathroom Project" : "Kitchen Project"),
      );
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleCommitTitle();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setTempTitle(
        projectName || (isBathroom ? "Bathroom Project" : "Kitchen Project"),
      );
      setIsEditingTitle(false);
    }
  };

  // Auto-save & Manual Save Status
  const [isSavingLocal, setIsSavingLocal] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const handleTriggerSave = async () => {
    if (isSavingLocal || isSaving) return;
    setIsSavingLocal(true);
    try {
      if (onSave) {
        await onSave();
      } else {
        toast.success("Project design saved");
      }
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2200);
    } catch {
      toast.error("Failed to save project");
    } finally {
      setIsSavingLocal(false);
    }
  };

  // Keyboard shortcut Ctrl+S / Cmd+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleTriggerSave();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSave, isSavingLocal, isSaving]);

  // Dropdowns state
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState(NAVBAR_NOTIFICATIONS);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  // Click outside listener for dropdown popovers
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setIsNotifOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setIsUserMenuOpen(false);
      }
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setIsExportMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    toast.success("All notifications marked as read");
  };

  const handleToggleNotif = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n)),
    );
  };

  // Dimensions string formatting
  const formattedDims =
    dimensions?.widthInches && dimensions?.lengthInches
      ? `${Math.round(dimensions.widthInches / 12)}' × ${Math.round(dimensions.lengthInches / 12)}'`
      : null;

  // Workflow Step Management
  const currentStep = WORKFLOW_STEPS.find((s) => s.tab === activeTab);
  const currentStepNumber = currentStep?.stepNumber ?? 1;

  const handleAdvanceStep = (targetTab: StudioTab) => {
    if (!onSelectTab) return;
    onSelectTab(targetTab);
  };

  return (
    <header
      className="bg-white border-b border-slate-200 flex flex-wrap items-center justify-between xl:h-14 xl:flex-nowrap xl:px-5 shrink-0 select-none z-50 relative print:hidden"
    >
      {/* ========================================================= */}
      {/* LEFT SECTION: Minimalist Header & Editable Project Title   */}
      {/* ========================================================= */}
      {!isCanvas ? (
        // Non-canvas Pages (Recent Projects, Templates)
        <div className="order-1 flex min-w-0 flex-1 items-center gap-2.5 pl-3 py-2.5 sm:pl-5 xl:flex-none xl:pl-0 xl:py-0">
          {onToggleMobileSidebar && (
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              aria-label={isMobileSidebarOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileSidebarOpen}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 md:hidden cursor-pointer"
            >
              {isMobileSidebarOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          )}
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="min-w-0 truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              <span className="block truncate">{pageTitle}</span>
            </h1>
          </div>
        </div>
      ) : (
        // Canvas Workspace: Mobile Menu Toggle + Breadcrumb & Editable Title
        <div className="order-1 flex min-w-0 max-w-full flex-1 items-center gap-2 sm:gap-2.5 pl-3 py-2 sm:pl-5 xl:min-w-0 xl:max-w-none xl:pl-0 xl:py-0">
          {onToggleMobileSidebar && (
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              aria-label={isMobileSidebarOpen ? "Close design tools menu" : "Open design tools menu"}
              aria-expanded={isMobileSidebarOpen}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-95 md:hidden cursor-pointer"
            >
              {isMobileSidebarOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          )}
          {/* Breadcrumb Navigation: [Origin Page] / [Project Name] */}
          <div className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
            <Link
              href={kitchenPath(parentBreadcrumb.href)}
              className="hidden shrink-0 text-slate-900 hover:text-slate-700 transition-colors font-bold sm:inline"
            >
              {parentBreadcrumb.label}
            </Link>

            <span className="hidden text-slate-400 font-normal select-none sm:inline">/</span>

            {/* Project Name (Inline Editable directly on click, NO edit/pencil icon, NO hover background) */}
            <div className="flex min-w-0 items-center">
              {isLoadingProject || (isCanvas && typeof projectName === "undefined") ? (
                <div
                  className="h-4 w-28 sm:w-36 bg-slate-200/90 rounded-md animate-pulse my-0.5"
                  aria-label="Loading project..."
                  title="Loading project..."
                />
              ) : isEditingTitle ? (
                <input
                  ref={titleInputRef}
                  type="text"
                  value={tempTitle}
                  onChange={(e) => setTempTitle(e.target.value)}
                  onBlur={handleCommitTitle}
                  onKeyDown={handleTitleKeyDown}
                  className="text-sm font-semibold text-slate-900 bg-white border border-[#003f7d] rounded px-1.5 py-0.5 outline-none w-[130px] sm:w-[190px] transition-all"
                  placeholder="Project Name..."
                  maxLength={60}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  className="max-w-[46vw] truncate p-0 text-left text-sm font-semibold text-slate-900 hover:text-slate-700 transition-colors cursor-pointer select-none sm:max-w-[260px]"
                  title="Click to rename project"
                >
                  <span className="truncate leading-none" suppressHydrationWarning>
                    {projectName ||
                      (isBathroom ? "Bathroom Project" : "Kitchen Project")}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CENTER SECTION: Interactive Stepper (1 -> 2 -> 3 -> 4)    */}
      {/* ========================================================= */}
      {isCanvas && onSelectTab ? (
        <nav aria-label="Workflow Stages" className="order-3 flex min-w-0 basis-full items-center justify-center gap-1.5 sm:gap-2 overflow-x-auto bg-slate-50/80 border-t border-slate-100 px-3 py-1.5 sm:px-5 no-scrollbar xl:order-2 xl:basis-auto xl:flex-none xl:bg-transparent xl:border-t-0 xl:px-2 xl:py-0 xl:overflow-visible">
          {WORKFLOW_STEPS.map((step, idx) => {
            const isActive = activeTab === step.tab;
            const isCompleted = currentStep ? currentStep.stepNumber > step.stepNumber : false;
            return (
              <React.Fragment key={step.tab}>
                {idx > 0 && (
                  <div
                    className={`w-4 sm:w-6 h-[1.5px] rounded-full transition-colors ${
                      isCompleted ? "bg-[#003f7d]" : "bg-slate-200"
                    }`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleAdvanceStep(step.tab)}
                  className={`flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-xs transition-all cursor-pointer select-none shrink-0 ${
                    isActive
                      ? "bg-[#003f7d] text-white font-semibold shadow-xs"
                      : isCompleted
                        ? "bg-blue-50 text-[#003f7d] hover:bg-blue-100 font-semibold"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 font-medium"
                  }`}
                  title={`Go to Stage ${step.stepNumber}: ${step.label} (${step.description})`}
                  aria-label={`Stage ${step.stepNumber}: ${step.label}`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      isActive
                        ? "bg-white text-[#003f7d]"
                        : isCompleted
                          ? "bg-[#003f7d] text-white"
                          : "bg-white border border-slate-200 text-slate-600 xl:bg-slate-200 xl:border-transparent"
                    }`}
                  >
                    {isCompleted ? <Check className="h-2.5 w-2.5" /> : step.stepNumber}
                  </span>
                  <span className={`${isActive ? "inline" : "hidden"} sm:inline`}>
                    {step.label}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      ) : (
        <div className="hidden xl:order-2 xl:block xl:flex-1" />
      )}

      {/* ========================================================= */}
      {/* RIGHT SECTION: Export, AI Assistant, Notifications, User   */}
      {/* ========================================================= */}
      <div className={`order-2 flex shrink-0 items-center gap-1.5 sm:gap-2.5 pr-3 py-2 sm:pr-5 xl:pr-0 xl:py-0 xl:order-3 ${isCanvas ? "xl:flex-1 xl:justify-end" : ""}`}>
        {/* Canvas-specific Actions: Auto-save text & Direct Export */}
        {isCanvas && (
          <>
            {/* Simple Auto-save indicator */}
            <div
              className="hidden items-center gap-1.5 text-xs text-slate-500 font-medium select-none shrink-0 mr-1 sm:mr-2 sm:flex"
              title="Changes are automatically saved"
            >
              <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Auto-saved</span>
            </div>

            {/* Direct Export Split Button (PDF + optional CSV/SVG menu) */}
            {(onExportPDF || onExport || onExportSVG || onExportCSV) && (
              <div className="relative inline-flex items-stretch shrink-0" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    if (onExportPDF) {
                      onExportPDF();
                    } else if (onExport) {
                      onExport();
                    } else if (onExportSVG) {
                      onExportSVG();
                    } else if (onExportCSV) {
                      onExportCSV();
                    }
                  }}
                  className={`inline-flex items-center h-8 gap-1.5 text-xs text-white bg-[#003f7d] hover:bg-[#002f5e] px-2.5 sm:px-3.5 font-semibold cursor-pointer transition-colors shadow-xs ${
                    onExportCSV || onExportSVG ? "rounded-l-lg" : "rounded-lg"
                  }`}
                  title="Export Project Package (PDF)"
                >
                  <Download className="h-3.5 w-3.5 text-white shrink-0" />
                  <span>Export</span>
                </button>
                {(onExportCSV || onExportSVG) && (
                  <button
                    type="button"
                    onClick={() => setIsExportMenuOpen((prev) => !prev)}
                    className="inline-flex items-center justify-center h-8 text-white bg-[#003f7d] hover:bg-[#002f5e] px-1.5 sm:px-2 rounded-r-lg border-l border-white/20 cursor-pointer transition-colors shadow-xs"
                    title="More export formats"
                    aria-label="Export options"
                  >
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}

                {isExportMenuOpen && (
                  <div className="absolute right-0 top-10 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-[100]">
                    {onExportPDF && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          onExportPDF();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>Export PDF Package</span>
                      </button>
                    )}
                    {onExportCSV && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          onExportCSV();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                        <span>Export BOM (CSV)</span>
                      </button>
                    )}
                    {onExportSVG && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          onExportSVG();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                      >
                        <Layers className="h-3.5 w-3.5 text-slate-600" />
                        <span>Export 2D Floor Plan (SVG)</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="w-[1px] h-5 bg-slate-200 mx-0.5 hidden sm:block" />
          </>
        )}

        {/* 1. NOTIFICATION BELL & DROPDOWN (hidden on mobile inside canvas for a cleaner bar) */}
        <div className={`${isCanvas ? "hidden sm:block " : ""}relative`} ref={notifRef}>
          <button
            type="button"
            onClick={() => setIsNotifOpen((prev) => !prev)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer relative ${
              isNotifOpen
                ? "bg-blue-50 text-[#003f7d] ring-2 ring-[#003f7d]/20"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
            title="Studio Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500 ring-2 ring-white" />
              </span>
            )}
          </button>

          {/* Interactive Notifications Popover */}
          {isNotifOpen && (
            <div className="absolute right-0 top-11 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 py-3 z-[100] animate-in fade-in-0 zoom-in-95 duration-150">
              {/* Popover Header */}
              <div className="px-4 pb-2.5 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-blue-100 text-[#003f7d]">
                      {unreadCount} new
                    </span>
                  )}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#003f7d] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="h-3 w-3" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              {/* Notification Items */}
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 px-1 py-1">
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => handleToggleNotif(notif.id)}
                    className={`p-3 rounded-xl transition-all cursor-pointer flex items-start gap-3 ${
                      notif.unread
                        ? "bg-blue-50/40 hover:bg-blue-50/70"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs ${
                        notif.type === "review"
                          ? "bg-amber-100/70 text-amber-700"
                          : notif.type === "measurement"
                            ? "bg-blue-100/70 text-[#003f7d]"
                            : "bg-emerald-100/70 text-emerald-700"
                      }`}
                    >
                      {notif.type === "review" ? (
                        <MessageSquare className="h-3.5 w-3.5" />
                      ) : notif.type === "measurement" ? (
                        <Layers className="h-3.5 w-3.5" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {notif.title}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium shrink-0">
                          {notif.time}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                        {notif.description}
                      </p>
                    </div>

                    {notif.unread && (
                      <span className="w-2 h-2 rounded-full bg-[#003f7d] shrink-0 mt-1.5" />
                    )}
                  </div>
                ))}
              </div>

              {/* Popover Footer */}
              {onOpenNotifications && (
                <div className="px-4 pt-2.5 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotifOpen(false);
                      onOpenNotifications();
                    }}
                    className="text-xs font-semibold text-[#003f7d] hover:underline cursor-pointer"
                  >
                    View All Studio Activity &amp; Analytics →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="w-[1px] h-5 bg-slate-200 hidden sm:block" />

        {/* 2. LOGGED IN USER PROFILE & DROPDOWN (hidden on mobile inside canvas for a cleaner bar) */}
        <div className={`${isCanvas ? "hidden sm:block " : ""}relative`} ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            className={`flex items-center gap-2 p-1 rounded-xl transition-all cursor-pointer ${
              isUserMenuOpen ? "bg-slate-100" : "hover:bg-slate-50"
            }`}
          >
            {/* User Avatar with Presence Dot */}
            <div className="relative">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#003f7d] to-sky-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs ring-2 ring-white">
                JS
              </div>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute -bottom-0.5 -right-0.5 ring-2 ring-white" />
            </div>

            {/* User Name & Role (Hidden on mobile) */}
            <div className="hidden lg:flex flex-col text-left">
              <span className="text-xs font-bold text-slate-900 leading-tight">
                Jennifer Smith
              </span>
              <span className="text-[10px] text-slate-400 font-medium leading-none mt-0.5">
                Lead Designer · Pro
              </span>
            </div>

            <ChevronDown
              className={`hidden h-3.5 w-3.5 text-slate-400 transition-transform sm:block ${
                isUserMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* User Menu Popover */}
          {isUserMenuOpen && (
            <div className="absolute right-0 top-11 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in-0 zoom-in-95 duration-150">
              {/* Profile Card Summary */}
              <div className="px-4 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900">
                  Jennifer Smith
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  jennifer.smith@studio.design
                </p>
                <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#003f7d] text-[10px] font-bold">
                  <Sparkles className="h-3 w-3" />
                  <span>Pro Studio License</span>
                </div>
              </div>

              {/* Menu Links */}
              <div className="py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    toast.info("Opening Account Settings...");
                  }}
                  className="w-full px-4 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  <span>Designer Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    toast.info("Opening Studio Preferences...");
                  }}
                  className="w-full px-4 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  <span>Studio Preferences</span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    toast.success("Signed out successfully");
                  }}
                  className="w-full px-4 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-500" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Plus,
  Trash2,
  ChevronRight,
  X,
  Layers,
  Sparkles,
  Armchair,
  FolderOpen,
  Sliders,
  DoorOpen,
  Maximize2,
  Square,
  Droplet,
  Fan,
  Flame,
  LayoutTemplate,
  LayoutGrid,
  CookingPot,
  Bath,
  Eye,
  Check,
  ArrowRight,
} from "lucide-react";
import {
  CATALOG_ITEMS,
  CatalogItem,
  PRESET_DOOR_MODELS,
  PRESET_WINDOW_MODELS,
} from "@/modules/kitchen-rooms/types/catalog";
import { RoomDimensions, WallOpening, MaterialPalette, DesignObject, ProjectDesign } from "@/modules/kitchen-rooms/types/design";
import { architecturalKindForItemType } from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import { planArchitecturalApply } from "@/modules/kitchen-rooms/lib/3d/parametric/apply-architectural";
import { resolveArchitecturalSpecForUpload } from "@/modules/kitchen-rooms/lib/3d/parametric/resolve-architectural-spec";
import { createPlacedSpecObject } from "@/modules/kitchen-rooms/lib/3d/parametric/placement";
import { withArtImage } from "@/modules/kitchen-rooms/lib/3d/parametric/art-image";
import { isAiGeneratedAsset } from "@/modules/kitchen-rooms/lib/projects/custom-upload-types";
import type { ParametricObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
import { ROOM_TEMPLATES, RoomTemplate } from "@/modules/kitchen-rooms/types/templates";
import {
  RoomDoorPreview,
  RoomWindowPreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";
import { CatalogItemVisualPreview } from "./catalog-item-preview";
import { TemplateBlueprint } from "@/modules/kitchen-rooms/components/studio/template-preview-blueprint";
import { CustomMaterialUploads } from "@/modules/kitchen-rooms/components/studio/custom-material-uploads";
import {
  createProjectMaterialPreviewUrl,
  loadAllProjectDesignBundles,
  loadProjectDesignBundle,
  PROJECT_MATERIALS_UPDATED_EVENT,
  revokeProjectMaterialPreviewUrl,
  type ProjectDesignBundle,
  type UploadChatEditPayload,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import {
  fetchCombinedRecentProjects,
  getStoredRecentProjects,
  type RecentProjectItem,
} from "@/modules/kitchen-rooms/lib/projects/project-storage";
import { toast } from "sonner";

export type SidebarRailTab =
  | "layouts"
  | "walls"
  | "all_items"
  | "cabinets"
  | "bathroom"
  | "sinks"
  | "chimneys"
  | "appliances"
  | "doors"
  | "windows"
  | "furniture"
  | "decor"
  | "custom_uploads";

export interface Toolbox2DProps {
  onAddObject: (item: CatalogItem) => void;
  dimensions?: RoomDimensions;
  onUpdateDimensions?: (dims: RoomDimensions) => void;
  openings?: WallOpening[];
  onAddOpening?: (opening: WallOpening) => void;
  onUpdateOpening?: (opening: WallOpening) => void;
  onDeleteOpening?: (id: string) => void;
  selectedOpeningId?: string | null;
  onSelectOpening?: (id: string | null) => void;
  onApplyTemplate?: (template: RoomTemplate) => void;
  onClearRoom?: () => void;
  onCreateFromScratch?: () => void;
  projectName?: string;
  onClose?: () => void;
  onRequestCloseMobileMenu?: () => void;
  onApplyLayout?: (
    layoutType:
      | "single"
      | "galley"
      | "l_shape"
      | "u_shape"
      | "island"
      | "empty",
  ) => void;
  onToggleSolidWall?: () => void;
  onToggleWall?: (wall: "north" | "south" | "east" | "west") => void;
  onSetAllWalls?: (active: boolean) => void;
  onAddIslandWall?: () => void;
  onSelectCollection?: (collectionId: string) => void;
  onBackToStartMenu?: () => void;
  onLoadRecentProject?: (projectId: string) => void;
  projectId: string;
  materials?: MaterialPalette;
  onUpdateMaterials?: (materials: Partial<MaterialPalette>) => void;
  roomType?: "kitchen" | "bathroom" | string;
  designMode: "2d" | "3d" | "split" | "elevation";
  captureSceneImage: () => Promise<File>;
  onEditUploadInChat?: (payload: UploadChatEditPayload) => void;
  /** Live room objects and project, used to place 3D models from assets. */
  getLatestProject?: () => ProjectDesign;
  onAddDesignObjects?: (objs: DesignObject[]) => void;
  onSelectDesignMode?: (mode: "2d" | "3d" | "split" | "elevation") => void;
}

/**
 * 2D Architectural schematic drawing of each template layout
 * Clean wireframe shapes matching the top KITCHEN LAYOUT PRESETS aesthetic
 */
export function renderTemplate2DStructure(templateId: string) {
  switch (templateId) {
    case "kitchen-l-island":
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="2"
            y="2"
            width="52"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <path
            d="M 3 3 L 48 3 L 48 10 L 12 10 L 12 30 L 3 30 Z"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.9"
          />
          <rect x="18" y="4" width="8" height="5" fill="#1e293b" rx="0.5" />
          <circle cx="20.5" cy="6.5" r="0.8" fill="#fff" />
          <circle cx="23.5" cy="6.5" r="0.8" fill="#fff" />
          <rect
            x="32"
            y="4"
            width="8"
            height="5"
            fill="#fff"
            stroke="#0284c7"
            strokeWidth="0.7"
            rx="0.5"
          />
          <line
            x1="36"
            y1="4"
            x2="36"
            y2="9"
            stroke="#0284c7"
            strokeWidth="0.5"
          />
          <rect
            x="18"
            y="17"
            width="20"
            height="9"
            rx="1"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="0.9"
          />
          <circle
            cx="22"
            cy="30"
            r="1.5"
            fill="#fff"
            stroke="#64748b"
            strokeWidth="0.6"
          />
          <circle
            cx="28"
            cy="30"
            r="1.5"
            fill="#fff"
            stroke="#64748b"
            strokeWidth="0.6"
          />
          <circle
            cx="34"
            cy="30"
            r="1.5"
            fill="#fff"
            stroke="#64748b"
            strokeWidth="0.6"
          />
          <path
            d="M 2 24 A 8 8 0 0 1 10 32"
            fill="none"
            stroke="#0284c7"
            strokeDasharray="1,1"
            strokeWidth="0.6"
          />
        </svg>
      );
    case "kitchen-u-shape-chef":
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="2"
            y="2"
            width="52"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <path
            d="M 3 3 L 53 3 L 53 32 L 44 32 L 44 11 L 12 11 L 12 32 L 3 32 Z"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.9"
          />
          <rect x="4" y="15" width="7" height="9" fill="#1e293b" rx="0.5" />
          <circle cx="7.5" cy="18" r="0.8" fill="#fff" />
          <circle cx="7.5" cy="21" r="0.8" fill="#fff" />
          <rect
            x="23"
            y="4"
            width="10"
            height="6"
            fill="#fff"
            stroke="#0284c7"
            strokeWidth="0.7"
            rx="0.5"
          />
          <line
            x1="28"
            y1="4"
            x2="28"
            y2="10"
            stroke="#0284c7"
            strokeWidth="0.5"
          />
          <rect x="45" y="6" width="7" height="9" fill="#334155" rx="0.5" />
          <circle
            cx="28"
            cy="22"
            r="5"
            fill="none"
            stroke="#0284c7"
            strokeDasharray="1,1"
            strokeWidth="0.6"
          />
        </svg>
      );
    case "kitchen-single-dining":
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="2"
            y="2"
            width="52"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <rect
            x="3"
            y="3"
            width="50"
            height="9"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.9"
          />
          <rect x="5" y="4" width="7" height="7" fill="#334155" rx="0.5" />
          <rect
            x="22"
            y="4"
            width="8"
            height="5"
            fill="#fff"
            stroke="#0284c7"
            strokeWidth="0.7"
            rx="0.5"
          />
          <rect x="40" y="4" width="8" height="6" fill="#1e293b" rx="0.5" />
          <rect
            x="15"
            y="19"
            width="24"
            height="11"
            rx="1"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="0.9"
          />
          <rect
            x="17"
            y="16"
            width="5"
            height="2"
            rx="0.4"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
          />
          <rect
            x="25"
            y="16"
            width="5"
            height="2"
            rx="0.4"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
          />
          <rect
            x="32"
            y="16"
            width="5"
            height="2"
            rx="0.4"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
          />
          <rect
            x="17"
            y="31"
            width="5"
            height="2"
            rx="0.4"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
          />
          <rect
            x="25"
            y="31"
            width="5"
            height="2"
            rx="0.4"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
          />
          <rect
            x="32"
            y="31"
            width="5"
            height="2"
            rx="0.4"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
          />
        </svg>
      );
    case "bath-master-suite":
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="2"
            y="2"
            width="52"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <rect
            x="3"
            y="5"
            width="8"
            height="24"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.8"
            rx="0.5"
          />
          <ellipse
            cx="7"
            cy="11"
            rx="2"
            ry="3"
            fill="#fff"
            stroke="#0d9488"
            strokeWidth="0.6"
          />
          <ellipse
            cx="7"
            cy="23"
            rx="2"
            ry="3"
            fill="#fff"
            stroke="#0d9488"
            strokeWidth="0.6"
          />
          <rect
            x="28"
            y="4"
            width="18"
            height="9"
            rx="4.5"
            fill="#fff"
            stroke="#0f766e"
            strokeWidth="1"
          />
          <ellipse
            cx="37"
            cy="8.5"
            rx="6"
            ry="2.5"
            fill="#ccfbf1"
            stroke="#14b8a6"
            strokeWidth="0.5"
          />
          <rect
            x="37"
            y="19"
            width="16"
            height="16"
            fill="#f0fdfa"
            stroke="#0d9488"
            strokeWidth="0.8"
          />
          <line
            x1="37"
            y1="19"
            x2="53"
            y2="35"
            stroke="#5eead4"
            strokeWidth="0.5"
            strokeDasharray="1,1"
          />
          <rect
            x="20"
            y="30"
            width="6"
            height="3"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
            rx="0.4"
          />
          <ellipse
            cx="23"
            cy="27"
            rx="2.5"
            ry="3"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.6"
          />
        </svg>
      );
    case "bath-guest-full":
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="4"
            y="2"
            width="48"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <rect
            x="6"
            y="4"
            width="14"
            height="8"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.8"
            rx="0.5"
          />
          <ellipse
            cx="13"
            cy="8"
            rx="3.5"
            ry="2"
            fill="#fff"
            stroke="#0d9488"
            strokeWidth="0.6"
          />
          <rect
            x="24"
            y="4"
            width="6"
            height="3"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
            rx="0.4"
          />
          <ellipse
            cx="27"
            cy="9"
            rx="2"
            ry="3"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.6"
          />
          <rect
            x="18"
            y="25"
            width="31"
            height="11"
            fill="#fff"
            stroke="#0f766e"
            strokeWidth="1"
            rx="0.5"
          />
          <rect
            x="20"
            y="27"
            width="27"
            height="7"
            rx="2.5"
            fill="#ccfbf1"
            stroke="#0f766e"
            strokeWidth="0.5"
          />
          <path
            d="M 6 38 A 10 10 0 0 1 16 28"
            fill="none"
            stroke="#0284c7"
            strokeDasharray="1,1"
            strokeWidth="0.6"
          />
        </svg>
      );
    case "bath-powder-room":
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="10"
            y="2"
            width="36"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <rect
            x="12"
            y="4"
            width="12"
            height="7"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.8"
            rx="0.5"
          />
          <ellipse
            cx="18"
            cy="7.5"
            rx="3"
            ry="2"
            fill="#fff"
            stroke="#0d9488"
            strokeWidth="0.6"
          />
          <rect
            x="29"
            y="4"
            width="6"
            height="3"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.5"
            rx="0.4"
          />
          <ellipse
            cx="32"
            cy="9"
            rx="2"
            ry="3"
            fill="#fff"
            stroke="#475569"
            strokeWidth="0.6"
          />
          <path
            d="M 14 38 A 12 12 0 0 1 26 26"
            fill="none"
            stroke="#0284c7"
            strokeDasharray="1,1"
            strokeWidth="0.6"
          />
        </svg>
      );
    default:
      return (
        <svg
          width="48"
          height="34"
          viewBox="0 0 56 40"
          className="text-slate-700"
        >
          <rect
            x="2"
            y="2"
            width="52"
            height="36"
            rx="1.5"
            fill="#f8fafc"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <text
            x="28"
            y="22"
            fill="#64748b"
            fontSize="8"
            fontWeight="bold"
            textAnchor="middle"
          >
            2D PLAN
          </text>
        </svg>
      );
  }
}

export function Toolbox2D({
  onAddObject,
  dimensions = { widthInches: 168, lengthInches: 144, heightInches: 108 },
  onUpdateDimensions,
  openings = [],
  onAddOpening,
  onUpdateOpening,
  onDeleteOpening,
  selectedOpeningId,
  onSelectOpening,
  onApplyTemplate,
  onClearRoom,
  onCreateFromScratch,
  projectName = "Custom Room Project",
  onClose,
  onRequestCloseMobileMenu,
  onApplyLayout,
  onToggleSolidWall,
  onToggleWall,
  onSetAllWalls,
  onAddIslandWall,
  onSelectCollection,
  onBackToStartMenu,
  onLoadRecentProject,
  projectId,
  materials,
  onUpdateMaterials,
  roomType = "kitchen",
  designMode,
  captureSceneImage,
  onEditUploadInChat,
  getLatestProject,
  onAddDesignObjects,
  onSelectDesignMode,
}: Toolbox2DProps) {
  const isBathroom = Boolean(roomType?.toLowerCase().includes("bath"));

  // Active category in the left vertical rail (defaulting to bathroom or walls)
  const [activeRailTab, setActiveRailTab] = useState<SidebarRailTab>(
    isBathroom ? "bathroom" : "walls"
  );

  // Hover Flyout state: Only show sub-options drawer when hovering; auto-close when unhovering
  const [isHoveredOpen, setIsHoveredOpen] = useState<boolean>(false);
  const closeTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnterTab = (tabId: SidebarRailTab) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveRailTab(tabId);
    setIsHoveredOpen(true);
  };

  const handleMouseEnterDrawer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsHoveredOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setIsHoveredOpen(false);
    }, 220);
  };

  // Selected cabinet collection swatch ("white" | "gray" | "blue")
  const [selectedCollection, setSelectedCollection] = useState<string>("white");

  // Layout Templates column display (2 or 3 in a row)
  const [templateCols, setTemplateCols] = useState<2 | 3>(3);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    null,
  );

  const kitchenTemplates = useMemo(
    () => ROOM_TEMPLATES.filter((t) => t.category === "kitchen"),
    [],
  );
  const bathroomTemplates = useMemo(
    () => ROOM_TEMPLATES.filter((t) => t.category === "bathroom"),
    [],
  );

  // Search input in catalog tabs
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Active design's uploads & AI design previews + saved user designs for Sidebar Design Menu
  const [activeDesignBundle, setActiveDesignBundle] =
    useState<ProjectDesignBundle>({
      projectId,
      uploads: [],
      generatedPreviews: [],
    });
  const [uploadThumbUrls, setUploadThumbUrls] = useState<
    Array<{ id: string; itemType: string; url: string }>
  >([]);
  const [savedUserDesigns, setSavedUserDesigns] = useState<
    Array<{
      project: RecentProjectItem;
      uploadsCount: number;
      previewsCount: number;
      latestPreviewUrl?: string;
    }>
  >([]);
  const [designPreviewModal, setDesignPreviewModal] = useState<{
    url: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const refreshBundles = async () => {
      try {
        const [currentBundle, allBundles] = await Promise.all([
          loadProjectDesignBundle(projectId).catch(() => ({
            projectId,
            uploads: [],
            generatedPreviews: [],
          })),
          loadAllProjectDesignBundles().catch(() => []),
        ]);
        if (cancelled) return;
        setActiveDesignBundle(currentBundle);

        const nextThumbs = currentBundle.uploads.filter(isAiGeneratedAsset).slice(0, 4).map((u) => ({
          id: u.id,
          itemType: u.itemType,
          url: createProjectMaterialPreviewUrl(u),
        }));
        setUploadThumbUrls((prev) => {
          prev.forEach((p) => revokeProjectMaterialPreviewUrl(p.url));
          return nextThumbs;
        });

        const bundleMap = new Map<string, ProjectDesignBundle>();
        allBundles.forEach((b) => bundleMap.set(b.projectId, b));

        const localProjects = getStoredRecentProjects();
        const combined =
          localProjects.length > 0
            ? localProjects
            : await fetchCombinedRecentProjects().catch(() => []);
        if (cancelled) return;

        const mapped = combined
          .filter((p) => p.id !== projectId)
          .map((proj) => {
            const b = bundleMap.get(proj.id);
            return {
              project: proj,
              uploadsCount: b?.uploads.filter(isAiGeneratedAsset).length || 0,
              previewsCount: b?.generatedPreviews.length || 0,
              latestPreviewUrl: b?.generatedPreviews[0]?.imageDataUrl,
            };
          })
          .sort(
            (a, b) =>
              b.previewsCount +
              b.uploadsCount -
              (a.previewsCount + a.uploadsCount),
          )
          .slice(0, 6);
        setSavedUserDesigns(mapped);
      } catch {
        // Ignore transient storage errors
      }
    };

    const handleUpdated = () => {
      void refreshBundles();
    };
    window.addEventListener(PROJECT_MATERIALS_UPDATED_EVENT, handleUpdated);
    window.addEventListener("rs_projects_updated", handleUpdated);
    void refreshBundles();

    return () => {
      cancelled = true;
      window.removeEventListener(
        PROJECT_MATERIALS_UPDATED_EVENT,
        handleUpdated,
      );
      window.removeEventListener("rs_projects_updated", handleUpdated);
    };
  }, [projectId]);

  useEffect(() => {
    return () => {
      uploadThumbUrls.forEach((t) => revokeProjectMaterialPreviewUrl(t.url));
    };
  }, [uploadThumbUrls]);

  // Cabinet tab switcher ("wall" | "base" | "tall" | "island") - defaults to "base"
  const [cabinetTab, setCabinetTab] = useState<"wall" | "base" | "tall" | "island">(
    "base",
  );

  // Subcategory filters for individual tabs
  const [baseSubcat, setBaseSubcat] = useState<string>("all");
  const [wallSubcat, setWallSubcat] = useState<string>("all");
  const [tallSubcat, setTallSubcat] = useState<string>("all");
  const [chimneySubcat, setChimneySubcat] = useState<string>("all");
  const [applianceSubcat, setApplianceSubcat] = useState<string>("all");
  const [sinkSubcat, setSinkSubcat] = useState<string>("all");
  const [furnitureSubcat, setFurnitureSubcat] = useState<string>("all");
  const [bathSubcat, setBathSubcat] = useState<string>("all");
  const [decorSubcat, setDecorSubcat] = useState<string>("all");
  const [allItemCategoryFilter, setAllItemCategoryFilter] = useState<string>("all");

  // Door builder states (defaults to South wall)
  const [selectedDoorWall, setSelectedDoorWall] = useState<
    "north" | "south" | "east" | "west"
  >("south");
  const [selectedDoorStyle, setSelectedDoorStyle] =
    useState<string>("shaker_36");
  const [doorSwingSide, setDoorSwingSide] = useState<"inswing" | "outswing">(
    "inswing",
  );
  const [doorSwingDirection, setDoorSwingDirection] = useState<
    "left" | "right"
  >("right");

  // Window builder states (defaults to North wall, opposite of doors)
  const [selectedWindowWall, setSelectedWindowWall] = useState<
    "north" | "south" | "east" | "west"
  >("north");
  const [selectedWindowStyle, setSelectedWindowStyle] =
    useState<string>("double_hung_36");

  // Architectural Window 4-Pane Icon
  const WindowIcon = ({ className }: { className?: string }) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="12" y1="3" x2="12" y2="21" />
    </svg>
  );

  // Full Rail tabs definition: all categories available across all room types
  const railTabs: Array<{
    id: SidebarRailTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = useMemo(() => {
    if (isBathroom) {
      return [
        { id: "layouts", label: "LAYOUTS", icon: LayoutTemplate },
        { id: "walls", label: "WALLS", icon: Square },
        { id: "all_items", label: "ALL ITEMS", icon: LayoutGrid },
        { id: "custom_uploads", label: "ASSETS", icon: Sparkles },
        { id: "bathroom", label: "BATHROOM", icon: Bath },
        { id: "cabinets", label: "CABINETS", icon: Layers },
        { id: "sinks", label: "SINKS", icon: Droplet },
        { id: "chimneys", label: "CHIMNEYS", icon: Fan },
        { id: "appliances", label: "APPLIANCES", icon: Flame },
        { id: "doors", label: "DOORS", icon: DoorOpen },
        { id: "windows", label: "WINDOWS", icon: WindowIcon },
        { id: "furniture", label: "TABLES & CHAIRS", icon: Armchair },
        { id: "decor", label: "DECOR", icon: Sparkles },
      ];
    }
    return [
      { id: "layouts", label: "LAYOUTS", icon: LayoutTemplate },
      { id: "walls", label: "WALLS", icon: Square },
      { id: "all_items", label: "ALL ITEMS", icon: LayoutGrid },
      { id: "custom_uploads", label: "ASSETS", icon: Sparkles },
      { id: "cabinets", label: "CABINETS", icon: Layers },
      { id: "bathroom", label: "BATHROOM", icon: Bath },
      { id: "sinks", label: "SINKS", icon: Droplet },
      { id: "chimneys", label: "CHIMNEYS", icon: Fan },
      { id: "appliances", label: "APPLIANCES", icon: Flame },
      { id: "doors", label: "DOORS", icon: DoorOpen },
      { id: "windows", label: "WINDOWS", icon: WindowIcon },
      { id: "furniture", label: "TABLES & CHAIRS", icon: Armchair },
      { id: "decor", label: "DECOR", icon: Sparkles },
    ];
  }, [isBathroom]);

  // Title for current drawer
  const getDrawerTitle = (tab: SidebarRailTab): string => {
    switch (tab) {
      case "layouts":
        return isBathroom ? "Bathroom Layouts" : "Kitchen Layouts";
      case "walls":
        return "Walls & Boundaries";
      case "all_items":
        return "All Catalog Items";
      case "cabinets":
        return cabinetTab === "wall"
          ? "Wall Cabinets"
          : cabinetTab === "base"
            ? "Base Cabinets"
            : cabinetTab === "tall"
              ? "Tall Cabinets & Pantries"
              : "Kitchen Islands & Seating";
      case "bathroom":
        return "Bathroom Vanities & Fixtures";
      case "sinks":
        return "Sinks & Plumbing";
      case "chimneys":
        return "Range Hoods & Chimneys";
      case "appliances":
        return "Kitchen Appliances";
      case "doors":
        return "Interior & Exterior Doors";
      case "windows":
        return "Windows";
      case "furniture":
        return "Tables & Chairs";
      case "decor":
        return "Decorations & Accents";
      case "custom_uploads":
        return "Project Assets";
      default:
        return "Catalog";
    }
  };

  // Filter items for current tab - strictly one category per tab
  const tabItems = useMemo(() => {
    return CATALOG_ITEMS.filter((item) => {
      // Search query filter
      if (
        searchQuery &&
        !item.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !item.sku.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !item.description.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }

      const isChimney =
        item.id.includes("hood") ||
        item.name.toLowerCase().includes("hood") ||
        item.name.toLowerCase().includes("chimney") ||
        item.applianceStyle?.startsWith("chimney") ||
        item.renderType === "appliance_hood";

      switch (activeRailTab) {
        case "all_items":
          if (allItemCategoryFilter === "all") return true;
          if (allItemCategoryFilter === "cabinets") return item.category.includes("cabinet");
          if (allItemCategoryFilter === "bathroom") {
            return (
              item.category === "vanity" ||
              item.category === "bath_fixture" ||
              item.id.includes("vanity") ||
              item.id.includes("bath") ||
              item.id.includes("shower") ||
              item.id.includes("tub") ||
              item.id.includes("toilet") ||
              item.renderType === "bath_mirror" ||
              item.renderType === "towel_rack"
            );
          }
          if (allItemCategoryFilter === "sinks") return item.category === "sink_faucet";
          if (allItemCategoryFilter === "chimneys") return isChimney;
          if (allItemCategoryFilter === "appliances") return item.category === "appliance" && !isChimney;
          if (allItemCategoryFilter === "furniture") return item.category === "furniture";
          if (allItemCategoryFilter === "decor") return item.category === "decor";
          if (allItemCategoryFilter === "countertops") return item.category === "countertop";
          return true;

        case "cabinets":
          if (cabinetTab === "wall") {
            if (item.category !== "wall_cabinet") return false;
            if (wallSubcat !== "all") {
              if (
                wallSubcat === "glass" &&
                !item.name.toLowerCase().includes("glass") &&
                !item.name.toLowerCase().includes("prairie")
              )
                return false;
              if (
                wallSubcat === "ceiling" &&
                item.defaultDimensions.height !== 42 &&
                !item.name.toLowerCase().includes("42")
              )
                return false;
              if (
                wallSubcat === "specialty" &&
                !item.name.toLowerCase().includes("wine") &&
                !item.name.toLowerCase().includes("plate") &&
                !item.name.toLowerCase().includes("hood") &&
                !item.name.toLowerCase().includes("mantel")
              )
                return false;
              if (
                wallSubcat === "corner" &&
                !item.name.toLowerCase().includes("corner")
              )
                return false;
              if (
                wallSubcat === "open" &&
                !item.name.toLowerCase().includes("open") &&
                !item.name.toLowerCase().includes("shelf")
              )
                return false;
              if (
                wallSubcat === "standard" &&
                (item.name.toLowerCase().includes("glass") ||
                  item.name.toLowerCase().includes("corner") ||
                  item.name.toLowerCase().includes("open") ||
                  item.name.toLowerCase().includes("wine") ||
                  item.name.toLowerCase().includes("plate") ||
                  item.name.toLowerCase().includes("hood") ||
                  item.name.toLowerCase().includes("mantel") ||
                  item.defaultDimensions.height === 42)
              )
                return false;
            }
            return true;
          }
          if (cabinetTab === "base") {
            if (item.category !== "base_cabinet") return false;
            if (baseSubcat !== "all") {
              if (
                baseSubcat === "2_door" &&
                (!item.name.toLowerCase().includes("door") ||
                  item.name.toLowerCase().includes("drawer"))
              )
                return false;
              if (
                baseSubcat === "drawer" &&
                !item.name.toLowerCase().includes("drawer")
              )
                return false;
              if (
                baseSubcat === "specialty" &&
                !item.name.toLowerCase().includes("trash") &&
                !item.name.toLowerCase().includes("spice") &&
                !item.name.toLowerCase().includes("tray") &&
                !item.name.toLowerCase().includes("microwave")
              )
                return false;
              if (
                baseSubcat === "corner" &&
                !item.name.toLowerCase().includes("corner") &&
                !item.name.toLowerCase().includes("blind")
              )
                return false;
              if (
                baseSubcat === "sink_base" &&
                !item.name.toLowerCase().includes("sink") &&
                !item.name.toLowerCase().includes("apron")
              )
                return false;
            }
            return true;
          }
          if (cabinetTab === "tall") {
            const isPillarItem =
              item.category === "pillar" ||
              item.id.includes("pillar") ||
              item.id.includes("post") ||
              item.id.includes("bumpout") ||
              item.name.toLowerCase().includes("pillar") ||
              item.name.toLowerCase().includes("column") ||
              item.name.toLowerCase().includes("post") ||
              item.name.toLowerCase().includes("chase") ||
              item.name.toLowerCase().includes("bump-out");

            // Pillars belong in Walls & Boundaries, NEVER in Cabinets!
            if (isPillarItem) return false;

            const isTallCabinet =
              item.category === "tall_cabinet" ||
              item.id.includes("pantry") ||
              item.id.includes("linen") ||
              item.id.includes("broom") ||
              item.id.includes("oven") ||
              item.id.includes("fridge") ||
              item.id.includes("surround") ||
              (item.subcategory === "tall" && item.category !== "pillar");

            if (!isTallCabinet) return false;

            if (tallSubcat !== "all") {
              if (
                tallSubcat === "pantry" &&
                (!item.name.toLowerCase().includes("pantry") ||
                  item.name.toLowerCase().includes("oven"))
              )
                return false;
              if (
                tallSubcat === "oven" &&
                !item.name.toLowerCase().includes("oven")
              )
                return false;
              if (
                tallSubcat === "utility" &&
                !item.name.toLowerCase().includes("linen") &&
                !item.name.toLowerCase().includes("utility") &&
                !item.name.toLowerCase().includes("broom") &&
                !item.name.toLowerCase().includes("fridge") &&
                !item.name.toLowerCase().includes("surround")
              )
                return false;
            }
            return true;
          }
          if (cabinetTab === "island") {
            return (
              item.category === "island_cabinet" ||
              item.id.includes("island") ||
              item.subcategory === "island" ||
              item.name.toLowerCase().includes("island")
            );
          }
          return false;

        case "bathroom": {
          const isBath =
            item.category === "vanity" ||
            item.category === "bath_fixture" ||
            item.id.includes("vanity") ||
            item.id.includes("bath") ||
            item.id.includes("shower") ||
            item.id.includes("tub") ||
            item.id.includes("toilet") ||
            item.id.includes("linen") ||
            item.renderType === "bath_mirror";
          if (!isBath) return false;

          if (bathSubcat === "vanities") {
            return (
              item.category === "vanity" ||
              item.id.includes("vanity-single") ||
              item.id.includes("vanity-double")
            );
          }
          if (bathSubcat === "tubs_showers") {
            return (
              item.id.includes("tub") ||
              item.id.includes("shower") ||
              item.renderType === "bathtub_freestanding" ||
              item.renderType === "bathtub_alcove" ||
              item.renderType === "shower_glass"
            );
          }
          if (bathSubcat === "toilets") {
            return (
              item.id.includes("toilet") ||
              item.renderType === "toilet_elongated"
            );
          }
          if (bathSubcat === "storage") {
            return (
              item.id.includes("linen") ||
              item.id.includes("mirror") ||
              item.id.includes("towel") ||
              item.renderType === "bath_mirror" ||
              item.renderType === "towel_rack"
            );
          }
          return true;
        }
        case "sinks":
          if (item.category !== "sink_faucet") return false;
          if (sinkSubcat !== "all") {
            if (
              sinkSubcat === "undermount" &&
              !item.name.toLowerCase().includes("undermount")
            )
              return false;
            if (
              sinkSubcat === "farmhouse" &&
              !item.name.toLowerCase().includes("apron") &&
              !item.name.toLowerCase().includes("farmhouse")
            )
              return false;
            if (
              sinkSubcat === "prep" &&
              !item.name.toLowerCase().includes("prep") &&
              !item.name.toLowerCase().includes("bar")
            )
              return false;
          }
          return true;

        case "chimneys":
          if (!isChimney) return false;
          if (chimneySubcat !== "all") {
            const cid = item.id.toLowerCase();
            const cName = item.name.toLowerCase();
            if (
              chimneySubcat === "pyramid" &&
              cid !== "appliance-hood-36"
            )
              return false;
            if (
              chimneySubcat === "wood" &&
              !cid.includes("wood") &&
              !cid.includes("mantel") &&
              !cName.includes("wood")
            )
              return false;
            if (chimneySubcat === "pro" && cid !== "appliance-hood-pro-48")
              return false;
          }
          return true;

        case "appliances":
          if (isChimney) return false; // Strictly isolated into Chimneys tab
          if (item.category !== "appliance") return false;
          if (applianceSubcat !== "all") {
            if (
              applianceSubcat === "fridge" &&
              !item.name.toLowerCase().includes("refrigerator") &&
              !item.name.toLowerCase().includes("fridge")
            )
              return false;
            if (
              applianceSubcat === "range" &&
              !item.name.toLowerCase().includes("range") &&
              !item.name.toLowerCase().includes("stove")
            )
              return false;
            if (
              applianceSubcat === "cooktop" &&
              !item.name.toLowerCase().includes("cooktop")
            )
              return false;
            if (
              applianceSubcat === "dishwasher" &&
              !item.name.toLowerCase().includes("dishwasher")
            )
              return false;
            if (
              applianceSubcat === "microwave" &&
              !item.name.toLowerCase().includes("microwave")
            )
              return false;
          }
          return true;

        case "furniture":
          if (item.category !== "furniture") return false;
          // Only show unified attached American dining sets per user's strict requirement!
          if (item.subcategory === "chair" || (item.subcategory === "table" && !item.id.includes("set"))) {
            return false;
          }
          if (furnitureSubcat === "rect") {
            return item.id.includes("rect") || item.id.includes("farm") || item.id.includes("oval") || item.id.includes("walnut") || item.id.includes("live");
          }
          if (furnitureSubcat === "round") {
            return item.id.includes("round") || item.id.includes("bistro");
          }
          if (furnitureSubcat === "island") {
            return item.id.includes("counter") || item.id.includes("island");
          }
          return true;

        case "decor": {
          if (item.category !== "decor") return false;
          if (decorSubcat === "plants") {
            return (
              item.renderType === "decor_plant" ||
              item.renderType === "decor_herbs" ||
              item.id.includes("plant") ||
              item.id.includes("fig") ||
              item.id.includes("monstera") ||
              item.id.includes("snake") ||
              item.id.includes("bonsai") ||
              item.id.includes("paradise") ||
              item.id.includes("herb")
            );
          }
          if (decorSubcat === "vases") {
            return (
              item.renderType === "decor_vase" ||
              item.renderType === "decor_fruit_bowl" ||
              item.renderType === "decor_board" ||
              item.renderType === "decor_candles" ||
              item.renderType === "decor_cookware" ||
              item.renderType === "decor_spice_carousel" ||
              item.id.includes("vase") ||
              item.id.includes("flowers") ||
              item.id.includes("bowl") ||
              item.id.includes("board") ||
              item.id.includes("candle") ||
              item.id.includes("cookware") ||
              item.id.includes("spice")
            );
          }
          if (decorSubcat === "art") {
            return (
              item.renderType === "decor_wall_art" ||
              item.renderType === "decor_wall_shelf" ||
              item.renderType === "bath_mirror" ||
              item.id.includes("art") ||
              item.id.includes("shelf") ||
              item.id.includes("mirror")
            );
          }
          return true;
        }

        default:
          return false;
      }
    });
  }, [
    activeRailTab,
    cabinetTab,
    baseSubcat,
    wallSubcat,
    tallSubcat,
    chimneySubcat,
    applianceSubcat,
    sinkSubcat,
    furnitureSubcat,
    bathSubcat,
    decorSubcat,
    searchQuery,
  ]);

  // Calculate non-overlapping offset along wall so windows/doors never stack on top of each other
  const getSmartOpeningOffset = (
    wall: "north" | "south" | "east" | "west",
    openingWidth: number
  ): number => {
    const wallLen =
      wall === "north" || wall === "south"
        ? dimensions.widthInches || 168
        : dimensions.lengthInches || 144;

    const currentOnWall = openings
      .filter((op) => op.wall === wall)
      .map((op) => {
        const off =
          typeof op.offsetInches === "number"
            ? op.offsetInches
            : ((op as any).offset ?? 24);
        const w = op.widthInches ?? (op as any).width ?? 36;
        return { start: off, end: off + w };
      })
      .sort((a, b) => a.start - b.start);

    if (currentOnWall.length === 0) {
      // Center comfortably on the wall
      return Math.max(18, Math.round((wallLen - openingWidth) / 2));
    }

    // Try finding an open gap with 16" clear margin
    let candidate = 18;
    for (const existing of currentOnWall) {
      if (candidate + openingWidth + 16 <= existing.start) {
        return candidate;
      }
      candidate = Math.max(candidate, existing.end + 18);
    }

    if (candidate + openingWidth <= wallLen - 12) {
      return candidate;
    }

    return Math.max(18, Math.min(candidate, wallLen - openingWidth - 12));
  };

  // Handle adding door
  const handleAddDoor = (preset?: (typeof PRESET_DOOR_MODELS)[number]) => {
    if (!onAddOpening) return;
    const activePreset =
      preset ||
      PRESET_DOOR_MODELS.find((d) => d.id === selectedDoorStyle) ||
      PRESET_DOOR_MODELS[0];
    const doorW = activePreset ? activePreset.width : 36;
    const doorH = activePreset ? activePreset.height : 84;

    let doorColor = "#FFFFFF";
    let doorFrame = "#FFFFFF";
    if (activePreset.style === "modern_slat") {
      doorColor = "#C89D66";
      doorFrame = "#B48148";
    } else if (
      activePreset.style === "barn_door" ||
      activePreset.style === "barn_kbrace" ||
      activePreset.style === "double_barn"
    ) {
      doorColor = "#D4A373";
      doorFrame = "#8B5A2B";
    } else if (
      activePreset.style === "craftsman_3panel" ||
      activePreset.style === "craftsman_dentil"
    ) {
      doorColor = "#EDE3D2";
      doorFrame = "#8B5A2B";
    } else if (activePreset.style === "plantation_pantry") {
      doorColor = "#FAF5EE";
      doorFrame = "#E2E8F0";
    } else if (activePreset.style === "glass_pivot") {
      doorColor = "#18181B";
      doorFrame = "#18181B";
    } else if (activePreset.style === "patio_slider") {
      doorColor = "#334155";
      doorFrame = "#1E293B";
    } else if (activePreset.style === "arch_door") {
      doorColor = "#FAF5EE";
      doorFrame = "#C49A6C";
    } else if (
      activePreset.style === "six_panel" ||
      activePreset.style === "dutch_door" ||
      activePreset.style === "pocket_door" ||
      activePreset.style === "prairie_single" ||
      activePreset.style === "farmhouse_5panel" ||
      activePreset.style === "shaker_2panel"
    ) {
      doorColor = "#F8FAFC";
      doorFrame = "#FFFFFF";
    }

    const targetWall = selectedDoorWall;
    const computedOffset = getSmartOpeningOffset(targetWall, doorW);

    const newDoor: WallOpening = {
      id: `door-${Date.now()}`,
      name: activePreset ? activePreset.name : "Single Interior Door",
      type:
        activePreset.style === "french" ||
        activePreset.style === "double_barn" ||
        activePreset.style === "plantation_pantry"
          ? "double_door"
          : activePreset.style === "patio_slider" ||
              activePreset.style === "barn_door" ||
              activePreset.style === "barn_kbrace" ||
              activePreset.style === "pocket_door"
            ? "sliding_door"
            : "door",
      style: activePreset.style,
      wall: targetWall,
      offsetInches: computedOffset,
      widthInches: doorW,
      heightInches: doorH,
      swingSide: doorSwingSide,
      swingDirection: doorSwingDirection,
      color: doorColor,
      frameColor: doorFrame,
    };
    onAddOpening(newDoor);
    toast.success(
      `Placed ${newDoor.name} on ${targetWall.toUpperCase()} wall`,
    );
  };

  // Handle adding window
  const handleAddWindow = (overrideWin?: (typeof PRESET_WINDOW_MODELS)[number]) => {
    if (!onAddOpening) return;
    const activeWin =
      overrideWin ||
      PRESET_WINDOW_MODELS.find((w) => w.id === selectedWindowStyle) ||
      PRESET_WINDOW_MODELS[0];
    const winW = activeWin ? activeWin.width : 36;
    const winH = activeWin ? activeWin.height : 48;
    const winSill = activeWin ? activeWin.sillHeight : 36;
    let winColor = "#FFFFFF";
    let winFrame = "#FFFFFF";
    if (activeWin.style === "crittall_black") {
      winColor = "#18181B";
      winFrame = "#18181B";
    } else if (activeWin.style === "bay_window") {
      winColor = "#FFFFFF";
      winFrame = "#D4A373";
    }

    const targetWall = selectedWindowWall;
    const computedOffset = getSmartOpeningOffset(targetWall, winW);

    const newWin: WallOpening = {
      id: `win-${Date.now()}`,
      name: activeWin ? activeWin.name : "Picture Window",
      type: "window",
      style: activeWin.style,
      wall: targetWall,
      offsetInches: computedOffset,
      widthInches: winW,
      heightInches: winH,
      sillHeightInches: winSill,
      color: winColor,
      frameColor: winFrame,
    };
    onAddOpening(newWin);
    toast.success(`Placed ${newWin.name} on ${targetWall.toUpperCase()} wall`);
  };

  const handleApplyCustomUpload = (upload: {
    id: string;
    itemType: string;
    typeKey: string;
    notes: string;
    file?: File;
    imageUrl?: string;
    imageStoragePath?: string;
    objectSpec?: ParametricObjectSpec;
  }): boolean | void | Promise<boolean> => {
    if (upload.objectSpec) {
      const objectSpec = upload.objectSpec;
      if (!getLatestProject?.() || !onAddDesignObjects) {
        toast.error("Placing 3D models is unavailable here.");
        return false;
      }
      // Paintings show the saved picture itself, not a stand-in pattern.
      return withArtImage(objectSpec, upload.file || upload.imageUrl).then((spec) => {
        const live = getLatestProject?.();
        if (!live) return false;
        const placed = createPlacedSpecObject(spec, {
          dimensions: live.dimensions,
          objects: live.objects || [],
          openings: live.openings || [],
        });
        if (!placed.ok) {
          toast.error(placed.reason);
          return false;
        }
        onAddDesignObjects([placed.object]);
        if (designMode === "2d") onSelectDesignMode?.("split");
        toast.success(`Placed "${placed.object.name}" ${placed.where}`);
        return true;
      });
    }
    if (!onUpdateMaterials || !materials) return false;
    const norm = upload.itemType.trim().toLowerCase();
    const label = upload.notes ? upload.notes.slice(0, 48) : upload.itemType;
    const archKind = architecturalKindForItemType(upload.itemType);

    if (archKind) {
      // Ceilings, doors, windows and cabinets are built as real 3D geometry from their spec;
      // older assets have the spec read from the image first.
      const live = getLatestProject?.();
      if (!live) {
        toast.error("The project is not loaded yet.");
        return false;
      }
      const room = {
        width: live.dimensions.widthInches,
        length: live.dimensions.lengthInches,
        height: live.dimensions.heightInches,
      };
      return (async () => {
        const toastId = toast.loading(`Building the 3D ${archKind} from "${label}"...`);
        const resolved = await resolveArchitecturalSpecForUpload(projectId, upload.id, archKind, room);
        if (!resolved.ok) {
          toast.error(`"${label}" was not applied: ${resolved.error}`, { id: toastId });
          return false;
        }
        const latest = getLatestProject?.() ?? live;
        const plan = planArchitecturalApply(resolved, {
          uploadId: upload.id,
          label,
          project: latest,
        });
        if (!plan.ok) {
          toast.error(plan.reason, { id: toastId });
          return false;
        }
        if (plan.action === "set_ceiling") {
          onUpdateMaterials({ ceiling: plan.ceiling });
        } else if (plan.action === "add_object") {
          if (!onAddDesignObjects) {
            toast.error("Adding objects is unavailable here.", { id: toastId });
            return false;
          }
          onAddDesignObjects([plan.object]);
        } else if (plan.action === "add_opening") {
          if (!onAddOpening) {
            toast.error(`Adding ${archKind}s is unavailable here.`, { id: toastId });
            return false;
          }
          onAddOpening(plan.opening);
        } else {
          if (!onUpdateOpening) {
            toast.error(`Updating ${archKind}s is unavailable here.`, { id: toastId });
            return false;
          }
          onUpdateOpening(plan.opening);
        }
        if (plan.action !== "set_ceiling" && designMode === "2d") onSelectDesignMode?.("split");
        toast.success(plan.message, { id: toastId });
        return true;
      })();
    } else if (norm === "flooring" || norm === "tile") {
      onUpdateMaterials({
        flooring: {
          ...materials.flooring,
          id: `custom-floor-${upload.id}`,
          name: label,
          customUploadId: upload.id,
        },
      });
    } else if (norm === "wall finish" || norm === "wall") {
      onUpdateMaterials({
        wallPaint: {
          ...materials.wallPaint,
          id: `custom-wall-${upload.id}`,
          name: label,
          accentWall: "all",
          customUploadId: upload.id,
        },
      });
    } else if (norm === "backsplash") {
      onUpdateMaterials({
        backsplash: {
          ...materials.backsplash,
          id: `custom-bs-${upload.id}`,
          name: label,
          customUploadId: upload.id,
        },
      });
    } else if (norm === "countertop") {
      onUpdateMaterials({
        countertop: {
          ...materials.countertop,
          id: `custom-top-${upload.id}`,
          name: label,
          customUploadId: upload.id,
        },
      });
    } else {
      toast.error(
        `"${label}" has no 3D model. Ask RS Remodeling AI to generate it again to get a placeable model.`,
      );
      return false;
    }
    toast.success(`Applied ${label}`);
    return true;
  };

  return (
    <div
      onMouseLeave={handleMouseLeave}
      className="relative flex h-full select-none"
    >
      {/* =========================================================================
          TIER 1: LEFT VERTICAL RAIL (Brand Deep Navy Ribbon with Clean Uppercase Icons)
          ========================================================================= */}
      <nav
        aria-label="Studio Rail"
        className="w-[74px] min-w-[74px] h-full bg-[#002f5e] border-r border-[#001e3d] flex flex-col items-center py-2 z-20 overflow-y-auto no-scrollbar rounded-l-lg shadow-lg"
      >
        {onRequestCloseMobileMenu && (
          <button
            type="button"
            onClick={() => {
              setIsHoveredOpen(false);
              onRequestCloseMobileMenu();
            }}
            aria-label="Close design tools menu"
            title="Close menu"
            className="md:hidden mb-1.5 w-9 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <div className="w-full flex flex-col space-y-1">
          {railTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = isHoveredOpen && activeRailTab === tab.id;
            const customBadgeCount =
              tab.id === "custom_uploads"
                ? activeDesignBundle.uploads.filter(isAiGeneratedAsset).length
                : 0;

            return (
              <button
                key={tab.id}
                onMouseEnter={() => handleMouseEnterTab(tab.id)}
                onClick={() => {
                  setActiveRailTab(tab.id);
                  setIsHoveredOpen(true);
                  setSearchQuery("");
                }}
                className={`w-full py-2 px-1 flex flex-col items-center justify-center text-center transition-all cursor-pointer relative group ${
                  isActive
                    ? "bg-[#003f7d] text-white font-bold shadow-inner"
                    : "text-slate-200 hover:text-white hover:bg-[#003f7d]/60"
                }`}
                title={tab.label}
              >
                {isActive && (
                  <span className="absolute left-0 top-0 bottom-0 w-1 bg-white" />
                )}
                {customBadgeCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-400 text-[#001e3d] text-[9px] font-extrabold flex items-center justify-center shadow-xs">
                    {customBadgeCount}
                  </span>
                )}
                <div
                  className={`p-1 rounded-md mb-0.5 transition-transform group-hover:scale-105 ${
                    isActive ? "text-white" : "text-slate-300"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 stroke-[1.8]" />
                </div>
                <span className="text-[8.5px] font-bold tracking-tight uppercase leading-tight line-clamp-1">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* =========================================================================
          TIER 2: RIGHT DRAWER PANEL (Floating on top of canvas, auto closes on unhover)
          ========================================================================= */}
      {isHoveredOpen && (
        <div
          onMouseEnter={handleMouseEnterDrawer}
          onMouseLeave={handleMouseLeave}
          className={`absolute left-[74px] top-0 bottom-0 ${
            activeRailTab === "layouts"
              ? "w-[calc(100vw-88px)] max-w-[360px] md:w-96 md:min-w-[24rem] md:max-w-none"
              : "w-[calc(100vw-88px)] max-w-[336px] md:w-84 md:min-w-84 md:max-w-none"
          } flex flex-col bg-white border-r border-slate-300 shadow-2xl z-40 rounded-r-lg overflow-hidden animate-in fade-in slide-in-from-left-2 duration-150`}
        >
          {/* Header: Page Title */}
          <div className="h-12 px-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                {getDrawerTitle(activeRailTab)}
              </h2>
            </div>
            <button
              onClick={() => setIsHoveredOpen(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
              title="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Drawer Body Content */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 space-y-4 overscroll-contain">
            {activeRailTab === "custom_uploads" ? (
              <CustomMaterialUploads
                key={`${projectId}-manage-uploads`}
                projectId={projectId}
                projectName={projectName}
                roomType={roomType}
                catalogCategory={activeRailTab}
                designMode={designMode}
                captureSceneImage={captureSceneImage}
                displayMode="manage"
                onApplyUpload={handleApplyCustomUpload}
                onEditInChat={(payload) => {
                  setIsHoveredOpen(false);
                  onEditUploadInChat?.(payload);
                }}
              />
            ) : (
              <CustomMaterialUploads
                key={`${projectId}-${activeRailTab}-matches`}
                projectId={projectId}
                projectName={projectName}
                roomType={roomType}
                catalogCategory={activeRailTab}
                subCategory={
                  activeRailTab === "cabinets"
                    ? cabinetTab
                    : activeRailTab === "all_items" &&
                        allItemCategoryFilter !== "all"
                      ? allItemCategoryFilter
                      : undefined
                }
                designMode={designMode}
                captureSceneImage={captureSceneImage}
                displayMode="matches"
                onApplyUpload={handleApplyCustomUpload}
                onEditInChat={(payload) => {
                  setIsHoveredOpen(false);
                  onEditUploadInChat?.(payload);
                }}
              />
            )}
            {/* =====================================================================
                DRAWER 0: ALL CATALOG ITEMS (FULL CATALOG ACCESS)
                ===================================================================== */}
            {activeRailTab === "all_items" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search all items..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Filter Pills */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All Items" },
                    { id: "countertops", label: "Countertops" },
                    { id: "cabinets", label: "Cabinets" },
                    { id: "bathroom", label: "Bathroom" },
                    { id: "sinks", label: "Sinks" },
                    { id: "appliances", label: "Appliances" },
                    { id: "chimneys", label: "Chimneys" },
                    { id: "furniture", label: "Furniture" },
                    { id: "decor", label: "Decor" },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setAllItemCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        allItemCategoryFilter === cat.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Item count badge */}
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium px-0.5">
                  <span>Showing {tabItems.length} items</span>
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="text-[#003f7d] hover:underline text-[10px]"
                    >
                      Clear search
                    </button>
                  )}
                </div>

                {/* Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name}`);
                      }}
                      className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-lg flex flex-col justify-between transition-all cursor-pointer group active:cursor-grabbing"
                    >
                      <div className="w-full mb-1.5">
                        <CatalogItemVisualPreview item={item} />
                      </div>
                      <div>
                        <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <span className="text-[9px] text-slate-500 font-mono block mt-0.5">
                          {item.defaultDimensions.width}"W × {item.defaultDimensions.depth}"D
                        </span>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                          <span className="font-mono font-semibold">
                            ${item.price}
                          </span>
                          <span className="text-[9px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No items match your filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 1: KITCHEN & BATHROOM LAYOUTS (DEDICATED LAYOUTS TAB)
                ===================================================================== */}
            {activeRailTab === "layouts" && (
              <div className="space-y-4">
                {/* YOUR DESIGN (Uploaded Materials & AI Previews) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#003f7d] block">
                        Your Design
                      </span>
                      <h4 className="truncate text-xs font-bold text-slate-900">
                        {projectName}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveRailTab("custom_uploads")}
                      className="shrink-0 rounded-lg bg-[#003f7d] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#002f5e] cursor-pointer"
                    >
                      Assets
                    </button>
                  </div>

                  {uploadThumbUrls.length > 0 && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {uploadThumbUrls.map((thumb) => (
                        <button
                          key={thumb.id}
                          type="button"
                          onClick={() => setActiveRailTab("custom_uploads")}
                          className="overflow-hidden rounded-lg border border-slate-200 bg-white hover:border-[#003f7d] cursor-pointer"
                          title={thumb.itemType}
                        >
                          <img
                            src={thumb.url}
                            alt={thumb.itemType}
                            className="h-11 w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {activeDesignBundle.generatedPreviews.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {activeDesignBundle.generatedPreviews
                        .slice(0, 2)
                        .map((preview) => (
                          <button
                            key={preview.id}
                            type="button"
                            onClick={() =>
                              setDesignPreviewModal({
                                url: preview.imageDataUrl,
                                title: `${projectName} · AI Design Preview`,
                              })
                            }
                            className="overflow-hidden rounded-lg border border-slate-200 bg-white hover:border-[#003f7d] cursor-pointer"
                            title="View AI design preview"
                          >
                            <img
                              src={preview.imageDataUrl}
                              alt="Generated AI preview"
                              className="h-16 w-full object-cover"
                            />
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* SAVED USER DESIGNS (Loadable from sidebar) */}
                {savedUserDesigns.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-bold text-slate-800 tracking-wider uppercase flex items-center gap-1.5">
                        <FolderOpen className="h-3.5 w-3.5 text-[#003f7d]" />
                        <span>YOUR SAVED DESIGNS</span>
                      </h3>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {savedUserDesigns.length} saved
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {savedUserDesigns.map(
                        ({
                          project: savedProj,
                          uploadsCount,
                          previewsCount,
                          latestPreviewUrl,
                        }) => (
                          <button
                            key={savedProj.id}
                            type="button"
                            onClick={() => {
                              if (onLoadRecentProject) {
                                onLoadRecentProject(savedProj.id);
                                toast.success(`Loaded design: ${savedProj.title}`);
                              }
                            }}
                            className="w-full flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2 text-left hover:border-[#003f7d] hover:bg-blue-50/20 transition-all cursor-pointer group"
                          >
                            {latestPreviewUrl ? (
                              <img
                                src={latestPreviewUrl}
                                alt={savedProj.title}
                                className="h-10 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="h-10 w-12 shrink-0 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-[#003f7d]">
                                {savedProj.category === "Bathroom" ? (
                                  <Bath className="h-4 w-4" />
                                ) : (
                                  <CookingPot className="h-4 w-4" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate text-[11px] font-bold text-slate-900 group-hover:text-[#003f7d]">
                                  {savedProj.title}
                                </span>
                                <span className="shrink-0 text-[9px] text-slate-400">
                                  {savedProj.updatedAt}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9.5px] text-slate-500">
                                <span>{savedProj.dimensions.split("•")[0].trim()}</span>
                                {uploadsCount > 0 && (
                                  <span className="rounded bg-blue-50 px-1 py-0.2 font-semibold text-[#003f7d]">
                                    {uploadsCount} asset{uploadsCount > 1 ? "s" : ""}
                                  </span>
                                )}
                                {previewsCount > 0 && (
                                  <span className="rounded bg-indigo-50 px-1 py-0.2 font-semibold text-indigo-700">
                                    {previewsCount} AI
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                )}

                {/* Header controls: switcher for 3 in a row vs 2 in a row */}
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                  <span className="text-[10px] text-slate-500 font-medium">
                    Verified Architectural Blueprints
                  </span>
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded">
                    <button
                      type="button"
                      onClick={() => setTemplateCols(3)}
                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors cursor-pointer ${
                        templateCols === 3
                          ? "bg-white text-[#003f7d] shadow-2xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                      title="Show 3 layouts in a row"
                    >
                      3 in Row
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplateCols(2)}
                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors cursor-pointer ${
                        templateCols === 2
                          ? "bg-white text-[#003f7d] shadow-2xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                      title="Show 2 layouts in a row"
                    >
                      2 in Row
                    </button>
                  </div>
                </div>

                {/* SECTION 1: KITCHEN LAYOUTS (Only for kitchen rooms) */}
                {!isBathroom && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-[11px] font-bold text-slate-800 tracking-wider uppercase flex items-center gap-1.5">
                        <CookingPot className="h-3.5 w-3.5 text-amber-600" />
                        <span>KITCHEN LAYOUTS</span>
                      </h3>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {kitchenTemplates.length} layouts
                      </span>
                    </div>

                    <div
                      className={`grid ${templateCols === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"} gap-2`}
                    >
                      {kitchenTemplates.map((tmpl) => {
                        const widthFt = Math.round(
                          tmpl.dimensions.widthInches / 12,
                        );
                        const lengthFt = Math.round(
                          tmpl.dimensions.lengthInches / 12,
                        );
                        const isSelected = selectedTemplateId === tmpl.id;
                        const shortName =
                          tmpl.id === "kitchen-l-island"
                            ? "L + ISLAND"
                            : tmpl.id === "kitchen-u-shape-chef"
                              ? "CHEF'S U"
                              : tmpl.id === "kitchen-single-dining"
                                ? "DINING SUITE"
                                : tmpl.name.toUpperCase();

                        return (
                          <button
                            key={tmpl.id}
                            type="button"
                            onClick={() => {
                              setSelectedTemplateId(tmpl.id);
                              if (onApplyTemplate) {
                                onApplyTemplate(tmpl);
                                toast.success(`Loaded kitchen: ${tmpl.name}`);
                              }
                            }}
                            className={`p-2 bg-white border rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col items-center justify-between cursor-pointer group ${
                              templateCols === 3
                                ? "min-h-[96px]"
                                : "min-h-[112px]"
                            } ${
                              isSelected
                                ? "border-[#003f7d] ring-2 ring-[#003f7d]/20 bg-blue-50/30"
                                : "border-slate-200"
                            }`}
                            title={`${tmpl.name} (${widthFt}' × ${lengthFt}')`}
                          >
                            <div
                              className={`w-full ${templateCols === 3 ? "h-11" : "h-14"} flex items-center justify-center mb-1`}
                            >
                              {renderTemplate2DStructure(tmpl.id)}
                            </div>
                            <div className="w-full flex flex-col items-center justify-center text-center">
                              <span className="text-[9px] font-bold text-slate-800 tracking-wider uppercase text-center group-hover:text-[#003f7d] line-clamp-1">
                                {shortName}
                              </span>
                              <span className="text-[8px] text-slate-500 font-mono mt-0.5">
                                {widthFt}' × {lengthFt}'
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SECTION 2: BATHROOM LAYOUTS (Only for bathroom rooms) */}
                {isBathroom && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-[11px] font-bold text-slate-800 tracking-wider uppercase flex items-center gap-1.5">
                        <Bath className="h-3.5 w-3.5 text-teal-600" />
                        <span>BATHROOM LAYOUTS</span>
                      </h3>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {bathroomTemplates.length} layouts
                      </span>
                    </div>

                    <div
                      className={`grid ${templateCols === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"} gap-2`}
                    >
                      {bathroomTemplates.map((tmpl) => {
                        const widthFt = Math.round(
                          tmpl.dimensions.widthInches / 12,
                        );
                        const lengthFt = Math.round(
                          tmpl.dimensions.lengthInches / 12,
                        );
                        const isSelected = selectedTemplateId === tmpl.id;
                        const shortName =
                          tmpl.id === "bath-master-suite"
                            ? "MASTER BATH"
                            : tmpl.id === "bath-guest-full"
                              ? "GUEST BATH"
                              : tmpl.id === "bath-powder-room"
                                ? "POWDER ROOM"
                                : tmpl.name.toUpperCase();

                        return (
                          <button
                            key={tmpl.id}
                            type="button"
                            onClick={() => {
                              setSelectedTemplateId(tmpl.id);
                              if (onApplyTemplate) {
                                onApplyTemplate(tmpl);
                                toast.success(`Loaded bathroom: ${tmpl.name}`);
                              }
                            }}
                            className={`p-2 bg-white border rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col items-center justify-between cursor-pointer group ${
                              templateCols === 3
                                ? "min-h-[96px]"
                                : "min-h-[112px]"
                            } ${
                              isSelected
                                ? "border-[#003f7d] ring-2 ring-[#003f7d]/20 bg-blue-50/30"
                                : "border-slate-200"
                            }`}
                            title={`${tmpl.name} (${widthFt}' × ${lengthFt}')`}
                          >
                            <div
                              className={`w-full ${templateCols === 3 ? "h-11" : "h-14"} flex items-center justify-center mb-1`}
                            >
                              {renderTemplate2DStructure(tmpl.id)}
                            </div>
                            <div className="w-full flex flex-col items-center justify-center text-center">
                              <span className="text-[9px] font-bold text-slate-800 tracking-wider uppercase text-center group-hover:text-[#003f7d] line-clamp-1">
                                {shortName}
                              </span>
                              <span className="text-[8px] text-slate-500 font-mono mt-0.5">
                                {widthFt}' × {lengthFt}'
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =====================================================================
                DRAWER 2: WALLS & BOUNDARIES (STRICTLY WALLS ONLY - NO LAYOUTS, NO FINISHES)
                ===================================================================== */}
            {activeRailTab === "walls" && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* SECTION 1: PERIMETER ENCLOSURE */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-bold text-slate-800 tracking-wider uppercase">
                      WALLS & BOUNDARIES
                    </h3>
                    <span className="text-[10px] text-slate-500 font-medium">
                      Perimeter & partitions
                    </span>
                  </div>

                  {/* Option to add / enclose all four walls at once */}
                  <button
                    type="button"
                    onClick={() => {
                      if (onSetAllWalls) {
                        onSetAllWalls(true);
                      }
                    }}
                    className="w-full p-2.5 mb-2.5 bg-blue-50/80 border border-blue-200/90 rounded-xl hover:border-[#003f7d] hover:bg-blue-100/60 hover:shadow-xs transition-all flex items-center justify-between cursor-pointer group text-left"
                    title="Activate all 4 perimeter boundary walls at once"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#002f5e] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                        <Square className="h-4 w-4 stroke-[2.2]" />
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors leading-tight">
                          Add All 4 Walls
                        </div>
                        <div className="text-[9.5px] text-slate-500 leading-tight mt-0.5">
                          Enclose full room perimeter at once
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#003f7d] bg-white border border-blue-100 px-2 py-0.5 rounded-md shadow-2xs shrink-0">
                      Enclose
                    </span>
                  </button>

                  {/* Individual Perimeter Wall Toggles */}
                  <div className="mb-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Toggle Active Perimeter Walls
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {(["north", "south", "east", "west"] as const).map(
                        (w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => {
                              if (onToggleWall) onToggleWall(w);
                            }}
                            className="py-1.5 px-1 bg-white border border-slate-200 rounded-md text-[10px] font-bold uppercase text-slate-700 hover:border-[#003f7d] hover:text-[#003f7d] transition-all cursor-pointer text-center"
                          >
                            {w}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {/* SECTION 2: ARCHITECTURAL PARTITION WALLS */}
                  <div className="grid grid-cols-2 gap-2">
                    {/* SOLID WALL 96" (8 FT) */}
                    <button
                      onClick={() => {
                        onAddObject({
                          id: `wall-solid-${Date.now()}`,
                          name: 'Solid Wall 96"',
                          category: "wall",
                          renderType: "cabinet_base",
                          price: 320,
                          laborHours: 2.5,
                          sku: "WL-96",
                          description:
                            "Architectural 8ft interior partition wall with drywall finish",
                          iconName: "square",
                          defaultDimensions: {
                            width: 96,
                            height: 108,
                            depth: 4.5,
                          },
                        });
                      }}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col items-center justify-center cursor-pointer group text-left"
                    >
                      <div className="w-full h-10 flex items-center justify-center mb-1 bg-slate-50 rounded border border-slate-100 group-hover:bg-[#f0f7ff]">
                        <div className="w-16 h-2 bg-slate-800 rounded-xs group-hover:bg-[#003f7d] transition-colors" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-800 tracking-wide uppercase group-hover:text-[#003f7d]">
                        SOLID WALL 96"
                      </span>
                      <span className="text-[9px] text-slate-500">
                        8ft • 4.5" thick
                      </span>
                    </button>

                    {/* SOLID WALL 60" (5 FT) */}
                    <button
                      onClick={() => {
                        onAddObject({
                          id: `wall-solid-${Date.now()}`,
                          name: 'Solid Wall 60"',
                          category: "wall",
                          renderType: "cabinet_base",
                          price: 240,
                          laborHours: 2.0,
                          sku: "WL-60",
                          description:
                            "Architectural 5ft interior partition wall",
                          iconName: "square",
                          defaultDimensions: {
                            width: 60,
                            height: 108,
                            depth: 4.5,
                          },
                        });
                      }}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col items-center justify-center cursor-pointer group text-left"
                    >
                      <div className="w-full h-10 flex items-center justify-center mb-1 bg-slate-50 rounded border border-slate-100 group-hover:bg-[#f0f7ff]">
                        <div className="w-12 h-2 bg-slate-800 rounded-xs group-hover:bg-[#003f7d] transition-colors" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-800 tracking-wide uppercase group-hover:text-[#003f7d]">
                        SOLID WALL 60"
                      </span>
                      <span className="text-[9px] text-slate-500">
                        5ft • 4.5" thick
                      </span>
                    </button>

                    {/* PONY / HALF WALL */}
                    <button
                      onClick={() => {
                        onAddObject({
                          id: `wall-half-${Date.now()}`,
                          name: 'Pony Wall 60" (42"H)',
                          category: "wall",
                          renderType: "cabinet_base",
                          price: 180,
                          laborHours: 1.5,
                          sku: "WL-PONY-60",
                          description: "Half height pony partition wall",
                          iconName: "square",
                          defaultDimensions: {
                            width: 60,
                            height: 42,
                            depth: 4.5,
                          },
                        });
                      }}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col items-center justify-center cursor-pointer group text-left"
                    >
                      <div className="w-full h-10 flex items-center justify-center mb-1 bg-slate-50 rounded border border-slate-100 group-hover:bg-[#f0f7ff]">
                        <div className="w-12 h-1.5 bg-slate-600 rounded-xs group-hover:bg-[#003f7d] transition-colors" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-800 tracking-wide uppercase group-hover:text-[#003f7d]">
                        PONY WALL 60"
                      </span>
                      <span className="text-[9px] text-slate-500">
                        42" half height
                      </span>
                    </button>

                    {/* ISLAND WALL CARD */}
                    <button
                      onClick={() => {
                        onAddObject({
                          id: `island-wall-${Date.now()}`,
                          name: 'Island Wall 60"',
                          category: "pillar",
                          renderType: "pillar",
                          price: 280,
                          laborHours: 2.0,
                          sku: "IW-60",
                          description: "Architectural island partition wall",
                          iconName: "square",
                          defaultDimensions: {
                            width: 60,
                            height: 36,
                            depth: 6,
                          },
                        });
                      }}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col items-center justify-center cursor-pointer group text-left"
                    >
                      <div className="w-full h-10 flex items-center justify-center mb-1 bg-slate-50 rounded border border-slate-100 group-hover:bg-[#f0f7ff]">
                        <div className="flex gap-1">
                          <span className="w-2.5 h-1.5 bg-slate-800 rounded-xs group-hover:bg-[#003f7d]" />
                          <span className="w-2.5 h-1.5 bg-slate-800 rounded-xs group-hover:bg-[#003f7d]" />
                          <span className="w-2.5 h-1.5 bg-slate-800 rounded-xs group-hover:bg-[#003f7d]" />
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-slate-800 tracking-wide uppercase group-hover:text-[#003f7d]">
                        ISLAND WALL
                      </span>
                      <span className="text-[9px] text-slate-500">
                        Freestanding
                      </span>
                    </button>
                  </div>
                </div>

                {/* ARCHITECTURAL PILLARS, POSTS & CHASES */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Architectural Pillars & Columns
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CATALOG_ITEMS.filter(
                      (item) => item.category === "pillar",
                    ).map((pillarItem) => (
                      <div
                        key={pillarItem.id}
                        onClick={() => {
                          onAddObject(pillarItem);
                          toast.success(`Placed ${pillarItem.name}`);
                        }}
                        className="p-2 bg-white border border-slate-200 rounded-lg shadow-2xs hover:shadow-md hover:border-[#003f7d] transition-all flex flex-col justify-between cursor-pointer group text-left"
                      >
                        <div className="w-full mb-1 bg-slate-50/80 rounded-md p-1 border border-slate-100 group-hover:border-blue-100 transition-colors">
                          <CatalogItemVisualPreview item={pillarItem} />
                        </div>
                        <div>
                          <span className="text-[10.5px] font-bold text-slate-800 line-clamp-1 group-hover:text-[#003f7d]">
                            {pillarItem.name}
                          </span>
                          <span className="text-[9px] text-slate-500 font-mono block mt-0.5">
                            {pillarItem.defaultDimensions.width}"W ×{" "}
                            {pillarItem.defaultDimensions.height}"H
                          </span>
                          <div className="flex items-center justify-between mt-1 text-[10px]">
                            <span className="font-mono font-bold text-slate-800">
                              ${pillarItem.price}
                            </span>
                            <span className="text-[9.5px] font-bold text-[#003f7d] opacity-0 group-hover:opacity-100 transition-opacity">
                              + Place
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 2: DOORS ONLY
                ===================================================================== */}
            {activeRailTab === "doors" && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Wall Selector */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Select Wall For Door
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(["north", "south", "west", "east"] as const).map((w) => (
                      <button
                        key={w}
                        onClick={() => setSelectedDoorWall(w)}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer capitalize ${
                          selectedDoorWall === w
                            ? "bg-[#003f7d] text-white border-[#003f7d]"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Swing direction */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Door Swing Configuration
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() =>
                        setDoorSwingSide(
                          doorSwingSide === "inswing" ? "outswing" : "inswing",
                        )
                      }
                      className="py-1 px-2 border border-slate-200 rounded-md text-[11px] font-medium text-slate-700 hover:bg-slate-50 capitalize"
                    >
                      Swing:{" "}
                      <span className="font-bold text-[#003f7d]">
                        {doorSwingSide}
                      </span>
                    </button>
                    <button
                      onClick={() =>
                        setDoorSwingDirection(
                          doorSwingDirection === "left" ? "right" : "left",
                        )
                      }
                      className="py-1 px-2 border border-slate-200 rounded-md text-[11px] font-medium text-slate-700 hover:bg-slate-50 capitalize"
                    >
                      Handing:{" "}
                      <span className="font-bold text-[#003f7d]">
                        {doorSwingDirection}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Door Models List */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                    Choose Door Design
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PRESET_DOOR_MODELS.map((model) => (
                      <button
                        key={model.id}
                        onClick={() => {
                          setSelectedDoorStyle(model.id);
                          handleAddDoor(model);
                        }}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${
                          selectedDoorStyle === model.id
                            ? "border-[#003f7d] bg-[#f0f7ff] shadow-xs ring-1 ring-[#003f7d]"
                            : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 bg-white shadow-2xs"
                        }`}
                      >
                        <RoomDoorPreview
                          style={model.style}
                          width={model.width}
                          height={model.height}
                          className="w-full h-32 rounded-lg mb-1.5 shadow-xs"
                        />
                        <div className="mt-1 w-full">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                              {model.tag}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono shrink-0">
                              {model.width}&quot;×{model.height}&quot;
                            </span>
                          </div>
                          <div className="text-[11px] font-bold text-slate-800 line-clamp-1 group-hover:text-[#003f7d]">
                            {model.name}
                          </div>
                          <div className="text-[10px] text-slate-500 line-clamp-1 leading-tight">
                            {model.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 3: WINDOWS ONLY
                ===================================================================== */}
            {activeRailTab === "windows" && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Wall Selector */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Select Wall For Window
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(["north", "south", "west", "east"] as const).map((w) => (
                      <button
                        key={w}
                        onClick={() => setSelectedWindowWall(w)}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer capitalize ${
                          selectedWindowWall === w
                            ? "bg-[#003f7d] text-white border-[#003f7d]"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Window Models List */}
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                    Choose Window Design
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PRESET_WINDOW_MODELS.map((model) => (
                      <button
                        key={model.id}
                        onClick={() => {
                          setSelectedWindowStyle(model.id);
                          handleAddWindow(model);
                        }}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${
                          selectedWindowStyle === model.id
                            ? "border-[#003f7d] bg-[#f0f7ff] shadow-xs ring-1 ring-[#003f7d]"
                            : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 bg-white shadow-2xs"
                        }`}
                      >
                        <RoomWindowPreview
                          style={model.style}
                          width={model.width}
                          height={model.height}
                          className="w-full h-28 rounded-lg mb-1.5 shadow-xs"
                        />
                        <div className="mt-1 w-full">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                              {model.tag}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono shrink-0">
                              {model.width}&quot;×{model.height}&quot;
                            </span>
                          </div>
                          <div className="text-[11px] font-bold text-slate-800 line-clamp-1 group-hover:text-[#003f7d]">
                            {model.name}
                          </div>
                          <div className="text-[10px] text-slate-500 line-clamp-1 leading-tight">
                            {model.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add Button */}
                <button
                  style={{ display: "none" }}
                  onClick={() => handleAddWindow()}
                  className="w-full py-2.5 bg-[#003f7d] hover:bg-[#002f5e] text-white rounded-lg text-xs font-bold shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Place Window on {selectedWindowWall.toUpperCase()} Wall</span>
                </button>
              </div>
            )}

            {/* =====================================================================
                DRAWER 4: CHIMNEYS & RANGE HOODS
                ===================================================================== */}
            {activeRailTab === "chimneys" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search chimney designs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Chimney Style Subcategory Filter Chips */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All American Hoods" },
                    { id: "wood", label: "Wood Hood Mantel" },
                    { id: "pyramid", label: "Stainless Pyramid" },
                    { id: "pro", label: "Commercial Pro 48\"" },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      onClick={() => setChimneySubcat(chip.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        chimneySubcat === chip.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Chimney Items Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name} to canvas`);
                      }}
                      className="p-2.5 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-lg flex flex-col justify-between transition-all cursor-pointer group active:cursor-grabbing"
                    >
                      <div className="w-full mb-1.5 bg-slate-50/80 rounded-md p-1 border border-slate-100 group-hover:border-blue-100 transition-colors">
                        <CatalogItemVisualPreview item={item} />
                      </div>

                      <div>
                        <h4 className="text-[11px] font-bold text-slate-900 line-clamp-2 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <div className="text-[9.5px] text-slate-500 font-mono mt-0.5">
                          {item.defaultDimensions.width}"W ×{" "}
                          {item.defaultDimensions.height}"H
                        </div>
                        <div className="flex items-center justify-between mt-1 text-[10px]">
                          <span className="font-mono font-bold text-slate-800">
                            ${item.price}
                          </span>
                          <span className="text-[9.5px] font-bold text-[#003f7d] opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 5: CABINETS (WALL CABINETS, BASE CABINETS, TALL & PANTRY)
                ===================================================================== */}
            {activeRailTab === "cabinets" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                {/* Segmented Cabinet Tab Switcher: Wall, Base, Tall & Pantry, Islands */}
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setCabinetTab("base");
                      setSearchQuery("");
                    }}
                    className={`py-1.5 px-1 text-center text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      cabinetTab === "base"
                        ? "bg-[#003f7d] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Base
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCabinetTab("wall");
                      setSearchQuery("");
                    }}
                    className={`py-1.5 px-1 text-center text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      cabinetTab === "wall"
                        ? "bg-[#003f7d] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Wall
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCabinetTab("tall");
                      setSearchQuery("");
                    }}
                    className={`py-1.5 px-1 text-center text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      cabinetTab === "tall"
                        ? "bg-[#003f7d] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Tall
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCabinetTab("island");
                      setSearchQuery("");
                    }}
                    className={`py-1.5 px-1 text-center text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      cabinetTab === "island"
                        ? "bg-[#003f7d] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Islands
                  </button>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder={
                      cabinetTab === "wall"
                        ? "Search wall cabinets..."
                        : cabinetTab === "base"
                          ? "Search base cabinets..."
                          : cabinetTab === "tall"
                            ? "Search tall cabinets & pantries..."
                            : "Search kitchen islands..."
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Subcategories for Base Cabinets */}
                {cabinetTab === "base" && (
                  <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                    {[
                      { id: "all", label: "All Base" },
                      { id: "2_door", label: "2-Door" },
                      { id: "drawer", label: "Drawers" },
                      { id: "sink_base", label: "Sink Base" },
                      { id: "specialty", label: "Pullouts & Specialty" },
                      { id: "corner", label: "Corner & Blind" },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setBaseSubcat(sub.id)}
                        className={`px-2 py-1 text-[9.5px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                          baseSubcat === sub.id
                            ? "bg-[#003f7d] text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Subcategories for Wall Cabinets */}
                {cabinetTab === "wall" && (
                  <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                    {[
                      { id: "all", label: "All Wall" },
                      { id: "standard", label: "Standard 30\"" },
                      { id: "ceiling", label: "Ceiling 42\"" },
                      { id: "glass", label: "Glass & Transom" },
                      { id: "specialty", label: "Wine & Hoods" },
                      { id: "corner", label: "Corner" },
                      { id: "open", label: "Open Shelf" },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setWallSubcat(sub.id)}
                        className={`px-2 py-1 text-[9.5px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                          wallSubcat === sub.id
                            ? "bg-[#003f7d] text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Subcategories for Tall Cabinets */}
                {cabinetTab === "tall" && (
                  <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                    {[
                      { id: "all", label: "All Tall" },
                      { id: "pantry", label: "Pantries" },
                      { id: "oven", label: "Oven Towers" },
                      { id: "utility", label: "Surrounds & Utility" },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setTallSubcat(sub.id)}
                        className={`px-2 py-1 text-[9.5px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                          tallSubcat === sub.id
                            ? "bg-[#003f7d] text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Cabinet Items Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => {
                    let tag = "American Shaker";
                    const iName = item.name.toLowerCase();
                    const iId = item.id.toLowerCase();
                    if (iId.includes("apron") || iName.includes("apron") || iName.includes("farmhouse")) tag = "Farmhouse Apron";
                    else if (iId.includes("4drawer") || iName.includes("4-drawer")) tag = "4-Drawer Stack";
                    else if (iId.includes("pots-pans") || iName.includes("pots")) tag = "Deep Pots & Pans";
                    else if (iId.includes("microwave") || iName.includes("microwave")) tag = "Microwave Cavity";
                    else if (iId.includes("trash") || iName.includes("trash")) tag = "Trash & Recycle";
                    else if (iId.includes("spice") || iName.includes("spice")) tag = "Spice Pullout";
                    else if (iId.includes("tray") || iName.includes("tray")) tag = "Tray Divider";
                    else if (iId.includes("blind")) tag = "Blind Corner";
                    else if (iId.includes("stacked") || iName.includes("stacked")) tag = "Transom Glass";
                    else if (iId.includes("wine") || iName.includes("wine")) tag = "Wine & Stemware";
                    else if (iId.includes("plate") || iName.includes("plate")) tag = "Plate Rack";
                    else if (iId.includes("hood") || iName.includes("mantel")) tag = "Mantel Hood";
                    else if (iId.includes("prairie")) tag = "Craftsman Prairie";
                    else if (iId.includes("double-oven") || iName.includes("double")) tag = "Double Oven Tower";
                    else if (iId.includes("chef")) tag = "Chef's Pantry";
                    else if (iId.includes("fridge") || iName.includes("refrigerator")) tag = "Fridge Surround";
                    else if (iId.includes("bookcase")) tag = "Bookcase Cap";
                    else if (iId.includes("farmhouse") && item.category === "island_cabinet") tag = "Turned Posts";
                    else if (item.defaultDimensions.height === 42) tag = "Ceiling 42\"";
                    else if (iName.includes("glass")) tag = "Glass Mullion";

                    return (
                      <div
                        key={item.id}
                        draggable={true}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("application/json", JSON.stringify(item));
                          e.dataTransfer.setData("text/plain", item.id);
                        }}
                        onClick={() => {
                          onAddObject(item);
                          toast.success(`Added ${item.name}`);
                        }}
                        className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-xl flex flex-col justify-between transition-all cursor-pointer group active:cursor-grabbing"
                      >
                        <div className="w-full h-28 mb-1.5 rounded-lg overflow-hidden">
                          <CatalogItemVisualPreview item={item} className="w-full h-full" />
                        </div>
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                              {tag}
                            </span>
                            <span className="text-[9px] text-slate-400 font-mono shrink-0">
                              {item.defaultDimensions.width}&quot;×{item.defaultDimensions.height}&quot;
                            </span>
                          </div>
                          <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                            {item.name}
                          </h4>
                          <p className="text-[9.5px] text-slate-500 line-clamp-1 leading-tight mt-0.5">
                            {item.description}
                          </p>
                          <div className="flex items-center justify-between mt-1.5 text-[10px]">
                            <span className="font-mono font-bold text-slate-800">
                              ${item.price}
                            </span>
                            <span className="text-[9.5px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                              + Add
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No cabinet designs match your filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 7B: BATHROOM VANITIES & FIXTURES ONLY
                ===================================================================== */}
            {activeRailTab === "bathroom" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search vanities, tubs, showers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Subcategories */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All Bathroom" },
                    { id: "vanities", label: "Vanities" },
                    { id: "tubs_showers", label: "Tubs & Showers" },
                    { id: "toilets", label: "Toilets" },
                    { id: "storage", label: "Storage & Mirrors" },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setBathSubcat(sub.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        bathSubcat === sub.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name}`);
                      }}
                      className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-2xs active:cursor-grabbing"
                    >
                      <div className="w-full h-28 mb-1.5 rounded-lg overflow-hidden border border-slate-100 flex items-center justify-center bg-slate-50">
                        <CatalogItemVisualPreview item={item} className="w-full h-full" />
                      </div>
                      <div className="w-full mt-1">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                            {item.id.includes("vanity")
                              ? "Vanity"
                              : item.id.includes("tub")
                              ? "Bathtub"
                              : item.id.includes("shower")
                              ? "Walk-In Shower"
                              : item.id.includes("mirror")
                              ? "Pivot Mirror"
                              : item.id.includes("toilet")
                              ? "Toilet"
                              : "Bath Fixture"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {item.defaultDimensions.width}&quot;×{item.defaultDimensions.depth}&quot;
                          </span>
                        </div>
                        <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            ${item.price}
                          </span>
                          <span className="text-[9px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No bathroom items match your filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 8: SINKS & PLUMBING ONLY
                ===================================================================== */}
            {activeRailTab === "sinks" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search kitchen sinks & faucets..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Subcategories */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All Sinks" },
                    { id: "undermount", label: "Undermount" },
                    { id: "farmhouse", label: "Farmhouse" },
                    { id: "prep", label: "Prep / Bar" },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setSinkSubcat(sub.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        sinkSubcat === sub.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name}`);
                      }}
                      className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-2xs active:cursor-grabbing"
                    >
                      <div className="w-full h-28 mb-1.5 rounded-lg overflow-hidden border border-slate-100 flex items-center justify-center bg-slate-50">
                        <CatalogItemVisualPreview item={item} className="w-full h-full" />
                      </div>
                      <div className="w-full mt-1">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                            {item.id.includes("farmhouse")
                              ? "Farmhouse Apron"
                              : item.id.includes("undermount")
                              ? "Undermount"
                              : item.id.includes("bar") || item.id.includes("prep")
                              ? "Prep Sink"
                              : item.id.includes("double")
                              ? "Double Bowl"
                              : "Kitchen Sink"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {item.defaultDimensions.width}&quot;×{item.defaultDimensions.depth}&quot;
                          </span>
                        </div>
                        <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            ${item.price}
                          </span>
                          <span className="text-[9px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No kitchen sinks match your filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 9: APPLIANCES (FRIDGES, RANGES, DISHWASHERS, COOKTOPS - NO HOODS)
                ===================================================================== */}
            {activeRailTab === "appliances" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search kitchen appliances..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Subcategories */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All" },
                    { id: "fridge", label: "Fridges" },
                    { id: "range", label: "Ranges" },
                    { id: "cooktop", label: "Cooktops" },
                    { id: "dishwasher", label: "Dishwashers" },
                    { id: "microwave", label: "Microwaves" },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setApplianceSubcat(sub.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        applianceSubcat === sub.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name}`);
                      }}
                      className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-2xs active:cursor-grabbing"
                    >
                      <div className="w-full h-28 mb-1.5 rounded-lg overflow-hidden border border-slate-100 flex items-center justify-center bg-slate-50">
                        <CatalogItemVisualPreview item={item} className="w-full h-full" />
                      </div>
                      <div className="w-full mt-1">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                            {item.id.includes("fridge") || item.id.includes("refrigerator")
                              ? "Refrigerator"
                              : item.id.includes("range") || item.id.includes("stove")
                              ? "Pro Range"
                              : item.id.includes("dishwasher")
                              ? "Dishwasher"
                              : item.id.includes("cooktop")
                              ? "Cooktop"
                              : item.id.includes("oven")
                              ? "Wall Oven"
                              : "Appliance"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {item.defaultDimensions.width}&quot;×{item.defaultDimensions.depth}&quot;
                          </span>
                        </div>
                        <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            ${item.price}
                          </span>
                          <span className="text-[9px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No appliances match your filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 10: FURNITURE ONLY
                ===================================================================== */}
            {activeRailTab === "furniture" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search tables & chairs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Subcategories */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All American Sets" },
                    { id: "rect", label: "Rectangular Sets (6-8 Chairs)" },
                    { id: "round", label: "Round & Bistro Sets" },
                    { id: "island", label: "Counter Island Sets" },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setFurnitureSubcat(sub.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        furnitureSubcat === sub.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name}`);
                      }}
                      className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-2xs active:cursor-grabbing"
                    >
                      <div className="w-full h-28 mb-1.5 rounded-lg overflow-hidden border border-slate-100 flex items-center justify-center bg-slate-50">
                        <CatalogItemVisualPreview item={item} className="w-full h-full" />
                      </div>
                      <div className="w-full mt-1">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                            {item.id.includes("set") || (item.subcategory === "dining_set")
                              ? "Dining Set"
                              : item.id.includes("trestle") || item.id.includes("farmhouse")
                              ? "Trestle Table"
                              : item.id.includes("live-edge")
                              ? "Live-Edge Table"
                              : item.id.includes("bistro")
                              ? "Bistro Table"
                              : item.id.includes("pedestal") || (item.id.includes("round") && item.id.includes("table"))
                              ? "Round Table"
                              : item.id.includes("table")
                              ? "Dining Table"
                              : item.id.includes("stool")
                              ? "Bar Stool"
                              : item.id.includes("windsor")
                              ? "Windsor Chair"
                              : item.id.includes("shaker") || item.id.includes("ladderback")
                              ? "Shaker Chair"
                              : item.id.includes("crossback") || item.id.includes("x-back")
                              ? "X-Back Chair"
                              : item.id.includes("barrel") || item.id.includes("boucle")
                              ? "Barrel Chair"
                              : item.id.includes("velvet") || item.id.includes("wingback")
                              ? "Wingback Chair"
                              : item.id.includes("chair")
                              ? "Dining Chair"
                              : "American Furniture"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {item.defaultDimensions.width}&quot;×{item.defaultDimensions.depth}&quot;
                          </span>
                        </div>
                        <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            ${item.price}
                          </span>
                          <span className="text-[9px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No furniture matches your filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================
                DRAWER 11: DECORATIONS & ACCENTS ONLY
                ===================================================================== */}
            {activeRailTab === "decor" && (
              <div className="space-y-3 animate-in fade-in duration-150">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search decor, plants & vases..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#003f7d] focus:bg-white"
                  />
                </div>

                {/* Subcategories */}
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: "all", label: "All Decor" },
                    { id: "plants", label: "Plants & Trees" },
                    { id: "vases", label: "Vases & Tabletop" },
                    { id: "art", label: "Wall Art & Mirrors" },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setDecorSubcat(sub.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md whitespace-nowrap cursor-pointer transition-all ${
                        decorSubcat === sub.id
                          ? "bg-[#003f7d] text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {tabItems.map((item) => (
                    <div
                      key={item.id}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(item));
                        e.dataTransfer.setData("text/plain", item.id);
                      }}
                      onClick={() => {
                        onAddObject(item);
                        toast.success(`Added ${item.name}`);
                      }}
                      className="p-2 bg-white border border-slate-200 hover:border-[#003f7d] hover:shadow-md rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-2xs active:cursor-grabbing"
                    >
                      <div className="w-full h-28 mb-1.5 rounded-lg overflow-hidden border border-slate-100 flex items-center justify-center bg-slate-50">
                        <CatalogItemVisualPreview item={item} className="w-full h-full" />
                      </div>
                      <div className="w-full mt-1">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold truncate border border-slate-200/60">
                            {item.id.includes("fiddle") || item.name.toLowerCase().includes("fig")
                              ? "Fiddle Leaf Fig"
                              : item.id.includes("monstera") || item.name.toLowerCase().includes("monstera")
                              ? "Monstera Deliciosa"
                              : item.id.includes("snake") || item.name.toLowerCase().includes("snake")
                              ? "Snake Plant"
                              : item.id.includes("bonsai") || item.name.toLowerCase().includes("bonsai")
                              ? "Bonsai Tree"
                              : item.id.includes("herb") || item.name.toLowerCase().includes("herb")
                              ? "Herb Trio"
                              : item.id.includes("paradise") || item.id.includes("bop") || item.name.toLowerCase().includes("paradise")
                              ? "Bird of Paradise"
                              : item.id.includes("candle") || item.name.toLowerCase().includes("candle")
                              ? "Candle Trio"
                              : item.id.includes("spice") || item.name.toLowerCase().includes("spice")
                              ? "Spice Carousel"
                              : item.id.includes("copper") || item.id.includes("pot-rack")
                              ? "Copper Pot Rack"
                              : item.id.includes("cookware") || item.name.toLowerCase().includes("cookware")
                              ? "Cookware Set"
                              : item.id.includes("flower") || item.name.toLowerCase().includes("flower")
                              ? "Peony Centerpiece"
                              : item.id.includes("olive") || item.name.toLowerCase().includes("olive")
                              ? "Olive Urn"
                              : item.id.includes("pampas") || item.name.toLowerCase().includes("pampas")
                              ? "Pampas Vase"
                              : item.id.includes("runner") || item.name.toLowerCase().includes("runner")
                              ? "Persian Runner"
                              : item.id.includes("board") || item.id.includes("charcuterie")
                              ? "Artisan Board"
                              : item.id.includes("crock") || item.id.includes("utensil")
                              ? "Utensil Crock"
                              : item.id.includes("lemon") || item.id.includes("bowl")
                              ? "Marble Fruit Bowl"
                              : item.id.includes("canister")
                              ? "Canister Trio"
                              : item.id.includes("shelf")
                              ? "Walnut Shelf"
                              : item.id.includes("mirror")
                              ? "Round Mirror"
                              : item.id.includes("landscape")
                              ? "Landscape Art"
                              : item.id.includes("bauhaus")
                              ? "Bauhaus Art"
                              : item.id.includes("art") || item.id.includes("canvas")
                              ? "Abstract Art"
                              : "Home Accent"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {item.defaultDimensions.width}&quot;×{item.defaultDimensions.depth}&quot;
                          </span>
                        </div>
                        <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1 leading-tight group-hover:text-[#003f7d]">
                          {item.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            ${item.price}
                          </span>
                          <span className="text-[9px] text-[#003f7d] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            + Add
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tabItems.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-xs text-slate-400">
                      No decor items match your filter.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {designPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setDesignPreviewModal(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-800 truncate">
                {designPreviewModal.title}
              </span>
              <button
                type="button"
                onClick={() => setDesignPreviewModal(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={designPreviewModal.url}
              alt={designPreviewModal.title}
              className="max-h-[75vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

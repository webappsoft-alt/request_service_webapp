"use client";

import { isTabletopItem } from "@/modules/kitchen-rooms/lib/spatial/placement";
import React, { useRef, useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  addCeilingBounce,
  addDownlightPools,
  applySurfaceFinish,
  createWalkComposer,
  type WalkComposer,
} from "@/modules/kitchen-rooms/lib/3d/walk-realism";
import {
  PHOTO_ASPECT,
  PHOTO_HEIGHT,
  PHOTO_WIDTH,
  roomViewPoses,
  type RoomSide,
} from "@/modules/kitchen-rooms/lib/3d/room-views";

export interface CapturedRoomView {
  side: RoomSide;
  /** JPEG data URL of the 3D view of this wall. */
  dataUrl: string;
}

import {
  WALK_AMBIENT_SCALE,
  WALK_EYE_HEIGHT,
  WALK_HEMI_SCALE,
  WALK_KEYS,
  resolveWalkPosition,
  walkStartPose,
} from "@/modules/kitchen-rooms/lib/3d/walkthrough";
import { buildParametricObject } from "@/modules/kitchen-rooms/lib/3d/parametric/build-object";
import { placementForKind, sanitizeObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
import { findSelectableObjectHit } from "@/modules/kitchen-rooms/lib/3d/selection";
import { reconcileObjectMeshGroups } from "@/modules/kitchen-rooms/lib/3d/scene-object-groups";
import {
  DesignObject,
  DesignValidationIssue,
  MaterialPalette,
  RoomDimensions,
  WallOpening,
} from "@/modules/kitchen-rooms/types/design";
import type { Camera3DCommand } from "@/modules/kitchen-rooms/lib/ai/action-registry";
import {
  loadProjectMaterials,
  PROJECT_MATERIALS_UPDATED_EVENT,
  type StoredProjectMaterial,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import { kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import { deriveCabinetConfig } from "@/modules/kitchen-rooms/lib/parametric/cabinet-rules";
import {
  MousePointer,
  Move,
  RotateCw,
  Search,
  MessageSquare,
  Ruler,
  Sun,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  RotateCcw,
  Hand,
  ChevronDown,
  Home,
  Play,
  Pause,
  Target,
  Sparkles,
  Maximize,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  X,
  Check,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Sliders,
  SlidersHorizontal,
  Layers,
  Palette,
  Plus,
  Eye,
  Box,
  CopyPlus,
  Ungroup,
  ShieldAlert,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import {
  createBrushedMetalTextures,
  createWoodFloorTexture,
  createSubwayTileTexture,
  createMarbleTexture,
  createHerringboneFloorTexture,
  createHexagonTileTexture,
  createTerrazzoTexture,
  createCheckerboardFloorTexture,
  createConcreteFloorTexture,
  createSlatWoodTexture,
  createShiplapTexture,
  createBrickWallTexture,
  createVenetianPlasterTexture,
  createCanvasArtTexture,
  createMirrorGlassTexture,
  createCountertopTexture,
  createOutdoorVistaTexture,
} from "@/modules/kitchen-rooms/lib/textures-3d";
import {
  buildEnhancedSurfaceTextureSet,
  buildCustomCeilingModel3D,
  type CustomCeilingBlueprint,
} from "@/modules/kitchen-rooms/lib/3d/custom-surface-model";
import { buildSpecCeiling } from "@/modules/kitchen-rooms/lib/3d/parametric/build-ceiling";
import { buildSpecDoor } from "@/modules/kitchen-rooms/lib/3d/parametric/build-door";
import { sanitizeCeilingSpec, sanitizeDoorSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import { buildSpecWindow } from "@/modules/kitchen-rooms/lib/3d/parametric/build-window";
import { sanitizeWindowSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/window-spec";
import { buildSpecCabinet } from "@/modules/kitchen-rooms/lib/3d/parametric/build-cabinet";
import { sanitizeCabinetSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/cabinet-spec";
import {
  PRESET_WALL_DESIGNS,
  PRESET_FLOOR_DESIGNS,
  PRESET_CEILING_DESIGNS,
  PRESET_COUNTERTOPS,
  PRESET_COUNTERTOP_EDGES,
  LUXURY_COLOR_SWATCHES,
} from "@/modules/kitchen-rooms/types/catalog";
import {
  WallDesignPreview,
  FloorDesignPreview,
  CeilingDesignPreview,
  CountertopPreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";
import {
  stepOpeningAlongWalls,
  projectPointToRoomWalls,
  rotateOpeningToNextWall,
  getOpening3DTransform,
  WallName,
} from "@/modules/kitchen-rooms/lib/wall-navigation";
import {
  calculateStackedElevation,
  isWallObject,
  isFloorItem,
  isCountertopItem,
  isWallDecorItem,
  isWallMountedItem,
  isWallCabinetItem,
  snapWallCabinetToWall,
  isChimneyItem,
  snapChimneyToWallOrRange,
} from "@/modules/kitchen-rooms/lib/object-stacking";

type SurfaceImageSource = Pick<
  StoredProjectMaterial,
  "file" | "imageUrl" | "imageStoragePath"
>;

export interface Viewer3DProps {
  projectId?: string;
  dimensions: RoomDimensions;
  objects: DesignObject[];
  materials: MaterialPalette;
  openings?: WallOpening[];
  selectedObjectId: string | null;
  onSelectObject: (id: string | null, openRightPanel?: boolean) => void;
  selectedOpeningId?: string | null;
  onSelectOpening?: (id: string | null, openRightPanel?: boolean) => void;
  onUpdateOpening?: (updated: WallOpening) => void;
  onDeleteOpening?: (id: string) => void;
  onAddOpening?: (opening: WallOpening) => void;
  onUpdateObject?: (id: string, updates: Partial<DesignObject>) => void;
  /**
   * Push project-state updates while an item or opening is being dragged
   * (throttled), so a 2D plan shown beside the 3D view follows live. When
   * false, the drag only moves the 3D mesh and the state is written once on
   * release, which keeps the drag at cursor speed. Defaults to true.
   */
  syncWhileDragging?: boolean;
  /** Called when a drag starts / ends, e.g. to group it into one undo step. */
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  onDeleteObject?: (id: string) => void;
  onAddDesignObject?: (obj: any) => void;
  onUpdateMaterials?: (materials: MaterialPalette) => void;
  onUpdateDimensions?: (dimensions: RoomDimensions) => void;
  selectedHardware?: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
  onSelectHardware?: (
    hw: "gold-bar" | "gold-pull" | "matte-black" | "nickel",
  ) => void;
  onSwitchToPlan?: () => void;
  isPresentationMode?: boolean;
  /**
   * Realistic, view-only walkthrough (Drawings > Walkthrough): nothing can be
   * selected or edited; the visitor walks at eye level (WASD / arrows / wheel /
   * on-screen pad), looks around by dragging, and cannot pass through walls,
   * cabinets or appliances. Adds environment reflections and sharper shadows.
   */
  walkthrough?: boolean;
  /**
   * Walkthrough only: receives a function that renders one photo-size view
   * of each wall (for the Drawings page's realistic room photos).
   */
  onRoomViewCapture?: (capture: (() => Promise<CapturedRoomView[]>) | null) => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: (open: boolean) => void;
  isMaterialsOpen?: boolean;
  onToggleMaterials?: (open: boolean) => void;
  isToolboxOpen?: boolean;
  onToggleToolbox?: (open: boolean) => void;
  activeInspectorTab?: "item" | "room";
  onSelectInspectorTab?: (tab: "item" | "room") => void;
  isActive?: boolean;
  zoomAction?: { type: "in" | "out" | "fit"; id: number } | null;
  cameraCommand?: Camera3DCommand | null;
  onScaleChange?: (scalePct: number) => void;
  showCeiling?: boolean;
  onToggleCeiling?: () => void;
  autoRotate?: boolean;
  onToggleAutoRotate?: () => void;
  activeTool?: "view" | "move";
  onSelectTool?: (tool: "view" | "move") => void;
  lightingPanelOpen?: boolean;
  onToggleLighting?: () => void;
  selectedSurface?: "wall" | "floor" | "ceiling" | null;
  onSelectSurface?: (
    surface: "wall" | "floor" | "ceiling" | null,
    openRightPanel?: boolean,
  ) => void;
  isLoading?: boolean;
  activeValidationAlert?: DesignValidationIssue | null;
  onDismissAlert?: () => void;
  initialCameraMode?: "inside" | "outside";
  onContextMenuItem?: (payload: {
    objectId?: string;
    objectName: string;
    clientX: number;
    clientY: number;
  }) => void;
  onPickSceneTarget?: (payload: {
    objectId?: string;
    objectName?: string;
    point: { x: number; y: number; z: number; view: "3d"; label: string };
  }) => void;
  commentPins?: Array<{
    id: string;
    index: number;
    comment: string;
    authorName?: string;
    objectId?: string;
    objectName?: string;
    point?: {
      x: number;
      y: number;
      z?: number;
      view?: "2d" | "3d";
      label?: string;
    };
    resolutionStatus?: "open" | "done" | "rejected";
    resolved?: boolean;
  }>;
  onSelectCommentPin?: (pinId: string) => void;
}

// Global session-level 3D readiness: once initialized, switching modes is 100% instant (0ms)
let isGlobal3DStudioReady = false;

// Global persistent camera state: preserves exact user viewpoint, position, and angle when switching between 2D, Elevation, and 3D
interface SavedCameraState {
  isFirstPerson: boolean;
  camPos: { x: number; y: number; z: number };
  camTarget: { x: number; y: number; z: number };
  currentPos: { x: number; y: number; z: number };
  currentTarget: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  orbitYaw: number;
  orbitPitch: number;
  radius: number;
  orbitTarget: { x: number; y: number; z: number };
  eyeHeight: number;
}
let savedGlobalCameraState: SavedCameraState | null = null;

export function Viewer3D({
  projectId,
  dimensions,
  objects,
  materials,
  openings = [],
  selectedObjectId,
  onSelectObject,
  selectedOpeningId,
  onSelectOpening,
  selectedSurface,
  onSelectSurface,
  onUpdateOpening,
  onDeleteOpening,
  onAddOpening,
  onUpdateObject,
  syncWhileDragging = true,
  onInteractionStart,
  onInteractionEnd,
  onDeleteObject,
  onAddDesignObject,
  onUpdateMaterials,
  onUpdateDimensions,
  selectedHardware = "gold-pull",
  onSelectHardware,
  onSwitchToPlan,
  isPresentationMode = false,
  walkthrough = false,
  onRoomViewCapture,
  isRightPanelOpen = true,
  onToggleRightPanel,
  isMaterialsOpen = false,
  onToggleMaterials,
  isToolboxOpen = false,
  onToggleToolbox,
  activeInspectorTab = "room",
  onSelectInspectorTab,
  isActive = true,
  zoomAction,
  cameraCommand,
  onScaleChange,
  showCeiling: propShowCeiling,
  onToggleCeiling,
  autoRotate: propAutoRotate,
  onToggleAutoRotate,
  activeTool: propActiveTool,
  onSelectTool,
  lightingPanelOpen: propLightingPanelOpen,
  onToggleLighting,
  isLoading = false,
  activeValidationAlert,
  onDismissAlert,
  initialCameraMode,
  onContextMenuItem,
  onPickSceneTarget,
  commentPins = [],
  onSelectCommentPin,
}: Viewer3DProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [cameraViewMode, setCameraViewMode] = useState<"inside" | "outside">(
    () =>
      walkthrough ||
      (savedGlobalCameraState
        ? savedGlobalCameraState.isFirstPerson
        : initialCameraMode === "inside")
        ? "inside"
        : "outside",
  );
  const cameraViewModeRef = useRef(cameraViewMode);
  const [uploadedCountertopFile, setUploadedCountertopFile] =
    useState<File | null>(null);
  const [uploadedSurfaceFiles, setUploadedSurfaceFiles] = useState<{
    ceiling?: SurfaceImageSource;
    ceilingModelSpec?: CustomCeilingBlueprint;
    floor?: SurfaceImageSource;
    wall?: SurfaceImageSource;
    backsplash?: SurfaceImageSource;
  }>({});
  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!projectId) {
      setUploadedCountertopFile(null);
      setUploadedSurfaceFiles({});
      return;
    }

    let cancelled = false;
    setUploadedCountertopFile(null);
    const refreshProjectSurfaceUploads = async () => {
      try {
        const uploads = await loadProjectMaterials(projectId);
        if (cancelled) return;
        const countertopUploads = uploads.filter(
          (upload) =>
            upload.typeKey !== "Other" &&
            upload.itemType.toLowerCase() === "countertop",
        );
        const countertopById = materials?.countertop?.customUploadId
          ? countertopUploads.find(
              (u) => u.id === materials.countertop?.customUploadId,
            )
          : undefined;
        const countertopRef =
          countertopById ||
          countertopUploads.find((upload) => upload.applied) ||
          [...countertopUploads].reverse()[0];
        setUploadedCountertopFile(countertopRef?.file || null);

        const resolveSurfaceUpload = (
          customUploadId: string | undefined,
          matId: string | undefined,
          customPrefix: string,
          matcher: (normType: string) => boolean,
        ) => {
          if (customUploadId) {
            return uploads.find((u) => u.id === customUploadId);
          }
          if (matId?.startsWith(customPrefix)) {
            return uploads.find(
              (u) => u.applied && matcher(u.itemType.trim().toLowerCase()),
            );
          }
          return undefined;
        };

        const ceilEntry = resolveSurfaceUpload(
          materials?.ceiling?.customUploadId,
          materials?.ceiling?.id,
          "custom-ceil-",
          (t) => t.includes("ceiling"),
        );
        setUploadedSurfaceFiles({
          ceiling: ceilEntry,
          ceilingModelSpec: ceilEntry?.modelSpec,
          floor: resolveSurfaceUpload(
            materials?.flooring?.customUploadId,
            materials?.flooring?.id,
            "custom-floor-",
            (t) => t === "flooring" || t === "tile",
          ),
          wall: resolveSurfaceUpload(
            materials?.wallPaint?.customUploadId,
            materials?.wallPaint?.id,
            "custom-wall-",
            (t) => t === "wall finish" || t === "wall",
          ),
          backsplash: resolveSurfaceUpload(
            materials?.backsplash?.customUploadId,
            materials?.backsplash?.id,
            "custom-bs-",
            (t) => t === "backsplash",
          ),
        });
      } catch (error) {
        if (!cancelled) {
          console.error("Could not load the project's surface references:", error);
        }
      }
    };
    const handleProjectMaterialsUpdated = (event: Event) => {
      const { projectId: updatedProjectId } = (
        event as CustomEvent<{ projectId: string }>
      ).detail;
      if (updatedProjectId === projectId) void refreshProjectSurfaceUploads();
    };

    window.addEventListener(
      PROJECT_MATERIALS_UPDATED_EVENT,
      handleProjectMaterialsUpdated,
    );
    void refreshProjectSurfaceUploads();
    return () => {
      cancelled = true;
      window.removeEventListener(
        PROJECT_MATERIALS_UPDATED_EVENT,
        handleProjectMaterialsUpdated,
      );
    };
  }, [
    projectId,
    materials?.countertop?.customUploadId,
    materials?.ceiling?.customUploadId,
    materials?.ceiling?.id,
    materials?.flooring?.customUploadId,
    materials?.flooring?.id,
    materials?.wallPaint?.customUploadId,
    materials?.wallPaint?.id,
    materials?.backsplash?.customUploadId,
    materials?.backsplash?.id,
  ]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cubeRef = useRef<HTMLDivElement | null>(null);

  // Active interaction states
  type Active3DTool =
    | "view"
    | "move"
    | "rotate"
    | "zoom"
    | "annotations"
    | "measurements"
    | "lighting";
  // Presentation and walkthrough are both view-only.
  const isReadOnly = isPresentationMode || walkthrough;
  const [activeTool, setActiveTool] = useState<Active3DTool>(
    isReadOnly ? "view" : (propActiveTool ?? "move"),
  );

  useEffect(() => {
    if (isReadOnly) {
      setActiveTool("view");
      return;
    }
    if (propActiveTool) {
      setActiveTool(propActiveTool);
    }
  }, [propActiveTool, isReadOnly]);

  const activeToolRef = useRef<Active3DTool>(
    isReadOnly ? "view" : (propActiveTool ?? "move"),
  );
  useEffect(() => {
    activeToolRef.current = isReadOnly ? "view" : activeTool;
  }, [activeTool, isReadOnly]);
  const [activeMode, setActiveMode] = useState<"orbit" | "pan" | "zoom">(
    "orbit",
  );
  const [autoRotate, setAutoRotateState] = useState(propAutoRotate ?? false);
  const autoRotateRef = useRef(propAutoRotate ?? false);

  useEffect(() => {
    if (typeof propAutoRotate === "boolean") {
      setAutoRotateState(propAutoRotate);
      autoRotateRef.current = propAutoRotate;
    }
  }, [propAutoRotate]);

  // 3D Scene Readiness & Resource Loading State
  const initialReady = Boolean(isReadOnly || isGlobal3DStudioReady);
  const [isSceneReady, setIsSceneReady] = useState(initialReady);
  const [loadingProgress, setLoadingProgress] = useState(
    initialReady ? 100 : 0,
  );
  const currentProgressRef = useRef(initialReady ? 100 : 0);
  const sceneLoadedRef = useRef(initialReady);
  const webGlReadyRef = useRef(initialReady);
  const readyTriggeredRef = useRef(initialReady);
  const isSceneReadyRef = useRef(initialReady);
  isSceneReadyRef.current = isSceneReady;
  // isLoadingRef mirrors the isLoading prop without being a ticker dependency
  const isLoadingRef = useRef(isLoading);
  const [loadingStage, setLoadingStage] = useState("Loading resources...");
  const [loadingDetail, setLoadingDetail] = useState(
    "Initializing 3D Studio...",
  );

  // Keep isLoadingRef in sync whenever the prop changes — does NOT restart the ticker
  useEffect(() => {
    isLoadingRef.current = isLoading;
    if (!isLoading && webGlReadyRef.current) {
      sceneLoadedRef.current = true;
    }
  }, [isLoading]);

  // Smooth sequential progress ticker — only restarts on a true scene reset (isSceneReady false→true→false)
  // Reads isLoading state via isLoadingRef closure so it never restarts mid-load
  useEffect(() => {
    if (isReadOnly || isSceneReady || isGlobal3DStudioReady) {
      setIsSceneReady(true);
      isGlobal3DStudioReady = true;
      return;
    }

    let animId: number;
    let lastTickTime = performance.now();
    let startTime = performance.now();
    // Only reset if starting fresh (counter was already zeroed by the isLoading effect)
    if (currentProgressRef.current === 0) {
      setLoadingProgress(0);
    }

    const tick = (now: number) => {
      const delta = now - lastTickTime;
      const elapsed = now - startTime;

      // Fail-safe: If API is done and 1.8s has elapsed, guarantee completion
      if (!isLoadingRef.current && elapsed > 1800) {
        sceneLoadedRef.current = true;
      }

      // Max progress before scene + API load is 92%, after load sprint to 100%
      const targetMax = sceneLoadedRef.current ? 100 : 92;
      const current = currentProgressRef.current;

      if (current < targetMax) {
        // Step smoothly: fast when sceneLoaded, otherwise 16ms (0-60), 24ms (60-92)
        const stepRate = sceneLoadedRef.current ? 12 : current < 60 ? 16 : 24;
        if (delta >= stepRate) {
          lastTickTime = now;
          const next = current + 1;
          currentProgressRef.current = next;
          setLoadingProgress(next);

          if (next < 25) {
            setLoadingStage("Initializing 3D Studio...");
            setLoadingDetail("Loading project data & environment");
          } else if (next < 60) {
            setLoadingStage("Generating architectural geometry...");
            setLoadingDetail(
              `${latestDimsRef.current.widthInches || 180}" W × ${latestDimsRef.current.lengthInches || 144}" L room space`,
            );
          } else if (next < 90) {
            setLoadingStage("Compiling materials & shaders...");
            setLoadingDetail("Pre-rendering scene buffers");
          } else {
            setLoadingStage("Ready!");
            setLoadingDetail("Revealing 3D studio...");
          }
        }
      } else if (current >= 100 && !readyTriggeredRef.current) {
        readyTriggeredRef.current = true;
        isGlobal3DStudioReady = true;
        setLoadingStage("Ready!");
        setLoadingDetail("Revealing 3D studio...");
        setTimeout(() => {
          setIsSceneReady(true);
        }, 150);
        return;
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isSceneReady]); // ← only depends on isSceneReady, NOT isLoading

  // New feature states for 3D buttons
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [lightingPanelOpen, setLightingPanelOpen] = useState(
    propLightingPanelOpen ?? false,
  );

  useEffect(() => {
    if (typeof propLightingPanelOpen === "boolean") {
      setLightingPanelOpen(propLightingPanelOpen);
    }
  }, [propLightingPanelOpen]);
  const [lightingPreset, setLightingPreset] = useState<
    "daylight" | "evening" | "studio"
  >("daylight");
  const [lightingBrightness, setLightingBrightness] = useState(1.0);
  const [nudgeStep, setNudgeStep] = useState<number>(6);
  const [zoomPillOpen, setZoomPillOpen] = useState(false);

  const toggleAutoRotate = useCallback(() => {
    if (onToggleAutoRotate) {
      onToggleAutoRotate();
      return;
    }
    setAutoRotateState((prev) => {
      const next = !prev;
      autoRotateRef.current = next;
      return next;
    });
  }, [onToggleAutoRotate]);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    targetOpeningId?: string | null;
    targetObjectId?: string | null;
    targetSurface?: "wall" | "floor" | "ceiling" | null;
    targetWallName?: "north" | "south" | "east" | "west" | null;
  } | null>(null);
  const rightClickMovedRef = useRef(false);
  const lastContextMenuAtRef = useRef(0);
  const [isToolboxCollapsed, setIsToolboxCollapsed] = useState(false);
  const [showCeiling, setShowCeiling] = useState(propShowCeiling ?? false);
  const showCeilingRef = useRef(propShowCeiling ?? false);
  const [viewDropdownOpen, setViewDropdownOpen] = useState(false);

  useEffect(() => {
    if (typeof propShowCeiling === "boolean") {
      setShowCeiling(propShowCeiling);
      showCeilingRef.current = propShowCeiling;
    }
  }, [propShowCeiling]);

  useEffect(() => {
    showCeilingRef.current = showCeiling;
  }, [showCeiling]);

  // Three.js persistent core refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const onRoomViewCaptureRef = useRef(onRoomViewCapture);
  onRoomViewCaptureRef.current = onRoomViewCapture;
  const objectsGroupRef = useRef<THREE.Group | null>(null);
  const roomGroupRef = useRef<THREE.Group | null>(null);
  const selectBoxRef = useRef<THREE.BoxHelper | null>(null);
  const selectedToolbarRef = useRef<HTMLDivElement | null>(null);
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());

  // Validation landmark light references
  const landmarkGroupRef = useRef<THREE.Group | null>(null);
  const landmarkWorldPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const landmarkCalloutRef = useRef<HTMLDivElement | null>(null);
  const activeAlertRef = useRef<DesignValidationIssue | null>(null);
  activeAlertRef.current = activeValidationAlert ?? null;

  // Dynamic light references
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const skyFillRef = useRef<THREE.DirectionalLight | null>(null);

  // Mesh map by object ID for sub-millisecond transforms
  const meshMapRef = useRef<Map<string, { group: THREE.Group; hash: string }>>(
    new Map(),
  );

  // Textures and Shared Materials
  const texturesRef = useRef<{
    floorMap?: THREE.CanvasTexture;
    floorRough?: THREE.CanvasTexture;
    backsplashTex?: THREE.CanvasTexture;
    marbleTex?: THREE.Texture;
    wallTex?: THREE.CanvasTexture | THREE.Texture;
    customCeilingTex?: THREE.Texture;
    customCeilingBumpTex?: THREE.Texture;
    customCeilingNormalTex?: THREE.Texture;
    customCeilingDispTex?: THREE.Texture;
    customCeilingEmissiveTex?: THREE.Texture;
    customCeilingRoughTex?: THREE.Texture;
    customCeilingBlueprint?: CustomCeilingBlueprint;
    customFloorTex?: THREE.Texture;
    customWallTex?: THREE.Texture;
    customBacksplashTex?: THREE.Texture;
  }>({});
  const uploadedCountertopTextureRef = useRef<THREE.Texture | null>(null);

  const sharedMatsRef = useRef<{
    cabinetMat?: THREE.MeshStandardMaterial;
    countertopMat?: THREE.MeshStandardMaterial;
    brassMat?: THREE.MeshStandardMaterial;
    stainlessMat?: THREE.MeshStandardMaterial;
    toeMat?: THREE.MeshStandardMaterial;
    glassMat?: THREE.MeshPhysicalMaterial;
    porcelainMat?: THREE.MeshStandardMaterial;
    chromeMat?: THREE.MeshStandardMaterial;
    darkMetalMat?: THREE.MeshStandardMaterial;
    warmLightMat?: THREE.MeshStandardMaterial;
    whiteBodyMat?: THREE.MeshStandardMaterial;
    wallMat?: THREE.MeshStandardMaterial;
  }>({});

  // Refs for animation loop syncing (Strict Mode safe)
  const latestObjectsRef = useRef<DesignObject[]>(objects);
  const latestDimsRef = useRef<RoomDimensions>(dimensions);
  const latestMatsRef = useRef<MaterialPalette>(materials);
  const latestOpeningsRef = useRef<WallOpening[]>(openings);
  const latestHardwareRef = useRef<string>(selectedHardware);
  const latestSelectedRef = useRef<string | null>(selectedObjectId);
  const latestSelectedOpeningRef = useRef<string | null>(
    selectedOpeningId || null,
  );
  const latestSelectedSurfaceRef = useRef<"wall" | "floor" | "ceiling" | null>(
    selectedSurface || null,
  );
  const clickedWallRef = useRef<"north" | "south" | "east" | "west" | null>(
    null,
  );
  const dirtyRef = useRef(true);
  const roomDirtyRef = useRef(false);
  const keysDownRef = useRef<{ [k: string]: boolean }>({});
  const onUpdateObjectRef = useRef(onUpdateObject);
  onUpdateObjectRef.current = onUpdateObject;
  const syncWhileDraggingRef = useRef(syncWhileDragging);
  syncWhileDraggingRef.current = syncWhileDragging;
  const onInteractionStartRef = useRef(onInteractionStart);
  onInteractionStartRef.current = onInteractionStart;
  const onInteractionEndRef = useRef(onInteractionEnd);
  onInteractionEndRef.current = onInteractionEnd;
  // Live transform of the object under the cursor. Re-applied after every
  // object sync so a (throttled, slightly older) state update can never pull
  // the dragged mesh back behind the cursor.
  const liveDragRef = useRef<{
    id: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
  } | null>(null);
  const applyLiveDrag = () => {
    const live = liveDragRef.current;
    if (!live) return;
    const entry = meshMapRef.current.get(live.id);
    if (!entry) return;
    entry.group.position.set(live.x, live.y, live.z);
    entry.group.rotation.y = live.rotY;
    if (selectBoxRef.current) selectBoxRef.current.update();
  };
  const applyLiveDragRef = useRef(applyLiveDrag);
  applyLiveDragRef.current = applyLiveDrag;
  const onDeleteObjectRef = useRef(onDeleteObject);
  onDeleteObjectRef.current = onDeleteObject;
  const onSelectObjectRef = useRef(onSelectObject);
  onSelectObjectRef.current = onSelectObject;
  const onSelectOpeningRef = useRef(onSelectOpening);
  onSelectOpeningRef.current = onSelectOpening;
  const onUpdateOpeningRef = useRef(onUpdateOpening);
  onUpdateOpeningRef.current = onUpdateOpening;
  const onDeleteOpeningRef = useRef(onDeleteOpening);
  onDeleteOpeningRef.current = onDeleteOpening;
  const onAddOpeningRef = useRef(onAddOpening);
  onAddOpeningRef.current = onAddOpening;
  const onAddDesignObjectRef = useRef(onAddDesignObject);
  onAddDesignObjectRef.current = onAddDesignObject;
  const onSelectSurfaceRef = useRef(onSelectSurface);
  onSelectSurfaceRef.current = onSelectSurface;
  const onToggleRightPanelRef = useRef(onToggleRightPanel);
  onToggleRightPanelRef.current = onToggleRightPanel;
  const onPickSceneTargetRef = useRef(onPickSceneTarget);
  onPickSceneTargetRef.current = onPickSceneTarget;
  const commentPinsRef = useRef(commentPins);
  commentPinsRef.current = commentPins;
  const commentPinElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    const previousTexture = uploadedCountertopTextureRef.current;
    if (previousTexture) {
      uploadedCountertopTextureRef.current = null;
      const mats = sharedMatsRef.current;
      const fallbackTexture = createCountertopTexture(
        latestMatsRef.current?.countertop?.id ||
          latestMatsRef.current?.countertop?.name ||
          "calacatta",
        latestMatsRef.current?.countertop?.color || "#F1F0EA",
      );
      texturesRef.current.marbleTex = fallbackTexture;
      if (mats.countertopMat) {
        mats.countertopMat.map = fallbackTexture;
        mats.countertopMat.needsUpdate = true;
      }
      objectsGroupRef.current?.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const meshMaterials = Array.isArray(node.material)
          ? node.material
          : [node.material];
        meshMaterials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial) {
            if (material.userData.isCountertopSurface) {
              material.map = fallbackTexture;
              material.needsUpdate = true;
            } else if (material.userData.isCountertopEdge) {
              material.color.copy(
                getCountertopTextureAverageColor(
                  fallbackTexture,
                  material.color,
                ),
              );
            }
          }
        });
      });
      previousTexture.dispose();
      dirtyRef.current = true;
    }

    if (!uploadedCountertopFile) return;

    let cancelled = false;
    const objectUrl = URL.createObjectURL(uploadedCountertopFile);
    new THREE.TextureLoader().load(
      objectUrl,
      (texture) => {
        if (cancelled) {
          texture.dispose();
          return;
        }
        const maxAniso = rendererRef.current?.capabilities.getMaxAnisotropy() || 4;
        const enhancedSet = texture.image
          ? buildEnhancedSurfaceTextureSet(texture.image, "countertop", null, maxAniso)
          : null;
        const finalTex = enhancedSet ? enhancedSet.colorMap : texture;
        if (enhancedSet) texture.dispose();
        finalTex.colorSpace = THREE.SRGBColorSpace;
        finalTex.wrapS = THREE.MirroredRepeatWrapping;
        finalTex.wrapT = THREE.MirroredRepeatWrapping;
        finalTex.generateMipmaps = true;
        finalTex.minFilter = THREE.LinearMipmapLinearFilter;
        finalTex.magFilter = THREE.LinearFilter;
        finalTex.anisotropy = maxAniso;
        finalTex.needsUpdate = true;
        uploadedCountertopTextureRef.current = finalTex;
        texturesRef.current.marbleTex = finalTex;
        if (sharedMatsRef.current.countertopMat) {
          sharedMatsRef.current.countertopMat.color.setHex(0xffffff);
          sharedMatsRef.current.countertopMat.map = finalTex;
          sharedMatsRef.current.countertopMat.bumpMap = enhancedSet?.bumpMap || null;
          sharedMatsRef.current.countertopMat.bumpScale = enhancedSet ? 0.55 : 0;
          sharedMatsRef.current.countertopMat.needsUpdate = true;
        }
        objectsGroupRef.current?.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          const meshMaterials = Array.isArray(node.material)
            ? node.material
            : [node.material];
          meshMaterials.forEach((material) => {
            if (material instanceof THREE.MeshStandardMaterial) {
              if (material.userData.isCountertopSurface) {
                material.color.setHex(0xffffff);
                material.map = finalTex;
                material.bumpMap = enhancedSet?.bumpMap || null;
                material.bumpScale = enhancedSet ? 0.55 : 0;
                material.needsUpdate = true;
              } else if (material.userData.isCountertopEdge) {
                material.color.copy(
                  getCountertopTextureAverageColor(finalTex, material.color),
                );
              }
            }
          });
        });
        dirtyRef.current = true;
      },
      undefined,
      (error) => {
        if (!cancelled) {
          console.error("Could not apply the uploaded countertop image:", error);
        }
      },
    );
    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [uploadedCountertopFile]);

  useEffect(() => {
    const surfaceKeys = ["ceiling", "floor", "wall", "backsplash"] as const;
    const texturePropMap = {
      ceiling: "customCeilingTex",
      floor: "customFloorTex",
      wall: "customWallTex",
      backsplash: "customBacksplashTex",
    } as const;

    let cancelled = false;
    const objectUrls: string[] = [];
    const loader = new THREE.TextureLoader();
    let anyCleared = false;

    for (const key of surfaceKeys) {
      const source = uploadedSurfaceFiles[key];
      const texProp = texturePropMap[key];
      let textureUrl =
        projectId && source?.imageStoragePath
          ? kitchenApiUrl(
              `/projects/${encodeURIComponent(projectId)}/assets/texture?${new URLSearchParams({
                storagePath: source.imageStoragePath,
              })}`,
            )
          : source?.imageUrl;
      if (!textureUrl && source?.file) {
        textureUrl = URL.createObjectURL(source.file);
        objectUrls.push(textureUrl);
      }
      if (!textureUrl) {
        if (texturesRef.current[texProp]) {
          texturesRef.current[texProp]?.dispose();
          texturesRef.current[texProp] = undefined;
          anyCleared = true;
        }
        if (key === "ceiling") {
          texturesRef.current.customCeilingBumpTex?.dispose();
          texturesRef.current.customCeilingBumpTex = undefined;
          texturesRef.current.customCeilingNormalTex?.dispose();
          texturesRef.current.customCeilingNormalTex = undefined;
          texturesRef.current.customCeilingDispTex?.dispose();
          texturesRef.current.customCeilingDispTex = undefined;
          texturesRef.current.customCeilingEmissiveTex?.dispose();
          texturesRef.current.customCeilingEmissiveTex = undefined;
          texturesRef.current.customCeilingRoughTex?.dispose();
          texturesRef.current.customCeilingRoughTex = undefined;
          texturesRef.current.customCeilingBlueprint = undefined;
        }
        continue;
      }

      loader.load(
        textureUrl,
        (texture) => {
          if (cancelled) {
            texture.dispose();
            return;
          }
          const maxAniso = rendererRef.current?.capabilities.getMaxAnisotropy() || 4;
          const enhancedSet = texture.image
            ? buildEnhancedSurfaceTextureSet(
                texture.image,
                key,
                key === "ceiling" ? uploadedSurfaceFiles.ceilingModelSpec : null,
                maxAniso,
              )
            : null;
          const finalTex = enhancedSet ? enhancedSet.colorMap : texture;
          if (enhancedSet) texture.dispose();

          if (texturesRef.current[texProp]) {
            texturesRef.current[texProp]?.dispose();
          }
          texturesRef.current[texProp] = finalTex;
          if (key === "ceiling") {
            texturesRef.current.customCeilingBumpTex?.dispose();
            texturesRef.current.customCeilingBumpTex = enhancedSet?.bumpMap;
            texturesRef.current.customCeilingNormalTex?.dispose();
            texturesRef.current.customCeilingNormalTex = enhancedSet?.normalMap;
            texturesRef.current.customCeilingDispTex?.dispose();
            texturesRef.current.customCeilingDispTex = enhancedSet?.displacementMap;
            texturesRef.current.customCeilingEmissiveTex?.dispose();
            texturesRef.current.customCeilingEmissiveTex = enhancedSet?.emissiveMap;
            texturesRef.current.customCeilingRoughTex?.dispose();
            texturesRef.current.customCeilingRoughTex = enhancedSet?.roughnessMap;
            texturesRef.current.customCeilingBlueprint = enhancedSet?.blueprint;
          }
          roomDirtyRef.current = true;
        },
        undefined,
        (error) => {
          if (!cancelled) {
            console.error(`Could not apply custom ${key} image:`, error);
          }
        },
      );
    }

    if (anyCleared) {
      roomDirtyRef.current = true;
    }

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [projectId, uploadedSurfaceFiles]);

  const isActiveRef = useRef(isActive);
  useEffect(() => {
    isActiveRef.current = isActive;
    if (isActive) {
      dirtyRef.current = true;
      roomDirtyRef.current = true;
      const syncViewport = () => {
        const mount = mountRef.current;
        const container = containerRef.current || mount;
        if (container && cameraRef.current && rendererRef.current) {
          const w = container.clientWidth || mount?.clientWidth || 0;
          const h = container.clientHeight || mount?.clientHeight || 0;
          if (w > 0 && h > 0) {
            cameraRef.current.aspect = w / h;
            cameraRef.current.updateProjectionMatrix();
            rendererRef.current.setSize(w, h, true);
            rendererRef.current.domElement.style.width = "100%";
            rendererRef.current.domElement.style.height = "100%";
            rendererRef.current.domElement.style.display = "block";
            if (sceneRef.current) {
              rendererRef.current.render(sceneRef.current, cameraRef.current);
            }
          }
        }
      };
      syncViewport();
      const frameId = requestAnimationFrame(syncViewport);
      const timerId = setTimeout(syncViewport, 60);
      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(timerId);
      };
    }
  }, [isActive]);

  // Real-time Ceiling / Room Height Adjusters
  const handleAdjustCeilingHeight = (deltaInches: number) => {
    if (!onUpdateDimensions) return;
    const newHeight = Math.max(
      84,
      Math.min(180, dimensions.heightInches + deltaInches),
    );
    onUpdateDimensions({ ...dimensions, heightInches: newHeight });
  };

  const handleSetCeilingHeight = (heightInches: number) => {
    if (!onUpdateDimensions) return;
    onUpdateDimensions({ ...dimensions, heightInches });
  };

  // Sync objects, selections, and hardware without rebuilding the room shell
  useEffect(() => {
    latestObjectsRef.current = objects;
    latestHardwareRef.current = selectedHardware;
    latestSelectedRef.current = selectedObjectId;
    latestSelectedOpeningRef.current = selectedOpeningId || null;
    latestSelectedSurfaceRef.current = selectedSurface || null;
    dirtyRef.current = true;

    // Immediate synchronous object sync on incoming data (eliminates multi-frame delay)
    if (objectsGroupRef.current && sceneRef.current && sharedMatsRef.current) {
      dirtyRef.current = false;
      syncObjects(
        objectsGroupRef.current,
        sceneRef.current,
        objects,
        latestDimsRef.current,
        latestMatsRef.current,
        selectedObjectId,
        meshMapRef.current,
        selectBoxRef,
        sharedMatsRef.current,
        activeToolRef.current === "view",
        selectedOpeningId || null,
        selectedSurface || null,
        roomGroupRef.current,
        clickedWallRef.current,
        uploadedCountertopTextureRef.current,
      );
      applyLiveDragRef.current();
      if (rendererRef.current && cameraRef.current) {
        try {
          rendererRef.current.compile(sceneRef.current, cameraRef.current);
        } catch {
          // ignore
        }
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
      if (!isLoading && webGlReadyRef.current) {
        sceneLoadedRef.current = true;
      }
    }
  }, [
    objects,
    selectedHardware,
    selectedObjectId,
    selectedOpeningId,
    selectedSurface,
    isLoading,
  ]);

  // Landmark light and camera glide for Active Fit Alert / Validation Issue
  useEffect(() => {
    if (!activeValidationAlert) {
      if (landmarkGroupRef.current && sceneRef.current) {
        sceneRef.current.remove(landmarkGroupRef.current);
        landmarkGroupRef.current = null;
      }
      return;
    }

    const dims = latestDimsRef.current;
    const roomW = dims.widthInches;
    const roomL = dims.lengthInches;
    const offsetX = -roomW / 2;
    const offsetZ = -roomL / 2;

    let ptX = activeValidationAlert.point?.x;
    let ptY = activeValidationAlert.point?.y;
    let ptZ = activeValidationAlert.point?.z;

    if (ptX === undefined || ptZ === undefined) {
      if (activeValidationAlert.objectId) {
        const obj = objects.find(
          (o) => o.id === activeValidationAlert.objectId,
        );
        if (obj) {
          const isRot = obj.rotation === 90 || obj.rotation === 270;
          const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
          const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;
          ptX = obj.position.x + effW / 2;
          ptZ = obj.position.z + effD / 2;
          ptY = obj.position.y + (obj.dimensions.height || 36) / 2;
        }
      }
    }

    if (ptX === undefined || ptZ === undefined) return;

    const worldX = offsetX + ptX;
    const worldZ = offsetZ + ptZ;
    const worldY = ptY ?? 34;
    landmarkWorldPosRef.current.set(worldX, worldY, worldZ);

    if (sceneRef.current) {
      if (landmarkGroupRef.current) {
        sceneRef.current.remove(landmarkGroupRef.current);
        landmarkGroupRef.current = null;
      }

      const lGroup = new THREE.Group();
      lGroup.name = "validationLandmarkGroup";
      lGroup.position.set(worldX, 0, worldZ);

      const isError = activeValidationAlert.severity === "error";
      const mainColor = isError ? 0xef4444 : 0xf59e0b;
      const lightColor = isError ? 0xff3b30 : 0xffaa00;

      // 1. Vertical Light Column / Beacon Pillar
      const pillarH = Math.max(dims.heightInches || 108, 140);
      const pillarGeo = new THREE.CylinderGeometry(
        2.5,
        6,
        pillarH,
        16,
        1,
        true,
      );
      const pillarMat = new THREE.MeshBasicMaterial({
        color: mainColor,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.y = pillarH / 2;
      lGroup.add(pillar);

      // Inner intense core beam
      const coreGeo = new THREE.CylinderGeometry(0.6, 1.2, pillarH, 8, 1, true);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = pillarH / 2;
      lGroup.add(core);

      // 2. Pulsing Ground Target Rings
      const ringMat1 = new THREE.MeshBasicMaterial({
        color: mainColor,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring1 = new THREE.Mesh(new THREE.RingGeometry(8, 10, 32), ringMat1);
      ring1.name = "landmarkRing1";
      ring1.rotation.x = -Math.PI / 2;
      ring1.position.y = 0.5;
      lGroup.add(ring1);

      const ringMat2 = new THREE.MeshBasicMaterial({
        color: mainColor,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring2 = new THREE.Mesh(
        new THREE.RingGeometry(18, 19.5, 32),
        ringMat2,
      );
      ring2.name = "landmarkRing2";
      ring2.rotation.x = -Math.PI / 2;
      ring2.position.y = 0.5;
      lGroup.add(ring2);

      // 3. Dynamic Three.js PointLight
      const pLight = new THREE.PointLight(lightColor, 4.5, 200, 1.2);
      pLight.position.set(0, Math.max(20, worldY), 0);
      lGroup.add(pLight);

      // 4. Floating Animated Landmark Diamond
      const diamondGeo = new THREE.OctahedronGeometry(3.5, 0);
      const diamondMat = new THREE.MeshStandardMaterial({
        color: mainColor,
        emissive: mainColor,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.5,
      });
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.name = "landmarkDiamond";
      diamond.position.y = Math.max(30, worldY);
      lGroup.add(diamond);

      sceneRef.current.add(lGroup);
      landmarkGroupRef.current = lGroup;
    }

    // Camera Glide: aim camera at landmark
    const s = controlsStateRef.current;
    const targetPoint = new THREE.Vector3(worldX, Math.max(20, worldY), worldZ);
    const curDist = s.camPos.distanceTo(targetPoint);
    if (curDist > 240 || curDist < 40) {
      s.camPos.set(worldX + 60, Math.max(55, worldY + 40), worldZ + 60);
    }
    const camDir = targetPoint.clone().sub(s.camPos).normalize();
    s.yaw = Math.atan2(-camDir.x, -camDir.z);
    s.pitch = Math.asin(Math.max(-0.95, Math.min(0.95, camDir.y)));
    s.orbitYaw = s.yaw;
    s.orbitPitch = s.pitch;
  }, [activeValidationAlert, objects]);

  // Track project loading state from parent/DB
  useEffect(() => {
    if (isLoading) {
      // New project load — reset everything for a fresh 0→100 sequence
      sceneLoadedRef.current = false;
      readyTriggeredRef.current = false;
      currentProgressRef.current = 0;
      setLoadingProgress(0);
      setIsSceneReady(false);
      setLoadingStage("Loading project data & resources...");
      setLoadingDetail("Fetching project from database");
    } else {
      // API finished — mark scene as loaded so the ticker sprints from wherever it is to 100
      if (webGlReadyRef.current) {
        sceneLoadedRef.current = true;
      }
    }
    // Keep ref in sync for the ticker closure
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  // Sync room shell geometry ONLY when dimensions or openings change
  useEffect(() => {
    latestDimsRef.current = dimensions;
    latestOpeningsRef.current = openings;
    roomDirtyRef.current = true;
  }, [dimensions, openings]);

  // Keep latest materials ref strictly in sync with incoming materials
  useEffect(() => {
    latestMatsRef.current = materials;
  }, [materials]);

  // Dynamic Lighting preset effect
  useEffect(() => {
    const ambient = ambientLightRef.current;
    const hemi = hemiLightRef.current;
    const sun = sunLightRef.current;
    const sky = skyFillRef.current;
    if (!ambient || !hemi || !sun || !sky) return;

    sun.shadow.bias = -0.00005;
    sun.shadow.normalBias = 0.04;

    if (lightingPreset === "daylight") {
      ambient.color.set(0xfff8f2);
      ambient.intensity = 0.75 * lightingBrightness;
      hemi.color.set(0xfffbf5);
      hemi.groundColor.set(0xe2e8f0);
      hemi.intensity = 0.85 * lightingBrightness;
      sun.color.set(0xfffaec);
      sun.intensity = 1.35 * lightingBrightness;
      sun.position.set(160, 320, 220);
      sky.color.set(0xe2e8f0);
      sky.intensity = 0.4 * lightingBrightness;
    } else if (lightingPreset === "evening") {
      ambient.color.set(0xffe2cc);
      ambient.intensity = 0.5 * lightingBrightness;
      hemi.color.set(0xffcca0);
      hemi.groundColor.set(0x1e293b);
      hemi.intensity = 0.6 * lightingBrightness;
      sun.color.set(0xff9944);
      sun.intensity = 0.8 * lightingBrightness;
      sun.position.set(220, 140, 180);
      sky.color.set(0x475569);
      sky.intensity = 0.3 * lightingBrightness;
    } else if (lightingPreset === "studio") {
      ambient.color.set(0xffffff);
      ambient.intensity = 0.9 * lightingBrightness;
      hemi.color.set(0xffffff);
      hemi.groundColor.set(0xdfe7ec);
      hemi.intensity = 1.0 * lightingBrightness;
      sun.color.set(0xffffff);
      sun.intensity = 1.5 * lightingBrightness;
      sun.position.set(120, 340, 140);
      sky.color.set(0xe0f2fe);
      sky.intensity = 0.5 * lightingBrightness;
    }
    if (walkthrough) {
      // The environment map supplies soft fill; flat ambient washes it out.
      ambient.intensity *= WALK_AMBIENT_SCALE;
      hemi.intensity *= WALK_HEMI_SCALE;
    }
  }, [lightingPreset, lightingBrightness, walkthrough]);

  const handleNudge = useCallback(
    (obj: DesignObject, dx: number, dz: number) => {
      if (!onUpdateObjectRef.current) return;
      const dims = latestDimsRef.current;

      const isWallMounted =
        isWallMountedItem(obj) ||
        isWallCabinetItem(obj) ||
        isChimneyItem(obj) ||
        isWallDecorItem(obj);
      if (isWallMounted) {
        const snapped = snapWallCabinetToWall(
          obj,
          obj.position.x + dx,
          obj.position.z + dz,
          dims.widthInches,
          dims.lengthInches,
          latestObjectsRef.current,
          dims.activeWalls,
          obj.rotation === 90
            ? "west"
            : obj.rotation === 270
              ? "east"
              : obj.rotation === 180
                ? "south"
                : "north",
        );
        if (false as any)
          snapWallCabinetToWall(
            obj,
            obj.position.x + dx,
            obj.position.z + dz,
            dims.widthInches,
            dims.lengthInches,
            latestObjectsRef.current,
          );
        onUpdateObjectRef.current(obj.id, {
          rotation: snapped.rotation,
          position: {
            ...obj.position,
            x: snapped.x,
            y: snapped.y,
            z: snapped.z,
          },
        });
        return;
      }

      const isWallActive = (wall: "north" | "south" | "east" | "west") =>
        dims.activeWalls
          ? Boolean(dims.activeWalls[wall])
          : dims.layoutType !== "empty";
      const hasAnyWall =
        isWallActive("north") ||
        isWallActive("south") ||
        isWallActive("east") ||
        isWallActive("west");

      const isPillar =
        (obj.category as any) === "pillar" ||
        obj.catalogId.includes("pillar") ||
        obj.catalogId.includes("column") ||
        obj.catalogId.includes("bumpout");

      const origW = obj.dimensions.width;
      const origD = obj.dimensions.depth;

      let curRot = obj.rotation || 0;
      let newRot = curRot;

      const isCurRot = curRot === 90 || curRot === 270;
      const curEffW = isCurRot ? origD : origW;
      const curEffD = isCurRot ? origW : origD;

      let newX = obj.position.x + dx;
      let newZ = obj.position.z + dz;

      // Auto-rotate items according to wall so doors/front are always accessible from the inside room:
      // North wall -> 0Â° (doors face South into room)
      // East wall -> 270Â° (doors face West into room)
      // South wall -> 180Â° (doors face North into room)
      // West wall -> 90Â° (doors face East into room)
      if (!isPillar) {
        const distN = newZ;
        const distS = dims.lengthInches - (newZ + curEffD);
        const distW = newX;
        const distE = dims.widthInches - (newX + curEffW);

        const snapWallThreshold = 14;
        if (
          distN <= snapWallThreshold ||
          distS <= snapWallThreshold ||
          distW <= snapWallThreshold ||
          distE <= snapWallThreshold
        ) {
          const minDist = Math.min(distN, distS, distW, distE);
          if (minDist === distN) newRot = 0;
          else if (minDist === distE) newRot = 270;
          else if (minDist === distS) newRot = 180;
          else if (minDist === distW) newRot = 90;
        }
      }

      const nextIsRot = newRot === 90 || newRot === 270;
      const effW = nextIsRot ? origD : origW;
      const effD = nextIsRot ? origW : origD;

      const maxW = Math.max(0, dims.widthInches - effW);
      const maxL = Math.max(0, dims.lengthInches - effD);
      newX = Math.max(0, Math.min(maxW, Math.round(newX)));
      newZ = Math.max(0, Math.min(maxL, Math.round(newZ)));

      const otherObjects = latestObjectsRef.current.filter(
        (o) => o.id !== obj.id,
      );
      const newY = calculateStackedElevation(
        {
          ...obj,
          rotation: newRot,
          position: { ...obj.position, y: undefined },
        },
        newX,
        newZ,
        otherObjects,
      );

      onUpdateObjectRef.current(obj.id, {
        rotation: newRot,
        position: { ...obj.position, x: newX, y: newY, z: newZ },
      });
    },
    [],
  );

  const handleRotate = useCallback(
    (obj: DesignObject, deltaDeg: number = 90) => {
      if (!onUpdateObjectRef.current) return;
      const dims = latestDimsRef.current;

      const nextRot = ((obj.rotation || 0) + deltaDeg) % 360;
      const finalRot = nextRot < 0 ? nextRot + 360 : nextRot;
      const nextIsRot = finalRot === 90 || finalRot === 270;
      const effW = nextIsRot ? obj.dimensions.depth : obj.dimensions.width;
      const effD = nextIsRot ? obj.dimensions.width : obj.dimensions.depth;

      const maxW = Math.max(0, dims.widthInches - effW);
      const maxL = Math.max(0, dims.lengthInches - effD);
      let newX = Math.max(0, Math.min(maxW, obj.position.x));
      let newZ = Math.max(0, Math.min(maxL, obj.position.z));

      const otherObjects = latestObjectsRef.current.filter(
        (o) => o.id !== obj.id,
      );
      const newY = calculateStackedElevation(
        {
          ...obj,
          rotation: finalRot,
          position: { ...obj.position, y: undefined },
        },
        newX,
        newZ,
        otherObjects,
      );

      onUpdateObjectRef.current(obj.id, {
        rotation: finalRot,
        position: { ...obj.position, x: newX, y: newY, z: newZ },
      });
      toast.success(`Rotated ${obj.name} to ${finalRot}Â°`);
    },
    [],
  );

  const handleElevate = useCallback((obj: DesignObject, dy: number) => {
    if (!onUpdateObjectRef.current) return;
    const currentY = typeof obj.position.y === "number" ? obj.position.y : 0;
    const newY = Math.max(
      0,
      Math.min(latestDimsRef.current.heightInches - 12, currentY + dy),
    );
    onUpdateObjectRef.current(obj.id, {
      position: { ...obj.position, y: newY },
    });
    toast.success(`Adjusted height to ${newY}"`);
  }, []);

  const handleDelete = useCallback((obj: DesignObject) => {
    if (!onDeleteObjectRef.current) return;
    onDeleteObjectRef.current(obj.id);
    onSelectObjectRef.current(null);
    toast.success(`Removed ${obj.name}`);
  }, []);

  // Keyboard navigation & Object transformation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPresentationMode) return;
      if (
        (e.target as HTMLElement)?.tagName === "INPUT" ||
        (e.target as HTMLElement)?.tagName === "TEXTAREA"
      )
        return;

      if (walkthrough) {
        // View-only: keys move the visitor, never an item.
        if (WALK_KEYS.has(e.code)) {
          e.preventDefault();
          keysDownRef.current[e.code] = true;
        }
        return;
      }

      const selId = latestSelectedRef.current;
      const currentObj = selId
        ? latestObjectsRef.current.find((o) => o.id === selId)
        : null;

      // Opening Keyboard Controls
      const selOpId = latestSelectedOpeningRef.current;
      const currentOp = selOpId
        ? latestOpeningsRef.current.find((o) => o.id === selOpId)
        : null;
      if (currentOp) {
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          const step = stepOpeningAlongWalls(
            currentOp,
            -2,
            latestDimsRef.current,
          );
          onUpdateOpeningRef.current?.({
            ...currentOp,
            wall: step.wall,
            offsetInches: step.offsetInches,
            offset: step.offsetInches,
          });
          return;
        }
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          const step = stepOpeningAlongWalls(
            currentOp,
            2,
            latestDimsRef.current,
          );
          onUpdateOpeningRef.current?.({
            ...currentOp,
            wall: step.wall,
            offsetInches: step.offsetInches,
            offset: step.offsetInches,
          });
          return;
        }
        if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          const rotated = rotateOpeningToNextWall(
            currentOp,
            latestDimsRef.current,
            "cw",
          );
          onUpdateOpeningRef.current?.({
            ...currentOp,
            wall: rotated.wall,
            offsetInches: rotated.offsetInches,
            offset: rotated.offsetInches,
          });
          toast.success(`Rotated to ${rotated.wall.toUpperCase()} wall`);
          return;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          onDeleteOpeningRef.current?.(currentOp.id);
          onSelectOpeningRef.current?.(null);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          onSelectOpeningRef.current?.(null);
          return;
        }
      }

      if (activeToolRef.current !== "view" && currentObj) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          handleNudge(currentObj, -2, 0);
          return;
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          handleNudge(currentObj, 2, 0);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          handleNudge(currentObj, 0, -2);
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          handleNudge(currentObj, 0, 2);
          return;
        }
        if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          handleRotate(currentObj, 90);
          return;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          handleDelete(currentObj);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          onSelectObjectRef.current(null);
          return;
        }
      }

      keysDownRef.current[e.code] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current[e.code] = false;
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [handleNudge, handleRotate, handleDelete]);

  // Camera Controls State: Unbounded 360° Architectural Navigation (Inside & Outside)
  const isInitInside = walkthrough || initialCameraMode === "inside";
  const initRoomW = dimensions?.widthInches || 180;
  const initRoomL = dimensions?.lengthInches || 144;
  const initRoomH = dimensions?.heightInches || 108;
  const initHalfL = initRoomL / 2;
  const initInsideEyeH = Math.min(initRoomH - 12, walkthrough ? WALK_EYE_HEIGHT : 52);
  // A walkthrough never inherits the editor's camera.
  const savedCamInit = walkthrough ? null : savedGlobalCameraState;
  // Standing at the exact center of the room (x = 0, z = 0, eye level y) looking North
  const initInsidePos = new THREE.Vector3(0, initInsideEyeH, 0);
  const initInsideTarget = new THREE.Vector3(0, initInsideEyeH - 4, -100);

  const controlsStateRef = useRef<{
    isRotating: boolean;
    isPanning: boolean;
    lastMouseX: number;
    lastMouseY: number;
    // Unified smooth 3D camera state
    isFirstPerson: boolean;
    camPos: THREE.Vector3;
    camTarget: THREE.Vector3;
    currentPos: THREE.Vector3;
    currentTarget: THREE.Vector3;
    yaw: number;
    pitch: number;
    orbitYaw: number;
    orbitPitch: number;
    radius: number;
    orbitTarget: THREE.Vector3;
    // Compatibility fields
    theta: number;
    phi: number;
    dolly: number;
    eyeHeight: number;
    panOffset: THREE.Vector3;
    target: THREE.Vector3;
    customTargetY: number | null;
  }>({
    isRotating: false,
    isPanning: false,
    lastMouseX: 0,
    lastMouseY: 0,
    isFirstPerson: savedCamInit
      ? savedCamInit.isFirstPerson
      : isInitInside,
    camPos: savedCamInit
      ? new THREE.Vector3(
          savedCamInit.camPos.x,
          savedCamInit.camPos.y,
          savedCamInit.camPos.z,
        )
      : isInitInside
        ? initInsidePos.clone()
        : new THREE.Vector3(0, 75, 260),
    camTarget: savedCamInit
      ? new THREE.Vector3(
          savedCamInit.camTarget.x,
          savedCamInit.camTarget.y,
          savedCamInit.camTarget.z,
        )
      : isInitInside
        ? initInsideTarget.clone()
        : new THREE.Vector3(0, 45, 0),
    currentPos: savedCamInit
      ? new THREE.Vector3(
          savedCamInit.currentPos.x,
          savedCamInit.currentPos.y,
          savedCamInit.currentPos.z,
        )
      : isInitInside
        ? initInsidePos.clone()
        : new THREE.Vector3(0, 75, 260),
    currentTarget: savedCamInit
      ? new THREE.Vector3(
          savedCamInit.currentTarget.x,
          savedCamInit.currentTarget.y,
          savedCamInit.currentTarget.z,
        )
      : isInitInside
        ? initInsideTarget.clone()
        : new THREE.Vector3(0, 45, 0),
    yaw: savedCamInit ? savedCamInit.yaw : 0,
    pitch: savedCamInit
      ? savedCamInit.pitch
      : isInitInside
        ? -0.06
        : -0.1149,
    orbitYaw: savedCamInit ? savedCamInit.orbitYaw : 0,
    orbitPitch: savedCamInit
      ? savedCamInit.orbitPitch
      : isInitInside
        ? 0.06
        : 0.1149,
    radius: savedCamInit
      ? savedCamInit.radius
      : isInitInside
        ? 35
        : 261.7,
    orbitTarget: savedCamInit
      ? new THREE.Vector3(
          savedCamInit.orbitTarget.x,
          savedCamInit.orbitTarget.y,
          savedCamInit.orbitTarget.z,
        )
      : isInitInside
        ? new THREE.Vector3(0, initInsideEyeH - 6, 0)
        : new THREE.Vector3(0, 45, 0),
    theta: 0,
    phi: isInitInside ? 1.5 : 1.35,
    dolly: 0,
    eyeHeight: savedCamInit
      ? savedCamInit.eyeHeight
      : isInitInside
        ? initInsideEyeH
        : 56,
    panOffset: new THREE.Vector3(0, 0, 0),
    target: savedCamInit
      ? new THREE.Vector3(
          savedCamInit.orbitTarget.x,
          savedCamInit.orbitTarget.y,
          savedCamInit.orbitTarget.z,
        )
      : isInitInside
        ? new THREE.Vector3(0, initInsideEyeH - 6, 0)
        : new THREE.Vector3(0, 45, 0),
    customTargetY: isInitInside ? initInsideEyeH : null,
  });

  const onScaleChangeRef = useRef(onScaleChange);
  onScaleChangeRef.current = onScaleChange;

  const emitZoomScale = useCallback(() => {
    if (!onScaleChangeRef.current) return;
    const s = controlsStateRef.current;
    const baseRadius = 275;
    const r = s.isFirstPerson ? 60 : Math.max(20, s.radius);
    const pct = Math.max(25, Math.min(300, Math.round((baseRadius / r) * 100)));
    onScaleChangeRef.current(pct);
  }, []);

  // Forward/backward continuous fly navigation along view ray (never changes cursor center or direction when crossing walls)
  const zoomForward = useCallback((amount: number) => {
    if (isPresentationMode) return;
    const s = controlsStateRef.current;
    const roomW = latestDimsRef.current.widthInches || 180;
    const roomL = latestDimsRef.current.lengthInches || 144;
    const roomH = latestDimsRef.current.heightInches || 108;
    const halfW = roomW / 2;
    const halfL = roomL / 2;
    const wallThick = 5.5;
    const punchBuffer = 8.0;

    const isInsideNow =
      Math.abs(s.camPos.x) < halfW &&
      Math.abs(s.camPos.z) < halfL &&
      s.camPos.y < roomH;

    // Strict maximum zoom-out limit: prevent zooming out too much beyond the house
    const maxZoomDistance = Math.max(roomW, roomL) * 4.5;
    const houseCenter = new THREE.Vector3(0, (roomH || 108) * 0.42, 0);

    if (amount < 0) {
      const curDist = s.camPos.distanceTo(houseCenter);
      if (curDist >= maxZoomDistance) {
        return; // already at maximum zoom-out distance
      }
    }

    const stepAmount = isInsideNow ? amount * 0.25 : amount;

    // Movement strictly follows view ray (s.yaw, s.pitch)
    const cosP = Math.cos(s.pitch);
    const fwdX = -Math.sin(s.yaw) * cosP;
    const fwdY = Math.sin(s.pitch);
    const fwdZ = -Math.cos(s.yaw) * cosP;

    const prevX = s.camPos.x;
    const prevZ = s.camPos.z;
    let nextX = s.camPos.x + fwdX * stepAmount;
    let nextY = Math.max(6, s.camPos.y + fwdY * stepAmount);
    let nextZ = s.camPos.z + fwdZ * stepAmount;

    // Clamp backward zoom movement to maxZoomDistance when outside
    if (amount < 0 && !isInsideNow) {
      const nextVec = new THREE.Vector3(nextX, nextY, nextZ);
      const nextDist = nextVec.distanceTo(houseCenter);
      if (nextDist > maxZoomDistance) {
        const dir = nextVec.sub(houseCenter).normalize();
        const clamped = houseCenter
          .clone()
          .add(dir.multiplyScalar(maxZoomDistance));
        nextX = clamped.x;
        nextY = Math.max(6, clamped.y);
        nextZ = clamped.z;
      }
    }
    s.camPos.set(nextX, nextY, nextZ);

    const isInsideAfter =
      Math.abs(s.camPos.x) < halfW &&
      Math.abs(s.camPos.z) < halfL &&
      s.camPos.y < roomH;
    s.isFirstPerson = isInsideAfter;

    // Look target strictly continues forward along view ray in ALL views (ZERO direction change across any wall!)
    s.camTarget.set(
      s.camPos.x + fwdX * 100,
      s.camPos.y + fwdY * 100,
      s.camPos.z + fwdZ * 100,
    );

    // Keep spherical orbit state in exact 1:1 synchronization with camPos
    const diff = s.camPos.clone().sub(houseCenter);
    s.radius = Math.max(25, diff.length());
    if (!isInsideAfter) {
      s.orbitTarget.copy(houseCenter);
      s.orbitYaw = Math.atan2(diff.x, diff.z);
      const minFloorPitch = Math.asin(
        Math.max(-0.98, Math.min(0.98, (6.0 - houseCenter.y) / s.radius)),
      );
      s.orbitPitch = Math.max(
        minFloorPitch,
        Math.asin(
          Math.max(
            -0.99,
            Math.min(0.99, (s.camPos.y - houseCenter.y) / s.radius),
          ),
        ),
      );
    }

    s.eyeHeight = s.camPos.y;

    s.currentPos.copy(s.camPos);
    s.currentTarget.copy(s.camTarget);
  }, []);

  // Set Front Wall View: displays front (North) wall straight on instead of diagonal corner view
  const setFrontWallView = useCallback(() => {
    const s = controlsStateRef.current;
    cameraViewModeRef.current = "outside";
    setCameraViewMode("outside");
    const roomW = latestDimsRef.current.widthInches || 180;
    const roomL = latestDimsRef.current.lengthInches || 144;
    const roomH = latestDimsRef.current.heightInches || 108;
    const maxDim = Math.max(roomW, roomL);

    const mount = mountRef.current;
    const container = containerRef.current || mount;
    const aspect =
      container && container.clientHeight > 0
        ? container.clientWidth / container.clientHeight
        : 1.6;
    const aspectMultiplier = aspect < 1.4 ? Math.max(1.0, 1.45 / aspect) : 1.0;

    s.isFirstPerson = false;
    s.orbitYaw = 0;
    s.orbitPitch = 0.28;
    s.radius = Math.round(maxDim * 1.55 * aspectMultiplier);
    s.orbitTarget.set(0, (roomH || 108) * 0.42, 0);
    s.eyeHeight = s.orbitTarget.y;
    s.customTargetY = null;

    const cosP = Math.cos(s.orbitPitch);
    s.camPos.set(
      s.orbitTarget.x + s.radius * cosP * Math.sin(s.orbitYaw),
      s.orbitTarget.y + s.radius * Math.sin(s.orbitPitch),
      s.orbitTarget.z + s.radius * cosP * Math.cos(s.orbitYaw),
    );
    s.yaw = s.orbitYaw;
    s.pitch = -s.orbitPitch;

    const fwdX = -Math.sin(s.yaw) * cosP;
    const fwdY = Math.sin(s.pitch);
    const fwdZ = -Math.cos(s.yaw) * cosP;

    s.camTarget.set(
      s.camPos.x + fwdX * 100,
      s.camPos.y + fwdY * 100,
      s.camPos.z + fwdZ * 100,
    );
    s.currentPos.copy(s.camPos);
    s.currentTarget.copy(s.camTarget);

    emitZoomScale();
  }, [emitZoomScale]);

  const setFrontWallViewRef = useRef(setFrontWallView);
  setFrontWallViewRef.current = setFrontWallView;

  const switchToInsideView = useCallback(
    (silent = false) => {
      const s = controlsStateRef.current;
      cameraViewModeRef.current = "inside";
      setCameraViewMode("inside");
      const roomH = latestDimsRef.current.heightInches || 108;
      s.isFirstPerson = true;
      s.eyeHeight = Math.min(roomH - 12, walkthrough ? WALK_EYE_HEIGHT : 52);
      // Center of the room: x = 0, z = 0, eye level y looking North
      s.camPos.set(0, s.eyeHeight, 0);
      s.yaw = 0;
      s.pitch = -0.06;
      s.orbitYaw = s.yaw;
      s.orbitPitch = -s.pitch;
      const cp = Math.cos(s.pitch);
      s.camTarget.set(
        s.camPos.x - Math.sin(s.yaw) * cp * 100,
        s.camPos.y + Math.sin(s.pitch) * 100,
        s.camPos.z - Math.cos(s.yaw) * cp * 100,
      );
      s.currentPos.copy(s.camPos);
      s.currentTarget.copy(s.camTarget);
      emitZoomScale();
    },
    [emitZoomScale],
  );

  const switchToOutsideView = useCallback(() => {
    setFrontWallView();
  }, [setFrontWallView]);

  // Walkthrough: start like a visitor, just inside the door (on free floor)
  // and facing into the room.
  useEffect(() => {
    if (!walkthrough) return;
    const s = controlsStateRef.current;
    const dims = latestDimsRef.current;
    const pose = walkStartPose(dims, latestObjectsRef.current, latestOpeningsRef.current);
    const eye = Math.min((dims.heightInches || 108) - 12, WALK_EYE_HEIGHT);
    s.isFirstPerson = true;
    s.eyeHeight = eye;
    s.camPos.set(pose.x, eye, pose.z);
    s.yaw = pose.yaw;
    s.pitch = -0.08;
    s.orbitYaw = s.yaw;
    s.orbitPitch = -s.pitch;
    const cp = Math.cos(s.pitch);
    s.camTarget.set(
      s.camPos.x - Math.sin(s.yaw) * cp * 100,
      s.camPos.y + Math.sin(s.pitch) * 100,
      s.camPos.z - Math.cos(s.yaw) * cp * 100,
    );
    s.currentPos.copy(s.camPos);
    s.currentTarget.copy(s.camTarget);
  }, [walkthrough]);

  /** On-screen walk pad: holds a movement key while pressed. */
  const walkPadProps = (code: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      keysDownRef.current[code] = true;
    },
    onPointerUp: () => {
      keysDownRef.current[code] = false;
    },
    onPointerCancel: () => {
      keysDownRef.current[code] = false;
    },
    onLostPointerCapture: () => {
      keysDownRef.current[code] = false;
    },
  });

  // Play mode: stand in the centre of the room at eye level and turn a slow
  // 360° from there. Pausing puts the camera back where it was before Play.
  const switchToInsideViewRef = useRef(switchToInsideView);
  switchToInsideViewRef.current = switchToInsideView;
  const prePlayCameraRef = useRef<{
    isFirstPerson: boolean;
    camPos: THREE.Vector3;
    camTarget: THREE.Vector3;
    yaw: number;
    pitch: number;
    orbitYaw: number;
    orbitPitch: number;
    radius: number;
    orbitTarget: THREE.Vector3;
    eyeHeight: number;
  } | null>(null);

  useEffect(() => {
    const s = controlsStateRef.current;
    if (autoRotate) {
      if (!prePlayCameraRef.current) {
        prePlayCameraRef.current = {
          isFirstPerson: s.isFirstPerson,
          camPos: s.camPos.clone(),
          camTarget: s.camTarget.clone(),
          yaw: s.yaw,
          pitch: s.pitch,
          orbitYaw: s.orbitYaw,
          orbitPitch: s.orbitPitch,
          radius: s.radius,
          orbitTarget: s.orbitTarget.clone(),
          eyeHeight: s.eyeHeight,
        };
      }
      switchToInsideViewRef.current(true);
      return;
    }
    const saved = prePlayCameraRef.current;
    if (!saved) return;
    prePlayCameraRef.current = null;
    s.isFirstPerson = saved.isFirstPerson;
    s.camPos.copy(saved.camPos);
    s.camTarget.copy(saved.camTarget);
    s.yaw = saved.yaw;
    s.pitch = saved.pitch;
    s.orbitYaw = saved.orbitYaw;
    s.orbitPitch = saved.orbitPitch;
    s.radius = saved.radius;
    s.orbitTarget.copy(saved.orbitTarget);
    s.eyeHeight = saved.eyeHeight;
    emitZoomScale();
  }, [autoRotate, emitZoomScale]);

  // Zoom in / out with unrestricted cursor movement (fly freely between room interior and exterior)
  const handleZoomIn = useCallback(() => {
    zoomForward(35);
    emitZoomScale();
  }, [zoomForward, emitZoomScale]);

  const handleZoomOut = useCallback(() => {
    zoomForward(-35);
    emitZoomScale();
  }, [zoomForward, emitZoomScale]);

  const handleZoomReset = useCallback(() => {
    setFrontWallView();
  }, [setFrontWallView]);

  // Synchronize incoming zoomAction from bottom toolbar
  useEffect(() => {
    if (!zoomAction) return;
    if (zoomAction.type === "in") {
      handleZoomIn();
    } else if (zoomAction.type === "out") {
      handleZoomOut();
    } else if (zoomAction.type === "fit") {
      handleZoomReset();
    }
  }, [zoomAction, handleZoomIn, handleZoomOut, handleZoomReset]);

  // Voice & AI-controlled 3D camera navigation (center, corners, sides, perspective height)
  useEffect(() => {
    if (!cameraCommand) return;
    const s = controlsStateRef.current;
    const roomW = latestDimsRef.current.widthInches || 168;
    const roomL = latestDimsRef.current.lengthInches || 144;
    const roomH = latestDimsRef.current.heightInches || 108;
    const halfW = roomW / 2;
    const halfL = roomL / 2;
    const minHalf = Math.min(halfW, halfL);
    const maxDim = Math.max(roomW, roomL);

    const wasInside = s.radius <= minHalf * 0.85;
    const useInside =
      cameraCommand.vantage === "inside" ||
      cameraCommand.position === "center" ||
      cameraCommand.position === "inside" ||
      (cameraCommand.vantage !== "outside" &&
        wasInside &&
        cameraCommand.position !== "outside" &&
        cameraCommand.position !== "top_down");

    if (cameraCommand.position) {
      s.dolly = 0;
      switch (cameraCommand.position) {
        case "center":
        case "inside":
          s.radius = 22;
          s.phi = 1.48;
          s.customTargetY = s.customTargetY ?? Math.min(roomH - 12, 60);
          break;
        case "outside":
          setFrontWallView();
          break;
        case "top_down":
          s.theta = 0;
          s.phi = 0.08;
          s.radius = Math.round(maxDim * 1.65);
          s.customTargetY = null;
          break;
        case "north":
          s.theta = Math.PI;
          s.radius = useInside
            ? Math.max(24, minHalf * 0.55)
            : Math.round(maxDim * 1.5);
          s.phi = useInside ? 1.48 : 1.32;
          if (!useInside) s.customTargetY = null;
          break;
        case "south":
          s.theta = 0;
          s.radius = useInside
            ? Math.max(24, minHalf * 0.55)
            : Math.round(maxDim * 1.5);
          s.phi = useInside ? 1.48 : 1.32;
          if (!useInside) s.customTargetY = null;
          break;
        case "east":
          s.theta = Math.PI / 2;
          s.radius = useInside
            ? Math.max(24, minHalf * 0.55)
            : Math.round(maxDim * 1.5);
          s.phi = useInside ? 1.48 : 1.32;
          if (!useInside) s.customTargetY = null;
          break;
        case "west":
          s.theta = -Math.PI / 2;
          s.radius = useInside
            ? Math.max(24, minHalf * 0.55)
            : Math.round(maxDim * 1.5);
          s.phi = useInside ? 1.48 : 1.32;
          if (!useInside) s.customTargetY = null;
          break;
        case "north_east":
          s.theta = (3 * Math.PI) / 4;
          s.radius = useInside
            ? Math.max(26, minHalf * 0.72)
            : Math.round(maxDim * 1.42);
          s.phi = useInside ? 1.42 : 1.18;
          if (!useInside) s.customTargetY = null;
          break;
        case "north_west":
          s.theta = (-3 * Math.PI) / 4;
          s.radius = useInside
            ? Math.max(26, minHalf * 0.72)
            : Math.round(maxDim * 1.42);
          s.phi = useInside ? 1.42 : 1.18;
          if (!useInside) s.customTargetY = null;
          break;
        case "south_east":
          s.theta = Math.PI / 4;
          s.radius = useInside
            ? Math.max(26, minHalf * 0.72)
            : Math.round(maxDim * 1.42);
          s.phi = useInside ? 1.42 : 1.18;
          if (!useInside) s.customTargetY = null;
          break;
        case "south_west":
          s.theta = -Math.PI / 4;
          s.radius = useInside
            ? Math.max(26, minHalf * 0.72)
            : Math.round(maxDim * 1.42);
          s.phi = useInside ? 1.42 : 1.18;
          if (!useInside) s.customTargetY = null;
          break;
        case "next_corner": {
          const corners = [
            Math.PI / 4,
            (3 * Math.PI) / 4,
            (-3 * Math.PI) / 4,
            -Math.PI / 4,
          ];
          const normTheta = Math.atan2(Math.sin(s.theta), Math.cos(s.theta));
          let bestIdx = 0;
          let bestDist = Infinity;
          corners.forEach((c, idx) => {
            const d = Math.abs(
              Math.atan2(Math.sin(normTheta - c), Math.cos(normTheta - c)),
            );
            if (d < bestDist) {
              bestDist = d;
              bestIdx = idx;
            }
          });
          s.theta = corners[(bestIdx + 1) % corners.length];
          s.radius = useInside
            ? Math.max(26, minHalf * 0.72)
            : Math.round(maxDim * 1.42);
          s.phi = useInside ? 1.42 : 1.18;
          if (!useInside) s.customTargetY = null;
          break;
        }
      }
    }

    if (cameraCommand.lookAtWall) {
      let targetYaw = 0;
      if (cameraCommand.lookAtWall === "north") targetYaw = 0;
      else if (cameraCommand.lookAtWall === "south") targetYaw = Math.PI;
      else if (cameraCommand.lookAtWall === "west") targetYaw = Math.PI / 2;
      else if (cameraCommand.lookAtWall === "east") targetYaw = -Math.PI / 2;
      s.theta = targetYaw;
      s.yaw = targetYaw;
      s.orbitYaw = targetYaw;
    }

    if (cameraCommand.heightPreset) {
      switch (cameraCommand.heightPreset) {
        case "floor":
          s.customTargetY = 14;
          s.phi = 1.54;
          break;
        case "low":
          s.customTargetY = 26;
          s.phi = 1.52;
          break;
        case "counter":
          s.customTargetY = 38;
          s.phi = 1.46;
          break;
        case "eye_level":
          s.customTargetY = 62;
          s.phi = 1.42;
          break;
        case "high":
          s.customTargetY = Math.round(roomH * 0.82);
          s.phi = 1.08;
          break;
        case "ceiling":
          s.customTargetY = Math.max(72, roomH - 14);
          s.phi = s.radius <= minHalf ? 1.72 : 1.1;
          break;
        case "bird_eye":
          s.phi = 0.22;
          s.radius = Math.max(s.radius, Math.round(maxDim * 1.5));
          s.customTargetY = null;
          break;
      }
    } else if (typeof cameraCommand.heightInches === "number") {
      const h = Math.max(6, Math.min(240, cameraCommand.heightInches));
      if (s.radius <= maxDim * 0.85) {
        s.customTargetY = h;
        s.phi = 1.54;
      } else {
        // Exterior orbit: adjust elevation angle phi so camera height reaches target h smoothly
        s.customTargetY = (roomH || 108) * 0.42;
        const cosPhi = Math.max(
          -0.3,
          Math.min(0.98, (h - s.customTargetY) / Math.max(40, s.radius)),
        );
        s.phi = Math.acos(cosPhi);
      }
    } else if (cameraCommand.heightDelta) {
      const isUp = cameraCommand.heightDelta === "higher";
      if (s.radius <= maxDim * 0.85) {
        const baseY = s.customTargetY ?? (roomH || 108) * 0.42;
        s.customTargetY = Math.max(
          10,
          Math.min(roomH - 8, baseY + (isUp ? 14 : -14)),
        );
      } else {
        s.phi = Math.max(0.15, Math.min(1.68, s.phi + (isUp ? -0.22 : 0.22)));
      }
    }

    if (s.customTargetY !== null && typeof s.customTargetY === "number") {
      s.eyeHeight = s.customTargetY;
    }

    // Synchronize actual camPos / camTarget / isFirstPerson with updated spherical state
    if (cameraCommand.position !== "outside") {
      if (useInside) {
        s.isFirstPerson = true;
        const eyeH = Math.max(12, Math.min(roomH - 12, s.customTargetY ?? 54));
        s.eyeHeight = eyeH;
        s.customTargetY = eyeH;

        let camX = 0;
        let camZ = 0;
        if (
          cameraCommand.position &&
          cameraCommand.position !== "center" &&
          cameraCommand.position !== "inside"
        ) {
          const rIn = Math.max(16, Math.min(minHalf * 0.65, s.radius));
          camX = rIn * Math.sin(s.theta);
          camZ = rIn * Math.cos(s.theta);
        }
        s.camPos.set(
          Math.max(-halfW + 10, Math.min(halfW - 10, camX)),
          eyeH,
          Math.max(-halfL + 10, Math.min(halfL - 10, camZ)),
        );

        if (!cameraCommand.lookAtWall) {
          s.yaw =
            cameraCommand.position === "center" ||
            cameraCommand.position === "inside"
              ? s.theta
              : s.theta;
        }
        s.pitch = Math.max(-1.4, Math.min(1.4, Math.PI / 2 - s.phi));
        const cosP = Math.cos(s.pitch);
        s.camTarget.set(
          s.camPos.x - Math.sin(s.yaw) * cosP * 100,
          s.camPos.y + Math.sin(s.pitch) * 100,
          s.camPos.z - Math.cos(s.yaw) * cosP * 100,
        );
      } else {
        s.isFirstPerson = false;
        const targetY =
          typeof s.customTargetY === "number"
            ? s.customTargetY
            : (roomH || 108) * 0.42;
        s.orbitTarget.set(0, targetY, 0);
        s.orbitYaw = s.theta;
        s.orbitPitch = Math.max(
          -0.25,
          Math.min(Math.PI / 2 - 0.02, Math.PI / 2 - s.phi),
        );
        const cosP = Math.cos(s.orbitPitch);
        s.camPos.set(
          s.orbitTarget.x + s.radius * cosP * Math.sin(s.orbitYaw),
          Math.max(6, s.orbitTarget.y + s.radius * Math.sin(s.orbitPitch)),
          s.orbitTarget.z + s.radius * cosP * Math.cos(s.orbitYaw),
        );
        s.yaw = s.orbitYaw;
        s.pitch = -s.orbitPitch;
        s.camTarget.copy(s.orbitTarget);
      }
      dirtyRef.current = true;
    }

    emitZoomScale();
  }, [cameraCommand, emitZoomScale, setFrontWallView]);

  // Emit initial zoom scale and fit camera to view when active
  useEffect(() => {
    if (isActive) {
      emitZoomScale();
      // Only set front wall view on first run if no camera state was saved
      // (a walkthrough always starts inside, at the door).
      if (!savedGlobalCameraState && !walkthrough) {
        const timer = setTimeout(() => {
          setFrontWallViewRef.current();
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [isActive, emitZoomScale]);

  useEffect(() => {
    // A walkthrough places its own visitor (see walkStartPose).
    if (initialCameraMode === "inside" && !walkthrough) {
      switchToInsideView(true);
    }
  }, [initialCameraMode, switchToInsideView, walkthrough]);

  // Backward-compatible spot helper
  const teleportToSpot = (spot: string) => {
    if (spot === "outside") {
      switchToOutsideView();
    } else {
      switchToInsideView();
    }
  };

  // Camera presets
  const applyCameraPreset = (
    preset: "home" | "island" | "range" | "top" | "first_person",
  ) => {
    if (preset === "first_person") {
      switchToInsideView();
    } else {
      switchToOutsideView();
    }
  };

  // Helper for hardware material color/roughness
  const getHardwareMaterialProps = (hw: string) => {
    switch (hw) {
      case "gold-bar":
      case "gold-pull":
        return { color: 0xd4af37, metalness: 0.88, roughness: 0.18 };
      case "matte-black":
        return { color: 0x1e293b, metalness: 0.85, roughness: 0.35 };
      case "nickel":
        return { color: 0xcbd5e1, metalness: 0.92, roughness: 0.2 };
      default:
        return { color: 0xd4af37, metalness: 0.88, roughness: 0.18 };
    }
  };

  // ------------------------------------------------------------------
  // Main Three.js Scene Setup & Animation Loop
  // ------------------------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = containerRef.current?.clientWidth || mount.clientWidth || 900;
    const height =
      containerRef.current?.clientHeight || mount.clientHeight || 650;

    const scene = new THREE.Scene();
    const studioBackground = new THREE.Color(0xf5f7fb);
    scene.background = studioBackground;
    sceneRef.current = scene;

    // Architectural perspective FOV: 62° for interior walk view, 52° for exterior orbit
    const initFov = isInitInside ? 62 : 52;
    const camera = new THREE.PerspectiveCamera(
      initFov,
      width / height,
      1.5,
      8000,
    );
    camera.position.copy(controlsStateRef.current.currentPos);
    camera.lookAt(controlsStateRef.current.currentTarget);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
      // Ambient occlusion (walkthrough) needs a standard depth buffer.
      logarithmicDepthBuffer: !walkthrough,
    });
    renderer.setClearColor(0xf5f7fb, 1);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, walkthrough ? 2 : 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.backgroundColor = "#f5f7fb";
    // The walkthrough canvas must not be mistaken for the editor's (exports).
    renderer.domElement.setAttribute("data-viewer-3d", walkthrough ? "walkthrough" : "true");
    mount.style.backgroundColor = "#f5f7fb";
    rendererRef.current = renderer;

    while (mount.firstChild) {
      mount.removeChild(mount.firstChild);
    }
    mount.appendChild(renderer.domElement);

    // Image-based studio reflections give metal, glass, stone, and lacquer
    // material cues in both the editor and the walkthrough.
    let roomEnvTexture: THREE.Texture | null = null;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    roomEnvTexture = pmrem.fromScene(envScene, 0.04).texture;
    envScene.dispose();
    pmrem.dispose();
    scene.environment = roomEnvTexture;
    scene.environmentIntensity = walkthrough ? 0.35 : 0.22;

    if (walkthrough) {
      const sky = new THREE.Color(0xcfdbe6);
      scene.background = sky;
      renderer.setClearColor(sky, 1);
      renderer.domElement.style.backgroundColor = "#cfdbe6";
      renderer.toneMappingExposure = 1.0;
    }
    // Photo-real walkthrough: ambient occlusion in corners and under cabinets.
    let walkComposer: WalkComposer | null = null;
    if (walkthrough) {
      try {
        walkComposer = createWalkComposer(renderer, scene, camera, width, height);
      } catch {
        walkComposer = null;
      }
    }
    // Drawings page: one photo-size render of each wall, from inside the room.
    const captureRoomViews = async (): Promise<CapturedRoomView[]> => {
      const started = performance.now();
      while (!webGlReadyRef.current && performance.now() - started < 15000) {
        await new Promise((r) => setTimeout(r, 100));
      }
      // Let textures and models that load in the background arrive.
      await new Promise((r) => setTimeout(r, 1500));
      if (isDisposed) return [];
      const prevSize = new THREE.Vector2();
      renderer.getSize(prevSize);
      const prevRatio = renderer.getPixelRatio();
      const prev = {
        pos: camera.position.clone(),
        quat: camera.quaternion.clone(),
        fov: camera.fov,
        aspect: camera.aspect,
      };
      const shots: CapturedRoomView[] = [];
      try {
        renderer.setPixelRatio(1);
        renderer.setSize(PHOTO_WIDTH, PHOTO_HEIGHT, false);
        walkComposer?.setSize(PHOTO_WIDTH, PHOTO_HEIGHT);
        if (selectBoxRef.current) selectBoxRef.current.visible = false;
        for (const pose of roomViewPoses(latestDimsRef.current, latestObjectsRef.current)) {
          camera.position.set(pose.position.x, pose.position.y, pose.position.z);
          camera.fov = pose.fov;
          camera.aspect = PHOTO_ASPECT;
          camera.updateProjectionMatrix();
          camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
          camera.updateMatrixWorld();
          if (walkComposer) walkComposer.render();
          else renderer.render(scene, camera);
          shots.push({ side: pose.side, dataUrl: renderer.domElement.toDataURL("image/jpeg", 0.92) });
        }
      } finally {
        camera.position.copy(prev.pos);
        camera.quaternion.copy(prev.quat);
        camera.fov = prev.fov;
        camera.aspect = prev.aspect;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(prevRatio);
        renderer.setSize(prevSize.x, prevSize.y, false);
        walkComposer?.setSize(prevSize.x, prevSize.y);
      }
      return shots;
    };
    if (walkthrough) onRoomViewCaptureRef.current?.(captureRoomViews);

    const finishWalkRoom = (group: THREE.Group) => {
      if (!walkthrough) return;
      const d = latestDimsRef.current;
      applySurfaceFinish(group);
      addCeilingBounce(group, d.widthInches || 180, d.lengthInches || 144, d.heightInches || 108);
      addDownlightPools(group, d.heightInches || 108);
    };

    // Realistic Kitchen Lighting matching Screenshot
    const ambientLight = new THREE.AmbientLight(0xfff8f2, 0.75);
    scene.add(ambientLight);
    ambientLightRef.current = ambientLight;

    const hemiLight = new THREE.HemisphereLight(0xfffbf5, 0xe2e8f0, 0.85);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    // Warm Sun Directional Light pouring through window
    const sunLight = new THREE.DirectionalLight(0xfffaec, 1.35);
    sunLight.position.set(160, 320, 220);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.bias = 0.00005;
    sunLight.shadow.normalBias = 0.02;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 800;
    sunLight.shadow.camera.left = -260;
    sunLight.shadow.camera.right = 260;
    sunLight.shadow.camera.top = 260;
    sunLight.shadow.camera.bottom = -260;
    if (walkthrough) {
      // Crisper, softer daylight shadows for the realistic walkthrough.
      sunLight.shadow.mapSize.width = 4096;
      sunLight.shadow.mapSize.height = 4096;
      sunLight.shadow.radius = 3;
    }
    scene.add(sunLight);
    sunLightRef.current = sunLight;

    // Soft interior sky fill
    const skyFill = new THREE.DirectionalLight(0xe2e8f0, 0.4);
    skyFill.position.set(-180, 200, -180);
    scene.add(skyFill);
    skyFillRef.current = skyFill;
    if (walkthrough) {
      ambientLight.intensity *= WALK_AMBIENT_SCALE;
      hemiLight.intensity *= WALK_HEMI_SCALE;
    }

    // Expansive Canvas Studio Ground Floor â€” large enough to never see edge at max zoom
    const studioFloorGeo = new THREE.PlaneGeometry(12000, 12000);
    const studioFloorMat = new THREE.MeshStandardMaterial({
      color: 0xeef2f6,
      roughness: 0.92,
      metalness: 0.02,
    });
    const studioFloorMesh = new THREE.Mesh(studioFloorGeo, studioFloorMat);
    studioFloorMesh.name = "studioCanvasFloor";
    studioFloorMesh.rotation.x = -Math.PI / 2;
    studioFloorMesh.position.y = -0.5;
    studioFloorMesh.receiveShadow = true;
    studioFloorMesh.renderOrder = 0;
    scene.add(studioFloorMesh);

    // Architectural Studio Grid Helper â€” large square grid matching the floor
    const canvasGrid = new THREE.GridHelper(10000, 120, 0xd0d9e2, 0xe2e8f0);
    canvasGrid.name = "canvasFloorGrid";
    canvasGrid.position.y = -0.4;
    canvasGrid.renderOrder = 0;
    scene.add(canvasGrid);

    // Persistent container groups
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);
    roomGroupRef.current = roomGroup;

    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);
    objectsGroupRef.current = objectsGroup;

    // Cache procedural textures
    const mats = latestMatsRef.current;
    const floorColor = mats?.flooring?.color || "#D8C2A7";
    const { map: fMap, roughnessMap: fRough } =
      createWoodFloorTexture(floorColor);
    const maxAniso = renderer.capabilities.getMaxAnisotropy?.() || 8;
    if (fMap) fMap.anisotropy = Math.min(maxAniso, 8);
    if (fRough) fRough.anisotropy = Math.min(maxAniso, 8);
    texturesRef.current.floorMap = fMap;
    texturesRef.current.floorRough = fRough;
    const initTopDesign =
      mats?.countertop?.id || mats?.countertop?.name || "calacatta";
    const initTopColor = mats?.countertop?.color || "#F1F0EA";
    texturesRef.current.marbleTex =
      uploadedCountertopTextureRef.current ||
      createCountertopTexture(initTopDesign, initTopColor);

    const hwProps = getHardwareMaterialProps(latestHardwareRef.current);
    const brushedMetal = createBrushedMetalTextures();

    // Shared materials
    sharedMatsRef.current = {
      cabinetMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color(mats?.cabinetFinish?.color || "#F8F7F2"),
        roughness: 0.28,
        metalness: 0.03,
      }),
      countertopMat: new THREE.MeshStandardMaterial({
        map: texturesRef.current.marbleTex,
        roughness: 0.08,
        metalness: 0.05,
      }),
      brassMat: new THREE.MeshStandardMaterial({
        color: hwProps.color,
        metalness: hwProps.metalness,
        roughness: hwProps.roughness,
      }),
      // Lustrous brushed stainless steel that stays silver in all ambient lighting
      stainlessMat: new THREE.MeshStandardMaterial({
        color: 0xdae2ed,
        metalness: 0.35,
        roughness: 0.38,
        roughnessMap: brushedMetal.roughnessMap,
        bumpMap: brushedMetal.bumpMap,
        bumpScale: 0.025,
      }),
      toeMat: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.9,
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.06,
        metalness: 0.05,
        clearcoat: 0.85,
        clearcoatRoughness: 0.05,
        reflectivity: 0.7,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      porcelainMat: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.06,
        metalness: 0.02,
      }),
      chromeMat: new THREE.MeshStandardMaterial({
        color: 0xc0c8d4,
        metalness: 0.95,
        roughness: 0.08,
      }),
      darkMetalMat: new THREE.MeshStandardMaterial({
        color: 0x1a1a2e,
        metalness: 0.85,
        roughness: 0.3,
      }),
      warmLightMat: new THREE.MeshStandardMaterial({
        color: 0xffecd2,
        emissive: 0xffecd2,
        emissiveIntensity: 0.35,
        roughness: 0.5,
      }),
      whiteBodyMat: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.3,
        metalness: 0.05,
      }),
      wallMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color(mats.wallPaint?.color || "#f8fafc"),
        roughness: 0.88,
        side: THREE.FrontSide,
      }),
    };
    if (sharedMatsRef.current.countertopMat) {
      sharedMatsRef.current.countertopMat.userData.isCountertopSurface = true;
    }

    let isDisposed = false;
    let stepTimer1: NodeJS.Timeout | null = null;
    let stepTimer2: NodeJS.Timeout | null = null;
    let stepTimer3: NodeJS.Timeout | null = null;

    // Stagger heavy scene generation across micro-tasks so the browser never blocks or freezes
    // and the progress bar starts immediately at 0% and runs seamlessly to 100%!
    stepTimer1 = setTimeout(() => {
      if (isDisposed) return;
      meshMapRef.current.clear();

      buildRoom(
        roomGroup,
        latestDimsRef.current,
        mats,
        texturesRef.current,
        latestOpeningsRef.current,
        sharedMatsRef.current,
        latestObjectsRef.current,
      );
      finishWalkRoom(roomGroup);

      stepTimer2 = setTimeout(() => {
        if (isDisposed) return;

        syncObjects(
          objectsGroup,
          scene,
          latestObjectsRef.current,
          latestDimsRef.current,
          mats,
          latestSelectedRef.current,
          meshMapRef.current,
          selectBoxRef,
          sharedMatsRef.current,
          false,
          latestSelectedOpeningRef.current,
          latestSelectedSurfaceRef.current,
          roomGroup,
          clickedWallRef.current,
          uploadedCountertopTextureRef.current,
        );
        dirtyRef.current = false;

        stepTimer3 = setTimeout(() => {
          if (isDisposed) return;

          try {
            renderer.compile(scene, camera);
          } catch {
            // Ignore fallback if compile is not supported
          }

          renderer.render(scene, camera);

          // Flush frame to WebGL buffer and let UI compositor paint before signaling completion
          requestAnimationFrame(() => {
            if (!isDisposed) {
              webGlReadyRef.current = true;
              if (!isLoading) {
                sceneLoadedRef.current = true;
              }
            }
          });
        }, 70);
      }, 60);
    }, 50);

    // Animation Loop
    let animId: number;
    const state = controlsStateRef.current;
    const pinProjVec = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Skip GPU rendering loop if 3D scene is inactive or hidden to save 100% GPU
      if (!isActiveRef.current) {
        if (dirtyRef.current) {
          dirtyRef.current = false;
          syncObjects(
            objectsGroup,
            scene,
            latestObjectsRef.current,

            latestDimsRef.current,
            latestMatsRef.current,
            latestSelectedRef.current,
            meshMapRef.current,
            selectBoxRef,
            sharedMatsRef.current,
            activeToolRef.current === "view",
            latestSelectedOpeningRef.current,
            latestSelectedSurfaceRef.current,
            roomGroupRef.current,
            clickedWallRef.current,
            uploadedCountertopTextureRef.current,
          );
          applyLiveDragRef.current();
        }
        return;
      }

      // Strict Mode safe object sync
      if (dirtyRef.current) {
        dirtyRef.current = false;
        syncObjects(
          objectsGroup,
          scene,
          latestObjectsRef.current,

          latestDimsRef.current,
          latestMatsRef.current,
          latestSelectedRef.current,
          meshMapRef.current,
          selectBoxRef,
          sharedMatsRef.current,
          activeToolRef.current === "view",
          latestSelectedOpeningRef.current,
          latestSelectedSurfaceRef.current,
          roomGroupRef.current,
          clickedWallRef.current,
          uploadedCountertopTextureRef.current,
        );
        applyLiveDragRef.current();
      }

      // Dynamic room shell sync (Ceiling height, width, length, wall paint/design)
      if (roomDirtyRef.current && roomGroupRef.current) {
        roomDirtyRef.current = false;
        while (roomGroupRef.current.children.length > 0) {
          const child = roomGroupRef.current.children[0];
          roomGroupRef.current.remove(child);
          disposeGeometries(child);
        }
        buildRoom(
          roomGroupRef.current,
          latestDimsRef.current,
          latestMatsRef.current,
          texturesRef.current,
          latestOpeningsRef.current,
          sharedMatsRef.current,
          latestObjectsRef.current,
        );
        finishWalkRoom(roomGroupRef.current);
        dirtyRef.current = true;
      }

      // Unbounded fly / walk keyboard navigation (WASD / Arrows) — disabled in client presentation mode
      const halfW = latestDimsRef.current.widthInches / 2;
      const halfL = latestDimsRef.current.lengthInches / 2;
      const roomH = latestDimsRef.current.heightInches || 108;

      const isInside =
        Math.abs(state.camPos.x) < halfW &&
        Math.abs(state.camPos.z) < halfL &&
        state.camPos.y < roomH;

      const keys = keysDownRef.current;
      const isShift = keys["ShiftLeft"] || keys["ShiftRight"];
      // Outside speed: 5.6 in/frame (9.0 with Shift). Inside speed is halved: 1.4 in/frame (2.25 with Shift).
      const baseSpeed = isShift ? 9.0 : 5.6;
      const moveSpeed = isInside ? baseSpeed * 0.25 : baseSpeed;

      const cosP = Math.cos(state.pitch);
      const fwdX = -Math.sin(state.yaw);
      const fwdZ = -Math.cos(state.yaw);
      const rightX = Math.cos(state.yaw);
      const rightZ = -Math.sin(state.yaw);

      const prevX = state.camPos.x;
      const prevZ = state.camPos.z;

      if (!isPresentationMode) {
        if (keys["KeyW"] || keys["ArrowUp"]) {
          state.camPos.x += fwdX * moveSpeed;
          state.camPos.z += fwdZ * moveSpeed;
        }
        if (keys["KeyS"] || keys["ArrowDown"]) {
          state.camPos.x -= fwdX * moveSpeed;
          state.camPos.z -= fwdZ * moveSpeed;
        }
        if (keys["KeyA"] || keys["ArrowLeft"]) {
          state.camPos.x -= rightX * moveSpeed;
          state.camPos.z -= rightZ * moveSpeed;
        }
        if (keys["KeyD"] || keys["ArrowRight"]) {
          state.camPos.x += rightX * moveSpeed;
          state.camPos.z += rightZ * moveSpeed;
        }
        if (!walkthrough && (keys["KeyE"] || keys["PageUp"])) {
          state.camPos.y = Math.min(3000, state.camPos.y + moveSpeed);
          state.eyeHeight = state.camPos.y;
          state.customTargetY = state.eyeHeight;
        }
        if (!walkthrough && (keys["KeyQ"] || keys["PageDown"])) {
          state.camPos.y = Math.max(3, state.camPos.y - moveSpeed);
          state.eyeHeight = state.camPos.y;
          state.customTargetY = state.eyeHeight;
        }
      }

      // Enforce maximum zoom-out limit when outside
      const maxZoomDist =
        Math.max(
          latestDimsRef.current.widthInches || 180,
          latestDimsRef.current.lengthInches || 144,
        ) * 4.5;
      const hCenter = new THREE.Vector3(0, (roomH || 108) * 0.42, 0);
      if (!isInside) {
        const dist = state.camPos.distanceTo(hCenter);
        if (dist > maxZoomDist) {
          const dir = state.camPos.clone().sub(hCenter).normalize();
          const clamped = hCenter.clone().add(dir.multiplyScalar(maxZoomDist));
          state.camPos.x = clamped.x;
          state.camPos.y = Math.max(6, clamped.y);
          state.camPos.z = clamped.z;
        }
      }

      if (walkthrough) {
        // Walk like a person: fixed eye height, inside the walls, around
        // cabinets/islands/appliances (slide along them instead of through).
        // On-screen pad turns the body; keys/drag do the rest.
        if (keys["TurnLeft"]) state.yaw += 0.03;
        if (keys["TurnRight"]) state.yaw -= 0.03;
        const eye = Math.min(roomH - 12, WALK_EYE_HEIGHT);
        state.camPos.y = eye;
        state.eyeHeight = eye;
        state.pitch = Math.max(-1.1, Math.min(0.9, state.pitch));
        const pos = resolveWalkPosition(
          { x: prevX, z: prevZ },
          { x: state.camPos.x, z: state.camPos.z },
          latestDimsRef.current,
          latestObjectsRef.current,
        );
        state.camPos.x = pos.x;
        state.camPos.z = pos.z;
      }

      const isInsideAfter =
        Math.abs(state.camPos.x) < halfW &&
        Math.abs(state.camPos.z) < halfL &&
        state.camPos.y < roomH;
      state.isFirstPerson = isInsideAfter;
      const nextCameraViewMode = isInsideAfter ? "inside" : "outside";
      if (cameraViewModeRef.current !== nextCameraViewMode) {
        cameraViewModeRef.current = nextCameraViewMode;
        setCameraViewMode(nextCameraViewMode);
      }

      if (!isInsideAfter && !state.isRotating && !state.isPanning) {
        state.orbitTarget.copy(hCenter);
        const diff = state.camPos.clone().sub(hCenter);
        state.radius = Math.max(25, diff.length());
        state.orbitYaw = Math.atan2(diff.x, diff.z);
        const minFloorPitch = Math.asin(
          Math.max(-0.98, Math.min(0.98, (6.0 - hCenter.y) / state.radius)),
        );
        state.orbitPitch = Math.max(
          minFloorPitch,
          Math.asin(
            Math.max(
              -0.99,
              Math.min(0.99, (state.camPos.y - hCenter.y) / state.radius),
            ),
          ),
        );
      }

      if (autoRotateRef.current) {
        state.yaw += 0.0035;
        state.orbitYaw = state.yaw;
      }

      // Gaze target strictly continues forward along view ray in ALL views (ZERO direction change across any wall!)
      const curCosP = Math.cos(state.pitch);
      const curFwdX = -Math.sin(state.yaw) * curCosP;
      const curFwdY = Math.sin(state.pitch);
      const curFwdZ = -Math.cos(state.yaw) * curCosP;

      state.camTarget.set(
        state.camPos.x + curFwdX * 100,
        state.camPos.y + curFwdY * 100,
        state.camPos.z + curFwdZ * 100,
      );
      // Buttery smooth exponential damping / interpolation
      state.currentPos.lerp(state.camPos, 0.22);
      state.currentTarget.lerp(state.camTarget, 0.22);
      camera.position.copy(state.currentPos);
      camera.lookAt(state.currentTarget);

      if (!isReadOnly) {
        savedGlobalCameraState = {
          isFirstPerson: state.isFirstPerson,
          camPos: { x: state.camPos.x, y: state.camPos.y, z: state.camPos.z },
          camTarget: {
            x: state.camTarget.x,
            y: state.camTarget.y,
            z: state.camTarget.z,
          },
          currentPos: {
            x: state.currentPos.x,
            y: state.currentPos.y,
            z: state.currentPos.z,
          },
          currentTarget: {
            x: state.currentTarget.x,
            y: state.currentTarget.y,
            z: state.currentTarget.z,
          },
          yaw: state.yaw,
          pitch: state.pitch,
          orbitYaw: state.orbitYaw,
          orbitPitch: state.orbitPitch,
          radius: state.radius,
          orbitTarget: {
            x: state.orbitTarget.x,
            y: state.orbitTarget.y,
            z: state.orbitTarget.z,
          },
          eyeHeight: state.eyeHeight,
        };
      }

      // All walls remain visible from all views (including front view) if they exist
      const southWall = roomGroup.getObjectByName("southWallGroup");
      if (southWall) {
        southWall.visible = true;
      }

      const northWall = roomGroup.getObjectByName("northWallGroup");
      if (northWall) {
        northWall.visible = true;
      }

      const westWall = roomGroup.getObjectByName("westWallGroup");
      if (westWall) {
        westWall.visible = true;
      }

      const eastWall = roomGroup.getObjectByName("eastWallGroup");
      if (eastWall) {
        eastWall.visible = true;
      }

      const isInsideRoom =
        Math.abs(state.currentPos.x) < halfW &&
        Math.abs(state.currentPos.z) < halfL &&
        state.currentPos.y < roomH;

      // Keep ceilingGroup visible so its 13 PointLights remain active and never trigger shader recompilation!
      // Only toggle visibility of the roof cap, ceiling panel, beams, slats, and ceiling light fixtures
      const ceilGrp = roomGroup.getObjectByName("ceilingGroup");
      if (ceilGrp) {
        const showCeil = Boolean(showCeilingRef.current);
        ceilGrp.traverse((child) => {
          if (child === ceilGrp) return;
          if ((child as THREE.Light).isLight) {
            child.visible = true;
          } else if (child instanceof THREE.Mesh) {
            child.visible = showCeil;
          }
        });
      }

      // Synchronize 3D View Cube orientation
      if (cubeRef.current) {
        const currentYaw = state.yaw;
        const currentPitch = -state.pitch;
        const rotX = Math.round((currentPitch * 180) / Math.PI);
        const rotY = Math.round((-currentYaw * 180) / Math.PI);
        cubeRef.current.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      }

      // Animate 3D Validation Landmark Light & Rings
      if (landmarkGroupRef.current) {
        const time = performance.now() * 0.003;
        const ring1 = landmarkGroupRef.current.getObjectByName("landmarkRing1");
        if (ring1) {
          const s = 1 + 0.15 * Math.sin(time * 3);
          ring1.scale.set(s, s, 1);
        }
        const ring2 = landmarkGroupRef.current.getObjectByName("landmarkRing2");
        if (ring2) {
          const s = 1 + 0.22 * Math.cos(time * 2.5);
          ring2.scale.set(s, s, 1);
        }
        const diamond =
          landmarkGroupRef.current.getObjectByName("landmarkDiamond");
        if (diamond) {
          diamond.rotation.y += 0.025;
          diamond.rotation.x = Math.sin(time * 2) * 0.1;
        }
      }

      // Synchronize floating callout card for active validation landmark in 3D
      if (
        landmarkCalloutRef.current &&
        containerRef.current &&
        landmarkGroupRef.current
      ) {
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        const proj = landmarkWorldPosRef.current.clone().project(camera);
        if (proj.z > 1) {
          landmarkCalloutRef.current.style.display = "none";
        } else {
          const screenX = ((proj.x + 1) / 2) * w;
          const screenY = ((-proj.y + 1) / 2) * h;
          const cardW = 280;
          let left = screenX + 22;
          if (left + cardW > w - 20) {
            left = Math.max(16, screenX - cardW - 22);
          }
          const top = Math.max(70, Math.min(h - 240, screenY - 50));
          landmarkCalloutRef.current.style.display = "block";
          landmarkCalloutRef.current.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
        }
      } else if (landmarkCalloutRef.current) {
        landmarkCalloutRef.current.style.display = "none";
      }

      // Synchronize Figma-style 3D comment pins
      if (commentPinsRef.current.length > 0 && containerRef.current) {
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        const dims = latestDimsRef.current;
        const offsetX = -dims.widthInches / 2;
        const offsetZ = -dims.lengthInches / 2;

        for (const pin of commentPinsRef.current) {
          const el = commentPinElMapRef.current.get(pin.id);
          if (!el) continue;

          let ptX: number | undefined;
          let ptY: number | undefined;
          let ptZ: number | undefined;

          if (pin.objectId) {
            const matchedObj = latestObjectsRef.current.find(
              (o) => o.id === pin.objectId,
            );
            if (matchedObj) {
              const isRot =
                matchedObj.rotation === 90 || matchedObj.rotation === 270;
              const effW = isRot
                ? matchedObj.dimensions.depth
                : matchedObj.dimensions.width;
              const effD = isRot
                ? matchedObj.dimensions.width
                : matchedObj.dimensions.depth;
              ptX = matchedObj.position.x + effW / 2;
              ptZ = matchedObj.position.z + effD / 2;
              ptY =
                matchedObj.position.y +
                (matchedObj.dimensions.height || 36) * 0.72;
            } else {
              const matchedOp = latestOpeningsRef.current.find(
                (op) => op.id === pin.objectId,
              );
              if (matchedOp) {
                const opOff = matchedOp.offsetInches ?? matchedOp.offset ?? 0;
                const opW = matchedOp.widthInches ?? matchedOp.width ?? 36;
                const opH = matchedOp.heightInches ?? matchedOp.height ?? 36;
                const opElev = matchedOp.elevation ?? 0;
                if (matchedOp.wall === "north") {
                  ptX = opOff + opW / 2;
                  ptZ = 2;
                } else if (matchedOp.wall === "south") {
                  ptX = opOff + opW / 2;
                  ptZ = dims.lengthInches - 2;
                } else if (matchedOp.wall === "west") {
                  ptX = 2;
                  ptZ = opOff + opW / 2;
                } else {
                  ptX = dims.widthInches - 2;
                  ptZ = opOff + opW / 2;
                }
                ptY = opElev + opH * 0.6;
              }
            }
          }

          if ((ptX === undefined || ptZ === undefined) && pin.point) {
            ptX = pin.point.x;
            ptZ = typeof pin.point.z === "number" ? pin.point.z : pin.point.y;
            ptY = pin.point.view === "3d" ? pin.point.y : 42;
          }

          if (ptX === undefined || ptZ === undefined) {
            el.style.display = "none";
            continue;
          }

          pinProjVec
            .set(offsetX + ptX, ptY ?? 36, offsetZ + ptZ)
            .project(camera);

          if (pinProjVec.z > 1 || pinProjVec.z < -1) {
            el.style.display = "none";
            continue;
          }

          const sx = ((pinProjVec.x + 1) / 2) * w;
          const sy = ((-pinProjVec.y + 1) / 2) * h;

          if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) {
            el.style.display = "none";
          } else {
            el.style.display = "block";
            el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`;
          }
        }
      }

      if (walkComposer) walkComposer.render();
      else renderer.render(scene, camera);
    };

    animate();

    // Development-only probe for browser QA scripts: render stats and the
    // on-screen centre of a placed object (never shipped to production).
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__KR_QA_3D__ = {
        info: () => ({
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          programs: renderer.info.programs?.length ?? 0,
          frames: renderer.info.render.frame,
        }),
        screenOf: (objectId: string) => {
          const entry = meshMapRef.current.get(objectId);
          if (!entry) return null;
          const rect = renderer.domElement.getBoundingClientRect();
          const box = new THREE.Box3().setFromObject(entry.group);
          const c = box.getCenter(new THREE.Vector3()).project(camera);
          return {
            x: rect.left + ((c.x + 1) / 2) * rect.width,
            y: rect.top + ((1 - c.y) / 2) * rect.height,
            world: entry.group.position.toArray(),
          };
        },
      };
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, true);
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";
          renderer.domElement.style.display = "block";
          walkComposer?.setSize(w, h);
          if (walkComposer) walkComposer.render();
          else renderer.render(scene, camera);
        }
      }
    });

    const container = containerRef.current || mount;
    resizeObserver.observe(container);
    if (mount && mount !== container) {
      resizeObserver.observe(mount);
    }

    const handleSnapshotRender = (ev: Event) => {
      const prevSize = new THREE.Vector2();
      renderer.getSize(prevSize);
      const prevAspect = camera.aspect;
      const prevPos = camera.position.clone();
      const prevQuat = camera.quaternion.clone();

      const roomLNow = latestDimsRef.current.lengthInches || 144;
      const roomHNow = latestDimsRef.current.heightInches || 108;

      const southWall = roomGroup.getObjectByName("southWallGroup");
      const northWall = roomGroup.getObjectByName("northWallGroup");
      const westWall = roomGroup.getObjectByName("westWallGroup");
      const eastWall = roomGroup.getObjectByName("eastWallGroup");
      const ceil = roomGroup.getObjectByName("ceilingGroup");

      const prevVis = {
        south: southWall?.visible,
        north: northWall?.visible,
        west: westWall?.visible,
        east: eastWall?.visible,
        ceil: ceil?.visible,
        selectBox: selectBoxRef.current?.visible,
      };

      // Frame clean front-side 3D perspective looking straight into the room
      camera.aspect = 16 / 10;
      camera.updateProjectionMatrix();
      camera.position.set(
        0,
        Math.max(88, roomHNow * 0.85),
        Math.max(200, roomLNow / 2 + 135),
      );
      camera.lookAt(0, 38, 0);

      if (southWall) southWall.visible = true;
      if (northWall) northWall.visible = true;
      if (westWall) westWall.visible = true;
      if (eastWall) eastWall.visible = true;
      if (ceil) ceil.visible = false;
      if (selectBoxRef.current) selectBoxRef.current.visible = false;

      // If no perimeter walls were built yet, temporarily render the 3 back/side walls (removing only the front south wall)
      const hasBuiltSideOrBackWalls = Boolean(
        northWall || westWall || eastWall,
      );
      let tempGroup: THREE.Group | null = null;
      if (!hasBuiltSideOrBackWalls) {
        tempGroup = new THREE.Group();
        buildRoom(
          tempGroup,
          {
            ...latestDimsRef.current,
            activeWalls: { north: true, west: true, east: true, south: false },
          },
          latestMatsRef.current,
          texturesRef.current,
          latestOpeningsRef.current,
          sharedMatsRef.current,
          latestObjectsRef.current,
        );
        const tempCeil = tempGroup.getObjectByName("ceilingGroup");
        if (tempCeil) tempCeil.visible = false;
        scene.add(tempGroup);
        roomGroup.visible = false;
      }

      const needsTempSize = prevSize.x < 100 || prevSize.y < 100;
      if (needsTempSize) {
        renderer.setSize(960, 600, false);
      }
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL("image/png");
      if (
        ev instanceof CustomEvent &&
        ev.detail &&
        typeof ev.detail === "object"
      ) {
        ev.detail.dataUrl = dataUrl;
      }

      if (tempGroup) {
        scene.remove(tempGroup);
        disposeGeometries(tempGroup);
        roomGroup.visible = true;
      }

      // Restore previous camera, wall visibility, and renderer size
      camera.position.copy(prevPos);
      camera.quaternion.copy(prevQuat);
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      if (southWall && prevVis.south !== undefined)
        southWall.visible = prevVis.south;
      if (northWall && prevVis.north !== undefined)
        northWall.visible = prevVis.north;
      if (westWall && prevVis.west !== undefined)
        westWall.visible = prevVis.west;
      if (eastWall && prevVis.east !== undefined)
        eastWall.visible = prevVis.east;
      if (ceil && prevVis.ceil !== undefined) ceil.visible = prevVis.ceil;
      if (selectBoxRef.current && prevVis.selectBox !== undefined) {
        selectBoxRef.current.visible = prevVis.selectBox;
      }
      if (needsTempSize) {
        renderer.setSize(prevSize.x, prevSize.y, false);
      }
    };
    if (!walkthrough) {
      window.addEventListener("viewer3d:render-snapshot", handleSnapshotRender);
    }

    return () => {
      isDisposed = true;
      if (stepTimer1) clearTimeout(stepTimer1);
      if (stepTimer2) clearTimeout(stepTimer2);
      if (stepTimer3) clearTimeout(stepTimer3);
      cancelAnimationFrame(animId);
      window.removeEventListener(
        "viewer3d:render-snapshot",
        handleSnapshotRender,
      );
      resizeObserver.disconnect();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      if (walkthrough) onRoomViewCaptureRef.current?.(null);
      roomEnvTexture?.dispose();
      walkComposer?.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 1. Cabinet Finish, Countertop, and Hardware updates (Does NOT affect floors, walls, or room geometry)
  useEffect(() => {
    latestMatsRef.current = materials;
    const mats = sharedMatsRef.current;
    if (mats.cabinetMat) {
      mats.cabinetMat.color.set(materials?.cabinetFinish?.color || "#ffffff");
      mats.cabinetMat.needsUpdate = true;
    }
    if (mats.countertopMat) {
      const topDesignId =
        materials?.countertop?.id || materials?.countertop?.name || "calacatta";
      const topColor = materials?.countertop?.color || "#F1F0EA";
      const newTopTex =
        uploadedCountertopTextureRef.current ||
        createCountertopTexture(topDesignId, topColor);
      if (
        texturesRef.current.marbleTex &&
        texturesRef.current.marbleTex !== newTopTex
      ) {
        texturesRef.current.marbleTex.dispose();
      }
      texturesRef.current.marbleTex = newTopTex;
      mats.countertopMat.map = newTopTex;
      mats.countertopMat.needsUpdate = true;
      objectsGroupRef.current?.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const meshMaterials = Array.isArray(node.material)
          ? node.material
          : [node.material];
        meshMaterials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial) {
            if (material.userData.isCountertopSurface) {
              material.map = newTopTex;
              material.needsUpdate = true;
            } else if (material.userData.isCountertopEdge) {
              material.color.copy(
                getCountertopTextureAverageColor(newTopTex, material.color),
              );
            }
          }
        });
      });
    }
    if (mats.brassMat) {
      const hwProps = getHardwareMaterialProps(selectedHardware);
      mats.brassMat.color.set(hwProps.color);
      mats.brassMat.metalness = hwProps.metalness;
      mats.brassMat.roughness = hwProps.roughness;
      mats.brassMat.needsUpdate = true;
    }
    dirtyRef.current = true;
  }, [
    materials?.cabinetFinish?.color,
    materials?.countertop?.color,
    materials?.countertop?.id,
    selectedHardware,
  ]);

  // 2. Room finishes (Flooring, Walls, Ceilings) - Only runs when floor/wall/ceiling materials change
  useEffect(() => {
    latestMatsRef.current = materials;
    const mats = sharedMatsRef.current;
    // Rebuild floor texture based on selected floor design
    const floorMatType = materials?.flooring?.material || "hardwood_oak";
    const floorColor = materials?.flooring?.color || "#D4B996";

    if (texturesRef.current.floorMap) {
      texturesRef.current.floorMap.dispose();
    }
    if (texturesRef.current.floorRough) {
      texturesRef.current.floorRough.dispose();
    }

    if (floorMatType === "herringbone") {
      const { map, roughnessMap } = createHerringboneFloorTexture(floorColor);
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = roughnessMap;
    } else if (floorMatType === "slate_hex") {
      const map = createHexagonTileTexture(floorColor);
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = map;
    } else if (floorMatType === "terrazzo") {
      const map = createTerrazzoTexture(floorColor);
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = map;
    } else if (floorMatType === "checkerboard") {
      const map = createCheckerboardFloorTexture();
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = map;
    } else if (floorMatType === "polished_concrete") {
      const map = createConcreteFloorTexture(floorColor);
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = map;
    } else if (floorMatType === "marble_calacatta") {
      const map = createMarbleTexture(floorColor);
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = map;
    } else {
      const { map, roughnessMap } = createWoodFloorTexture(floorColor);
      texturesRef.current.floorMap = map;
      texturesRef.current.floorRough = roughnessMap;
    }

    if (texturesRef.current.floorMap) {
      texturesRef.current.floorMap.anisotropy = 8;
    }
    if (texturesRef.current.floorRough) {
      texturesRef.current.floorRough.anisotropy = 8;
    }

    // Dynamic Wall Material Update (Instant Three.js Material Sync)
    if (mats.wallMat) {
      const curWallColor = materials?.wallPaint?.color || "#f8fafc";
      const curWallDesign = materials?.wallPaint?.design || "paint";
      let newWallTex: THREE.Texture | null = null;
      // A generated / uploaded wall design wins over the stored preset
      // design, the same as in the room rebuild; otherwise this sync
      // replaced it with the previous preset texture on the wall faces.
      const customWallTex =
        materials?.wallPaint?.customUploadId && texturesRef.current.customWallTex
          ? texturesRef.current.customWallTex
          : null;
      if (customWallTex) {
        newWallTex = null;
      } else if (curWallDesign === "slat_wood") {
        newWallTex = createSlatWoodTexture(curWallColor);
      } else if (curWallDesign === "subway_tile") {
        newWallTex = createSubwayTileTexture(curWallColor);
      } else if (curWallDesign === "shiplap") {
        newWallTex = createShiplapTexture(curWallColor);
      } else if (curWallDesign === "brick") {
        newWallTex = createBrickWallTexture(curWallColor);
      } else if (curWallDesign === "marble_slab") {
        newWallTex = createMarbleTexture(curWallColor);
      } else if (curWallDesign === "venetian_plaster") {
        newWallTex = createVenetianPlasterTexture(curWallColor);
      }

      if (texturesRef.current.wallTex) {
        texturesRef.current.wallTex.dispose();
      }
      texturesRef.current.wallTex = newWallTex || undefined;

      const isGlossy =
        curWallDesign === "marble_slab" || curWallDesign === "subway_tile";
      mats.wallMat.color.set(
        customWallTex || (newWallTex && curWallDesign !== "paint") ? 0xffffff : curWallColor,
      );
      mats.wallMat.map = customWallTex || newWallTex;
      mats.wallMat.roughness = isGlossy ? 0.22 : 0.88;
      mats.wallMat.side = THREE.FrontSide;
      mats.wallMat.needsUpdate = true;
    }

    // The ceiling stays hidden until the user turns it on with the Ceiling button.

    roomDirtyRef.current = true;
  }, [
    materials,
    materials?.flooring?.material,
    materials?.flooring?.color,
    materials?.flooring?.customUploadId,
    materials?.wallPaint?.color,
    materials?.wallPaint?.design,
    materials?.wallPaint?.accentWall,
    materials?.wallPaint?.walls,
    materials?.wallPaint?.customUploadId,
    materials?.backsplash?.customUploadId,
    materials?.ceiling?.design,
    materials?.ceiling?.color,
    materials?.ceiling?.customUploadId,
  ]);

  // Dynamic 60fps refresh of wall cutout geometry while dragging doors and windows
  const refreshWallCutouts = (
    wallName: "north" | "south" | "east" | "west",
    ops: WallOpening[],
  ) => {
    if (!roomGroupRef.current) return;
    const southWall = roomGroupRef.current.getObjectByName(
      "southWallGroup",
    ) as THREE.Group;
    const wallGroup =
      wallName === "south"
        ? southWall
        : (roomGroupRef.current.getObjectByName(
            `${wallName}WallGroup`,
          ) as THREE.Group);
    if (!wallGroup) return;

    const dims = latestDimsRef.current;
    const roomW = dims.widthInches;
    const roomL = dims.lengthInches;
    const roomH = dims.heightInches || 108;
    const wallLen =
      wallName === "north" || wallName === "south" ? roomW : roomL;

    const isWallActive = (w: "north" | "south" | "east" | "west") => {
      if (dims.activeWalls) return Boolean(dims.activeWalls[w]);
      return dims.layoutType !== "empty";
    };

    const extendLeft =
      (wallName === "north" || wallName === "south") && isWallActive("west");
    const extendRight =
      (wallName === "north" || wallName === "south") && isWallActive("east");

    const wallMat =
      sharedMatsRef.current?.wallMat ||
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 });

    buildWallSegmentsWithCutouts(
      wallName,
      wallLen,
      roomH,
      roomW,
      roomL,
      wallGroup,
      ops,
      latestMatsRef.current,
      wallMat,
      texturesRef.current,
      extendLeft,
      extendRight,
    );
  };

  const isNodeVisible = (node: THREE.Object3D | null): boolean => {
    let n: THREE.Object3D | null = node;
    while (n) {
      if (!n.visible) return false;
      n = n.parent;
    }
    return true;
  };

  const isInteractiveSelectableAt = (clientX: number, clientY: number) => {
    const canvas = rendererRef.current?.domElement;
    const camera = cameraRef.current;
    const rect = canvas?.getBoundingClientRect();
    if (!canvas || !camera || !rect || rect.width <= 0 || rect.height <= 0) {
      return false;
    }

    raycasterRef.current.setFromCamera(
      new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      ),
      camera,
    );

    const hasTaggedHit = (
      root: THREE.Object3D | null,
      dataKey: "objectId" | "openingId",
    ) => {
      if (!root) return false;
      root.updateMatrixWorld(true);
      return raycasterRef.current
        .intersectObjects(root.children, true)
        .some((hit) => {
          if (!isNodeVisible(hit.object)) return false;
          let node: THREE.Object3D | null = hit.object;
          while (node && node !== root) {
            if (node.userData?.[dataKey]) return true;
            node = node.parent;
          }
          return false;
        });
    };

    return (
      hasTaggedHit(objectsGroupRef.current, "objectId") ||
      hasTaggedHit(roomGroupRef.current, "openingId")
    );
  };

  const handleDoubleClickCanvas = (e: React.MouseEvent) => {
    if (
      isReadOnly ||
      (e.target as HTMLElement).closest(
        "button, aside, [role='button'], input",
      ) ||
      isInteractiveSelectableAt(e.clientX, e.clientY)
    ) {
      return;
    }

    const s = controlsStateRef.current;
    if (s.isFirstPerson) {
      switchToOutsideView();
    } else {
      switchToInsideView();
    }
  };

  // Pointer & Touch Listeners for 360 Orbit, Pan, Zoom & 3D Interactive Object Dragging
  const handlePointerDown = (e: React.PointerEvent) => {
    // Only handle if clicking canvas directly or container background
    if (
      (e.target as HTMLElement).closest("button, aside, [role='button'], input")
    )
      return;

    const startX = e.clientX;
    const startY = e.clientY;
    const downButton = e.button;
    const downPointerId = e.pointerId;

    const canvas = rendererRef.current?.domElement;
    if (!canvas || !cameraRef.current || !objectsGroupRef.current) return;

    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const my = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(
      new THREE.Vector2(mx, my),
      cameraRef.current,
    );

    // 1. Check if left-click directly hit an interactive 3D wall opening (door/window) to drag along walls (only in Move tool mode & never in presentation mode)
    if (
      e.button === 0 &&
      !isPresentationMode &&
      activeMode !== "zoom" &&
      activeToolRef.current === "move" &&
      roomGroupRef.current
    ) {
      const roomIntersects = raycasterRef.current.intersectObjects(
        roomGroupRef.current.children,
        true,
      );
      let hitOpeningId: string | null = null;
      for (const hit of roomIntersects) {
        if (!isNodeVisible(hit.object)) continue;
        let curr: THREE.Object3D | null = hit.object;
        while (curr && curr !== roomGroupRef.current) {
          if (curr.userData?.openingId) {
            hitOpeningId = curr.userData.openingId;
            break;
          }
          curr = curr.parent;
        }
        if (hitOpeningId) break;
      }

      if (hitOpeningId) {
        const hitOpening = latestOpeningsRef.current.find(
          (o) => o.id === hitOpeningId,
        );
        if (hitOpening) {
          onSelectOpeningRef.current?.(hitOpeningId);
          onSelectObjectRef.current(null);
          onSelectSurfaceRef.current?.(null);

          // Find the 3D group for this opening
          let opGroup = roomGroupRef.current.getObjectByName(
            `opening-${hitOpening.id}`,
          );
          const southWall =
            roomGroupRef.current.getObjectByName("southWallGroup");
          if (!opGroup && southWall) {
            opGroup = southWall.getObjectByName(`opening-${hitOpening.id}`);
          }

          // Immediately update selection bounding box to wrap the clicked door/window
          if (opGroup && sceneRef.current) {
            if (selectBoxRef.current) {
              sceneRef.current.remove(selectBoxRef.current);
              selectBoxRef.current.geometry.dispose();
              selectBoxRef.current = null;
            }
            opGroup.updateMatrixWorld(true);
            const bbox = new THREE.BoxHelper(opGroup, 0x0284c7);
            sceneRef.current.add(bbox);
            selectBoxRef.current = bbox;
          }

          const opW = hitOpening.widthInches || hitOpening.width || 36;
          const isDoor = hitOpening.type !== "window";
          const elev = isDoor
            ? 0
            : typeof hitOpening.elevation === "number"
              ? hitOpening.elevation
              : (hitOpening.sillHeightInches ?? 36);

          let currentWall: WallName = hitOpening.wall;
          let currentOffset =
            typeof hitOpening.offsetInches === "number"
              ? hitOpening.offsetInches
              : (hitOpening.offset ?? 0);
          let hasMoved = false;

          const hitPt = roomIntersects[0]?.point;
          const initRx = hitPt
            ? hitPt.x + latestDimsRef.current.widthInches / 2
            : currentOffset + opW / 2;
          const initRz = hitPt
            ? hitPt.z + latestDimsRef.current.lengthInches / 2
            : currentOffset + opW / 2;
          let dragOffsetAlongWall =
            hitOpening.wall === "north" || hitOpening.wall === "south"
              ? Math.max(0, Math.min(opW, initRx - currentOffset))
              : Math.max(0, Math.min(opW, initRz - currentOffset));

          const computeWallTarget = (
            ray: THREE.Ray,
          ): { wall: WallName; offsetInches: number } | null => {
            const dims = latestDimsRef.current;
            const roomW = dims.widthInches;
            const roomL = dims.lengthInches;
            const roomH = dims.heightInches;

            const testPlanes: { plane: THREE.Plane; isWall?: boolean }[] = [
              {
                plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), roomL / 2),
                isWall: true,
              }, // North
              {
                plane: new THREE.Plane(new THREE.Vector3(0, 0, -1), roomL / 2),
                isWall: true,
              }, // South
              {
                plane: new THREE.Plane(new THREE.Vector3(-1, 0, 0), roomW / 2),
                isWall: true,
              }, // East
              {
                plane: new THREE.Plane(new THREE.Vector3(1, 0, 0), roomW / 2),
                isWall: true,
              }, // West
              { plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -elev) },
              { plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) },
            ];

            let bestPoint: THREE.Vector3 | null = null;
            let bestDist = Infinity;
            const candidate = new THREE.Vector3();

            for (const { plane, isWall } of testPlanes) {
              if (ray.intersectPlane(plane, candidate)) {
                const distToOrigin = candidate.distanceTo(ray.origin);
                const dirToCandidate = new THREE.Vector3()
                  .subVectors(candidate, ray.origin)
                  .normalize();
                if (dirToCandidate.dot(ray.direction) > 0.25) {
                  if (isWall) {
                    if (
                      candidate.y >= -20 &&
                      candidate.y <= roomH + 40 &&
                      Math.abs(candidate.x) <= roomW / 2 + 50 &&
                      Math.abs(candidate.z) <= roomL / 2 + 50
                    ) {
                      if (distToOrigin < bestDist) {
                        bestDist = distToOrigin;
                        bestPoint = candidate.clone();
                      }
                    }
                  } else {
                    if (
                      Math.abs(candidate.x) <= roomW / 2 + 80 &&
                      Math.abs(candidate.z) <= roomL / 2 + 80
                    ) {
                      if (distToOrigin < bestDist) {
                        bestDist = distToOrigin;
                        bestPoint = candidate.clone();
                      }
                    }
                  }
                }
              }
            }

            if (!bestPoint) return null;
            const roomX = bestPoint.x + roomW / 2;
            const roomZ = bestPoint.z + roomL / 2;
            const res = projectPointToRoomWalls(
              roomX,
              roomZ,
              dims,
              opW,
              currentWall,
              dragOffsetAlongWall,
            );
            if (res.wall !== currentWall) {
              const newCoord =
                res.wall === "north" || res.wall === "south" ? roomX : roomZ;
              dragOffsetAlongWall = Math.max(
                0,
                Math.min(opW, newCoord - res.offsetInches),
              );
            }
            return res;
          };

          let openingDragRafId: number | null = null;
          let lastOpeningSyncAt = 0;
          let openingInteractionStarted = false;
          // A state sync can rebuild the room shell; always move the CURRENT
          // opening group, never a detached one from before the rebuild.
          const liveOpGroup = (): THREE.Object3D | undefined =>
            roomGroupRef.current?.getObjectByName(`opening-${hitOpening.id}`) ||
            roomGroupRef.current
              ?.getObjectByName("southWallGroup")
              ?.getObjectByName(`opening-${hitOpening.id}`) ||
            opGroup ||
            undefined;
          let latestOpeningDrag = {
            wall: currentWall,
            offset: currentOffset,
          };

          const onDragMove = (ev: PointerEvent) => {
            const curMx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
            const curMy = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
            raycasterRef.current.setFromCamera(
              new THREE.Vector2(curMx, curMy),
              cameraRef.current!,
            );

            const target = computeWallTarget(raycasterRef.current.ray);
            if (target) {
              hasMoved = true;
              if (!openingInteractionStarted) {
                openingInteractionStarted = true;
                onInteractionStartRef.current?.();
              }
              const opGroup = liveOpGroup();
              const prevWall = currentWall;
              currentWall = target.wall;
              currentOffset = target.offsetInches;

              // Fluidly reposition 3D opening group at 60fps
              if (opGroup) {
                const t = getOpening3DTransform(
                  target.wall,
                  target.offsetInches,
                  opW,
                  elev,
                  latestDimsRef.current.widthInches,
                  latestDimsRef.current.lengthInches,
                );
                opGroup.position.set(t.posX, t.elev, t.posZ);
                opGroup.rotation.y = t.rotY;

                // Ensure correct parent for South vs other walls
                const targetWallGroup =
                  target.wall === "south"
                    ? southWall
                    : (roomGroupRef.current?.getObjectByName(
                        `${target.wall}WallGroup`,
                      ) as THREE.Group);
                if (targetWallGroup && opGroup.parent !== targetWallGroup) {
                  targetWallGroup.add(opGroup);
                }

                // Keep selection outline synchronized with the moving opening at 60fps
                roomGroupRef.current?.updateMatrixWorld(true);
                opGroup.updateMatrixWorld(true);
                if (selectBoxRef.current) {
                  selectBoxRef.current.setFromObject(opGroup);
                }
              }

              // Update latestOpeningsRef with the active drag coordinates
              latestOpeningsRef.current = latestOpeningsRef.current.map((o) =>
                o.id === hitOpening.id
                  ? {
                      ...o,
                      wall: currentWall,
                      offsetInches: currentOffset,
                      offset: currentOffset,
                    }
                  : o,
              );

              // Instantly rebuild the wall cutout in real-time so the hole smoothly shifts with the door/window!
              refreshWallCutouts(currentWall, latestOpeningsRef.current);
              if (prevWall !== currentWall) {
                refreshWallCutouts(prevWall, latestOpeningsRef.current);
              }

              // Real-time synchronization to 2D Plan in Split View
              latestOpeningDrag = { wall: currentWall, offset: currentOffset };
              if (
                syncWhileDraggingRef.current &&
                openingDragRafId === null &&
                performance.now() - lastOpeningSyncAt >= 120
              ) {
                openingDragRafId = requestAnimationFrame(() => {
                  openingDragRafId = null;
                  lastOpeningSyncAt = performance.now();
                  onUpdateOpeningRef.current?.({
                    ...hitOpening,
                    wall: latestOpeningDrag.wall,
                    offsetInches: latestOpeningDrag.offset,
                    offset: latestOpeningDrag.offset,
                  });
                });
              }
            }
          };

          const onDragUp = () => {
            window.removeEventListener("pointermove", onDragMove);
            window.removeEventListener("pointerup", onDragUp);

            if (openingDragRafId !== null) {
              cancelAnimationFrame(openingDragRafId);
              openingDragRafId = null;
            }

            const finalOpGroup = liveOpGroup();
            if (finalOpGroup) {
              roomGroupRef.current?.updateMatrixWorld(true);
              finalOpGroup.updateMatrixWorld(true);
              if (selectBoxRef.current) {
                selectBoxRef.current.setFromObject(finalOpGroup);
              }
            }

            if (
              hasMoved &&
              (currentWall !== hitOpening.wall ||
                currentOffset !==
                  (hitOpening.offsetInches ?? hitOpening.offset))
            ) {
              onUpdateOpeningRef.current?.({
                ...hitOpening,
                wall: currentWall,
                offsetInches: currentOffset,
                offset: currentOffset,
              });
            }
            if (openingInteractionStarted) onInteractionEndRef.current?.();
            dirtyRef.current = true;
          };

          window.addEventListener("pointermove", onDragMove);
          window.addEventListener("pointerup", onDragUp);
          return;
        }
      }
    }

    // 2. Check if left-click directly hit an interactive 3D design object to drag or select (only in Move tool mode & never in presentation mode)
    if (
      e.button === 0 &&
      !isPresentationMode &&
      activeMode !== "zoom" &&
      activeToolRef.current === "move"
    ) {
      objectsGroupRef.current.updateMatrixWorld(true);
      const intersects = raycasterRef.current.intersectObjects(
        objectsGroupRef.current.children,
        true,
      );
      const objectHit = findSelectableObjectHit(
        intersects,
        objectsGroupRef.current,
        isNodeVisible,
      );
      const hitId = objectHit?.objectId ?? null;
      const hitPointInitial = objectHit?.point ?? null;

      if (hitId) {
        onSelectObjectRef.current(hitId);
        onSelectOpeningRef.current?.(null);
        onSelectSurfaceRef.current?.(null);

        const hitObj = latestObjectsRef.current.find((o) => o.id === hitId);
        const meshEntry = meshMapRef.current.get(hitId);

        if (hitObj && meshEntry) {
          const isWallMounted = isWallMountedItem(hitObj);
          const origW = hitObj.dimensions.width;
          const origD = hitObj.dimensions.depth;
          const effH = hitObj.dimensions.height || 36;
          const cid = (hitObj.catalogId || "").toLowerCase();
          const cat = (hitObj.category || "").toLowerCase();

          let currentRot = hitObj.rotation || 0;
          const isRot = currentRot === 90 || currentRot === 270;
          const effW = isRot ? origD : origW;
          const effD = isRot ? origW : origD;

          let currentX = hitObj.position.x;
          let currentZ = hitObj.position.z;
          let currentY =
            typeof hitObj.position.y === "number" ? hitObj.position.y : 0;
          let hasMoved = false;
          const startX = e.clientX;
          const startY = e.clientY;
          let lastEvX = e.clientX;
          let lastEvY = e.clientY;

          // Drag plane anchored at the exact elevation of the grabbed point (or mesh center elevation)
          // This eliminates perspective parallax and guarantees 1:1 mouse movement
          const grabElevation = hitPointInitial
            ? hitPointInitial.y
            : (meshEntry.group.position.y ?? 0);
          const dragPlane = new THREE.Plane(
            new THREE.Vector3(0, 1, 0),
            -grabElevation,
          );

          const wallForRotation = (rotation: number): WallName => {
            const normalized = ((rotation % 360) + 360) % 360;
            if (normalized === 90) return "west";
            if (normalized === 180) return "south";
            if (normalized === 270) return "east";
            return "north";
          };

          const getWallRayHitPoint = (
            ray: THREE.Ray,
          ): { point: THREE.Vector3; wall: WallName } | null => {
            const dims = latestDimsRef.current;
            const roomW = dims.widthInches;
            const roomL = dims.lengthInches;
            const roomH = dims.heightInches;
            const activeWalls = dims.activeWalls;
            const wallPlanes: { wall: WallName; plane: THREE.Plane }[] = [
              {
                wall: "north",
                plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), roomL / 2),
              },
              {
                wall: "south",
                plane: new THREE.Plane(new THREE.Vector3(0, 0, -1), roomL / 2),
              },
              {
                wall: "east",
                plane: new THREE.Plane(new THREE.Vector3(-1, 0, 0), roomW / 2),
              },
              {
                wall: "west",
                plane: new THREE.Plane(new THREE.Vector3(1, 0, 0), roomW / 2),
              },
            ];

            let bestHit: { point: THREE.Vector3; wall: WallName } | null = null;
            let bestDistance = Infinity;
            const candidate = new THREE.Vector3();

            for (const { wall, plane } of wallPlanes) {
              if (activeWalls && !activeWalls[wall]) continue;
              if (!ray.intersectPlane(plane, candidate)) continue;
              if (new THREE.Vector3().subVectors(candidate, ray.origin).dot(ray.direction) <= 0) {
                continue;
              }
              if (
                candidate.y < -20 ||
                candidate.y > roomH + 40 ||
                Math.abs(candidate.x) > roomW / 2 + 50 ||
                Math.abs(candidate.z) > roomL / 2 + 50
              ) {
                continue;
              }

              const distance = candidate.distanceTo(ray.origin);
              if (distance < bestDistance) {
                bestDistance = distance;
                bestHit = { point: candidate.clone(), wall };
              }
            }

            return bestHit;
          };

          const getRayHitPoint = (ray: THREE.Ray): THREE.Vector3 | null => {
            const pt = new THREE.Vector3();
            const cam = cameraRef.current;
            if (!cam) return null;
            const rayDirY = ray.direction.y;
            const isLookingTowardsPlane =
              (cam.position.y > grabElevation && rayDirY < -0.04) ||
              (cam.position.y < grabElevation && rayDirY > 0.04);

            if (isLookingTowardsPlane && ray.intersectPlane(dragPlane, pt)) {
              if (cam.position.distanceTo(pt) < 4000) {
                return pt;
              }
            }
            return null;
          };

          const activeWallsAtStart = latestDimsRef.current.activeWalls;
          const hasActiveWalls =
            !activeWallsAtStart || Object.values(activeWallsAtStart).some(Boolean);
          let wallItemCurrentWall = wallForRotation(currentRot);
          const initialWallHit =
            isWallMounted && hasActiveWalls
              ? getWallRayHitPoint(raycasterRef.current.ray)
              : null;
          if (initialWallHit) wallItemCurrentWall = initialWallHit.wall;

          const initHit = isWallMounted
            ? (initialWallHit?.point ?? getRayHitPoint(raycasterRef.current.ray))
            : getRayHitPoint(raycasterRef.current.ray);
          const roomWAtStart = latestDimsRef.current.widthInches;
          const roomLAtStart = latestDimsRef.current.lengthInches;
          let wallCursorRoomX = initialWallHit
            ? initialWallHit.point.x + roomWAtStart / 2
            : hitObj.position.x + effW / 2;
          let wallCursorRoomZ = initialWallHit
            ? initialWallHit.point.z + roomLAtStart / 2
            : hitObj.position.z + effD / 2;
          const wallGrabCoordinate =
            wallItemCurrentWall === "north" ||
            wallItemCurrentWall === "south"
              ? wallCursorRoomX
              : wallCursorRoomZ;
          const wallItemStartCoordinate =
            wallItemCurrentWall === "north" ||
            wallItemCurrentWall === "south"
              ? hitObj.position.x
              : hitObj.position.z;
          const wallItemGrabRatio = Math.max(
            0,
            Math.min(
              1,
              (wallGrabCoordinate - wallItemStartCoordinate) / origW,
            ),
          );
          const dragOffsetWorldX = initHit
            ? meshEntry.group.position.x - initHit.x
            : 0;
          const dragOffsetWorldZ = initHit
            ? meshEntry.group.position.z - initHit.z
            : 0;

          let accumulatedWorldX = meshEntry.group.position.x;
          let accumulatedWorldZ = meshEntry.group.position.z;

          let dragRafId: number | null = null;
          let lastDragSyncAt = 0;
          let interactionStarted = false;
          // The mesh can be rebuilt mid-drag (e.g. a wall cabinet snapping to a
          // new rotation), so always move the CURRENT group for this object.
          const dragGroup = () =>
            (meshMapRef.current.get(hitObj.id) || meshEntry).group;
          let latestDragCoords = {
            rot: currentRot,
            x: currentX,
            y: currentY,
            z: currentZ,
          };

          const onDragMove = (ev: PointerEvent) => {
            const moveDist = Math.hypot(
              ev.clientX - startX,
              ev.clientY - startY,
            );
            if (moveDist < 3 && !hasMoved) {
              return;
            }
            const curMx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
            const curMy = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
            raycasterRef.current.setFromCamera(
              new THREE.Vector2(curMx, curMy),
              cameraRef.current!,
            );

            const wallHit =
              isWallMounted && hasActiveWalls
                ? getWallRayHitPoint(raycasterRef.current.ray)
                : null;
            const hitPoint = isWallMounted
              ? (wallHit?.point ?? getRayHitPoint(raycasterRef.current.ray))
              : getRayHitPoint(raycasterRef.current.ray);
            let targetWorldX: number;
            let targetWorldZ: number;

            if (isWallMounted && hasActiveWalls) {
              if (wallHit) {
                wallCursorRoomX = wallHit.point.x + roomWAtStart / 2;
                wallCursorRoomZ = wallHit.point.z + roomLAtStart / 2;
              } else {
                // Near-parallel wall rays cannot be intersected reliably; keep
                // the drag moving along the attached wall using screen deltas.
                const deltaPxX = ev.clientX - lastEvX;
                const deltaPxY = ev.clientY - lastEvY;
                const cam = cameraRef.current!;
                const dist = cam.position.distanceTo(dragGroup().position);
                const fovRad = THREE.MathUtils.degToRad(cam.fov);
                const unitsPerPixel =
                  (2 * dist * Math.tan(fovRad / 2)) / rect.height;
                const camDir = cam.getWorldDirection(new THREE.Vector3());
                const camHorizRight = new THREE.Vector3(
                  -camDir.z,
                  0,
                  camDir.x,
                ).normalize();
                const camHorizForward = new THREE.Vector3(
                  camDir.x,
                  0,
                  camDir.z,
                ).normalize();
                const deltaWorldX =
                  (deltaPxX * camHorizRight.x -
                    deltaPxY * camHorizForward.x) *
                  unitsPerPixel;
                const deltaWorldZ =
                  (deltaPxX * camHorizRight.z -
                    deltaPxY * camHorizForward.z) *
                  unitsPerPixel;

                if (
                  wallItemCurrentWall === "north" ||
                  wallItemCurrentWall === "south"
                ) {
                  wallCursorRoomX += deltaWorldX;
                  wallCursorRoomZ =
                    wallItemCurrentWall === "north" ? 0 : roomLAtStart;
                } else {
                  wallCursorRoomZ += deltaWorldZ;
                  wallCursorRoomX =
                    wallItemCurrentWall === "west" ? 0 : roomWAtStart;
                }
              }
              targetWorldX = wallCursorRoomX - roomWAtStart / 2;
              targetWorldZ = wallCursorRoomZ - roomLAtStart / 2;
            } else if (hitPoint) {
              targetWorldX = hitPoint.x + dragOffsetWorldX;
              targetWorldZ = hitPoint.z + dragOffsetWorldZ;
              accumulatedWorldX = targetWorldX;
              accumulatedWorldZ = targetWorldZ;
            } else {
              // Shallow camera angle fallback: scale screen pixel deltas by camera distance and FOV
              const deltaPxX = ev.clientX - lastEvX;
              const deltaPxY = ev.clientY - lastEvY;
              const cam = cameraRef.current!;
              const dist = cam.position.distanceTo(dragGroup().position);
              const fovRad = THREE.MathUtils.degToRad(cam.fov);
              const unitsPerPixel =
                (2 * dist * Math.tan(fovRad / 2)) / rect.height;

              const camDir = cam.getWorldDirection(new THREE.Vector3());
              const camHorizRight = new THREE.Vector3(
                -camDir.z,
                0,
                camDir.x,
              ).normalize();
              const camHorizForward = new THREE.Vector3(
                camDir.x,
                0,
                camDir.z,
              ).normalize();

              accumulatedWorldX +=
                (deltaPxX * camHorizRight.x - deltaPxY * camHorizForward.x) *
                unitsPerPixel;
              accumulatedWorldZ +=
                (deltaPxX * camHorizRight.z - deltaPxY * camHorizForward.z) *
                unitsPerPixel;
              targetWorldX = accumulatedWorldX;
              targetWorldZ = accumulatedWorldZ;
            }
            lastEvX = ev.clientX;
            lastEvY = ev.clientY;

            hasMoved = true;
            if (!interactionStarted) {
              interactionStarted = true;
              onInteractionStartRef.current?.();
            }
            const roomW = latestDimsRef.current.widthInches;
            const roomL = latestDimsRef.current.lengthInches;

            const centerRoomX = targetWorldX + roomW / 2;
            const centerRoomZ = targetWorldZ + roomL / 2;

            let finalX: number;
            let finalZ: number;
            let targetY: number;

            if (isChimneyItem(hitObj)) {
              // Range Hoods / Chimneys: snap over cooktop/range or to perimeter walls at 66"
              const snapped = snapChimneyToWallOrRange(
                hitObj,
                centerRoomX - origW / 2,
                centerRoomZ - origD / 2,
                roomW,
                roomL,
                latestObjectsRef.current,

                false,
                latestDimsRef.current.activeWalls,
              );
              finalX = snapped.x;
              finalZ = snapped.z;
              currentRot = snapped.rotation;
              targetY = 66;
            } else if (isWallMounted || isWallCabinetItem(hitObj)) {
              // Keep mounted items attached to a perimeter wall during dragging.
              const cursorRoomX =
                isWallMounted && hasActiveWalls
                  ? wallCursorRoomX
                  : centerRoomX;
              const cursorRoomZ =
                isWallMounted && hasActiveWalls
                  ? wallCursorRoomZ
                  : centerRoomZ;
              const snapped = snapWallCabinetToWall(
                hitObj,
                cursorRoomX,
                cursorRoomZ,
                roomW,
                roomL,
                latestObjectsRef.current,
                latestDimsRef.current.activeWalls,
                wallItemCurrentWall,
                wallItemGrabRatio,
              );
              finalX = snapped.x;
              finalZ = snapped.z;
              currentRot = snapped.rotation;
              wallItemCurrentWall = snapped.wall;
              targetY = snapped.y;
            } else {
              // Keep strictly contained within the room bounds:
              const effMaxW = Math.max(0, roomW - effW);
              const effMaxL = Math.max(0, roomL - effD);
              finalX = Math.max(
                0,
                Math.min(effMaxW, centerRoomX - effW / 2),
              );
              finalZ = Math.max(
                0,
                Math.min(effMaxL, centerRoomZ - effD / 2),
              );

              // Real-time dynamic surface elevation (Glide over underlying objects!)
              const otherObjects = latestObjectsRef.current.filter(
                (o) => o.id !== hitObj.id,
              );
              const stackY = calculateStackedElevation(
                {
                  ...hitObj,
                  rotation: currentRot,
                  position: { ...hitObj.position, y: undefined },
                },
                finalX,
                finalZ,
                otherObjects,
              );

              targetY = stackY;
            }

            const isRotNow = currentRot === 90 || currentRot === 270;
            const effWNow = isRotNow ? origD : origW;
            const effDNow = isRotNow ? origW : origD;
            const renderX = finalX;
            const renderZ = finalZ;

            // Move the 3D mesh directly, at cursor speed. The project state is
            // NOT written per pointer event (that re-rendered the whole editor,
            // pushed an undo entry and serialised the project every frame).
            liveDragRef.current = {
              id: hitObj.id,
              x: -roomW / 2 + renderX + effWNow / 2,
              y: (targetY <= 0.01 ? 0.04 : targetY) + effH / 2,
              z: -roomL / 2 + renderZ + effDNow / 2,
              rotY: (currentRot * Math.PI) / 180,
            };
            applyLiveDragRef.current();

            currentX = finalX;
            currentY = targetY;
            currentZ = finalZ;

            // Real-time synchronization to 2D Plan in Split View
            latestDragCoords = {
              rot: currentRot,
              x: finalX,
              y: targetY,
              z: finalZ,
            };

            // Live 2D sync (split view only), at most ~8 times per second.
            if (
              syncWhileDraggingRef.current &&
              dragRafId === null &&
              performance.now() - lastDragSyncAt >= 120
            ) {
              dragRafId = requestAnimationFrame(() => {
                dragRafId = null;
                lastDragSyncAt = performance.now();
                onUpdateObjectRef.current?.(hitObj.id, {
                  rotation: latestDragCoords.rot,
                  position: {
                    ...hitObj.position,
                    x: latestDragCoords.x,
                    y: latestDragCoords.y,
                    z: latestDragCoords.z,
                  },
                });
              });
            }
          };

          const onDragUp = () => {
            window.removeEventListener("pointermove", onDragMove);
            window.removeEventListener("pointerup", onDragUp);

            if (dragRafId !== null) {
              cancelAnimationFrame(dragRafId);
              dragRafId = null;
            }

            const moved =
              hasMoved &&
              (currentX !== hitObj.position.x ||
                currentY !== (hitObj.position.y ?? 0) ||
                currentZ !== hitObj.position.z ||
                currentRot !== (hitObj.rotation ?? 0));
            // One state write per drag, on release.
            if (moved) {
              onUpdateObjectRef.current?.(hitObj.id, {
                rotation: currentRot,
                position: {
                  ...hitObj.position,
                  x: currentX,
                  y: currentY,
                  z: currentZ,
                },
              });
            }
            liveDragRef.current = null;
            if (interactionStarted) onInteractionEndRef.current?.();
            dirtyRef.current = true;
            // Keep object selected! Never deselect on pointer release!
          };

          window.addEventListener("pointermove", onDragMove);
          window.addEventListener("pointerup", onDragUp);
          return;
        }
      }
    }

    const startsCameraGesture =
      e.button === 0 ||
      (!isReadOnly && (e.button === 1 || e.button === 2));

    // 2. Fallback to Camera Orbit / Pan if not dragging an object or opening
    const state = controlsStateRef.current;
    if (e.button === 0) {
      if (!isReadOnly && (activeMode === "pan" || e.shiftKey)) {
        state.isPanning = true;
      } else {
        state.isRotating = true;
      }
    } else if (!isReadOnly && (e.button === 1 || e.button === 2)) {
      // Middle-click or Right-click pan (disabled in client presentation mode)
      state.isPanning = true;
      if (e.button === 2) {
        rightClickMovedRef.current = false;
      }
    } else if (e.button === 2) {
      rightClickMovedRef.current = false;
    }
    state.lastMouseX = e.clientX;
    state.lastMouseY = e.clientY;

    const roomWNow = latestDimsRef.current.widthInches || 180;
    const roomLNow = latestDimsRef.current.lengthInches || 144;
    const roomHNow = latestDimsRef.current.heightInches || 108;
    const isInsideNow =
      Math.abs(state.camPos.x) < roomWNow / 2 &&
      Math.abs(state.camPos.z) < roomLNow / 2 &&
      state.camPos.y < roomHNow;

    if (startsCameraGesture && !isInsideNow) {
      state.orbitTarget.set(0, roomHNow * 0.42, 0);
      const diff = state.camPos.clone().sub(state.orbitTarget);
      const maxR = Math.max(roomWNow, roomLNow) * 4.5;
      state.radius = Math.max(25, Math.min(maxR, diff.length()));
      state.orbitYaw = Math.atan2(diff.x, diff.z);
      const minFloorPitch = Math.asin(
        Math.max(
          -0.98,
          Math.min(0.98, (6.0 - state.orbitTarget.y) / state.radius),
        ),
      );
      state.orbitPitch = Math.max(
        minFloorPitch,
        Math.asin(
          Math.max(
            -0.99,
            Math.min(
              0.99,
              (state.camPos.y - state.orbitTarget.y) / state.radius,
            ),
          ),
        ),
      );
    }

    const onPointerMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 5) {
        rightClickMovedRef.current = true;
      }
      if (
        !startsCameraGesture ||
        Math.hypot(ev.clientX - startX, ev.clientY - startY) < 10
      ) {
        return;
      }
      const deltaX = ev.clientX - state.lastMouseX;
      const deltaY = ev.clientY - state.lastMouseY;
      state.lastMouseX = ev.clientX;
      state.lastMouseY = ev.clientY;

      const roomH = latestDimsRef.current.heightInches || 108;

      if (state.isRotating) {
        if (activeMode === "zoom") {
          const zoomStep = -deltaY * 1.2;
          zoomForward(zoomStep);
          emitZoomScale();
        } else {
          const halfW = (latestDimsRef.current.widthInches || 180) / 2;
          const halfL = (latestDimsRef.current.lengthInches || 144) / 2;
          const roomH = latestDimsRef.current.heightInches || 108;
          const isInside =
            Math.abs(state.camPos.x) < halfW &&
            Math.abs(state.camPos.z) < halfL &&
            state.camPos.y < roomH;

          if (isInside) {
            // Inside: Smooth First-Person look (rotates in-place inside room)
            state.isFirstPerson = true;
            const sensitivity = 0.0055;
            state.yaw -= deltaX * sensitivity;
            state.pitch = Math.max(
              -1.48,
              Math.min(1.48, state.pitch - deltaY * sensitivity),
            );

            const cosP = Math.cos(state.pitch);
            const fwdX = -Math.sin(state.yaw) * cosP;
            const fwdY = Math.sin(state.pitch);
            const fwdZ = -Math.cos(state.yaw) * cosP;
            state.camTarget.set(
              state.camPos.x + fwdX * 100,
              state.camPos.y + fwdY * 100,
              state.camPos.z + fwdZ * 100,
            );
            state.currentTarget.copy(state.camTarget);

            state.theta = state.yaw;
            state.phi = Math.PI / 2 - state.pitch;
          } else {
            // Outside: Rotate around center point of the house (buttery smooth orbit)
            state.isFirstPerson = false;
            state.orbitTarget.set(0, (roomH || 108) * 0.42, 0);

            const sensitivity = 0.0055;
            state.orbitYaw -= deltaX * sensitivity;

            const maxR =
              Math.max(
                latestDimsRef.current.widthInches || 180,
                latestDimsRef.current.lengthInches || 144,
              ) * 4.5;
            state.radius = Math.max(25, Math.min(maxR, state.radius));

            // Dynamically calculate the minimum orbit pitch so camera elevation stays smoothly above floor level (Y >= 6.0 in)
            const minFloorY = 6.0;
            const minFloorPitch = Math.asin(
              Math.max(
                -0.98,
                Math.min(
                  0.98,
                  (minFloorY - state.orbitTarget.y) / state.radius,
                ),
              ),
            );

            state.orbitPitch = Math.max(
              minFloorPitch,
              Math.min(
                Math.PI / 2 - 0.02,
                state.orbitPitch + deltaY * sensitivity,
              ),
            );

            const cosP = Math.cos(state.orbitPitch);
            state.camPos.set(
              state.orbitTarget.x +
                state.radius * cosP * Math.sin(state.orbitYaw),
              state.orbitTarget.y + state.radius * Math.sin(state.orbitPitch),
              state.orbitTarget.z +
                state.radius * cosP * Math.cos(state.orbitYaw),
            );

            // Gaze heading and pitch synchronized 1:1 with orbit ray
            state.yaw = state.orbitYaw;
            state.pitch = -state.orbitPitch;

            const fwdX = -Math.sin(state.yaw) * cosP;
            const fwdY = Math.sin(state.pitch);
            const fwdZ = -Math.cos(state.yaw) * cosP;

            state.camTarget.set(
              state.camPos.x + fwdX * 100,
              state.camPos.y + fwdY * 100,
              state.camPos.z + fwdZ * 100,
            );

            // Directly copy position and target during active drag to eliminate lerp lag and stutter
            state.currentPos.copy(state.camPos);
            state.currentTarget.copy(state.camTarget);

            state.theta = state.yaw;
            state.phi = Math.PI / 2 - state.pitch;
          }
        }
      } else if (state.isPanning) {
        // Direct cursor-driven height adjustment & horizontal strafing!
        // Moving cursor UP (deltaY < 0) raises camera height
        // Moving cursor DOWN (deltaY > 0) lowers camera height
        const halfW = (latestDimsRef.current.widthInches || 180) / 2;
        const halfL = (latestDimsRef.current.lengthInches || 144) / 2;
        const roomH = latestDimsRef.current.heightInches || 108;
        const isInside =
          Math.abs(state.camPos.x) < halfW &&
          Math.abs(state.camPos.z) < halfL &&
          state.camPos.y < roomH;

        const panRatio = isInside ? 0.25 : 1.0;
        const deltaH = -deltaY * 0.4 * panRatio;

        if (state.isFirstPerson) {
          state.camPos.y = Math.max(3, Math.min(3000, state.camPos.y + deltaH));
          state.camTarget.y += deltaH;
          state.eyeHeight = state.camPos.y;
          state.customTargetY = state.camPos.y;

          const rightX = Math.cos(state.yaw);
          const rightZ = -Math.sin(state.yaw);
          const strafeSpeed = 0.35 * panRatio;
          state.camPos.x += rightX * (-deltaX * strafeSpeed);
          state.camPos.z += rightZ * (-deltaX * strafeSpeed);
          state.camTarget.x += rightX * (-deltaX * strafeSpeed);
          state.camTarget.z += rightZ * (-deltaX * strafeSpeed);
        } else {
          state.orbitTarget.y = Math.max(
            4,
            Math.min(3000, state.orbitTarget.y + deltaH),
          );
          state.eyeHeight = state.orbitTarget.y;
          state.customTargetY = state.orbitTarget.y;

          const rightX = Math.cos(state.orbitYaw);
          const rightZ = -Math.sin(state.orbitYaw);
          const strafeSpeed = Math.max(0.35, state.radius * 0.0025);
          state.orbitTarget.x += rightX * (-deltaX * strafeSpeed);
          state.orbitTarget.z += rightZ * (-deltaX * strafeSpeed);
        }
      }
    };

    const onPointerCancel = () => {
      state.isRotating = false;
      state.isPanning = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
    };

    const onPointerUp = (upEv: PointerEvent) => {
      state.isRotating = false;
      state.isPanning = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);

      // Only left-click release (button 0, matching the original left pointerdown, without Ctrl)
      // should select objects, openings, or surfaces. Right-click (button 2) or Ctrl+click is
      // handled strictly by onContextMenu and must NEVER close or deselect the inspector.
      if (
        downButton !== 0 ||
        upEv.button !== 0 ||
        upEv.pointerId !== downPointerId ||
        upEv.ctrlKey ||
        performance.now() - lastContextMenuAtRef.current < 1000
      ) {
        return;
      }

      const dist = Math.hypot(upEv.clientX - startX, upEv.clientY - startY);
      if (dist < 10 && cameraRef.current && rendererRef.current) {
        const upMx = ((upEv.clientX - rect.left) / rect.width) * 2 - 1;
        const upMy = -((upEv.clientY - rect.top) / rect.height) * 2 + 1;
        raycasterRef.current.setFromCamera(
          new THREE.Vector2(upMx, upMy),
          cameraRef.current,
        );

        // 1. Check if an object was clicked on release
        if (objectsGroupRef.current) {
          objectsGroupRef.current.updateMatrixWorld(true);
          const objHits = raycasterRef.current.intersectObjects(
            objectsGroupRef.current.children,
            true,
          );
          const upHitObjId =
            findSelectableObjectHit(
              objHits,
              objectsGroupRef.current,
              isNodeVisible,
            )?.objectId ?? null;
          if (upHitObjId) {
            onSelectObjectRef.current(upHitObjId, false);
            onSelectOpeningRef.current?.(null, false);
            onSelectSurfaceRef.current?.(null);
            setContextMenu(null);
            if (onPickSceneTargetRef.current) {
              const matchedObj = latestObjectsRef.current.find(
                (o) => o.id === upHitObjId,
              );
              // Pass only object identity — no raw coordinates so the UI shows only the item name
              onPickSceneTargetRef.current({
                objectId: upHitObjId,
                objectName: matchedObj?.name,
                point: { x: 0, y: 0, z: 0, view: "3d", label: "" },
              });
            }
            return;
          }
        }

        // 2. Check if a wall opening (door/window) was clicked in 3D
        let hitOpeningId: string | null = null;
        let hitOpeningPoint: THREE.Vector3 | null = null;
        const southWall =
          roomGroupRef.current?.getObjectByName("southWallGroup");
        const openingParents = [roomGroupRef.current, southWall].filter(
          Boolean,
        ) as THREE.Object3D[];
        if (openingParents.length > 0) {
          const roomIntersects = raycasterRef.current.intersectObjects(
            openingParents,
            true,
          );
          for (const hit of roomIntersects) {
            let curr: THREE.Object3D | null = hit.object;
            while (
              curr &&
              curr !== roomGroupRef.current &&
              curr !== southWall
            ) {
              if (curr.userData?.openingId) {
                hitOpeningId = curr.userData.openingId;
                hitOpeningPoint = hit.point.clone();
                break;
              }
              curr = curr.parent;
            }
            if (hitOpeningId) break;
          }
        }

        if (hitOpeningId) {
          if (activeToolRef.current !== "view") {
            onSelectOpeningRef.current?.(hitOpeningId, false);
            onSelectObjectRef.current(null, false);
            onSelectSurfaceRef.current?.(null);
            setContextMenu(null);
          } else if (onPickSceneTargetRef.current) {
            const matchedOp = latestOpeningsRef.current.find(
              (op) => op.id === hitOpeningId,
            );
            // Pass only object identity — no raw coordinates
            onPickSceneTargetRef.current({
              objectId: hitOpeningId,
              objectName:
                matchedOp?.name ||
                (matchedOp
                  ? `${matchedOp.type} (${matchedOp.wall} wall)`
                  : undefined),
              point: { x: 0, y: 0, z: 0, view: "3d", label: "" },
            });
          }
          return;
        }

        // 3. Check if wall, floor, or ceiling was clicked in 3D
        if (roomGroupRef.current) {
          const surfaceHits = raycasterRef.current.intersectObjects(
            [roomGroupRef.current],
            true,
          );
          for (const hit of surfaceHits) {
            // Verify hit object and all parent ancestors are currently visible in the scene
            let isVis = true;
            let checkNode: THREE.Object3D | null = hit.object;
            while (checkNode) {
              if (!checkNode.visible) {
                isVis = false;
                break;
              }
              checkNode = checkNode.parent;
            }
            if (!isVis) continue;

            let curr: THREE.Object3D | null = hit.object;
            while (curr && curr !== roomGroupRef.current) {
              if (curr.userData?.surfaceType) {
                const surface = curr.userData.surfaceType as
                  | "wall"
                  | "floor"
                  | "ceiling";
                // Suppress accidental wall selection when passing through or right next to wall
                if (surface === "wall" && hit.distance < 18) {
                  break;
                }
                if (curr.userData?.wallName) {
                  clickedWallRef.current = curr.userData.wallName;
                }
                if (isPresentationMode) {
                  if (onPickSceneTargetRef.current) {
                    const rx = Math.max(
                      0,
                      Number(
                        (
                          hit.point.x +
                          latestDimsRef.current.widthInches / 2
                        ).toFixed(1),
                      ),
                    );
                    const ry = Math.max(0, Number(hit.point.y.toFixed(1)));
                    const rz = Math.max(
                      0,
                      Number(
                        (
                          hit.point.z +
                          latestDimsRef.current.lengthInches / 2
                        ).toFixed(1),
                      ),
                    );
                    const surfPrefix =
                      surface === "wall" && curr.userData?.wallName
                        ? `${String(curr.userData.wallName).charAt(0).toUpperCase() + String(curr.userData.wallName).slice(1)} Wall`
                        : surface.charAt(0).toUpperCase() + surface.slice(1);
                    onPickSceneTargetRef.current({
                      objectId: undefined,
                      objectName: undefined,
                      point: {
                        x: rx,
                        y: ry,
                        z: rz,
                        view: "3d",
                        label: `${surfPrefix} · ${(rx / 12).toFixed(1)}' × ${(rz / 12).toFixed(1)}'`,
                      },
                    });
                  }
                  onSelectObjectRef.current(null, false);
                  onSelectOpeningRef.current?.(null, false);
                  setContextMenu(null);
                  return;
                }
                latestSelectedSurfaceRef.current = surface;
                latestSelectedRef.current = null;
                latestSelectedOpeningRef.current = null;
                onSelectSurfaceRef.current?.(surface);
                onSelectObjectRef.current(null, false);
                onSelectOpeningRef.current?.(null, false);
                setContextMenu(null);
                dirtyRef.current = true;
                return;
              }
              curr = curr.parent;
            }
          }
        }

        // 4. Only deselect if clicked empty outside background
        latestSelectedRef.current = null;
        latestSelectedOpeningRef.current = null;
        latestSelectedSurfaceRef.current = null;
        onSelectObjectRef.current(null, false);
        onSelectOpeningRef.current?.(null, false);
        onSelectSurfaceRef.current?.(null, false);
        dirtyRef.current = true;
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (
      (e.target as HTMLElement).closest(
        "button, aside, [role='button'], input",
      )
    ) {
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      if (isInteractiveSelectableAt(touch.clientX, touch.clientY)) {
        const state = controlsStateRef.current;
        state.isRotating = false;
        state.isPanning = false;
        return;
      }

      const state = controlsStateRef.current;
      state.isRotating = true;
      state.lastMouseX = e.touches[0].clientX;
      state.lastMouseY = e.touches[0].clientY;

      const roomWNow = latestDimsRef.current.widthInches || 180;
      const roomLNow = latestDimsRef.current.lengthInches || 144;
      const roomHNow = latestDimsRef.current.heightInches || 108;
      const isInsideNow =
        Math.abs(state.camPos.x) < roomWNow / 2 &&
        Math.abs(state.camPos.z) < roomLNow / 2 &&
        state.camPos.y < roomHNow;

      if (!isInsideNow) {
        state.orbitTarget.set(0, roomHNow * 0.42, 0);
        const diff = state.camPos.clone().sub(state.orbitTarget);
        const maxR = Math.max(roomWNow, roomLNow) * 4.5;
        state.radius = Math.max(25, Math.min(maxR, diff.length()));
        state.orbitYaw = Math.atan2(diff.x, diff.z);
        const minFloorPitch = Math.asin(
          Math.max(
            -0.98,
            Math.min(0.98, (6.0 - state.orbitTarget.y) / state.radius),
          ),
        );
        state.orbitPitch = Math.max(
          minFloorPitch,
          Math.asin(
            Math.max(
              -0.99,
              Math.min(
                0.99,
                (state.camPos.y - state.orbitTarget.y) / state.radius,
              ),
            ),
          ),
        );
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const state = controlsStateRef.current;
    if (e.touches.length === 1 && state.isRotating) {
      const deltaX = e.touches[0].clientX - state.lastMouseX;
      const deltaY = e.touches[0].clientY - state.lastMouseY;
      state.lastMouseX = e.touches[0].clientX;
      state.lastMouseY = e.touches[0].clientY;

      const halfW = (latestDimsRef.current.widthInches || 180) / 2;
      const halfL = (latestDimsRef.current.lengthInches || 144) / 2;
      const roomH = latestDimsRef.current.heightInches || 108;
      const isInside =
        Math.abs(state.camPos.x) < halfW &&
        Math.abs(state.camPos.z) < halfL &&
        state.camPos.y < roomH;

      const touchSpeed = 0.005;
      if (isInside) {
        // Inside: First-person look in place
        state.isFirstPerson = true;
        state.yaw -= deltaX * touchSpeed;
        state.pitch = Math.max(
          -1.48,
          Math.min(1.48, state.pitch - deltaY * touchSpeed),
        );
        const cosP = Math.cos(state.pitch);
        state.camTarget.set(
          state.camPos.x - Math.sin(state.yaw) * cosP * 100,
          state.camPos.y + Math.sin(state.pitch) * 100,
          state.camPos.z - Math.cos(state.yaw) * cosP * 100,
        );
        state.currentTarget.copy(state.camTarget);
      } else {
        // Outside: Rotate around center point of the house (buttery smooth orbit)
        state.isFirstPerson = false;
        state.orbitTarget.set(0, (roomH || 108) * 0.42, 0);

        const maxR =
          Math.max(
            latestDimsRef.current.widthInches || 180,
            latestDimsRef.current.lengthInches || 144,
          ) * 4.5;
        state.radius = Math.max(25, Math.min(maxR, state.radius));

        // Dynamically calculate the minimum orbit pitch so camera elevation stays smoothly above floor level (Y >= 6.0 in)
        const minFloorY = 6.0;
        const minFloorPitch = Math.asin(
          Math.max(
            -0.98,
            Math.min(0.98, (minFloorY - state.orbitTarget.y) / state.radius),
          ),
        );

        state.orbitYaw -= deltaX * touchSpeed;
        state.orbitPitch = Math.max(
          minFloorPitch,
          Math.min(Math.PI / 2 - 0.02, state.orbitPitch + deltaY * touchSpeed),
        );

        const cosP = Math.cos(state.orbitPitch);
        state.camPos.set(
          state.orbitTarget.x + state.radius * cosP * Math.sin(state.orbitYaw),
          state.orbitTarget.y + state.radius * Math.sin(state.orbitPitch),
          state.orbitTarget.z + state.radius * cosP * Math.cos(state.orbitYaw),
        );

        state.yaw = state.orbitYaw;
        state.pitch = -state.orbitPitch;

        const fwdX = -Math.sin(state.yaw) * cosP;
        const fwdY = Math.sin(state.pitch);
        const fwdZ = -Math.cos(state.yaw) * cosP;

        state.camTarget.set(
          state.camPos.x + fwdX * 100,
          state.camPos.y + fwdY * 100,
          state.camPos.z + fwdZ * 100,
        );

        state.currentPos.copy(state.camPos);
        state.currentTarget.copy(state.camTarget);
      }
    }
  };

  const handleTouchEnd = () => {
    const state = controlsStateRef.current;
    state.isRotating = false;
    state.isPanning = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (isPresentationMode) return;
    const zoomAmount = -e.deltaY * 0.45;
    zoomForward(zoomAmount);
    emitZoomScale();
  };

  // Materials Sidebar Swatches matching client screenshot
  const cabinetColors = [
    {
      id: "white",
      name: "White",
      color: "#FFFFFF",
      border: "border-slate-300",
    },
    {
      id: "off-white",
      name: "Off-White",
      color: "#E6E2DC",
      border: "border-transparent",
    },
    {
      id: "stone-gray",
      name: "Stone Gray",
      color: "#9E9A95",
      border: "border-transparent",
    },
    {
      id: "natural-wood",
      name: "Natural Wood",
      color: "#D4B996",
      border: "border-transparent",
    },
    {
      id: "midnight-navy",
      name: "Midnight Navy",
      color: "#16253B",
      border: "border-transparent",
    },
  ];

  const countertopOptions = [
    {
      id: "white-quartz",
      name: "White Quartz",
      color: "#F6F5F2",
      preview: "#f8fafc",
    },
    {
      id: "white-marble",
      name: "White Marble",
      color: "#E8E7E4",
      preview: "#f1f5f9",
    },
    {
      id: "light-granite",
      name: "Light Granite",
      color: "#D8D6D2",
      preview: "#e2e8f0",
    },
    {
      id: "butcher-block",
      name: "Butcher Block",
      color: "#C29562",
      preview: "#d4a373",
    },
  ];

  const hardwareOptions: {
    id: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
    name: string;
    color: string;
  }[] = [
    { id: "gold-bar", name: "Gold Bar", color: "#d4af37" },
    { id: "gold-pull", name: "Gold Pull", color: "#eab308" },
    { id: "matte-black", name: "Matte Black", color: "#1e293b" },
    { id: "nickel", name: "Nickel", color: "#cbd5e1" },
  ];

  // Right-Click Context Menu Actions & Raycaster Detection
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    lastContextMenuAtRef.current = performance.now();
    if ((activeToolRef.current as string) === "view" && !onContextMenuItem)
      return;
    if (rightClickMovedRef.current) return;

    const canvas = rendererRef.current?.domElement;
    if (!canvas || !cameraRef.current) return;

    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const my = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(
      new THREE.Vector2(mx, my),
      cameraRef.current,
    );

    // 1. Raycast wall openings (doors & windows)
    let hitOpeningId: string | null = null;
    const southWall = roomGroupRef.current?.getObjectByName("southWallGroup");
    const openingParents = [roomGroupRef.current, southWall].filter(
      Boolean,
    ) as THREE.Object3D[];
    if (openingParents.length > 0) {
      const roomIntersects = raycasterRef.current.intersectObjects(
        openingParents,
        true,
      );
      for (const hit of roomIntersects) {
        if (!isNodeVisible(hit.object)) continue;
        let curr: THREE.Object3D | null = hit.object;
        while (curr && curr !== roomGroupRef.current && curr !== southWall) {
          if (curr.userData?.openingId) {
            hitOpeningId = curr.userData.openingId;
            break;
          }
          curr = curr.parent;
        }
        if (hitOpeningId) break;
      }
    }

    // 2. Raycast design objects
    let hitObjectId: string | null = null;
    if (objectsGroupRef.current) {
      objectsGroupRef.current.updateMatrixWorld(true);
      const intersects = raycasterRef.current.intersectObjects(
        objectsGroupRef.current.children,
        true,
      );
      hitObjectId =
        findSelectableObjectHit(
          intersects,
          objectsGroupRef.current,
          isNodeVisible,
        )?.objectId ?? null;
    }

    // 3. Raycast room surfaces (floor, ceiling, walls)
    let hitSurface: "wall" | "floor" | "ceiling" | null = null;
    let hitWallName: "north" | "south" | "east" | "west" | null = null;
    if (!hitOpeningId && !hitObjectId && roomGroupRef.current) {
      const roomIntersects = raycasterRef.current.intersectObjects(
        roomGroupRef.current.children,
        true,
      );
      for (const hit of roomIntersects) {
        if (!isNodeVisible(hit.object)) continue;
        let curr: THREE.Object3D | null = hit.object;
        while (curr && curr !== roomGroupRef.current) {
          const surface = curr.userData?.surfaceType as
            | "wall"
            | "floor"
            | "ceiling"
            | undefined;
          if (surface) {
            hitSurface = surface;
            if (surface === "wall" && curr.userData?.wallName) {
              hitWallName = curr.userData.wallName;
            }
            break;
          }
          curr = curr.parent;
        }
        if (hitSurface) break;
      }
    }

    if (onContextMenuItem) {
      const matchedObj = hitObjectId
        ? latestObjectsRef.current.find((o) => o.id === hitObjectId)
        : undefined;
      const matchedOp = hitOpeningId
        ? latestOpeningsRef.current.find((op) => op.id === hitOpeningId)
        : undefined;
      const targetName =
        matchedObj?.name ||
        matchedOp?.name ||
        (matchedOp
          ? `${matchedOp.type} (${matchedOp.wall} wall)`
          : undefined) ||
        (hitWallName ? `${hitWallName} wall` : undefined) ||
        (hitSurface ? `${hitSurface} surface` : "General Room Layout");
      onContextMenuItem({
        objectId: hitObjectId || undefined,
        objectName: targetName,
        clientX: e.clientX,
        clientY: e.clientY,
      });
      return;
    }

    if (!hitOpeningId && !hitObjectId && !hitSurface) {
      setContextMenu(null);
      return;
    }

    const posX = Math.min(e.clientX, window.innerWidth - 220);
    const posY = Math.min(e.clientY, window.innerHeight - 300);

    if (hitOpeningId) {
      onSelectOpeningRef.current?.(hitOpeningId, false);
      onSelectObjectRef.current(null, false);
      onSelectSurfaceRef.current?.(null);
      onToggleRightPanelRef.current?.(false);
      setContextMenu({ x: posX, y: posY, targetOpeningId: hitOpeningId });
    } else if (hitObjectId) {
      onSelectObjectRef.current(hitObjectId, false);
      onSelectOpeningRef.current?.(null, false);
      onSelectSurfaceRef.current?.(null);
      onToggleRightPanelRef.current?.(false);
      setContextMenu({ x: posX, y: posY, targetObjectId: hitObjectId });
    } else if (hitSurface) {
      if (hitSurface === "wall" && hitWallName) {
        clickedWallRef.current = hitWallName;
      }
      latestSelectedRef.current = null;
      latestSelectedOpeningRef.current = null;
      latestSelectedSurfaceRef.current = hitSurface;
      onSelectSurfaceRef.current?.(hitSurface, true);
      onToggleRightPanelRef.current?.(true);
      dirtyRef.current = true;
      setContextMenu(null);
    } else {
      setContextMenu(null);
    }
  };

  const handleDuplicateOpening = (opId: string) => {
    const op = latestOpeningsRef.current.find((o) => o.id === opId);
    if (!op || !onAddOpeningRef.current) return;
    const currentOffset =
      typeof op.offsetInches === "number" ? op.offsetInches : (op.offset ?? 20);
    const opW = op.widthInches || op.width || 36;
    const maxWallW =
      op.wall === "north" || op.wall === "south"
        ? latestDimsRef.current.widthInches - opW - 6
        : latestDimsRef.current.lengthInches - opW - 6;

    let newOffset = currentOffset + opW + 8;
    let newWall = op.wall;
    if (newOffset > maxWallW) {
      newOffset = 12;
    }
    const duplicated: WallOpening = {
      ...op,
      id: `opening-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: `${op.name || op.type} (Copy)`,
      offsetInches: newOffset,
      offset: newOffset,
      wall: newWall,
    };
    onAddOpeningRef.current(duplicated);
    onSelectOpeningRef.current?.(duplicated.id);
    toast.success(`Duplicated ${op.type} on ${newWall.toUpperCase()} wall`);
    setContextMenu(null);
  };

  const handleDuplicateObject = (objId: string) => {
    const obj = latestObjectsRef.current.find((o) => o.id === objId);
    if (!obj || !onAddDesignObjectRef.current) return;
    const newX = obj.position.x + 12;
    const newZ = obj.position.z + 12;
    const otherObjects = latestObjectsRef.current.filter(
      (o) => o.id !== obj.id,
    );
    const newY = calculateStackedElevation(
      { ...obj, position: { ...obj.position, y: undefined } },
      newX,
      newZ,
      otherObjects,
    );
    const duplicated: DesignObject = {
      ...obj,
      id: `obj-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: `${obj.name} (Copy)`,
      position: {
        ...obj.position,
        x: newX,
        y: newY,
        z: newZ,
      },
    };
    onAddDesignObjectRef.current(duplicated);
    onSelectObjectRef.current(duplicated.id);
    toast.success(`Duplicated ${obj.name}`);
    setContextMenu(null);
  };

  const handleUngroupDiningSet = (targetId: string) => {
    const obj = latestObjectsRef.current.find((o) => o.id === targetId);
    if (!obj || !onAddDesignObjectRef.current) return;

    const cid = (obj.catalogId || "").toLowerCase();
    const rot = obj.rotation || 0;
    const rotRad = (rot * Math.PI) / 180;
    const isRot = rot === 90 || rot === 270;
    const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
    const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;

    const centerX = obj.position.x + effW / 2;
    const centerZ = obj.position.z + effD / 2;

    const isRound = cid.includes("round");
    const isOval = cid.includes("oval");
    const isBistro = cid.includes("bistro");
    const isCounter = cid.includes("counter");

    // 1. Standalone Table
    let tableCatalogId = "dining-table-rect-72";
    let tableName = 'Dining Table 72" Ã— 36"';
    let tableW = 72;
    let tableD = 36;
    let tableH = 30;

    if (isRound) {
      tableCatalogId = "dining-table-round-48";
      tableName = 'American Shaker Round Dining Table 48"';
      tableW = 48;
      tableD = 48;
    } else if (isOval) {
      tableCatalogId = "dining-table-oval-72";
      tableName = 'American Mid-Century Oval Dining Table 72" × 40"';
      tableW = 72;
      tableD = 40;
    } else if (isBistro) {
      tableCatalogId = "dining-table-bistro-36";
      tableName = 'American Breakfast Nook Bistro Table 36" × 36"';
      tableW = 36;
      tableD = 36;
    }

    const tableEffW = isRot ? tableD : tableW;
    const tableEffD = isRot ? tableW : tableD;
    const tableObj: DesignObject = {
      id: `obj-${Date.now()}-table`,
      name: tableName,
      catalogId: tableCatalogId,
      category: "furniture",
      subcategory: "table",
      dimensions: { width: tableW, height: tableH, depth: tableD },
      position: {
        x: Math.round(centerX - tableEffW / 2),
        y: obj.position.y || 0,
        z: Math.round(centerZ - tableEffD / 2),
      },
      rotation: rot,
    };

    // 2. Standalone Chairs
    const chairsToAdd: DesignObject[] = [];
    const chairW = 18;
    const chairD = 18;
    const chairH = 32;
    const chairCatId = isCounter ? "stool-bar-walnut" : "dining-chair-modern";
    const chairBaseName = isCounter
      ? "American Swivel Bar Stool"
      : "American Dining Chair";

    if (isRound) {
      const dist = 21;
      const angles = [
        { angle: Math.PI / 2, rotDeg: 180 },
        { angle: -Math.PI / 2, rotDeg: 0 },
        { angle: Math.PI, rotDeg: 90 },
        { angle: 0, rotDeg: 270 },
      ];
      angles.forEach((item, idx) => {
        const localX = Math.cos(item.angle + rotRad) * dist;
        const localZ = Math.sin(item.angle + rotRad) * dist;
        chairsToAdd.push({
          id: `obj-${Date.now()}-chr-${idx}`,
          name: `${chairBaseName} ${idx + 1}`,
          catalogId: chairCatId,
          category: "furniture",
          subcategory: "chair",
          dimensions: { width: chairW, height: chairH, depth: chairD },
          position: {
            x: Math.round(centerX + localX - chairW / 2),
            y: obj.position.y || 0,
            z: Math.round(centerZ + localZ - chairD / 2),
          },
          rotation: (item.rotDeg + rot) % 360,
        });
      });
    } else if (isBistro) {
      const dist = 14;
      [
        { offsetZ: dist, rotDeg: 180 },
        { offsetZ: -dist, rotDeg: 0 },
      ].forEach((item, idx) => {
        const localX = -Math.sin(rotRad) * item.offsetZ;
        const localZ = Math.cos(rotRad) * item.offsetZ;
        chairsToAdd.push({
          id: `obj-${Date.now()}-chr-${idx}`,
          name: `${chairBaseName} ${idx + 1}`,
          catalogId: chairCatId,
          category: "furniture",
          subcategory: "chair",
          dimensions: { width: chairW, height: chairH, depth: chairD },
          position: {
            x: Math.round(centerX + localX - chairW / 2),
            y: obj.position.y || 0,
            z: Math.round(centerZ + localZ - chairD / 2),
          },
          rotation: (item.rotDeg + rot) % 360,
        });
      });
    } else {
      const distZ = tableD / 2 + 4;
      const colStep = 20;
      const chairOffsets = [
        { ox: -colStep, oz: distZ, rotDeg: 180 },
        { ox: 0, oz: distZ, rotDeg: 180 },
        { ox: colStep, oz: distZ, rotDeg: 180 },
        { ox: -colStep, oz: -distZ, rotDeg: 0 },
        { ox: 0, oz: -distZ, rotDeg: 0 },
        { ox: colStep, oz: -distZ, rotDeg: 0 },
      ];
      chairOffsets.forEach((item, idx) => {
        const rotatedX =
          item.ox * Math.cos(rotRad) - item.oz * Math.sin(rotRad);
        const rotatedZ =
          item.ox * Math.sin(rotRad) + item.oz * Math.cos(rotRad);
        chairsToAdd.push({
          id: `obj-${Date.now()}-chr-${idx}`,
          name: `${chairBaseName} ${idx + 1}`,
          catalogId: chairCatId,
          category: "furniture",
          subcategory: "chair",
          dimensions: { width: chairW, height: chairH, depth: chairD },
          position: {
            x: Math.round(centerX + rotatedX - chairW / 2),
            y: obj.position.y || 0,
            z: Math.round(centerZ + rotatedZ - chairD / 2),
          },
          rotation: (item.rotDeg + rot) % 360,
        });
      });
    }

    onDeleteObjectRef.current?.(obj.id);
    onAddDesignObjectRef.current(tableObj);
    chairsToAdd.forEach((c) => onAddDesignObjectRef.current?.(c));
    onSelectObjectRef.current(tableObj.id);
    toast.success(
      "Ungrouped into independent table & chairs! You can now move, rotate, or delete any chair or table individually.",
    );
    setContextMenu(null);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest(".context-menu-popup")) return;
      setContextMenu(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("pointerdown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("pointerdown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDoubleClickCanvas}
      className={`relative w-full h-full select-none overflow-hidden ${
        isPresentationMode ? "bg-transparent" : walkthrough ? "bg-[#cfdbe6]" : "bg-[#f5f7fb]"
      } flex ${
        !isSceneReady
          ? "!cursor-default"
          : activeTool === "move"
            ? "cursor-move"
            : activeTool === "zoom"
              ? "cursor-zoom-in"
              : activeTool === "view" ||
                  activeMode === "pan" ||
                  activeMode === "orbit"
                ? "cursor-grab active:cursor-grabbing"
                : "cursor-default"
      }`}
    >
      {/* 1. Main Three.js WebGL Canvas Mount */}
      <div
        ref={mountRef}
        className={`absolute inset-0 w-full h-full overflow-hidden [&>canvas]:!w-full [&>canvas]:!h-full [&>canvas]:!block transition-opacity duration-300 ${
          isSceneReady ? "opacity-100" : "opacity-0"
        }`}
      />

      {!walkthrough && isSceneReady && (
        <div
          role="group"
          aria-label="3D camera view"
          className="absolute right-2.5 top-2.5 sm:right-4 sm:top-4 z-30 flex items-center gap-0.5 sm:gap-1 rounded-xl border border-slate-200 bg-white/95 p-0.5 sm:p-1 shadow-md backdrop-blur-xs"
        >
          <button
            type="button"
            aria-pressed={cameraViewMode === "inside"}
            onClick={() => switchToInsideView()}
            className={`flex items-center gap-1 sm:gap-1.5 rounded-lg px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer ${
              cameraViewMode === "inside"
                ? "bg-[#eef3f9] font-bold text-[#003f7d]"
                : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Show the room from inside"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Inside</span>
          </button>
          <button
            type="button"
            aria-pressed={cameraViewMode === "outside"}
            onClick={() => switchToOutsideView()}
            className={`flex items-center gap-1 sm:gap-1.5 rounded-lg px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer ${
              cameraViewMode === "outside"
                ? "bg-[#eef3f9] font-bold text-[#003f7d]"
                : "text-slate-700 hover:bg-slate-100"
            }`}
            title="Show the room from outside"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Outside</span>
          </button>
        </div>
      )}

      {/* 3D Resource Loading Overlay with Dynamic Animated Progress Bar covering entire page */}
      {isMounted &&
        !isSceneReady &&
        !isReadOnly &&
        createPortal(
          <div className="fixed inset-0 z-[9999999] flex items-center justify-center bg-[#f5f7fb] select-none !cursor-default">
            <div className="w-[360px] max-w-[90vw] p-6 flex flex-col gap-3.5 !cursor-default bg-white/90 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#003f7d]/10 text-[#003f7d] flex items-center justify-center shrink-0">
                    <Box className="w-5 h-5 animate-spin [animation-duration:2.5s]" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-slate-900 tracking-tight">
                      Loading resources...
                    </span>
                    <span className="text-xs text-slate-500 font-medium truncate max-w-[190px]">
                      {loadingStage}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#003f7d] shrink-0">
                  {Math.max(0, Math.min(100, Math.round(loadingProgress)))}%
                </span>
              </div>

              {/* Dynamic Animated Progress Bar with brand background color */}
              <div className="w-full h-2 bg-slate-200/70 rounded-full overflow-hidden relative">
                <div
                  className="h-full bg-[#003f7d] rounded-full will-change-[width]"
                  style={{
                    width: `${Math.max(0, Math.min(100, Math.round(loadingProgress)))}%`,
                    transition: "none",
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span className="truncate max-w-[220px]">{loadingDetail}</span>
                <span className="shrink-0 font-medium">
                  {loadingProgress >= 100 ? "Ready!" : "Please wait..."}
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Quick Action Floating Bar for Selected Dining Set in 3D */}
      {(() => {
        const selObj = selectedObjectId
          ? latestObjectsRef.current.find((o) => o.id === selectedObjectId)
          : null;
        if (!selObj) return null;
        const isSet =
          selObj.catalogId.includes("set") ||
          selObj.subcategory === "dining_set" ||
          (selObj as any).renderType?.includes("dining_set") ||
          selObj.name.toLowerCase().includes("dining set") ||
          selObj.name.toLowerCase().includes("bistro set") ||
          selObj.name.toLowerCase().includes("table +");
        if (!isSet) return null;
        return (
          <div className="absolute top-14 sm:top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-2xl border border-emerald-500 text-xs font-semibold text-emerald-900 animate-in fade-in slide-in-from-top-2 max-w-[calc(100%-24px)]">
            <button
              onClick={() => handleUngroupDiningSet(selObj.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-bold shadow-md transition hover:scale-105 active:scale-95 cursor-pointer"
              title="Separate into independent chairs and table so you can drag, move, or delete each chair freely"
            >
              <Ungroup className="w-4 h-4" />
              <span>Separate Chairs & Table</span>
            </button>
            <span className="text-[11px] text-slate-500 font-normal hidden sm:inline">
              (Enables individual chair drag & drop)
            </span>
          </div>
        );
      })()}

      {/* Walkthrough controls: a hint and a walk pad (touch & mouse) */}
      {walkthrough && isSceneReady && (
        <>
          <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full bg-black/45 px-3.5 py-1.5 text-[11.5px] font-medium text-white backdrop-blur-sm">
            Drag to look around · W A S D or arrow keys to walk · hold Shift to walk faster
          </div>
          <div
            className="absolute bottom-4 left-4 z-30 grid grid-cols-3 gap-1.5 select-none"
            aria-label="Walk controls"
          >
            <span />
            <button type="button" aria-label="Walk forward" className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/45 text-white backdrop-blur-sm active:bg-black/65 touch-none" {...walkPadProps("KeyW")}>
              <ArrowUp className="h-5 w-5" />
            </button>
            <span />
            <button type="button" aria-label="Turn left" className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/45 text-white backdrop-blur-sm active:bg-black/65 touch-none" {...walkPadProps("TurnLeft")}>
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Walk back" className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/45 text-white backdrop-blur-sm active:bg-black/65 touch-none" {...walkPadProps("KeyS")}>
              <ArrowDown className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Turn right" className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/45 text-white backdrop-blur-sm active:bg-black/65 touch-none" {...walkPadProps("TurnRight")}>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </>
      )}

      {/* Floating 3D Lighting Studio Panel */}
      {lightingPanelOpen && (
        <div className="absolute left-2.5 right-2.5 sm:right-auto sm:left-4 bottom-14 sm:bottom-16 z-40 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-2xl p-3.5 w-auto sm:w-64 max-w-[300px] text-xs animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <Sun className="h-4 w-4 text-amber-500" />
              <span>3D Lighting Studio</span>
            </div>
            <button
              onClick={() => setLightingPanelOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Atmosphere Preset
              </label>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: "daylight", label: "Daylight", icon: "â˜€ï¸" },
                  { id: "evening", label: "Evening", icon: "ðŸŒ†" },
                  { id: "studio", label: "Studio", icon: "ðŸ’¡" },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => setLightingPreset(preset.id as any)}
                    className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      lightingPreset === preset.id
                        ? "border-[#003f7d] bg-[#eef3f9] text-[#003f7d] font-bold shadow-xs"
                        : "border-slate-200 hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <div className="text-sm mb-0.5">{preset.icon}</div>
                    <span className="text-[10px]">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Brightness
                </label>
                <span className="font-mono text-[10px] font-bold text-slate-700">
                  {Math.round(lightingBrightness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.6"
                step="0.05"
                value={lightingBrightness}
                onChange={(e) =>
                  setLightingBrightness(parseFloat(e.target.value))
                }
                className="w-full accent-[#003f7d] cursor-pointer"
              />
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-semibold text-slate-800">
                    Ceiling & Fixtures
                  </div>
                  <div className="text-[9px] text-slate-500">
                    Show architectural ceiling
                  </div>
                </div>
                <button
                  onClick={() => setShowCeiling((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                    showCeiling
                      ? "bg-[#003f7d] text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {showCeiling ? "Visible" : "Hidden"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating 3D Landmark Alert Callout Card */}
      {activeValidationAlert && (
        <div
          ref={landmarkCalloutRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            willChange: "transform",
            display: "none",
          }}
          className="z-50 pointer-events-auto bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-xl shadow-2xl p-3.5 w-72 text-slate-800 animate-in fade-in zoom-in-95 duration-200"
        >
          {(() => {
            const isError = activeValidationAlert.severity === "error";
            return (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`p-1 rounded-md shrink-0 ${isError ? "bg-red-50 text-red-600 border border-red-200" : "bg-amber-50 text-amber-600 border border-amber-200"}`}
                    >
                      <ShieldAlert className="w-4 h-4" />
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${isError ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}
                    >
                      {isError ? "Fit Error" : "Fit Warning"}
                    </span>
                  </div>
                  {onDismissAlert && (
                    <button
                      type="button"
                      onClick={onDismissAlert}
                      className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1 rounded-full transition-colors shrink-0"
                      title="Close spotlight"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <h4 className="text-xs font-bold text-slate-900 mt-2 leading-snug">
                  {activeValidationAlert.title}
                </h4>

                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  {activeValidationAlert.message}
                </p>

                {activeValidationAlert.suggestion && (
                  <div className="mt-2 text-[10.5px] text-sky-800 bg-sky-50/80 border border-sky-100 rounded-md p-1.5 flex items-start gap-1.5 leading-snug">
                    <span className="shrink-0 mt-0.5">💡</span>
                    <span>{activeValidationAlert.suggestion}</span>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* 6.5 Figma-Style 3D Client Comment Pins with Hover Pills */}
      {isSceneReady && !walkthrough && commentPins.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {commentPins.map((pin) => {
            const status =
              pin.resolutionStatus ?? (pin.resolved ? "done" : "open");
            const badgeBg =
              status === "done"
                ? "bg-emerald-600"
                : status === "rejected"
                  ? "bg-rose-600"
                  : "bg-[#003f7d]";
            const dotBg =
              status === "done"
                ? "bg-emerald-500"
                : status === "rejected"
                  ? "bg-rose-500"
                  : "bg-[#003f7d]";

            return (
              <div
                key={pin.id}
                ref={(node) => {
                  if (node) {
                    commentPinElMapRef.current.set(pin.id, node);
                  } else {
                    commentPinElMapRef.current.delete(pin.id);
                  }
                }}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  willChange: "transform",
                  display: "none",
                }}
                className="pointer-events-auto group hover:z-50"
              >
                <div className="relative -translate-x-1/2 -translate-y-full">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCommentPin?.(pin.id);
                    }}
                    className={`w-7 h-7 rounded-full rounded-bl-none -rotate-45 border-2 border-white shadow-md flex items-center justify-center cursor-pointer transition-transform duration-150 group-hover:scale-110 ${badgeBg}`}
                    aria-label={`Comment #${pin.index}: ${pin.comment}`}
                  >
                    <span className="rotate-45 text-[11px] font-bold text-white leading-none">
                      {pin.index}
                    </span>
                  </button>

                  {/* Compact Figma-style Hover Pill */}
                  <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
                    <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-lg rounded-2xl px-3 py-1.5 min-w-[160px] max-w-[240px]">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotBg}`}
                        />
                        <span className="text-[10px] font-semibold text-slate-500 truncate">
                          {pin.objectName || `Change #${pin.index}`}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-900 leading-snug line-clamp-2">
                        {pin.comment}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 7. Right-Click Context Menu Popup (Doors, Windows, and Items) */}
      {contextMenu &&
        (() => {
          const targetOp = contextMenu.targetOpeningId
            ? openings.find((o) => o.id === contextMenu.targetOpeningId)
            : null;
          const targetObj = contextMenu.targetObjectId
            ? objects.find((o) => o.id === contextMenu.targetObjectId)
            : null;
          const targetSurface = contextMenu.targetSurface || null;
          const targetWallName = contextMenu.targetWallName || null;

          if (!targetOp && !targetObj) return null;

          return (
            <div
              style={{ left: contextMenu.x, top: contextMenu.y }}
              className="context-menu-popup fixed z-50 min-w-[220px] max-w-[280px] bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-2xl p-2 select-none animate-in fade-in zoom-in-95 pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {targetOp ? (
                <div className="flex flex-col gap-1.5">
                  {/* Header */}
                  <div className="px-2 py-1 border-b border-slate-100 flex flex-col">
                    <span className="font-bold text-slate-800 text-[12px] truncate">
                      {targetOp.name ||
                        `${targetOp.widthInches || targetOp.width || 36}" ${targetOp.type}`}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {targetOp.wall.toUpperCase()} Wall â€¢{" "}
                      {typeof targetOp.offsetInches === "number"
                        ? targetOp.offsetInches
                        : (targetOp.offset ?? 0)}
                      "
                    </span>
                  </div>

                  {/* Style Dropdown */}
                  <div className="px-2 py-1 flex items-center justify-between gap-1 border-b border-slate-100">
                    <span className="text-[11px] font-medium text-slate-500">
                      Style:
                    </span>
                    <select
                      value={
                        targetOp.type === "door"
                          ? targetOp.style ||
                            (targetOp.name?.toLowerCase().includes("french")
                              ? "french"
                              : "shaker")
                          : targetOp.style ||
                            (targetOp.name?.toLowerCase().includes("casement")
                              ? "casement"
                              : "double_hung")
                      }
                      onChange={(e) => {
                        const nextStyle = e.target.value;
                        onUpdateOpeningRef.current?.({
                          ...targetOp,
                          style: nextStyle,
                        });
                        toast.success(`Style: ${nextStyle.replace("_", " ")}`);
                      }}
                      className="text-[11px] font-semibold bg-slate-100 text-slate-800 rounded-md px-1.5 py-0.5 border border-slate-200 cursor-pointer focus:outline-none"
                    >
                      {targetOp.type === "door" ? (
                        <>
                          <option value="shaker">Shaker Entry</option>
                          <option value="french">French Glass Double</option>
                          <option value="six_panel">Colonial 6-Panel</option>
                          <option value="modern_slat">Modern Wood Slat</option>
                          <option value="patio_slider">
                            Panoramic Patio Slider
                          </option>
                          <option value="glass_pivot">Steel Glass Pivot</option>
                          <option value="barn_door">Rustic Barn Slider</option>
                          <option value="arch_door">
                            Mediterranean Arched
                          </option>
                        </>
                      ) : (
                        <>
                          <option value="casement">Minimalist Casement</option>
                          <option value="double_hung">
                            Colonial 6-Lite Grid
                          </option>
                          <option value="picture_window">
                            Panoramic Picture
                          </option>
                          <option value="crittall_black">
                            Industrial Crittall
                          </option>
                          <option value="transom_window">Transom Header</option>
                          <option value="arch_window">Palladian Arched</option>
                          <option value="bay_window">
                            Greenhouse Bay Ledge
                          </option>
                        </>
                      )}
                    </select>
                  </div>

                  {/* Color Swatches */}
                  <div className="px-2 py-1 flex items-center gap-1 border-b border-slate-100">
                    <span className="text-[11px] font-medium text-slate-500 mr-1">
                      Color:
                    </span>
                    <input
                      type="color"
                      value={
                        targetOp.color ||
                        (targetOp.type === "window" ? "#FFFFFF" : "#F5F7FA")
                      }
                      onChange={(e) => {
                        onUpdateOpeningRef.current?.({
                          ...targetOp,
                          color: e.target.value,
                          frameColor: e.target.value,
                        });
                      }}
                      className="w-4 h-4 rounded border border-black/15 shadow-2xs cursor-pointer p-0 bg-transparent shrink-0"
                      title="Custom color"
                    />
                    {[
                      { hex: "#FFFFFF", name: "White" },
                      { hex: "#1E293B", name: "Black" },
                      { hex: "#B8966E", name: "Oak" },
                      { hex: "#4A3728", name: "Walnut" },
                      { hex: "#1E3A5F", name: "Navy" },
                    ].map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => {
                          onUpdateOpeningRef.current?.({
                            ...targetOp,
                            color: c.hex,
                            frameColor: c.hex,
                          });
                        }}
                        className="w-4 h-4 rounded border border-black/15 shadow-2xs hover:scale-115 cursor-pointer shrink-0"
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col gap-0.5">
                    {onToggleRightPanel && (
                      <button
                        onClick={() => {
                          onSelectOpeningRef.current?.(targetOp.id, true);
                          onToggleRightPanel(true);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer transition-colors"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                        <span>Customize Style</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleDuplicateOpening(targetOp.id)}
                      className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer transition-colors"
                    >
                      <CopyPlus className="h-3.5 w-3.5 text-slate-500" />
                      <span>Duplicate</span>
                    </button>

                    <button
                      onClick={() => {
                        const rotated = rotateOpeningToNextWall(
                          targetOp,
                          dimensions,
                          "cw",
                        );
                        onUpdateOpeningRef.current?.({
                          ...targetOp,
                          wall: rotated.wall,
                          offsetInches: rotated.offsetInches,
                          offset: rotated.offsetInches,
                        });
                        toast.success(
                          `Rotated to ${rotated.wall.toUpperCase()} wall`,
                        );
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer transition-colors"
                    >
                      <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                      <span>Rotate Wall 90Â°</span>
                    </button>

                    {targetOp.type === "door" && (
                      <>
                        <button
                          onClick={() => {
                            const nextSide =
                              targetOp.swingSide === "outswing"
                                ? "inswing"
                                : "outswing";
                            onUpdateOpeningRef.current?.({
                              ...targetOp,
                              swingSide: nextSide,
                            });
                            setContextMenu(null);
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer transition-colors"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
                          <span>
                            Flip Swing (
                            {targetOp.swingSide === "outswing"
                              ? "Inswing"
                              : "Outswing"}
                            )
                          </span>
                        </button>
                        <button
                          onClick={() => {
                            const nextDir =
                              targetOp.swingDirection === "left"
                                ? "right"
                                : "left";
                            onUpdateOpeningRef.current?.({
                              ...targetOp,
                              swingDirection: nextDir,
                            });
                            setContextMenu(null);
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer transition-colors"
                        >
                          <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                          <span>
                            Flip Hinge (
                            {targetOp.swingDirection === "left"
                              ? "Right"
                              : "Left"}
                            )
                          </span>
                        </button>
                      </>
                    )}

                    {(targetObj?.subcategory === "dining_set" ||
                      targetObj?.catalogId?.includes("set") ||
                      (targetObj as any)?.renderType?.includes("dining_set") ||
                      Boolean(
                        targetObj?.name?.toLowerCase().includes("dining set"),
                      ) ||
                      Boolean(
                        targetObj?.name?.toLowerCase().includes("bistro set"),
                      ) ||
                      Boolean(
                        targetObj?.name?.toLowerCase().includes("table +"),
                      )) && (
                      <button
                        onClick={() =>
                          targetObj && handleUngroupDiningSet(targetObj.id)
                        }
                        className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center gap-2 cursor-pointer transition-colors my-0.5"
                      >
                        <Ungroup className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Ungroup Table & Chairs</span>
                      </button>
                    )}

                    <div className="w-full h-[1px] bg-slate-100 my-0.5" />

                    <button
                      onClick={() => {
                        onDeleteOpeningRef.current?.(targetOp.id);
                        onSelectOpeningRef.current?.(null);
                        toast.success("Door/Window deleted");
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-rose-50 flex items-center gap-2 text-rose-600 cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      <span>Delete Door/Window</span>
                    </button>
                  </div>
                </div>
              ) : targetObj ? (
                <div className="flex flex-col">
                  {/* Header */}
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 truncate border-b border-slate-100 mb-0.5">
                    {targetObj.name}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    {/* Rotate 90° */}
                    <button
                      onClick={() => {
                        handleRotate(targetObj, 90);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 flex items-center justify-between text-slate-700 cursor-pointer transition-colors"
                    >
                      <span>Rotate 90°</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {targetObj.rotation || 0}°
                      </span>
                    </button>

                    {/* Duplicate */}
                    <button
                      onClick={() => {
                        handleDuplicateObject(targetObj.id);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 text-slate-700 cursor-pointer transition-colors"
                    >
                      Duplicate
                    </button>

                    {/* Customize Style */}
                    {onToggleRightPanel && (
                      <button
                        onClick={() => {
                          onSelectObjectRef.current(targetObj.id, true);
                          onToggleRightPanel(true);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 text-slate-700 cursor-pointer transition-colors"
                      >
                        Customize Style
                      </button>
                    )}

                    {/* Ungroup Dining Set */}
                    {(targetObj?.subcategory === "dining_set" ||
                      targetObj?.catalogId?.includes("set") ||
                      (targetObj as any)?.renderType?.includes("dining_set") ||
                      Boolean(
                        targetObj?.name?.toLowerCase().includes("dining set"),
                      ) ||
                      Boolean(
                        targetObj?.name?.toLowerCase().includes("bistro set"),
                      ) ||
                      Boolean(
                        targetObj?.name?.toLowerCase().includes("table +"),
                      )) && (
                      <button
                        onClick={() => {
                          handleUngroupDiningSet(targetObj.id);
                          setContextMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-colors"
                      >
                        Ungroup Table &amp; Chairs
                      </button>
                    )}

                    <div className="w-full h-[1px] bg-slate-100 my-1" />

                    {/* Delete */}
                    <button
                      onClick={() => {
                        handleDelete(targetObj);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })()}
    </div>
  );
}

// Box face index that looks into the room for each wall (see addSegment).
const INTERIOR_WALL_FACE: Record<"north" | "south" | "east" | "west", number> = {
  north: 4,
  south: 5,
  west: 0,
  east: 1,
};

// The outside of the room always shows the default wall paint, whatever
// design is applied inside. Shared and never disposed.
const DEFAULT_EXTERIOR_WALL_COLOR = "#F8FAFC";
let exteriorWallMaterial: THREE.MeshStandardMaterial | null = null;
function getExteriorWallMaterial(): THREE.MeshStandardMaterial {
  if (!exteriorWallMaterial) {
    exteriorWallMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(DEFAULT_EXTERIOR_WALL_COLOR),
      roughness: 0.88,
      side: THREE.FrontSide,
    });
  }
  return exteriorWallMaterial;
}

// =====================================================================
// SEGMENTED WALL CUTOUT BUILDER (Real-time dynamic cutouts for doors & windows)
// =====================================================================
function buildWallSegmentsWithCutouts(
  wallName: "north" | "south" | "east" | "west",
  wallLen: number,
  wallHeight: number,
  roomW: number,
  roomL: number,
  targetGroup: THREE.Group,
  openings: WallOpening[] = [],
  mats: MaterialPalette,
  wallMat: THREE.MeshStandardMaterial,
  textures?: any,
  extendLeft: boolean = false,
  extendRight: boolean = false,
) {
  // 1. Clean up any existing wall segment & backsplash meshes in targetGroup (while preserving door/window models)
  const toRemove: THREE.Object3D[] = [];
  targetGroup.children.forEach((child) => {
    if (
      child.userData?.surfaceType === "wall" ||
      child.userData?.surfaceType === "backsplash"
    ) {
      toRemove.push(child);
    }
  });
  toRemove.forEach((child) => {
    targetGroup.remove(child);
    if ((child as THREE.Mesh).geometry) {
      (child as THREE.Mesh).geometry.dispose();
    }
  });

  // 2. Resolve wall-specific accent finish or individual wall override
  const wallPaintColor = mats.wallPaint?.color || "#f8fafc";
  const wallPaintDesign = mats.wallPaint?.design || "paint";
  const wallOverrides = mats.wallPaint?.walls?.[wallName];
  const isAccentWallTarget = mats.wallPaint?.accentWall === wallName;
  const effectiveWallDesign =
    wallOverrides?.design ||
    (isAccentWallTarget ? mats.wallPaint?.design : undefined);
  const effectiveWallColor =
    wallOverrides?.color ||
    (isAccentWallTarget ? mats.wallPaint?.color : undefined);

  let thisWallMat = wallMat;
  if (effectiveWallDesign || effectiveWallColor) {
    const wDes = effectiveWallDesign || wallPaintDesign;
    const wCol = effectiveWallColor || wallPaintColor;
    let wTex: THREE.Texture | null = null;
    if (
      !wallOverrides?.design &&
      mats.wallPaint?.customUploadId &&
      textures?.customWallTex
    ) {
      wTex = textures.customWallTex;
    } else if (wDes === "slat_wood") wTex = createSlatWoodTexture(wCol);
    else if (wDes === "subway_tile") wTex = createSubwayTileTexture(wCol);
    else if (wDes === "shiplap") wTex = createShiplapTexture(wCol);
    else if (wDes === "brick") wTex = createBrickWallTexture(wCol);
    else if (wDes === "marble_slab") wTex = createMarbleTexture(wCol);
    else if (wDes === "venetian_plaster")
      wTex = createVenetianPlasterTexture(wCol);

    const isGlossy = wDes === "marble_slab" || wDes === "subway_tile";
    thisWallMat = new THREE.MeshStandardMaterial({
      color:
        wTex && (wDes !== "paint" || Boolean(mats.wallPaint?.customUploadId))
          ? new THREE.Color(0xffffff)
          : new THREE.Color(wCol),
      map: wTex,
      roughness: isGlossy ? 0.22 : 0.88,
      side: THREE.FrontSide,
    });
  }

  // 3. Collect and sort openings on this wall
  const wallOps = openings
    .filter((o) => o.wall === wallName)
    .map((o) => {
      const offset =
        typeof o.offset === "number" ? o.offset : (o.offsetInches ?? 0);
      const w = o.width || o.widthInches || 36;
      const isDoor = o.type !== "window";
      const h = o.height || o.heightInches || (isDoor ? 84 : 48);
      const elev = isDoor
        ? 0
        : typeof o.elevation === "number"
          ? o.elevation
          : (o.sillHeightInches ?? 36);
      return {
        id: o.id,
        x1: Math.max(0, Math.min(wallLen, offset)),
        x2: Math.max(0, Math.min(wallLen, offset + w)),
        y1: Math.max(0, Math.min(wallHeight, elev)),
        y2: Math.max(0, Math.min(wallHeight, elev + h)),
      };
    })
    .filter((o) => o.x2 > o.x1 + 0.1 && o.y2 > o.y1 + 0.1)
    .sort((a, b) => a.x1 - b.x1);

  const wallThick = 5.5;
  const uStart = extendLeft ? -wallThick : 0;
  const uEnd = extendRight ? wallLen + wallThick : wallLen;

  const addSegment = (u1: number, u2: number, y1: number, y2: number) => {
    const segW = u2 - u1;
    const segH = y2 - y1;
    if (segW <= 0.2 || segH <= 0.2) return;

    const isNorthSouth = wallName === "north" || wallName === "south";
    const geom = new THREE.BoxGeometry(
      isNorthSouth ? segW : wallThick,
      segH,
      isNorthSouth ? wallThick : segW,
    );

    const posAttr = geom.attributes.position;
    const uvAttr = geom.attributes.uv;
    if (posAttr && uvAttr) {
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        const pz = posAttr.getZ(i);

        const uPos = isNorthSouth ? u1 + px + segW / 2 : u1 + pz + segW / 2;
        const yPos = y1 + py + segH / 2;

        const uCoord = uPos / wallLen;
        const vCoord = yPos / wallHeight;

        uvAttr.setXY(i, uCoord, vCoord);
      }
      uvAttr.needsUpdate = true;
    }

    // BoxGeometry face groups: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z. Only the
    // face looking into the room carries the wall design; the outside face,
    // top and opening reveals keep the default wall paint.
    const exteriorMat = getExteriorWallMaterial();
    const faceMats: THREE.Material[] = Array(6).fill(exteriorMat);
    faceMats[INTERIOR_WALL_FACE[wallName]] = thisWallMat;
    const segMesh = new THREE.Mesh(geom, faceMats);
    segMesh.userData = { surfaceType: "wall", wallName };
    segMesh.receiveShadow = true;
    segMesh.castShadow = true;

    const posY = y1 + segH / 2;
    if (wallName === "north") {
      const posX = -roomW / 2 + u1 + segW / 2;
      const posZ = -roomL / 2 - wallThick / 2;
      segMesh.position.set(posX, posY, posZ);
    } else if (wallName === "south") {
      const posX = -roomW / 2 + u1 + segW / 2;
      const posZ = roomL / 2 + wallThick / 2;
      segMesh.position.set(posX, posY, posZ);
    } else if (wallName === "west") {
      const posX = -roomW / 2 - wallThick / 2;
      const posZ = -roomL / 2 + u1 + segW / 2;
      segMesh.position.set(posX, posY, posZ);
    } else if (wallName === "east") {
      const posX = roomW / 2 + wallThick / 2;
      const posZ = -roomL / 2 + u1 + segW / 2;
      segMesh.position.set(posX, posY, posZ);
    }

    targetGroup.add(segMesh);
  };

  if (wallOps.length === 0) {
    addSegment(uStart, uEnd, 0, wallHeight);
  } else {
    let curX = uStart;
    wallOps.forEach((op) => {
      // 1. Column to the left of this opening (full height)
      if (op.x1 > curX + 0.2) {
        addSegment(curX, op.x1, 0, wallHeight);
      }
      // 2. Below the opening (sill / knee wall under window)
      if (op.y1 > 0.2) {
        addSegment(op.x1, op.x2, 0, op.y1);
      }
      // 3. Above the opening (header wall above door or window)
      if (wallHeight - op.y2 > 0.2) {
        addSegment(op.x1, op.x2, op.y2, wallHeight);
      }
      curX = Math.max(curX, op.x2);
    });

    // 4. Column to the right of the last opening (full height)
    if (uEnd > curX + 0.2) {
      addSegment(curX, uEnd, 0, wallHeight);
    }
  }

  // 4. Subway Tile Backsplash Band on North Wall (segmented around any doors/windows)
  if (wallName === "north") {
    const hasFullAccentWall =
      wallPaintDesign &&
      wallPaintDesign !== "paint" &&
      wallPaintDesign !== "subway_tile";
    const activeBacksplashTex =
      mats.backsplash?.customUploadId && textures?.customBacksplashTex
        ? textures.customBacksplashTex
        : textures?.backsplashTex;
    if (!hasFullAccentWall && activeBacksplashTex) {
      const bsMat = new THREE.MeshStandardMaterial({
        map: activeBacksplashTex,
        roughness: 0.12,
        metalness: 0.02,
      });
      const bsY = 44.5;
      const bsH = 20;
      const bsY1 = bsY - bsH / 2;
      const bsY2 = bsY + bsH / 2;

      const northOpsOverBs = wallOps
        .filter((o) => o.y1 < bsY2 && o.y2 > bsY1)
        .sort((a, b) => a.x1 - b.x1);

      const addBsSeg = (x1: number, x2: number) => {
        const len = x2 - x1;
        if (len <= 0.5) return;
        const bsGeom = new THREE.PlaneGeometry(len, bsH);
        const bsUv = bsGeom.attributes.uv;
        if (bsUv) {
          for (let i = 0; i < bsUv.count; i++) {
            const uNorm = (x1 + bsUv.getX(i) * len) / roomW;
            bsUv.setX(i, uNorm);
          }
          bsUv.needsUpdate = true;
        }
        const bsMesh = new THREE.Mesh(bsGeom, bsMat);
        bsMesh.userData = { surfaceType: "backsplash" };
        bsMesh.position.set(-roomW / 2 + x1 + len / 2, bsY, -roomL / 2 + 0.15);
        bsMesh.receiveShadow = true;
        targetGroup.add(bsMesh);
      };

      if (northOpsOverBs.length === 0) {
        addBsSeg(0, roomW);
      } else {
        let cur = 0;
        northOpsOverBs.forEach((o) => {
          if (o.x1 > cur + 0.5) addBsSeg(cur, o.x1);
          cur = Math.max(cur, o.x2);
        });
        if (roomW > cur + 0.5) addBsSeg(cur, roomW);
      }
    }
  }
}

// =====================================================================
// ROOM GEOMETRY BUILDER (North Wall Window, Subway Backsplash, Wood Floor)
// =====================================================================
/**
 * Frees the GPU buffers of a subtree that is being thrown away. Without this,
 * every room rebuild (each applied wall/floor/door design) and every replaced
 * object leaked its geometry, and the scene got slower with each design until
 * the page stalled. Geometry shared with a cache (GLTF models) is marked
 * `krKeep` and left alone; anything still in use is simply re-uploaded.
 */
function disposeGeometries(root: THREE.Object3D | null | undefined) {
  if (!root) return;
  root.traverse((node) => {
    const geometry = (node as THREE.Mesh).geometry as
      | THREE.BufferGeometry
      | undefined;
    if (geometry && !geometry.userData?.krKeep) geometry.dispose();
  });
}

function buildRoom(
  roomGroup: THREE.Group,
  dims: RoomDimensions,
  mats: MaterialPalette,
  textures: any,
  openings: WallOpening[] = [],
  sharedMats?: any,
  objects: DesignObject[] = [],
) {
  while (roomGroup.children.length > 0) {
    const child = roomGroup.children[0];
    roomGroup.remove(child);
    disposeGeometries(child);
  }

  const roomW = dims.widthInches;
  const roomL = dims.lengthInches;
  const roomH = dims.heightInches;

  const isWallActive = (wall: "north" | "south" | "east" | "west") => {
    if (dims.activeWalls) {
      return Boolean(dims.activeWalls[wall]);
    }
    return dims.layoutType !== "empty";
  };
  const hasAnyWall =
    isWallActive("north") ||
    isWallActive("south") ||
    isWallActive("east") ||
    isWallActive("west");

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
  });

  const wallPaintColor = mats.wallPaint?.color || "#f8fafc";
  const wallPaintDesign = mats.wallPaint?.design || "paint";

  let wallTexture: THREE.Texture | null = null;
  const hasCustomWallTex = Boolean(
    mats.wallPaint?.customUploadId && textures?.customWallTex,
  );
  if (hasCustomWallTex) {
    wallTexture = textures.customWallTex;
  } else if (wallPaintDesign === "slat_wood") {
    wallTexture = createSlatWoodTexture(wallPaintColor);
  } else if (wallPaintDesign === "subway_tile") {
    wallTexture = createSubwayTileTexture(wallPaintColor);
  } else if (wallPaintDesign === "shiplap") {
    wallTexture = createShiplapTexture(wallPaintColor);
  } else if (wallPaintDesign === "brick") {
    wallTexture = createBrickWallTexture(wallPaintColor);
  } else if (wallPaintDesign === "marble_slab") {
    wallTexture = createMarbleTexture(wallPaintColor);
  } else if (wallPaintDesign === "venetian_plaster") {
    wallTexture = createVenetianPlasterTexture(wallPaintColor);
  }

  const isGlossyWall =
    wallPaintDesign === "marble_slab" || wallPaintDesign === "subway_tile";
  const wallUseWhiteBase =
    Boolean(wallTexture) && (wallPaintDesign !== "paint" || hasCustomWallTex);
  let wallMat: THREE.MeshStandardMaterial;
  if (sharedMats?.wallMat) {
    wallMat = sharedMats.wallMat;
    wallMat.color.set(wallUseWhiteBase ? 0xffffff : wallPaintColor);
    wallMat.map = wallTexture;
    wallMat.roughness = isGlossyWall ? 0.22 : 0.88;
    wallMat.side = THREE.FrontSide;
    wallMat.needsUpdate = true;
  } else {
    wallMat = new THREE.MeshStandardMaterial({
      color: wallUseWhiteBase
        ? new THREE.Color(0xffffff)
        : new THREE.Color(wallPaintColor),
      map: wallTexture,
      roughness: isGlossyWall ? 0.22 : 0.88,
      side: THREE.FrontSide,
    });
  }

  // 1. FLOOR (Bottom) - Solid Floor Mesh + Subfloor Foundation
  // Strictly constrained to the interior room boundaries so the floor never extends past the walls
  let floorW = roomW;
  let floorL = roomL;
  let floorCenterX = 0;
  let floorCenterZ = 0;

  if (!hasAnyWall && dims.layoutType === "empty" && objects.length > 0) {
    let minX = 0;
    let maxX = roomW;
    let minZ = 0;
    let maxZ = roomL;
    objects.forEach((o) => {
      const ow = o.dimensions.width || 30;
      const od = o.dimensions.depth || 24;
      if (o.position.x < 0) minX = Math.min(minX, o.position.x);
      if (o.position.x + ow > roomW) maxX = Math.max(maxX, o.position.x + ow);
      if (o.position.z < 0) minZ = Math.min(minZ, o.position.z);
      if (o.position.z + od > roomL) maxZ = Math.max(maxZ, o.position.z + od);
    });
    floorW = Math.max(roomW, maxX - minX);
    floorL = Math.max(roomL, maxZ - minZ);
    floorCenterX = -roomW / 2 + (minX + maxX) / 2;
    floorCenterZ = -roomL / 2 + (minZ + maxZ) / 2;
  }

  const activeFloorMap =
    mats?.flooring?.customUploadId && textures?.customFloorTex
      ? textures.customFloorTex
      : textures.floorMap;
  const floorGeo = new THREE.PlaneGeometry(floorW, floorL);
  const floorMat = new THREE.MeshStandardMaterial({
    color: activeFloorMap
      ? 0xffffff
      : new THREE.Color(mats?.flooring?.color || "#D8C2A7"),
    map: activeFloorMap,
    roughnessMap:
      mats?.flooring?.customUploadId && textures?.customFloorTex
        ? undefined
        : textures.floorRough,
    roughness: 0.28,
    metalness: 0.04,
    side: THREE.FrontSide,
    depthTest: true,
    depthWrite: true,
    polygonOffset: false,
    polygonOffsetFactor: -0.5,
    polygonOffsetUnits: -1.0,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.name = "floorMesh";
  floorMesh.userData = { surfaceType: "floor" };
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(floorCenterX, 0.0, floorCenterZ);
  floorMesh.receiveShadow = true;
  floorMesh.renderOrder = 2;
  roomGroup.add(floorMesh);

  // Solid subfloor slab positioned between canvas grid and floor (top at y = -0.1)
  // Completely blocks canvas grid and eliminates any bleed-through or z-fighting
  const subfloorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(floorW, 4, floorL),
    new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      roughness: 0.9,
      depthTest: true,
      depthWrite: true,
    }),
  );
  subfloorMesh.userData = { surfaceType: "floor" };
  subfloorMesh.position.set(floorCenterX, -2.01, floorCenterZ);
  subfloorMesh.receiveShadow = true;
  subfloorMesh.renderOrder = 1;
  roomGroup.add(subfloorMesh);

  // 2. CEILING (Multiple Architectural Designs: Beams, Coffered Grid, Timber, Shiplap, Tray Cove, Slat Wood)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = "ceilingGroup";
  ceilingGroup.userData = { surfaceType: "ceiling" };

  const ceilDesign = mats.ceiling?.design || "smooth_white";
  const ceilColor =
    mats.ceiling?.color ||
    (ceilDesign === "timber_beams"
      ? "#5C3A21"
      : ceilDesign === "slat_wood_ceiling"
        ? "#D4B996"
        : "#FAFBFC");

  // Full outer room boundaries including the 5.5" perimeter walls on all sides
  const wallThick = 5.5;
  const outerCeilW = roomW + wallThick * 2;
  const outerCeilL = roomL + wallThick * 2;

  const customCeilTex =
    mats.ceiling?.customUploadId && textures?.customCeilingTex
      ? textures.customCeilingTex
      : undefined;

  const lensWarmMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffaea,
    emissiveIntensity: 1.8,
  });
  const brassLampMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.88,
    roughness: 0.18,
  });

  const ceilSpecRaw = mats.ceiling?.ceilingSpec;
  if (ceilSpecRaw) {
    // AI ceiling with a design spec: real geometry (beams, coffers,
    // mouldings, fixture) instead of the generated photo on a plane.
    const island = objects.find(
      (o) => o.category === "island_cabinet" || /\bisland\b/i.test(o.name || ""),
    );
    let fixtureCenter: { x: number; z: number } | undefined;
    if (island) {
      const rot = (((island.rotation ?? 0) % 360) + 360) % 360;
      const turned = rot === 90 || rot === 270;
      const ew = turned ? island.dimensions.depth : island.dimensions.width;
      const ed = turned ? island.dimensions.width : island.dimensions.depth;
      fixtureCenter = {
        x: -roomW / 2 + island.position.x + ew / 2,
        z: -roomL / 2 + island.position.z + ed / 2,
      };
    }
    const { group: specCeiling } = buildSpecCeiling(
      sanitizeCeilingSpec(ceilSpecRaw),
      { roomW, roomL, roomH, outerW: outerCeilW, outerL: outerCeilL, fixtureCenter },
    );
    ceilingGroup.add(specCeiling);
  } else if (customCeilTex) {
    buildCustomCeilingModel3D({
      ceilingGroup,
      roomW,
      roomL,
      roomH,
      outerCeilW,
      outerCeilL,
      customTex: customCeilTex,
      bumpTex: textures?.customCeilingBumpTex,
      normalTex: textures?.customCeilingNormalTex,
      displacementTex: textures?.customCeilingDispTex,
      emissiveTex: textures?.customCeilingEmissiveTex,
      roughnessTex: textures?.customCeilingRoughTex,
      blueprint: textures?.customCeilingBlueprint,
      lensWarmMat,
      trimMat,
      brassLampMat,
    });
  } else {
  // Solid architectural roof cap / ceiling slab that fully encloses the room structure from top edge to top edge
  const roofCapGeo = new THREE.BoxGeometry(outerCeilW, 1.2, outerCeilL);
  const roofCapMat = new THREE.MeshStandardMaterial({
    color: customCeilTex
      ? new THREE.Color(0xffffff)
      : new THREE.Color(
          ceilDesign === "timber_beams" ? "#fafbfc" : ceilColor,
        ),
    map: customCeilTex ?? null,
    roughness: 0.92,
  });
  const roofCapMesh = new THREE.Mesh(roofCapGeo, roofCapMat);
  roofCapMesh.name = "roofCapMesh";
  roofCapMesh.position.set(0, roomH + 0.6, 0);
  roofCapMesh.receiveShadow = true;
  ceilingGroup.add(roofCapMesh);

  // Interior ceiling finish plane (seen from inside looking up, seamlessly covers full room)
  const ceilGeo = new THREE.PlaneGeometry(outerCeilW, outerCeilL);
  const ceilMat = new THREE.MeshStandardMaterial({
    color: customCeilTex
      ? new THREE.Color(0xffffff)
      : new THREE.Color(
          ceilDesign === "timber_beams" ? "#fafbfc" : ceilColor,
        ),
    map: customCeilTex ?? null,
    roughness: 0.92,
    side: THREE.DoubleSide,
    polygonOffset: false,
    polygonOffsetFactor: -1.0,
    polygonOffsetUnits: -1.0,
  });
  const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
  ceilMesh.name = "ceilMesh";
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.set(0, roomH + 0.02, 0);
  ceilMesh.receiveShadow = true;
  ceilMesh.renderOrder = 3;
  ceilingGroup.add(ceilMesh);

  // Style-specific architectural ceiling features:
  if (ceilDesign === "coffered_beams") {
    // Luxury Coffered Grid Beams
    const beamMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ceilColor || "#FFFFFF"),
      roughness: 0.25,
    });
    const beamDepth = 4.5;
    const beamWidth = 4.0;
    // Cross beams along X
    [-roomL * 0.22, roomL * 0.22].forEach((bz) => {
      const beamX = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 2, beamDepth, beamWidth),
        beamMat,
      );
      beamX.position.set(0, roomH - beamDepth / 2, bz);
      beamX.castShadow = true;
      ceilingGroup.add(beamX);
    });
    // Cross beams along Z
    [-roomW * 0.25, roomW * 0.25].forEach((bx) => {
      const beamZ = new THREE.Mesh(
        new THREE.BoxGeometry(beamWidth, beamDepth, roomL - 2),
        beamMat,
      );
      beamZ.position.set(bx, roomH - beamDepth / 2, 0);
      beamZ.castShadow = true;
      ceilingGroup.add(beamZ);
    });
    // Perimeter beam frame
    const frameN = new THREE.Mesh(
      new THREE.BoxGeometry(roomW, beamDepth, beamWidth),
      beamMat,
    );
    frameN.position.set(0, roomH - beamDepth / 2, -roomL / 2 + beamWidth / 2);
    ceilingGroup.add(frameN);
    const frameS = new THREE.Mesh(
      new THREE.BoxGeometry(roomW, beamDepth, beamWidth),
      beamMat,
    );
    frameS.position.set(0, roomH - beamDepth / 2, roomL / 2 - beamWidth / 2);
    ceilingGroup.add(frameS);
    const frameW = new THREE.Mesh(
      new THREE.BoxGeometry(beamWidth, beamDepth, roomL),
      beamMat,
    );
    frameW.position.set(-roomW / 2 + beamWidth / 2, roomH - beamDepth / 2, 0);
    ceilingGroup.add(frameW);
    const frameE = new THREE.Mesh(
      new THREE.BoxGeometry(beamWidth, beamDepth, roomL),
      beamMat,
    );
    frameE.position.set(roomW / 2 - beamWidth / 2, roomH - beamDepth / 2, 0);
    ceilingGroup.add(frameE);
  } else if (ceilDesign === "timber_beams") {
    // Rustic Exposed Heavy Timber Beams (Rich Walnut / Rustic Oak)
    const timberMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ceilColor || "#5C3A21"),
      roughness: 0.76,
      metalness: 0.04,
    });
    const timberH = 7.0;
    const timberW = 6.0;
    const beamCount = 5;
    for (let i = 0; i < beamCount; i++) {
      const zPos = -roomL / 2 + (roomL / (beamCount + 1)) * (i + 1);
      const timberBeam = new THREE.Mesh(
        new THREE.BoxGeometry(roomW, timberH, timberW),
        timberMat,
      );
      timberBeam.position.set(0, roomH - timberH / 2, zPos);
      timberBeam.castShadow = true;
      timberBeam.receiveShadow = true;
      ceilingGroup.add(timberBeam);
    }
  } else if (ceilDesign === "shiplap_wood") {
    // Modern Shiplap Plank Ceiling (Crisp horizontal tongue-and-groove boards)
    const shiplapMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ceilColor || "#F8FAFC"),
      roughness: 0.35,
    });
    const plankW = 7.5;
    const numPlanks = Math.floor(roomL / plankW);
    for (let i = 0; i < numPlanks; i++) {
      const zPos = -roomL / 2 + plankW * (i + 0.5);
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 1, 0.75, plankW - 0.3),
        shiplapMat,
      );
      plank.position.set(0, roomH - 0.38, zPos);
      ceilingGroup.add(plank);
    }
  } else if (ceilDesign === "tray_cove") {
    // Modern Stepped Tray with Indirect Glowing LED Perimeter Cove
    const dropMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ceilColor || "#F1F5F9"),
      roughness: 0.85,
    });
    const borderW = 22;
    const dropH = 6;
    const trayN = new THREE.Mesh(
      new THREE.BoxGeometry(roomW, dropH, borderW),
      dropMat,
    );
    trayN.position.set(0, roomH - dropH / 2, -roomL / 2 + borderW / 2);
    ceilingGroup.add(trayN);
    const trayS = new THREE.Mesh(
      new THREE.BoxGeometry(roomW, dropH, borderW),
      dropMat,
    );
    trayS.position.set(0, roomH - dropH / 2, roomL / 2 - borderW / 2);
    ceilingGroup.add(trayS);
    const trayW = new THREE.Mesh(
      new THREE.BoxGeometry(borderW, dropH, roomL - borderW * 2),
      dropMat,
    );
    trayW.position.set(-roomW / 2 + borderW / 2, roomH - dropH / 2, 0);
    ceilingGroup.add(trayW);
    const trayE = new THREE.Mesh(
      new THREE.BoxGeometry(borderW, dropH, roomL - borderW * 2),
      dropMat,
    );
    trayE.position.set(roomW / 2 - borderW / 2, roomH - dropH / 2, 0);
    ceilingGroup.add(trayE);

    // Glowing LED Cove Strip on inner lip
    const coveGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3db,
      emissive: 0xffd999,
      emissiveIntensity: 2.2,
    });
    const coveLightN = new THREE.Mesh(
      new THREE.BoxGeometry(roomW - borderW * 2, 0.8, 0.8),
      coveGlowMat,
    );
    coveLightN.position.set(0, roomH - 1, -roomL / 2 + borderW);
    ceilingGroup.add(coveLightN);
    const coveLightS = new THREE.Mesh(
      new THREE.BoxGeometry(roomW - borderW * 2, 0.8, 0.8),
      coveGlowMat,
    );
    coveLightS.position.set(0, roomH - 1, roomL / 2 - borderW);
    ceilingGroup.add(coveLightS);
    const coveLightW = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, roomL - borderW * 2),
      coveGlowMat,
    );
    coveLightW.position.set(-roomW / 2 + borderW, roomH - 1, 0);
    ceilingGroup.add(coveLightW);
    const coveLightE = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, roomL - borderW * 2),
      coveGlowMat,
    );
    coveLightE.position.set(roomW / 2 - borderW, roomH - 1, 0);
    ceilingGroup.add(coveLightE);

    // Indirect soft warm cove fill light
    const covePoint = new THREE.PointLight(0xffecd2, 0.8, 160);
    covePoint.position.set(0, roomH - 3, 0);
    ceilingGroup.add(covePoint);
  } else if (ceilDesign === "slat_wood_ceiling") {
    // Scandinavian Natural Oak Linear Wood Slats with Black Relief Acoustic Backing
    const backingMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.95,
    });
    const backMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(outerCeilW, outerCeilL),
      backingMat,
    );
    backMesh.rotation.x = Math.PI / 2;
    backMesh.position.set(0, roomH - 0.05, 0);
    ceilingGroup.add(backMesh);

    const slatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ceilColor || "#D4B996"),
      roughness: 0.65,
    });
    const slatW = 1.6;
    const slatGap = 1.4;
    const slatPitch = slatW + slatGap;
    const numSlats = Math.floor(roomL / slatPitch);
    for (let i = 0; i < numSlats; i++) {
      const zPos = -roomL / 2 + slatPitch * (i + 0.5);
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 1, 1.4, slatW),
        slatMat,
      );
      slat.position.set(0, roomH - 0.7, zPos);
      slat.castShadow = true;
      ceilingGroup.add(slat);
    }
  }

  // =====================================================================
  // BESPOKE ARCHITECTURAL CEILING LIGHTING SETUPS (Unique to each ceiling design)
  // =====================================================================
  const lensAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffb84d,
    emissiveIntensity: 2.2,
  });
  const blackIronMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.75,
    roughness: 0.45,
  });
  const glassShadeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.1,
    transmission: 0.92,
    transparent: true,
    opacity: 0.35,
    ior: 1.5,
  });
  const islandPendantZ = 18;

  // -------------------------------------------------------------
  // 1. SMOOTH WHITE CEILING: Flush Gimbal Can Downlights & Flared Brass Domes
  // -------------------------------------------------------------
  if (ceilDesign === "smooth_white") {
    // 6 Flush Architectural Gimbal Can Lights
    const potPositions = [
      { x: -roomW * 0.28, z: -roomL * 0.26 },
      { x: 0, z: -roomL * 0.26 },
      { x: roomW * 0.28, z: -roomL * 0.26 },
      { x: -roomW * 0.28, z: roomL * 0.26 },
      { x: 0, z: roomL * 0.26 },
      { x: roomW * 0.28, z: roomL * 0.26 },
    ];

    potPositions.forEach((pos) => {
      const bezel = new THREE.Mesh(
        new THREE.RingGeometry(2.4, 3.2, 24),
        trimMat,
      );
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(pos.x, roomH - 0.1, pos.z);
      ceilingGroup.add(bezel);

      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(2.4, 24),
        lensWarmMat,
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(pos.x, roomH - 0.15, pos.z);
      ceilingGroup.add(lens);

      const downLight = new THREE.PointLight(0xfff6eb, 0.45, 140, 1.2);
      downLight.position.set(pos.x, roomH - 4, pos.z);
      ceilingGroup.add(downLight);
    });

    // Dual Flared Brass Dome Island Pendants
    [-22, 22].forEach((px) => {
      const pendantGroup = new THREE.Group();
      pendantGroup.position.set(px, roomH, islandPendantZ);

      const rose = new THREE.Mesh(
        new THREE.CylinderGeometry(2, 2, 0.4, 16),
        trimMat,
      );
      rose.position.set(0, -0.2, 0);
      pendantGroup.add(rose);

      const cordCurve = new THREE.LineCurve3(
        new THREE.Vector3(0, -0.4, 0),
        new THREE.Vector3(0, -32, 0),
      );
      const cord = new THREE.Mesh(
        new THREE.TubeGeometry(cordCurve, 2, 0.15, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x111827 }),
      );
      pendantGroup.add(cord);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(5, 5, 24, 1, true),
        brassLampMat,
      );
      shade.position.set(0, -34, 0);
      pendantGroup.add(shade);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 16, 16),
        lensWarmMat,
      );
      bulb.position.set(0, -35.2, 0);
      pendantGroup.add(bulb);

      const pendantLight = new THREE.PointLight(0xffeed6, 0.75, 110, 1.1);
      pendantLight.position.set(0, -36, 0);
      pendantGroup.add(pendantLight);

      ceilingGroup.add(pendantGroup);
    });
  }

  // -------------------------------------------------------------
  // 2. COFFERED GRID CEILING: 9 In-Coffer Baffle Downlights & Grand Lantern Chandelier
  // -------------------------------------------------------------
  else if (ceilDesign === "coffered_beams") {
    // Architectural In-Coffer Center Gimbal Downlights (Inside all 9 coffer bays)
    const cofferCols = [-roomW * 0.35, 0, roomW * 0.35];
    const cofferRows = [-roomL * 0.34, 0, roomL * 0.34];

    cofferCols.forEach((cx) => {
      cofferRows.forEach((cz) => {
        // Stepped coffer baffle ring
        const baffle = new THREE.Mesh(
          new THREE.RingGeometry(1.8, 2.7, 24),
          trimMat,
        );
        baffle.rotation.x = Math.PI / 2;
        baffle.position.set(cx, roomH - 0.1, cz);
        ceilingGroup.add(baffle);

        // Gold inner reflector ring
        const goldRing = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 1.8, 24),
          brassLampMat,
        );
        goldRing.rotation.x = Math.PI / 2;
        goldRing.position.set(cx, roomH - 0.12, cz);
        ceilingGroup.add(goldRing);

        // Glowing warm core
        const core = new THREE.Mesh(
          new THREE.CircleGeometry(1.4, 20),
          lensWarmMat,
        );
        core.rotation.x = Math.PI / 2;
        core.position.set(cx, roomH - 0.15, cz);
        ceilingGroup.add(core);

        const cofferLight = new THREE.PointLight(0xfff4e0, 0.35, 120, 1.2);
        cofferLight.position.set(cx, roomH - 3, cz);
        ceilingGroup.add(cofferLight);
      });
    });

    // Grand Transitional 4-Light Brass Lantern Chandelier over Island
    const chGroup = new THREE.Group();
    chGroup.position.set(0, roomH, islandPendantZ);

    // Ceiling canopy
    const chCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.6, 6),
      brassLampMat,
    );
    chCanopy.position.set(0, -0.3, 0);
    chGroup.add(chCanopy);

    // Brass hanging downrod / chain
    const chStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 18, 12),
      brassLampMat,
    );
    chStem.position.set(0, -9.3, 0);
    chGroup.add(chStem);

    // Geometric Square Open-Cage Lantern Frame (14" x 14" x 18" high)
    const cageTop = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.8, 14),
      brassLampMat,
    );
    cageTop.position.set(0, -18, 0);
    chGroup.add(cageTop);

    const cageBottom = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.8, 14),
      brassLampMat,
    );
    cageBottom.position.set(0, -32, 0);
    chGroup.add(cageBottom);

    // 4 Corner struts
    [
      [-6.5, -6.5],
      [6.5, -6.5],
      [-6.5, 6.5],
      [6.5, 6.5],
    ].forEach(([cx, cz]) => {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 14, 0.8),
        brassLampMat,
      );
      strut.position.set(cx, -25, cz);
      chGroup.add(strut);
    });

    // 4 Interior Candelabra Candle Sleeves with Glowing Flame Tips
    const candleGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe0a3,
      emissive: 0xffb84d,
      emissiveIntensity: 2.8,
    });

    [
      [-3.2, -3.2],
      [3.2, -3.2],
      [-3.2, 3.2],
      [3.2, 3.2],
    ].forEach(([cx, cz]) => {
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 3.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xfffdf5 }),
      );
      sleeve.position.set(cx, -28.5, cz);
      chGroup.add(sleeve);

      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 12, 12),
        candleGlowMat,
      );
      flame.scale.set(0.7, 1.4, 0.7);
      flame.position.set(cx, -26.2, cz);
      chGroup.add(flame);
    });

    // Radiant warm chandelier illumination
    const chLight = new THREE.PointLight(0xffe2b8, 1.25, 170, 1.1);
    chLight.position.set(0, -27, 0);
    chGroup.add(chLight);

    ceilingGroup.add(chGroup);
  }

  // -------------------------------------------------------------
  // 3. TIMBER BEAMS CEILING: Industrial Beam-Mounted Spotlights & Rustic Seeded Glass Pendants
  // -------------------------------------------------------------
  else if (ceilDesign === "timber_beams") {
    // Matte Black Industrial Cylinder Spotlights mounted on beams 1, 3, and 5
    const spotBeamZ = [
      -roomL / 2 + (roomL / 6) * 1.5,
      0,
      roomL / 2 - (roomL / 6) * 1.5,
    ];
    const spotXPositions = [-roomW * 0.3, 0, roomW * 0.3];

    spotBeamZ.forEach((bz) => {
      spotXPositions.forEach((sx) => {
        // Spotlight mounting base bracket on timber underside
        const baseBracket = new THREE.Mesh(
          new THREE.BoxGeometry(3.5, 0.4, 4),
          blackIronMat,
        );
        baseBracket.position.set(sx, roomH - 7.1, bz);
        ceilingGroup.add(baseBracket);

        // Cylinder spotlight can
        const spotCan = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.5, 3.2, 16),
          blackIronMat,
        );
        spotCan.position.set(sx, roomH - 8.8, bz);
        ceilingGroup.add(spotCan);

        // Brass pivot knuckle
        const knuckle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 1.2, 8),
          brassLampMat,
        );
        knuckle.rotation.z = Math.PI / 2;
        knuckle.position.set(sx, roomH - 7.3, bz);
        ceilingGroup.add(knuckle);

        // Warm recessed lens
        const amberLens = new THREE.Mesh(
          new THREE.CircleGeometry(1.4, 16),
          lensAmberMat,
        );
        amberLens.rotation.x = Math.PI / 2;
        amberLens.position.set(sx, roomH - 10.45, bz);
        ceilingGroup.add(amberLens);

        // Warm 2700K amber directional spot pool
        const spotLight = new THREE.PointLight(0xffdfa8, 0.48, 130, 1.2);
        spotLight.position.set(sx, roomH - 11.5, bz);
        ceilingGroup.add(spotLight);
      });
    });

    // Dual Rustic Seeded Glass / Iron Cage Drop Pendants over Island
    [-24, 24].forEach((px) => {
      const rusticPendant = new THREE.Group();
      rusticPendant.position.set(px, roomH - 7, islandPendantZ);

      // Looped black woven cord wrapping the timber beam
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 24, 8),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }),
      );
      cord.position.set(0, -12, 0);
      rusticPendant.add(cord);

      // Black iron socket holder
      const socket = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.4, 2, 16),
        blackIronMat,
      );
      socket.position.set(0, -24, 0);
      rusticPendant.add(socket);

      // Brass turnkey switch on socket
      const turnkey = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.4, 1.6),
        brassLampMat,
      );
      turnkey.position.set(0, -24, 1.2);
      rusticPendant.add(turnkey);

      // Transparent seeded glass bell jar shade
      const jarShade = new THREE.Mesh(
        new THREE.CylinderGeometry(3.6, 4.2, 7.5, 16),
        glassShadeMat,
      );
      jarShade.position.set(0, -28.5, 0);
      rusticPendant.add(jarShade);

      // Glowing vintage spiral amber Edison filament bulb
      const edisonBulb = new THREE.Mesh(
        new THREE.SphereGeometry(1.4, 16, 16),
        lensAmberMat,
      );
      edisonBulb.scale.set(0.9, 1.5, 0.9);
      edisonBulb.position.set(0, -28, 0);
      rusticPendant.add(edisonBulb);

      const rusticLight = new THREE.PointLight(0xffd494, 0.92, 130, 1.1);
      rusticLight.position.set(0, -29, 0);
      rusticPendant.add(rusticLight);

      ceilingGroup.add(rusticPendant);
    });
  }

  // -------------------------------------------------------------
  // 4. SHIPLAP CEILING: Low-Profile Seam Wafer Puck Lights & Coastal Chalk White Dome Pendants
  // -------------------------------------------------------------
  else if (ceilDesign === "shiplap_wood") {
    // 6 Ultra-Thin Flush Wafer LED Puck Lights along shiplap seams
    const waferPositions = [
      { x: -roomW * 0.26, z: -roomL * 0.28 },
      { x: roomW * 0.26, z: -roomL * 0.28 },
      { x: -roomW * 0.26, z: 0 },
      { x: roomW * 0.26, z: 0 },
      { x: -roomW * 0.26, z: roomL * 0.28 },
      { x: roomW * 0.26, z: roomL * 0.28 },
    ];

    waferPositions.forEach((pos) => {
      const waferRing = new THREE.Mesh(
        new THREE.RingGeometry(2.0, 2.6, 24),
        trimMat,
      );
      waferRing.rotation.x = Math.PI / 2;
      waferRing.position.set(pos.x, roomH - 0.08, pos.z);
      ceilingGroup.add(waferRing);

      const waferLens = new THREE.Mesh(
        new THREE.CircleGeometry(2.0, 24),
        lensWarmMat,
      );
      waferLens.rotation.x = Math.PI / 2;
      waferLens.position.set(pos.x, roomH - 0.1, pos.z);
      ceilingGroup.add(waferLens);

      const coastalLight = new THREE.PointLight(0xfffaf0, 0.45, 135, 1.2);
      coastalLight.position.set(pos.x, roomH - 3, pos.z);
      ceilingGroup.add(coastalLight);
    });

    // Dual Coastal Chalk-White Oversized Dome Pendants with Aged Brass Neck Hardware
    [-22, 22].forEach((px) => {
      const coastalPendant = new THREE.Group();
      coastalPendant.position.set(px, roomH, islandPendantZ);

      // Aged brass ceiling rose & stem downrod
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.4, 0.5, 16),
        brassLampMat,
      );
      coastalPendant.add(canopy);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 26, 12),
        brassLampMat,
      );
      stem.position.set(0, -13, 0);
      coastalPendant.add(stem);

      // Aged brass top hood cap
      const hoodCap = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 2.4, 2.2, 16),
        brassLampMat,
      );
      hoodCap.position.set(0, -26.5, 0);
      coastalPendant.add(hoodCap);

      // Wide 9" Flared Dome Shade in Chalk White
      const chalkMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
      });
      const domeShade = new THREE.Mesh(
        new THREE.ConeGeometry(5.2, 4.6, 24, 1, true),
        chalkMat,
      );
      domeShade.position.set(0, -29, 0);
      coastalPendant.add(domeShade);

      // Large warm frosted globe bulb
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(2.0, 16, 16),
        lensWarmMat,
      );
      globe.position.set(0, -30.5, 0);
      coastalPendant.add(globe);

      const downlight = new THREE.PointLight(0xffeedd, 0.88, 125, 1.1);
      downlight.position.set(0, -31.5, 0);
      coastalPendant.add(downlight);

      ceilingGroup.add(coastalPendant);
    });
  }

  // -------------------------------------------------------------
  // 5. TRAY COVE CEILING: Indirect Glowing Perimeter LED Cove & Floating Linear LED Chandelier
  // -------------------------------------------------------------
  else if (ceilDesign === "tray_cove") {
    // 4 Modern Square Trimless Gimbal Downlights in Inner Raised Tray
    const traySpots = [
      { x: -roomW * 0.2, z: -roomL * 0.18 },
      { x: roomW * 0.2, z: -roomL * 0.18 },
      { x: -roomW * 0.2, z: roomL * 0.18 },
      { x: roomW * 0.2, z: roomL * 0.18 },
    ];

    traySpots.forEach((pos) => {
      // Modern square trim bezel
      const sqBezel = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.2, 4.2),
        trimMat,
      );
      sqBezel.position.set(pos.x, roomH - 0.08, pos.z);
      ceilingGroup.add(sqBezel);

      // Recessed circular lens
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(1.6, 20),
        lensWarmMat,
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(pos.x, roomH - 0.15, pos.z);
      ceilingGroup.add(lens);

      const spot = new THREE.PointLight(0xfff6ea, 0.42, 130, 1.2);
      spot.position.set(pos.x, roomH - 3, pos.z);
      ceilingGroup.add(spot);
    });

    // Contemporary Minimalist Floating Linear LED Chandelier over Island
    const linearCh = new THREE.Group();
    linearCh.position.set(0, roomH, islandPendantZ);

    // Dual ultra-fine suspension aircraft wires
    [-16, 16].forEach((wx) => {
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 28, 6),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9 }),
      );
      wire.position.set(wx, -14, 0);
      linearCh.add(wire);

      // Ceiling micro-canopy
      const microCanopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 0.8, 0.3, 12),
        brassLampMat,
      );
      microCanopy.position.set(wx, 0, 0);
      linearCh.add(microCanopy);
    });

    // 40" Slim Architectural Linear Light Bar (Anodized Satin Brass)
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(40, 1.4, 1.4),
      brassLampMat,
    );
    bar.position.set(0, -28, 0);
    linearCh.add(bar);

    // Continuous downward frosted acrylic LED diffuser strip along underside
    const diffuser = new THREE.Mesh(
      new THREE.BoxGeometry(39, 0.3, 1.1),
      new THREE.MeshStandardMaterial({
        color: 0xfffaea,
        emissive: 0xfff0db,
        emissiveIntensity: 2.2,
      }),
    );
    diffuser.position.set(0, -28.75, 0);
    linearCh.add(diffuser);

    // 3 Downward task light cones illuminating island
    [-14, 0, 14].forEach((lx) => {
      const taskLight = new THREE.PointLight(0xfff5e8, 0.55, 110, 1.1);
      taskLight.position.set(lx, -30, 0);
      linearCh.add(taskLight);
    });

    ceilingGroup.add(linearCh);
  }

  // -------------------------------------------------------------
  // 6. SCANDINAVIAN WOOD SLAT CEILING: Magnetic Track Lights & Nordic Cone Pendants
  // -------------------------------------------------------------
  else if (ceilDesign === "slat_wood_ceiling") {
    // 2 Recessed Sleek Black Magnetic Track Light Channels
    const trackZPositions = [-roomL * 0.24, roomL * 0.24];

    trackZPositions.forEach((tz) => {
      // Black aluminum housing recessed between slats
      const trackBar = new THREE.Mesh(
        new THREE.BoxGeometry(roomW * 0.72, 0.9, 2.0),
        blackIronMat,
      );
      trackBar.position.set(0, roomH - 0.45, tz);
      ceilingGroup.add(trackBar);

      // Frosted linear LED diffuser insert strip
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(roomW * 0.7, 0.2, 1.0),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff0db,
          emissiveIntensity: 2.0,
        }),
      );
      strip.position.set(0, roomH - 0.95, tz);
      ceilingGroup.add(strip);

      // 2 Miniature Matte Black Cylindrical Track Spotlight Heads
      [-roomW * 0.22, roomW * 0.22].forEach((hx) => {
        const head = new THREE.Mesh(
          new THREE.CylinderGeometry(1.2, 1.2, 2.4, 16),
          blackIronMat,
        );
        head.position.set(hx, roomH - 2.1, tz);
        ceilingGroup.add(head);

        const lens = new THREE.Mesh(
          new THREE.CircleGeometry(1.1, 16),
          lensWarmMat,
        );
        lens.rotation.x = Math.PI / 2;
        lens.position.set(hx, roomH - 3.32, tz);
        ceilingGroup.add(lens);

        const trackSpot = new THREE.PointLight(0xfff2e0, 0.5, 120, 1.2);
        trackSpot.position.set(hx, roomH - 4.2, tz);
        ceilingGroup.add(trackSpot);
      });
    });

    // Dual Scandinavian Minimalist Matte Black Cones with Natural Oak Top Collars
    const oakCollarMat = new THREE.MeshStandardMaterial({
      color: 0xd4b996,
      roughness: 0.65,
    });

    [-22, 22].forEach((px) => {
      const scandiPendant = new THREE.Group();
      scandiPendant.position.set(px, roomH, islandPendantZ);

      // Matte black ceiling rose
      const rose = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 1.8, 0.4, 16),
        blackIronMat,
      );
      rose.position.set(0, -0.2, 0);
      scandiPendant.add(rose);

      // Thin black cord
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 26, 8),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }),
      );
      cord.position.set(0, -13.2, 0);
      scandiPendant.add(cord);

      // Solid Turned Natural Oak Wood Top Collar
      const woodCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.6, 2.4, 16),
        oakCollarMat,
      );
      woodCollar.position.set(0, -26.5, 0);
      scandiPendant.add(woodCollar);

      // Matte Black Tapered Nordic Cone Shade
      const coneShade = new THREE.Mesh(
        new THREE.ConeGeometry(4.0, 7.0, 24, 1, true),
        blackIronMat,
      );
      coneShade.position.set(0, -30.5, 0);
      scandiPendant.add(coneShade);

      // Recessed warm diffuse LED lens
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(3.6, 24),
        lensWarmMat,
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, -33.8, 0);
      scandiPendant.add(lens);

      const scandiLight = new THREE.PointLight(0xffedd5, 0.85, 120, 1.1);
      scandiLight.position.set(0, -35, 0);
      scandiPendant.add(scandiLight);

      ceilingGroup.add(scandiPendant);
    });
  }
  } // end !customCeilTex

  // Tag all meshes in ceilingGroup with surfaceType: "ceiling" so clicking any slat, beam, plank, light, or panel selects ceiling
  ceilingGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData = { ...child.userData, surfaceType: "ceiling" };
    }
  });

  if (hasAnyWall) {
    roomGroup.add(ceilingGroup);
  }

  // Helper: Segmented Wall with Cutouts for Openings & Seamless Corner Connections
  const createWallWithCutouts = (
    wallName: "north" | "south" | "east" | "west",
    wallLen: number,
    wallHeight: number,
    targetGroup: THREE.Group,
    extendLeft: boolean = false,
    extendRight: boolean = false,
  ) => {
    buildWallSegmentsWithCutouts(
      wallName,
      wallLen,
      wallHeight,
      roomW,
      roomL,
      targetGroup,
      openings,
      mats,
      wallMat,
      textures,
      extendLeft,
      extendRight,
    );
  };

  // 3. NORTH WALL (With cutouts for windows and doors & full corner wrap to West/East walls)
  const northWallGroup = new THREE.Group();
  northWallGroup.name = "northWallGroup";
  if (isWallActive("north")) {
    createWallWithCutouts(
      "north",
      roomW,
      roomH,
      northWallGroup,
      isWallActive("west"),
      isWallActive("east"),
    );
    roomGroup.add(northWallGroup);
  }

  // 4. WEST WALL (With cutouts for windows and doors)
  const westWallGroup = new THREE.Group();
  westWallGroup.name = "westWallGroup";
  if (isWallActive("west")) {
    createWallWithCutouts("west", roomL, roomH, westWallGroup);
    roomGroup.add(westWallGroup);
  }

  // 5. EAST WALL (With cutouts for windows and doors)
  const eastWallGroup = new THREE.Group();
  eastWallGroup.name = "eastWallGroup";
  if (isWallActive("east")) {
    createWallWithCutouts("east", roomL, roomH, eastWallGroup);
    roomGroup.add(eastWallGroup);
  }

  // 6. SOUTH WALL (With cutouts for windows and doors & full corner wrap to West/East walls)
  const southWallGroup = new THREE.Group();
  southWallGroup.name = "southWallGroup";
  if (isWallActive("south")) {
    createWallWithCutouts(
      "south",
      roomW,
      roomH,
      southWallGroup,
      isWallActive("west"),
      isWallActive("east"),
    );
    roomGroup.add(southWallGroup);
  }

  // 7. Baseboards around bottom perimeter (cutting around doors and wall-attached cabinets so baseboards never cut into cabinets)
  const addBaseboardSegments = (
    wallName: "north" | "south" | "east" | "west",
    wallLen: number,
    bbHeight: number = 4.5,
    bbThick: number = 0.35,
  ) => {
    const doorOps = openings
      .filter(
        (o) =>
          o.wall === wallName &&
          (o.type !== "window" ||
            (typeof o.elevation === "number"
              ? o.elevation
              : (o.sillHeightInches ?? 0)) < 10),
      )
      .map((o) => {
        const offset =
          typeof o.offset === "number" ? o.offset : (o.offsetInches ?? 0);
        const w = o.width || o.widthInches || 36;
        return { x1: Math.max(0, offset), x2: Math.min(wallLen, offset + w) };
      });

    // Also cut baseboard where base cabinets / appliances / vanities sit against this wall
    const cabinetCuts = objects
      .filter((o) => {
        const isRot = o.rotation === 90 || o.rotation === 270;
        const ow = isRot ? o.dimensions.depth : o.dimensions.width;
        const od = isRot ? o.dimensions.width : o.dimensions.depth;
        const elev = typeof o.position.y === "number" ? o.position.y : 0;
        if (elev > 10) return false;
        if (wallName === "north" && o.position.z <= 4) return true;
        if (wallName === "south" && o.position.z >= roomL - od - 4) return true;
        if (wallName === "west" && o.position.x <= 4) return true;
        if (wallName === "east" && o.position.x >= roomW - ow - 4) return true;
        return false;
      })
      .map((o) => {
        const isRot = o.rotation === 90 || o.rotation === 270;
        const ow = isRot ? o.dimensions.depth : o.dimensions.width;
        const od = isRot ? o.dimensions.width : o.dimensions.depth;
        if (wallName === "north" || wallName === "south") {
          return {
            x1: Math.max(0, o.position.x),
            x2: Math.min(wallLen, o.position.x + ow),
          };
        } else {
          return {
            x1: Math.max(0, o.position.z),
            x2: Math.min(wallLen, o.position.z + od),
          };
        }
      });

    const allCuts = [...doorOps, ...cabinetCuts].sort((a, b) => a.x1 - b.x1);

    const addBBSeg = (x1: number, x2: number) => {
      const len = x2 - x1;
      if (len <= 0.5) return;
      let bbMesh: THREE.Mesh;
      if (wallName === "north") {
        bbMesh = new THREE.Mesh(
          new THREE.BoxGeometry(len, bbHeight, bbThick),
          trimMat,
        );
        bbMesh.position.set(
          -roomW / 2 + x1 + len / 2,
          bbHeight / 2,
          -roomL / 2 + bbThick / 2,
        );
        northWallGroup.add(bbMesh);
      } else if (wallName === "south") {
        bbMesh = new THREE.Mesh(
          new THREE.BoxGeometry(len, bbHeight, bbThick),
          trimMat,
        );
        bbMesh.position.set(
          -roomW / 2 + x1 + len / 2,
          bbHeight / 2,
          roomL / 2 - bbThick / 2,
        );
        southWallGroup.add(bbMesh);
      } else if (wallName === "west") {
        bbMesh = new THREE.Mesh(
          new THREE.BoxGeometry(bbThick, bbHeight, len),
          trimMat,
        );
        bbMesh.position.set(
          -roomW / 2 + bbThick / 2,
          bbHeight / 2,
          -roomL / 2 + x1 + len / 2,
        );
        westWallGroup.add(bbMesh);
      } else {
        bbMesh = new THREE.Mesh(
          new THREE.BoxGeometry(bbThick, bbHeight, len),
          trimMat,
        );
        bbMesh.position.set(
          roomW / 2 - bbThick / 2,
          bbHeight / 2,
          -roomL / 2 + x1 + len / 2,
        );
        eastWallGroup.add(bbMesh);
      }
    };

    if (allCuts.length === 0) {
      addBBSeg(0, wallLen);
      return;
    }
    let cur = 0;
    allCuts.forEach((d) => {
      if (d.x1 > cur + 0.5) addBBSeg(cur, d.x1);
      cur = Math.max(cur, d.x2);
    });
    if (wallLen > cur + 0.5) addBBSeg(cur, wallLen);
  };

  if (isWallActive("north")) addBaseboardSegments("north", roomW);
  if (isWallActive("south")) addBaseboardSegments("south", roomW);
  if (isWallActive("west")) addBaseboardSegments("west", roomL);
  if (isWallActive("east")) addBaseboardSegments("east", roomL);

  // 8. Crown Molding around ceiling perimeter
  if (hasAnyWall) {
    if (isWallActive("north")) {
      const cmN = new THREE.Mesh(
        new THREE.BoxGeometry(roomW, 2.5, 1.2),
        trimMat,
      );
      cmN.position.set(0, roomH - 1.25, -roomL / 2 + 0.6);
      northWallGroup.add(cmN);
    }

    if (isWallActive("west")) {
      const cmW = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 2.5, roomL),
        trimMat,
      );
      cmW.position.set(-roomW / 2 + 0.6, roomH - 1.25, 0);
      westWallGroup.add(cmW);
    }

    if (isWallActive("east")) {
      const cmE = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 2.5, roomL),
        trimMat,
      );
      cmE.position.set(roomW / 2 - 0.6, roomH - 1.25, 0);
      eastWallGroup.add(cmE);
    }

    if (isWallActive("south")) {
      const cmS = new THREE.Mesh(
        new THREE.BoxGeometry(roomW, 2.5, 1.2),
        trimMat,
      );
      cmS.position.set(0, roomH - 1.25, roomL / 2 - 0.6);
      southWallGroup.add(cmS);
    }
  }

  // 9. ARCHITECTURAL WALL OPENINGS (Doors & Windows with Customizable Colors & Vista Backdrops)
  const brassTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.88,
    roughness: 0.2,
  });
  const outdoorVistaTex = createOutdoorVistaTexture();
  const outdoorVistaMat = new THREE.MeshBasicMaterial({
    map: outdoorVistaTex,
    side: THREE.FrontSide,
    depthWrite: false,
  });

  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.03,
    metalness: 0.08,
    transmission: 0.88,
    transparent: true,
    opacity: 0.15,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const buildArchitecturalDoor = (
    opGroup: THREE.Group,
    op: any,
    opW: number,
    opH: number,
    jambThick: number,
    swingSide: string,
    swingDir: string,
    doorStyle: string,
    isDoubleDoor: boolean,
    opLeafMat: THREE.Material,
    opTrimMat: THREE.Material,
    brassTrimMat: THREE.Material,
    windowGlassMat: THREE.Material,
  ) => {
    const clearW = opW - jambThick * 2;
    const clearH = opH - jambThick;

    // 1. Heavy-duty floor threshold sill
    const thresholdMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.35,
      metalness: 0.6,
    });
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(opW + 0.5, 0.45, 5.8),
      thresholdMat,
    );
    threshold.position.set(0, 0.22, 0);
    opGroup.add(threshold);

    // 2. Door Stop Molding along top and sides inside jamb so door rests against it with zero gaps
    const stopMat = opTrimMat;
    const stopThick = 0.5;
    const stopDepth = 1.0;
    const leftStop = new THREE.Mesh(
      new THREE.BoxGeometry(stopThick, clearH, stopDepth),
      stopMat,
    );
    leftStop.position.set(-clearW / 2 + stopThick / 2, clearH / 2, 0);
    opGroup.add(leftStop);

    const rightStop = new THREE.Mesh(
      new THREE.BoxGeometry(stopThick, clearH, stopDepth),
      stopMat,
    );
    rightStop.position.set(clearW / 2 - stopThick / 2, clearH / 2, 0);
    opGroup.add(rightStop);

    const headStop = new THREE.Mesh(
      new THREE.BoxGeometry(clearW - stopThick * 2, stopThick, stopDepth),
      stopMat,
    );
    headStop.position.set(0, clearH - stopThick / 2, 0);
    opGroup.add(headStop);

    // --- A. PANORAMIC SLIDING PATIO GLASS DOOR ---
    if (doorStyle === "patio_slider") {
      const trackMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.75,
        roughness: 0.28,
      });
      const topTrack = new THREE.Mesh(
        new THREE.BoxGeometry(clearW, 1.2, 2.8),
        trackMat,
      );
      topTrack.position.set(0, clearH - 0.6, 0);
      opGroup.add(topTrack);

      const botTrack = new THREE.Mesh(
        new THREE.BoxGeometry(clearW, 0.35, 2.8),
        trackMat,
      );
      botTrack.position.set(0, 0.35, 0);
      opGroup.add(botTrack);

      const overlap = 2.0;
      const panelW = clearW / 2 + overlap / 2;
      const panelH = clearH - 1.2;
      const fW = 2.4;
      const fD = 1.2;

      const buildSliderLeaf = (w: number, h: number) => {
        const leaf = new THREE.Group();
        const lStile = new THREE.Mesh(
          new THREE.BoxGeometry(fW, h, fD),
          opTrimMat,
        );
        lStile.position.set(-w / 2 + fW / 2, h / 2, 0);
        leaf.add(lStile);

        const rStile = new THREE.Mesh(
          new THREE.BoxGeometry(fW, h, fD),
          opTrimMat,
        );
        rStile.position.set(w / 2 - fW / 2, h / 2, 0);
        leaf.add(rStile);

        const tRail = new THREE.Mesh(
          new THREE.BoxGeometry(w - fW * 2, fW, fD),
          opTrimMat,
        );
        tRail.position.set(0, h - fW / 2, 0);
        leaf.add(tRail);

        const kickH = fW * 1.5;
        const bRail = new THREE.Mesh(
          new THREE.BoxGeometry(w - fW * 2, kickH, fD),
          opTrimMat,
        );
        bRail.position.set(0, kickH / 2, 0);
        leaf.add(bRail);

        const gW = w - fW * 2;
        const gH = h - fW - kickH;
        const glass = new THREE.Mesh(
          new THREE.PlaneGeometry(gW, gH),
          windowGlassMat,
        );
        glass.position.set(0, kickH + gH / 2, 0);
        leaf.add(glass);
        return leaf;
      };

      const fixedLeaf = buildSliderLeaf(panelW, panelH);
      fixedLeaf.position.set(-clearW / 4 + overlap / 4, 0.35, -0.75);
      opGroup.add(fixedLeaf);

      const slidingLeaf = buildSliderLeaf(panelW, panelH);
      slidingLeaf.position.set(clearW / 4 - overlap / 4, 0.35, 0.75);
      opGroup.add(slidingLeaf);

      const handleX = clearW / 4 - overlap / 4 - panelW / 2 + fW / 2;
      const handleMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.85,
        roughness: 0.22,
      });
      [-1, 1].forEach((faceSign) => {
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 14, 16),
          handleMat,
        );
        bar.position.set(handleX, 38, 0.75 + faceSign * (fD / 2 + 0.9));
        opGroup.add(bar);

        [-6, 6].forEach((hy) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12),
            handleMat,
          );
          post.rotation.x = Math.PI / 2;
          post.position.set(
            handleX,
            38 + hy,
            0.75 + faceSign * (fD / 2 + 0.45),
          );
          opGroup.add(post);
        });
      });
    }

    // --- B. STEEL GLASS PIVOT DOOR ---
    else if (doorStyle === "glass_pivot") {
      const doorW = clearW - 0.5;
      const doorH = clearH - 0.5;
      const doorThick = 1.8;
      const fW = 2.5;

      const pivotDoor = new THREE.Group();
      pivotDoor.position.set(0, 0.25, 0);

      const lStile = new THREE.Mesh(
        new THREE.BoxGeometry(fW, doorH, doorThick),
        opTrimMat,
      );
      lStile.position.set(-doorW / 2 + fW / 2, doorH / 2, 0);
      pivotDoor.add(lStile);

      const rStile = new THREE.Mesh(
        new THREE.BoxGeometry(fW, doorH, doorThick),
        opTrimMat,
      );
      rStile.position.set(doorW / 2 - fW / 2, doorH / 2, 0);
      pivotDoor.add(rStile);

      const tRail = new THREE.Mesh(
        new THREE.BoxGeometry(doorW - fW * 2, fW, doorThick),
        opTrimMat,
      );
      tRail.position.set(0, doorH - fW / 2, 0);
      pivotDoor.add(tRail);

      const kickH = 4.0;
      const bRail = new THREE.Mesh(
        new THREE.BoxGeometry(doorW - fW * 2, kickH, doorThick),
        opTrimMat,
      );
      bRail.position.set(0, kickH / 2, 0);
      pivotDoor.add(bRail);

      const gW = doorW - fW * 2;
      const gH = doorH - fW - kickH;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(gW, gH),
        windowGlassMat,
      );
      glass.position.set(0, kickH + gH / 2, 0);
      pivotDoor.add(glass);

      const isLeftHinged = swingDir === "left";
      const pivotPlateX = isLeftHinged ? -doorW / 2 + 4.5 : doorW / 2 - 4.5;
      const pivotPlateMat = new THREE.MeshStandardMaterial({
        color: 0x09090b,
        metalness: 0.9,
        roughness: 0.2,
      });
      [0.2, doorH - 0.2].forEach((py) => {
        const plate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.4, 16),
          pivotPlateMat,
        );
        plate.position.set(pivotPlateX, py, 0);
        pivotDoor.add(plate);
      });

      const pullBarX = isLeftHinged ? doorW / 2 - 3.5 : -doorW / 2 + 3.5;
      const pullBarMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        metalness: 0.85,
        roughness: 0.35,
      });
      [-1, 1].forEach((faceSign) => {
        const tallBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 0.4, 48, 16),
          pullBarMat,
        );
        tallBar.position.set(pullBarX, 42, faceSign * (doorThick / 2 + 1.2));
        pivotDoor.add(tallBar);

        [-18, 18].forEach((sy) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.28, 1.2, 12),
            pullBarMat,
          );
          post.rotation.x = Math.PI / 2;
          post.position.set(
            pullBarX,
            42 + sy,
            faceSign * (doorThick / 2 + 0.6),
          );
          pivotDoor.add(post);
        });
      });

      opGroup.add(pivotDoor);
    }

    // --- C. MODERN SLAT OAK ENTRY ---
    else if (doorStyle === "modern_slat") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const slatDoor = new THREE.Group();
      slatDoor.position.set(0, 0.12, 0);

      const darkBackerMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.6,
        metalness: 0.1,
      });
      const coreMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        darkBackerMat,
      );
      coreMesh.position.set(0, doorH / 2, 0);
      slatDoor.add(coreMesh);

      const oakMat = opLeafMat;
      const numSlats = 8;
      const slatMargin = 1.2;
      const slatW = doorW - slatMargin * 2;
      const totalSlatSpace = doorH - 8;
      const slatSpacing = 1.0;
      const slatH = (totalSlatSpace - (numSlats - 1) * slatSpacing) / numSlats;
      const slatThick = 0.35;

      [-1, 1].forEach((faceSign) => {
        const borderL = new THREE.Mesh(
          new THREE.BoxGeometry(slatMargin, doorH, slatThick),
          oakMat,
        );
        borderL.position.set(
          -doorW / 2 + slatMargin / 2,
          doorH / 2,
          faceSign * (doorThick / 2 + slatThick / 2),
        );
        slatDoor.add(borderL);

        const borderR = new THREE.Mesh(
          new THREE.BoxGeometry(slatMargin, doorH, slatThick),
          oakMat,
        );
        borderR.position.set(
          doorW / 2 - slatMargin / 2,
          doorH / 2,
          faceSign * (doorThick / 2 + slatThick / 2),
        );
        slatDoor.add(borderR);

        const borderT = new THREE.Mesh(
          new THREE.BoxGeometry(doorW, 3.5, slatThick),
          oakMat,
        );
        borderT.position.set(
          0,
          doorH - 1.75,
          faceSign * (doorThick / 2 + slatThick / 2),
        );
        slatDoor.add(borderT);

        const borderB = new THREE.Mesh(
          new THREE.BoxGeometry(doorW, 4.5, slatThick),
          oakMat,
        );
        borderB.position.set(
          0,
          2.25,
          faceSign * (doorThick / 2 + slatThick / 2),
        );
        slatDoor.add(borderB);

        for (let s = 0; s < numSlats; s++) {
          const sy = 4.5 + s * (slatH + slatSpacing) + slatH / 2;
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(slatW, slatH, slatThick),
            oakMat,
          );
          slat.position.set(0, sy, faceSign * (doorThick / 2 + slatThick / 2));
          slatDoor.add(slat);
        }

        const isLeftHinged = swingDir === "left";
        const barX = isLeftHinged ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;
        const pullBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 36, 0.8),
          new THREE.MeshStandardMaterial({
            color: 0x18181b,
            metalness: 0.8,
            roughness: 0.3,
          }),
        );
        pullBar.position.set(
          barX,
          42,
          faceSign * (doorThick / 2 + slatThick + 1.0),
        );
        slatDoor.add(pullBar);

        [-14, 14].forEach((sy) => {
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 0.6, 1.0),
            new THREE.MeshStandardMaterial({
              color: 0x18181b,
              metalness: 0.8,
              roughness: 0.3,
            }),
          );
          post.position.set(
            barX,
            42 + sy,
            faceSign * (doorThick / 2 + slatThick + 0.5),
          );
          slatDoor.add(post);
        });
      });

      opGroup.add(slatDoor);
    }

    // --- D. RUSTIC BARN SLIDING DOOR ---
    else if (doorStyle === "barn_door") {
      const leafW = opW + 4;
      const leafH = opH + 2;
      const trackZ = 2.75 + 1.8;

      const trackMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.85,
        roughness: 0.3,
      });
      const track = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, opW * 1.8, 16),
        trackMat,
      );
      track.rotation.z = Math.PI / 2;
      track.position.set(0, opH + 3.5, trackZ);
      opGroup.add(track);

      [-leafW * 0.32, leafW * 0.32].forEach((wx) => {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(1.2, 1.2, 0.45, 20),
          trackMat,
        );
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, opH + 3.5, trackZ);
        opGroup.add(wheel);

        const strap = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 7.5, 0.4),
          trackMat,
        );
        strap.position.set(wx, opH + 0.5, trackZ + 0.2);
        opGroup.add(strap);
      });

      const barnDoorGroup = new THREE.Group();
      barnDoorGroup.position.set(0, 0, trackZ - 0.5);

      const barnLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, leafH, 1.6),
        opLeafMat,
      );
      barnLeaf.position.set(0, leafH / 2, 0);
      barnDoorGroup.add(barnLeaf);

      const battenMat = opTrimMat;
      const batW = 3.5;
      const batThick = 0.4;

      const topBat = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, batW, batThick),
        battenMat,
      );
      topBat.position.set(0, leafH - batW / 2, 0.8 + batThick / 2);
      barnDoorGroup.add(topBat);

      const botBat = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, batW, batThick),
        battenMat,
      );
      botBat.position.set(0, batW / 2, 0.8 + batThick / 2);
      barnDoorGroup.add(botBat);

      const midBat = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, batW, batThick),
        battenMat,
      );
      midBat.position.set(0, leafH / 2, 0.8 + batThick / 2);
      barnDoorGroup.add(midBat);

      const upperH = leafH / 2 - batW;
      const diagLen = Math.sqrt(
        Math.pow(leafW - batW * 2, 2) + Math.pow(upperH, 2),
      );
      const diagAngle = Math.atan2(upperH, leafW - batW * 2);
      const diagBat = new THREE.Mesh(
        new THREE.BoxGeometry(diagLen, batW, batThick),
        battenMat,
      );
      diagBat.rotation.z = -diagAngle;
      diagBat.position.set(0, leafH * 0.75, 0.8 + batThick / 2);
      barnDoorGroup.add(diagBat);

      const handleX = swingDir === "left" ? leafW / 2 - 3.5 : -leafW / 2 + 3.5;
      const flushPull = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 8, 0.3),
        trackMat,
      );
      flushPull.position.set(handleX, 38, 0.8 + batThick + 0.15);
      barnDoorGroup.add(flushPull);

      opGroup.add(barnDoorGroup);
    }

    // --- E. FRENCH DIVIDED GLASS DOUBLE DOOR ---
    else if (doorStyle === "french" || isDoubleDoor) {
      const leafW = (clearW - 0.5) / 2;
      const leafH = clearH - 0.25;
      const leafThick = 1.6;
      const fW = 2.4;

      [-leafW / 2 - 0.12, leafW / 2 + 0.12].forEach((leafX, leafIdx) => {
        const frenchLeaf = new THREE.Group();
        frenchLeaf.position.set(leafX, 0.12, 0);

        const lStile = new THREE.Mesh(
          new THREE.BoxGeometry(fW, leafH, leafThick),
          opLeafMat,
        );
        lStile.position.set(-leafW / 2 + fW / 2, leafH / 2, 0);
        frenchLeaf.add(lStile);

        const rStile = new THREE.Mesh(
          new THREE.BoxGeometry(fW, leafH, leafThick),
          opLeafMat,
        );
        rStile.position.set(leafW / 2 - fW / 2, leafH / 2, 0);
        frenchLeaf.add(rStile);

        const tRail = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - fW * 2, fW, leafThick),
          opLeafMat,
        );
        tRail.position.set(0, leafH - fW / 2, 0);
        frenchLeaf.add(tRail);

        const kickH = 5.5;
        const bRail = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - fW * 2, kickH, leafThick),
          opLeafMat,
        );
        bRail.position.set(0, kickH / 2, 0);
        frenchLeaf.add(bRail);

        const gW = leafW - fW * 2;
        const gH = leafH - fW - kickH;
        const glassPane = new THREE.Mesh(
          new THREE.PlaneGeometry(gW, gH),
          windowGlassMat,
        );
        glassPane.position.set(0, kickH + gH / 2, 0);
        frenchLeaf.add(glassPane);

        [-1, 1].forEach((faceSign) => {
          const muntinMat = opTrimMat;
          for (let m = 1; m <= 3; m++) {
            const my = kickH + (gH / 4) * m;
            const hMuntin = new THREE.Mesh(
              new THREE.BoxGeometry(gW, 0.6, 0.25),
              muntinMat,
            );
            hMuntin.position.set(0, my, faceSign * (leafThick / 2 + 0.12));
            frenchLeaf.add(hMuntin);
          }
          const vMuntin = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, gH, 0.25),
            muntinMat,
          );
          vMuntin.position.set(
            0,
            kickH + gH / 2,
            faceSign * (leafThick / 2 + 0.12),
          );
          frenchLeaf.add(vMuntin);

          const handleX = leafIdx === 0 ? leafW / 2 - 1.8 : -leafW / 2 + 1.8;
          const rosette = new THREE.Mesh(
            new THREE.CylinderGeometry(0.8, 0.8, 0.2, 16),
            brassTrimMat,
          );
          rosette.rotation.x = Math.PI / 2;
          rosette.position.set(handleX, 36, faceSign * (leafThick / 2 + 0.1));
          frenchLeaf.add(rosette);

          const lever = new THREE.Mesh(
            new THREE.CylinderGeometry(0.3, 0.3, 3.6, 12),
            brassTrimMat,
          );
          lever.rotation.z = leafIdx === 0 ? Math.PI / 2 : -Math.PI / 2;
          lever.position.set(
            handleX + (leafIdx === 0 ? -1.6 : 1.6),
            36,
            faceSign * (leafThick / 2 + 1.0),
          );
          frenchLeaf.add(lever);
        });

        opGroup.add(frenchLeaf);
      });
    }

    // --- F. COLONIAL 6-PANEL ---
    else if (doorStyle === "six_panel") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const sixDoor = new THREE.Group();
      sixDoor.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      sixDoor.add(slabMesh);

      const pW = (doorW - 8) / 2;
      const panelH1 = 12;
      const panelH2 = 28;
      const panelH3 = 18;

      [-1, 1].forEach((faceSign) => {
        [-pW / 2 - 0.8, pW / 2 + 0.8].forEach((px) => {
          const p1 = new THREE.Mesh(
            new THREE.BoxGeometry(pW, panelH1, 0.35),
            opTrimMat,
          );
          p1.position.set(
            px,
            doorH - 6 - panelH1 / 2,
            faceSign * (doorThick / 2 + 0.18),
          );
          sixDoor.add(p1);

          const p2 = new THREE.Mesh(
            new THREE.BoxGeometry(pW, panelH2, 0.35),
            opTrimMat,
          );
          p2.position.set(
            px,
            doorH - 22 - panelH2 / 2,
            faceSign * (doorThick / 2 + 0.18),
          );
          sixDoor.add(p2);

          const p3 = new THREE.Mesh(
            new THREE.BoxGeometry(pW, panelH3, 0.35),
            opTrimMat,
          );
          p3.position.set(
            px,
            6 + panelH3 / 2,
            faceSign * (doorThick / 2 + 0.18),
          );
          sixDoor.add(p3);
        });

        const isLeftHinged = swingDir === "left";
        const handleX = isLeftHinged ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;

        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
          brassTrimMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(handleX, 36, faceSign * (doorThick / 2 + 0.1));
        sixDoor.add(rosette);

        const lever = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 4.0, 12),
          brassTrimMat,
        );
        lever.rotation.z = Math.PI / 2;
        lever.position.set(
          handleX + (isLeftHinged ? -1.8 : 1.8),
          36,
          faceSign * (doorThick / 2 + 1.1),
        );
        sixDoor.add(lever);
      });

      opGroup.add(sixDoor);
    }

    // --- G. MEDITERRANEAN ARCHED DOOR ---
    else if (doorStyle === "arch_door") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const archDoor = new THREE.Group();
      archDoor.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      archDoor.add(slabMesh);

      [-1, 1].forEach((faceSign) => {
        const upperPanel = new THREE.Mesh(
          new THREE.BoxGeometry(doorW - 6, doorH * 0.45, 0.35),
          opTrimMat,
        );
        upperPanel.position.set(
          0,
          doorH - doorH * 0.25 - 4,
          faceSign * (doorThick / 2 + 0.18),
        );
        archDoor.add(upperPanel);

        const lowerPanel = new THREE.Mesh(
          new THREE.BoxGeometry(doorW - 6, doorH * 0.32, 0.35),
          opTrimMat,
        );
        lowerPanel.position.set(
          0,
          doorH * 0.22,
          faceSign * (doorThick / 2 + 0.18),
        );
        archDoor.add(lowerPanel);

        const isLeftHinged = swingDir === "left";
        const handleX = isLeftHinged ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;

        const ironMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          metalness: 0.85,
          roughness: 0.3,
        });
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 2.0, 0.15),
          ironMat,
        );
        plate.position.set(handleX, 36, faceSign * (doorThick / 2 + 0.1));
        archDoor.add(plate);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.6, 0.28, 12, 24),
          ironMat,
        );
        ring.position.set(handleX, 35, faceSign * (doorThick / 2 + 0.8));
        archDoor.add(ring);
      });

      opGroup.add(archDoor);
    }

    // --- H. FARMHOUSE K-BRACE SLIDING BARN DOOR ---
    else if (doorStyle === "barn_kbrace") {
      const leafW = opW + 4;
      const leafH = opH + 2;
      const trackZ = 2.75 + 1.8;

      const trackMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.85,
        roughness: 0.3,
      });
      const track = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, opW * 1.8, 16),
        trackMat,
      );
      track.rotation.z = Math.PI / 2;
      track.position.set(0, opH + 3.5, trackZ);
      opGroup.add(track);

      [-leafW * 0.32, leafW * 0.32].forEach((wx) => {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(1.2, 1.2, 0.45, 20),
          trackMat,
        );
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, opH + 3.5, trackZ);
        opGroup.add(wheel);

        const strap = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 7.5, 0.4),
          trackMat,
        );
        strap.position.set(wx, opH + 0.5, trackZ + 0.2);
        opGroup.add(strap);
      });

      const barnDoorGroup = new THREE.Group();
      barnDoorGroup.position.set(0, 0, trackZ - 0.5);

      const barnLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, leafH, 1.6),
        opLeafMat,
      );
      barnLeaf.position.set(0, leafH / 2, 0);
      barnDoorGroup.add(barnLeaf);

      const battenMat = opTrimMat;
      const batW = 3.5;
      const batThick = 0.4;

      const topBat = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, batW, batThick),
        battenMat,
      );
      topBat.position.set(0, leafH - batW / 2, 0.8 + batThick / 2);
      barnDoorGroup.add(topBat);

      const botBat = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, batW, batThick),
        battenMat,
      );
      botBat.position.set(0, batW / 2, 0.8 + batThick / 2);
      barnDoorGroup.add(botBat);

      const midBat = new THREE.Mesh(
        new THREE.BoxGeometry(leafW, batW, batThick),
        battenMat,
      );
      midBat.position.set(0, leafH / 2, 0.8 + batThick / 2);
      barnDoorGroup.add(midBat);

      // K-Brace Diagonals
      const halfH = leafH / 2 - batW;
      const kDiagLen = Math.sqrt(Math.pow(leafW / 2, 2) + Math.pow(halfH, 2));
      const kAngle = Math.atan2(halfH, leafW / 2);

      const upperDiag = new THREE.Mesh(
        new THREE.BoxGeometry(kDiagLen, batW, batThick),
        battenMat,
      );
      upperDiag.rotation.z = kAngle;
      upperDiag.position.set(leafW * 0.2, leafH * 0.72, 0.8 + batThick / 2);
      barnDoorGroup.add(upperDiag);

      const lowerDiag = new THREE.Mesh(
        new THREE.BoxGeometry(kDiagLen, batW, batThick),
        battenMat,
      );
      lowerDiag.rotation.z = -kAngle;
      lowerDiag.position.set(leafW * 0.2, leafH * 0.28, 0.8 + batThick / 2);
      barnDoorGroup.add(lowerDiag);

      const handleX = swingDir === "left" ? leafW / 2 - 3.5 : -leafW / 2 + 3.5;
      const flushPull = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 8, 0.3),
        trackMat,
      );
      flushPull.position.set(handleX, 38, 0.8 + batThick + 0.15);
      barnDoorGroup.add(flushPull);

      opGroup.add(barnDoorGroup);
    }

    // --- I. DUAL BIPARTING SLIDING BARN DOORS ---
    else if (doorStyle === "double_barn") {
      const leafW = (opW + 4) / 2;
      const leafH = opH + 2;
      const trackZ = 2.75 + 1.8;

      const trackMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.85,
        roughness: 0.3,
      });
      const track = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, opW * 2.2, 16),
        trackMat,
      );
      track.rotation.z = Math.PI / 2;
      track.position.set(0, opH + 3.5, trackZ);
      opGroup.add(track);

      // Left and Right Biparting Leaves
      [-leafW / 2 + 0.2, leafW / 2 - 0.2].forEach((leafCenterX, idx) => {
        const leafGroup = new THREE.Group();
        leafGroup.position.set(leafCenterX, 0, trackZ - 0.5);

        const leafMesh = new THREE.Mesh(
          new THREE.BoxGeometry(leafW, leafH, 1.6),
          opLeafMat,
        );
        leafMesh.position.set(0, leafH / 2, 0);
        leafGroup.add(leafMesh);

        const batMat = opTrimMat;
        const bW = 2.8;
        const bT = 0.4;
        const tB = new THREE.Mesh(new THREE.BoxGeometry(leafW, bW, bT), batMat);
        tB.position.set(0, leafH - bW / 2, 0.8 + bT / 2);
        leafGroup.add(tB);

        const bB = new THREE.Mesh(new THREE.BoxGeometry(leafW, bW, bT), batMat);
        bB.position.set(0, bW / 2, 0.8 + bT / 2);
        leafGroup.add(bB);

        const mB = new THREE.Mesh(new THREE.BoxGeometry(leafW, bW, bT), batMat);
        mB.position.set(0, leafH / 2, 0.8 + bT / 2);
        leafGroup.add(mB);

        // Center seam handle
        const handleX = idx === 0 ? leafW / 2 - 2.5 : -leafW / 2 + 2.5;
        const pull = new THREE.Mesh(
          new THREE.BoxGeometry(1.0, 7.5, 0.3),
          trackMat,
        );
        pull.position.set(handleX, 38, 0.8 + bT + 0.15);
        leafGroup.add(pull);

        opGroup.add(leafGroup);
      });
    }

    // --- J. AMERICAN COUNTRY DUTCH SPLIT DOOR ---
    else if (doorStyle === "dutch_door") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;
      const splitY = 42;

      const dutchGroup = new THREE.Group();
      dutchGroup.position.set(0, 0.12, 0);

      // Lower Door Leaf (Floor to 42")
      const lowerH = splitY - 0.5;
      const lowerSlab = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, lowerH, doorThick),
        opLeafMat,
      );
      lowerSlab.position.set(0, lowerH / 2, 0);
      dutchGroup.add(lowerSlab);

      // Lower Recessed Panel
      [-1, 1].forEach((faceSign) => {
        const p = new THREE.Mesh(
          new THREE.BoxGeometry(doorW - 7, lowerH - 8, 0.35),
          opTrimMat,
        );
        p.position.set(0, lowerH / 2, faceSign * (doorThick / 2 + 0.18));
        dutchGroup.add(p);
      });

      // Projecting Solid Wood Center Shelf Ledge
      const shelfMat = new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.4,
      });
      const centerShelf = new THREE.Mesh(
        new THREE.BoxGeometry(doorW + 1.2, 1.2, 4.2),
        shelfMat,
      );
      centerShelf.position.set(0, splitY, 0);
      dutchGroup.add(centerShelf);

      // Upper Door Leaf (42" to Top) with 4-Lite Divided Glass
      const upperH = doorH - splitY - 1.2;
      const upperSlab = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, upperH, doorThick),
        opLeafMat,
      );
      upperSlab.position.set(0, splitY + 1.2 + upperH / 2, 0);
      dutchGroup.add(upperSlab);

      const fW = 3.5;
      const gW = doorW - fW * 2;
      const gH = upperH - fW * 2;
      const glassPane = new THREE.Mesh(
        new THREE.PlaneGeometry(gW, gH),
        windowGlassMat,
      );
      glassPane.position.set(0, splitY + 1.2 + upperH / 2, 0.05);
      dutchGroup.add(glassPane);

      // Cross muntins
      const hMuntin = new THREE.Mesh(
        new THREE.BoxGeometry(gW, 0.6, 0.4),
        opTrimMat,
      );
      hMuntin.position.set(0, splitY + 1.2 + upperH / 2, 0.05);
      dutchGroup.add(hMuntin);

      const vMuntin = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, gH, 0.4),
        opTrimMat,
      );
      vMuntin.position.set(0, splitY + 1.2 + upperH / 2, 0.05);
      dutchGroup.add(vMuntin);

      // Dual Brass Hardware Latches
      const isLeft = swingDir === "left";
      const hX = isLeft ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;
      [36, splitY + 12].forEach((hy) => {
        [-1, 1].forEach((faceSign) => {
          const rosette = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.75, 0.2, 16),
            brassTrimMat,
          );
          rosette.rotation.x = Math.PI / 2;
          rosette.position.set(hX, hy, faceSign * (doorThick / 2 + 0.1));
          dutchGroup.add(rosette);

          const lever = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.28, 3.5, 12),
            brassTrimMat,
          );
          lever.rotation.z = Math.PI / 2;
          lever.position.set(
            hX + (isLeft ? -1.6 : 1.6),
            hy,
            faceSign * (doorThick / 2 + 0.9),
          );
          dutchGroup.add(lever);
        });
      });

      opGroup.add(dutchGroup);
    }

    // --- K. LOUVERED PLANTATION DOUBLE PANTRY DOOR ---
    else if (doorStyle === "plantation_pantry") {
      const leafW = (clearW - 0.5) / 2;
      const leafH = clearH - 0.25;
      const leafThick = 1.6;
      const fW = 3.0;

      [-leafW / 2 - 0.15, leafW / 2 + 0.15].forEach((leafX, idx) => {
        const leafGroup = new THREE.Group();
        leafGroup.position.set(leafX, 0.12, 0);

        const lStile = new THREE.Mesh(
          new THREE.BoxGeometry(fW, leafH, leafThick),
          opTrimMat,
        );
        lStile.position.set(-leafW / 2 + fW / 2, leafH / 2, 0);
        leafGroup.add(lStile);

        const rStile = new THREE.Mesh(
          new THREE.BoxGeometry(fW, leafH, leafThick),
          opTrimMat,
        );
        rStile.position.set(leafW / 2 - fW / 2, leafH / 2, 0);
        leafGroup.add(rStile);

        const tRail = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - fW * 2, fW, leafThick),
          opTrimMat,
        );
        tRail.position.set(0, leafH - fW / 2, 0);
        leafGroup.add(tRail);

        const bRail = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - fW * 2, fW * 1.5, leafThick),
          opTrimMat,
        );
        bRail.position.set(0, (fW * 1.5) / 2, 0);
        leafGroup.add(bRail);

        // Horizontal Louver Slats
        const innerW = leafW - fW * 2;
        const innerH = leafH - fW * 2.5;
        const louverCount = 18;
        const louverStep = innerH / louverCount;
        for (let l = 0; l < louverCount; l++) {
          const ly = fW * 1.5 + l * louverStep + louverStep / 2;
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(innerW, 0.8, 0.22),
            opLeafMat,
          );
          slat.rotation.x = 0.35;
          slat.position.set(0, ly, 0);
          leafGroup.add(slat);
        }

        // Center Seam Knobs
        const knobX = idx === 0 ? leafW / 2 - 1.8 : -leafW / 2 + 1.8;
        [-1, 1].forEach((faceSign) => {
          const knob = new THREE.Mesh(
            new THREE.CylinderGeometry(0.65, 0.45, 0.8, 16),
            brassTrimMat,
          );
          knob.rotation.x = Math.PI / 2;
          knob.position.set(knobX, 36, faceSign * (leafThick / 2 + 0.45));
          leafGroup.add(knob);
        });

        opGroup.add(leafGroup);
      });
    }

    // --- L. AMERICAN CRAFTSMAN DENTIL SHELF ENTRY DOOR ---
    else if (doorStyle === "craftsman_dentil") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const craftsmanDoor = new THREE.Group();
      craftsmanDoor.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      craftsmanDoor.add(slabMesh);

      // Upper Section: 3-Lite Glass
      const winH = doorH * 0.32;
      const winY = doorH - 6 - winH / 2;
      const winW = doorW - 8;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(winW, winH),
        windowGlassMat,
      );
      glass.position.set(0, winY, 0.05);
      craftsmanDoor.add(glass);

      // 2 Vertical Muntin Bars
      [-winW / 6, winW / 6].forEach((mx) => {
        const muntin = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, winH, 0.4),
          opTrimMat,
        );
        muntin.position.set(mx, winY, 0.05);
        craftsmanDoor.add(muntin);
      });

      // Projecting Dentil Shelf Beneath Window
      const shelfY = winY - winH / 2 - 1.0;
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(doorW - 4, 1.4, 3.2),
        opTrimMat,
      );
      shelf.position.set(0, shelfY, 0);
      craftsmanDoor.add(shelf);

      // Dentil Tooth Blocks
      const numTeeth = 8;
      const teethSpan = doorW - 8;
      for (let t = 0; t < numTeeth; t++) {
        const tx = -teethSpan / 2 + (t * teethSpan) / (numTeeth - 1);
        [-1, 1].forEach((faceSign) => {
          const tooth = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.6, 0.8),
            opTrimMat,
          );
          tooth.position.set(
            tx,
            shelfY - 0.8,
            faceSign * (doorThick / 2 + 0.6),
          );
          craftsmanDoor.add(tooth);
        });
      }

      // Lower Section: 2 Vertical Recessed Panels
      const pW = (doorW - 8) / 2;
      const lowerPanelH = shelfY - 8;
      [-pW / 2 - 0.6, pW / 2 + 0.6].forEach((px) => {
        [-1, 1].forEach((faceSign) => {
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(pW, lowerPanelH, 0.35),
            opTrimMat,
          );
          panel.position.set(
            px,
            lowerPanelH / 2 + 4,
            faceSign * (doorThick / 2 + 0.18),
          );
          craftsmanDoor.add(panel);
        });
      });

      // Hardware
      const isLeft = swingDir === "left";
      const hX = isLeft ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;
      [-1, 1].forEach((faceSign) => {
        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
          brassTrimMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(hX, 36, faceSign * (doorThick / 2 + 0.1));
        craftsmanDoor.add(rosette);

        const lever = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 4.0, 12),
          brassTrimMat,
        );
        lever.rotation.z = Math.PI / 2;
        lever.position.set(
          hX + (isLeft ? -1.8 : 1.8),
          36,
          faceSign * (doorThick / 2 + 1.1),
        );
        craftsmanDoor.add(lever);
      });

      opGroup.add(craftsmanDoor);
    }

    // --- M. AMERICAN PRAIRIE SINGLE GLASS FRENCH DOOR ---
    else if (doorStyle === "prairie_single") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;
      const fW = 4.2;

      const prairieDoor = new THREE.Group();
      prairieDoor.position.set(0, 0.12, 0);

      const lStile = new THREE.Mesh(
        new THREE.BoxGeometry(fW, doorH, doorThick),
        opTrimMat,
      );
      lStile.position.set(-doorW / 2 + fW / 2, doorH / 2, 0);
      prairieDoor.add(lStile);

      const rStile = new THREE.Mesh(
        new THREE.BoxGeometry(fW, doorH, doorThick),
        opTrimMat,
      );
      rStile.position.set(doorW / 2 - fW / 2, doorH / 2, 0);
      prairieDoor.add(rStile);

      const tRail = new THREE.Mesh(
        new THREE.BoxGeometry(doorW - fW * 2, fW, doorThick),
        opTrimMat,
      );
      tRail.position.set(0, doorH - fW / 2, 0);
      prairieDoor.add(tRail);

      const bRail = new THREE.Mesh(
        new THREE.BoxGeometry(doorW - fW * 2, fW * 1.6, doorThick),
        opTrimMat,
      );
      bRail.position.set(0, (fW * 1.6) / 2, 0);
      prairieDoor.add(bRail);

      const gW = doorW - fW * 2;
      const gH = doorH - fW * 2.6;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(gW, gH),
        windowGlassMat,
      );
      glass.position.set(0, fW * 1.6 + gH / 2, 0.05);
      prairieDoor.add(glass);

      // Prairie Perimeter Muntin Grid
      const pInset = 4.0;
      const munThick = 0.45;
      const h1 = new THREE.Mesh(
        new THREE.BoxGeometry(gW, 0.5, munThick),
        opTrimMat,
      );
      h1.position.set(0, fW * 1.6 + pInset, 0.05);
      prairieDoor.add(h1);

      const h2 = new THREE.Mesh(
        new THREE.BoxGeometry(gW, 0.5, munThick),
        opTrimMat,
      );
      h2.position.set(0, fW * 1.6 + gH - pInset, 0.05);
      prairieDoor.add(h2);

      const v1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, gH, munThick),
        opTrimMat,
      );
      v1.position.set(-gW / 2 + pInset, fW * 1.6 + gH / 2, 0.05);
      prairieDoor.add(v1);

      const v2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, gH, munThick),
        opTrimMat,
      );
      v2.position.set(gW / 2 - pInset, fW * 1.6 + gH / 2, 0.05);
      prairieDoor.add(v2);

      const isLeft = swingDir === "left";
      const hX = isLeft ? doorW / 2 - 2.8 : -doorW / 2 + 2.8;
      [-1, 1].forEach((faceSign) => {
        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
          brassTrimMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(hX, 36, faceSign * (doorThick / 2 + 0.1));
        prairieDoor.add(rosette);

        const lever = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 4.0, 12),
          brassTrimMat,
        );
        lever.rotation.z = Math.PI / 2;
        lever.position.set(
          hX + (isLeft ? -1.8 : 1.8),
          36,
          faceSign * (doorThick / 2 + 1.1),
        );
        prairieDoor.add(lever);
      });

      opGroup.add(prairieDoor);
    }

    // --- N. AMERICAN CRAFTSMAN 3-PANEL HORIZONTAL ---
    else if (doorStyle === "craftsman_3panel") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const doorGroup = new THREE.Group();
      doorGroup.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      doorGroup.add(slabMesh);

      const pW = doorW - 8;
      const pH = (doorH - 24) / 3;
      [-1, 1].forEach((faceSign) => {
        for (let p = 0; p < 3; p++) {
          const py = 6 + pH / 2 + p * (pH + 4);
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(pW, pH, 0.35),
            opTrimMat,
          );
          panel.position.set(0, py, faceSign * (doorThick / 2 + 0.18));
          doorGroup.add(panel);
        }

        const isLeft = swingDir === "left";
        const hX = isLeft ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;
        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
          brassTrimMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(hX, 36, faceSign * (doorThick / 2 + 0.1));
        doorGroup.add(rosette);

        const lever = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 4.0, 12),
          brassTrimMat,
        );
        lever.rotation.z = Math.PI / 2;
        lever.position.set(
          hX + (isLeft ? -1.8 : 1.8),
          36,
          faceSign * (doorThick / 2 + 1.1),
        );
        doorGroup.add(lever);
      });

      opGroup.add(doorGroup);
    }

    // --- O. MODERN FARMHOUSE 5-PANEL HORIZONTAL ---
    else if (doorStyle === "farmhouse_5panel") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const doorGroup = new THREE.Group();
      doorGroup.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      doorGroup.add(slabMesh);

      const pW = doorW - 7;
      const pH = (doorH - 28) / 5;
      [-1, 1].forEach((faceSign) => {
        for (let p = 0; p < 5; p++) {
          const py = 5 + pH / 2 + p * (pH + 3.5);
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(pW, pH, 0.35),
            opTrimMat,
          );
          panel.position.set(0, py, faceSign * (doorThick / 2 + 0.18));
          doorGroup.add(panel);
        }

        const isLeft = swingDir === "left";
        const hX = isLeft ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;
        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
          brassTrimMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(hX, 36, faceSign * (doorThick / 2 + 0.1));
        doorGroup.add(rosette);

        const lever = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 4.0, 12),
          brassTrimMat,
        );
        lever.rotation.z = Math.PI / 2;
        lever.position.set(
          hX + (isLeft ? -1.8 : 1.8),
          36,
          faceSign * (doorThick / 2 + 1.1),
        );
        doorGroup.add(lever);
      });

      opGroup.add(doorGroup);
    }

    // --- P. CONCEALED WALL SLIDING POCKET DOOR ---
    else if (doorStyle === "pocket_door") {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const pocketGroup = new THREE.Group();
      pocketGroup.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      pocketGroup.add(slabMesh);

      // Flush Recessed Finger Cup Pull
      const hX = swingDir === "left" ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;
      [-1, 1].forEach((faceSign) => {
        const cup = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 4.5, 0.3),
          brassTrimMat,
        );
        cup.position.set(hX, 36, faceSign * (doorThick / 2 + 0.1));
        pocketGroup.add(cup);

        const recess = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 3.2, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }),
        );
        recess.position.set(hX, 36, faceSign * (doorThick / 2 + 0.15));
        pocketGroup.add(recess);
      });

      opGroup.add(pocketGroup);
    }

    // --- Q. CLASSIC AMERICAN 2-PANEL SHAKER (Default) ---
    else {
      const doorW = clearW - 0.25;
      const doorH = clearH - 0.25;
      const doorThick = 1.75;

      const shakerDoor = new THREE.Group();
      shakerDoor.position.set(0, 0.12, 0);

      const slabMesh = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorThick),
        opLeafMat,
      );
      slabMesh.position.set(0, doorH / 2, 0);
      shakerDoor.add(slabMesh);

      const fW = 4.0;
      const lockRailH = 4.5;
      const lockRailY = 36;
      const panelW = doorW - fW * 2;
      const lowerH = lockRailY - lockRailH / 2 - fW;
      const upperH = doorH - fW - (lockRailY + lockRailH / 2);

      [-1, 1].forEach((faceSign) => {
        const upperPanel = new THREE.Mesh(
          new THREE.BoxGeometry(panelW, upperH, 0.35),
          opTrimMat,
        );
        upperPanel.position.set(
          0,
          lockRailY + lockRailH / 2 + upperH / 2,
          faceSign * (doorThick / 2 + 0.18),
        );
        shakerDoor.add(upperPanel);

        const lowerPanel = new THREE.Mesh(
          new THREE.BoxGeometry(panelW, lowerH, 0.35),
          opTrimMat,
        );
        lowerPanel.position.set(
          0,
          fW + lowerH / 2,
          faceSign * (doorThick / 2 + 0.18),
        );
        shakerDoor.add(lowerPanel);

        const isLeftHinged = swingDir === "left";
        const handleX = isLeftHinged ? doorW / 2 - 3.2 : -doorW / 2 + 3.2;

        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
          brassTrimMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(handleX, 36, faceSign * (doorThick / 2 + 0.1));
        shakerDoor.add(rosette);

        const lever = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 4.0, 12),
          brassTrimMat,
        );
        lever.rotation.z = Math.PI / 2;
        lever.position.set(
          handleX + (isLeftHinged ? -1.8 : 1.8),
          36,
          faceSign * (doorThick / 2 + 1.1),
        );
        shakerDoor.add(lever);
      });

      opGroup.add(shakerDoor);
    }
  };

  const buildArchitecturalWindow = (
    opGroup: THREE.Group,
    op: any,
    opW: number,
    opH: number,
    jambThick: number,
    winStyle: string,
    opTrimMat: THREE.Material,
    brassTrimMat: THREE.Material,
    windowGlassMat: THREE.Material,
    outdoorVistaMat: THREE.Material,
  ) => {
    const clearW = opW - jambThick * 2;
    const clearH = opH - jambThick * 2;

    // Window Sill Jamb Liner & Interior Stool Ledge
    const sillJamb = new THREE.Mesh(
      new THREE.BoxGeometry(clearW, jambThick, 5.5),
      opTrimMat,
    );
    sillJamb.position.set(0, jambThick / 2, 0);
    opGroup.add(sillJamb);

    const stoolW = opW + 5.0;
    const stoolThick = 1.1;
    const stoolDepth = 3.6;
    const stoolMat = opTrimMat;
    const stoolMesh = new THREE.Mesh(
      new THREE.BoxGeometry(stoolW, stoolThick, stoolDepth),
      stoolMat,
    );
    stoolMesh.position.set(
      0,
      jambThick + stoolThick / 2,
      2.75 + stoolDepth / 2 - 1.8,
    );
    opGroup.add(stoolMesh);

    const apronW = opW + 3.0;
    const apronH = 2.2;
    const apronMesh = new THREE.Mesh(
      new THREE.BoxGeometry(apronW, apronH, 0.5),
      stoolMat,
    );
    apronMesh.position.set(0, jambThick - apronH / 2, 2.75 + 0.25);
    opGroup.add(apronMesh);

    const extSill = new THREE.Mesh(
      new THREE.BoxGeometry(opW + 3.0, 1.2, 2.0),
      opTrimMat,
    );
    extSill.position.set(0, jambThick / 2, -2.75 - 0.9);
    extSill.rotation.x = 0.08;
    opGroup.add(extSill);

    const winCenterY = jambThick + clearH / 2;

    const buildSashFrame = (
      w: number,
      h: number,
      fW: number,
      fD: number,
      mat: THREE.Material,
    ) => {
      const sash = new THREE.Group();
      const lStile = new THREE.Mesh(new THREE.BoxGeometry(fW, h, fD), mat);
      lStile.position.set(-w / 2 + fW / 2, h / 2, 0);
      sash.add(lStile);
      const rStile = new THREE.Mesh(new THREE.BoxGeometry(fW, h, fD), mat);
      rStile.position.set(w / 2 - fW / 2, h / 2, 0);
      sash.add(rStile);
      const tRail = new THREE.Mesh(
        new THREE.BoxGeometry(w - fW * 2, fW, fD),
        mat,
      );
      tRail.position.set(0, h - fW / 2, 0);
      sash.add(tRail);
      const bRail = new THREE.Mesh(
        new THREE.BoxGeometry(w - fW * 2, fW, fD),
        mat,
      );
      bRail.position.set(0, fW / 2, 0);
      sash.add(bRail);
      return sash;
    };

    // --- A. INDUSTRIAL CRITTALL MULTI-PANE BLACK STEEL WINDOW ---
    if (winStyle === "crittall_black") {
      const blackMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        metalness: 0.85,
        roughness: 0.3,
      });
      const fW = 1.4;
      const fD = 1.8;

      const sash = buildSashFrame(clearW, clearH, fW, fD, blackMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      const vBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, glassH, 0.5),
        blackMat,
      );
      vBar.position.set(0, winCenterY, 0);
      opGroup.add(vBar);

      [-glassH / 6, glassH / 6].forEach((hy) => {
        const hBar = new THREE.Mesh(
          new THREE.BoxGeometry(glassW, 0.7, 0.5),
          blackMat,
        );
        hBar.position.set(0, winCenterY + hy, 0);
        opGroup.add(hBar);
      });
    }

    // --- B. EXPANSIVE PANORAMIC PICTURE WINDOW (UNBROKEN VIEW) ---
    else if (winStyle === "picture_window") {
      const fW = 1.2;
      const fD = 2.0;

      const sash = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);
    }

    // --- C. TRANSOM HEADER WINDOW WITH UPPER CLERESTORY ---
    else if (winStyle === "transom_window") {
      const fW = 1.4;
      const fD = 2.0;
      const transomH = Math.min(14, clearH * 0.28);
      const crossbarH = 1.8;
      const mainH = clearH - transomH - crossbarH;

      const lowerSash = buildSashFrame(clearW, mainH, fW, fD, opTrimMat);
      lowerSash.position.set(0, jambThick, 0);
      opGroup.add(lowerSash);

      const lGlassW = clearW - fW * 2;
      const lGlassH = mainH - fW * 2;
      const lGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(lGlassW, lGlassH),
        windowGlassMat,
      );
      lGlass.position.set(0, jambThick + mainH / 2, 0);
      opGroup.add(lGlass);

      const crossbar = new THREE.Mesh(
        new THREE.BoxGeometry(clearW, crossbarH, fD + 0.4),
        opTrimMat,
      );
      crossbar.position.set(0, jambThick + mainH + crossbarH / 2, 0);
      opGroup.add(crossbar);

      const upperSash = buildSashFrame(clearW, transomH, fW, fD, opTrimMat);
      upperSash.position.set(0, jambThick + mainH + crossbarH, 0);
      opGroup.add(upperSash);

      const uGlassW = clearW - fW * 2;
      const uGlassH = transomH - fW * 2;
      const uGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(uGlassW, uGlassH),
        windowGlassMat,
      );
      const uGlassY = jambThick + mainH + crossbarH + transomH / 2;
      uGlass.position.set(0, uGlassY, 0);
      opGroup.add(uGlass);

      [-uGlassW / 6, uGlassW / 6].forEach((tx) => {
        const tMull = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, uGlassH, 0.5),
          opTrimMat,
        );
        tMull.position.set(tx, uGlassY, 0);
        opGroup.add(tMull);
      });
    }

    // --- D. NEOCLASSICAL PALLADIAN ARCHED WINDOW ---
    else if (winStyle === "arch_window") {
      const archR = clearW / 2;
      const archH = Math.min(16, archR);
      const rectH = clearH - archH;
      const fW = 1.4;
      const fD = 2.0;

      const lowerSash = buildSashFrame(clearW, rectH, fW, fD, opTrimMat);
      lowerSash.position.set(0, jambThick, 0);
      opGroup.add(lowerSash);

      const lGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(clearW - fW * 2, rectH - fW * 2),
        windowGlassMat,
      );
      lGlass.position.set(0, jambThick + rectH / 2, 0);
      opGroup.add(lGlass);

      const vMull = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, rectH - fW * 2, 0.5),
        opTrimMat,
      );
      vMull.position.set(0, jambThick + rectH / 2, 0);
      opGroup.add(vMull);

      const springBar = new THREE.Mesh(
        new THREE.BoxGeometry(clearW, 1.4, fD + 0.2),
        opTrimMat,
      );
      springBar.position.set(0, jambThick + rectH + 0.7, 0);
      opGroup.add(springBar);

      const archGlass = new THREE.Mesh(
        new THREE.CircleGeometry(archR - fW, 32, 0, Math.PI),
        windowGlassMat,
      );
      archGlass.position.set(0, jambThick + rectH + 1.4, 0);
      opGroup.add(archGlass);

      [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].forEach((angle) => {
        const spokeLen = archR - fW - 1.0;
        const spoke = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.3, spokeLen, 12),
          opTrimMat,
        );
        spoke.position.set(
          (Math.cos(angle) * spokeLen) / 2,
          jambThick + rectH + 1.4 + (Math.sin(angle) * spokeLen) / 2,
          0.1,
        );
        spoke.rotation.z = angle - Math.PI / 2;
        opGroup.add(spoke);
      });
    }

    // --- E. GREENHOUSE BAY DISPLAY LEDGE WINDOW ---
    else if (winStyle === "bay_window") {
      const bayDepth = 10;
      const fW = 1.4;
      const fD = 1.6;

      const shelfMat = new THREE.MeshStandardMaterial({
        color: 0xd4a373,
        roughness: 0.55,
        metalness: 0.05,
      });
      const herbShelf = new THREE.Mesh(
        new THREE.BoxGeometry(clearW + 1.0, 1.5, bayDepth + 5.5),
        shelfMat,
      );
      herbShelf.position.set(0, jambThick + 0.75, -bayDepth / 2);
      opGroup.add(herbShelf);

      [-clearW / 2 + 0.5, clearW / 2 - 0.5].forEach((sx) => {
        const sideGlass = new THREE.Mesh(
          new THREE.PlaneGeometry(bayDepth, clearH - 3),
          windowGlassMat,
        );
        sideGlass.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
        sideGlass.position.set(sx, winCenterY, -bayDepth / 2);
        opGroup.add(sideGlass);

        const sFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, clearH - 3, 0.8),
          opTrimMat,
        );
        sFrame.position.set(sx, winCenterY, -bayDepth);
        opGroup.add(sFrame);
      });

      const fGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(clearW - 2, clearH - 3),
        windowGlassMat,
      );
      fGlass.position.set(0, winCenterY, -bayDepth);
      opGroup.add(fGlass);

      const frontFrame = buildSashFrame(clearW, clearH - 2, fW, fD, opTrimMat);
      frontFrame.position.set(0, jambThick + 1.0, -bayDepth);
      opGroup.add(frontFrame);

      const roofLen = Math.sqrt(Math.pow(bayDepth, 2) + Math.pow(3, 2));
      const roofAngle = Math.atan2(3, bayDepth);
      const roofGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(clearW - 1, roofLen),
        windowGlassMat,
      );
      roofGlass.rotation.x = -roofAngle;
      roofGlass.position.set(0, jambThick + clearH - 1.5, -bayDepth / 2);
      opGroup.add(roofGlass);

      const potMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.4,
      });
      const plantMat = new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        roughness: 0.6,
      });
      [-clearW * 0.22, 0, clearW * 0.22].forEach((px, pi) => {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6, 1.2, 2.6, 16),
          potMat,
        );
        pot.position.set(px, jambThick + 1.5 + 1.3, -bayDepth * 0.5);
        opGroup.add(pot);

        const plantH = 2.4 + (pi % 2) * 0.8;
        const foliage = new THREE.Mesh(
          new THREE.SphereGeometry(2.0, 12, 10),
          plantMat,
        );
        foliage.scale.set(1.0, plantH / 2.0, 1.0);
        foliage.position.set(px, jambThick + 1.5 + 2.6 + 1.2, -bayDepth * 0.5);
        opGroup.add(foliage);
      });
    }

    // --- F. MINIMALIST CASEMENT WINDOW ---
    else if (winStyle === "casement") {
      const fW = 1.4;
      const fD = 2.0;

      const sash = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      const handleMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.85,
        roughness: 0.25,
      });
      const handleX = clearW / 2 - fW / 2;
      const handleBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.6, 0.8),
        handleMat,
      );
      handleBase.position.set(handleX, winCenterY - 4, 1.2);
      opGroup.add(handleBase);

      const handleLever = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 4.0, 0.4),
        handleMat,
      );
      handleLever.position.set(handleX - 0.8, winCenterY - 5.5, 1.5);
      opGroup.add(handleLever);
    }

    // --- G. AMERICAN FARMHOUSE 2-OVER-2 DOUBLE-HUNG ---
    else if (winStyle === "double_hung_2over2") {
      const fW = 1.4;
      const fD = 2.0;
      const sash = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      const meetingRail = new THREE.Mesh(
        new THREE.BoxGeometry(glassW, 1.4, 0.8),
        opTrimMat,
      );
      meetingRail.position.set(0, winCenterY, 0.1);
      opGroup.add(meetingRail);

      const vMuntin = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, glassH, 0.5),
        opTrimMat,
      );
      vMuntin.position.set(0, winCenterY, 0.1);
      opGroup.add(vMuntin);

      [-clearW / 4, clearW / 4].forEach((lx) => {
        const lift = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.6, 0.6),
          brassTrimMat,
        );
        lift.position.set(lx, jambThick + fW + 0.4, 0.9);
        opGroup.add(lift);
      });
    }

    // --- H. CRAFTSMAN PRAIRIE 9-LITE WINDOW ---
    else if (winStyle === "craftsman_prairie") {
      const fW = 1.4;
      const fD = 2.0;
      const sash = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      const marginX = Math.min(6, glassW * 0.18);
      const marginY = Math.min(6, glassH * 0.18);

      [-glassW / 2 + marginX, glassW / 2 - marginX].forEach((mx) => {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, glassH, 0.5),
          opTrimMat,
        );
        bar.position.set(mx, winCenterY, 0.1);
        opGroup.add(bar);
      });

      [-glassH / 2 + marginY, glassH / 2 - marginY].forEach((my) => {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(glassW, 0.6, 0.5),
          opTrimMat,
        );
        bar.position.set(0, winCenterY + my, 0.1);
        opGroup.add(bar);
      });
    }

    // --- I. COTTAGE TWIN CASEMENT WITH DIVIDED LITES ---
    else if (winStyle === "cottage_casement") {
      const fW = 1.4;
      const fD = 2.0;
      const mullionW = 2.0;
      const halfW = (clearW - mullionW) / 2;

      const centerMullion = new THREE.Mesh(
        new THREE.BoxGeometry(mullionW, clearH, fD + 0.4),
        opTrimMat,
      );
      centerMullion.position.set(0, winCenterY, 0);
      opGroup.add(centerMullion);

      [-halfW / 2 - mullionW / 2, halfW / 2 + mullionW / 2].forEach(
        (cx, idx) => {
          const sash = buildSashFrame(halfW, clearH, fW, fD, opTrimMat);
          sash.position.set(cx, jambThick, 0);
          opGroup.add(sash);

          const gW = halfW - fW * 2;
          const gH = clearH - fW * 2;
          const cGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(gW, gH),
            windowGlassMat,
          );
          cGlass.position.set(cx, winCenterY, 0);
          opGroup.add(cGlass);

          const vm = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, gH, 0.4),
            opTrimMat,
          );
          vm.position.set(cx, winCenterY, 0.1);
          opGroup.add(vm);

          [-gH / 4, gH / 4].forEach((hy) => {
            const hm = new THREE.Mesh(
              new THREE.BoxGeometry(gW, 0.6, 0.4),
              opTrimMat,
            );
            hm.position.set(cx, winCenterY + hy, 0.1);
            opGroup.add(hm);
          });

          const handle = new THREE.Mesh(
            new THREE.BoxGeometry(0.8, 1.4, 1.2),
            brassTrimMat,
          );
          handle.position.set(
            cx + (idx === 0 ? gW / 2 : -gW / 2),
            jambThick + fW + 2,
            1.0,
          );
          opGroup.add(handle);
        },
      );
    }

    // --- J. TRIPLE MULLED FARMHOUSE BANK ---
    else if (winStyle === "triple_mulled") {
      const fW = 1.2;
      const fD = 2.0;
      const mullionW = 1.6;
      const bayW = (clearW - mullionW * 2) / 3;

      [-bayW - mullionW, 0, bayW + mullionW].forEach((bx) => {
        const sash = buildSashFrame(bayW, clearH, fW, fD, opTrimMat);
        sash.position.set(bx, jambThick, 0);
        opGroup.add(sash);

        const gW = bayW - fW * 2;
        const gH = clearH - fW * 2;
        const glass = new THREE.Mesh(
          new THREE.PlaneGeometry(gW, gH),
          windowGlassMat,
        );
        glass.position.set(bx, winCenterY, 0);
        opGroup.add(glass);

        const meetingRail = new THREE.Mesh(
          new THREE.BoxGeometry(gW, 1.2, 0.6),
          opTrimMat,
        );
        meetingRail.position.set(bx, winCenterY, 0.1);
        opGroup.add(meetingRail);

        const vm = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, gH, 0.4),
          opTrimMat,
        );
        vm.position.set(bx, winCenterY, 0.1);
        opGroup.add(vm);
      });
    }

    // --- K. HORIZONTAL PASS-THROUGH SLIDER ---
    else if (winStyle === "slider_window") {
      const fW = 1.4;
      const fD = 2.4;

      const frame = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      frame.position.set(0, jambThick, 0);
      opGroup.add(frame);

      const lGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(clearW / 2 - 1.5, clearH - fW * 2),
        windowGlassMat,
      );
      lGlass.position.set(-clearW / 4, winCenterY, -0.4);
      opGroup.add(lGlass);

      const rSash = buildSashFrame(
        clearW / 2,
        clearH - fW * 2,
        fW,
        1.2,
        opTrimMat,
      );
      rSash.position.set(clearW / 4, jambThick + fW, 0.4);
      opGroup.add(rSash);

      const rGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(clearW / 2 - fW * 2, clearH - fW * 4),
        windowGlassMat,
      );
      rGlass.position.set(clearW / 4, winCenterY, 0.4);
      opGroup.add(rGlass);
    }

    // --- L. AWNING HOPPER WINDOW ---
    else if (winStyle === "awning_window") {
      const fW = 1.4;
      const fD = 2.0;
      const sash = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      [-glassW / 3, glassW / 3].forEach((lx) => {
        const lock = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.8, 1.0),
          brassTrimMat,
        );
        lock.position.set(lx, jambThick + fW + 0.6, 0.8);
        opGroup.add(lock);
      });
    }

    // --- M. ROUND BULLSEYE ACCENT WINDOW ---
    else if (winStyle === "round_window") {
      const radius = Math.min(clearW, clearH) / 2;
      const fW = 1.4;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius - fW, radius, 36),
        opTrimMat,
      );
      ring.position.set(0, winCenterY, 0.2);
      opGroup.add(ring);

      const glass = new THREE.Mesh(
        new THREE.CircleGeometry(radius - fW, 36),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      const hBar = new THREE.Mesh(
        new THREE.BoxGeometry((radius - fW) * 2, 0.6, 0.4),
        opTrimMat,
      );
      hBar.position.set(0, winCenterY, 0.1);
      opGroup.add(hBar);

      const vBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, (radius - fW) * 2, 0.4),
        opTrimMat,
      );
      vBar.position.set(0, winCenterY, 0.1);
      opGroup.add(vBar);
    }

    // --- N. COLONIAL 6-LITE GRID (DEFAULT) ---
    else {
      const fW = 1.4;
      const fD = 2.0;

      const sash = buildSashFrame(clearW, clearH, fW, fD, opTrimMat);
      sash.position.set(0, jambThick, 0);
      opGroup.add(sash);

      const glassW = clearW - fW * 2;
      const glassH = clearH - fW * 2;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(glassW, glassH),
        windowGlassMat,
      );
      glass.position.set(0, winCenterY, 0);
      opGroup.add(glass);

      const meetingRail = new THREE.Mesh(
        new THREE.BoxGeometry(glassW, 1.4, 0.8),
        opTrimMat,
      );
      meetingRail.position.set(0, winCenterY, 0.1);
      opGroup.add(meetingRail);

      const vMuntin = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, glassH, 0.5),
        opTrimMat,
      );
      vMuntin.position.set(0, winCenterY, 0.1);
      opGroup.add(vMuntin);

      [-glassH / 4, glassH / 4].forEach((hy) => {
        const hMuntin = new THREE.Mesh(
          new THREE.BoxGeometry(glassW, 0.7, 0.5),
          opTrimMat,
        );
        hMuntin.position.set(0, winCenterY + hy, 0.1);
        opGroup.add(hMuntin);
      });

      const liftMat = brassTrimMat;
      [-clearW / 4, clearW / 4].forEach((lx) => {
        const lift = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.6, 0.6),
          liftMat,
        );
        lift.position.set(lx, jambThick + fW + 0.4, 0.9);
        opGroup.add(lift);
      });
    }
  };

  openings
    .filter((op) => isWallActive(op.wall))
    .forEach((op) => {
      const opOffset =
        typeof op.offset === "number" ? op.offset : (op.offsetInches ?? 0);
      const opW = op.width || op.widthInches || 36;
      const isDoor = op.type !== "window";
      const opH = op.height || op.heightInches || (isDoor ? 84 : 48);
      const elev = isDoor
        ? 0
        : typeof op.elevation === "number"
          ? op.elevation
          : (op.sillHeightInches ?? 36);
      const swingSide = op.swingSide || "inswing";
      const swingDir = op.swingDirection || "right";

      // Dynamic Color Resolution for Door / Window Leaf & Trim
      const isWin = op.type === "window";
      const isDoubleDoor =
        op.type === "double_door" || op.type === "bifold_door";
      const isCrittall =
        isWin &&
        (op.style === "crittall_black" ||
          op.name?.toLowerCase().includes("crittall"));
      // styles resolved above
      const isDoorOpening =
        op.type === "door" || isDoubleDoor || op.type === "sliding_door";
      const doorStyle =
        op.style ||
        (isDoubleDoor
          ? "french"
          : op.name?.toLowerCase().includes("k-brace") ||
              op.name?.toLowerCase().includes("kbrace")
            ? "barn_kbrace"
            : op.name?.toLowerCase().includes("double barn") ||
                op.name?.toLowerCase().includes("biparting")
              ? "double_barn"
              : op.name?.toLowerCase().includes("dutch")
                ? "dutch_door"
                : op.name?.toLowerCase().includes("pantry") ||
                    op.name?.toLowerCase().includes("louver")
                  ? "plantation_pantry"
                  : op.name?.toLowerCase().includes("dentil")
                    ? "craftsman_dentil"
                    : op.name?.toLowerCase().includes("pocket")
                      ? "pocket_door"
                      : op.name?.toLowerCase().includes("prairie")
                        ? "prairie_single"
                        : op.name?.toLowerCase().includes("craftsman") ||
                            op.name?.toLowerCase().includes("3-panel")
                          ? "craftsman_3panel"
                          : op.name?.toLowerCase().includes("farmhouse") ||
                              op.name?.toLowerCase().includes("5-panel")
                            ? "farmhouse_5panel"
                            : op.name?.toLowerCase().includes("2-panel")
                              ? "shaker_2panel"
                              : op.name?.toLowerCase().includes("french")
                                ? "french"
                                : op.name?.toLowerCase().includes("six") ||
                                    op.name?.toLowerCase().includes("colonial")
                                  ? "six_panel"
                                  : op.name?.toLowerCase().includes("slat")
                                    ? "modern_slat"
                                    : op.name
                                          ?.toLowerCase()
                                          .includes("slider") ||
                                        op.name?.toLowerCase().includes("patio")
                                      ? "patio_slider"
                                      : op.name?.toLowerCase().includes("pivot")
                                        ? "glass_pivot"
                                        : op.name
                                              ?.toLowerCase()
                                              .includes("barn")
                                          ? "barn_door"
                                          : op.name
                                                ?.toLowerCase()
                                                .includes("arch")
                                            ? "arch_door"
                                            : "shaker");
      let styleLeafColor = "#FFFFFF";
      let styleFrameColor = "#FFFFFF";
      let leafRoughness = 0.32;
      let leafMetalness = 0.05;
      if (doorStyle === "modern_slat") {
        styleLeafColor = "#C89D66";
        styleFrameColor = "#B48148";
        leafRoughness = 0.58;
      } else if (
        doorStyle === "barn_door" ||
        doorStyle === "barn_kbrace" ||
        doorStyle === "double_barn"
      ) {
        styleLeafColor = "#D4A373";
        styleFrameColor = "#8B5A2B";
        leafRoughness = 0.72;
      } else if (
        doorStyle === "craftsman_3panel" ||
        doorStyle === "craftsman_dentil"
      ) {
        styleLeafColor = "#EDE3D2";
        styleFrameColor = "#8B5A2B";
        leafRoughness = 0.45;
      } else if (doorStyle === "plantation_pantry") {
        styleLeafColor = "#FAF5EE";
        styleFrameColor = "#E2E8F0";
        leafRoughness = 0.38;
      } else if (doorStyle === "glass_pivot") {
        styleLeafColor = "#18181B";
        styleFrameColor = "#18181B";
        leafRoughness = 0.35;
        leafMetalness = 0.85;
      } else if (doorStyle === "patio_slider") {
        styleLeafColor = "#334155";
        styleFrameColor = "#1E293B";
        leafRoughness = 0.35;
        leafMetalness = 0.6;
      } else if (doorStyle === "arch_door") {
        styleLeafColor = "#FAF5EE";
        styleFrameColor = "#C49A6C";
        leafRoughness = 0.45;
      } else if (
        doorStyle === "six_panel" ||
        doorStyle === "dutch_door" ||
        doorStyle === "pocket_door" ||
        doorStyle === "prairie_single" ||
        doorStyle === "farmhouse_5panel" ||
        doorStyle === "shaker_2panel"
      ) {
        styleLeafColor = "#F8FAFC";
        styleFrameColor = "#FFFFFF";
      }
      const defaultColor = isWin
        ? isCrittall
          ? "#1e293b"
          : "#FFFFFF"
        : styleLeafColor;
      const defaultFrame = isWin
        ? isCrittall
          ? "#1e293b"
          : "#FFFFFF"
        : styleFrameColor;
      const resolvedLeafColor =
        op.color && op.color !== "#FFFFFF" && op.color !== "#F5F7FA"
          ? op.color
          : defaultColor;
      const opColor =
        op.color ||
        (isWin
          ? mats.doorsWindows?.windowColor
          : mats.doorsWindows?.doorColor) ||
        resolvedLeafColor;
      const frameColor =
        op.frameColor && op.frameColor !== "#FFFFFF"
          ? op.frameColor
          : isWin
            ? op.frameColor || mats.doorsWindows?.trimColor || defaultFrame
            : mats.doorsWindows?.trimColor || defaultFrame;

      const opTrimMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(frameColor),
        roughness: isCrittall ? 0.35 : 0.28,
        metalness: isCrittall ? 0.8 : 0.04,
      });

      const opLeafMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(opColor),
        roughness: leafRoughness,
        metalness: leafMetalness,
      });
      /* removed */ const _oldObj = {
        color: new THREE.Color(opColor),
        roughness: 0.32,
        metalness: 0.05,
      };

      const opGroup = new THREE.Group();
      opGroup.name = `opening-${op.id}`;

      // Calculate wall placement
      let posX = 0;
      let posZ = 0;
      let rotY = 0;

      if (op.wall === "north") {
        posX = -roomW / 2 + opOffset + opW / 2;
        posZ = -roomL / 2 - 2.75;
        rotY = 0;
      } else if (op.wall === "south") {
        posX = -roomW / 2 + opOffset + opW / 2;
        posZ = roomL / 2 + 2.75;
        rotY = Math.PI;
      } else if (op.wall === "east") {
        posX = roomW / 2 + 2.75;
        posZ = -roomL / 2 + opOffset + opW / 2;
        rotY = -Math.PI / 2;
      } else if (op.wall === "west") {
        posX = -roomW / 2 - 2.75;
        posZ = -roomL / 2 + opOffset + opW / 2;
        rotY = Math.PI / 2;
      }

      opGroup.position.set(posX, elev, posZ);
      opGroup.rotation.y = rotY;

      // Outer Casing / Trim & Jamb Liners spanning full wall thickness (5.5")
      const casingW = 2.5;
      const casingThick = 0.5;
      // Spec windows build their own casing (or none).
      (op.type === "window" && op.windowSpec ? [] : [-2.75 - casingThick / 2, 2.75 + casingThick / 2]).forEach((faceZ) => {
        const trimLeft = new THREE.Mesh(
          new THREE.BoxGeometry(casingW, opH + casingW, casingThick),
          opTrimMat,
        );
        trimLeft.position.set(
          -opW / 2 - casingW / 2 + 0.75,
          (opH + casingW) / 2,
          faceZ,
        );
        opGroup.add(trimLeft);

        const trimRight = new THREE.Mesh(
          new THREE.BoxGeometry(casingW, opH + casingW, casingThick),
          opTrimMat,
        );
        trimRight.position.set(
          opW / 2 + casingW / 2 - 0.75,
          (opH + casingW) / 2,
          faceZ,
        );
        opGroup.add(trimRight);

        const trimHead = new THREE.Mesh(
          new THREE.BoxGeometry(opW + casingW * 2 - 1.5, casingW, casingThick),
          opTrimMat,
        );
        trimHead.position.set(0, opH + casingW / 2, faceZ);
        opGroup.add(trimHead);
      });
      const jambThick = 0.75;
      const jambDepth = 5.5;
      // Seamless Inner Jamb Liner & Face Casing Trim
      const leftJamb = new THREE.Mesh(
        new THREE.BoxGeometry(jambThick, opH, jambDepth),
        opTrimMat,
      );
      leftJamb.position.set(-opW / 2 + jambThick / 2, opH / 2, 0);
      opGroup.add(leftJamb);

      const rightJamb = new THREE.Mesh(
        new THREE.BoxGeometry(jambThick, opH, jambDepth),
        opTrimMat,
      );
      rightJamb.position.set(opW / 2 - jambThick / 2, opH / 2, 0);
      opGroup.add(rightJamb);

      const headerCasing = new THREE.Mesh(
        new THREE.BoxGeometry(opW - jambThick * 2, jambThick, jambDepth),
        opTrimMat,
      );
      headerCasing.position.set(0, opH - jambThick / 2, 0);
      opGroup.add(headerCasing);

      // Detect specific door & window style
      // styles resolved above
      const _unusedDoorStyle =
        op.style ||
        (isDoubleDoor
          ? "french"
          : op.name?.toLowerCase().includes("french")
            ? "french"
            : op.name?.toLowerCase().includes("six")
              ? "six_panel"
              : op.name?.toLowerCase().includes("slat")
                ? "modern_slat"
                : op.name?.toLowerCase().includes("slider") ||
                    op.name?.toLowerCase().includes("patio")
                  ? "patio_slider"
                  : op.name?.toLowerCase().includes("pivot")
                    ? "glass_pivot"
                    : op.name?.toLowerCase().includes("barn")
                      ? "barn_door"
                      : op.name?.toLowerCase().includes("arch")
                        ? "arch_door"
                        : "shaker");

      const winStyle =
        op.style ||
        (op.name?.toLowerCase().includes("casement")
          ? "casement"
          : op.name?.toLowerCase().includes("picture")
            ? "picture_window"
            : op.name?.toLowerCase().includes("crittall")
              ? "crittall_black"
              : op.name?.toLowerCase().includes("transom")
                ? "transom_window"
                : op.name?.toLowerCase().includes("arch")
                  ? "arch_window"
                  : op.name?.toLowerCase().includes("bay") ||
                      op.name?.toLowerCase().includes("greenhouse")
                    ? "bay_window"
                    : "double_hung");

      if (isDoorOpening && op.doorSpec) {
        // AI door with a design spec: leaves, panels, glass, casing and
        // hardware are built from the spec.
        const { group: specDoor } = buildSpecDoor(sanitizeDoorSpec(op.doorSpec), {
          opW,
          opH,
          jambThick,
          swingDir: swingDir === "left" ? "left" : "right",
        });
        opGroup.add(specDoor);
      } else if (isDoorOpening) {
        buildArchitecturalDoor(
          opGroup,
          op,
          opW,
          opH,
          jambThick,
          swingSide,
          swingDir,
          doorStyle,
          isDoubleDoor,
          opLeafMat,
          opTrimMat,
          brassTrimMat,
          windowGlassMat,
        );
      } else if (false && isDoorOpening) {
        // Floor threshold sill
        const thresholdMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.35,
          metalness: 0.6,
        });
        const threshold = new THREE.Mesh(
          new THREE.BoxGeometry(opW, 0.5, 4.5),
          thresholdMat,
        );
        threshold.position.set(0, 0.25, 0);
        opGroup.add(threshold);

        // --- A. FRENCH DIVIDED GLASS DOUBLE DOOR ---
        if (doorStyle === "french" || isDoubleDoor) {
          const leafW = (opW - 1) / 2;
          const leafH = opH - 1;
          const leafThick = 1.75;
          // Inswing opens into room (+Z); Outswing opens outside (-Z)
          const frenchSign = swingSide === "inswing" ? -1 : 1;
          const openAngle = frenchSign * 0.78;

          // Left French Leaf
          const leftPivot = new THREE.Group();
          leftPivot.position.set(-opW / 2, 0, 0);
          const leftLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, leafH, leafThick),
            opLeafMat,
          );
          leftLeaf.position.set(leafW / 2, leafH / 2, 0);
          leftPivot.add(leftLeaf);
          // Glass panel insert
          const lGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(leafW - 5, leafH - 14),
            windowGlassMat,
          );
          lGlass.position.set(leafW / 2, leafH / 2 + 2, 0);
          leftPivot.add(lGlass);
          // Divided lite muntins on BOTH sides
          [-1, 1].forEach((faceSign) => {
            for (let m = 0; m < 3; m++) {
              const my = leafH / 2 - 12 + m * 12;
              const hMuntin = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 5, 0.8, 0.4),
                opTrimMat,
              );
              hMuntin.position.set(leafW / 2, my, faceSign * 0.25);
              leftPivot.add(hMuntin);
            }
            const vMuntinL = new THREE.Mesh(
              new THREE.BoxGeometry(0.8, leafH - 14, 0.4),
              opTrimMat,
            );
            vMuntinL.position.set(leafW / 2, leafH / 2 + 2, faceSign * 0.25);
            leftPivot.add(vMuntinL);
            // Brass levers on both inside and outside
            const leftLever = new THREE.Mesh(
              new THREE.CylinderGeometry(0.3, 0.3, 3.5),
              brassTrimMat,
            );
            leftLever.rotation.z = Math.PI / 2;
            leftLever.position.set(
              leafW - 2.5,
              36,
              faceSign * (leafThick / 2 + 1.0),
            );
            leftPivot.add(leftLever);
          });

          leftPivot.rotation.y = openAngle;
          opGroup.add(leftPivot);

          // Right French Leaf
          const rightPivot = new THREE.Group();
          rightPivot.position.set(opW / 2, 0, 0);
          const rightLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, leafH, leafThick),
            opLeafMat,
          );
          rightLeaf.position.set(-leafW / 2, leafH / 2, 0);
          rightPivot.add(rightLeaf);
          const rGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(leafW - 5, leafH - 14),
            windowGlassMat,
          );
          rGlass.position.set(-leafW / 2, leafH / 2 + 2, 0);
          rightPivot.add(rGlass);
          [-1, 1].forEach((faceSign) => {
            for (let m = 0; m < 3; m++) {
              const my = leafH / 2 - 12 + m * 12;
              const hMuntin = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 5, 0.8, 0.4),
                opTrimMat,
              );
              hMuntin.position.set(-leafW / 2, my, faceSign * 0.25);
              rightPivot.add(hMuntin);
            }
            const vMuntinR = new THREE.Mesh(
              new THREE.BoxGeometry(0.8, leafH - 14, 0.4),
              opTrimMat,
            );
            vMuntinR.position.set(-leafW / 2, leafH / 2 + 2, faceSign * 0.25);
            rightPivot.add(vMuntinR);
            const rightLever = new THREE.Mesh(
              new THREE.CylinderGeometry(0.3, 0.3, 3.5),
              brassTrimMat,
            );
            rightLever.rotation.z = -Math.PI / 2;
            rightLever.position.set(
              -leafW + 2.5,
              36,
              faceSign * (leafThick / 2 + 1.0),
            );
            rightPivot.add(rightLever);
          });

          rightPivot.rotation.y = -openAngle;
          opGroup.add(rightPivot);
        }

        // --- B. PANORAMIC SLIDING PATIO GLASS DOOR ---
        else if (doorStyle === "patio_slider") {
          const panelW = opW / 2;
          const panelH = opH - 1;
          // Fixed rear glass panel
          const fixedFrame = new THREE.Mesh(
            new THREE.BoxGeometry(panelW, panelH, 1.2),
            opTrimMat,
          );
          fixedFrame.position.set(-opW / 4, panelH / 2, -0.6);
          opGroup.add(fixedFrame);
          const fixedGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(panelW - 3, panelH - 4),
            windowGlassMat,
          );
          fixedGlass.position.set(-opW / 4, panelH / 2, -0.6);
          opGroup.add(fixedGlass);

          // Sliding front glass leaf (open halfway)
          const slideOffset = Math.min(18, opW * 0.28);
          const slideFrame = new THREE.Mesh(
            new THREE.BoxGeometry(panelW, panelH, 1.2),
            opTrimMat,
          );
          slideFrame.position.set(opW / 4 - slideOffset, panelH / 2, 0.6);
          opGroup.add(slideFrame);
          const slideGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(panelW - 3, panelH - 4),
            windowGlassMat,
          );
          slideGlass.position.set(opW / 4 - slideOffset, panelH / 2, 0.6);
          opGroup.add(slideGlass);
          // Dual-sided pull bars
          [-1, 1].forEach((faceSign) => {
            const barPull = new THREE.Mesh(
              new THREE.BoxGeometry(0.8, 14, 0.8),
              opTrimMat,
            );
            barPull.position.set(
              opW / 4 - slideOffset - panelW / 2 + 2.5,
              38,
              faceSign * 1.4,
            );
            opGroup.add(barPull);
          });
        }

        // --- C. RUSTIC BARN SLIDING DOOR WITH TOP TRACK ---
        else if (doorStyle === "barn_door") {
          const leafW = opW + 4;
          const leafH = opH + 2;
          // Top black iron track bar
          const track = new THREE.Mesh(
            new THREE.CylinderGeometry(0.5, 0.5, opW * 1.8, 12),
            new THREE.MeshStandardMaterial({
              color: 0x1e293b,
              metalness: 0.85,
              roughness: 0.3,
            }),
          );
          track.rotation.z = Math.PI / 2;
          track.position.set(0, opH + 3.5, 2.2);
          opGroup.add(track);

          // Twin hanger wheels
          [-leafW * 0.3, leafW * 0.3].forEach((wx) => {
            const wheel = new THREE.Mesh(
              new THREE.CylinderGeometry(1.2, 1.2, 0.4, 16),
              new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                metalness: 0.9,
              }),
            );
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(wx, opH + 3.6, 2.2);
            opGroup.add(wheel);
            const strap = new THREE.Mesh(
              new THREE.BoxGeometry(0.9, 7.5, 0.4),
              new THREE.MeshStandardMaterial({ color: 0x1e293b }),
            );
            strap.position.set(wx, opH + 0.5, 2.4);
            opGroup.add(strap);
          });

          // Slid open timber leaf
          const barnShiftX = (swingDir === "left" ? -1 : 1) * (opW * 0.32);
          const barnLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, leafH, 1.8),
            opLeafMat,
          );
          barnLeaf.position.set(barnShiftX, leafH / 2, 2.2);
          opGroup.add(barnLeaf);

          // Z-brace battens
          const topBat = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, 3.5, 0.4),
            opTrimMat,
          );
          topBat.position.set(barnShiftX, leafH - 2, 3.2);
          opGroup.add(topBat);
          const botBat = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, 3.5, 0.4),
            opTrimMat,
          );
          botBat.position.set(barnShiftX, 2, 3.2);
          opGroup.add(botBat);
          const midBat = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, 3.5, 0.4),
            opTrimMat,
          );
          midBat.position.set(barnShiftX, leafH / 2, 3.2);
          const diagLen = Math.sqrt(
            Math.pow(leafW - 4, 2) + Math.pow(leafH * 0.46, 2),
          );
          const diagAngle = Math.atan2(leafH * 0.46, leafW - 4);
          const diagBat = new THREE.Mesh(
            new THREE.BoxGeometry(diagLen, 3.2, 0.4),
            opTrimMat,
          );
          diagBat.rotation.z = (swingDir === "left" ? 1 : -1) * diagAngle;
          diagBat.position.set(barnShiftX, leafH * 0.73, 3.2);
          opGroup.add(diagBat);
          opGroup.add(midBat);
          // Flush pull handle
          const flushPull = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 8, 0.3),
            new THREE.MeshStandardMaterial({ color: 0x0f172a }),
          );
          flushPull.position.set(
            barnShiftX +
              (swingDir === "left" ? leafW / 2 - 3.5 : -leafW / 2 + 3.5),
            38,
            3.2,
          );
          opGroup.add(flushPull);
        }

        // --- D. ARCHITECTURAL HINGED DOORS (Pivot, Slat, 6-Panel, Arched, Shaker) ---
        else {
          const leafW = opW - 0.75;
          const leafH = opH - 0.75;
          const leafThick = 2.0;

          const isLeftHinged = swingDir === "left";
          const isPivot = doorStyle === "glass_pivot";
          const pivotOffset = isPivot ? (isLeftHinged ? 6 : -6) : 0;
          const hingeX =
            (isLeftHinged ? -opW / 2 + 0.5 : opW / 2 - 0.5) + pivotOffset;

          // In Three.js: Left hinge (leaf at +X) requires negative angle to swing into room (+Z)
          // Right hinge (leaf at -X) requires positive angle to swing into room (+Z)
          const openMag = isPivot ? 0.95 : 0.88;
          let swingAngle = 0;
          if (swingSide === "inswing") {
            swingAngle = isLeftHinged ? -openMag : openMag;
          } else {
            swingAngle = isLeftHinged ? openMag : -openMag;
          }

          const doorPivot = new THREE.Group();
          doorPivot.position.set(hingeX, 0, 0);

          // Three authentic brass hinges along the jamb
          const hingeMat = new THREE.MeshStandardMaterial({
            color: 0xb45309,
            metalness: 0.85,
            roughness: 0.28,
          });
          [10, leafH / 2, leafH - 10].forEach((hy) => {
            const hinge = new THREE.Mesh(
              new THREE.CylinderGeometry(0.35, 0.35, 2.8, 12),
              hingeMat,
            );
            hinge.position.set(0, hy, 0);
            doorPivot.add(hinge);
          });

          const leafMesh = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, leafH, leafThick),
            opLeafMat,
          );
          const leafPosX =
            (isLeftHinged ? leafW / 2 : -leafW / 2) - pivotOffset;
          leafMesh.position.set(leafPosX, leafH / 2, 0);
          doorPivot.add(leafMesh);

          // --- Style Specific Details on the Leaf (DUAL-SIDED FOR INTERIOR & EXTERIOR VISIBILITY) ---
          if (doorStyle === "glass_pivot") {
            // Luxury full-height tempered glass insert with black steel border
            const pGlass = new THREE.Mesh(
              new THREE.PlaneGeometry(leafW - 6, leafH - 8),
              windowGlassMat,
            );
            pGlass.position.set(leafPosX, leafH / 2, 0);
            doorPivot.add(pGlass);
            // 48" round vertical pull bar on BOTH sides
            const barX =
              leafPosX + (isLeftHinged ? leafW / 2 - 3.5 : -leafW / 2 + 3.5);
            [-1, 1].forEach((faceSign) => {
              const tallBar = new THREE.Mesh(
                new THREE.CylinderGeometry(0.4, 0.4, 48),
                new THREE.MeshStandardMaterial({
                  color: 0x18181b,
                  metalness: 0.85,
                  roughness: 0.35,
                }),
              );
              tallBar.position.set(barX, 42, faceSign * (leafThick / 2 + 1.2));
              doorPivot.add(tallBar);
            });
          } else if (doorStyle === "modern_slat") {
            // Horizontal architectural slats with shadow relief on BOTH sides
            const numSlats = 8;
            const slatH = (leafH - 12) / numSlats - 1.2;
            [-1, 1].forEach((faceSign) => {
              for (let s = 0; s < numSlats; s++) {
                const sy = 6 + s * (slatH + 1.2) + slatH / 2;
                const slat = new THREE.Mesh(
                  new THREE.BoxGeometry(leafW - 1, slatH, 0.4),
                  opLeafMat,
                );
                slat.position.set(
                  leafPosX,
                  sy,
                  faceSign * (leafThick / 2 + 0.25),
                );
                doorPivot.add(slat);
              }
              // Tall architectural square pull bar
              const barX =
                leafPosX + (isLeftHinged ? leafW / 2 - 3.5 : -leafW / 2 + 3.5);
              const barMesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.8, 36, 0.8),
                new THREE.MeshStandardMaterial({
                  color: 0x1e293b,
                  metalness: 0.8,
                }),
              );
              barMesh.position.set(barX, 42, faceSign * (leafThick / 2 + 1.2));
              doorPivot.add(barMesh);
            });
          } else if (doorStyle === "six_panel") {
            // 6 Traditional Georgian Raised Bevel Panels on BOTH sides
            const pW = (leafW - 7) / 2;
            const panelH1 = 12; // top
            const panelH2 = 30; // mid
            const panelH3 = 18; // bottom
            [-1, 1].forEach((faceSign) => {
              [-pW / 2 - 1, pW / 2 + 1].forEach((px) => {
                const p1 = new THREE.Mesh(
                  new THREE.BoxGeometry(pW, panelH1, 0.35),
                  opTrimMat,
                );
                p1.position.set(
                  leafPosX + px,
                  leafH - 8 - panelH1 / 2,
                  faceSign * (leafThick / 2 + 0.18),
                );
                doorPivot.add(p1);
                const p2 = new THREE.Mesh(
                  new THREE.BoxGeometry(pW, panelH2, 0.35),
                  opTrimMat,
                );
                p2.position.set(
                  leafPosX + px,
                  leafH - 24 - panelH2 / 2,
                  faceSign * (leafThick / 2 + 0.18),
                );
                doorPivot.add(p2);
                const p3 = new THREE.Mesh(
                  new THREE.BoxGeometry(pW, panelH3, 0.35),
                  opTrimMat,
                );
                p3.position.set(
                  leafPosX + px,
                  6 + panelH3 / 2,
                  faceSign * (leafThick / 2 + 0.18),
                );
                doorPivot.add(p3);
              });
              // Satin brass door lever on both sides
              const handleX =
                leafPosX + (isLeftHinged ? leafW / 2 - 3.5 : -leafW / 2 + 3.5);
              const lever = new THREE.Mesh(
                new THREE.CylinderGeometry(0.35, 0.35, 4.2),
                brassTrimMat,
              );
              lever.rotation.z = Math.PI / 2;
              lever.position.set(
                handleX + (isLeftHinged ? -1.8 : 1.8),
                36,
                faceSign * (leafThick / 2 + 1.2),
              );
              doorPivot.add(lever);
            });
          } else if (doorStyle === "arch_door") {
            // Curved arch panels on BOTH sides
            [-1, 1].forEach((faceSign) => {
              const archPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 6, leafH * 0.45, 0.4),
                opTrimMat,
              );
              archPanel.position.set(
                leafPosX,
                leafH - leafH * 0.25 - 4,
                faceSign * (leafThick / 2 + 0.2),
              );
              doorPivot.add(archPanel);
              const lowerPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 6, leafH * 0.35, 0.4),
                opTrimMat,
              );
              lowerPanel.position.set(
                leafPosX,
                leafH * 0.22,
                faceSign * (leafThick / 2 + 0.2),
              );
              doorPivot.add(lowerPanel);
              // Wrought iron ring handle on both sides
              const handleX =
                leafPosX + (isLeftHinged ? leafW / 2 - 3.5 : -leafW / 2 + 3.5);
              const ring = new THREE.Mesh(
                new THREE.TorusGeometry(1.6, 0.3, 12, 24),
                new THREE.MeshStandardMaterial({
                  color: 0x1e293b,
                  metalness: 0.85,
                }),
              );
              ring.position.set(handleX, 36, faceSign * (leafThick / 2 + 1.0));
              doorPivot.add(ring);
            });
          } else {
            // Classic Shaker Recessed Panel (Dual-sided for authentic interior & exterior views)
            [-1, 1].forEach((faceSign) => {
              const upperPanelH = leafH * 0.48;
              const lowerPanelH = leafH * 0.32;
              const topPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 7, upperPanelH, 0.3),
                opTrimMat,
              );
              topPanel.position.set(
                leafPosX,
                leafH - 5 - upperPanelH / 2,
                faceSign * (leafThick / 2 + 0.15),
              );
              doorPivot.add(topPanel);
              const recessedPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 7, lowerPanelH, 0.3),
                opTrimMat,
              );
              recessedPanel.position.set(
                leafPosX,
                5 + lowerPanelH / 2,
                faceSign * (leafThick / 2 + 0.15),
              );
              doorPivot.add(recessedPanel);
            });
            // Satin brass lever handles on BOTH sides with escutcheon rosette
            const handleX =
              leafPosX + (isLeftHinged ? leafW / 2 - 3.5 : -leafW / 2 + 3.5);
            [-1, 1].forEach((faceSign) => {
              const rosette = new THREE.Mesh(
                new THREE.CylinderGeometry(0.9, 0.9, 0.25, 16),
                brassTrimMat,
              );
              rosette.rotation.x = Math.PI / 2;
              rosette.position.set(
                handleX,
                36,
                faceSign * (leafThick / 2 + 0.12),
              );
              doorPivot.add(rosette);

              const lever = new THREE.Mesh(
                new THREE.CylinderGeometry(0.35, 0.35, 4.2),
                brassTrimMat,
              );
              lever.rotation.z = Math.PI / 2;
              lever.position.set(
                handleX + (isLeftHinged ? -1.8 : 1.8),
                36,
                faceSign * (leafThick / 2 + 1.2),
              );
              doorPivot.add(lever);
            });
          }

          doorPivot.rotation.y = swingAngle;
          opGroup.add(doorPivot);
        }
      }

      // =================================================================
      // 2. STYLISH ARCHITECTURAL WINDOW MODELS IN 3D
      // =================================================================
      else if (op.type === "window" && op.windowSpec) {
        // AI window with a design spec: frame, sashes, grilles, head,
        // casing and stool are built from the spec. No painted vista card:
        // the glass shows the real scene from inside and outside alike.
        const { group: specWin } = buildSpecWindow(sanitizeWindowSpec(op.windowSpec), {
          opW,
          opH,
          jambThick,
        });
        opGroup.add(specWin);
      } else if (op.type === "window") {
        buildArchitecturalWindow(
          opGroup,
          op,
          opW,
          opH,
          jambThick,
          winStyle,
          opTrimMat,
          brassTrimMat,
          windowGlassMat,
          outdoorVistaMat,
        );
      } else if (false && op.type === "window") {
        const casingThick = 1.4;
        const casingDepth = 2.0;
        // 1. Photorealistic Scenic Outdoor Vista Backdrop behind every window opening
        const vistaW = opW + 24;
        const vistaH = opH + 20;
        const vistaMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(vistaW, vistaH),
          outdoorVistaMat,
        );
        vistaMesh.position.set(0, opH / 2, -3.8); // 1" behind the 5.5" exterior wall face
        vistaMesh.name = `window-vista-${op.id}`;
        opGroup.add(vistaMesh);

        // --- A. INDUSTRIAL CRITTALL MULTI-PANE BLACK STEEL WINDOW ---
        if (winStyle === "crittall_black") {
          const blackMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            metalness: 0.85,
            roughness: 0.32,
          });

          const fThick = 1.2;
          const fDepth = 2.2;
          // Perimeter slender black steel sash frame (leaving center 100% open for glass!)
          const topFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            blackMat,
          );
          topFrame.position.set(0, opH - fThick / 2, 0);
          opGroup.add(topFrame);

          const botFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            blackMat,
          );
          botFrame.position.set(0, fThick / 2, 0);
          opGroup.add(botFrame);

          const leftFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            blackMat,
          );
          leftFrame.position.set(-opW / 2 + fThick / 2, opH / 2, 0);
          opGroup.add(leftFrame);

          const rightFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            blackMat,
          );
          rightFrame.position.set(opW / 2 - fThick / 2, opH / 2, 0);
          opGroup.add(rightFrame);

          // Crystal-clear transparent multi-pane glass
          const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - fThick * 2, opH - fThick * 2),
            windowGlassMat,
          );
          glass.position.set(0, opH / 2, 0);
          opGroup.add(glass);

          // Divided Lite Grid (Authentic Industrial Crittall Muntin Bars)
          // Vertical muntins (dividing into 3 columns)
          [-opW / 6, opW / 6].forEach((vx) => {
            const vBar = new THREE.Mesh(
              new THREE.BoxGeometry(0.75, opH - fThick * 2, 1.2),
              blackMat,
            );
            vBar.position.set(vx, opH / 2, 0);
            opGroup.add(vBar);
          });

          // Horizontal muntin (dividing into rows)
          if (opH >= 44) {
            [-opH * 0.18, opH * 0.18].forEach((hy) => {
              const hBar = new THREE.Mesh(
                new THREE.BoxGeometry(opW - fThick * 2, 0.75, 1.2),
                blackMat,
              );
              hBar.position.set(0, opH / 2 + hy, 0);
              opGroup.add(hBar);
            });
          } else {
            const hBar = new THREE.Mesh(
              new THREE.BoxGeometry(opW - fThick * 2, 0.75, 1.2),
              blackMat,
            );
            hBar.position.set(0, opH / 2, 0);
            opGroup.add(hBar);
          }

          // Interior & Exterior Architectural Sill
          const crittallSill = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2 + 2, 1.6, 4.4),
            blackMat,
          );
          crittallSill.position.set(0, -0.8, 1.0);
          opGroup.add(crittallSill);
        }

        // --- B. EXPANSIVE PANORAMIC PICTURE WINDOW (UNBROKEN VIEW) ---
        else if (winStyle === "picture_window") {
          const fThick = 1.4;
          const fDepth = 2.4;
          // Perimeter sash frame in trim color (leaving center 100% open!)
          const topFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          topFrame.position.set(0, opH - fThick / 2, 0);
          opGroup.add(topFrame);

          const botFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          botFrame.position.set(0, fThick / 2, 0);
          opGroup.add(botFrame);

          const leftFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            opTrimMat,
          );
          leftFrame.position.set(-opW / 2 + fThick / 2, opH / 2, 0);
          opGroup.add(leftFrame);

          const rightFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            opTrimMat,
          );
          rightFrame.position.set(opW / 2 - fThick / 2, opH / 2, 0);
          opGroup.add(rightFrame);

          // Unbroken, crystal-clear transparent picture glass revealing scenic outside vista
          const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - fThick * 2, opH - fThick * 2),
            windowGlassMat,
          );
          glass.position.set(0, opH / 2, 0);
          opGroup.add(glass);

          // Deep architectural interior sill
          const sill = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2 + 2, 1.6, 4.4),
            opTrimMat,
          );
          sill.position.set(0, -0.8, 1.1);
          opGroup.add(sill);
        }

        // --- C. TRANSOM HEADER WINDOW WITH UPPER CLERESTORY ---
        else if (winStyle === "transom_window") {
          const fThick = 1.4;
          const fDepth = 2.2;
          const transomH = Math.min(14, opH * 0.26);
          const lowerH = opH - transomH - 2;

          // Perimeter frame
          const topFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          topFrame.position.set(0, opH - fThick / 2, 0);
          opGroup.add(topFrame);

          const botFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          botFrame.position.set(0, fThick / 2, 0);
          opGroup.add(botFrame);

          // Lower main glass
          const lGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - fThick * 2, lowerH - fThick),
            windowGlassMat,
          );
          lGlass.position.set(0, lowerH / 2, 0);
          opGroup.add(lGlass);

          // Horizontal transom crossbar
          const tBar = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2, 2.2, casingDepth),
            opTrimMat,
          );
          tBar.position.set(0, lowerH + 1.1, 0);
          opGroup.add(tBar);

          // Upper clerestory glass
          const uGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - fThick * 2, transomH - fThick),
            windowGlassMat,
          );
          uGlass.position.set(0, lowerH + 2.2 + (transomH - fThick) / 2, 0);
          opGroup.add(uGlass);

          // Transom vertical dividers
          [-opW / 6, opW / 6].forEach((tx) => {
            const tMull = new THREE.Mesh(
              new THREE.BoxGeometry(0.8, transomH - 2, 0.6),
              opTrimMat,
            );
            tMull.position.set(tx, lowerH + 2.2 + (transomH - 2) / 2, 0.3);
            opGroup.add(tMull);
          });

          const sill = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2 + 4, 1.8, 4.5),
            opTrimMat,
          );
          sill.position.set(0, -0.9, 1.2);
          opGroup.add(sill);
        }

        // --- D. NEOCLASSICAL PALLADIAN ARCHED WINDOW ---
        else if (winStyle === "arch_window") {
          const archRadius = opW / 2;
          const archCrownH = Math.min(16, archRadius);
          const rectH = opH - archCrownH;

          // Lower glass
          const lGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - 2, rectH - 2),
            windowGlassMat,
          );
          lGlass.position.set(0, rectH / 2, 0);
          opGroup.add(lGlass);

          // Upper semi-circle glass
          const archGlass = new THREE.Mesh(
            new THREE.CircleGeometry(archRadius - 1.2, 24, 0, Math.PI),
            windowGlassMat,
          );
          archGlass.position.set(0, rectH, 0);
          opGroup.add(archGlass);

          // Arched muntin spokes
          for (let a = 1; a < 4; a++) {
            const angle = (a * Math.PI) / 4;
            const spoke = new THREE.Mesh(
              new THREE.CylinderGeometry(0.35, 0.35, archRadius - 2),
              opTrimMat,
            );
            spoke.position.set(
              (Math.cos(angle) * (archRadius - 2)) / 2,
              rectH + (Math.sin(angle) * (archRadius - 2)) / 2,
              0.3,
            );
            spoke.rotation.z = angle - Math.PI / 2;
            opGroup.add(spoke);
          }

          const sill = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2 + 4, 1.8, 4.5),
            opTrimMat,
          );
          sill.position.set(0, -0.9, 1.2);
          opGroup.add(sill);
        }

        // --- E. GREENHOUSE BAY DISPLAY LEDGE WINDOW ---
        else if (winStyle === "bay_window") {
          const bayDepth = 6;
          // Deep interior greenhouse display shelf for potted plants/herbs
          const displayShelf = new THREE.Mesh(
            new THREE.BoxGeometry(opW + 4, 2.2, bayDepth + 4),
            opTrimMat,
          );
          displayShelf.position.set(0, -1.1, (bayDepth + 4) / 2 - 1.5);
          opGroup.add(displayShelf);

          // Side return glass panels
          [-opW / 2 + 0.5, opW / 2 - 0.5].forEach((sx) => {
            const sideGlass = new THREE.Mesh(
              new THREE.PlaneGeometry(bayDepth, opH - 3),
              windowGlassMat,
            );
            sideGlass.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
            sideGlass.position.set(sx, opH / 2, bayDepth / 2);
            opGroup.add(sideGlass);
          });

          // Projected front glass
          const fGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - 2, opH - 3),
            windowGlassMat,
          );
          fGlass.position.set(0, opH / 2, bayDepth);
          opGroup.add(fGlass);

          const bayMull = new THREE.Mesh(
            new THREE.BoxGeometry(opW - 2, 1.0, 0.8),
            opTrimMat,
          );
          bayMull.position.set(0, opH / 2, bayDepth);
          opGroup.add(bayMull);
        }

        // --- F. MINIMALIST CASEMENT WINDOW ---
        else if (winStyle === "casement") {
          const fThick = 1.4;
          const fDepth = 2.2;
          // Perimeter frame
          const topFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          topFrame.position.set(0, opH - fThick / 2, 0);
          opGroup.add(topFrame);

          const botFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          botFrame.position.set(0, fThick / 2, 0);
          opGroup.add(botFrame);

          const leftFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            opTrimMat,
          );
          leftFrame.position.set(-opW / 2 + fThick / 2, opH / 2, 0);
          opGroup.add(leftFrame);

          const rightFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            opTrimMat,
          );
          rightFrame.position.set(opW / 2 - fThick / 2, opH / 2, 0);
          opGroup.add(rightFrame);

          const sill = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2 + 2, 1.4, 3.8),
            opTrimMat,
          );
          sill.position.set(0, -0.7, 0.9);
          opGroup.add(sill);

          const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - fThick * 2, opH - fThick * 2),
            windowGlassMat,
          );
          glass.position.set(0, opH / 2, 0);
          opGroup.add(glass);

          // Slim side crank handle
          const crank = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 3.2, 1.2),
            brassTrimMat,
          );
          crank.position.set(opW / 2 - 2, 8, 0.9);
          opGroup.add(crank);
        }

        // --- G. COLONIAL 6-LITE GRID DOUBLE HUNG (DEFAULT) ---
        else {
          const fThick = 1.4;
          const fDepth = 2.2;
          // Perimeter frame
          const topFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          topFrame.position.set(0, opH - fThick / 2, 0);
          opGroup.add(topFrame);

          const botFrame = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, fDepth),
            opTrimMat,
          );
          botFrame.position.set(0, fThick / 2, 0);
          opGroup.add(botFrame);

          const leftFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            opTrimMat,
          );
          leftFrame.position.set(-opW / 2 + fThick / 2, opH / 2, 0);
          opGroup.add(leftFrame);

          const rightFrame = new THREE.Mesh(
            new THREE.BoxGeometry(fThick, opH - fThick * 2, fDepth),
            opTrimMat,
          );
          rightFrame.position.set(opW / 2 - fThick / 2, opH / 2, 0);
          opGroup.add(rightFrame);

          const sill = new THREE.Mesh(
            new THREE.BoxGeometry(opW + casingThick * 2 + 4, 1.8, 4.5),
            opTrimMat,
          );
          sill.position.set(0, -0.9, 1.2);
          opGroup.add(sill);

          const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(opW - fThick * 2, opH - fThick * 2),
            windowGlassMat,
          );
          glass.position.set(0, opH / 2, 0);
          opGroup.add(glass);

          // Center meeting rail + vertical dividers
          const mullionH = new THREE.Mesh(
            new THREE.BoxGeometry(opW - fThick * 2, 1.5, 0.9),
            opTrimMat,
          );
          mullionH.position.set(0, opH / 2, 0.2);
          opGroup.add(mullionH);

          [-opW / 6, opW / 6].forEach((mx) => {
            const mullionV = new THREE.Mesh(
              new THREE.BoxGeometry(1.0, opH - fThick * 2, 0.8),
              opTrimMat,
            );
            mullionV.position.set(mx, opH / 2, 0.2);
            opGroup.add(mullionV);
          });
        }
      }

      opGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.userData.openingId = op.id;
        }
      });

      if (op.wall === "south") {
        southWallGroup.add(opGroup);
      } else if (op.wall === "north") {
        northWallGroup.add(opGroup);
      } else if (op.wall === "west") {
        westWallGroup.add(opGroup);
      } else if (op.wall === "east") {
        eastWallGroup.add(opGroup);
      } else {
        roomGroup.add(opGroup);
      }
    });
}

// =====================================================================
// OBJECT SYNC
// =====================================================================
function syncObjects(
  objectsGroup: THREE.Group,
  scene: THREE.Scene,
  objects: DesignObject[],
  dims: RoomDimensions,
  materials: MaterialPalette,
  selectedObjectId: string | null,
  meshMap: Map<string, { group: THREE.Group; hash: string }>,
  selectBoxRef: React.MutableRefObject<THREE.BoxHelper | null>,
  mats: any,
  isViewMode: boolean = false,
  selectedOpeningId: string | null = null,
  selectedSurface: "wall" | "floor" | "ceiling" | null = null,
  roomGroup?: THREE.Group | null,
  clickedWall?: "north" | "south" | "east" | "west" | null,
  uploadedCountertopTexture?: THREE.Texture | null,
) {
  const roomW = dims.widthInches;
  const roomL = dims.lengthInches;
  const offsetX = -roomW / 2;
  const offsetZ = -roomL / 2;

  const activeIds = new Set(objects.map((o) => o.id));

  for (const [id, entry] of meshMap.entries()) {
    if (!activeIds.has(id)) {
      objectsGroup.remove(entry.group);
      disposeGeometries(entry.group);
      meshMap.delete(id);
    }
  }

  objects.forEach((obj) => {
    const cid = obj.catalogId || "";
    const isSinkObj =
      (obj.category === "sink_faucet" ||
        cid.includes("sink") ||
        obj.name?.toLowerCase().includes("sink")) &&
      obj.category !== "vanity" &&
      !cid.includes("vanity") &&
      !(obj as any).renderType?.startsWith("vanity_");
    const objW = obj.dimensions.width;
    const objH =
      isSinkObj && obj.dimensions.height < 25 ? 34.5 : obj.dimensions.height;
    const objD =
      isSinkObj && obj.dimensions.depth < 22 ? 24 : obj.dimensions.depth;
    const isHood = isChimneyItem(obj);

    const isWallActive = (wall: "north" | "south" | "east" | "west") =>
      dims.activeWalls
        ? Boolean(dims.activeWalls[wall])
        : dims.layoutType !== "empty";
    const hasAnyWall =
      isWallActive("north") ||
      isWallActive("south") ||
      isWallActive("east") ||
      isWallActive("west");

    const objRotation = obj.rotation || 0;
    const isRot = objRotation === 90 || objRotation === 270;
    const effW = isRot ? objD : objW;
    const effD = isRot ? objW : objD;

    const hasWalls = dims.activeWalls
      ? Object.values(dims.activeWalls).some(Boolean)
      : false;
    const maxObjX = Math.max(0, roomW - effW);
    const maxObjZ = Math.max(0, roomL - effD);
    const finalX = obj.position.x;
    const finalZ = obj.position.z;
    const renderX = finalX;
    const renderZ = finalZ;

    const posX = offsetX + renderX + effW / 2;
    const posZ = offsetZ + renderZ + effD / 2;

    let bottomY = 0;
    let effectiveH = objH;

    const parametricPlacement = obj.parametricSpec
      ? placementForKind(sanitizeObjectSpec(obj.parametricSpec).kind)
      : null;

    if (parametricPlacement === "ceiling" || parametricPlacement === "wall") {
      // Pendants and wall pieces keep the elevation they were placed at; they
      // never stack onto furniture below them.
      bottomY =
        typeof obj.position.y === "number" && obj.position.y > 0
          ? obj.position.y
          : parametricPlacement === "ceiling"
            ? Math.max(0, (dims.heightInches || 108) - objH)
            : 50;
    } else if (obj.parametricSpec?.kind === "rug") {
      bottomY = 0.05;
    } else if (isHood) {
      // Range hood properly mounts on the wall above the cooktop reaching the ceiling
      bottomY =
        typeof obj.position.y === "number" && obj.position.y > 20
          ? obj.position.y
          : 66;
      const ceilingH = dims.heightInches || 108;
      effectiveH = hasWalls
        ? Math.max(30, ceilingH - bottomY)
        : Math.max(30, objH);
    } else if (
      (obj.category as any) === "wall" ||
      cid.includes("wall-solid") ||
      cid.includes("wall-half") ||
      cid.includes("island-wall") ||
      cid.includes("bumpout")
    ) {
      // Room perimeter / partition walls stay grounded on the floor
      bottomY = 0;
      effectiveH = objH;
    } else if (
      isWallDecorItem(obj) ||
      cid.includes("art") ||
      cid.includes("shelf") ||
      cid.includes("mirror")
    ) {
      bottomY =
        typeof obj.position.y === "number" && obj.position.y > 0
          ? obj.position.y
          : 50;
    } else if (isWallCabinetItem(obj)) {
      bottomY =
        typeof obj.position.y === "number" && obj.position.y >= 54
          ? obj.position.y
          : 54;
    } else if (
      isCountertopItem(obj) ||
      (obj as any).renderType === "decor_vase" ||
      (obj as any).renderType === "decor_fruit_bowl" ||
      (obj as any).renderType === "decor_board" ||
      (obj as any).renderType === "decor_candles" ||
      (obj as any).renderType === "decor_herbs" ||
      (obj as any).renderType === "decor_cookware" ||
      (obj as any).renderType === "decor_spice_carousel" ||
      cid.includes("flower") ||
      cid.includes("vase") ||
      cid.includes("fruit") ||
      cid.includes("bowl") ||
      cid.includes("board") ||
      cid.includes("candle") ||
      cid.includes("herb") ||
      cid.includes("cookware") ||
      cid.includes("spice") ||
      cid.includes("micro") ||
      (obj as any).renderType === "appliance_microwave" ||
      (Boolean(obj.name) && obj.name.toLowerCase().includes("microwave"))
    ) {
      const otherObjects = objects.filter((o) => o.id !== obj.id);
      const autoStackY = calculateStackedElevation(
        obj,
        finalX,
        finalZ,
        otherObjects,
      );
      if (autoStackY > 0) {
        bottomY = autoStackY;
      } else if (isTabletopItem(obj as any)) {
        // Gravity: tabletop decor with no surface beneath rests on the floor,
        // never at a stale elevation in mid-air.
        bottomY = 0.04;
      } else if (typeof obj.position.y === "number" && obj.position.y > 0) {
        bottomY = obj.position.y;
      } else {
        bottomY = 0.04;
      }
    } else {
      // Floor items (base cabinets, vanities, appliances, ovens, ranges, islands, tables, etc.)
      const otherObjects = objects.filter((o) => o.id !== obj.id);
      const autoStackY = calculateStackedElevation(
        { ...obj, rotation: objRotation },
        finalX,
        finalZ,
        otherObjects,
      );
      if (autoStackY > 0) {
        bottomY = autoStackY;
      } else if (typeof obj.position.y === "number" && obj.position.y > 0) {
        bottomY = obj.position.y;
      } else {
        bottomY = 0.04;
      }
    }
    // Ensure floor-grounded objects sit cleanly at 0.04" (1mm) above floor level (y=0.0)
    // to guarantee zero coplanar depth fighting or polygon flickering
    if (bottomY <= 0.01) {
      bottomY = 0.04;
    }

    const posY = bottomY + effectiveH / 2;

    const geomHash = `${obj.category}_${objW}_${effectiveH}_${objD}_${obj.catalogId}_${obj.finishColor || materials.cabinetFinish.color}_${obj.countertopDesign || "defaultTop"}_${obj.secondaryColor || materials.countertop.color}_${obj.countertopEdge || "square"}_${obj.applianceStyle || ""}_${obj.applianceFinish || ""}_${obj.waterDispenserRequested ? "dispenser" : "no-dispenser"}_${obj.decorStyle || ""}_${obj.doorStyle || "shaker"}_${obj.hardwareStyle || "modern_bar"}_${obj.hardwareFinish || "brass"}_${obj.artStyle || "abstract"}_${JSON.stringify(obj.cabinetConfig || {})}_${objRotation}_${obj.parametricSpec ? JSON.stringify(obj.parametricSpec) : ""}_${obj.cabinetSpec ? JSON.stringify(obj.cabinetSpec) : ""}`;
    const existing = meshMap.get(obj.id);

    if (existing && existing.hash === geomHash) {
      existing.group.position.set(posX, posY, posZ);
      existing.group.rotation.y = (objRotation * Math.PI) / 180;
    } else {
      if (existing) {
        objectsGroup.remove(existing.group);
        disposeGeometries(existing.group);
      }
      try {
        const group = buildObjectMesh(
          obj,
          mats,
          effectiveH,
          uploadedCountertopTexture,
        );
        group.position.set(posX, posY, posZ);
        group.rotation.y = (objRotation * Math.PI) / 180;

        // Tag all meshes and group with objectId for raycasting click-to-select
        group.traverse((child) => {
          child.userData = child.userData || {};
          child.userData.objectId = obj.id;
        });
        group.userData = group.userData || {};
        group.userData.objectId = obj.id;

        objectsGroup.add(group);
        meshMap.set(obj.id, { group, hash: geomHash });
      } catch (err) {
        console.error(
          "Error creating 3D mesh for object:",
          obj.id,
          obj.name,
          err,
        );
      }
    }
  });

  for (const orphan of reconcileObjectMeshGroups(objectsGroup, meshMap)) {
    disposeGeometries(orphan);
  }

  if (selectBoxRef.current) {
    scene.remove(selectBoxRef.current);
    selectBoxRef.current.geometry.dispose();
    selectBoxRef.current = null;
  }

  if (selectedObjectId) {
    const selEntry = meshMap.get(selectedObjectId);
    if (selEntry) {
      const bbox = new THREE.BoxHelper(selEntry.group, 0x0284c7);
      scene.add(bbox);
      selectBoxRef.current = bbox;
    }
  } else if (selectedOpeningId && roomGroup) {
    let opGroup = roomGroup.getObjectByName(`opening-${selectedOpeningId}`);
    const southWall = roomGroup.getObjectByName("southWallGroup");
    if (!opGroup && southWall) {
      opGroup = southWall.getObjectByName(`opening-${selectedOpeningId}`);
    }
    if (opGroup) {
      roomGroup.updateMatrixWorld(true);
      opGroup.updateMatrixWorld(true);
      const bbox = new THREE.BoxHelper(opGroup, 0x0284c7);
      scene.add(bbox);
      selectBoxRef.current = bbox;
    }
  } else if (selectedSurface && roomGroup) {
    if (selectedSurface === "floor") {
      const floorTarget =
        roomGroup.getObjectByName("floorMesh") ||
        roomGroup.children.find((c) => c.userData?.surfaceType === "floor");
      if (floorTarget) {
        const bbox = new THREE.BoxHelper(floorTarget, 0x0284c7);
        scene.add(bbox);
        selectBoxRef.current = bbox;
      }
    } else if (selectedSurface === "ceiling") {
      const ceilTarget = roomGroup.getObjectByName("ceilingGroup");
      if (ceilTarget) {
        const bbox = new THREE.BoxHelper(ceilTarget, 0x0284c7);
        scene.add(bbox);
        selectBoxRef.current = bbox;
      }
    } else if (selectedSurface === "wall") {
      const wallName = clickedWall || "north";
      const wallGroup =
        roomGroup.getObjectByName(`${wallName}WallGroup`) ||
        roomGroup.getObjectByName("northWallGroup");
      if (wallGroup) {
        const bbox = new THREE.BoxHelper(wallGroup, 0x0284c7);
        scene.add(bbox);
        selectBoxRef.current = bbox;
      }
    }
  }
}

// =====================================================================
// GLTF 3D MODEL LOADER & INSTANT IN-MEMORY CLONE CACHE
// =====================================================================
const sharedGLTFLoader = new GLTFLoader();
const sharedGLTFCache = new Map<string, THREE.Group>();
const cabinetPickMaterial = new THREE.MeshBasicMaterial({
  side: THREE.DoubleSide,
  colorWrite: false,
  depthWrite: false,
});

function fitGLTFToDimensions(
  model: THREE.Group | THREE.Object3D,
  targetW: number,
  targetH: number,
  targetD: number,
) {
  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);

  const sx = targetW / Math.max(0.01, size.x);
  const sy = targetH / Math.max(0.01, size.y);
  const sz = targetD / Math.max(0.01, size.z);
  model.scale.set(sx, sy, sz);

  const newBox = new THREE.Box3().setFromObject(model);
  const newCenter = new THREE.Vector3();
  newBox.getCenter(newCenter);
  model.position.x -= newCenter.x;
  model.position.z -= newCenter.z;
  model.position.y -= newBox.min.y;
}

// =====================================================================
// REALISTIC 3D OBJECT MESH BUILDER
// =====================================================================
function buildObjectMesh(
  obj: DesignObject,
  mats: any,
  overrideH?: number,
  uploadedCountertopTexture?: THREE.Texture | null,
): THREE.Group {
  const group = new THREE.Group();
  const cid = obj.catalogId || "";
  const isSinkObj =
    (obj.category === "sink_faucet" ||
      cid.includes("sink") ||
      obj.name?.toLowerCase().includes("sink")) &&
    obj.category !== "vanity" &&
    !cid.includes("vanity") &&
    !(obj as any).renderType?.startsWith("vanity_");
  const objW = Math.max(2, obj.dimensions.width);
  const objH = Math.max(
    2,
    overrideH ??
      (isSinkObj && obj.dimensions.height < 25 ? 34.5 : obj.dimensions.height),
  );
  const objD = Math.max(
    2,
    isSinkObj && obj.dimensions.depth < 22 ? 24 : obj.dimensions.depth,
  );

  // AI-generated cabinets are built from their cabinet spec at the object's
  // dimensions (the user may have resized it in the inspector).
  if (obj.cabinetSpec) {
    const cab = sanitizeCabinetSpec(obj.cabinetSpec);
    const { group: built } = buildSpecCabinet({
      ...cab,
      width: obj.dimensions.width,
      depth: obj.dimensions.depth,
      height: overrideH ?? obj.dimensions.height,
    });
    group.add(built);
    const pickTarget = new THREE.Mesh(
      new THREE.BoxGeometry(objW, objH, objD),
      cabinetPickMaterial,
    );
    pickTarget.name = "cabinet-pick-target";
    pickTarget.userData.isObjectPickProxy = true;
    group.add(pickTarget);
    return group;
  }

  // AI-generated objects are built from their parametric spec at their exact
  // dimensions (no 2" minimum: rugs are thinner than that).
  if (obj.parametricSpec) {
    const spec = sanitizeObjectSpec(obj.parametricSpec);
    const built = buildParametricObject(spec, {
      width: obj.dimensions.width,
      depth: obj.dimensions.depth,
      height: overrideH ?? obj.dimensions.height,
    });
    group.add(built);
    return group;
  }

  // If a custom 3D model (.glb/.gltf) is attached to this item, render it with instant memory caching
  if (obj.modelUrl) {
    const gltfHolder = new THREE.Group();
    gltfHolder.name = `gltf-holder-${obj.id}`;
    group.add(gltfHolder);

    if (sharedGLTFCache.has(obj.modelUrl)) {
      const cached = sharedGLTFCache.get(obj.modelUrl)!;
      const cloned = cached.clone(true);
      fitGLTFToDimensions(cloned, objW, objH, objD);
      gltfHolder.add(cloned);
      return group;
    }

    sharedGLTFLoader.load(
      obj.modelUrl,
      (gltf) => {
        gltf.scene.traverse((node) => {
          const geometry = (node as THREE.Mesh).geometry;
          if (geometry) geometry.userData.krKeep = true;
        });
        sharedGLTFCache.set(obj.modelUrl!, gltf.scene);
        const cloned = gltf.scene.clone(true);
        fitGLTFToDimensions(cloned, objW, objH, objD);
        while (gltfHolder.children.length > 0) {
          gltfHolder.remove(gltfHolder.children[0]);
        }
        gltfHolder.add(cloned);
      },
      undefined,
      (err) => {
        console.warn(
          `Could not load GLTF from ${obj.modelUrl}, using fallback mesh:`,
          err,
        );
      },
    );
  }

  // 1. Resolve custom finish color for this specific object in 3D (Give any color to anything!)
  const cabinetMat = obj.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        roughness: 0.28,
        metalness: 0.03,
      })
    : mats.cabinetMat;

  // 2. Resolve custom countertop design / texture / color for this object
  let countertopMat = mats.countertopMat;
  if (obj.countertopDesign) {
    const cDesign = obj.countertopDesign;
    const cColor = obj.secondaryColor;
    const isWood =
      cDesign.includes("butcher_block") || cDesign.includes("wood");
    const isConcrete = cDesign.includes("concrete");
    const topTex = createCountertopTexture(cDesign, cColor);
    countertopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: topTex,
      roughness: isWood ? 0.35 : isConcrete ? 0.45 : 0.08,
      metalness: isWood ? 0.02 : isConcrete ? 0.02 : 0.05,
    });
    countertopMat.userData.isCountertopSurface = true;
  } else if (obj.secondaryColor) {
    const topTex = createCountertopTexture("custom", obj.secondaryColor);
    countertopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: topTex,
      roughness: 0.08,
      metalness: 0.05,
    });
    countertopMat.userData.isCountertopSurface = true;
  }

  // 3. Resolve hardware metal finish
  let brassMat = mats.brassMat;
  if (obj.hardwareFinish === "matte_black") {
    brassMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.85,
      roughness: 0.3,
    });
  } else if (obj.hardwareFinish === "chrome") {
    brassMat = new THREE.MeshStandardMaterial({
      color: 0xc0c8d4,
      metalness: 0.95,
      roughness: 0.08,
    });
  } else if (obj.hardwareFinish === "nickel") {
    brassMat = new THREE.MeshStandardMaterial({
      color: 0x8d96a0,
      metalness: 0.85,
      roughness: 0.25,
    });
  }

  // 4. Custom colors for appliances, bathtubs, furniture
  const stainlessMat = obj.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        metalness:
          obj.applianceFinish === "stainless_steel" || obj.applianceFinish === "black_stainless"
            ? 0.65
            : obj.applianceFinish === "painted" || obj.applianceFinish === "matte_black"
              ? 0.03
              : 0.35,
        roughness:
          obj.applianceFinish === "stainless_steel" || obj.applianceFinish === "black_stainless"
            ? 0.26
            : obj.applianceFinish === "matte_black"
              ? 0.78
              : 0.3,
        ...(obj.applianceFinish === "stainless_steel" || obj.applianceFinish === "black_stainless"
          ? {
              roughnessMap: createBrushedMetalTextures().roughnessMap,
              bumpMap: createBrushedMetalTextures().bumpMap,
              bumpScale: 0.025,
            }
          : {}),
      })
    : mats.stainlessMat;

  const porcelainMat = obj.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        roughness: 0.12,
        metalness: 0.02,
      })
    : mats.porcelainMat;

  const darkMetalMat = obj.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        roughness: 0.38,
      })
    : mats.darkMetalMat;

  const toeMat = mats.toeMat;
  const glassMat = mats.glassMat;
  const chromeMat = mats.chromeMat;

  const isRoundMirror =
    cid.includes("mirror-round") ||
    cid.includes("mirr-rnd") ||
    (cid.includes("round") && cid.includes("mirror")) ||
    (Boolean(obj.name) &&
      obj.name.toLowerCase().includes("round") &&
      obj.name.toLowerCase().includes("mirror")) ||
    (cid.includes("mirror") && objW === objH);

  const isMirror =
    isRoundMirror ||
    cid.includes("mirror") ||
    (obj as any).renderType === "bath_mirror" ||
    (Boolean(obj.name) && obj.name.toLowerCase().includes("mirror"));

  const isArt =
    cid.includes("art") ||
    (obj as any).renderType === "decor_wall_art" ||
    (Boolean(obj.name) &&
      (obj.name.toLowerCase().includes("canvas art") ||
        obj.name.toLowerCase().includes("framed art") ||
        obj.name.toLowerCase().includes("wall art")));

  const isShelf =
    cid.includes("shelf") ||
    (obj as any).renderType === "decor_wall_shelf" ||
    (Boolean(obj.name) && obj.name.toLowerCase().includes("display shelf"));

  const isPillar =
    !isMirror &&
    !isArt &&
    !isShelf &&
    obj.category !== "decor" &&
    (obj.category === "pillar" ||
      obj.category === "wall" ||
      cid.includes("pillar") ||
      cid.includes("column") ||
      cid.includes("bumpout") ||
      cid.includes("wall-solid") ||
      cid.includes("wall-half") ||
      cid.includes("island-wall") ||
      (Boolean(obj.name) &&
        (obj.name.toLowerCase().includes("pillar") ||
          obj.name.toLowerCase().includes("column") ||
          obj.name.toLowerCase().includes("bump-out") ||
          (obj.name.toLowerCase().includes("wall") &&
            !obj.name.toLowerCase().includes("cabinet") &&
            !obj.name.toLowerCase().includes("sconce") &&
            !obj.name.toLowerCase().includes("art") &&
            !obj.name.toLowerCase().includes("shelf") &&
            obj.category !== "wall_cabinet"))));

  if (isRoundMirror) {
    buildRoundMirror(group, objW, objH, objD, obj);
  } else if (isMirror) {
    buildLedMirror(group, objW, objH, objD, obj);
  } else if (isArt) {
    buildWallArtCanvas(group, objW, objH, objD, obj);
  } else if (isShelf) {
    buildWallShelf(group, objW, objH, objD, obj);
  } else if (isPillar) {
    buildArchitecturalPillar(group, objW, objH, objD, obj, mats);
  } else if (obj.category === "countertop" || cid.includes("countertop")) {
    const edge =
      (obj as any).countertopEdge ||
      (cid.includes("waterfall") ? "waterfall" : "square");
    const slabGroup = buildCountertopSlabWithEdge(
      objW,
      objH || 1.5,
      objD,
      edge,
      countertopMat,
      obj.dimensions.height || 36,
    );
    group.add(slabGroup);
  } else if (obj.category === "island_cabinet" || cid.includes("island")) {
    buildIsland(
      group,
      objW,
      objH,
      objD,
      obj,
      cabinetMat,
      countertopMat,
      brassMat,
      toeMat,
      darkMetalMat,
      glassMat,
    );
  } else if (
    cid.includes("set") ||
    obj.subcategory === "dining_set" ||
    (obj as any).renderType?.includes("dining_set")
  ) {
    buildDiningSet(group, objW, objH, objD, countertopMat, darkMetalMat, obj);
  } else if (
    cid.includes("flower") ||
    cid.includes("vase") ||
    (obj as any).renderType === "decor_vase" ||
    cid.includes("olive") ||
    cid.includes("pampas")
  ) {
    buildFlowerVase(group, objW, objH, objD, obj);
    return group;
  } else if (
    (cid.includes("dining-table") ||
      cid.includes("table-dining") ||
      (cid.includes("table") &&
        !cid.includes("flower") &&
        !cid.includes("vase") &&
        !cid.includes("decor"))) &&
    obj.category !== "decor" &&
    (obj as any).renderType !== "decor_vase"
  ) {
    buildDiningSet(group, objW, objH, objD, countertopMat, darkMetalMat, obj);
  } else if (cid.includes("chair")) {
    buildDiningChair(group, objW, objH, objD, darkMetalMat, obj);
  } else if (cid.includes("stool") || obj.category === "furniture") {
    buildBarStool(group, objW, objH, objD, darkMetalMat, obj);
  } else if (isChimneyItem(obj) || cid.includes("hood")) {
    buildRangeHood(
      group,
      objW,
      objH,
      objD,
      stainlessMat,
      obj,
      cabinetMat,
      brassMat,
    );
  } else if (obj.category === "wall_cabinet") {
    buildWallCabinet(
      group,
      objW,
      objH,
      objD,
      obj,
      cabinetMat,
      brassMat,
      glassMat,
    );
  } else if (obj.category === "tall_cabinet") {
    buildTallCabinet(
      group,
      objW,
      objH,
      objD,
      cabinetMat,
      brassMat,
      toeMat,
      obj,
      glassMat,
    );
  } else if (cid.includes("fridge")) {
    buildFridge(
      group,
      objW,
      objH,
      objD,
      stainlessMat,
      brassMat,
      darkMetalMat,
      glassMat,
      obj,
      cabinetMat,
    );
  } else if (
    cid.includes("micro") ||
    obj.renderType === "appliance_microwave" ||
    (Boolean(obj.name) && obj.name.toLowerCase().includes("microwave"))
  ) {
    buildMicrowave(
      group,
      objW,
      objH,
      objD,
      stainlessMat,
      darkMetalMat,
      brassMat,
      glassMat,
      obj,
    );
  } else if (
    cid === "appliance-range-36" ||
    obj.renderType === "appliance_cooktop" ||
    cid.includes("cooktop") ||
    (Boolean(obj.name) && obj.name.toLowerCase().includes("cooktop"))
  ) {
    buildInductionCooktop(
      group,
      objW,
      objH,
      objD,
      stainlessMat,
      darkMetalMat,
      brassMat,
      glassMat,
      obj,
      cabinetMat,
      countertopMat,
      toeMat,
    );
  } else if (cid.includes("range")) {
    buildRange(
      group,
      objW,
      objH,
      objD,
      stainlessMat,
      darkMetalMat,
      brassMat,
      glassMat,
      obj,
    );
  } else if (cid.includes("dishwasher")) {
    buildDishwasher(
      group,
      objW,
      objH,
      objD,
      stainlessMat,
      darkMetalMat,
      brassMat,
      obj,
    );
  } else if (
    obj.category === "vanity" ||
    cid.includes("vanity") ||
    (obj as any).renderType === "vanity_single" ||
    (obj as any).renderType === "vanity_double"
  ) {
    buildVanity(
      group,
      objW,
      objH,
      objD,
      obj,
      cabinetMat,
      countertopMat,
      chromeMat,
      porcelainMat,
      brassMat,
      toeMat,
      glassMat,
    );
  } else if (
    cid.includes("tub") ||
    (obj as any).renderType === "bathtub_freestanding" ||
    (obj as any).renderType === "bathtub_alcove"
  ) {
    buildBathtub(
      group,
      objW,
      objH,
      objD,
      porcelainMat,
      chromeMat,
      cid.includes("alcove") || (obj as any).renderType === "bathtub_alcove",
      cid.includes("clawfoot") ||
        Boolean(obj.name?.toLowerCase().includes("clawfoot")),
    );
  } else if (
    cid.includes("shower") ||
    (obj as any).renderType === "shower_glass"
  ) {
    buildShowerEnclosure(
      group,
      objW,
      objH,
      objD,
      glassMat,
      chromeMat,
      porcelainMat,
      cid.includes("grid") || cid.includes("black"),
    );
  } else if (
    obj.category === "sink_faucet" ||
    (cid.includes("sink") && !cid.includes("vanity")) ||
    (obj as any).renderType?.startsWith("sink_")
  ) {
    buildSinkCabinet(
      group,
      objW,
      objH,
      objD,
      cabinetMat,
      countertopMat,
      chromeMat,
      porcelainMat,
      toeMat,
      brassMat,
      obj,
    );
  } else if (cid.includes("toilet") || cid.includes("commode")) {
    buildToilet(group, objW, objH, objD, porcelainMat, chromeMat);
  } else if (cid.includes("towel") || cid.includes("warmer")) {
    buildTowelWarmer(group, objW, objH, objD, chromeMat, darkMetalMat);
  } else if (cid.includes("runner") || cid.includes("rug")) {
    buildRunnerRug(group, objW, objH, objD, obj);
  } else if (cid.includes("crock") || cid.includes("utensil")) {
    buildUtensilCrock(group, objW, objH, objD, obj);
  } else if (cid.includes("canister")) {
    buildCanisterSet(group, objW, objH, objD, obj);
  } else if (cid.includes("board") || cid.includes("charcuterie")) {
    buildCharcuterieBoard(group, objW, objH, objD, obj);
  } else if (cid.includes("cookware") || cid.includes("cook")) {
    buildCookwareSet(group, objW, objH, objD, obj);
  } else if (cid.includes("spice")) {
    buildSpiceCarousel(group, objW, objH, objD, obj);
  } else if (cid.includes("candle")) {
    buildCandleHolders(group, objW, objH, objD, obj);
  } else if (cid.includes("herb")) {
    buildHerbPlanters(group, objW, objH, objD, obj);
  } else if (
    cid.includes("plant") ||
    cid.includes("fig") ||
    cid.includes("monstera") ||
    cid.includes("snake") ||
    cid.includes("paradise") ||
    cid.includes("bonsai")
  ) {
    buildPottedPlant(group, objW, objH, objD, obj);
    return group;
  } else if (
    cid.includes("flower") ||
    cid.includes("vase") ||
    cid.includes("olive") ||
    cid.includes("pampas")
  ) {
    buildFlowerVase(group, objW, objH, objD, obj);
    return group;
  } else if (false && "skip") {
    buildFlowerVase(group, objW, objH, objD, obj);
    buildPottedPlant(group, objW, objH, objD, obj);
  } else if (false && "skip") {
    buildFlowerVase(group, objW, objH, objD, obj);
  } else if (cid.includes("fruit") || cid.includes("bowl")) {
    buildMarbleFruitBowl(group, objW, objH, objD, obj);
  } else if ((obj.category as any) === "vanity" || cid.includes("vanity")) {
    buildVanity(
      group,
      objW,
      objH,
      objD,
      obj,
      cabinetMat,
      countertopMat,
      chromeMat,
      porcelainMat,
      brassMat,
      toeMat,
      glassMat,
    );
  } else if (cid.includes("tub")) {
    buildBathtub(
      group,
      objW,
      objH,
      objD,
      porcelainMat,
      chromeMat,
      cid.includes("alcove"),
      cid.includes("clawfoot") ||
        Boolean(obj.name?.toLowerCase().includes("clawfoot")),
    );
  } else if (cid.includes("shower")) {
    buildShowerEnclosure(
      group,
      objW,
      objH,
      objD,
      glassMat,
      chromeMat,
      porcelainMat,
      cid.includes("grid") || cid.includes("black"),
    );
  } else if (obj.category === "bath_fixture") {
    buildBathtub(
      group,
      objW,
      objH,
      objD,
      porcelainMat,
      chromeMat,
      false,
      cid.includes("clawfoot") ||
        Boolean(obj.name?.toLowerCase().includes("clawfoot")),
    );
  } else if (obj.category === "decor") {
    buildPottedPlant(group, objW, objH, objD, obj);
  } else {
    buildBaseCabinet(
      group,
      objW,
      objH,
      objD,
      obj,
      cabinetMat,
      countertopMat,
      brassMat,
      toeMat,
      glassMat,
    );
  }

  return group;
}

// =====================================================================
// 3D ARCHITECTURAL PILLAR & STRUCTURAL POST BUILDER
// =====================================================================
function buildArchitecturalPillar(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
  mats: any,
) {
  const cid = obj.catalogId || "";
  const isRound = cid.includes("round");
  const isBumpout = cid.includes("bumpout");
  const pillarMat = obj.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        roughness: 0.35,
        metalness: 0.02,
      })
    : mats.trimMat || mats.wallMat;

  const trimMat = obj.secondaryColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.secondaryColor),
        roughness: 0.3,
        metalness: 0.04,
      })
    : mats.trimMat || pillarMat;

  const isWallObj =
    obj.category === "wall" ||
    cid.includes("wall-solid") ||
    cid.includes("wall-half") ||
    cid.includes("island-wall") ||
    (Boolean(obj.name) &&
      obj.name.toLowerCase().includes("wall") &&
      !obj.name.toLowerCase().includes("cabinet") &&
      !obj.name.toLowerCase().includes("sconce") &&
      !obj.name.toLowerCase().includes("art") &&
      !obj.name.toLowerCase().includes("mirror") &&
      !obj.name.toLowerCase().includes("shelf") &&
      obj.category !== "decor");

  if (isWallObj) {
    // Pure architectural wall box - perfectly centered at 0 in local space so its bottom sits flush on the floor!
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pillarMat);
    wallMesh.position.set(0, 0, 0);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
    return;
  }

  const halfH = h / 2;

  if (isRound) {
    const radius = Math.min(w, d) / 2;
    // Base plinth square & torus
    const baseBox = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.3, 3.5, radius * 2.3),
      trimMat,
    );
    baseBox.position.set(0, -halfH + 1.75, 0);
    group.add(baseBox);

    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.15, radius * 1.25, 2.5, 32),
      trimMat,
    );
    baseRing.position.set(0, -halfH + 4.75, 0);
    group.add(baseRing);

    // Main cylindrical fluted shaft
    const shaftH = Math.max(20, h - 14);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.95, radius, shaftH, 32),
      pillarMat,
    );
    shaft.position.set(0, -halfH + 6 + shaftH / 2, 0);
    group.add(shaft);

    // Capital necking & top abacus
    const capRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.2, radius * 0.95, 2.5, 32),
      trimMat,
    );
    capRing.position.set(0, halfH - 4.5, 0);
    group.add(capRing);

    const topAbacus = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.3, 3.5, radius * 2.3),
      trimMat,
    );
    topAbacus.position.set(0, halfH - 1.75, 0);
    group.add(topAbacus);
  } else {
    // Square column or wall bump-out
    const baseH = 4.5;
    const capH = 4.5;
    const shaftH = Math.max(20, h - baseH - capH);

    // Base molding plinth
    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        w + (isBumpout ? 1 : 2.5),
        baseH,
        d + (isBumpout ? 1 : 2.5),
      ),
      trimMat,
    );
    baseMesh.position.set(0, -halfH + baseH / 2, 0);
    group.add(baseMesh);

    // Main column shaft
    const shaftMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, shaftH, d),
      pillarMat,
    );
    shaftMesh.position.set(0, -halfH + baseH + shaftH / 2, 0);
    group.add(shaftMesh);

    // Decorative mid-rail if tall column
    if (!isBumpout && h > 80) {
      const midBand = new THREE.Mesh(
        new THREE.BoxGeometry(w + 1.2, 2.5, d + 1.2),
        trimMat,
      );
      midBand.position.set(0, -halfH + 36, 0);
      group.add(midBand);
    }

    // Top crown molding capital
    const capMesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        w + (isBumpout ? 1 : 2.5),
        capH,
        d + (isBumpout ? 1 : 2.5),
      ),
      trimMat,
    );
    capMesh.position.set(0, halfH - capH / 2, 0);
    group.add(capMesh);
  }
}

// =====================================================================
// 3D COUNTERTOP SLAB WITH AUTHENTIC ROUNDNESS & EDGE PROFILES
// =====================================================================
function getCountertopTextureAverageColor(
  texture: THREE.Texture | null,
  fallback: THREE.Color,
): THREE.Color {
  if (!texture) return fallback.clone();

  const cachedColor = texture.userData.countertopAverageColor;
  if (typeof cachedColor === "number") return new THREE.Color(cachedColor);

  const image = texture.image as {
    width?: number;
    height?: number;
    naturalWidth?: number;
    naturalHeight?: number;
  };
  const imageWidth = image.naturalWidth || image.width || 0;
  const imageHeight = image.naturalHeight || image.height || 0;
  if (!imageWidth || !imageHeight) return fallback.clone();

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 16;
  sampleCanvas.height = 16;
  const context = sampleCanvas.getContext("2d");
  if (!context) return fallback.clone();
  context.drawImage(image as CanvasImageSource, 0, 0, 16, 16);

  const pixels = context.getImageData(0, 0, 16, 16).data;
  let red = 0;
  let green = 0;
  let blue = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3] / 255;
    red += pixels[index] * alpha + 255 * (1 - alpha);
    green += pixels[index + 1] * alpha + 255 * (1 - alpha);
    blue += pixels[index + 2] * alpha + 255 * (1 - alpha);
  }
  const sampleCount = pixels.length / 4;
  const colorHex =
    (Math.round(red / sampleCount) << 16) |
    (Math.round(green / sampleCount) << 8) |
    Math.round(blue / sampleCount);
  texture.userData.countertopAverageColor = colorHex;
  return new THREE.Color(colorHex);
}

function getCountertopFaceMaterials(
  countertopMaterial: THREE.Material,
): THREE.Material | THREE.Material[] {
  if (!(countertopMaterial instanceof THREE.MeshStandardMaterial)) {
    return countertopMaterial;
  }

  const edgeMaterial = countertopMaterial.clone();
  edgeMaterial.map = null;
  edgeMaterial.color.copy(
    getCountertopTextureAverageColor(
      countertopMaterial.map,
      countertopMaterial.color,
    ),
  );
  delete edgeMaterial.userData.isCountertopSurface;
  edgeMaterial.userData.isCountertopEdge = true;
  return [countertopMaterial, edgeMaterial];
}

function buildCountertopSlabWithEdge(
  w: number,
  thick: number,
  d: number,
  edgeProfile: string = "square",
  countertopMat: THREE.Material,
  totalHeight: number = 36,
): THREE.Group {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  // 2D cross section in X-Y plane:
  // X = from back (-d/2) to front (+d/2)
  // Y = from bottom (-thick/2) to top (+thick/2)
  const backX = -d / 2;
  const frontX = d / 2;
  const bottomY = -thick / 2;
  const topY = thick / 2;

  shape.moveTo(backX, bottomY);
  shape.lineTo(backX, topY);

  if (edgeProfile === "bullnose") {
    // Full roundness bullnose: smooth cylindrical arc with radius = thick / 2
    const r = thick / 2;
    shape.lineTo(frontX - r, topY);
    shape.absarc(frontX - r, 0, r, Math.PI / 2, -Math.PI / 2, true);
    shape.lineTo(backX, bottomY);
  } else if (edgeProfile === "beveled") {
    // 45-degree chamfer along the top front edge
    const chamfer = Math.min(0.45, thick * 0.4);
    shape.lineTo(frontX - chamfer, topY);
    shape.lineTo(frontX, topY - chamfer);
    shape.lineTo(frontX, bottomY);
    shape.lineTo(backX, bottomY);
  } else if (edgeProfile === "ogee") {
    // Architectural elegant S-curve profile
    const ogeeH = thick * 0.65;
    const ogeeD = 0.55;
    shape.lineTo(frontX - ogeeD, topY);
    shape.quadraticCurveTo(
      frontX - ogeeD * 0.4,
      topY,
      frontX - ogeeD * 0.25,
      topY - ogeeH * 0.35,
    );
    shape.quadraticCurveTo(frontX, topY - ogeeH * 0.75, frontX, bottomY);
    shape.lineTo(backX, bottomY);
  } else {
    // Square / Waterfall / Default
    shape.lineTo(frontX, topY);
    shape.lineTo(frontX, bottomY);
    shape.lineTo(backX, bottomY);
  }

  const rawGeom = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: false,
    curveSegments: 24,
  });
  const geom = rawGeom.index ? rawGeom.toNonIndexed() : rawGeom;
  if (geom !== rawGeom) rawGeom.dispose();

  // Compute exact top-down + mitered edge UVs and assign materialIndex = 0 (textured surface)
  // to ALL visible top, beveled/bullnose, front, and side faces (extrude groups default caps=0, walls=1,
  // which previously gave the top face the solid flat edgeMaterial!). Only the hidden underside gets 1.
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  if (pos && uv) {
    const clamp01 = (val: number) => Math.max(0, Math.min(1, val));
    const safeW = Math.max(w, 0.01);
    const safeD = Math.max(d, 0.01);
    const halfThick = thick / 2;
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const faceN = new THREE.Vector3();

    geom.clearGroups();
    let runStart = 0;
    let runMatIdx = -1;

    for (let i = 0; i + 2 < pos.count; i += 3) {
      pA.fromBufferAttribute(pos, i);
      pB.fromBufferAttribute(pos, i + 1);
      pC.fromBufferAttribute(pos, i + 2);
      e1.subVectors(pB, pA);
      e2.subVectors(pC, pA);
      faceN.crossVectors(e1, e2).normalize();

      // After slabMesh.rotation.y = -Math.PI / 2, local +X stays +Z (depth) and local +Z maps to -X (width)
      const isTopOrBevel = faceN.y > 0.35;
      const isUnderside = faceN.y <= -0.25;
      const matIdx = isUnderside ? 1 : 0;

      for (let vIdx = i; vIdx < i + 3; vIdx++) {
        const px = pos.getX(vIdx); // depth [-d/2, d/2]
        const py = pos.getY(vIdx); // thickness [-thick/2, thick/2]
        const pz = pos.getZ(vIdx); // width [0, w]
        const uBase = clamp01(1 - pz / safeW);
        const vBase = clamp01(1 - (px + d / 2) / safeD);

        if (isTopOrBevel || isUnderside) {
          uv.setXY(vIdx, uBase, vBase);
        } else if (Math.abs(faceN.x) >= Math.abs(faceN.z)) {
          // Front / back vertical edge: wrap lines seamlessly down from top front/back perimeter
          const drop = Math.max(0, halfThick - py) / safeD;
          const vEdge = px >= 0 ? clamp01(drop) : clamp01(1 - drop);
          uv.setXY(vIdx, uBase, vEdge);
        } else {
          // Left / right end caps: wrap lines seamlessly down from left/right top perimeter
          const drop = Math.max(0, halfThick - py) / safeW;
          const uEdge = pz >= safeW / 2 ? clamp01(drop) : clamp01(1 - drop);
          uv.setXY(vIdx, uEdge, vBase);
        }
      }

      if (runMatIdx === -1) {
        runMatIdx = matIdx;
        runStart = i;
      } else if (matIdx !== runMatIdx) {
        geom.addGroup(runStart, i - runStart, runMatIdx);
        runMatIdx = matIdx;
        runStart = i;
      }
    }
    if (runMatIdx !== -1 && pos.count > runStart) {
      geom.addGroup(runStart, pos.count - runStart, runMatIdx);
    }

    uv.needsUpdate = true;
    geom.computeVertexNormals();
  }

  const slabMesh = new THREE.Mesh(
    geom,
    getCountertopFaceMaterials(countertopMat),
  );
  slabMesh.rotation.y = -Math.PI / 2;
  slabMesh.position.set(w / 2, 0, 0);
  slabMesh.castShadow = true;
  slabMesh.receiveShadow = true;
  group.add(slabMesh);

  // If waterfall, add vertical stone waterfall cascade slabs running down to the floor
  if (edgeProfile === "waterfall") {
    const wfH = totalHeight;
    const wfThick = 1.4;
    const wfLeft = new THREE.Mesh(
      new THREE.BoxGeometry(wfThick, wfH, d),
      countertopMat,
    );
    wfLeft.position.set(-w / 2 - wfThick / 2, -totalHeight / 2 + thick / 2, 0);
    wfLeft.castShadow = true;
    wfLeft.receiveShadow = true;
    group.add(wfLeft);

    const wfRight = new THREE.Mesh(
      new THREE.BoxGeometry(wfThick, wfH, d),
      countertopMat,
    );
    wfRight.position.set(w / 2 + wfThick / 2, -totalHeight / 2 + thick / 2, 0);
    wfRight.castShadow = true;
    wfRight.receiveShadow = true;
    group.add(wfRight);
  }

  return group;
}

// =====================================================================
// CENTER KITCHEN ISLAND (Waterfall Quartz, Shaker Panels, Stools, Fruits, Plant)
// =====================================================================
function buildIsland(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
  cabinetMat: THREE.Material,
  countertopMat: THREE.Material,
  brassMat: THREE.Material,
  toeMat: THREE.Material,
  darkMetalMat: THREE.Material,
  glassMat?: THREE.Material,
) {
  const cid = (obj.catalogId || "").toLowerCase();
  const name = (obj.name || "").toLowerCase();

  // 0. ISLAND BOOKCASE OPEN END CAP (24"W x 34.5"H x 12"D)
  if (cid.includes("bookcase") || name.includes("bookcase")) {
    const toe = new THREE.Mesh(new THREE.BoxGeometry(w - 1, 4, d - 2), toeMat);
    toe.position.set(0, -h / 2 + 2, 0);
    group.add(toe);

    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h - 4, d), cabinetMat);
    box.position.set(0, 2, 0);
    group.add(box);

    [-h / 6, h / 6].forEach((sy) => {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(w - 1.5, 0.8, d - 1),
        cabinetMat,
      );
      shelf.position.set(0, sy + 2, 0.5);
      group.add(shelf);
    });

    const top = buildCountertopSlabWithEdge(
      w,
      1.5,
      d + 1.2,
      obj.countertopEdge || "square",
      countertopMat,
      h,
    );
    top.position.set(0, h / 2 + 0.75, 0.6);
    group.add(top);
    return;
  }

  const isLongZ = d >= w;
  const length = isLongZ ? d : w;

  // 1. Recessed Toe-Kick Base
  const toe = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 4, d - 4), toeMat);
  toe.position.set(0, -h / 2 + 2, 0);
  toe.receiveShadow = false;
  toe.castShadow = false;
  group.add(toe);

  // 2. Turned Craftsman Posts for Farmhouse Island (84")
  if (cid.includes("farmhouse") || name.includes("farmhouse")) {
    [-w / 2 + 2.5, w / 2 - 2.5].forEach((px) => {
      [-d / 2 + 2.5, d / 2 - 2.5].forEach((pz) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6, 1.6, h - 4, 16),
          cabinetMat,
        );
        post.position.set(px, 2, pz);
        post.castShadow = true;
        group.add(post);
      });
    });
  }

  // 2. White Shaker Base Carcass
  const cThick = 0.75;
  const sideL = new THREE.Mesh(
    new THREE.BoxGeometry(cThick, h - 4, d),
    cabinetMat,
  );
  sideL.position.set(-w / 2 + cThick / 2, 2, 0);
  sideL.castShadow = true;
  group.add(sideL);
  const sideR = new THREE.Mesh(
    new THREE.BoxGeometry(cThick, h - 4, d),
    cabinetMat,
  );
  sideR.position.set(w / 2 - cThick / 2, 2, 0);
  sideR.castShadow = true;
  group.add(sideR);
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w - cThick * 2, h - 4, 0.6),
    cabinetMat,
  );
  backPanel.position.set(0, 2, -d / 2 + 0.3);
  group.add(backPanel);
  const btmShelf = new THREE.Mesh(
    new THREE.BoxGeometry(w - cThick * 2, cThick, d - 1.5),
    cabinetMat,
  );
  btmShelf.position.set(0, -h / 2 + 4 + cThick / 2, 0.5);
  group.add(btmShelf);
  const carcass = new THREE.Group();
  carcass.position.set(0, 2, 0);
  carcass.castShadow = true;
  carcass.receiveShadow = true;
  group.add(carcass);

  // 3. Shaker Recessed Wall Panels on working faces
  if (isLongZ) {
    const numPanels = Math.max(2, Math.floor(length / 20));
    const pLen = (length - (numPanels + 1) * 2) / numPanels;
    const pH = h - 8;
    for (let i = 0; i < numPanels; i++) {
      const pz = -length / 2 + 2 + pLen / 2 + i * (pLen + 2);
      // Panel & brass handle on walkway working side (-X)
      const frameWest = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, pH, pLen),
        cabinetMat,
      );
      frameWest.position.set(-w / 2 - 0.2, 2, pz);
      frameWest.castShadow = true;
      group.add(frameWest);

      const handleGeom = new THREE.CylinderGeometry(0.25, 0.25, 4.5, 8);
      const handle = new THREE.Mesh(handleGeom, brassMat);
      handle.position.set(-w / 2 - 0.6, pH * 0.35, pz);
      group.add(handle);

      // Panel on seating side (+X)
      const frameEast = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, pH, pLen),
        cabinetMat,
      );
      frameEast.position.set(w / 2 + 0.2, 2, pz);
      frameEast.castShadow = true;
      group.add(frameEast);
    }
  } else {
    const numPanels = Math.max(2, Math.floor(length / 20));
    const pLen = (length - (numPanels + 1) * 2) / numPanels;
    const pH = h - 8;
    for (let i = 0; i < numPanels; i++) {
      const px = -length / 2 + 2 + pLen / 2 + i * (pLen + 2);
      const frameSouth = new THREE.Mesh(
        new THREE.BoxGeometry(pLen, pH, 0.4),
        cabinetMat,
      );
      frameSouth.position.set(px, 2, d / 2 + 0.2);
      frameSouth.castShadow = true;
      group.add(frameSouth);
    }
  }

  // 4. Countertop with Luxury Overhang for Dining & Bar Stools
  const topThick = 2.4;
  const overhang = 14; // 14" comfortable dining overhang for stools

  let topW: number, topD: number, topOffsetX: number, topOffsetZ: number;
  if (isLongZ) {
    topW = w + overhang;
    topD = d + 2;
    topOffsetX = overhang / 2;
    topOffsetZ = 0;
  } else {
    topW = w + 2;
    topD = d + overhang;
    topOffsetX = 0;
    topOffsetZ = overhang / 2;
  }

  const edgeProfile =
    obj?.countertopEdge ||
    (obj?.catalogId?.includes("waterfall") ? "waterfall" : "square");
  const topGroup = buildCountertopSlabWithEdge(
    topW,
    topThick,
    topD,
    edgeProfile,
    countertopMat,
    h,
  );
  topGroup.position.set(topOffsetX, h / 2 + topThick / 2, topOffsetZ);
  group.add(topGroup);

  // 5. STOOLS AROUND THE TABLE (Clearly visible from all Inside & Outside angles!)
  if (isLongZ) {
    const stoolX = w / 2 + overhang * 0.72; // Seating along +X overhang
    const stoolZPositions = [-d * 0.28, 0, d * 0.28];

    // 3 Stools along the long seating overhang side
    stoolZPositions.forEach((sz, idx) => {
      const rot = Math.PI * 0.5 + (idx === 0 ? 0.12 : idx === 2 ? -0.12 : 0);
      const stool = createLuxuryStool(darkMetalMat, 25, rot);
      stool.position.set(stoolX, -h / 2, sz);
      group.add(stool);
    });

    // Stool at the open head of the table (+Z end)
    const headStool = createLuxuryStool(darkMetalMat, 25, Math.PI);
    headStool.position.set(w * 0.12, -h / 2, d / 2 + 9);
    group.add(headStool);

    // Stool at the open corner facing the table
    const cornerStool = createLuxuryStool(darkMetalMat, 25, Math.PI * 0.75);
    cornerStool.position.set(w / 2 + overhang * 0.55, -h / 2, d / 2 + 6);
    group.add(cornerStool);
  } else {
    const stoolZ = d / 2 + overhang * 0.72;
    const stoolXPositions = [-w * 0.28, 0, w * 0.28];

    // 3 Stools along the long seating overhang side
    stoolXPositions.forEach((sx, idx) => {
      const rot = Math.PI + (idx === 0 ? -0.12 : idx === 2 ? 0.12 : 0);
      const stool = createLuxuryStool(darkMetalMat, 25, rot);
      stool.position.set(sx, -h / 2, stoolZ);
      group.add(stool);
    });

    // Stool at left short end (-X)
    const leftStool = createLuxuryStool(darkMetalMat, 25, -Math.PI / 2);
    leftStool.position.set(-w / 2 - 9, -h / 2, d * 0.12);
    group.add(leftStool);

    // Stool at right short end (+X)
    const rightStool = createLuxuryStool(darkMetalMat, 25, Math.PI / 2);
    rightStool.position.set(w / 2 + 9, -h / 2, d * 0.12);
    group.add(rightStool);
  }

  // 6. Accessories on Island Countertop (Fluted Pedestal Fruit Bowl, Olive Vase, Walnut Board)
  const bowlGroup = createPedestalFruitBowl();
  const vaseGroup = createOliveVase();
  const boardGroup = createWalnutBoard();

  if (isLongZ) {
    // Island runs along Z
    bowlGroup.position.set(topOffsetX - 1.5, h / 2 + topThick, -d * 0.22);
    boardGroup.position.set(topOffsetX - 1.5, h / 2 + topThick, 0);
    vaseGroup.position.set(topOffsetX - 1.5, h / 2 + topThick, d * 0.22);
  } else {
    // Island runs along X
    bowlGroup.position.set(-w * 0.22, h / 2 + topThick, topOffsetZ - 1.5);
    boardGroup.position.set(0, h / 2 + topThick, topOffsetZ - 1.5);
    vaseGroup.position.set(w * 0.22, h / 2 + topThick, topOffsetZ - 1.5);
  }

  group.add(bowlGroup);
  group.add(boardGroup);
  group.add(vaseGroup);
}

// Helper: Realistic Fluted Pedestal Fruit Bowl with handcrafted fruits & wooden stems
function createPedestalFruitBowl(): THREE.Group {
  const group = new THREE.Group();
  buildMarbleFruitBowl(group, 13, 9, 13, undefined, 0);
  return group;
}

// Helper: Fluted Stoneware Vase with Organic Olive & Eucalyptus Foliage
function createOliveVase(): THREE.Group {
  const group = new THREE.Group();
  const vaseMat = new THREE.MeshStandardMaterial({
    color: 0x34383a,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const vaseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.45, 0),
    new THREE.Vector2(1.8, 0.25),
    new THREE.Vector2(2.6, 0.55),
    new THREE.Vector2(3.3, 1.2),
    new THREE.Vector2(3.55, 2.1),
    new THREE.Vector2(3.45, 3.4),
    new THREE.Vector2(3.0, 4.7),
    new THREE.Vector2(2.25, 5.7),
    new THREE.Vector2(1.55, 6.25),
    new THREE.Vector2(1.45, 7.75),
    new THREE.Vector2(1.7, 7.95),
    new THREE.Vector2(1.25, 7.95),
    new THREE.Vector2(1.15, 7.7),
    new THREE.Vector2(1.2, 6.3),
    new THREE.Vector2(1.85, 5.75),
    new THREE.Vector2(2.65, 4.55),
    new THREE.Vector2(3.0, 3.35),
    new THREE.Vector2(3.05, 2.1),
    new THREE.Vector2(2.85, 1.25),
    new THREE.Vector2(2.2, 0.8),
    new THREE.Vector2(0, 0.65),
  ];
  const vaseGeometry = new THREE.LatheGeometry(vaseProfile, 48);
  const vasePositions = vaseGeometry.attributes.position;
  for (let i = 0; i < vasePositions.count; i++) {
    const x = vasePositions.getX(i);
    const z = vasePositions.getZ(i);
    const angle = Math.atan2(z, x);
    const flute = 1 + Math.cos(angle * 20) * 0.012;
    vasePositions.setXYZ(i, x * flute, vasePositions.getY(i), z * flute);
  }
  vaseGeometry.computeVertexNormals();
  const vase = new THREE.Mesh(vaseGeometry, vaseMat);
  vase.castShadow = true;
  vase.receiveShadow = true;
  group.add(vase);

  const branchMat = new THREE.MeshStandardMaterial({
    color: 0x4a3a2a,
    roughness: 0.8,
  });
  const leafMatA = new THREE.MeshStandardMaterial({
    color: 0x546c4f,
    roughness: 0.52,
  });
  const leafMatB = new THREE.MeshStandardMaterial({
    color: 0x6a8463,
    roughness: 0.5,
  });
  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x222a1e,
    roughness: 0.35,
  });
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.8);
  leafShape.quadraticCurveTo(0.48, -0.1, 0, 0.9);
  leafShape.quadraticCurveTo(-0.48, -0.1, 0, -0.8);
  const leafGeometry = new THREE.ShapeGeometry(leafShape, 8);
  const branches = [
    { x: 5.2, z: 0.8, height: 9.5 },
    { x: -5.0, z: 0.4, height: 9.1 },
    { x: 0.8, z: 5.0, height: 8.7 },
    { x: -0.5, z: -5.1, height: 9.4 },
    { x: 3.7, z: -3.2, height: 8.2 },
  ];

  branches.forEach((branch, branchIndex) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 7.75, 0),
      new THREE.Vector3(branch.x * 0.28, 10.8, branch.z * 0.28),
      new THREE.Vector3(branch.x * 0.7, 13.2, branch.z * 0.7),
      new THREE.Vector3(branch.x, 7.75 + branch.height, branch.z),
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, 0.075, 7, false),
      branchMat,
    );
    stem.castShadow = true;
    group.add(stem);

    for (let leafIndex = 0; leafIndex < 7; leafIndex++) {
      const t = 0.28 + leafIndex * 0.09;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const side = leafIndex % 2 === 0 ? 1 : -1;
      const leaf = new THREE.Mesh(
        leafGeometry,
        leafIndex % 2 === 0 ? leafMatA : leafMatB,
      );
      leaf.scale.set(0.72, 0.78, 1);
      leaf.position.copy(point);
      leaf.position.x += side * 0.38;
      leaf.position.y += (leafIndex % 3 - 1) * 0.16;
      leaf.rotation.set(
        tangent.z * 0.7,
        (branchIndex * Math.PI) / 3 + side * 0.35,
        -tangent.x * 0.6 + side * 0.75,
      );
      leaf.castShadow = true;
      group.add(leaf);

      if (leafIndex === 2 || leafIndex === 5) {
        const olive = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 12, 10),
          oliveMat,
        );
        olive.scale.set(0.8, 1.2, 0.8);
        olive.position.copy(point);
        olive.position.x -= side * 0.25;
        olive.position.y -= 0.18;
        olive.castShadow = true;
        group.add(olive);
      }
    }
  });

  return group;
}

// Helper: Artisan Live-Edge Walnut Serving Board with Carrara marble salt cellar & brass knife
function createWalnutBoard(): THREE.Group {
  const group = new THREE.Group();

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x4e331c,
    roughness: 0.38,
    metalness: 0.02,
  });

  // Solid wood board slab
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.75, 6.5),
    walnutMat,
  );
  slab.position.set(0, 0.38, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  // Tapered handle
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 0.7, 1.8),
    walnutMat,
  );
  handle.position.set(-6.6, 0.35, 0);
  handle.castShadow = true;
  group.add(handle);

  // Brass hanging grommet ring in handle
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc8a25c,
    metalness: 0.8,
    roughness: 0.24,
  });
  const grommet = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.1, 14, 24),
    brassMat,
  );
  grommet.rotation.x = Math.PI / 2;
  grommet.position.set(-7.2, 0.72, 0);
  grommet.castShadow = true;
  group.add(grommet);

  // White Carrara marble pinch cellar
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f5,
    roughness: 0.22,
    metalness: 0.02,
  });
  const cellar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 0.95, 0.85, 24),
    marbleMat,
  );
  cellar.position.set(2.8, 1.15, -1.2);
  cellar.castShadow = true;
  group.add(cellar);

  // Salt flakes inside cellar
  const salt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 0.8, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
  );
  salt.position.set(2.8, 1.5, -1.2);
  group.add(salt);

  // Brass cheese / butter knife resting on board
  const knife = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 4.0), brassMat);
  knife.rotation.y = 0.35;
  knife.position.set(1.2, 0.82, 1.2);
  knife.castShadow = true;
  group.add(knife);

  return group;
}

// Helper to create a realistic luxury bar stool with carved walnut seat, curved backrest, and hairpin legs
function createLuxuryStool(
  darkMetalMat: THREE.Material,
  seatHeight: number = 25,
  facingAngle: number = 0,
  customColor?: string,
): THREE.Group {
  const stool = new THREE.Group();
  stool.rotation.y = facingAngle;

  // Solid carved round wood seat
  const seatMat = new THREE.MeshStandardMaterial({
    color: customColor
      ? new THREE.Color(customColor)
      : new THREE.Color(0x8b5a2b),
    roughness: 0.35,
    metalness: 0.05,
  });
  const seat = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 7.6, 2.2, 32),
    seatMat,
  );
  seat.position.set(0, seatHeight, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  stool.add(seat);

  // Modern curved low lumbar backrest (walnut rail with metal uprights)
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x7c4e24,
    roughness: 0.38,
  });
  const postGeom = new THREE.CylinderGeometry(0.28, 0.28, 7, 12);
  const postLeft = new THREE.Mesh(postGeom, darkMetalMat);
  postLeft.position.set(-4.5, seatHeight + 4, -4.5);
  postLeft.castShadow = true;
  stool.add(postLeft);

  const postRight = new THREE.Mesh(postGeom, darkMetalMat);
  postRight.position.set(4.5, seatHeight + 4, -4.5);
  postRight.castShadow = true;
  stool.add(postRight);

  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.5, seatHeight + 7.5, -4),
    new THREE.Vector3(0, seatHeight + 8, -6),
    new THREE.Vector3(6.5, seatHeight + 7.5, -4),
  ]);
  const backRail = new THREE.Mesh(
    new THREE.TubeGeometry(backCurve, 16, 0.85, 8, false),
    backMat,
  );
  backRail.castShadow = true;
  stool.add(backRail);

  // Flared black metal hairpin legs
  const legAngles = [
    Math.PI / 4,
    (3 * Math.PI) / 4,
    (5 * Math.PI) / 4,
    (7 * Math.PI) / 4,
  ];
  legAngles.forEach((angle) => {
    const topRad = 4.8;
    const botRad = 7.0;
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(
        Math.cos(angle) * topRad,
        seatHeight - 0.5,
        Math.sin(angle) * topRad,
      ),
      new THREE.Vector3(
        Math.cos(angle) * (topRad + 1.1),
        seatHeight * 0.5,
        Math.sin(angle) * (topRad + 1.1),
      ),
      new THREE.Vector3(Math.cos(angle) * botRad, 0, Math.sin(angle) * botRad),
    ]);
    const leg = new THREE.Mesh(
      new THREE.TubeGeometry(legCurve, 12, 0.36, 8, false),
      darkMetalMat,
    );
    leg.castShadow = true;
    stool.add(leg);

    // Rubber foot glide at floor level
    const footGlide = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12),
      darkMetalMat,
    );
    footGlide.position.set(
      Math.cos(angle) * botRad,
      0.2,
      Math.sin(angle) * botRad,
    );
    stool.add(footGlide);
  });

  // Sturdy circular footrest ring at 8.5"
  const footRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.0, 0.32, 8, 28),
    darkMetalMat,
  );
  footRing.rotation.x = Math.PI / 2;
  footRing.position.set(0, 8.5, 0);
  footRing.castShadow = true;
  stool.add(footRing);

  return stool;
}

// Standalone Bar Stool
function buildBarStool(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  darkMetalMat: THREE.Material,
  obj?: DesignObject,
) {
  const stool = createLuxuryStool(darkMetalMat, h, 0, obj?.finishColor);
  stool.position.set(0, -h / 2, 0);
  group.add(stool);
}

// Architectural Dining Table (Rectangular or Round Pedestal)
function buildDiningTable(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  countertopMat: THREE.Material,
  darkMetalMat: THREE.Material,
  obj?: DesignObject,
) {
  const cid = (obj?.catalogId || "").toLowerCase();
  const isOval = cid.includes("oval");
  const isGlass = cid.includes("glass");
  const isFarmhouse = cid.includes("farmhouse") || cid.includes("trestle");
  const isBistro = cid.includes("bistro");
  const isRound =
    !isOval && (w === d || w < 50 || cid.includes("round") || isBistro);
  const topThick = isFarmhouse ? 3.2 : 2.0;
  let _dummyMat: any;

  const topMat = isGlass
    ? new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transmission: 0.88,
        opacity: 1,
        transparent: true,
        roughness: 0.06,
        ior: 1.5,
        metalness: 0.05,
      })
    : obj?.countertopDesign || obj?.secondaryColor
      ? countertopMat
      : obj?.finishColor
        ? new THREE.MeshStandardMaterial({
            color: new THREE.Color(obj.finishColor),
            roughness: 0.25,
          })
        : isFarmhouse
          ? new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.48 })
          : countertopMat;

  if (isOval) {
    const rx = w / 2;
    const rz = d / 2;
    const topGeom = new THREE.CylinderGeometry(rx, rx, topThick, 48);
    const top = new THREE.Mesh(topGeom, topMat);
    top.scale.set(1, 1, rz / rx);
    top.position.set(0, h / 2 - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    const legH = h - topThick;
    const legGeom = new THREE.CylinderGeometry(1.4, 0.8, legH, 16);
    const legX = rx * 0.65;
    const legZ = rz * 0.55;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, darkMetalMat);
      leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
      leg.castShadow = true;
      group.add(leg);
    });
    return;
  }

  if (isFarmhouse) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, topThick, d), topMat);
    top.position.set(0, h / 2 - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    const tx1 = -w * 0.32;
    const tx2 = w * 0.32;
    [tx1, tx2].forEach((tx) => {
      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 2.5, d * 0.75),
        topMat,
      );
      foot.position.set(tx, -h / 2 + 1.25, 0);
      foot.castShadow = true;
      group.add(foot);

      const topPlate = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 2.0, d * 0.7),
        topMat,
      );
      topPlate.position.set(tx, h / 2 - topThick - 1.0, 0);
      group.add(topPlate);

      const strutGeom = new THREE.BoxGeometry(2.6, h - 8, 2.6);
      const strut1 = new THREE.Mesh(strutGeom, topMat);
      strut1.position.set(tx, -1, 0);
      strut1.rotation.x = 0.42;
      strut1.castShadow = true;
      group.add(strut1);

      const strut2 = new THREE.Mesh(strutGeom, topMat);
      strut2.position.set(tx, -1, 0);
      strut2.rotation.x = -0.42;
      strut2.castShadow = true;
      group.add(strut2);
    });

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.68, 3.0, 2.2),
      topMat,
    );
    beam.position.set(0, -h / 2 + 6, 0);
    beam.castShadow = true;
    group.add(beam);
    return;
  }

  const isLiveEdge = cid.includes("live-edge") || cid.includes("live_edge");
  if (isLiveEdge) {
    const liveEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x4a2c17,
      roughness: 0.38,
    });
    // Natural Bookmatched Slab Top with Chamfer
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 3.0, d), liveEdgeMat);
    top.position.set(0, h / 2 - 1.5, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    // Matte Black Steel Heavy Trapezoid Runner Legs
    const legThick = 2.4;
    const legW = d * 0.75;
    const legH = h - 3.0;
    [-w * 0.35, w * 0.35].forEach((lx) => {
      // Top runner
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(legThick, 1.5, legW),
        darkMetalMat,
      );
      topBar.position.set(lx, h / 2 - 3.0 - 0.75, 0);
      group.add(topBar);
      // Bottom runner
      const botBar = new THREE.Mesh(
        new THREE.BoxGeometry(legThick, 1.5, legW),
        darkMetalMat,
      );
      botBar.position.set(lx, -h / 2 + 0.75, 0);
      group.add(botBar);
      // 2 Angled side struts
      const side1 = new THREE.Mesh(
        new THREE.BoxGeometry(legThick, legH - 2, 1.6),
        darkMetalMat,
      );
      side1.position.set(lx, -1.5, -legW * 0.42);
      side1.rotation.x = -0.12;
      group.add(side1);
      const side2 = new THREE.Mesh(
        new THREE.BoxGeometry(legThick, legH - 2, 1.6),
        darkMetalMat,
      );
      side2.position.set(lx, -1.5, legW * 0.42);
      side2.rotation.x = 0.12;
      group.add(side2);
    });
    return;
  }

  _dummyMat =
    obj?.countertopDesign || obj?.secondaryColor
      ? countertopMat
      : obj?.finishColor
        ? new THREE.MeshStandardMaterial({
            color: new THREE.Color(obj.finishColor),
            roughness: 0.25,
          })
        : countertopMat;

  if (isRound) {
    const radius = w / 2;
    /*

  const brassColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0xd4af37);
  const frameMat = new THREE.MeshStandardMaterial({
    color: brassColor,
    metalness: 0.88,
    roughness: 0.22,
  });

  // 1. Solid rear backplate (prevents see-through wall glitches)
  const backMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.4, 48), backMat);
  backPlate.rotation.x = Math.PI / 2;
  backPlate.position.set(0, 0, -frameThick / 2 + 0.2);
  group.add(backPlate);

  // 2. Outer Satin Brass Bezel / Rim Cylinder
  const outerRim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, frameThick, 48, 1, true),
    frameMat
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.set(0, 0, 0);
  outerRim.castShadow = true;
  group.add(outerRim);

  // 3. Front Molded Brass Face Frame Ring
  const ringGeom = new THREE.RingGeometry(radius - rimBorder, radius, 48);
  const frontRing = new THREE.Mesh(ringGeom, frameMat);
  frontRing.position.set(0, 0, frameThick / 2);
  frontRing.castShadow = true;
  group.add(frontRing);

  // 4. Inner Shadow Reveal Groove (between brass rim and mirror glass)
  const revealMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const revealRing = new THREE.Mesh(new THREE.RingGeometry(radius - rimBorder - 0.25, radius - rimBorder, 48), revealMat);
  revealRing.position.set(0, 0, frameThick / 2 - 0.1);
  group.add(revealRing);

  // 5. Photorealistic Mirror Glass Face with High-Gloss Sheen & Diagonal Reflection Glare
  const mirrorTex = createMirrorGlassTexture("round");
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({ map: mirrorTex, color: 0xffffff, roughness: 0.08, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.04, reflectivity: 0.95 }); const _oldMirrorMat = ({
    map: mirrorTex,
    color: 0xffffff,
    metalness: 0.85,
    roughness: 0.08,
  });

  const mirrorFace = new THREE.Mesh(
    new THREE.CircleGeometry(radius - rimBorder - 0.2, 48),
    mirrorGlassMat
  );
  mirrorFace.position.set(0, 0, frameThick / 2 - 0.08);
  group.add(mirrorFace);

  // 6. Sculptural Brass Top Hanging Ring / Wall Cleat (matches luxury artisan mirrors)
  const mountRing = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.35, 12, 24), frameMat);
  mountRing.position.set(0, radius + 1.2, frameThick / 2 - 0.2);
  group.add(mountRing);
  return;
  */
    // Round quartz/marble or walnut tabletop
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, topThick, 36),
      topMat,
    );
    top.position.set(0, h / 2 - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    // Central architectural fluted column
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 4.5, h - topThick - 1.2, 24),
      darkMetalMat,
    );
    col.position.set(0, -h / 2 + (h - topThick - 1.2) / 2 + 1.2, 0);
    col.castShadow = true;
    group.add(col);

    // Fluted pedestal base ring
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.7, radius * 0.75, 1.2, 32),
      darkMetalMat,
    );
    base.position.set(0, -h / 2 + 0.6, 0);
    base.castShadow = true;
    group.add(base);
  } else {
    // Solid rectangular table slab
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, topThick, d), topMat);
    top.position.set(0, h / 2 - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    // 4 Architectural tapered legs
    const legH = h - topThick;
    const legGeom = new THREE.CylinderGeometry(1.4, 0.9, legH, 16);
    const legX = w / 2 - 4.5;
    const legZ = d / 2 - 4.5;

    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, darkMetalMat);
      leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
      leg.castShadow = true;
      group.add(leg);
    });

    // Perimeter apron rails under tabletop
    const railX = new THREE.Mesh(
      new THREE.BoxGeometry(w - 9, 2.6, 1.0),
      darkMetalMat,
    );
    railX.position.set(0, h / 2 - topThick - 1.3, d / 2 - 4.5);
    group.add(railX);

    const railX2 = railX.clone();
    railX2.position.z = -d / 2 + 4.5;
    group.add(railX2);

    const railZ = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 2.6, d - 9),
      darkMetalMat,
    );
    railZ.position.set(w / 2 - 4.5, h / 2 - topThick - 1.3, 0);
    group.add(railZ);

    const railZ2 = railZ.clone();
    railZ2.position.x = -w / 2 + 4.5;
    group.add(railZ2);
  }
}

// Architectural American Dining Chair Styles
function buildDiningChair(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  darkMetalMat: THREE.Material,
  obj?: DesignObject,
) {
  const cid = (obj?.catalogId || "").toLowerCase();
  const cname = (obj?.name || "").toLowerCase();
  const isWindsor =
    cid.includes("windsor") ||
    (cid.includes("wood") && !cid.includes("wishbone")) ||
    cname.includes("windsor");
  const isShaker =
    cid.includes("shaker") ||
    cid.includes("ladderback") ||
    cid.includes("wishbone") ||
    cname.includes("shaker");
  const isCrossback =
    cid.includes("crossback") ||
    cid.includes("x-back") ||
    cname.includes("crossback") ||
    cname.includes("x-back");
  const isBoucle =
    cid.includes("boucle") ||
    cid.includes("barrel") ||
    cname.includes("barrel");
  const isVelvet =
    cid.includes("velvet") ||
    cid.includes("wingback") ||
    cname.includes("wingback");
  const seatH = 18;
  const legH = seatH - 2.5;

  // 1. AMERICAN WINDSOR SPINDLE CHAIR (Continuous steam-bent bow back, 7 slender spindles, carved saddle seat)
  if (isWindsor) {
    const windsorWood = new THREE.MeshStandardMaterial({
      color: 0x4a2c17,
      roughness: 0.42,
    });
    // Splayed turned legs with H-stretcher
    const legGeom = new THREE.CylinderGeometry(0.65, 0.4, legH, 12);
    const legX = w / 2 - 2.8;
    const legZ = d / 2 - 2.8;
    [
      { x: legX, z: legZ, rx: 0.08, rz: -0.08 },
      { x: -legX, z: legZ, rx: 0.08, rz: 0.08 },
      { x: legX, z: -legZ, rx: -0.08, rz: -0.08 },
      { x: -legX, z: -legZ, rx: -0.08, rz: 0.08 },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, windsorWood);
      leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
      leg.rotation.x = pos.rx;
      leg.rotation.z = pos.rz;
      leg.castShadow = true;
      group.add(leg);
    });

    // Turned H-stretcher between legs
    const stretchGeom = new THREE.CylinderGeometry(0.35, 0.35, d - 4, 8);
    const stretchL = new THREE.Mesh(stretchGeom, windsorWood);
    stretchL.rotation.x = Math.PI / 2;
    stretchL.position.set(-legX + 1, -h / 2 + legH * 0.35, 0);
    group.add(stretchL);
    const stretchR = new THREE.Mesh(stretchGeom, windsorWood);
    stretchR.rotation.x = Math.PI / 2;
    stretchR.position.set(legX - 1, -h / 2 + legH * 0.35, 0);
    group.add(stretchR);
    const centerStretch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, w - 4, 8),
      windsorWood,
    );
    centerStretch.rotation.z = Math.PI / 2;
    centerStretch.position.set(0, -h / 2 + legH * 0.35, 0);
    group.add(centerStretch);

    // Carved solid wood saddle seat with beveled edges
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 2.2, d - 1),
      windsorWood,
    );
    seat.position.set(0, -h / 2 + legH + 1.1, 0);
    seat.castShadow = true;
    group.add(seat);

    // Continuous steam-bent bow back hoop arching over chair
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w * 0.42, -h / 2 + seatH + 1, -d * 0.35),
      new THREE.Vector3(-w * 0.4, -h / 2 + seatH + 10, -d * 0.38),
      new THREE.Vector3(0, -h / 2 + seatH + 16, -d * 0.42),
      new THREE.Vector3(w * 0.4, -h / 2 + seatH + 10, -d * 0.38),
      new THREE.Vector3(w * 0.42, -h / 2 + seatH + 1, -d * 0.35),
    ]);
    const bowMesh = new THREE.Mesh(
      new THREE.TubeGeometry(bowCurve, 32, 0.6, 8, false),
      windsorWood,
    );
    bowMesh.castShadow = true;
    group.add(bowMesh);

    // 7 Delicate slender turned vertical spindles
    const spindleGeom = new THREE.CylinderGeometry(0.22, 0.22, 14, 8);
    const spindleXs = [-6, -4, -2, 0, 2, 4, 6];
    spindleXs.forEach((sx) => {
      const spindle = new THREE.Mesh(spindleGeom, windsorWood);
      const ratio = 1 - Math.abs(sx) / 8;
      const sh = 11 + ratio * 4;
      spindle.scale.set(1, sh / 14, 1);
      spindle.position.set(sx, -h / 2 + seatH + sh / 2 + 1, -d * 0.38);
      group.add(spindle);
    });
    return;
  }

  // 2. AMERICAN SHAKER LADDERBACK CHAIR (Carved acorn finials, 3 steam-bent ladder slats, woven rush seat)
  if (isShaker) {
    const shakerWood = new THREE.MeshStandardMaterial({
      color: 0x9a3412,
      roughness: 0.48,
    });
    const rushSeatMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.75,
    });

    // 2 Tall turned rear posts with carved acorn finials
    const postH = h - 2;
    const postGeom = new THREE.CylinderGeometry(0.65, 0.65, postH, 12);
    const postZ = -d / 2 + 1.2;
    [-w / 2 + 2, w / 2 - 2].forEach((px) => {
      const post = new THREE.Mesh(postGeom, shakerWood);
      post.position.set(px, -h / 2 + postH / 2, postZ);
      post.castShadow = true;
      group.add(post);

      // Carved Shaker Acorn Finial
      const finialBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.5, 0.8, 12),
        shakerWood,
      );
      finialBase.position.set(px, -h / 2 + postH + 0.4, postZ);
      group.add(finialBase);
      const acorn = new THREE.Mesh(
        new THREE.SphereGeometry(0.7, 12, 10),
        shakerWood,
      );
      acorn.scale.set(1, 1.4, 1);
      acorn.position.set(px, -h / 2 + postH + 1.2, postZ);
      group.add(acorn);
    });

    // 2 Front turned legs
    const frontLegGeom = new THREE.CylinderGeometry(0.65, 0.5, legH, 12);
    [-w / 2 + 2, w / 2 - 2].forEach((px) => {
      const fLeg = new THREE.Mesh(frontLegGeom, shakerWood);
      fLeg.position.set(px, -h / 2 + legH / 2, d / 2 - 2);
      fLeg.castShadow = true;
      group.add(fLeg);
    });

    // Natural woven splint / rush seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 2.5, d - 1),
      rushSeatMat,
    );
    seat.position.set(0, -h / 2 + legH + 1.25, 0);
    seat.castShadow = true;
    group.add(seat);

    // 3 Steam-bent horizontal ladder rungs
    const rungGeom = new THREE.BoxGeometry(w - 4, 1.6, 0.5);
    [seatH + 4, seatH + 8, seatH + 12].forEach((rh) => {
      const rung = new THREE.Mesh(rungGeom, shakerWood);
      rung.position.set(0, -h / 2 + rh, postZ);
      group.add(rung);
    });
    return;
  }

  // 3. AMERICAN FARMHOUSE X-BACK CHAIR (Rustic oak timber, steam-bent arch, crossing diagonal X-slats)
  if (isCrossback) {
    const oakWood = new THREE.MeshStandardMaterial({
      color: 0x6e4726,
      roughness: 0.52,
    });
    const caneMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.7,
    });

    // 4 Sturdy timber legs
    const legGeom = new THREE.BoxGeometry(1.4, legH, 1.4);
    const legX = w / 2 - 2.5;
    const legZ = d / 2 - 2.5;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, oakWood);
      leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
      leg.castShadow = true;
      group.add(leg);
    });

    // Woven rattan cane seat pad
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 2.6, d - 1),
      caneMat,
    );
    seat.position.set(0, -h / 2 + legH + 1.3, 0);
    seat.castShadow = true;
    group.add(seat);

    // Steam-bent top arch crest rail
    const backZ = -d / 2 + 1.2;
    const topArch = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 2.2, 1.4),
      oakWood,
    );
    topArch.position.set(0, -h / 2 + h - 1.5, backZ);
    group.add(topArch);

    // Back upright frame posts
    const backPostH = h - seatH;
    [-w / 2 + 2.5, w / 2 - 2.5].forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, backPostH, 1.2),
        oakWood,
      );
      post.position.set(px, -h / 2 + seatH + backPostH / 2, backZ);
      group.add(post);
    });

    // Crossed Diagonal X-Slats in backrest
    const xLen = Math.sqrt((w - 5) ** 2 + (backPostH - 3) ** 2);
    const xGeom = new THREE.BoxGeometry(1.2, xLen, 0.4);
    const xAngle = Math.atan2(backPostH - 3, w - 5);
    const slat1 = new THREE.Mesh(xGeom, oakWood);
    slat1.position.set(0, -h / 2 + seatH + backPostH / 2, backZ);
    slat1.rotation.z = Math.PI / 2 - xAngle;
    group.add(slat1);

    const slat2 = new THREE.Mesh(xGeom, oakWood);
    slat2.position.set(0, -h / 2 + seatH + backPostH / 2, backZ);
    slat2.rotation.z = -(Math.PI / 2 - xAngle);
    group.add(slat2);
    return;
  }

  // 4. AMERICAN MID-CENTURY BARREL CHAIR (Textured cream bouclé tub back, splayed steel legs with brass feet)
  if (isBoucle) {
    const boucleColor = obj?.finishColor
      ? new THREE.Color(obj.finishColor)
      : new THREE.Color(0xfaf7f2);
    const boucleMat = new THREE.MeshStandardMaterial({
      color: boucleColor,
      roughness: 0.95,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.85,
      roughness: 0.25,
    });

    // 4 Splayed legs with brass ball feet
    const legGeom = new THREE.CylinderGeometry(0.55, 0.35, legH, 12);
    const legX = w / 2 - 2.8;
    const legZ = d / 2 - 2.8;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, darkMetalMat);
      leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
      leg.castShadow = true;
      group.add(leg);

      const brassFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.35, 1.8, 12),
        brassMat,
      );
      brassFoot.position.set(pos.x, -h / 2 + 0.9, pos.z);
      group.add(brassFoot);
    });

    // Plush circular bouclé seat cushion
    const seat = new THREE.Mesh(
      new THREE.CylinderGeometry((w - 2) / 2, (w - 2) / 2, 3.4, 28),
      boucleMat,
    );
    seat.position.set(0, -h / 2 + legH + 1.7, 0);
    seat.castShadow = true;
    group.add(seat);

    // Continuous curved tub barrel backrest
    const barrelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w * 0.46, -h / 2 + seatH + 4, d * 0.25),
      new THREE.Vector3(-w * 0.45, -h / 2 + seatH + 9, -d * 0.3),
      new THREE.Vector3(0, -h / 2 + seatH + 10, -d * 0.42),
      new THREE.Vector3(w * 0.45, -h / 2 + seatH + 9, -d * 0.3),
      new THREE.Vector3(w * 0.46, -h / 2 + seatH + 4, d * 0.25),
    ]);
    const barrelMesh = new THREE.Mesh(
      new THREE.TubeGeometry(barrelCurve, 28, 1.8, 12, false),
      boucleMat,
    );
    barrelMesh.castShadow = true;
    group.add(barrelMesh);
    return;
  }

  // 5. AMERICAN MODERN WINGBACK DINING CHAIR (Plush velvet, supportive wings, brass tapered legs)
  if (isVelvet) {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.8,
      roughness: 0.22,
    });
    const velvetColor = obj?.finishColor
      ? new THREE.Color(obj.finishColor)
      : new THREE.Color(0x065f46);
    const velvetMat = new THREE.MeshStandardMaterial({
      color: velvetColor,
      roughness: 0.85,
    });

    const legGeom = new THREE.CylinderGeometry(0.55, 0.35, legH, 12);
    const legX = w / 2 - 2.5;
    const legZ = d / 2 - 2.5;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, brassMat);
      leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
      leg.castShadow = true;
      group.add(leg);
    });

    // Plush velvet seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 3.2, d - 1),
      velvetMat,
    );
    seat.position.set(0, -h / 2 + legH + 1.6, 0);
    seat.castShadow = true;
    group.add(seat);

    // Flared wingback backrest
    const barrelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w * 0.46, -h / 2 + seatH + 6, d * 0.2),
      new THREE.Vector3(-w * 0.45, -h / 2 + seatH + 11, -d * 0.3),
      new THREE.Vector3(0, -h / 2 + seatH + 13, -d * 0.4),
      new THREE.Vector3(w * 0.45, -h / 2 + seatH + 11, -d * 0.3),
      new THREE.Vector3(w * 0.46, -h / 2 + seatH + 6, d * 0.2),
    ]);
    const barrelMesh = new THREE.Mesh(
      new THREE.TubeGeometry(barrelCurve, 24, 1.4, 10, false),
      velvetMat,
    );
    barrelMesh.castShadow = true;
    group.add(barrelMesh);
    return;
  }

  // 6. DEFAULT AMERICAN UPHOLSTERED DINING CHAIR (Ergonomic cushion, tapered legs with brass accents, contoured back)
  const legGeom = new THREE.CylinderGeometry(0.75, 0.45, legH, 12);
  const legX = w / 2 - 2.5;
  const legZ = d / 2 - 2.5;

  [
    { x: legX, z: legZ },
    { x: -legX, z: legZ },
    { x: legX, z: -legZ },
    { x: -legX, z: -legZ },
  ].forEach((pos) => {
    const leg = new THREE.Mesh(legGeom, darkMetalMat);
    leg.position.set(pos.x, -h / 2 + legH / 2, pos.z);
    leg.castShadow = true;
    group.add(leg);
  });

  const cushionColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0xf1f5f9);
  const cushionMat = new THREE.MeshStandardMaterial({
    color: cushionColor,
    roughness: 0.65,
    metalness: 0.05,
  });
  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(w - 1, 2.8, d - 1),
    cushionMat,
  );
  cushion.position.set(0, -h / 2 + legH + 1.4, 0);
  cushion.castShadow = true;
  group.add(cushion);

  const backMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
  });
  const backH = h - seatH;
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w - 2, backH, 1.6),
    backMat,
  );
  backPanel.position.set(0, -h / 2 + seatH + backH / 2, -d / 2 + 1.2);
  backPanel.castShadow = true;
  group.add(backPanel);
}

// Dining table geometry, with attached seating for cataloged dining sets.
function buildDiningSet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  countertopMat: THREE.Material,
  darkMetalMat: THREE.Material,
  obj?: DesignObject,
) {
  const topThick = 2.0;
  let _dummyMat: any;
  const topMat =
    obj?.countertopDesign || obj?.secondaryColor
      ? countertopMat
      : obj?.finishColor
        ? new THREE.MeshStandardMaterial({
            color: new THREE.Color(obj.finishColor),
            roughness: 0.35,
          })
        : new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.38 });
  const cid = (obj?.catalogId || "").toLowerCase();
  const isOval = cid.includes("oval");
  const isBistro = cid.includes("bistro");
  const isRound = !isOval && !isBistro && cid.includes("round");
  const isCounter = cid.includes("counter");
  const hasAttachedSeating =
    obj?.subcategory === "dining_set" ||
    cid.includes("set") ||
    (obj as any)?.renderType?.includes("dining_set");

  if (isOval) {
    const tableW = Math.round(w * 0.84);
    const tableD = Math.round(d * 0.54);
    const tableH = 30;

    const rx = tableW / 2;
    const rz = tableD / 2;

    const tableGroup = new THREE.Group();
    const topGeom = new THREE.CylinderGeometry(rx, rx, topThick, 48);
    const top = new THREE.Mesh(topGeom, topMat);
    top.scale.set(1, 1, rz / rx);
    top.position.set(0, tableH - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    const legH = tableH - topThick;
    const legGeom = new THREE.CylinderGeometry(1.2, 0.75, legH, 16);
    const legX = rx * 0.65;
    const legZ = rz * 0.55;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, darkMetalMat);
      leg.position.set(pos.x, legH / 2, pos.z);
      leg.castShadow = true;
      tableGroup.add(leg);
    });

    tableGroup.position.set(0, -h / 2, 0);
    group.add(tableGroup);

    if (hasAttachedSeating) {
      const chairZDist = rz + 1.2;
      const spacing = (tableW - 16) / 2;
      const startX = -(tableW - 16) / 2;
      for (let i = 0; i < 3; i++) {
        const cx = startX + i * spacing;
        const chairN = new THREE.Group();
        buildDiningChair(chairN, 15, 32, 14, darkMetalMat, obj);
        chairN.rotation.y = 0;
        chairN.position.set(cx, -h / 2 + 16, -chairZDist);
        group.add(chairN);

        const chairS = new THREE.Group();
        buildDiningChair(chairS, 15, 32, 14, darkMetalMat, obj);
        chairS.rotation.y = Math.PI;
        chairS.position.set(cx, -h / 2 + 16, chairZDist);
        group.add(chairS);
      }
    }
  } else if (isRound) {
    const tableR = Math.min(w, d) * 0.32;
    const tableH = 30;

    const tableGroup = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(tableR, tableR, topThick, 36),
      topMat,
    );
    top.position.set(0, tableH - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 4.0, tableH - topThick - 1.2, 24),
      darkMetalMat,
    );
    col.position.set(0, (tableH - topThick - 1.2) / 2 + 1.2, 0);
    col.castShadow = true;
    tableGroup.add(col);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(tableR * 0.65, tableR * 0.7, 1.2, 32),
      darkMetalMat,
    );
    base.position.set(0, 0.6, 0);
    base.castShadow = true;
    tableGroup.add(base);

    tableGroup.position.set(0, -h / 2, 0);
    group.add(tableGroup);

    if (hasAttachedSeating) {
      const chairDist = tableR + 1.0;
      for (let ci = 0; ci < 4; ci++) {
        const angle = (ci * Math.PI) / 2;
        const chairGroup = new THREE.Group();
        buildDiningChair(chairGroup, 15, 32, 14, darkMetalMat, obj);
        chairGroup.rotation.y = angle + Math.PI;
        chairGroup.position.set(
          Math.sin(angle) * chairDist,
          -h / 2 + 16,
          Math.cos(angle) * chairDist,
        );
        group.add(chairGroup);
      }
    }
  } else if (isBistro) {
    const tableW = Math.round(w * 0.56);
    const tableD = Math.round(d * 0.56);
    const tableH = 30;

    const tableGroup = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(tableW, topThick, tableD),
      topMat,
    );
    top.position.set(0, tableH - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    const legH = tableH - topThick;
    const legGeom = new THREE.CylinderGeometry(1.0, 0.65, legH, 16);
    const legX = tableW / 2 - 2.5;
    const legZ = tableD / 2 - 2.5;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, darkMetalMat);
      leg.position.set(pos.x, legH / 2, pos.z);
      leg.castShadow = true;
      tableGroup.add(leg);
    });

    tableGroup.position.set(0, -h / 2, 0);
    group.add(tableGroup);

    if (hasAttachedSeating) {
      const chairZDist = tableD / 2 + 1.2;
      const chairN = new THREE.Group();
      buildDiningChair(chairN, 15, 32, 14, darkMetalMat, obj);
      chairN.rotation.y = 0;
      chairN.position.set(0, -h / 2 + 16, -chairZDist);
      group.add(chairN);

      const chairS = new THREE.Group();
      buildDiningChair(chairS, 15, 32, 14, darkMetalMat, obj);
      chairS.rotation.y = Math.PI;
      chairS.position.set(0, -h / 2 + 16, chairZDist);
      group.add(chairS);
    }
  } else {
    const tableW = Math.round(w * 0.86);
    const tableD = Math.round(d * 0.54);
    const tableH = isCounter ? 36 : 30;

    const tableGroup = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(tableW, topThick, tableD),
      topMat,
    );
    top.position.set(0, tableH - topThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    const legH = tableH - topThick;
    const legGeom = new THREE.CylinderGeometry(1.2, 0.75, legH, 16);
    const legX = tableW / 2 - 3.2;
    const legZ = tableD / 2 - 3.2;
    [
      { x: legX, z: legZ },
      { x: -legX, z: legZ },
      { x: legX, z: -legZ },
      { x: -legX, z: -legZ },
    ].forEach((pos) => {
      const leg = new THREE.Mesh(legGeom, darkMetalMat);
      leg.position.set(pos.x, legH / 2, pos.z);
      leg.castShadow = true;
      tableGroup.add(leg);
    });

    tableGroup.position.set(0, -h / 2, 0);
    group.add(tableGroup);

    if (hasAttachedSeating) {
      const chairZDist = tableD / 2 + 1.2;
      const chairsPerSide = isCounter ? 2 : 3;
      const spacing = (tableW - 16) / Math.max(1, chairsPerSide - 1);
      const startX = -(tableW - 16) / 2;

      for (let i = 0; i < chairsPerSide; i++) {
        const cx = startX + i * spacing;

        if (isCounter) {
          const stoolN = createLuxuryStool(darkMetalMat, 25, 0, obj?.finishColor);
          stoolN.position.set(cx, -h / 2, -chairZDist);
          group.add(stoolN);

          const stoolS = createLuxuryStool(
            darkMetalMat,
            25,
            Math.PI,
            obj?.finishColor,
          );
          stoolS.position.set(cx, -h / 2, chairZDist);
          group.add(stoolS);
        } else {
          const chairN = new THREE.Group();
          buildDiningChair(chairN, 15, 32, 14, darkMetalMat, obj);
          chairN.rotation.y = 0;
          chairN.position.set(cx, -h / 2 + 16, -chairZDist);
          group.add(chairN);

          const chairS = new THREE.Group();
          buildDiningChair(chairS, 15, 32, 14, darkMetalMat, obj);
          chairS.rotation.y = Math.PI;
          chairS.position.set(cx, -h / 2 + 16, chairZDist);
          group.add(chairS);
        }
      }
    }
  }
}

// Architectural Stainless Steel Chimney Range Hood (Mounts on wall, reaches ceiling)
// â”€â”€ Chimney pyramid canopy helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function _chimneyPyramidCanopy(
  wBottom: number,
  dBottom: number,
  wTop: number,
  dTop: number,
  yBottom: number,
  yTop: number,
  material: THREE.Material,
): THREE.Mesh {
  const vBL = [-wBottom / 2, yBottom, dBottom / 2];
  const vBR = [wBottom / 2, yBottom, dBottom / 2];
  const vBBL = [-wBottom / 2, yBottom, -dBottom / 2];
  const vBBR = [wBottom / 2, yBottom, -dBottom / 2];
  const vTL = [-wTop / 2, yTop, -dBottom / 2 + dTop];
  const vTR = [wTop / 2, yTop, -dBottom / 2 + dTop];
  const vTBL = [-wTop / 2, yTop, -dBottom / 2];
  const vTBR = [wTop / 2, yTop, -dBottom / 2];
  const verts = new Float32Array([
    ...vBL,
    ...vBR,
    ...vTR,
    ...vBL,
    ...vTR,
    ...vTL,
    ...vBBL,
    ...vBL,
    ...vTL,
    ...vBBL,
    ...vTL,
    ...vTBL,
    ...vBR,
    ...vBBR,
    ...vTBR,
    ...vBR,
    ...vTBR,
    ...vTR,
    ...vBBR,
    ...vBBL,
    ...vTBL,
    ...vBBR,
    ...vTBL,
    ...vTBR,
  ]);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  return mesh;
}

function _chimneyBaffles(
  group: THREE.Group,
  w: number,
  d: number,
  bottomY: number,
  count: number = 2,
) {
  const bMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.3,
    roughness: 0.25,
  });
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.28,
    roughness: 0.35,
  });
  const fw = (w - 4 - (count - 1) * 0.8) / count;
  const fd = d - 3.5;
  const startX = -w / 2 + 2 + fw / 2;
  for (let fi = 0; fi < count; fi++) {
    const fx = startX + fi * (fw + 0.8);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.35, fd), bMat);
    tray.position.set(fx, bottomY + 0.25, 0);
    group.add(tray);
    const numSlats = Math.max(3, Math.floor(fd / 3.5));
    for (let s = 0; s < numSlats; s++) {
      const sz = -fd / 2 + 1.2 + (s * (fd - 2.4)) / Math.max(1, numSlats - 1);
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(fw - 0.8, 0.15, 0.45),
        slatMat,
      );
      slat.position.set(fx, bottomY + 0.12, sz);
      group.add(slat);
    }
  }
}

function _chimneyLights(
  group: THREE.Group,
  lights: { x: number; z: number; heat?: boolean }[],
  bottomY: number,
) {
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.3,
  });
  const taskMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e5,
    emissive: 0xffedd5,
    emissiveIntensity: 1.8,
  });
  const heatMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 2.4,
  });
  lights.forEach((lp) => {
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.25, 16),
      bezelMat,
    );
    bezel.position.set(lp.x, bottomY + 0.16, lp.z);
    group.add(bezel);
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.28, 16),
      lp.heat ? heatMat : taskMat,
    );
    glow.position.set(lp.x, bottomY + 0.13, lp.z);
    group.add(glow);
  });
}

// Architectural Chimney Range Hood â€” 6 distinct catalog models
function buildRangeHood(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  obj?: DesignObject,
  cabinetMat?: THREE.Material,
  brassMat?: THREE.Material,
) {
  const bottomY = -h / 2;
  const topY = h / 2;

  const cid = (obj?.catalogId || "").toLowerCase();
  const cName = (obj?.name || "").toLowerCase();
  const style = (obj?.applianceStyle || "").toLowerCase();

  const isPro =
    cid.includes("pro") ||
    cid.includes("-48") ||
    style === "pro_hood" ||
    w >= 44;
  const isGlass =
    !isPro &&
    (style === "curved_glass_hood" ||
      cid.includes("glass") ||
      cName.includes("glass canopy"));
  const isWood =
    !isPro &&
    (style === "rustic_wood_hood" ||
      cid.includes("wood") ||
      cid.includes("mantel") ||
      cName.includes("wood") ||
      cName.includes("mantel") ||
      cName.includes("shiplap"));
  const isBrass =
    !isPro &&
    !isGlass &&
    !isWood &&
    (cid.includes("brass") || cName.includes("brass"));
  const isTBox =
    !isPro &&
    !isGlass &&
    !isWood &&
    !isBrass &&
    (style === "t_box_hood" || cid.includes("tbox") || cid.includes("t-box"));

  const ductW = Math.max(12, Math.min(18, w * 0.44));
  const ductD = Math.max(10, Math.min(14, d * 0.58));

  // High-performance Three.js architectural materials (tuned for diffuse light without envMap)
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.28,
    roughness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
  });
  const goldMat =
    brassMat ||
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.38,
      roughness: 0.22,
      emissive: 0x78350f,
      emissiveIntensity: 0.12,
    });

  const addTouchButtons = (
    bw: number,
    by: number,
    bz: number,
    count: number,
    mat: THREE.Material,
  ) => {
    for (let i = 0; i < count; i++) {
      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.1, 8),
        i === Math.floor(count / 2)
          ? new THREE.MeshStandardMaterial({
              color: 0x38bdf8,
              emissive: 0x0284c7,
              emissiveIntensity: 1.2,
            })
          : mat,
      );
      btn.rotation.x = Math.PI / 2;
      btn.position.set(-bw / 2 + (bw / count) * (i + 0.5), by, bz);
      group.add(btn);
    }
  };

  // â”€â”€ CURVED GLASS CANOPY â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (isGlass) {
    // 3D Sweeping Arched Tempered Glass Canopy (Wings curve downwards on left & right)
    const archShape = new THREE.Shape();
    const archRise = 3.0;
    const glassThick = 0.55;
    archShape.moveTo(-w / 2, -0.8);
    archShape.quadraticCurveTo(0, archRise, w / 2, -0.8);
    archShape.lineTo(w / 2, -0.8 - glassThick);
    archShape.quadraticCurveTo(
      0,
      archRise - glassThick,
      -w / 2,
      -0.8 - glassThick,
    );
    archShape.closePath();

    const glassDepth = d * 0.82;
    const glassGeom = new THREE.ExtrudeGeometry(archShape, {
      depth: glassDepth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    glassGeom.translate(0, 0, -glassDepth / 2);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: true,
    });
    const glassMesh = new THREE.Mesh(glassGeom, glassMat);
    glassMesh.position.set(0, bottomY + 2.0, 0.4);
    glassMesh.castShadow = true;
    group.add(glassMesh);

    // Polished stainless edge clips on the curved glass wings
    [-w / 2 + 0.3, w / 2 - 0.3].forEach((clipX) => {
      const clip = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.8, glassDepth + 0.4),
        steelMat,
      );
      clip.position.set(clipX, bottomY + 1.2 - 0.2, 0.4);
      group.add(clip);
    });

    // Central Brushed Stainless Motor Housing Pod
    const podW = ductW + 2.5;
    const podH = 3.6;
    const podD = ductD + 2.0;
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(podW, podH, podD),
      steelMat,
    );
    pod.position.set(0, bottomY + 2.8, -d / 2 + podD / 2);
    pod.castShadow = true;
    group.add(pod);

    // Front Control Panel on Motor Pod
    const ctrlW = podW * 0.75;
    const ctrl = new THREE.Mesh(
      new THREE.BoxGeometry(ctrlW, 0.9, 0.18),
      darkMat,
    );
    ctrl.position.set(0, bottomY + 2.8, -d / 2 + podD + 0.09);
    group.add(ctrl);
    addTouchButtons(
      ctrlW * 0.85,
      bottomY + 2.8,
      -d / 2 + podD + 0.2,
      3,
      darkMat,
    );

    // Vertical Stainless Chimney Flue
    const flueH = topY - (bottomY + 4.5);
    const flue = new THREE.Mesh(
      new THREE.BoxGeometry(ductW, flueH, ductD),
      steelMat,
    );
    flue.position.set(0, bottomY + 4.5 + flueH / 2, -d / 2 + ductD / 2);
    flue.castShadow = true;
    group.add(flue);

    // Ceiling Collar
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(ductW + 1.2, 1.4, ductD + 0.8),
      steelMat,
    );
    collar.position.set(0, topY - 0.7, -d / 2 + ductD / 2);
    group.add(collar);

    _chimneyBaffles(group, ductW - 1, ductD - 1, bottomY + 0.8, 1);
    _chimneyLights(
      group,
      [
        { x: -w * 0.28, z: 0.4 },
        { x: w * 0.28, z: 0.4 },
      ],
      bottomY + 0.6,
    );
    return;
  }

  // â”€â”€ RUSTIC WOOD SHIPLAP â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (isWood) {
    const woodColor = obj?.finishColor
      ? new THREE.Color(obj.finishColor)
      : new THREE.Color(0xb45309);
    const woodMat =
      cabinetMat ||
      new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.52 });
    const beamDarkMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.6,
    });

    // 1. Chunky Solid Timber Beam Mantle at bottom
    const mantleH = 4.2;
    const mantle = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.8, mantleH, d + 1.2),
      woodMat,
    );
    mantle.position.set(0, bottomY + mantleH / 2, 0.6);
    mantle.castShadow = true;
    group.add(mantle);

    // 2. Beveled Top Ledge above mantle
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(w + 2.4, 0.9, d + 1.8),
      woodMat,
    );
    ledge.position.set(0, bottomY + mantleH + 0.45, 0.6);
    ledge.castShadow = true;
    group.add(ledge);

    // 3. Tiered Shiplap Shaft with stepped plank relief
    const shaftW = w * 0.76;
    const shaftD = d * 0.84;
    const shaftStartY = bottomY + mantleH + 0.9;
    const shaftH = topY - shaftStartY;
    const numPlanks = Math.max(3, Math.floor(shaftH / 5.2));
    const plankH = (shaftH - 1.8) / numPlanks;

    for (let p = 0; p < numPlanks; p++) {
      const py = shaftStartY + p * plankH + plankH / 2;
      const plankRelief = p % 2 === 0 ? 0.35 : 0;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(shaftW, plankH - 0.3, shaftD + plankRelief),
        woodMat,
      );
      plank.position.set(0, py, -d / 2 + (shaftD + plankRelief) / 2);
      plank.castShadow = true;
      group.add(plank);

      // Dark shadow groove line between planks
      if (p > 0) {
        const groove = new THREE.Mesh(
          new THREE.BoxGeometry(shaftW + 0.1, 0.28, 0.25),
          beamDarkMat,
        );
        groove.position.set(0, shaftStartY + p * plankH, -d / 2 + shaftD + 0.1);
        group.add(groove);
      }
    }

    // 4. Top Crown Molding Collar at Ceiling
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(shaftW + 2.2, 1.8, shaftD + 1.4),
      woodMat,
    );
    crown.position.set(0, topY - 0.9, -d / 2 + (shaftD + 1.4) / 2);
    group.add(crown);

    // 5. Underside Stainless Insert Liner
    const insert = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2.5, 1.2, d - 2.5),
      steelMat,
    );
    insert.position.set(0, bottomY + 0.7, 0.6);
    group.add(insert);
    _chimneyBaffles(group, w - 2.5, d - 2.5, bottomY + 0.4, 2);
    _chimneyLights(
      group,
      [
        { x: -w * 0.26, z: 0.6 },
        { x: w * 0.26, z: 0.6 },
      ],
      bottomY + 0.3,
    );
    return;
  }

  // â”€â”€ PYRAMID BRASS & CHARCOAL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (isBrass) {
    const charcoalMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.55,
      metalness: 0.18,
    });
    const rimH = 3.2;
    const slopeH = 10.5;
    const canopyTopY = bottomY + rimH + slopeH;

    // 1. Lower Rim Body (Charcoal)
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, d), charcoalMat);
    rim.position.set(0, bottomY + rimH / 2, 0);
    rim.castShadow = true;
    group.add(rim);

    // 2. Heavy Gleaming Solid Brass Bottom Band
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.8, 1.6, d + 0.8),
      goldMat,
    );
    band.position.set(0, bottomY + 0.8, 0);
    band.castShadow = true;
    group.add(band);

    // 3. Brass Rivet Studs along front and sides
    for (let r = 0; r < 8; r++) {
      const rx = -w / 2 + 2.5 + (r * (w - 5)) / 7;
      const stud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.2, 8),
        goldMat,
      );
      stud.rotation.x = Math.PI / 2;
      stud.position.set(rx, bottomY + 0.8, d / 2 + 0.46);
      group.add(stud);
    }
    [-d / 4, 0, d / 4].forEach((sz) => {
      [-w / 2 - 0.46, w / 2 + 0.46].forEach((sx) => {
        const sideStud = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8),
          goldMat,
        );
        sideStud.rotation.z = Math.PI / 2;
        sideStud.position.set(sx, bottomY + 0.8, sz);
        group.add(sideStud);
      });
    });

    // 4. Charcoal Pyramid Canopy
    const canopy = _chimneyPyramidCanopy(
      w,
      d,
      ductW,
      ductD,
      bottomY + rimH,
      canopyTopY,
      charcoalMat,
    );
    group.add(canopy);

    // 5. Decorative Brass Horizontal Mid-Band across canopy
    const mf = 0.45;
    const midW = w * (1 - mf) + ductW * mf;
    const midD = d * (1 - mf) + ductD * mf;
    const midY = bottomY + rimH + slopeH * mf;
    const midBand = new THREE.Mesh(
      new THREE.BoxGeometry(midW + 0.6, 0.9, midD + 0.6),
      goldMat,
    );
    midBand.position.set(0, midY, -d / 2 + midD / 2);
    group.add(midBand);
    for (let mr = 0; mr < 5; mr++) {
      const mx = -midW / 2 + 2.0 + (mr * (midW - 4.0)) / 4;
      const mStud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.16, 8),
        goldMat,
      );
      mStud.rotation.x = Math.PI / 2;
      mStud.position.set(mx, midY, -d / 2 + midD + 0.36);
      group.add(mStud);
    }

    // 6. Charcoal Vertical Flue Shaft
    const chiH = topY - canopyTopY;
    const chi = new THREE.Mesh(
      new THREE.BoxGeometry(ductW, chiH, ductD),
      charcoalMat,
    );
    chi.position.set(0, canopyTopY + chiH / 2, -d / 2 + ductD / 2);
    chi.castShadow = true;
    group.add(chi);

    // 7. Gleaming Brass Ceiling Collar
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(ductW + 1.6, 1.8, ductD + 1.2),
      goldMat,
    );
    collar.position.set(0, topY - 0.9, -d / 2 + ductD / 2);
    group.add(collar);

    _chimneyBaffles(group, w - 2.5, d - 2.5, bottomY + 0.35, 2);
    _chimneyLights(
      group,
      [
        { x: -w * 0.26, z: d * 0.1 },
        { x: w * 0.26, z: d * 0.1 },
      ],
      bottomY + 0.3,
    );
    return;
  }

  // â”€â”€ COMMERCIAL PRO 48" DOUBLE FLUE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (isPro) {
    const proMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.3,
      roughness: 0.2,
    });
    const rimH = 3.6;
    const slopeH = 10.5;
    const canopyTopY = bottomY + rimH + slopeH;
    const proTopW = Math.max(ductW * 1.65, 26);

    // 1. Lower Rim Body (Bright Pro Stainless)
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, d), proMat);
    rim.position.set(0, bottomY + rimH / 2, 0);
    rim.castShadow = true;
    group.add(rim);

    // 2. Heavy Front Bullnose Towel Bar / Overhang Rail
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.35,
      roughness: 0.18,
    });
    const bullRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, w + 0.8, 16),
      railMat,
    );
    bullRail.rotation.z = Math.PI / 2;
    bullRail.position.set(0, bottomY + rimH / 2, d / 2 + 0.7);
    group.add(bullRail);
    [-w / 2 + 1.0, 0, w / 2 - 1.0].forEach((bx) => {
      const bkt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.7), proMat);
      bkt.position.set(bx, bottomY + rimH / 2, d / 2 + 0.35);
      group.add(bkt);
    });

    // 3. Center Analog Pressure/Temp Gauge
    const gaugeRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.22, 18),
      darkMat,
    );
    gaugeRim.rotation.x = Math.PI / 2;
    gaugeRim.position.set(0, bottomY + rimH / 2, d / 2 + 0.18);
    group.add(gaugeRim);
    const gaugeFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    );
    gaugeFace.rotation.x = Math.PI / 2;
    gaugeFace.position.set(0, bottomY + rimH / 2, d / 2 + 0.2);
    group.add(gaugeFace);

    // 4. Sloped Pro Canopy
    const canopy = _chimneyPyramidCanopy(
      w,
      d,
      proTopW,
      ductD,
      bottomY + rimH,
      canopyTopY,
      proMat,
    );
    group.add(canopy);

    // 5. TWIN DUAL CHIMNEY FLUES SIDE-BY-SIDE
    const chiH = topY - canopyTopY;
    const singleW = (proTopW - 2.8) / 2;
    const flueOff = singleW / 2 + 0.7;

    // Dark seam line between flues
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, chiH, ductD + 0.1),
      darkMat,
    );
    seam.position.set(0, canopyTopY + chiH / 2, -d / 2 + ductD / 2);
    group.add(seam);

    [-flueOff, flueOff].forEach((dx) => {
      const flue = new THREE.Mesh(
        new THREE.BoxGeometry(singleW, chiH, ductD),
        proMat,
      );
      flue.position.set(dx, canopyTopY + chiH / 2, -d / 2 + ductD / 2);
      flue.castShadow = true;
      group.add(flue);
      const c2 = new THREE.Mesh(
        new THREE.BoxGeometry(singleW + 0.9, 1.4, ductD + 0.7),
        proMat,
      );
      c2.position.set(dx, topY - 0.7, -d / 2 + ductD / 2);
      group.add(c2);
    });

    // 6. Underside: 3 Baffle Filters & 4 Warming/Task Lamps
    _chimneyBaffles(group, w - 2.5, d - 2.5, bottomY + 0.35, 3);
    _chimneyLights(
      group,
      [
        { x: -w * 0.34, z: d * 0.12, heat: true },
        { x: -w * 0.12, z: d * 0.12 },
        { x: w * 0.12, z: d * 0.12 },
        { x: w * 0.34, z: d * 0.12, heat: true },
      ],
      bottomY + 0.3,
    );
    return;
  }

  // â”€â”€ T-BOX HOOD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (isTBox) {
    const bodyMat = obj?.finishColor
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(obj.finishColor),
          metalness: 0.28,
          roughness: 0.22,
        })
      : steelMat;
    const slabH = 3.4;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, slabH, d), bodyMat);
    slab.position.set(0, bottomY + slabH / 2, 0);
    slab.castShadow = true;
    group.add(slab);
    const ctrlW = Math.min(22, w * 0.55);
    const ctrl = new THREE.Mesh(
      new THREE.BoxGeometry(ctrlW, 1.2, 0.18),
      darkMat,
    );
    ctrl.position.set(0, bottomY + slabH / 2, d / 2 + 0.1);
    group.add(ctrl);
    addTouchButtons(
      ctrlW * 0.85,
      bottomY + slabH / 2,
      d / 2 + 0.24,
      3,
      darkMat,
    );
    const chiH = topY - (bottomY + slabH);
    const chi = new THREE.Mesh(
      new THREE.BoxGeometry(ductW, chiH, ductD),
      bodyMat,
    );
    chi.position.set(0, bottomY + slabH + chiH / 2, -d / 2 + ductD / 2);
    chi.castShadow = true;
    group.add(chi);
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(ductW + 1.2, 1.4, ductD + 0.8),
      bodyMat,
    );
    collar.position.set(0, topY - 0.7, -d / 2 + ductD / 2);
    group.add(collar);
    _chimneyBaffles(group, w - 2.5, d - 2.5, bottomY + 0.35, 2);
    _chimneyLights(
      group,
      [
        { x: -w * 0.26, z: d * 0.1 },
        { x: w * 0.26, z: d * 0.1 },
      ],
      bottomY + 0.3,
    );
    return;
  }

  // â”€â”€ DEFAULT SLOPED STAINLESS PYRAMID â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const bodyMat = obj?.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        metalness: 0.28,
        roughness: 0.22,
      })
    : steelMat;
  const rimH = 2.8;
  const slopeH = 10.0;
  const canopyTopY = bottomY + rimH + slopeH;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, d), bodyMat);
  rim.position.set(0, bottomY + rimH / 2, 0);
  rim.castShadow = true;
  group.add(rim);
  const ctrlW = Math.min(18, w * 0.45);
  const ctrl = new THREE.Mesh(new THREE.BoxGeometry(ctrlW, 1.1, 0.18), darkMat);
  ctrl.position.set(0, bottomY + rimH / 2, d / 2 + 0.1);
  group.add(ctrl);
  addTouchButtons(ctrlW * 0.8, bottomY + rimH / 2, d / 2 + 0.24, 3, darkMat);
  const canopy = _chimneyPyramidCanopy(
    w,
    d,
    ductW,
    ductD,
    bottomY + rimH,
    canopyTopY,
    bodyMat,
  );
  group.add(canopy);
  const chiH = topY - canopyTopY;
  const chi = new THREE.Mesh(
    new THREE.BoxGeometry(ductW, chiH, ductD),
    bodyMat,
  );
  chi.position.set(0, canopyTopY + chiH / 2, -d / 2 + ductD / 2);
  chi.castShadow = true;
  group.add(chi);
  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(ductW + 1.2, 1.4, ductD + 0.8),
    bodyMat,
  );
  collar.position.set(0, topY - 0.7, -d / 2 + ductD / 2);
  group.add(collar);
  _chimneyBaffles(group, w - 2.5, d - 2.5, bottomY + 0.35, 2);
  _chimneyLights(
    group,
    [
      { x: -w * 0.26, z: d * 0.12 },
      { x: w * 0.26, z: d * 0.12 },
    ],
    bottomY + 0.3,
  );
}

// [LEGACY â€” never called] Old chimney builder kept for reference
function buildRangeHood_DEL(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  obj?: DesignObject,
  cabinetMat?: THREE.Material,
  brassMat?: THREE.Material,
) {
  const bottomY = -h / 2;
  const topY = h / 2;
  const style = obj?.applianceStyle || "t_box_hood";
  const customColor = obj?.finishColor;

  let bodyMat = stainlessMat;
  if (customColor) {
    bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(customColor),
      metalness: 0.35,
      roughness: 0.35,
    });
  } else if (style === "rustic_wood_hood" && cabinetMat) {
    bodyMat = cabinetMat;
  }

  const rimH = 2.5;
  const canopySlopeH = 9.5;
  const canopyTopY = bottomY + rimH + canopySlopeH;
  const ductW = Math.max(12, Math.min(18, w * 0.44));
  const ductD = Math.max(10, Math.min(14, d * 0.58));

  if (style === "curved_glass_hood") {
    // Sleek arched tempered glass canopy
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.5, d),
      glassMat,
    );
    glassCanopy.position.set(0, bottomY + 1.0, 0);
    group.add(glassCanopy);

    // Central stainless motor pod
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(ductW + 2, 4.0, ductD + 2),
      bodyMat,
    );
    pod.position.set(0, bottomY + 3.0, -d / 2 + (ductD + 2) / 2);
    group.add(pod);

    // Chimney reaching ceiling
    const chimneyH = topY - (bottomY + 5.0);
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(ductW, chimneyH, ductD),
      bodyMat,
    );
    chimney.position.set(0, bottomY + 5.0 + chimneyH / 2, -d / 2 + ductD / 2);
    chimney.castShadow = true;
    group.add(chimney);
    return;
  }

  if (style === "rustic_wood_hood") {
    // Custom timber boxed hood with bottom beam mantle
    const mantleMat =
      cabinetMat ||
      new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.4 });
    const mantle = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.5, 4.0, d + 1.2),
      mantleMat,
    );
    mantle.position.set(0, bottomY + 2.0, 0);
    mantle.castShadow = true;
    group.add(mantle);

    // Boxed upper timber shaft reaching to ceiling
    const shaftH = topY - (bottomY + 4.0);
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.75, shaftH, d * 0.85),
      mantleMat,
    );
    shaft.position.set(0, bottomY + 4.0 + shaftH / 2, -d / 2 + (d * 0.85) / 2);
    shaft.castShadow = true;
    group.add(shaft);
    return;
  }

  // 1. Lower Rectangular Stainless Perimeter Rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, d), bodyMat);
  rim.position.set(0, bottomY + rimH / 2, 0);
  rim.castShadow = true;
  group.add(rim);

  // If sloped_pyramid, add decorative brass trim
  if (style === "sloped_pyramid" && brassMat) {
    const brassTrim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.6, 1.2, d + 0.6),
      brassMat,
    );
    brassTrim.position.set(0, bottomY + rimH / 2, 0);
    group.add(brassTrim);
  }

  // Front Control Panel Strip on rim
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
  });
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.38, 1.2, 0.2),
    panelMat,
  );
  panel.position.set(0, bottomY + rimH / 2, d / 2 + 0.1);
  group.add(panel);

  // Sleek Touch Control Buttons
  for (let i = -2; i <= 2; i++) {
    const btnMat = new THREE.MeshStandardMaterial({
      color: i === 0 ? 0x38bdf8 : 0x94a3b8,
      emissive: i === 0 ? 0x0284c7 : 0x000000,
      emissiveIntensity: i === 0 ? 0.9 : 0,
    });
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.1, 8),
      btnMat,
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(i * 1.6, bottomY + rimH / 2, d / 2 + 0.25);
    group.add(btn);
  }

  // 2. Tapered Pyramid Canopy (Flat vertical back against North wall, sloped front & sides)
  const geom = new THREE.BufferGeometry();
  const vBottomFrontL = [-w / 2, bottomY + rimH, d / 2];
  const vBottomFrontR = [w / 2, bottomY + rimH, d / 2];
  const vBottomBackL = [-w / 2, bottomY + rimH, -d / 2];
  const vBottomBackR = [w / 2, bottomY + rimH, -d / 2];

  const vTopFrontL = [-ductW / 2, canopyTopY, -d / 2 + ductD];
  const vTopFrontR = [ductW / 2, canopyTopY, -d / 2 + ductD];
  const vTopBackL = [-ductW / 2, canopyTopY, -d / 2];
  const vTopBackR = [ductW / 2, canopyTopY, -d / 2];

  const vertices = new Float32Array([
    ...vBottomFrontL,
    ...vBottomFrontR,
    ...vTopFrontR,
    ...vBottomFrontL,
    ...vTopFrontR,
    ...vTopFrontL,
    ...vBottomBackL,
    ...vBottomFrontL,
    ...vTopFrontL,
    ...vBottomBackL,
    ...vTopFrontL,
    ...vTopBackL,
    ...vBottomFrontR,
    ...vBottomBackR,
    ...vTopBackR,
    ...vBottomFrontR,
    ...vTopBackR,
    ...vTopFrontR,
    ...vBottomBackR,
    ...vBottomBackL,
    ...vTopBackL,
    ...vBottomBackR,
    ...vTopBackL,
    ...vTopBackR,
  ]);

  geom.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geom.computeVertexNormals();
  const canopyMesh = new THREE.Mesh(geom, bodyMat);
  canopyMesh.castShadow = true;
  group.add(canopyMesh);

  // 3. Vertical Stainless Flue / Chimney Duct reaching all the way to ceiling (+h/2)
  const chimneyH = topY - canopyTopY;
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(ductW, chimneyH, ductD),
    bodyMat,
  );
  chimney.position.set(0, canopyTopY + chimneyH / 2, -d / 2 + ductD / 2);
  chimney.castShadow = true;
  group.add(chimney);

  // 4. Crown Ceiling Flange / Collar Trim at top meeting the ceiling
  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(ductW + 1.2, 1.4, ductD + 0.8),
    style === "sloped_pyramid" && brassMat ? brassMat : bodyMat,
  );
  collar.position.set(0, topY - 0.7, -d / 2 + ductD / 2);
  group.add(collar);

  // 5. Underside Commercial Baffle Grease Filters
  const baffleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.22,
  });
  const filter = new THREE.Mesh(
    new THREE.BoxGeometry(w - 2.5, 0.4, d - 2.5),
    baffleMat,
  );
  filter.position.set(0, bottomY + 0.3, 0);
  group.add(filter);

  // 6. Recessed Halogen / LED Cooktop Downlights
  const lightBezelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.8,
  });
  const lightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e5,
    emissive: 0xfff0c8,
    emissiveIntensity: 1.6,
  });

  const lightPositions = [
    { x: -w * 0.26, z: d * 0.15 },
    { x: w * 0.26, z: d * 0.15 },
  ];

  lightPositions.forEach((lp) => {
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 0.3, 16),
      lightBezelMat,
    );
    bezel.position.set(lp.x, bottomY + 0.2, lp.z);
    group.add(bezel);

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.35, 16),
      lightGlowMat,
    );
    glow.position.set(lp.x, bottomY + 0.18, lp.z);
    group.add(glow);
  });
}

// Helper: 3D Cabinet Front Door with Authentic American Cabinetry Styles
function createCabinetFrontDoor(
  dW: number,
  dH: number,
  style: string = "shaker",
  cabinetMat: THREE.Material,
  brassMat: THREE.Material,
  glassMat: THREE.Material,
  handleSide: "left" | "right" | "none" = "right",
  hardwareStyle: string = "modern_bar",
  handleYOffset: number = 0,
): THREE.Group {
  const doorGroup = new THREE.Group();
  const dThick = 0.75;

  if (style === "glass_inset") {
    // 4-piece outer solid wood frame (rails & stiles) with open center
    const railW = 2.0;

    // Left stile
    const leftStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, dThick),
      cabinetMat,
    );
    leftStile.position.set(-dW / 2 + railW / 2, 0, 0);
    leftStile.castShadow = true;
    doorGroup.add(leftStile);

    // Right stile
    const rightStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, dThick),
      cabinetMat,
    );
    rightStile.position.set(dW / 2 - railW / 2, 0, 0);
    rightStile.castShadow = true;
    doorGroup.add(rightStile);

    // Top rail
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, dThick),
      cabinetMat,
    );
    topRail.position.set(0, dH / 2 - railW / 2, 0);
    topRail.castShadow = true;
    doorGroup.add(topRail);

    // Bottom rail
    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, dThick),
      cabinetMat,
    );
    bottomRail.position.set(0, -dH / 2 + railW / 2, 0);
    bottomRail.castShadow = true;
    doorGroup.add(bottomRail);

    // Semi-translucent architectural glass pane (clearly visible as glass with elegant cyan sheen)
    const clearGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.52,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(dW - railW * 2 + 0.4, dH - railW * 2 + 0.4),
      clearGlassMat,
    );
    glass.position.set(0, 0, 0.04);
    glass.renderOrder = 2;
    doorGroup.add(glass);

    // Architectural diagonal glass glare / reflection sheen
    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glint1 = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, dH * 0.45),
      glintMat,
    );
    glint1.rotation.z = Math.PI / 5;
    glint1.position.set(-dW * 0.12, 0, 0.06);
    doorGroup.add(glint1);

    const glint2 = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, dH * 0.38),
      glintMat,
    );
    glint2.rotation.z = Math.PI / 5;
    glint2.position.set(-dW * 0.12 + 0.65, 0, 0.06);
    doorGroup.add(glint2);

    // Cross mullions (Horizontal & Vertical wood glazing bars dividing into 4 colonial windowpanes)
    const mulH = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, 0.45, dThick * 0.6),
      cabinetMat,
    );
    mulH.position.set(0, 0, 0.08);
    mulH.castShadow = true;
    doorGroup.add(mulH);

    const mulV = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, dH - railW * 2, dThick * 0.6),
      cabinetMat,
    );
    mulV.position.set(0, 0, 0.08);
    mulV.castShadow = true;
    doorGroup.add(mulV);
  } else {
    // Base door slab for solid doors
    const baseDoor = new THREE.Mesh(
      new THREE.BoxGeometry(dW, dH, dThick),
      cabinetMat,
    );
    baseDoor.castShadow = true;
    baseDoor.receiveShadow = true;
    doorGroup.add(baseDoor);

    if (style === "shaker") {
      // TRUE 5-PIECE ARCHITECTURAL SHAKER DOOR (RAISED STILES & RAILS, DISTINCT RECESSED CENTER)
      const railW = Math.min(
        Math.min(2.8, dH * 0.22),
        Math.max(1.5, dW * 0.14),
      );
      const railThick = 0.45;
      const frontZ = dThick / 2 + railThick / 2;

      // Left Stile
      const leftStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
      leftStile.castShadow = true;
      leftStile.receiveShadow = true;
      doorGroup.add(leftStile);

      // Right Stile
      const rightStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
      rightStile.castShadow = true;
      rightStile.receiveShadow = true;
      doorGroup.add(rightStile);

      // Top Rail
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      topRail.position.set(0, dH / 2 - railW / 2, frontZ);
      topRail.castShadow = true;
      topRail.receiveShadow = true;
      doorGroup.add(topRail);

      // Bottom Rail
      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
      bottomRail.castShadow = true;
      bottomRail.receiveShadow = true;
      doorGroup.add(bottomRail);

      // Recessed Inner Bevel Shadow Line
      const shadowMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.8,
        metalness: 0.05,
      });
      const shadowEdge = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, dH - railW * 2, 0.05),
        shadowMat,
      );
      shadowEdge.position.set(0, 0, dThick / 2 + 0.02);
      doorGroup.add(shadowEdge);

      // Recessed Center Panel
      const panelMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      panelMat.roughness = Math.min(0.9, (cabinetMat as any).roughness + 0.06);
      const centerPanel = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2 - 0.2, dH - railW * 2 - 0.2, 0.06),
        panelMat,
      );
      centerPanel.position.set(0, 0, dThick / 2 + 0.04);
      centerPanel.receiveShadow = true;
      doorGroup.add(centerPanel);
    } else if (style === "slim_shaker") {
      // AMERICAN SLIM SHAKER (0.85" ultra-thin frame)
      const railW = Math.min(0.9, Math.min(dW * 0.08, dH * 0.08));
      const railThick = 0.35;
      const frontZ = dThick / 2 + railThick / 2;

      const leftStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
      leftStile.castShadow = true;
      doorGroup.add(leftStile);

      const rightStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
      rightStile.castShadow = true;
      doorGroup.add(rightStile);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      topRail.position.set(0, dH / 2 - railW / 2, frontZ);
      topRail.castShadow = true;
      doorGroup.add(topRail);

      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
      bottomRail.castShadow = true;
      doorGroup.add(bottomRail);

      const centerPanel = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2 - 0.1, dH - railW * 2 - 0.1, 0.06),
        cabinetMat,
      );
      centerPanel.position.set(0, 0, dThick / 2 + 0.04);
      doorGroup.add(centerPanel);
    } else if (style === "beaded_shaker") {
      // AMERICAN BEADED INSET SHAKER (stiles/rails + ovolo bead molding around inner edge)
      const railW = Math.min(2.4, Math.max(1.4, dW * 0.13));
      const railThick = 0.45;
      const frontZ = dThick / 2 + railThick / 2;

      const leftStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
      doorGroup.add(leftStile);

      const rightStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
      doorGroup.add(rightStile);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      topRail.position.set(0, dH / 2 - railW / 2, frontZ);
      doorGroup.add(topRail);

      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
      doorGroup.add(bottomRail);

      // Decorative Bead Molding Inner Perimeter
      const beadMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      beadMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
        .clone()
        .offsetHSL(0, 0, -0.05);
      const innerW = dW - railW * 2;
      const innerH = dH - railW * 2;
      const beadW = 0.28;

      const beadL = new THREE.Mesh(
        new THREE.CylinderGeometry(beadW / 2, beadW / 2, innerH, 8),
        beadMat,
      );
      beadL.position.set(-innerW / 2 + beadW / 2, 0, frontZ);
      doorGroup.add(beadL);

      const beadR = new THREE.Mesh(
        new THREE.CylinderGeometry(beadW / 2, beadW / 2, innerH, 8),
        beadMat,
      );
      beadR.position.set(innerW / 2 - beadW / 2, 0, frontZ);
      doorGroup.add(beadR);

      const beadT = new THREE.Mesh(
        new THREE.CylinderGeometry(beadW / 2, beadW / 2, innerW, 8),
        beadMat,
      );
      beadT.rotation.z = Math.PI / 2;
      beadT.position.set(0, innerH / 2 - beadW / 2, frontZ);
      doorGroup.add(beadT);


      const beadB = new THREE.Mesh(
        new THREE.CylinderGeometry(beadW / 2, beadW / 2, innerW, 8),
        beadMat,
      );
      beadB.rotation.z = Math.PI / 2;
      beadB.position.set(0, -innerH / 2 + beadW / 2, frontZ);
      doorGroup.add(beadB);

      const centerPanel = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - beadW * 2, innerH - beadW * 2, 0.06),
        cabinetMat,
      );
      centerPanel.position.set(0, 0, dThick / 2 + 0.04);
      doorGroup.add(centerPanel);
    } else if (style === "beadboard") {
      // AMERICAN COTTAGE BEADBOARD (vertical tongue-and-groove v-groove planking)
      const railW = Math.min(2.4, Math.max(1.4, dW * 0.13));
      const railThick = 0.45;
      const frontZ = dThick / 2 + railThick / 2;

      const leftStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
      doorGroup.add(leftStile);

      const rightStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
      doorGroup.add(rightStile);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      topRail.position.set(0, dH / 2 - railW / 2, frontZ);
      doorGroup.add(topRail);

      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
      doorGroup.add(bottomRail);

      // Vertical Beadboard Planks
      const innerW = dW - railW * 2;
      const innerH = dH - railW * 2;
      const plankW = 1.6;
      const numPlanks = Math.max(2, Math.floor(innerW / plankW));
      const actualPlankW = innerW / numPlanks;
      const plankMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      plankMat.roughness = Math.min(0.9, (cabinetMat as any).roughness + 0.05);

      for (let p = 0; p < numPlanks; p++) {
        const px = -innerW / 2 + actualPlankW / 2 + p * actualPlankW;
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(actualPlankW - 0.2, innerH, 0.15),
          plankMat,
        );
        plank.position.set(px, 0, dThick / 2 + 0.08);
        doorGroup.add(plank);
      }
    } else if (style === "cathedral_arch") {
      // AMERICAN TRADITIONAL CATHEDRAL ARCH (Arched upper rail with raised pillow)
      const outerBorder = new THREE.Mesh(
        new THREE.BoxGeometry(dW - 2.2, dH - 2.2, 0.25),
        cabinetMat,
      );
      outerBorder.position.set(0, 0, dThick / 2 + 0.12);
      doorGroup.add(outerBorder);

      const centerPillowMat = (
        cabinetMat as THREE.MeshStandardMaterial
      ).clone();
      centerPillowMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
        .clone()
        .offsetHSL(0, 0, 0.04);
      const pillowW = dW - 4.6;
      const pillowH = dH - 4.6;
      const centerPillow = new THREE.Mesh(
        new THREE.BoxGeometry(pillowW, pillowH, 0.35),
        centerPillowMat,
      );
      centerPillow.position.set(0, -0.6, dThick / 2 + 0.28);
      centerPillow.castShadow = true;
      doorGroup.add(centerPillow);

      // Decorative Cathedral Arch Crown on top of pillow
      const archCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(
          pillowW / 2,
          pillowW / 2,
          0.35,
          24,
          1,
          false,
          0,
          Math.PI,
        ),
        centerPillowMat,
      );
      archCrown.rotation.z = Math.PI;
      archCrown.rotation.x = Math.PI / 2;
      archCrown.position.set(0, pillowH / 2 - 0.6, dThick / 2 + 0.28);
      doorGroup.add(archCrown);
    } else if (style === "louvered") {
      // AMERICAN PLANTATION LOUVER (Horizontal angled wooden louvers)
      const railW = Math.min(2.4, Math.max(1.4, dW * 0.13));
      const railThick = 0.45;
      const frontZ = dThick / 2 + railThick / 2;

      const leftStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
      doorGroup.add(leftStile);

      const rightStile = new THREE.Mesh(
        new THREE.BoxGeometry(railW, dH, railThick),
        cabinetMat,
      );
      rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
      doorGroup.add(rightStile);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      topRail.position.set(0, dH / 2 - railW / 2, frontZ);
      doorGroup.add(topRail);

      const bottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
        cabinetMat,
      );
      bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
      doorGroup.add(bottomRail);

      const innerW = dW - railW * 2;
      const innerH = dH - railW * 2;
      const louverSpacing = 1.3;
      const numLouvers = Math.max(4, Math.floor(innerH / louverSpacing));
      const louverMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      louverMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
        .clone()
        .offsetHSL(0, 0, 0.02);

      for (let l = 0; l < numLouvers; l++) {
        const ly = -innerH / 2 + louverSpacing / 2 + l * louverSpacing;
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(innerW, 0.85, 0.22),
          louverMat,
        );
        slat.rotation.x = 0.35; // 20° tilt
        slat.position.set(0, ly, dThick / 2 + 0.12);
        slat.castShadow = true;
        doorGroup.add(slat);
      }
    } else if (style === "craftsman_slab") {
      // CRAFTSMAN SOLID HARDWOOD SLAB (chamfered perimeter)
      const chamferMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      chamferMat.roughness = Math.min(
        0.85,
        (cabinetMat as any).roughness + 0.08,
      );
      const faceMesh = new THREE.Mesh(
        new THREE.BoxGeometry(dW - 0.4, dH - 0.4, 0.3),
        chamferMat,
      );
      faceMesh.position.set(0, 0, dThick / 2 + 0.15);
      doorGroup.add(faceMesh);
    } else if (style === "fluted") {
      // 3D vertical reeded slats along the door front
      const numSlats = Math.max(6, Math.floor(dW / 1.5));
      const slatW = 0.85;
      const slatGap = (dW - numSlats * slatW) / (numSlats + 1);
      const slatMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      slatMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
        .clone()
        .offsetHSL(0, 0, 0.02);

      for (let s = 0; s < numSlats; s++) {
        const sx = -dW / 2 + slatGap + slatW / 2 + s * (slatW + slatGap);
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(slatW, dH - 0.5, 0.35),
          slatMat,
        );
        slat.position.set(sx, 0, dThick / 2 + 0.18);
        slat.castShadow = true;
        doorGroup.add(slat);
      }
    } else if (style === "raised_panel") {
      // Beveled raised profile
      const outerBorder = new THREE.Mesh(
        new THREE.BoxGeometry(dW - 2.5, dH - 2.5, 0.25),
        cabinetMat,
      );
      outerBorder.position.set(0, 0, dThick / 2 + 0.12);
      doorGroup.add(outerBorder);

      const centerPillowMat = (
        cabinetMat as THREE.MeshStandardMaterial
      ).clone();
      centerPillowMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
        .clone()
        .offsetHSL(0, 0, 0.04);
      const centerPillow = new THREE.Mesh(
        new THREE.BoxGeometry(dW - 5, dH - 5, 0.35),
        centerPillowMat,
      );
      centerPillow.position.set(0, 0, dThick / 2 + 0.28);
      centerPillow.castShadow = true;
      doorGroup.add(centerPillow);
    } else if (style === "handleless") {
      // Continuous integrated J-pull groove routed along the top
      const jGrooveMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.9,
      });
      const groove = new THREE.Mesh(
        new THREE.BoxGeometry(dW - 0.5, 1.2, 0.4),
        jGrooveMat,
      );
      groove.position.set(0, dH / 2 - 0.6, dThick / 2);
      doorGroup.add(groove);
    }
  }

  // Hardware Handle
  if (
    style !== "handleless" &&
    hardwareStyle !== "none" &&
    handleSide !== "none"
  ) {
    const handleX = handleSide === "left" ? -dW / 2 + 1.8 : dW / 2 - 1.8;
    const handleY = handleYOffset;
    const handleZ =
      style === "shaker" ||
      style === "slim_shaker" ||
      style === "beaded_shaker" ||
      style === "beadboard" ||
      style === "cathedral_arch" ||
      style === "louvered"
        ? dThick / 2 + 0.45
        : style === "raised_panel"
          ? dThick / 2 + 0.35
          : dThick / 2;

    if (hardwareStyle === "traditional_knob") {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.4, 0.9, 16),
        brassMat,
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(handleX, handleY, handleZ + 0.55);
      knob.castShadow = true;
      doorGroup.add(knob);
    } else if (hardwareStyle === "cup_pull") {
      const cup = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.0, 0.6),
        brassMat,
      );
      cup.position.set(handleX, handleY, handleZ + 0.4);
      cup.castShadow = true;
      doorGroup.add(cup);
    } else {
      // Modern bar pull
      const handleH = Math.min(5.5, dH * 0.22);
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, handleH, 12),
        brassMat,
      );
      bar.position.set(handleX, handleY, handleZ + 0.65);
      bar.castShadow = true;
      doorGroup.add(bar);

      // Standoff posts
      [-handleH * 0.38, handleH * 0.38].forEach((postY) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.5, 8),
          brassMat,
        );
        post.rotation.x = Math.PI / 2;
        post.position.set(handleX, handleY + postY, handleZ + 0.3);
        doorGroup.add(post);
      });
    }
  }

  return doorGroup;
}

// Helper: 3D Cabinet Drawer Front with authentic American cabinetry drawer fronts & centered pulls
function createCabinetDrawerFront(
  dW: number,
  dH: number,
  style: string = "shaker",
  cabinetMat: THREE.Material,
  brassMat: THREE.Material,
  hwStyle: string = "modern_bar",
): THREE.Group {
  const drawerGroup = new THREE.Group();
  const dThick = 0.75;

  // Base drawer slab
  const baseSlab = new THREE.Mesh(
    new THREE.BoxGeometry(dW, dH, dThick),
    cabinetMat,
  );
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  drawerGroup.add(baseSlab);

  if (style === "shaker") {
    // Proportional 5-piece Shaker Drawer Front
    const railW = Math.min(Math.min(2.2, dH * 0.22), Math.max(1.2, dW * 0.12));
    const railThick = 0.45;
    const frontZ = dThick / 2 + railThick / 2;

    // Left Stile
    const leftStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
    leftStile.castShadow = true;
    leftStile.receiveShadow = true;
    drawerGroup.add(leftStile);

    // Right Stile
    const rightStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
    rightStile.castShadow = true;
    rightStile.receiveShadow = true;
    drawerGroup.add(rightStile);

    // Top Rail
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    topRail.position.set(0, dH / 2 - railW / 2, frontZ);
    topRail.castShadow = true;
    topRail.receiveShadow = true;
    drawerGroup.add(topRail);

    // Bottom Rail
    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
    bottomRail.castShadow = true;
    bottomRail.receiveShadow = true;
    drawerGroup.add(bottomRail);

    // Recessed Inner Bevel Shadow Line
    const shadowMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.8,
      metalness: 0.05,
    });
    const shadowEdge = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, dH - railW * 2, 0.05),
      shadowMat,
    );
    shadowEdge.position.set(0, 0, dThick / 2 + 0.02);
    drawerGroup.add(shadowEdge);

    // Recessed Center Panel
    const panelMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
    panelMat.roughness = Math.min(0.9, (cabinetMat as any).roughness + 0.06);
    const centerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2 - 0.2, dH - railW * 2 - 0.2, 0.06),
      panelMat,
    );
    centerPanel.position.set(0, 0, dThick / 2 + 0.04);
    centerPanel.receiveShadow = true;
    drawerGroup.add(centerPanel);
  } else if (style === "slim_shaker") {
    // American Slim Shaker Drawer (0.75" slim frame)
    const railW = Math.min(0.75, Math.min(dW * 0.08, dH * 0.12));
    const railThick = 0.35;
    const frontZ = dThick / 2 + railThick / 2;

    const leftStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
    drawerGroup.add(leftStile);

    const rightStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
    drawerGroup.add(rightStile);

    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    topRail.position.set(0, dH / 2 - railW / 2, frontZ);
    drawerGroup.add(topRail);

    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
    drawerGroup.add(bottomRail);

    const centerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2 - 0.1, dH - railW * 2 - 0.1, 0.06),
      cabinetMat,
    );
    centerPanel.position.set(0, 0, dThick / 2 + 0.04);
    drawerGroup.add(centerPanel);
  } else if (style === "beaded_shaker") {
    // American Beaded Inset Drawer Front
    const railW = Math.min(1.8, Math.max(1.0, dW * 0.12));
    const railThick = 0.45;
    const frontZ = dThick / 2 + railThick / 2;

    const leftStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
    drawerGroup.add(leftStile);

    const rightStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
    drawerGroup.add(rightStile);

    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    topRail.position.set(0, dH / 2 - railW / 2, frontZ);
    drawerGroup.add(topRail);

    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
    drawerGroup.add(bottomRail);

    const innerW = dW - railW * 2;
    const innerH = dH - railW * 2;
    const centerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(innerW - 0.2, innerH - 0.2, 0.06),
      cabinetMat,
    );
    centerPanel.position.set(0, 0, dThick / 2 + 0.04);
    drawerGroup.add(centerPanel);
  } else if (style === "beadboard") {
    // American Cottage Beadboard Drawer Front
    const railW = Math.min(1.8, Math.max(1.0, dW * 0.12));
    const railThick = 0.45;
    const frontZ = dThick / 2 + railThick / 2;

    const leftStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    leftStile.position.set(-dW / 2 + railW / 2, 0, frontZ);
    drawerGroup.add(leftStile);

    const rightStile = new THREE.Mesh(
      new THREE.BoxGeometry(railW, dH, railThick),
      cabinetMat,
    );
    rightStile.position.set(dW / 2 - railW / 2, 0, frontZ);
    drawerGroup.add(rightStile);

    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    topRail.position.set(0, dH / 2 - railW / 2, frontZ);
    drawerGroup.add(topRail);

    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(dW - railW * 2, railW, railThick),
      cabinetMat,
    );
    bottomRail.position.set(0, -dH / 2 + railW / 2, frontZ);
    drawerGroup.add(bottomRail);

    const innerW = dW - railW * 2;
    const innerH = dH - railW * 2;
    const plankW = 1.6;
    const numPlanks = Math.max(2, Math.floor(innerW / plankW));
    const actualPlankW = innerW / numPlanks;
    for (let p = 0; p < numPlanks; p++) {
      const px = -innerW / 2 + actualPlankW / 2 + p * actualPlankW;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(actualPlankW - 0.2, innerH, 0.15),
        cabinetMat,
      );
      plank.position.set(px, 0, dThick / 2 + 0.08);
      drawerGroup.add(plank);
    }
  } else if (style === "cathedral_arch" || style === "louvered") {
    // Matching traditional frame for architectural styles
    const outerBorder = new THREE.Mesh(
      new THREE.BoxGeometry(dW - 1.8, dH - 1.4, 0.22),
      cabinetMat,
    );
    outerBorder.position.set(0, 0, dThick / 2 + 0.11);
    drawerGroup.add(outerBorder);

    const centerPillow = new THREE.Mesh(
      new THREE.BoxGeometry(dW - 3.6, dH - 2.8, 0.32),
      cabinetMat,
    );
    centerPillow.position.set(0, 0, dThick / 2 + 0.24);
    drawerGroup.add(centerPillow);
  } else if (style === "craftsman_slab") {
    const chamferMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
    chamferMat.roughness = Math.min(0.85, (cabinetMat as any).roughness + 0.08);
    const faceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(dW - 0.4, dH - 0.4, 0.28),
      chamferMat,
    );
    faceMesh.position.set(0, 0, dThick / 2 + 0.14);
    drawerGroup.add(faceMesh);
  } else if (style === "fluted") {
    const numSlats = Math.max(4, Math.floor(dW / 1.5));
    const slatW = 0.85;
    const slatGap = (dW - numSlats * slatW) / (numSlats + 1);
    const slatMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
    slatMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
      .clone()
      .offsetHSL(0, 0, 0.02);

    for (let s = 0; s < numSlats; s++) {
      const sx = -dW / 2 + slatGap + slatW / 2 + s * (slatW + slatGap);
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(slatW, dH - 0.4, 0.35),
        slatMat,
      );
      slat.position.set(sx, 0, dThick / 2 + 0.18);
      slat.castShadow = true;
      drawerGroup.add(slat);
    }
  } else if (style === "raised_panel") {
    const outerBorder = new THREE.Mesh(
      new THREE.BoxGeometry(dW - 2.0, dH - 1.5, 0.25),
      cabinetMat,
    );
    outerBorder.position.set(0, 0, dThick / 2 + 0.12);
    drawerGroup.add(outerBorder);

    const centerPillowMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
    centerPillowMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
      .clone()
      .offsetHSL(0, 0, 0.04);
    const centerPillow = new THREE.Mesh(
      new THREE.BoxGeometry(dW - 4.0, dH - 3.0, 0.35),
      centerPillowMat,
    );
    centerPillow.position.set(0, 0, dThick / 2 + 0.28);
    centerPillow.castShadow = true;
    drawerGroup.add(centerPillow);
  } else if (style === "handleless") {
    // Integrated J-pull groove along top edge
    const jGrooveMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
    });
    const groove = new THREE.Mesh(
      new THREE.BoxGeometry(dW - 0.5, 0.9, 0.4),
      jGrooveMat,
    );
    groove.position.set(0, dH / 2 - 0.45, dThick / 2);
    drawerGroup.add(groove);
  }

  // Centered Hardware Pull
  if (style !== "handleless" && hwStyle !== "none") {
    const handleZ =
      style === "shaker" ||
      style === "slim_shaker" ||
      style === "beaded_shaker" ||
      style === "beadboard"
        ? dThick / 2 + 0.45
        : style === "raised_panel" ||
            style === "cathedral_arch" ||
            style === "louvered"
          ? dThick / 2 + 0.32
          : dThick / 2;
    const addPull = (px: number) => {
      if (hwStyle === "traditional_knob") {
        const knob = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.4, 0.9, 16),
          brassMat,
        );
        knob.rotation.x = Math.PI / 2;
        knob.position.set(px, 0, handleZ + 0.55);
        knob.castShadow = true;
        drawerGroup.add(knob);
      } else if (hwStyle === "cup_pull") {
        // Authentic American Bin / Cup Pull
        const cup = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 1.3, 0.65),
          brassMat,
        );
        cup.position.set(px, 0, handleZ + 0.45);
        cup.castShadow = true;
        drawerGroup.add(cup);

        const cavity = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.6, 0.4),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }),
        );
        cavity.position.set(px, -0.25, handleZ + 0.4);
        drawerGroup.add(cavity);
      } else {
        // Modern Bar Pull (Horizontal)
        const barW = Math.min(8.5, Math.max(4.5, dW * 0.32));
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, barW, 12),
          brassMat,
        );
        bar.rotation.z = Math.PI / 2;
        bar.position.set(px, 0, handleZ + 0.65);
        bar.castShadow = true;
        drawerGroup.add(bar);

        [-barW * 0.38, barW * 0.38].forEach((postX) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.2, 0.5, 8),
            brassMat,
          );
          post.rotation.x = Math.PI / 2;
          post.position.set(px + postX, 0, handleZ + 0.3);
          drawerGroup.add(post);
        });
      }
    };

    if (dW >= 34) {
      addPull(-dW * 0.24);
      addPull(dW * 0.24);
    } else {
      addPull(0);
    }
  }

  return drawerGroup;
}

// Wall Canvas Art Painting (Abstract, Botanical, Bauhaus)
function buildWallArtCanvas(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
) {
  const cid = (obj?.catalogId || "").toLowerCase();
  const artStyle =
    obj.decorStyle ||
    obj.artStyle ||
    (cid.includes("landscape") || cid.includes("bot")
      ? "landscape"
      : cid.includes("bauhaus") || cid.includes("bau")
        ? "bauhaus"
        : "abstract");
  const defaultFrameHex =
    artStyle === "landscape"
      ? 0xd4af37
      : artStyle === "bauhaus"
        ? 0x18181b
        : 0x3e2714;
  const frameColor = obj.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(defaultFrameHex);

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.35,
    metalness: 0.15,
  });

  const frameDepth = Math.max(1.5, d);
  const frameBorder = 1.2;

  // Frame perimeter
  const frameTop = new THREE.Mesh(
    new THREE.BoxGeometry(w, frameBorder, frameDepth),
    frameMat,
  );
  frameTop.position.set(0, h / 2 - frameBorder / 2, 0);
  frameTop.castShadow = true;
  group.add(frameTop);

  const frameBottom = new THREE.Mesh(
    new THREE.BoxGeometry(w, frameBorder, frameDepth),
    frameMat,
  );
  frameBottom.position.set(0, -h / 2 + frameBorder / 2, 0);
  frameBottom.castShadow = true;
  group.add(frameBottom);

  const frameLeft = new THREE.Mesh(
    new THREE.BoxGeometry(frameBorder, h - frameBorder * 2, frameDepth),
    frameMat,
  );
  frameLeft.position.set(-w / 2 + frameBorder / 2, 0, 0);
  frameLeft.castShadow = true;
  group.add(frameLeft);

  const frameRight = new THREE.Mesh(
    new THREE.BoxGeometry(frameBorder, h - frameBorder * 2, frameDepth),
    frameMat,
  );
  frameRight.position.set(w / 2 - frameBorder / 2, 0, 0);
  frameRight.castShadow = true;
  group.add(frameRight);

  // Inner Art Canvas Mesh
  const artTex = createCanvasArtTexture(artStyle as any);
  const canvasMat = new THREE.MeshStandardMaterial({
    map: artTex,
    roughness: 0.85,
  });

  const canvasMesh = new THREE.Mesh(
    new THREE.BoxGeometry(
      w - frameBorder * 2 - 0.2,
      h - frameBorder * 2 - 0.2,
      0.4,
    ),
    canvasMat,
  );
  canvasMesh.position.set(0, 0, 0.2);
  group.add(canvasMesh);
}

// Floating Solid Walnut Wall Display Shelf with styled accessories
function buildWallShelf(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
) {
  const shelfColor = obj.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0x5c3a21);
  const shelfMat = new THREE.MeshStandardMaterial({
    color: shelfColor,
    roughness: 0.35,
  });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, d), shelfMat);
  slab.position.set(0, 0, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.9,
    roughness: 0.3,
  });
  [-w * 0.32, w * 0.32].forEach((bx) => {
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 5.0, 0.4),
      bracketMat,
    );
    bracket.position.set(bx, -2.5, -d / 2 + 0.3);
    group.add(bracket);
  });

  // Accessories on shelf (Ceramic vase, trailing plant, books)
  const miniVaseMat = new THREE.MeshStandardMaterial({
    color: 0xb86b53,
    roughness: 0.7,
  });
  const miniVase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 2.0, 4.5, 16),
    miniVaseMat,
  );
  miniVase.position.set(-w * 0.28, 3.25, 0);
  miniVase.castShadow = true;
  group.add(miniVase);

  const potMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.5,
  });
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 1.8, 3.5, 16),
    potMat,
  );
  pot.position.set(w * 0.28, 2.75, 0);
  pot.castShadow = true;
  group.add(pot);

  const plantLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2e4438,
    roughness: 0.4,
  });
  for (let l = 0; l < 8; l++) {
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 8, 8),
      plantLeafMat,
    );
    leaf.position.set(
      w * 0.28 + (Math.random() - 0.5) * 2.5,
      4.0 - l * 0.7,
      1.0 + l * 0.4,
    );
    group.add(leaf);
  }

  const bookColors = [0x003f7d, 0x334155, 0xd4b996];
  bookColors.forEach((bColor, bIdx) => {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.7, 3.6),
      new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.6 }),
    );
    book.position.set(0, 1.35 + bIdx * 0.7, 0);
    book.castShadow = true;
    group.add(book);
  });
}

// Round Brass Framed Wall Mirror
function buildRoundMirror(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const radius = Math.max(8, Math.min(w, h) / 2);
  const frameThick = Math.max(1.8, d || 2.0);
  const rimBorder = 1.2;

  const brassColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0xd4af37);
  const frameMat = new THREE.MeshStandardMaterial({
    color: brassColor,
    metalness: 0.88,
    roughness: 0.22,
  });

  // 1. Solid rear backplate (prevents see-through wall glitches)
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
  });
  const backPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.4, 48),
    backMat,
  );
  backPlate.rotation.x = Math.PI / 2;
  backPlate.position.set(0, 0, -frameThick / 2 + 0.2);
  group.add(backPlate);

  // 2. Outer Satin Brass Bezel / Rim Cylinder
  const outerRim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, frameThick, 48, 1, true),
    frameMat,
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.set(0, 0, 0);
  outerRim.castShadow = true;
  group.add(outerRim);

  // 3. Front Molded Brass Face Frame Ring
  const ringGeom = new THREE.RingGeometry(radius - rimBorder, radius, 48);
  const frontRing = new THREE.Mesh(ringGeom, frameMat);
  frontRing.position.set(0, 0, frameThick / 2);
  frontRing.castShadow = true;
  group.add(frontRing);

  // 4. Inner Shadow Reveal Groove (between brass rim and mirror glass)
  const revealMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
  });
  const revealRing = new THREE.Mesh(
    new THREE.RingGeometry(radius - rimBorder - 0.25, radius - rimBorder, 48),
    revealMat,
  );
  revealRing.position.set(0, 0, frameThick / 2 - 0.1);
  group.add(revealRing);

  // 5. Photorealistic Mirror Glass Face with High-Gloss Sheen & Diagonal Reflection Glare
  const mirrorTex = createMirrorGlassTexture("round");
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
    map: mirrorTex,
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
  });
  const _oldMirrorMat = {
    map: mirrorTex,
    color: 0xffffff,
    metalness: 0.85,
    roughness: 0.08,
  };

  const mirrorFace = new THREE.Mesh(
    new THREE.CircleGeometry(radius - rimBorder - 0.2, 48),
    mirrorGlassMat,
  );
  mirrorFace.position.set(0, 0, frameThick / 2 - 0.08);
  group.add(mirrorFace);

  // 6. Sculptural Brass Top Hanging Ring / Wall Cleat (matches luxury artisan mirrors)
  const mountRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.35, 12, 24),
    frameMat,
  );
  mountRing.position.set(0, radius + 1.2, frameThick / 2 - 0.2);
  group.add(mountRing);
  return;
}

function resolveDoorHandleSide(
  index: number,
  totalDoors: number,
  hingeSide: "left" | "right" | "double",
): "left" | "right" {
  if (hingeSide === "left") return "right";
  if (hingeSide === "right") return "left";
  if (totalDoors === 1) return "right";
  return index % 2 === 0 ? "right" : "left";
}

function addCabinetFillersAndPanels(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  toeH: number,
  cfg: ReturnType<typeof deriveCabinetConfig>,
  cabinetMat: THREE.Material,
) {
  const bodyH = Math.max(4, h - toeH);
  const bodyY = toeH / 2;

  if (cfg.fillerLeftInches > 0) {
    const fL = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.fillerLeftInches, bodyH, d),
      cabinetMat,
    );
    fL.position.set(-w / 2 - cfg.fillerLeftInches / 2, bodyY, 0);
    fL.castShadow = true;
    fL.receiveShadow = true;
    group.add(fL);
  }
  if (cfg.fillerRightInches > 0) {
    const fR = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.fillerRightInches, bodyH, d),
      cabinetMat,
    );
    fR.position.set(w / 2 + cfg.fillerRightInches / 2, bodyY, 0);
    fR.castShadow = true;
    fR.receiveShadow = true;
    group.add(fR);
  }
  if (cfg.endPanelLeft) {
    const pL = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, h, d + 0.5),
      cabinetMat,
    );
    pL.position.set(-w / 2 - cfg.fillerLeftInches - 0.375, 0, 0.25);
    pL.castShadow = true;
    pL.receiveShadow = true;
    group.add(pL);
  }
  if (cfg.endPanelRight) {
    const pR = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, h, d + 0.5),
      cabinetMat,
    );
    pR.position.set(w / 2 + cfg.fillerRightInches + 0.375, 0, 0.25);
    pR.castShadow = true;
    pR.receiveShadow = true;
    group.add(pR);
  }
}

// Base Cabinet with Door Styles & Custom Colors
function buildBaseCabinet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
  cabinetMat: THREE.Material,
  countertopMat: THREE.Material,
  brassMat: THREE.Material,
  toeMat: THREE.Material,
  glassMat: THREE.Material,
) {
  const cfg = deriveCabinetConfig(obj);
  const toeH = Math.max(0, Math.min(8, cfg.toeKickHeightInches));

  if (toeH > 0.2) {
    const toe = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.5, toeH, d - 3),
      toeMat,
    );
    toe.position.set(0, -h / 2 + toeH / 2, -1.5);
    toe.receiveShadow = false;
    toe.castShadow = false;
    group.add(toe);
  }

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h - toeH, d), cabinetMat);
  box.position.set(0, toeH / 2, 0);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  addCabinetFillersAndPanels(group, w, h, d, toeH, cfg, cabinetMat);

  const cid = (obj.catalogId || "").toLowerCase();
  const name = (obj.name || "").toLowerCase();
  const doorStyle = (obj.doorStyle as any) || "shaker";
  const hwStyle = (obj.hardwareStyle as string) || "modern_bar";

  const is4Drawer =
    cid.includes("4drawer") ||
    cid.includes("db18-4") ||
    cid.includes("db24-4") ||
    name.includes("4-drawer");

  const is2Drawer =
    cid.includes("pots-pans") ||
    cid.includes("db36-2") ||
    name.includes("2-drawer") ||
    name.includes("pots & pans");

  const isApronSink =
    cid.includes("apron") ||
    cid.includes("farmhouse") ||
    cid.includes("fsb") ||
    name.includes("apron") ||
    name.includes("farmhouse");

  const isMicrowaveBase =
    cid.includes("microwave") ||
    cid.includes("mwb24") ||
    name.includes("microwave");

  const isSpicePullout =
    cid.includes("spice") ||
    cid.includes("b09-spice") ||
    (w <= 10 && !name.includes("corner"));

  const isTrayDivider =
    cid.includes("tray") ||
    cid.includes("b12-tray") ||
    name.includes("tray divider");

  const isBlindCorner =
    cid.includes("blind") ||
    cid.includes("bcb42") ||
    name.includes("blind corner");

  const is3Drawer =
    !is4Drawer &&
    !is2Drawer &&
    (cid.includes("drawer") ||
      name.includes("drawer") ||
      name.includes("db30") ||
      name.includes("db24") ||
      name.includes("db36"));

  const isTrash = cid.includes("trash") || name.includes("trash");
  const isCorner =
    !isBlindCorner &&
    (cid.includes("corner") ||
      name.includes("corner") ||
      name.includes("lazy susan"));

  if (isApronSink && !obj.cabinetConfig) {
    // =========================================================================
    // 1A. AMERICAN FARMHOUSE APRON SINK BASE (Fireclay Apron + Lower Doors)
    // =========================================================================
    const apronH = 10;
    const lowerH = h - toeH - apronH - 0.5;
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xfcfcfc,
      roughness: 0.15,
      metalness: 0.05,
    });
    // Exposed White Fireclay Apron Slab (prominent forward face)
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.2, apronH, 3.8),
      whiteMat,
    );
    apron.position.set(0, h / 2 - apronH / 2 + 0.2, d / 2 + 1.2);
    apron.castShadow = true;
    group.add(apron);

    // Double Shaker Doors below apron
    const doorW = (w - 1.2) / 2;
    const doorY = -h / 2 + toeH + lowerH / 2 + 0.2;
    [-doorW / 2 - 0.2, doorW / 2 + 0.2].forEach((dx, i) => {
      const door = createCabinetFrontDoor(
        doorW,
        lowerH,
        doorStyle,
        cabinetMat,
        brassMat,
        glassMat,
        i === 0 ? "right" : "left",
        hwStyle,
      );
      door.position.set(dx, doorY, d / 2 + 0.3);
      group.add(door);
    });
  } else if (is4Drawer && !obj.cabinetConfig) {
    // =========================================================================
    // 1B. 4-DRAWER ORGANIZER BANK (Cutlery, Spices, Utensils, Linens)
    // =========================================================================
    const drawerH = (h - toeH - 2.4) / 4;
    for (let i = 0; i < 4; i++) {
      const y = h / 2 - 0.5 - drawerH / 2 - i * (drawerH + 0.55);
      const drw = createCabinetDrawerFront(
        w - 1,
        drawerH,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, y, d / 2 + 0.3);
      group.add(drw);

      if (i < 3) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.4, 0.5, d + 0.3),
          cabinetMat,
        );
        rail.position.set(0, y - drawerH / 2 - 0.27, 0.15);
        group.add(rail);
      }
    }
  } else if (is2Drawer && !obj.cabinetConfig) {
    // =========================================================================
    // 1C. DEEP POTS & PANS 2-DRAWER BANK (36")
    // =========================================================================
    const drawerH = (h - toeH - 1.8) / 2;
    for (let i = 0; i < 2; i++) {
      const y = h / 2 - 0.5 - drawerH / 2 - i * (drawerH + 0.6);
      const drw = createCabinetDrawerFront(
        w - 1,
        drawerH,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, y, d / 2 + 0.3);
      group.add(drw);

      if (i === 0) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.4, 0.6, d + 0.3),
          cabinetMat,
        );
        rail.position.set(0, y - drawerH / 2 - 0.3, 0.15);
        group.add(rail);
      }
    }
  } else if (isMicrowaveBase && !obj.cabinetConfig) {
    // =========================================================================
    // 1D. UNDER-COUNTER MICROWAVE DRAWER BASE (24")
    // =========================================================================
    const mwH = 13.5;
    const mwY = h / 2 - mwH / 2 - 0.8;
    // Built-in Microwave stainless facade
    const mwMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.8,
      roughness: 0.2,
    });
    const mwBox = new THREE.Mesh(new THREE.BoxGeometry(w - 2, mwH, 1.5), mwMat);
    mwBox.position.set(0, mwY, d / 2 + 0.6);
    group.add(mwBox);

    const mwGlass = new THREE.Mesh(
      new THREE.BoxGeometry(w - 8, mwH - 3, 0.2),
      new THREE.MeshPhysicalMaterial({
        color: 0x090d16,
        roughness: 0.1,
        transparent: true,
        opacity: 0.8,
      }),
    );
    mwGlass.position.set(-1.5, mwY, d / 2 + 1.4);
    group.add(mwGlass);

    // Bottom Cookware Drawer
    const botH = h - toeH - mwH - 2.0;
    const botY = -h / 2 + toeH + botH / 2 + 0.2;
    const botDrw = createCabinetDrawerFront(
      w - 1,
      botH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    botDrw.position.set(0, botY, d / 2 + 0.3);
    group.add(botDrw);
  } else if (isSpicePullout && !obj.cabinetConfig) {
    // =========================================================================
    // 1E. VERTICAL SPICE PULLOUT BASE (9")
    // =========================================================================
    const dH = h - toeH - 0.8;
    const drw = createCabinetFrontDoor(
      w - 0.8,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      "none",
      hwStyle,
    );
    drw.position.set(0, -h / 2 + toeH + dH / 2 + 0.3, d / 2 + 0.3);
    group.add(drw);
    // Tall centered vertical pull
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 12, 12),
      brassMat,
    );
    bar.position.set(0, 0, d / 2 + 1.3);
    group.add(bar);
  } else if (isTrayDivider && !obj.cabinetConfig) {
    // =========================================================================
    // 1F. VERTICAL TRAY & COOKIE SHEET DIVIDER BASE (12")
    // =========================================================================
    const dH = h - toeH - 0.8;
    const door = createCabinetFrontDoor(
      w - 0.8,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      "right",
      hwStyle,
    );
    door.position.set(0, -h / 2 + toeH + dH / 2 + 0.3, d / 2 + 0.3);
    group.add(door);
  } else if (isBlindCorner && !obj.cabinetConfig) {
    // =========================================================================
    // 1G. BLIND CORNER BASE CABINET (42")
    // =========================================================================
    const dH = h - toeH - 0.8;
    const fillerW = 15;
    const doorW = w - fillerW - 1.2;
    // Decorative blank filler panel
    const filler = new THREE.Mesh(
      new THREE.BoxGeometry(fillerW, dH, 0.75),
      cabinetMat,
    );
    filler.position.set(
      -w / 2 + fillerW / 2 + 0.2,
      -h / 2 + toeH + dH / 2 + 0.3,
      d / 2 + 0.3,
    );
    group.add(filler);
    // Active Shaker Door
    const door = createCabinetFrontDoor(
      doorW,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      "left",
      hwStyle,
    );
    door.position.set(
      w / 2 - doorW / 2 - 0.3,
      -h / 2 + toeH + dH / 2 + 0.3,
      d / 2 + 0.3,
    );
    group.add(door);
  } else if (is3Drawer && !obj.cabinetConfig) {
    // =========================================================================
    // 1. 3-DRAWER BASE CABINET (Top Cutlery, Middle Pot, Bottom Deep Drawer)
    // Matches 2D floor plan & catalog preview 3-drawer bank exactly!
    // =========================================================================
    const drawerH1 = 6.8; // Top cutlery drawer
    const drawerH2 = 10.2; // Middle pot drawer
  } else if (isSpicePullout && !obj.cabinetConfig) {
    // =========================================================================
    // 1E. VERTICAL SPICE PULLOUT BASE (9")
    // =========================================================================
    const dH = h - toeH - 0.8;
    const drw = createCabinetFrontDoor(
      w - 0.8,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      "none",
      hwStyle,
    );
    drw.position.set(0, -h / 2 + toeH + dH / 2 + 0.3, d / 2 + 0.3);
    group.add(drw);
    // Tall centered vertical pull
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 12, 12),
      brassMat,
    );
    bar.position.set(0, 0, d / 2 + 1.3);
    group.add(bar);
  } else if (isTrayDivider && !obj.cabinetConfig) {
    // =========================================================================
    // 1F. VERTICAL TRAY & COOKIE SHEET DIVIDER BASE (12")
    // =========================================================================
    const dH = h - toeH - 0.8;
    const door = createCabinetFrontDoor(
      w - 0.8,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      "right",
      hwStyle,
    );
    door.position.set(0, -h / 2 + toeH + dH / 2 + 0.3, d / 2 + 0.3);
    group.add(door);
  } else if (isBlindCorner && !obj.cabinetConfig) {
    // =========================================================================
    // 1G. BLIND CORNER BASE CABINET (42")
    // =========================================================================
    const dH = h - toeH - 0.8;
    const fillerW = 15;
    const doorW = w - fillerW - 1.2;
    // Decorative blank filler panel
    const filler = new THREE.Mesh(
      new THREE.BoxGeometry(fillerW, dH, 0.75),
      cabinetMat,
    );
    filler.position.set(
      -w / 2 + fillerW / 2 + 0.2,
      -h / 2 + toeH + dH / 2 + 0.3,
      d / 2 + 0.3,
    );
    group.add(filler);
    // Active Shaker Door
    const door = createCabinetFrontDoor(
      doorW,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      "left",
      hwStyle,
    );
    door.position.set(
      w / 2 - doorW / 2 - 0.3,
      -h / 2 + toeH + dH / 2 + 0.3,
      d / 2 + 0.3,
    );
    group.add(door);
  } else if (is3Drawer && !obj.cabinetConfig) {
    // =========================================================================
    // 1. 3-DRAWER BASE CABINET (Top Cutlery, Middle Pot, Bottom Deep Drawer)
    // Matches 2D floor plan & catalog preview 3-drawer bank exactly!
    // =========================================================================
    const drawerH1 = 6.8; // Top cutlery drawer
    const drawerH2 = 10.2; // Middle pot drawer
    const drawerH3 = 11.0; // Bottom deep drawer

    const y1 = h / 2 - drawerH1 / 2 - 0.5;
    const y2 = y1 - drawerH1 / 2 - drawerH2 / 2 - 0.6;
    const y3 = y2 - drawerH2 / 2 - drawerH3 / 2 - 0.6;

    const drawerConfigs = [
      { h: drawerH1, y: y1 },
      { h: drawerH2, y: y2 },
      { h: drawerH3, y: y3 },
    ];

    drawerConfigs.forEach((dc) => {
      const drw = createCabinetDrawerFront(
        w - 1,
        dc.h,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, dc.y, d / 2 + 0.3);
      group.add(drw);
    });

    // Horizontal Face Frame Divider Rails between Drawers
    [y1 - drawerH1 / 2 - 0.3, y2 - drawerH2 / 2 - 0.3].forEach((railY) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.4, 0.6, d + 0.3),
        cabinetMat,
      );
      rail.position.set(0, railY, 0.15);
      rail.castShadow = true;
      group.add(rail);

      const shadowGroove = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.8, 0.18, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
      );
      shadowGroove.position.set(0, railY, d / 2 + 0.32);
      group.add(shadowGroove);
    });
  } else if (isTrash) {
    // =========================================================================
    // 2. DOUBLE TRASH PULLOUT CABINET
    // =========================================================================
    const topH = 6.8;
    const topY = h / 2 - topH / 2 - 0.5;
    const topDrw = createCabinetDrawerFront(
      w - 1,
      topH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    topDrw.position.set(0, topY, d / 2 + 0.3);
    group.add(topDrw);

    const splitRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.4, 0.6, d + 0.3),
      cabinetMat,
    );
    splitRail.position.set(0, topY - topH / 2 - 0.3, 0.15);
    group.add(splitRail);

    const botH = h - 4 - topH - 1.5;
    const botY = -h / 2 + 4 + botH / 2 + 0.2;
    const botDrw = createCabinetDrawerFront(
      w - 1,
      botH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    botDrw.position.set(0, botY, d / 2 + 0.3);
    group.add(botDrw);
  } else if (isCorner && !obj.cabinetConfig) {
    // =========================================================================
    // 3. CORNER LAZY SUSAN BASE CABINET
    // =========================================================================
    const dH = h - 6;
    const numDoors = 2;
    const dW = w / numDoors - 0.7;
    for (let i = 0; i < numDoors; i++) {
      const doorX = -w / 4 + (i * w) / 2;
      const handleSide = i === 0 ? "right" : "left";
      const doorGroup = createCabinetFrontDoor(
        dW,
        dH,
        doorStyle,
        cabinetMat,
        brassMat,
        glassMat,
        handleSide,
        hwStyle,
      );
      doorGroup.position.set(doorX, 2, d / 2 + 0.3);
      group.add(doorGroup);
    }
  } else {
    // =========================================================================
    // 4. PARAMETRIC BASE CABINET (Supports custom drawersCount, doorsCount & hingeSide)
    // =========================================================================
    const numDrawers = Math.max(0, Math.min(6, cfg.drawersCount));
    const numDoors = Math.max(0, Math.min(6, cfg.doorsCount));
    const bodyH = h - toeH;
    const usableTop = h / 2 - 0.5;
    const drawerGap = 0.6;
    const singleDrawerH =
      numDoors === 0 && numDrawers > 0
        ? Math.max(
            4,
            (bodyH - 1 - drawerGap * Math.max(0, numDrawers - 1)) / numDrawers,
          )
        : Math.min(6.8, Math.max(4, (bodyH * 0.42) / Math.max(1, numDrawers)));

    let cursorY = usableTop;
    for (let dIdx = 0; dIdx < numDrawers; dIdx++) {
      const drwY = cursorY - singleDrawerH / 2;
      const drw = createCabinetDrawerFront(
        w - 1,
        singleDrawerH,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, drwY, d / 2 + 0.3);
      group.add(drw);
      cursorY -= singleDrawerH + drawerGap;
      if (dIdx < numDrawers - 1 || numDoors > 0) {
        const splitBar = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.5, 0.5, d + 0.3),
          cabinetMat,
        );
        splitBar.position.set(0, cursorY + drawerGap / 2, 0.15);
        group.add(splitBar);
      }
    }

    if (numDoors > 0) {
      const bottomEdge = -h / 2 + toeH + 0.4;
      const lowerH = Math.max(6, cursorY - bottomEdge);
      const lowerY = bottomEdge + lowerH / 2;
      const doorSpan = (w - 0.8) / numDoors;
      const dW = Math.max(3, doorSpan - 0.35);

      for (let i = 0; i < numDoors; i++) {
        const doorX = -(w - 0.8) / 2 + doorSpan * (i + 0.5);
        const handleSide = resolveDoorHandleSide(i, numDoors, cfg.hingeSide);
        const doorGroup = createCabinetFrontDoor(
          dW,
          lowerH,
          doorStyle,
          cabinetMat,
          brassMat,
          glassMat,
          handleSide,
          hwStyle,
          numDrawers > 0 ? lowerH / 2 - 4.5 : 0,
        );
        doorGroup.position.set(doorX, lowerY, d / 2 + 0.3);
        group.add(doorGroup);
      }
    }
  }

  // Countertop with authentic roundness & edge profile (flush on sides to attach cleanly to walls)
  const edgeProfile = obj.countertopEdge || "square";
  const top = buildCountertopSlabWithEdge(
    w,
    1.5,
    d + 1.2,
    edgeProfile,
    countertopMat,
    h,
  );
  top.position.set(0, h / 2 + 0.75, 0.6);
  group.add(top);

  // Propped cutting board accessory on counter
  if (w >= 36 && obj.id.includes("nw")) {
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0x9a6b3e,
      roughness: 0.4,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(9, 14, 0.8), boardMat);
    board.position.set(-w * 0.25, h / 2 + 7.5, -d / 2 + 2.5);
    board.rotation.x = -0.15;
    board.castShadow = true;
    group.add(board);
  }
}

// Upper Wall Cabinet - Authentic Distinct Models for Glass Front Display, Open Shelves, and Standard Wall Units
function buildWallCabinet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
  cabinetMat: THREE.Material,
  brassMat: THREE.Material,
  glassMat: THREE.Material,
) {
  const cid = obj.catalogId || "";
  const name = (obj.name || "").toLowerCase();
  const isWineRack =
    cid.includes("wine") || cid.includes("wrc") || name.includes("wine");

  const isPlateRack =
    cid.includes("plate") || cid.includes("pr30") || name.includes("plate");

  const isMantelHood =
    cid.includes("mantel") ||
    cid.includes("wh36") ||
    (cid.includes("hood") && !cid.includes("island"));

  const isStackedGlass =
    cid.includes("stacked") || cid.includes("stk") || name.includes("stacked");

  const isGlass =
    isStackedGlass ||
    obj.doorStyle === "glass_inset" ||
    cid.includes("glass") ||
    name.includes("glass") ||
    cid.includes("prairie");
  const isOpenShelf =
    !isWineRack &&
    !isPlateRack &&
    ((obj.doorStyle as string) === "open_shelf" ||
      cid.includes("open") ||
      name.includes("open"));
  const isCorner = cid.includes("corner") || name.includes("corner");

  const cfg = deriveCabinetConfig(obj);
  const hwStyle = obj.hardwareStyle || "modern_bar";

  // WINE & STEMWARE WALL CABINET 30"
  if (isWineRack) {
    const wineMat = new THREE.MeshStandardMaterial({
      color: 0x854d0e,
      roughness: 0.5,
    });
    // Open Carcass Box
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cabinetMat);
    box.position.set(0, 0, 0);
    group.add(box);

    const niche = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1.6, h - 2.0, d),
      wineMat,
    );
    niche.position.set(0, 0.5, 0.2);
    group.add(niche);

    // Diagonal X-Lattice Wine Bottle Dividers
    const xDiag1 = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2.5, 0.8, d - 1.5),
      wineMat,
    );
    xDiag1.rotation.z = Math.PI / 4;
    xDiag1.position.set(0, 1, 0.5);
    group.add(xDiag1);

    const xDiag2 = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2.5, 0.8, d - 1.5),
      wineMat,
    );
    xDiag2.rotation.z = -Math.PI / 4;
    xDiag2.position.set(0, 1, 0.5);
    group.add(xDiag2);

    // Hanging Under-Cabinet Stemware Rails
    [-w * 0.3, -w * 0.1, w * 0.1, w * 0.3].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.4, d - 2),
        brassMat,
      );
      rail.position.set(rx, -h / 2 + 0.5, 0);
      group.add(rail);
    });

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, d + 0.6),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.75, 0.3);
    group.add(crown);
    return;
  }

  // COTTAGE PLATE DISPLAY RACK 30"
  if (isPlateRack) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cabinetMat);
    group.add(box);

    // Vertical turned wood spindle dowels
    for (let s = -2; s <= 2; s++) {
      const spindle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, h - 6, 8),
        cabinetMat,
      );
      spindle.position.set(s * (w / 6.5), 1, d / 2 - 1.5);
      group.add(spindle);

      // Upright ceramic plates behind spindles
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.2, 0.4, 16),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.1 }),
      );
      plate.rotation.x = Math.PI / 2;
      plate.position.set(s * (w / 6.5), 1, d / 2 - 2.5);
      group.add(plate);
    }

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, d + 0.6),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.75, 0.3);
    group.add(crown);
    return;
  }

  // AMERICAN WOOD RANGE HOOD MANTEL 36"
  if (isMantelHood) {
    // Flared Canopy
    const mantelBottomH = 5;
    const canopyH = h - mantelBottomH;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(w, canopyH, d),
      cabinetMat,
    );
    canopy.position.set(0, mantelBottomH / 2, 0);
    group.add(canopy);

    // Decorative corbels on left & right
    [-w / 2 + 2, w / 2 - 2].forEach((cx) => {
      const corbel = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, mantelBottomH, 3),
        cabinetMat,
      );
      corbel.position.set(cx, -h / 2 + mantelBottomH / 2, d / 2 - 1.5);
      group.add(corbel);
    });

    // Lower mantel shelf & stainless baffle
    const mantelShelf = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1, 1.2, d + 1),
      cabinetMat,
    );
    mantelShelf.position.set(0, -h / 2 + mantelBottomH, 0.5);
    group.add(mantelShelf);

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.5, 1.8, d + 1),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.9, 0.5);
    group.add(crown);
    return;
  }

  // STACKED TRANSOM GLASS UPPER 36" (42"H)
  if (isStackedGlass) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cabinetMat);
    group.add(box);

    const transomH = 11;
    const lowerDoorH = h - transomH - 2;
    const doorW = (w - 1.2) / 2;

    // Upper lighted glass transom doors
    const transomY = h / 2 - transomH / 2 - 0.5;
    [-doorW / 2 - 0.2, doorW / 2 + 0.2].forEach((dx) => {
      const tDoor = createCabinetFrontDoor(
        doorW,
        transomH,
        "glass_inset",
        cabinetMat,
        brassMat,
        glassMat,
        "none",
        hwStyle,
      );
      tDoor.position.set(dx, transomY, d / 2 + 0.3);
      group.add(tDoor);
    });

    // Divider face rail
    const divRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.4, 0.6, 0.8),
      cabinetMat,
    );
    divRail.position.set(0, transomY - transomH / 2 - 0.3, d / 2 + 0.3);
    group.add(divRail);

    // Lower main shaker doors
    const lowerY = -h / 2 + lowerDoorH / 2 + 0.5;
    [-doorW / 2 - 0.2, doorW / 2 + 0.2].forEach((dx, i) => {
      const door = createCabinetFrontDoor(
        doorW,
        lowerDoorH,
        doorStyle,
        cabinetMat,
        brassMat,
        glassMat,
        i === 0 ? "right" : "left",
        hwStyle,
      );
      door.position.set(dx, lowerY, d / 2 + 0.3);
      group.add(door);
    });

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, d + 0.6),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.75, 0.3);
    group.add(crown);
    return;
  }
  const numDoors =
    obj.cabinetConfig?.doorsCount !== undefined
      ? Math.max(0, Math.min(6, cfg.doorsCount))
      : w >= 24
        ? 2
        : 1;
  const numDrawers =
    obj.cabinetConfig?.drawersCount !== undefined
      ? Math.max(0, Math.min(4, cfg.drawersCount))
      : 0;
  const drawerUnitH =
    numDrawers > 0 ? Math.min(5.2, (h * 0.38) / numDrawers) : 0;
  const drawersTotalH =
    numDrawers > 0 ? numDrawers * drawerUnitH + numDrawers * 0.5 : 0;
  const doorSpan = numDoors > 0 ? (w - 0.8) / numDoors : w - 0.8;
  const dW = Math.max(3, doorSpan - 0.35);
  const dH = Math.max(6, h - 1.5 - drawersTotalH);
  const doorsCenterY = drawersTotalH / 2;

  addCabinetFillersAndPanels(group, w, h, d, 0, cfg, cabinetMat);

  // 1. OPEN DISPLAY SHELF CABINET (NO FRONT DOORS, RECESSED TIERS)
  if (isOpenShelf) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), cabinetMat);
    back.position.set(0, 0, -d / 2 + 0.3);
    group.add(back);

    const topP = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.7, d - 0.6),
      cabinetMat,
    );
    topP.position.set(0, h / 2 - 0.35, 0.3);
    group.add(topP);

    const botP = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.7, d - 0.6),
      cabinetMat,
    );
    botP.position.set(0, -h / 2 + 0.35, 0.3);
    group.add(botP);

    const leftP = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, h - 1.4, d - 0.6),
      cabinetMat,
    );
    leftP.position.set(-w / 2 + 0.35, 0, 0.3);
    group.add(leftP);

    const rightP = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, h - 1.4, d - 0.6),
      cabinetMat,
    );
    rightP.position.set(w / 2 - 0.35, 0, 0.3);
    group.add(rightP);

    // 2 Interior Open Display Shelves
    [-h / 6, h / 6].forEach((sy) => {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(w - 1.4, 0.7, d - 1.0),
        cabinetMat,
      );
      shelf.position.set(0, sy, 0.2);
      group.add(shelf);
    });

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, d + 0.6),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.75, 0.3);
    group.add(crown);
    return;
  }

  // 2. GLASS FRONT DISPLAY CABINET (HOLLOW CARCASS + INTERIOR GLASS SHELVES + MULLION DOORS)
  if (isGlass) {
    // 100% Solid wood exterior carcass: solid sides, solid top, solid bottom (only front has glass)
    const interiorCarcassMat = (
      cabinetMat as THREE.MeshStandardMaterial
    ).clone();
    interiorCarcassMat.roughness = 0.25;
    interiorCarcassMat.metalness = 0.02;

    const sideThick = 0.85;

    // Solid wood left side panel (full depth d, full height h)
    const leftP = new THREE.Mesh(
      new THREE.BoxGeometry(sideThick, h, d),
      cabinetMat,
    );
    leftP.position.set(-w / 2 + sideThick / 2, 0, 0);
    leftP.castShadow = true;
    leftP.receiveShadow = true;
    group.add(leftP);

    // Solid wood right side panel (full depth d, full height h)
    const rightP = new THREE.Mesh(
      new THREE.BoxGeometry(sideThick, h, d),
      cabinetMat,
    );
    rightP.position.set(w / 2 - sideThick / 2, 0, 0);
    rightP.castShadow = true;
    rightP.receiveShadow = true;
    group.add(rightP);

    // Solid wood top panel (full depth d)
    const topP = new THREE.Mesh(
      new THREE.BoxGeometry(w - sideThick * 2, sideThick, d),
      cabinetMat,
    );
    topP.position.set(0, h / 2 - sideThick / 2, 0);
    topP.castShadow = true;
    topP.receiveShadow = true;
    group.add(topP);

    // Solid wood bottom panel (full depth d)
    const botP = new THREE.Mesh(
      new THREE.BoxGeometry(w - sideThick * 2, sideThick, d),
      cabinetMat,
    );
    botP.position.set(0, -h / 2 + sideThick / 2, 0);
    botP.castShadow = true;
    botP.receiveShadow = true;
    group.add(botP);

    // Solid wood back panel
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(w - sideThick * 2, h - sideThick * 2, 0.6),
      interiorCarcassMat,
    );
    back.position.set(0, 0, -d / 2 + 0.3);
    back.receiveShadow = false;
    group.add(back);

    // Integrated Interior LED Showcase Lighting (illuminates shelves & display items)
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffedd5,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const ledPuck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 0.25, 16),
      ledMat,
    );
    ledPuck.position.set(0, h / 2 - 0.5, 0.2);
    group.add(ledPuck);

    const interiorLight = new THREE.PointLight(0xfff7ed, 0.95, 42);
    interiorLight.position.set(0, h / 2 - 1.2, 0.2);
    group.add(interiorLight);

    // Luminous Tempered Interior Display Shelves
    const interiorGlassShelfMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.55,
      roughness: 0.1,
      metalness: 0.05,
      depthWrite: false,
    });
    [-h / 6, h / 6].forEach((sy) => {
      const sh = new THREE.Mesh(
        new THREE.BoxGeometry(w - 1.5, 0.35, d - 1.6),
        interiorGlassShelfMat,
      );
      sh.position.set(0, sy, 0.1);
      group.add(sh);

      // Shelf support pegs on left & right
      [-w / 2 + 0.7, w / 2 - 0.7].forEach((cx) => {
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.35, 8),
          brassMat,
        );
        pin.position.set(cx, sy - 0.25, 0.1);
        group.add(pin);
      });
    });

    // Interior Decorative Display Items (White ceramic dish stacks & mugs)
    const displayCeramicMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.02,
    });
    const stack1 = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 1.8, 1.4, 18),
      displayCeramicMat,
    );
    stack1.position.set(-w / 5, -h / 6 + 0.8, 0.1);
    group.add(stack1);

    const stack2 = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 1.5, 1.2, 18),
      displayCeramicMat,
    );
    stack2.position.set(w / 5, h / 6 + 0.75, 0.1);
    group.add(stack2);

    // Front Glass Inset Mullion Doors
    for (let i = 0; i < numDoors; i++) {
      const doorX = -(w - 0.8) / 2 + doorSpan * (i + 0.5);
      const handleSide = resolveDoorHandleSide(i, numDoors, cfg.hingeSide);

      const doorGroup = createCabinetFrontDoor(
        dW,
        dH,
        "glass_inset",
        cabinetMat,
        brassMat,
        glassMat,
        handleSide,
        hwStyle,
      );
      doorGroup.position.set(doorX, doorsCenterY, d / 2 + 0.25);
      group.add(doorGroup);
    }

    // Crown Moulding
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, d + 0.6),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.75, 0.3);
    group.add(crown);
    return;
  }

  // 3. STANDARD SOLID WALL CABINET (SHAKER / SLAB / FLUTED)
  const wallBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cabinetMat);
  wallBox.castShadow = true;
  wallBox.receiveShadow = true;
  group.add(wallBox);

  const doorStyle = obj.doorStyle || "shaker";

  for (let i = 0; i < numDoors; i++) {
    const doorX = -(w - 0.8) / 2 + doorSpan * (i + 0.5);
    const handleSide = resolveDoorHandleSide(i, numDoors, cfg.hingeSide);

    const doorGroup = createCabinetFrontDoor(
      dW,
      dH,
      doorStyle,
      cabinetMat,
      brassMat,
      glassMat,
      handleSide,
      hwStyle,
    );
    doorGroup.position.set(doorX, doorsCenterY, d / 2 + 0.25);
    group.add(doorGroup);
  }

  for (let drIdx = 0; drIdx < numDrawers; drIdx++) {
    const drY = -h / 2 + 0.6 + drawerUnitH / 2 + drIdx * (drawerUnitH + 0.5);
    const drw = createCabinetDrawerFront(
      w - 0.8,
      drawerUnitH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    drw.position.set(0, drY, d / 2 + 0.25);
    group.add(drw);
  }

  // Crown moulding on top (flush on sides to attach cleanly to walls)
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(w, 1.5, d + 0.6),
    cabinetMat,
  );
  crown.position.set(0, h / 2 + 0.75, 0.3);
  group.add(crown);
}

// Tall Cabinet
function buildTallCabinet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  cabinetMat: THREE.Material,
  brassMat: THREE.Material,
  toeMat: THREE.Material,
  obj?: DesignObject,
  glassMat?: THREE.Material,
) {
  if (
    obj?.catalogId?.includes("pillar") ||
    obj?.catalogId?.includes("column") ||
    obj?.catalogId?.includes("bumpout") ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("pillar")) ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("column")) ||
    (obj?.category as any) === "pillar"
  ) {
    buildArchitecturalPillar(group, w, h, d, obj!, {
      trimMat: cabinetMat,
      wallMat: cabinetMat,
    });
    return;
  }

  const toe = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 4, d - 3), toeMat);
  toe.position.set(0, -h / 2 + 2, -1.5);
  group.add(toe);

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h - 4, d), cabinetMat);
  box.position.set(0, 2, 0);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  const doorStyle = obj?.doorStyle || "shaker";
  const hwStyle = obj?.hardwareStyle || "modern_bar";
  const defaultGlass =
    glassMat ||
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

  const isFridgeSurround =
    obj?.catalogId?.includes("fridge") ||
    obj?.catalogId?.includes("ref-enc") ||
    (Boolean(obj?.name) &&
      obj!.name.toLowerCase().includes("refrigerator surround"));

  if (isFridgeSurround) {
    const gableThick = 1.0;
    // Left full-depth floor-to-ceiling gable panel
    const leftGable = new THREE.Mesh(
      new THREE.BoxGeometry(gableThick, h, d),
      cabinetMat,
    );
    leftGable.position.set(-w / 2 + gableThick / 2, 0, 0);
    group.add(leftGable);
    // Right full-depth floor-to-ceiling gable panel
    const rightGable = new THREE.Mesh(
      new THREE.BoxGeometry(gableThick, h, d),
      cabinetMat,
    );
    rightGable.position.set(w / 2 - gableThick / 2, 0, 0);
    group.add(rightGable);

    // Overhead 24" Deep Bridge Cabinet
    const bridgeH = 24;
    const bridgeW = w - gableThick * 2;
    const bridgeBox = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeW, bridgeH, d),
      cabinetMat,
    );
    bridgeBox.position.set(0, h / 2 - bridgeH / 2, 0);
    group.add(bridgeBox);

    const doorW = (bridgeW - 0.8) / 2;
    [-doorW / 2 - 0.2, doorW / 2 + 0.2].forEach((dx, i) => {
      const door = createCabinetFrontDoor(
        doorW,
        bridgeH - 1,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        i === 0 ? "right" : "left",
        hwStyle,
      );
      door.position.set(dx, h / 2 - bridgeH / 2, d / 2 + 0.3);
      group.add(door);
    });

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 2.0, d + 0.8),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.8, 0.4);
    group.add(crown);
    return;
  }

  const isChefPantry =
    obj?.catalogId?.includes("chef") ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("chef"));

  if (isChefPantry) {
    const upperH = (h - 6) * 0.58;
    const lowerH = (h - 6) * 0.38;
    const doorW = (w - 1.2) / 2;

    const upperY = h / 2 - upperH / 2 - 1;
    [-doorW / 2 - 0.2, doorW / 2 + 0.2].forEach((dx, i) => {
      const door = createCabinetFrontDoor(
        doorW,
        upperH,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        i === 0 ? "right" : "left",
        hwStyle,
        -upperH / 2 + 8,
      );
      door.position.set(dx, upperY, d / 2 + 0.3);
      group.add(door);
    });

    const lowerY = -h / 2 + 4 + lowerH / 2;
    [-doorW / 2 - 0.2, doorW / 2 + 0.2].forEach((dx, i) => {
      const door = createCabinetFrontDoor(
        doorW,
        lowerH,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        i === 0 ? "right" : "left",
        hwStyle,
        lowerH / 2 - 8,
      );
      door.position.set(dx, lowerY, d / 2 + 0.3);
      group.add(door);
    });

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 2.2, d + 0.8),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + 0.9, 0.4);
    group.add(crown);
    return;
  }

  const isOven =
    obj?.catalogId?.includes("oven") ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("oven"));

  const isLinen =
    obj?.catalogId?.includes("linen") ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("linen"));

  if (isOven) {
    // 1. BUILT-IN DOUBLE OVEN / MICROWAVE TOWER (30"W x 96"H)
    const ssMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.22,
    });
    const darkGlass = new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.75,
      roughness: 0.1,
      metalness: 0.1,
    });

    // Top Storage Door
    const topDoorH = Math.max(12, h * 0.18);
    const topDoor = createCabinetFrontDoor(
      w - 1,
      topDoorH,
      doorStyle,
      cabinetMat,
      brassMat,
      defaultGlass,
      "right",
      hwStyle,
    );
    topDoor.position.set(0, h / 2 - topDoorH / 2 - 1, d / 2 + 0.3);
    group.add(topDoor);

    // Microwave / Upper Speed Oven
    const microH = 16;
    const microY = h / 2 - topDoorH - microH / 2 - 2;
    const microFrame = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2, microH, 1.2),
      ssMat,
    );
    microFrame.position.set(0, microY, d / 2 + 0.6);
    microFrame.castShadow = true;
    group.add(microFrame);

    const microWindow = new THREE.Mesh(
      new THREE.BoxGeometry(w - 9, microH - 4.5, 0.4),
      darkGlass,
    );
    microWindow.position.set(-2, microY, d / 2 + 1.25);
    group.add(microWindow);

    // Micro Handle
    const microHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, w - 12, 12),
      brassMat,
    );
    microHandle.rotation.z = Math.PI / 2;
    microHandle.position.set(-2, microY - 4.5, d / 2 + 1.9);
    microHandle.castShadow = true;
    group.add(microHandle);

    // Lower Main Convection Oven
    const ovenH = 24;
    const ovenY = microY - microH / 2 - ovenH / 2 - 2;
    const ovenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2, ovenH, 1.2),
      ssMat,
    );
    ovenFrame.position.set(0, ovenY, d / 2 + 0.6);
    ovenFrame.castShadow = true;
    group.add(ovenFrame);

    const ovenWindow = new THREE.Mesh(
      new THREE.BoxGeometry(w - 7, ovenH - 6.5, 0.4),
      darkGlass,
    );
    ovenWindow.position.set(0, ovenY - 1, d / 2 + 1.25);
    group.add(ovenWindow);

    // Oven Handle
    const ovenHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, w - 10, 12),
      brassMat,
    );
    ovenHandle.rotation.z = Math.PI / 2;
    ovenHandle.position.set(0, ovenY + ovenH / 2 - 4.5, d / 2 + 1.9);
    ovenHandle.castShadow = true;
    group.add(ovenHandle);

    // Bottom Storage / Pan Drawer
    const botDrawerH = Math.max(8, ovenY - ovenH / 2 - (-h / 2 + 4) - 1.5);
    const botDrawer = createCabinetDrawerFront(
      w - 1,
      botDrawerH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    botDrawer.position.set(0, -h / 2 + 4 + botDrawerH / 2, d / 2 + 0.3);
    group.add(botDrawer);
    return;
  }

  if (isLinen) {
    // 2. TALL BATHROOM LINEN TOWER (18"W x 84"H)
    // Upper section: Glass door with folded towels
    const upperH = (h - 6) * 0.58;
    const upperDoor = createCabinetFrontDoor(
      w - 1,
      upperH,
      "glass_inset",
      cabinetMat,
      brassMat,
      defaultGlass,
      "right",
      hwStyle,
    );
    upperDoor.position.set(0, h / 2 - upperH / 2 - 1, d / 2 + 0.3);
    group.add(upperDoor);

    // Lower 3 Drawers
    const lowerH = (h - 6) * 0.38;
    const drawerH = lowerH / 3 - 0.5;
    for (let di = 0; di < 3; di++) {
      const dy = -h / 2 + 4 + drawerH / 2 + di * (drawerH + 0.5);
      const drw = createCabinetDrawerFront(
        w - 1,
        drawerH,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, dy, d / 2 + 0.3);
      group.add(drw);
    }
    return;
  }

  const isBroom =
    obj?.catalogId?.includes("broom") ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("broom"));

  if (isBroom) {
    // 3A. TALL BROOM & UTILITY CLOSET (18"W x 84"H)
    const crownH = 2.0;
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, crownH, d + 0.8),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + crownH / 2 - 0.2, 0.4);
    crown.castShadow = true;
    group.add(crown);

    const doorH = h - 6;
    const door = createCabinetFrontDoor(
      w - 1,
      doorH,
      doorStyle,
      cabinetMat,
      brassMat,
      defaultGlass,
      "right",
      hwStyle,
      0,
    );
    door.position.set(0, -h / 2 + 4 + doorH / 2, d / 2 + 0.3);
    group.add(door);
    return;
  }

  const isGlassPantry =
    obj?.catalogId?.includes("glass") ||
    (Boolean(obj?.name) && obj!.name.toLowerCase().includes("glass"));

  if (isGlassPantry) {
    // 3B. TALL GLASS DISPLAY PANTRY (30"W x 96"H)
    const crownH = 2.2;
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, crownH, d + 0.8),
      cabinetMat,
    );
    crown.position.set(0, h / 2 + crownH / 2 - 0.2, 0.4);
    crown.castShadow = true;
    group.add(crown);

    // Upper Section: Dual Framed Glass Doors
    const upperH = (h - 6) * 0.65;
    const numDoors = 2;
    const dW = (w - 1) / numDoors - 0.4;
    for (let di = 0; di < numDoors; di++) {
      const dx = -w / 4 + (di * w) / 2;
      const hSide = di === 0 ? "right" : "left";
      const gDoor = createCabinetFrontDoor(
        dW,
        upperH,
        "glass_inset",
        cabinetMat,
        brassMat,
        defaultGlass,
        hSide,
        hwStyle,
        -upperH / 2 + 6,
      );
      gDoor.position.set(dx, h / 2 - upperH / 2 - 1, d / 2 + 0.3);
      group.add(gDoor);
    }

    // Lower 2 Deep Drawers
    const lowerH = (h - 6) * 0.32;
    const drwH = lowerH / 2 - 0.6;
    for (let di = 0; di < 2; di++) {
      const dy = -h / 2 + 4 + drwH / 2 + di * (drwH + 0.6);
      const drw = createCabinetDrawerFront(
        w - 1,
        drwH,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, dy, d / 2 + 0.3);
      group.add(drw);
    }
    return;
  }

  // 3C. STANDARD TALL UTILITY / PANTRY
  // Top Crown Molding Return (matching 2D preview crown return)
  const crownH = 2.2;
  const crownD = d + 1.2;
  const crownW = w + 1.2;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(crownW, crownH, crownD),
    cabinetMat,
  );
  crown.position.set(0, h / 2 + crownH / 2 - 0.2, 0.4);
  crown.castShadow = true;
  group.add(crown);

  const crownLip = new THREE.Mesh(
    new THREE.BoxGeometry(crownW + 0.8, 0.6, crownD + 0.8),
    cabinetMat,
  );
  crownLip.position.set(0, h / 2 + crownH + 0.1, 0.5);
  crownLip.castShadow = true;
  group.add(crownLip);

  // Split reveal divider between upper and lower doors
  const upperH = (h - 6) * 0.58;
  const lowerH = (h - 6) * 0.38;

  const splitH = 0.9;
  const splitBar = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.5, splitH, d + 0.4),
    cabinetMat,
  );
  splitBar.position.set(0, h / 2 - upperH - 1.5, 0.2);
  group.add(splitBar);

  // Upper Pantry Doors (with handle placed towards bottom of door near waist/chest level, matching 2D preview)
  const upperHandleY = -upperH / 2 + 7;
  const upperDoor = createCabinetFrontDoor(
    w - 1,
    upperH,
    doorStyle,
    cabinetMat,
    brassMat,
    defaultGlass,
    "right",
    hwStyle,
    upperHandleY,
  );
  upperDoor.position.set(0, h / 2 - upperH / 2 - 1, d / 2 + 0.3);
  group.add(upperDoor);

  // Lower Pantry Doors (with handle placed towards top of door near waist level, matching 2D preview)
  const lowerHandleY = lowerH / 2 - 7;
  const lowerDoor = createCabinetFrontDoor(
    w - 1,
    lowerH,
    doorStyle,
    cabinetMat,
    brassMat,
    defaultGlass,
    "right",
    hwStyle,
    lowerHandleY,
  );
  lowerDoor.position.set(0, -h / 2 + 4 + lowerH / 2, d / 2 + 0.3);
  group.add(lowerDoor);
}

// Refrigerator
function buildFridge(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  brassMat: THREE.Material,
  darkMetalMat: THREE.Material,
  glassMat: THREE.Material,
  obj?: DesignObject,
  cabinetMat?: THREE.Material,
) {
  const style = obj?.applianceStyle || "french_door";
  const customColor = obj?.finishColor;

  let bodyMat = stainlessMat;
  if (style === "matte_black") {
    bodyMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.75,
      metalness: 0.15,
    });
  } else if (style === "retro_vintage") {
    bodyMat = new THREE.MeshStandardMaterial({
      color: customColor
        ? new THREE.Color(customColor)
        : new THREE.Color(0xdce5e4),
      roughness: 0.18,
      metalness: 0.05,
    });
  } else if (style === "integrated_panel" && cabinetMat) {
    bodyMat = cabinetMat;
  }

  const body = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 4, Math.min(0.65, d / 12)),
    bodyMat,
  );
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  if (style === "retro_vintage") {
    // 1950s curved chrome corners & vintage latch handles
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.95,
      roughness: 0.05,
    });
    const splitY = h * 0.18;
    const splitStrip = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.8, 0.4),
      chromeMat,
    );
    splitStrip.position.set(0, splitY, d / 2 + 0.2);
    group.add(splitStrip);

    const latchGeom = new THREE.BoxGeometry(1.2, 5.5, 1.4);
    const upperLatch = new THREE.Mesh(latchGeom, chromeMat);
    upperLatch.position.set(-w / 2 + 3.5, splitY + 4, d / 2 + 0.7);
    upperLatch.castShadow = true;
    group.add(upperLatch);

    const lowerLatch = new THREE.Mesh(latchGeom, chromeMat);
    lowerLatch.position.set(-w / 2 + 3.5, splitY - 5, d / 2 + 0.7);
    lowerLatch.castShadow = true;
    group.add(lowerLatch);

    const badge = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 0.3), chromeMat);
    badge.position.set(0, h * 0.4, d / 2 + 0.2);
    group.add(badge);
    return;
  }

  if (style === "beverage_glass") {
    // Double showcase glass doors with illuminated beverage shelves
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      transmission: 0.82,
      transparent: true,
      opacity: 0.4,
      roughness: 0.05,
    });

    [-w / 4, w / 4].forEach((doorX, idx) => {
      const gDoor = new THREE.Mesh(
        new THREE.BoxGeometry(w / 2 - 0.8, h - 2, 0.4),
        glassDoorMat,
      );
      gDoor.position.set(doorX, 0, d / 2 + 0.2);
      group.add(gDoor);

      const hX = idx === 0 ? doorX + w / 4 - 2 : doorX - w / 4 + 2;
      const bHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, h * 0.7, 12),
        brassMat,
      );
      bHandle.position.set(hX, 0, d / 2 + 0.8);
      bHandle.castShadow = true;
      group.add(bHandle);
    });

    const shelfMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.4,
    });
    for (let s = -2; s <= 2; s++) {
      const sh = new THREE.Mesh(
        new THREE.BoxGeometry(w - 3, 0.6, d - 4),
        shelfMat,
      );
      sh.position.set(0, s * (h * 0.16), 0);
      group.add(sh);
    }
    return;
  }

  if (style === "integrated_panel") {
    // Cabinet-integrated front panels with shaker frames
    const doorStyle = obj?.doorStyle || "shaker";
    const panelH = h * 0.58;
    const lowerPanelH = h * 0.38;
    const upperDoorL = createCabinetFrontDoor(
      w / 2 - 0.8,
      panelH,
      doorStyle,
      bodyMat,
      brassMat,
      glassMat,
      "right",
    );
    upperDoorL.position.set(-w / 4, h / 2 - panelH / 2 - 0.5, d / 2 + 0.3);
    group.add(upperDoorL);

    const upperDoorR = createCabinetFrontDoor(
      w / 2 - 0.8,
      panelH,
      doorStyle,
      bodyMat,
      brassMat,
      glassMat,
      "left",
    );
    upperDoorR.position.set(w / 4, h / 2 - panelH / 2 - 0.5, d / 2 + 0.3);
    group.add(upperDoorR);

    const lowerDrawer = createCabinetFrontDoor(
      w - 1,
      lowerPanelH,
      doorStyle,
      bodyMat,
      brassMat,
      glassMat,
      "none",
    );
    lowerDrawer.position.set(0, -h / 2 + lowerPanelH / 2 + 0.5, d / 2 + 0.3);
    group.add(lowerDrawer);

    const fHandle = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.5, 0.5, 0.8),
      brassMat,
    );
    fHandle.position.set(0, -h * 0.3, d / 2 + 1.1);
    group.add(fHandle);
    return;
  }

  const upperDoorHeight = h * 0.55;
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(
      new RoundedBoxGeometry(w / 2 - 0.2, upperDoorHeight, 0.24, 3, 0.16),
      bodyMat,
    );
    door.position.set(side * w / 4, h * 0.12, d / 2 + 0.14);
    door.castShadow = true;
    door.receiveShadow = true;
    group.add(door);
  }

  const freezerDrawer = new THREE.Mesh(
    new RoundedBoxGeometry(w - 0.5, h * 0.29, 0.24, 3, 0.16),
    bodyMat,
  );
  freezerDrawer.position.set(0, -h * 0.3, d / 2 + 0.14);
  freezerDrawer.castShadow = true;
  freezerDrawer.receiveShadow = true;
  group.add(freezerDrawer);

  // French door & Matte Black standard layout
  const splitLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, h * 0.55, 0.3),
    darkMetalMat,
  );
  splitLine.position.set(0, h * 0.12, d / 2 + 0.15);
  group.add(splitLine);

  const hSplit = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.5, 0.6, 0.3),
    darkMetalMat,
  );
  hSplit.position.set(0, -h * 0.15, d / 2 + 0.15);
  group.add(hSplit);

  if (obj?.waterDispenserRequested === true) {
    const dispenserMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.2,
    });
    const dispenser = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.28, h * 0.18, 0.25),
      dispenserMat,
    );
    dispenser.position.set(-w * 0.24, h * 0.14, d / 2 + 0.15);
    group.add(dispenser);

    const dispLight = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.18, 0.2, 0.3),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.2,
      }),
    );
    dispLight.position.set(-w * 0.24, h * 0.21, d / 2 + 0.2);
    group.add(dispLight);
  }

  const hMat =
    style === "matte_black"
      ? darkMetalMat
      : obj?.hardwareFinish === "brass"
        ? brassMat
        : new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.85,
            roughness: 0.18,
          });
  // Adjacent French door tubular handles near center seam (matching sidebar!)
  const handleBarH = h * 0.38;
  const leftHandleX = -1.5;
  const hL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, handleBarH, 16),
    hMat,
  );
  hL.position.set(leftHandleX, h * 0.12, d / 2 + 1.2);
  [-handleBarH * 0.42, handleBarH * 0.42].forEach((offsetY) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12),
      hMat,
    );
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(leftHandleX, h * 0.12 + offsetY, d / 2 + 0.65);
    group.add(standoff);
  });
  hL.castShadow = true;
  group.add(hL);

  const rightHandleX = 1.5;
  const hR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, handleBarH, 16),
    hMat,
  );
  hR.position.set(rightHandleX, h * 0.12, d / 2 + 1.2);
  [-handleBarH * 0.42, handleBarH * 0.42].forEach((offsetY) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12),
      hMat,
    );
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(rightHandleX, h * 0.12 + offsetY, d / 2 + 0.65);
    group.add(standoff);
  });
  hR.castShadow = true;
  group.add(hR);

  const fBarW = w * 0.65;
  const fHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, fBarW, 16),
    hMat,
  );
  fHandle.rotation.z = Math.PI / 2;
  fHandle.position.set(0, -h * 0.3, d / 2 + 1.2);
  [-fBarW * 0.42, fBarW * 0.42].forEach((offsetX) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12),
      hMat,
    );
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(offsetX, -h * 0.3, d / 2 + 0.65);
    group.add(standoff);
  });
  group.add(fHandle);
}

// Pro-Style Range
function buildRange(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  darkMetalMat: THREE.Material,
  brassMat: THREE.Material,
  glassMat: THREE.Material,
  obj?: DesignObject,
) {
  const style = obj?.applianceStyle || "pro_gas";
  const customColor = obj?.finishColor;

  const bodyMat = customColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(customColor),
        metalness: 0.3,
        roughness: 0.35,
      })
    : stainlessMat;

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  if (style === "induction_glass") {
    // Sleek frameless induction glass cooktop
    const glassTopMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.05,
      metalness: 0.3,
    });
    const cooktop = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.5, 0.4, d - 1.5),
      glassTopMat,
    );
    cooktop.position.set(0, h / 2 + 0.2, -0.5);
    group.add(cooktop);

    // Glowing red induction cooking zones
    const zonePositions = [
      { x: -w / 4, z: -d / 4, r: 3.5 },
      { x: w / 4, z: -d / 4, r: 4.2 },
      { x: -w / 4, z: d / 4 - 2, r: 3.0 },
      { x: w / 4, z: d / 4 - 2, r: 3.2 },
      { x: 0, z: -1, r: 5.0 },
    ];
    zonePositions.forEach((zp) => {
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.4,
      });
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(zp.r - 0.3, zp.r, 32),
        ringMat,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(zp.x, h / 2 + 0.42, zp.z);
    });

    // Touch control panel
    const touchPanel = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.45, 0.1, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    );
    touchPanel.position.set(0, h / 2 + 0.41, d / 2 - 2.5);
    group.add(touchPanel);

    // Sleek minimalist oven door
    const ovenDoor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2, h * 0.62, 0.5),
      bodyMat,
    );
    ovenDoor.position.set(0, -h * 0.1, d / 2 + 0.25);
    group.add(ovenDoor);

    const ovenGlass = new THREE.Mesh(
      new THREE.BoxGeometry(w - 6, h * 0.46, 0.2),
      glassMat,
    );
    ovenGlass.position.set(0, -h * 0.08, d / 2 + 0.55);
    group.add(ovenGlass);

    const hMat =
      obj?.hardwareFinish === "brass"
        ? brassMat
        : obj?.hardwareFinish === "matte_black"
          ? darkMetalMat
          : new THREE.MeshStandardMaterial({
              color: 0xe2e8f0,
              metalness: 0.85,
              roughness: 0.18,
            });
    const handleBarW = w * 0.72;
    const ovenHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, handleBarW, 16),
      hMat,
    );
    ovenHandle.rotation.z = Math.PI / 2;
    ovenHandle.position.set(0, h * 0.16, d / 2 + 1.2);
    [-handleBarW * 0.42, handleBarW * 0.42].forEach((offsetX) => {
      const standoff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12),
        hMat,
      );
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(offsetX, h * 0.16, d / 2 + 0.65);
      group.add(standoff);
    });

    ovenHandle.castShadow = true;
    group.add(ovenHandle);
    return;
  }

  if (style === "commercial_range") {
    // Cooktop grates on top
    const cooktop = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 0.8, d - 2),
      darkMetalMat,
    );
    cooktop.position.set(0, h / 2 + 0.4, -1);
    group.add(cooktop);

    const burnerPositions = [
      { x: -w / 4 + 1, z: -d / 4 },
      { x: w / 4 - 1, z: -d / 4 },
      { x: -w / 4 + 1, z: d / 4 - 2 },
      { x: w / 4 - 1, z: d / 4 - 2 },
      { x: 0, z: 0 },
    ];
    burnerPositions.forEach((pos) => {
      const grate = new THREE.Mesh(
        new THREE.TorusGeometry(2.5, 0.3, 8, 24),
        darkMetalMat,
      );
      grate.position.set(pos.x, h / 2 + 1, pos.z);
      grate.rotation.x = -Math.PI / 2;
      group.add(grate);
    });

    // 6 Commercial knobs
    const knobCount = 6;
    for (let i = 0; i < knobCount; i++) {
      const knobX = -w / 2 + 3 + (i * (w - 6)) / (knobCount - 1);
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.7, 0.6, 16),
        stainlessMat,
      );
      knob.position.set(knobX, h / 2 - 1.2, d / 2 + 0.3);
      knob.rotation.x = Math.PI / 2;
      group.add(knob);
    }

    // Upper Oven Door
    const upDoorH = h * 0.3;
    const upDoor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2, upDoorH, 0.5),
      bodyMat,
    );
    upDoor.position.set(0, h * 0.08, d / 2 + 0.25);
    group.add(upDoor);

    const upGlass = new THREE.Mesh(
      new THREE.BoxGeometry(w - 8, upDoorH - 4, 0.2),
      glassMat,
    );
    upGlass.position.set(0, h * 0.08, d / 2 + 0.55);
    group.add(upGlass);

    const upHandle = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.55, 0.5, 0.8),
      brassMat,
    );
    upHandle.position.set(0, h * 0.2, d / 2 + 0.9);
    group.add(upHandle);

    // Lower Oven Door
    const lowDoorH = h * 0.34;
    const lowDoor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2, lowDoorH, 0.5),
      bodyMat,
    );
    lowDoor.position.set(0, -h * 0.28, d / 2 + 0.25);
    group.add(lowDoor);

    const lowGlass = new THREE.Mesh(
      new THREE.BoxGeometry(w - 8, lowDoorH - 4, 0.2),
      glassMat,
    );
    lowGlass.position.set(0, -h * 0.28, d / 2 + 0.55);
    group.add(lowGlass);

    const lowHandle = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.55, 0.5, 0.8),
      brassMat,
    );
    lowHandle.position.set(0, -h * 0.14, d / 2 + 0.9);
    group.add(lowHandle);
    return;
  }

  // Standard gas_burners pro-range
  const cooktop = new THREE.Mesh(
    new THREE.BoxGeometry(w - 1, 0.8, d - 2),
    darkMetalMat,
  );
  cooktop.position.set(0, h / 2 + 0.4, -1);
  group.add(cooktop);

  const burnerPositions = [
    { x: -w / 4 + 1, z: -d / 4 },
    { x: w / 4 - 1, z: -d / 4 },
    { x: -w / 4 + 1, z: d / 4 - 2 },
    { x: w / 4 - 1, z: d / 4 - 2 },
    { x: 0, z: 0 },
  ];

  burnerPositions.forEach((pos) => {
    const grate = new THREE.Mesh(
      new THREE.TorusGeometry(2.5, 0.3, 8, 24),
      darkMetalMat,
    );
    grate.position.set(pos.x, h / 2 + 1, pos.z);
    grate.rotation.x = -Math.PI / 2;
    group.add(grate);

    const brassBurner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1.0, 0.4, 16),
      brassMat,
    );
    brassBurner.position.set(pos.x, h / 2 + 0.6, pos.z);
    group.add(brassBurner);
  });

  const knobCount = 5;
  for (let i = 0; i < knobCount; i++) {
    const knobX = -w / 2 + 3 + (i * (w - 6)) / (knobCount - 1);
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.6, 16),
      stainlessMat,
    );
    knob.position.set(knobX, h / 2 - 1, d / 2 + 0.3);
    knob.rotation.x = Math.PI / 2;
    group.add(knob);
  }

  const ovenDoor = new THREE.Mesh(
    new THREE.BoxGeometry(w - 2, h * 0.52, 0.5),
    bodyMat,
  );
  ovenDoor.position.set(0, -h * 0.12, d / 2 + 0.25);
  group.add(ovenDoor);

  const ovenGlass = new THREE.Mesh(
    new THREE.BoxGeometry(w - 6, h * 0.38, 0.2),
    glassMat,
  );
  ovenGlass.position.set(0, -h * 0.1, d / 2 + 0.55);
  group.add(ovenGlass);

  const hMat =
    obj?.hardwareFinish === "brass"
      ? brassMat
      : obj?.hardwareFinish === "matte_black"
        ? darkMetalMat
        : new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.85,
            roughness: 0.18,
          });
  const handleBarW = w * 0.72;
  const ovenHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, handleBarW, 16),
    hMat,
  );
  ovenHandle.rotation.z = Math.PI / 2;
  ovenHandle.position.set(0, h * 0.16, d / 2 + 1.2);
  [-handleBarW * 0.42, handleBarW * 0.42].forEach((offsetX) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12),
      hMat,
    );
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(offsetX, h * 0.16, d / 2 + 0.65);
    group.add(standoff);
  });

  ovenHandle.castShadow = true;
  group.add(ovenHandle);
}

// 3D Ceramic Induction Cooktop 36" (Frameless Black Glass with Glowing Amber Induction Rings & Base Drawers)
function buildInductionCooktop(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  darkMetalMat: THREE.Material,
  brassMat: THREE.Material,
  glassMat: THREE.Material,
  obj?: DesignObject,
  cabinetMat?: THREE.Material,
  countertopMat?: THREE.Material,
  toeMat?: THREE.Material,
) {
  // 1. Base Cabinet Body sitting on 4" Recessed Toe Kick (Cleanly separated geometry, zero z-fighting)
  const bodyMat = obj?.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        roughness: 0.28,
      })
    : cabinetMat || stainlessMat;

  const carcassH = h - 4.0 - 1.2;
  const baseBody = new THREE.Mesh(
    new THREE.BoxGeometry(w, carcassH, d),
    bodyMat,
  );
  baseBody.position.set(0, -h / 2 + 4.0 + carcassH / 2, 0);
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  group.add(baseBody);

  // Recessed Black Toe Kick (4" high, 3" deep recess from front)
  const toeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.5, 4.0, d - 3.0),
    toeMat ||
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
  );
  toeMesh.position.set(0, -h / 2 + 2.0, -1.5);
  toeMesh.castShadow = false;
  toeMesh.receiveShadow = false;
  group.add(toeMesh);

  // 2. Wide Shaker Pot-and-Pan Drawers on Front
  const drawerH = (h - 6.5) / 2;
  const hMat =
    obj?.hardwareFinish === "brass"
      ? brassMat
      : obj?.hardwareFinish === "matte_black"
        ? darkMetalMat
        : new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.85,
            roughness: 0.18,
          });

  for (let i = 0; i < 2; i++) {
    const drawerY = -h / 2 + 4.5 + drawerH / 2 + i * (drawerH + 0.8);
    const dPanel = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1.0, drawerH - 0.4, 0.5),
      bodyMat,
    );
    dPanel.position.set(0, drawerY, d / 2 + 0.25);
    group.add(dPanel);

    // Modern horizontal bar handle
    const handleW = Math.min(16, w * 0.45);
    const dHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, handleW, 12),
      hMat,
    );
    dHandle.rotation.z = Math.PI / 2;
    dHandle.position.set(0, drawerY, d / 2 + 0.9);
    group.add(dHandle);

    [-handleW * 0.42, handleW * 0.42].forEach((offsetX) => {
      const standoff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8),
        hMat,
      );
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(offsetX, drawerY, d / 2 + 0.55);
      group.add(standoff);
    });
  }

  // 3. Frameless High-Gloss Black Ceramic-Glass Cooktop Surface
  const glassTopMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.04,
    metalness: 0.4,
  });
  const cooktop = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), glassTopMat);
  cooktop.position.set(0, h / 2 - 0.6, 0);
  cooktop.castShadow = true;
  group.add(cooktop);

  // 4. 5 Radiant Glowing Amber Induction Cooking Element Rings (matching sidebar preview!)
  const zoneConfigs = [
    { x: -w * 0.24, z: -d * 0.22, r: 3.8 },
    { x: -w * 0.24, z: d * 0.2 - 1.0, r: 3.2 },
    { x: 0, z: -0.5, r: 5.2 },
    { x: w * 0.24, z: -d * 0.22, r: 3.2 },
    { x: w * 0.24, z: d * 0.2 - 1.0, r: 4.0 },
  ];

  zoneConfigs.forEach((zp) => {
    // Outer radiant amber ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(zp.r - 0.35, zp.r, 36),
      ringMat,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(zp.x, h / 2 + 0.02, zp.z);

    // Inner concentric ring
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(zp.r * 0.58 - 0.22, zp.r * 0.58, 32),
      ringMat,
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(zp.x, h / 2 + 0.02, zp.z);
    group.add(innerRing);

    // Central crosshair indicator
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.2,
    });
    const cBarH = new THREE.Mesh(
      new THREE.PlaneGeometry(zp.r * 0.45, 0.2),
      crossMat,
    );
    cBarH.rotation.x = -Math.PI / 2;
    cBarH.position.set(zp.x, h / 2 + 0.02, zp.z);
    group.add(cBarH);

    const cBarV = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, zp.r * 0.45),
      crossMat,
    );
    cBarV.rotation.x = -Math.PI / 2;
    cBarV.position.set(zp.x, h / 2 + 0.02, zp.z);
    group.add(cBarV);
  });

  // 5. Front Capacitive Touch Slider Console with Cyan Glow
  const touchPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.48, 0.05, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 }),
  );
  touchPanel.position.set(0, h / 2 + 0.01, d / 2 - 2.2);
  group.add(touchPanel);

  // Cyan Glowing Touch Slider Line
  const sliderBar = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.26, 0.05, 0.2),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.0,
    }),
  );
  sliderBar.position.set(0, h / 2 + 0.025, d / 2 - 2.2);
  group.add(sliderBar);
}

// 3D Over-Range Microwave 30" (Stainless Shroud, Top Grille, Tinted Door, Digital Clock Keypad, Downlights)
function buildMicrowave(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  darkMetalMat: THREE.Material,
  brassMat: THREE.Material,
  glassMat: THREE.Material,
  obj?: DesignObject,
) {
  // Brushed Stainless Steel Cabinet Shroud
  const bodyMat = obj?.finishColor
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(obj.finishColor),
        metalness: 0.35,
        roughness: 0.25,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        metalness: 0.32,
        roughness: 0.22,
      });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 1. Top Ventilation Exhaust Grille
  const grilleSlot = new THREE.Mesh(
    new THREE.BoxGeometry(w - 2.5, 1.8, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }),
  );
  grilleSlot.position.set(0, h / 2 - 1.2, d / 2 + 0.15);
  group.add(grilleSlot);

  // Louver slats
  for (let s = -3; s <= 3; s += 2) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(w - 3.5, 0.18, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4 }),
    );
    slat.position.set(0, h / 2 - 1.2 + s * 0.22, d / 2 + 0.18);
    group.add(slat);
  }

  // 2. Left 70%: Tinted Black Glass Door Cavity & Turntable
  const doorW = (w - 3.5) * 0.72;
  const doorH = h - 3.6;
  const doorX = -w / 2 + 1.2 + doorW / 2;
  const doorY = -0.6;

  const glassDoorMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.05,
    metalness: 0.35,
  });
  const glassDoor = new THREE.Mesh(
    new THREE.BoxGeometry(doorW, doorH, 0.45),
    glassDoorMat,
  );
  glassDoor.position.set(doorX, doorY, d / 2 + 0.22);
  group.add(glassDoor);

  // Inner illuminated microwave cavity outline
  const cavityGlass = new THREE.Mesh(
    new THREE.BoxGeometry(doorW - 3.5, doorH - 3.0, 0.2),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.15,
      transparent: true,
      opacity: 0.75,
    }),
  );
  cavityGlass.position.set(doorX - 1.0, doorY, d / 2 + 0.42);
  group.add(cavityGlass);

  // Turntable circular plate inside
  const turntable = new THREE.Mesh(
    new THREE.CylinderGeometry(doorH * 0.28, doorH * 0.28, 0.15, 24),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2 }),
  );
  turntable.rotation.x = Math.PI / 2;
  turntable.position.set(doorX - 1.0, doorY, d / 2 + 0.35);
  group.add(turntable);

  // Vertical Stainless Pro Handle on the Right of the Door
  const hMat =
    obj?.hardwareFinish === "brass"
      ? brassMat
      : obj?.hardwareFinish === "matte_black"
        ? darkMetalMat
        : new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.85,
            roughness: 0.18,
          });

  const handleH = doorH * 0.78;
  const handleX = doorX + doorW / 2 - 1.2;
  const doorHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, handleH, 16),
    hMat,
  );
  doorHandle.position.set(handleX, doorY, d / 2 + 1.1);
  doorHandle.castShadow = true;
  group.add(doorHandle);

  [-handleH * 0.42, handleH * 0.42].forEach((offsetY) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.9, 12),
      hMat,
    );
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(handleX, doorY + offsetY, d / 2 + 0.65);
    group.add(standoff);
  });

  // 3. Right 28%: Digital Keypad Panel
  const padW = w - doorW - 3.0;
  const padX = w / 2 - 0.8 - padW / 2;
  const padMesh = new THREE.Mesh(
    new THREE.BoxGeometry(padW, doorH, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 }),
  );
  padMesh.position.set(padX, doorY, d / 2 + 0.22);
  group.add(padMesh);

  // Glowing Cyan Digital LED Clock Screen ("12:00")
  const clockScreen = new THREE.Mesh(
    new THREE.BoxGeometry(padW - 1.4, 2.2, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.8,
    }),
  );
  clockScreen.position.set(padX, doorY + doorH / 2 - 2.0, d / 2 + 0.48);
  group.add(clockScreen);

  // Touch Keypad button grid dots
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      const bDot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 }),
      );
      bDot.rotation.x = Math.PI / 2;
      const bx = padX - padW * 0.22 + c * (padW * 0.44);
      const by = doorY + 0.5 - r * 1.5;
      bDot.position.set(bx, by, d / 2 + 0.48);
      group.add(bDot);
    }
  }

  // Green START & Red STOP Button Pads
  const startBtn = new THREE.Mesh(
    new THREE.BoxGeometry(padW * 0.38, 1.0, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.2,
    }),
  );
  startBtn.position.set(
    padX - padW * 0.22,
    doorY - doorH / 2 + 1.8,
    d / 2 + 0.48,
  );
  group.add(startBtn);

  const stopBtn = new THREE.Mesh(
    new THREE.BoxGeometry(padW * 0.38, 1.0, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.2,
    }),
  );
  stopBtn.position.set(
    padX + padW * 0.22,
    doorY - doorH / 2 + 1.8,
    d / 2 + 0.48,
  );
  group.add(stopBtn);

  // 4. Underside Halogen Cooktop Task Downlights
  [-w * 0.28, w * 0.28].forEach((lx) => {
    const downlight = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfef08a,
        emissiveIntensity: 1.5,
      }),
    );
    downlight.position.set(lx, -h / 2 + 0.05, 0);
    group.add(downlight);
  });
}

// Built-in Dishwasher
function buildDishwasher(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  darkMetalMat: THREE.Material,
  brassMat: THREE.Material,
  obj?: DesignObject,
) {
  // Cabinet / Outer Shroud (sitting on top of 4" toe kick)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h - 4.0, d),
    stainlessMat,
  );
  body.position.set(0, 2.0, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Architectural Recessed Toe Kick (4" high, 3" deep recess from front)
  const toeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.5, 4.0, d - 3.0),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
  );
  toeMesh.position.set(0, -h / 2 + 2.0, -1.5);
  toeMesh.castShadow = false;
  toeMesh.receiveShadow = false;
  group.add(toeMesh);

  // High-Grade Stainless Steel Front Door Slab (matching sidebar preview!)
  const doorH = h - 4.5;
  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.4, doorH, 0.6),
    stainlessMat,
  );
  doorPanel.position.set(0, 2.0, d / 2 + 0.3);
  group.add(doorPanel);

  // Top Hidden Digital Control Strip (Recessed into top edge of door)
  const controlStrip = new THREE.Mesh(
    new THREE.BoxGeometry(w - 3, 1.8, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 }),
  );
  controlStrip.position.set(0, h / 2 - 1.2, d / 2 + 0.62);
  group.add(controlStrip);

  // Cycle Status Active Indicator LED (Glowing Green)
  const ledDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.15, 12),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.5,
      roughness: 0.1,
    }),
  );
  ledDot.rotation.x = Math.PI / 2;
  ledDot.position.set(-w / 2 + 3.5, h / 2 - 1.2, d / 2 + 0.8);
  group.add(ledDot);

  // Horizontal Pro Towel-Bar Handle with Cylindrical Standoffs
  const hMat =
    obj?.hardwareFinish === "brass"
      ? brassMat
      : obj?.hardwareFinish === "matte_black"
        ? darkMetalMat
        : new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.85,
            roughness: 0.18,
          });

  const barW = w * 0.72;
  const handleBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, barW, 16),
    hMat,
  );
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, h / 2 - 4.2, d / 2 + 1.2);
  handleBar.castShadow = true;
  group.add(handleBar);

  [-barW * 0.42, barW * 0.42].forEach((offsetX) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.9, 12),
      hMat,
    );
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(offsetX, h / 2 - 4.2, d / 2 + 0.65);
    group.add(standoff);
  });
  return;
}

function _legacyBuildDishwasher(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  stainlessMat: THREE.Material,
  darkMetalMat: THREE.Material,
  brassMat: THREE.Material,
) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stainlessMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.5, h - 1, 0.5),
    stainlessMat,
  );
  doorPanel.position.set(0, 0, d / 2 + 0.25);
  group.add(doorPanel);

  const controlStrip = new THREE.Mesh(
    new THREE.BoxGeometry(w - 2, 1.5, 0.3),
    darkMetalMat,
  );
  controlStrip.position.set(0, h / 2 - 1, d / 2 + 0.55);
  group.add(controlStrip);

  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.5, 0.4, 0.6),
    brassMat,
  );
  handle.position.set(0, h / 2 - 3, d / 2 + 0.8);
  handle.castShadow = true;
  group.add(handle);
}

// Sink & Faucet - Detailed, Distinct 3D Models for Double, Farmhouse Apron, Single, and Prep Sinks
function buildSinkCabinet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  cabinetMat: THREE.Material,
  countertopMat: THREE.Material,
  chromeMat: THREE.Material,
  porcelainMat: THREE.Material,
  toeMat: THREE.Material,
  brassMat: THREE.Material,
  obj?: DesignObject,
) {
  const cid = obj?.catalogId || "";
  const renderType = (obj as any)?.renderType || "";
  const name = (obj?.name || "").toLowerCase();

  const isApronSink =
    cid.includes("apron") ||
    renderType === "sink_apron" ||
    name.includes("apron") ||
    name.includes("farmhouse");
  const isPrepSink =
    cid.includes("prep") ||
    renderType === "sink_prep" ||
    w <= 20 ||
    name.includes("prep") ||
    name.includes("bar");
  const isSingleUndermount =
    !isPrepSink &&
    !isApronSink &&
    (cid.includes("single") ||
      cid.includes("32") ||
      renderType === "sink_single" ||
      name.includes("single"));
  const isDoubleUndermount = !isApronSink && !isPrepSink && !isSingleUndermount; // default 36" double bowl

  // High-fidelity materials that reflect light cleanly without blackening
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd6dee6,
    metalness: 0.65,
    roughness: 0.22,
  });
  const fireclayWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfdfdfd,
    roughness: 0.08,
    metalness: 0.02,
  });
  const brightChromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.85,
    roughness: 0.12,
  });
  const darkDrainMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
  });
  const gridWireMat = new THREE.MeshStandardMaterial({
    color: 0xc4cdd6,
    metalness: 0.7,
    roughness: 0.2,
  });

  // 1. Recessed Toe-Kick Base (recessed from front +Z)
  const toe = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 4, d - 3), toeMat);
  toe.position.set(0, -h / 2 + 2, -1.5);
  toe.receiveShadow = false;
  toe.castShadow = false;
  group.add(toe);

  const buildHollowCarcass = () => {
    const cThick = 0.75;
    const sideL = new THREE.Mesh(
      new THREE.BoxGeometry(cThick, h - 4, d),
      cabinetMat,
    );
    sideL.position.set(-w / 2 + cThick / 2, 2, 0);
    sideL.castShadow = true;
    group.add(sideL);
    const sideR = new THREE.Mesh(
      new THREE.BoxGeometry(cThick, h - 4, d),
      cabinetMat,
    );
    sideR.position.set(w / 2 - cThick / 2, 2, 0);
    sideR.castShadow = true;
    group.add(sideR);
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(w - cThick * 2, h - 4, 0.6),
      cabinetMat,
    );
    backPanel.position.set(0, 2, -d / 2 + 0.3);
    group.add(backPanel);
    const btmShelf = new THREE.Mesh(
      new THREE.BoxGeometry(w - cThick * 2, cThick, d - 1.5),
      cabinetMat,
    );
    btmShelf.position.set(0, -h / 2 + 4 + cThick / 2, 0.5);
    group.add(btmShelf);
  };

  // Helper to build a chrome drain strainer with stopper plug
  const addDrainStrainer = (bx: number, bz: number, by: number) => {
    // Outer chrome flange ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.22, 12, 24),
      brightChromeMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, by + 0.1, bz);
    group.add(ring);

    // Dark interior drain opening
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.15, 1.4, 24),
      darkDrainMat,
    );
    hole.position.set(bx, by - 0.5, bz);
    const stopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.45, 16),
      brightChromeMat,
    );
    stopper.position.set(bx, by + 0.1, bz);
    group.add(stopper);
    group.add(hole);

    // Chrome center basket stopper knob
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.5, 12),
      brightChromeMat,
    );
    knob.position.set(bx, by + 0.35, bz);
    group.add(knob);
  };

  // Helper to add bottom rinse rack wire grid
  const addRinseGrid = (
    gw: number,
    gd: number,
    gy: number,
    gx: number,
    gz: number,
  ) => {
    const gridFrame = new THREE.Mesh(
      new THREE.BoxGeometry(gw, 0.18, gd),
      gridWireMat,
    );
    gridFrame.position.set(gx, gy, gz);
    group.add(gridFrame);

    // Cross wires
    [-gw * 0.3, 0, gw * 0.3].forEach((wx) => {
      const wire = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.22, gd - 0.6),
        brightChromeMat,
      );
      wire.position.set(gx + wx, gy + 0.02, gz);
      group.add(wire);
    });
  };

  // =========================================================================
  // TYPE 1: FARMHOUSE APRON-FRONT SINK 36" (SIGNATURE THICK EXPOSED WHITE APRON)
  // =========================================================================
  if (isApronSink) {
    const apronHeight = 10;
    const lowerCarcassH = h - 4 - apronHeight; // ~20.5"

    // Lower cabinet box below apron
    const lowerBox = new THREE.Mesh(
      new THREE.BoxGeometry(w, lowerCarcassH, d),
      cabinetMat,
    );
    lowerBox.position.set(0, -h / 2 + 4 + lowerCarcassH / 2, 0);
    lowerBox.castShadow = true;
    lowerBox.receiveShadow = true;
    group.add(lowerBox);

    // 2 Shaker doors underneath apron
    const numDoors = 2;
    const dW = w / numDoors - 0.7;
    const dH = lowerCarcassH - 1.5;
    const doorY = -h / 2 + 4 + lowerCarcassH / 2;

    for (let i = 0; i < numDoors; i++) {
      const doorX = -w / 4 + (i * w) / 2;
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(dW, dH, 0.6),
        cabinetMat,
      );
      door.position.set(doorX, doorY, d / 2 + 0.3);
      door.castShadow = true;
      group.add(door);

      const insetMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
      insetMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
        .clone()
        .offsetHSL(0, 0, 0.04);
      const inset = new THREE.Mesh(
        new THREE.BoxGeometry(dW - 3.5, dH - 3.5, 0.3),
        insetMat,
      );
      inset.position.set(doorX, doorY, d / 2 + 0.6);
      group.add(inset);

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 3.8, 12),
        brassMat,
      );
      const handleX = i === 0 ? doorX + dW / 2 - 2 : doorX - dW / 2 + 2;
      handle.position.set(handleX, doorY + 2, d / 2 + 0.85);
      handle.castShadow = true;
      group.add(handle);
    }

    // THE PROMINENT EXPOSED FRONT APRON SLAB (extending forward past cabinet face)
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(w, apronHeight, 4.2),
      fireclayWhiteMat,
    );
    apron.position.set(0, h / 2 - apronHeight / 2 + 0.75, d / 2 + 1.2);
    apron.castShadow = true;
    group.add(apron);

    // Countertop Rear Deck & Side Surround
    const rearDeckD = 5.5;
    const rearDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, rearDeckD),
      countertopMat,
    );
    rearDeck.position.set(0, h / 2 + 0.75, -d / 2 + rearDeckD / 2);
    group.add(rearDeck);

    const sideBorderW = 2.4;
    [-w / 2 + sideBorderW / 2, w / 2 - sideBorderW / 2].forEach((sx) => {
      const sideCap = new THREE.Mesh(
        new THREE.BoxGeometry(sideBorderW, 1.5, d - rearDeckD + 0.8),
        countertopMat,
      );
      sideCap.position.set(
        sx,
        h / 2 + 0.75,
        (-d / 2 + rearDeckD + d + 0.8) / 2 - rearDeckD / 2,
      );
      group.add(sideCap);
    });

    // Massive White Fireclay Single Basin Interior
    const basinW = w - sideBorderW * 2 - 0.6; // ~30.6"
    const basinD = d - rearDeckD - 1.2; // ~17.3"
    const basinDepth = 9.0;
    const basinBottomY = h / 2 + 1.5 - basinDepth;
    const basinCenterZ = (-d / 2 + rearDeckD + d / 2) / 2 + 0.2;

    // Floor of Fireclay Basin
    const basinFloor = new THREE.Mesh(
      new THREE.BoxGeometry(basinW, 0.4, basinD),
      fireclayWhiteMat,
    );
    basinFloor.position.set(0, basinBottomY, basinCenterZ);
    group.add(basinFloor);

    // Interior Basin Walls (White fireclay lining)
    // Left & Right inner walls
    [-basinW / 2 + 0.25, basinW / 2 - 0.25].forEach((wx) => {
      const iWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, basinDepth, basinD),
        fireclayWhiteMat,
      );
      iWall.position.set(wx, basinBottomY + basinDepth / 2, basinCenterZ);
      group.add(iWall);
    });
    // Back inner wall
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(basinW, basinDepth, 0.5),
      fireclayWhiteMat,
    );
    backWall.position.set(
      0,
      basinBottomY + basinDepth / 2,
      basinCenterZ - basinD / 2 + 0.25,
    );
    group.add(backWall);

    // Rear Center Drain Strainer
    addDrainStrainer(0, basinCenterZ - 2.5, basinBottomY + 0.2);

    // Architectural Victorian Commercial Bridge Faucet
    const faucetZ = -d / 2 + 2.5;
    const bridgeY = h / 2 + 1.5;

    // Two vertical bridge riser posts
    [-3.8, 3.8].forEach((rx) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.65, 4.2, 16),
        brightChromeMat,
      );
      post.position.set(rx, bridgeY + 2.1, faucetZ);
      group.add(post);

      // Valve cross-handle
      const valveHub = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 12, 12),
        brightChromeMat,
      );
      valveHub.position.set(rx, bridgeY + 4.3, faucetZ);
      group.add(valveHub);

      const cross1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 2.4, 8),
        brightChromeMat,
      );
      cross1.rotation.z = Math.PI / 2;
      cross1.position.set(rx, bridgeY + 4.3, faucetZ);
      group.add(cross1);
    });

    // Horizontal Bridge Pipe connecting the two posts
    const bridgePipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 7.6, 12),
      brightChromeMat,
    );
    bridgePipe.rotation.z = Math.PI / 2;
    bridgePipe.position.set(0, bridgeY + 3.0, faucetZ);
    group.add(bridgePipe);

    // Central High-Arc Victorian Gooseneck Spout (arches up and forward over basin)
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, bridgeY + 3.0, faucetZ),
      new THREE.Vector3(0, bridgeY + 13.5, faucetZ + 1.0),
      new THREE.Vector3(0, bridgeY + 15.0, faucetZ + 5.5),
      new THREE.Vector3(0, bridgeY + 12.0, faucetZ + 8.5),
    ]);
    const spout = new THREE.Mesh(
      new THREE.TubeGeometry(spoutCurve, 28, 0.5, 12, false),
      brightChromeMat,
    );
    spout.castShadow = true;
    group.add(spout);

    // Flared Aerator Tip
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.45, 1.2, 16),
      brightChromeMat,
    );
    tip.position.set(0, bridgeY + 11.4, faucetZ + 8.5);
    group.add(tip);
  }

  // =========================================================================
  // TYPE 2: BAR / PREP SINK 18" (COMPACT SINGLE DOOR + MINI PREP BOWL)
  // =========================================================================
  else if (isPrepSink) {
    // 1. Single Door Carcass
    buildHollowCarcass();
    const box = new THREE.Group();
    box.position.set(0, 2, 0);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    // SINGLE Shaker Door (No squishing into two doors!)
    const doorW = w - 1.2; // ~16.8"
    const doorH = h - 6; // ~28.5"
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(doorW, doorH, 0.6),
      cabinetMat,
    );
    door.position.set(0, 2, d / 2 + 0.3);
    door.castShadow = true;
    group.add(door);

    const insetMat = (cabinetMat as THREE.MeshStandardMaterial).clone();
    insetMat.color = (cabinetMat as THREE.MeshStandardMaterial).color
      .clone()
      .offsetHSL(0, 0, 0.04);
    const inset = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - 4, doorH - 4, 0.3),
      insetMat,
    );
    inset.position.set(0, 2, d / 2 + 0.6);
    group.add(inset);

    // Single Vertical Handle on opening edge
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 4.5, 12),
      brassMat,
    );
    handle.position.set(doorW / 2 - 2, 5, d / 2 + 0.85);
    handle.castShadow = true;
    group.add(handle);

    // Countertop Framing around Prep Sink
    const rearD = 5.2;
    const frontD = 4.2;
    const rearDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, rearD),
      countertopMat,
    );
    rearDeck.position.set(0, h / 2 + 0.75, -d / 2 + rearD / 2);
    group.add(rearDeck);

    const frontLip = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, frontD),
      countertopMat,
    );
    frontLip.position.set(0, h / 2 + 0.75, d / 2 - frontD / 2 + 0.6);
    group.add(frontLip);

    const sideW = 2.6;
    const cutD = d - rearD - frontD + 0.6;
    [-w / 2 + sideW / 2, w / 2 - sideW / 2].forEach((sx) => {
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(sideW, 1.5, cutD),
        countertopMat,
      );
      border.position.set(sx, h / 2 + 0.75, 0.4);
      group.add(border);
    });

    // Compact Square Prep Basin
    const basinW = w - sideW * 2 - 0.4; // ~12.4"
    const basinD = cutD - 0.4; // ~14.4"
    const basinDepth = 7.5;
    const basinFloorY = h / 2 + 1.5 - basinDepth;
    const basinCenterZ = 0.4;

    // Stainless Steel Floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(basinW, 0.35, basinD),
      brushedSteelMat,
    );
    floor.position.set(0, basinFloorY, basinCenterZ);
    group.add(floor);

    // Basin Inner Walls (Brushed Stainless Steel)
    [-basinW / 2 + 0.2, basinW / 2 - 0.2].forEach((wx) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, basinDepth, basinD),
        brushedSteelMat,
      );
      wall.position.set(wx, basinFloorY + basinDepth / 2, basinCenterZ);
      group.add(wall);
    });
    [-basinD / 2 + 0.2, basinD / 2 - 0.2].forEach((wz) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(basinW, basinDepth, 0.4),
        brushedSteelMat,
      );
      wall.position.set(0, basinFloorY + basinDepth / 2, basinCenterZ + wz);
      group.add(wall);
    });

    // Wire grid & Drain Strainer
    addRinseGrid(
      basinW - 1.2,
      basinD - 1.2,
      basinFloorY + 0.3,
      0,
      basinCenterZ,
    );
    addDrainStrainer(0, basinCenterZ, basinFloorY + 0.3);

    // Slimline Gooseneck Bar Faucet
    const faucetZ = -d / 2 + 2.6;
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, h / 2 + 1.5, faucetZ),
      new THREE.Vector3(0, h / 2 + 10.0, faucetZ),
      new THREE.Vector3(0, h / 2 + 11.8, faucetZ + 2.5),
      new THREE.Vector3(0, h / 2 + 9.5, faucetZ + 4.8),
    ]);
    const faucet = new THREE.Mesh(
      new THREE.TubeGeometry(faucetCurve, 20, 0.4, 10, false),
      brightChromeMat,
    );
    faucet.castShadow = true;
    group.add(faucet);

    // Side Mini Lever
    const leverBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.4, 12),
      brightChromeMat,
    );
    leverBase.position.set(1.6, h / 2 + 2.2, faucetZ);
    group.add(leverBase);

    const lever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 2.2, 8),
      brightChromeMat,
    );
    lever.rotation.z = Math.PI / 3;
    lever.position.set(2.4, h / 2 + 3.0, faucetZ);
    group.add(lever);
  }

  // =========================================================================
  // TYPE 3: SINGLE BASIN UNDERMOUNT SINK 32" (WIDE EXPANSIVE BOWL + X-DRAIN)
  // =========================================================================
  else if (isSingleUndermount) {
    // 2-Door Base Carcass
    buildHollowCarcass();
    const box = new THREE.Group();
    box.position.set(0, 2, 0);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    const doorStyle = (obj?.doorStyle as any) || "shaker";
    const hwStyle = (obj?.hardwareStyle as string) || "modern_bar";
    const topFauxH = 6.5;
    const topFauxY = h / 2 - topFauxH / 2 - 0.5;

    // Top False Drawer Panel
    const topFaux = createCabinetDrawerFront(
      w - 1,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    topFaux.position.set(0, topFauxY, d / 2 + 0.3);
    group.add(topFaux);

    // Horizontal Split Reveal Rail
    const splitRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.5, 0.6, d + 0.3),
      cabinetMat,
    );
    splitRail.position.set(0, topFauxY - topFauxH / 2 - 0.35, 0.15);
    group.add(splitRail);

    // Lower 2 Shaker Doors
    const lowerH = h - 4 - topFauxH - 1.5;
    const lowerY = -h / 2 + 4 + lowerH / 2 + 0.2;
    const numDoors = 2;
    const dW = (w - 1) / numDoors - 0.35;

    for (let i = 0; i < numDoors; i++) {
      const doorX = -w / 4 + (i * w) / 2;
      const handleSide = i === 0 ? "right" : "left";
      const door = createCabinetFrontDoor(
        dW,
        lowerH,
        doorStyle,
        cabinetMat,
        brassMat,
        brightChromeMat,
        handleSide,
        hwStyle,
        lowerH / 2 - 4.0,
      );
      door.position.set(doorX, lowerY, d / 2 + 0.3);
      group.add(door);
    }

    // Countertop Cutout Framing
    const rearD = 5.6;
    const frontD = 3.8;
    const rearDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, rearD),
      countertopMat,
    );
    rearDeck.position.set(0, h / 2 + 0.75, -d / 2 + rearD / 2);
    group.add(rearDeck);

    const frontLip = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, frontD),
      countertopMat,
    );
    frontLip.position.set(0, h / 2 + 0.75, d / 2 - frontD / 2 + 0.6);
    group.add(frontLip);

    const sideW = 2.4;
    const cutD = d - rearD - frontD + 0.6;
    [-w / 2 + sideW / 2, w / 2 - sideW / 2].forEach((sx) => {
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(sideW, 1.5, cutD),
        countertopMat,
      );
      border.position.set(sx, h / 2 + 0.75, 0.5);
      group.add(border);
    });

    // Large Single Stainless Steel Basin
    const basinW = w - sideW * 2 - 0.4; // ~26.8" wide
    const basinD = cutD - 0.4; // ~14.8" deep
    const basinDepth = 8.5;
    const basinFloorY = h / 2 + 1.5 - basinDepth;
    const basinCenterZ = 0.5;

    // Stainless Floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(basinW, 0.35, basinD),
      brushedSteelMat,
    );
    floor.position.set(0, basinFloorY, basinCenterZ);
    group.add(floor);

    // Interior Sidewalls
    [-basinW / 2 + 0.2, basinW / 2 - 0.2].forEach((wx) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, basinDepth, basinD),
        brushedSteelMat,
      );
      wall.position.set(wx, basinFloorY + basinDepth / 2, basinCenterZ);
      group.add(wall);
    });
    [-basinD / 2 + 0.2, basinD / 2 - 0.2].forEach((wz) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(basinW, basinDepth, 0.4),
        brushedSteelMat,
      );
      wall.position.set(0, basinFloorY + basinDepth / 2, basinCenterZ + wz);
      group.add(wall);
    });

    // X-drain channel lines on basin floor
    const xCrease1 = new THREE.Mesh(
      new THREE.BoxGeometry(basinW * 0.9, 0.08, 0.16),
      darkDrainMat,
    );
    xCrease1.rotation.y = Math.atan2(basinD, basinW);
    xCrease1.position.set(0, basinFloorY + 0.2, basinCenterZ);
    group.add(xCrease1);

    const xCrease2 = new THREE.Mesh(
      new THREE.BoxGeometry(basinW * 0.9, 0.08, 0.16),
      darkDrainMat,
    );
    xCrease2.rotation.y = -Math.atan2(basinD, basinW);
    xCrease2.position.set(0, basinFloorY + 0.2, basinCenterZ);
    group.add(xCrease2);

    // Bottom wire rinse rack & Rear Center Drain Strainer
    addRinseGrid(
      basinW - 1.6,
      basinD - 1.6,
      basinFloorY + 0.35,
      0,
      basinCenterZ,
    );
    addDrainStrainer(0, basinCenterZ - 2.0, basinFloorY + 0.35);

    // Modern Commercial Pull-Down Faucet
    const faucetZ = -d / 2 + 2.8;
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, h / 2 + 1.5, faucetZ),
      new THREE.Vector3(0, h / 2 + 12.0, faucetZ),
      new THREE.Vector3(0, h / 2 + 14.5, faucetZ + 3.2),
      new THREE.Vector3(0, h / 2 + 12.5, faucetZ + 6.8),
    ]);
    const faucet = new THREE.Mesh(
      new THREE.TubeGeometry(faucetCurve, 24, 0.46, 12, false),
      brightChromeMat,
    );
    faucet.castShadow = true;
    group.add(faucet);

    // Flared Pull-down Spray Wand
    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.48, 2.0, 16),
      brightChromeMat,
    );
    wand.position.set(0, h / 2 + 11.5, faucetZ + 6.8);
    group.add(wand);

    // Single Side Lever Handle
    const leverBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 1.6, 14),
      brightChromeMat,
    );
    leverBase.position.set(2.0, h / 2 + 2.3, faucetZ);
    group.add(leverBase);

    const lever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 2.6, 8),
      brightChromeMat,
    );
    lever.rotation.z = Math.PI / 3;
    lever.position.set(3.0, h / 2 + 3.2, faucetZ);
    group.add(lever);
  }

  // =========================================================================
  // TYPE 4: DOUBLE BOWL UNDERMOUNT SINK 36" (DUAL 50/50 BASINS + DIVIDER BRIDGE)
  // =========================================================================
  else {
    // 2-Door Base Carcass
    buildHollowCarcass();
    const box = new THREE.Group();
    box.position.set(0, 2, 0);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    const doorStyle = (obj?.doorStyle as any) || "shaker";
    const hwStyle = (obj?.hardwareStyle as string) || "modern_bar";
    const topFauxH = 6.5;
    const topFauxY = h / 2 - topFauxH / 2 - 0.5;

    // Top False Drawer Panel
    const topFaux = createCabinetDrawerFront(
      w - 1,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    topFaux.position.set(0, topFauxY, d / 2 + 0.3);
    group.add(topFaux);

    // Horizontal Split Reveal Rail
    const splitRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.5, 0.6, d + 0.3),
      cabinetMat,
    );
    splitRail.position.set(0, topFauxY - topFauxH / 2 - 0.35, 0.15);
    group.add(splitRail);

    // Lower 2 Shaker Doors
    const lowerH = h - 4 - topFauxH - 1.5;
    const lowerY = -h / 2 + 4 + lowerH / 2 + 0.2;
    const numDoors = 2;
    const dW = (w - 1) / numDoors - 0.35;

    for (let i = 0; i < numDoors; i++) {
      const doorX = -w / 4 + (i * w) / 2;
      const handleSide = i === 0 ? "right" : "left";
      const door = createCabinetFrontDoor(
        dW,
        lowerH,
        doorStyle,
        cabinetMat,
        brassMat,
        brightChromeMat,
        handleSide,
        hwStyle,
        lowerH / 2 - 4.0,
      );
      door.position.set(doorX, lowerY, d / 2 + 0.3);
      group.add(door);
    }

    // Countertop Cutout Framing with Central Bridge Divider
    const rearD = 5.6;
    const frontD = 3.8;
    const rearDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, rearD),
      countertopMat,
    );
    rearDeck.position.set(0, h / 2 + 0.75, -d / 2 + rearD / 2);
    group.add(rearDeck);

    const frontLip = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.5, frontD),
      countertopMat,
    );
    frontLip.position.set(0, h / 2 + 0.75, d / 2 - frontD / 2 + 0.6);
    group.add(frontLip);

    const sideW = 2.4;
    const cutD = d - rearD - frontD + 0.6; // ~15.2"
    [-w / 2 + sideW / 2, w / 2 - sideW / 2].forEach((sx) => {
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(sideW, 1.5, cutD),
        countertopMat,
      );
      border.position.set(sx, h / 2 + 0.75, 0.5);
      group.add(border);
    });

    // Central Countertop Divider Bridge between the two bowls
    const bridgeW = 1.6;
    const centerBridge = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeW, 1.3, cutD),
      countertopMat,
    );
    centerBridge.position.set(0, h / 2 + 0.65, 0.5);
    group.add(centerBridge);

    // TWO DISTINCT SEPARATE STAINLESS STEEL BASINS (50/50 Split)
    const totalBasinW = w - sideW * 2 - bridgeW - 0.6; // ~29"
    const bowlW = totalBasinW / 2; // ~14.5" each
    const basinD = cutD - 0.4; // ~14.8"
    const basinDepth = 8.5;
    const basinFloorY = h / 2 + 1.5 - basinDepth;
    const basinCenterZ = 0.5;

    // Build Left & Right Bowls
    [-bowlW / 2 - bridgeW / 2, bowlW / 2 + bridgeW / 2].forEach((bx) => {
      // Basin Floor
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(bowlW, 0.35, basinD),
        brushedSteelMat,
      );
      floor.position.set(bx, basinFloorY, basinCenterZ);
      group.add(floor);

      // Basin Inner Sidewalls
      [-bowlW / 2 + 0.2, bowlW / 2 - 0.2].forEach((wx) => {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, basinDepth, basinD),
          brushedSteelMat,
        );
        wall.position.set(bx + wx, basinFloorY + basinDepth / 2, basinCenterZ);
        group.add(wall);
      });
      [-basinD / 2 + 0.2, basinD / 2 - 0.2].forEach((wz) => {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(bowlW, basinDepth, 0.35),
          brushedSteelMat,
        );
        wall.position.set(bx, basinFloorY + basinDepth / 2, basinCenterZ + wz);
        group.add(wall);
      });

      // Bottom Wire Rinse Grid & Drain Strainer for EACH bowl!
      addRinseGrid(
        bowlW - 1.2,
        basinD - 1.2,
        basinFloorY + 0.35,
        bx,
        basinCenterZ,
      );
      addDrainStrainer(bx, basinCenterZ, basinFloorY + 0.35);
    });

    // Commercial High-Arc Gooseneck Faucet centered behind divider
    const faucetZ = -d / 2 + 2.8;
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, h / 2 + 1.5, faucetZ),
      new THREE.Vector3(0, h / 2 + 12.5, faucetZ),
      new THREE.Vector3(0, h / 2 + 15.0, faucetZ + 3.0),
      new THREE.Vector3(0, h / 2 + 13.0, faucetZ + 6.5),
    ]);
    const faucet = new THREE.Mesh(
      new THREE.TubeGeometry(faucetCurve, 24, 0.48, 12, false),
      brightChromeMat,
    );
    faucet.castShadow = true;
    group.add(faucet);

    // Pull-Down Spray Wand
    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.5, 2.0, 16),
      brightChromeMat,
    );
    wand.position.set(0, h / 2 + 12.0, faucetZ + 6.5);
    group.add(wand);

    // Dual Hot & Cold Lever Handles
    [-2.4, 2.4].forEach((lx) => {
      const valve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.8, 12),
        brightChromeMat,
      );
      valve.position.set(lx, h / 2 + 2.4, faucetZ);
      group.add(valve);

      const lever = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 2.8, 8),
        brightChromeMat,
      );
      lever.rotation.z = Math.PI / 2;
      lever.position.set(lx + (lx > 0 ? 1.4 : -1.4), h / 2 + 3.1, faucetZ);
      group.add(lever);
    });
  }
}

// =====================================================================
// REALISTIC BATHROOM FIXTURES & DECOR BUILDERS
// =====================================================================

function buildVanityCountertopAndSinks(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  isDouble: boolean,
  countertopMat: THREE.Material,
  porcelainMat: THREE.Material,
  chromeMat: THREE.Material,
) {
  const topThick = 1.6;
  const topD = d + 1.2;
  const rearDeckD = 4.8;
  const frontRailD = 3.2;
  const cutD = topD - rearDeckD - frontRailD;
  const topY = h / 2 + topThick / 2;
  const basinCenterZ = -d / 2 + rearDeckD + cutD / 2;

  // 1. Rear Deck with 4" Backsplash
  const rearDeck = new THREE.Mesh(
    new THREE.BoxGeometry(w, topThick, rearDeckD),
    countertopMat,
  );
  rearDeck.position.set(0, topY, -d / 2 + rearDeckD / 2);
  rearDeck.castShadow = true;
  group.add(rearDeck);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(w, 4.0, 0.8),
    countertopMat,
  );
  curb.position.set(0, h / 2 + topThick + 2.0, -d / 2 + 0.4);
  curb.castShadow = true;
  group.add(curb);

  // 2. Front Countertop Rail
  const frontRail = new THREE.Mesh(
    new THREE.BoxGeometry(w, topThick, frontRailD),
    countertopMat,
  );
  frontRail.position.set(0, topY, d / 2 + 0.6 - frontRailD / 2);
  frontRail.castShadow = true;
  group.add(frontRail);

  // 3. Side Framing Wings & Cutout Openings
  const basinW = isDouble
    ? Math.min(18, (w / 2) * 0.72)
    : Math.min(20, w * 0.58);
  const basinPositions = isDouble ? [-w / 4, w / 4] : [0];

  if (isDouble) {
    const leftW = w / 2 - w / 4 - basinW / 2;
    const leftWing = new THREE.Mesh(
      new THREE.BoxGeometry(leftW, topThick, cutD),
      countertopMat,
    );
    leftWing.position.set(-w / 2 + leftW / 2, topY, basinCenterZ);
    group.add(leftWing);

    const rightWing = new THREE.Mesh(
      new THREE.BoxGeometry(leftW, topThick, cutD),
      countertopMat,
    );
    rightWing.position.set(w / 2 - leftW / 2, topY, basinCenterZ);
    group.add(rightWing);

    const centerBridgeW = w - leftW * 2 - basinW * 2;
    const centerBridge = new THREE.Mesh(
      new THREE.BoxGeometry(centerBridgeW, topThick, cutD),
      countertopMat,
    );
    centerBridge.position.set(0, topY, basinCenterZ);
    group.add(centerBridge);
  } else {
    const sideW = (w - basinW) / 2;
    [-w / 2 + sideW / 2, w / 2 - sideW / 2].forEach((sx) => {
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(sideW, topThick, cutD),
        countertopMat,
      );
      wing.position.set(sx, topY, basinCenterZ);
      group.add(wing);
    });
  }

  // 4. Undermount Glazed Porcelain Basins with Real Cavity Depth
  const basinDepth = 6.8;
  const basinFloorY = h / 2 + topThick - basinDepth;
  const glazedWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfdfdfd,
    roughness: 0.08,
    metalness: 0.02,
  });
  const darkDrainMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
  });

  basinPositions.forEach((bx) => {
    // Basin Floor
    const bFloor = new THREE.Mesh(
      new THREE.BoxGeometry(basinW - 0.4, 0.4, cutD - 0.4),
      glazedWhiteMat,
    );
    bFloor.position.set(bx, basinFloorY, basinCenterZ);
    group.add(bFloor);

    // Inner Sidewalls
    [-basinW / 2 + 0.2, basinW / 2 - 0.2].forEach((wx) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, basinDepth, cutD),
        glazedWhiteMat,
      );
      wall.position.set(bx + wx, basinFloorY + basinDepth / 2, basinCenterZ);
      group.add(wall);
    });
    [-cutD / 2 + 0.2, cutD / 2 - 0.2].forEach((wz) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(basinW, basinDepth, 0.4),
        glazedWhiteMat,
      );
      wall.position.set(bx, basinFloorY + basinDepth / 2, basinCenterZ + wz);
      group.add(wall);
    });

    // Chrome Pop-Up Drain Strainer
    const drainRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.2, 12, 24),
      chromeMat,
    );
    drainRing.rotation.x = Math.PI / 2;
    drainRing.position.set(bx, basinFloorY + 0.25, basinCenterZ);
    group.add(drainRing);

    const drainHole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.0, 1.2, 20),
      darkDrainMat,
    );
    drainHole.position.set(bx, basinFloorY - 0.4, basinCenterZ);
    group.add(drainHole);

    const popUpStopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.4, 16),
      chromeMat,
    );
    popUpStopper.position.set(bx, basinFloorY + 0.45, basinCenterZ);
    group.add(popUpStopper);

    // Overflow Port Hole
    const overflowPort = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.1, 12),
      darkDrainMat,
    );
    overflowPort.rotation.x = Math.PI / 2;
    overflowPort.position.set(
      bx,
      basinFloorY + basinDepth * 0.75,
      basinCenterZ - cutD / 2 + 0.45,
    );
    group.add(overflowPort);

    // Gooseneck Faucet on Rear Deck
    const fZ = -d / 2 + 2.5;
    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, h / 2 + topThick, fZ),
      new THREE.Vector3(bx, h / 2 + topThick + 7.5, fZ),
      new THREE.Vector3(bx, h / 2 + topThick + 9.5, fZ + 2.5),
      new THREE.Vector3(bx, h / 2 + topThick + 8.2, fZ + 4.8),
    ]);
    const spout = new THREE.Mesh(
      new THREE.TubeGeometry(fCurve, 18, 0.4, 10, false),
      chromeMat,
    );
    spout.castShadow = true;
    group.add(spout);

    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.38, 0.7, 12),
      chromeMat,
    );
    nozzle.position.set(bx, h / 2 + topThick + 7.8, fZ + 4.8);
    group.add(nozzle);

    [-2.2, 2.2].forEach((lx) => {
      const handleBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.55, 0.8, 14),
        chromeMat,
      );
      handleBase.position.set(bx + lx, h / 2 + topThick + 0.4, fZ);
      group.add(handleBase);

      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.28, 0.38),
        chromeMat,
      );
      lever.position.set(bx + lx, h / 2 + topThick + 1.2, fZ);
      group.add(lever);
    });
  });
}

// Vanity (Single or Double with Shaker Doors, Drawers, Countertop & Faucet)
function buildVanity(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: DesignObject,
  cabinetMat: THREE.Material,
  countertopMat: THREE.Material,
  chromeMat: THREE.Material,
  porcelainMat: THREE.Material,
  brassMat: THREE.Material,
  toeMat: THREE.Material,
  glassMat?: THREE.Material,
) {
  const hwStyle = (obj?.hardwareStyle as string) || "modern_bar";
  const doorStyle = (obj?.doorStyle as any) || "shaker";
  const cid = (obj?.catalogId || "").toLowerCase();
  const name = (obj?.name || "").toLowerCase();
  const isDouble = w >= 54 || cid.includes("double") || name.includes("double");
  const is48Single =
    !isDouble && (w >= 44 || cid.includes("48") || name.includes("48"));
  const is36Single =
    !isDouble &&
    !is48Single &&
    (w >= 32 || cid.includes("36") || name.includes("36"));

  // 1. Recessed Toe-Kick Base
  const toe = new THREE.Mesh(new THREE.BoxGeometry(w - 1, 4, d - 3), toeMat);
  toe.position.set(0, -h / 2 + 2, -1.5);
  toe.receiveShadow = false;
  toe.castShadow = false;
  group.add(toe);

  // 2. Shaker Vanity Cabinet Box
  const cThick = 0.75;
  const sideL = new THREE.Mesh(
    new THREE.BoxGeometry(cThick, h - 4, d),
    cabinetMat,
  );
  sideL.position.set(-w / 2 + cThick / 2, 2, 0);
  sideL.castShadow = true;
  group.add(sideL);
  const sideR = new THREE.Mesh(
    new THREE.BoxGeometry(cThick, h - 4, d),
    cabinetMat,
  );
  sideR.position.set(w / 2 - cThick / 2, 2, 0);
  sideR.castShadow = true;
  group.add(sideR);
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w - cThick * 2, h - 4, 0.6),
    cabinetMat,
  );
  backPanel.position.set(0, 2, -d / 2 + 0.3);
  group.add(backPanel);
  const btmShelf = new THREE.Mesh(
    new THREE.BoxGeometry(w - cThick * 2, cThick, d - 1.5),
    cabinetMat,
  );
  btmShelf.position.set(0, -h / 2 + 4 + cThick / 2, 0.5);
  group.add(btmShelf);
  const carcass = new THREE.Group();
  carcass.position.set(0, 2, 0);
  carcass.castShadow = true;
  carcass.receiveShadow = true;
  group.add(carcass);

  // 3. Vanity Front Doors & Drawer Banks (Matching 2D Catalog and Floor Plan exactly)
  const defaultGlass =
    glassMat ||
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

  if (isDouble) {
    // =========================================================================
    // DOUBLE SINK VANITY (60" or 72" with Dual Sinks + Center 3-Drawer Bank)
    // =========================================================================
    const centerBankW = Math.min(18, Math.max(13, w * 0.26));
    const sideW = (w - centerBankW) / 2;
    const topFauxH = 5.5;
    const lowerDoorsH = h - 4 - topFauxH - 1.5;
    const lowerDoorsY = -h / 2 + 4 + lowerDoorsH / 2 + 0.2;
    const topFauxY = h / 2 - topFauxH / 2 - 0.5;

    // LEFT SINK SECTION
    const leftX = -w / 2 + sideW / 2;
    const leftFaux = createCabinetDrawerFront(
      sideW - 0.8,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    leftFaux.position.set(leftX, topFauxY, d / 2 + 0.3);
    group.add(leftFaux);

    const leftSplit = new THREE.Mesh(
      new THREE.BoxGeometry(sideW - 0.4, 0.5, d + 0.2),
      cabinetMat,
    );
    leftSplit.position.set(leftX, topFauxY - topFauxH / 2 - 0.3, 0.1);
    group.add(leftSplit);

    const doorW = (sideW - 1) / 2 - 0.3;
    for (let i = 0; i < 2; i++) {
      const dx = leftX - sideW / 4 + i * (sideW / 2);
      const hSide = i === 0 ? "right" : "left";
      const door = createCabinetFrontDoor(
        doorW,
        lowerDoorsH,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        hSide,
        hwStyle,
        lowerDoorsH / 2 - 3.5,
      );
      door.position.set(dx, lowerDoorsY, d / 2 + 0.3);
      group.add(door);
    }

    // RIGHT SINK SECTION
    const rightX = w / 2 - sideW / 2;
    const rightFaux = createCabinetDrawerFront(
      sideW - 0.8,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    rightFaux.position.set(rightX, topFauxY, d / 2 + 0.3);
    group.add(rightFaux);

    const rightSplit = new THREE.Mesh(
      new THREE.BoxGeometry(sideW - 0.4, 0.5, d + 0.2),
      cabinetMat,
    );
    rightSplit.position.set(rightX, topFauxY - topFauxH / 2 - 0.3, 0.1);
    group.add(rightSplit);

    for (let i = 0; i < 2; i++) {
      const dx = rightX - sideW / 4 + i * (sideW / 2);
      const hSide = i === 0 ? "right" : "left";
      const door = createCabinetFrontDoor(
        doorW,
        lowerDoorsH,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        hSide,
        hwStyle,
        lowerDoorsH / 2 - 3.5,
      );
      door.position.set(dx, lowerDoorsY, d / 2 + 0.3);
      group.add(door);
    }

    // CENTER 3-DRAWER BANK
    const drawerH1 = 6.8;
    const drawerH2 = 10.0;
    const drawerH3 = 11.0;
    const y1 = h / 2 - drawerH1 / 2 - 0.5;
    const y2 = y1 - drawerH1 / 2 - drawerH2 / 2 - 0.6;
    const y3 = y2 - drawerH2 / 2 - drawerH3 / 2 - 0.6;

    [
      { h: drawerH1, y: y1 },
      { h: drawerH2, y: y2 },
      { h: drawerH3, y: y3 },
    ].forEach((dc) => {
      const drw = createCabinetDrawerFront(
        centerBankW - 0.8,
        dc.h,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(0, dc.y, d / 2 + 0.3);
      group.add(drw);
    });

    [y1 - drawerH1 / 2 - 0.3, y2 - drawerH2 / 2 - 0.3].forEach((railY) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(centerBankW - 0.4, 0.5, d + 0.2),
        cabinetMat,
      );
      rail.position.set(0, railY, 0.1);
      group.add(rail);
    });
  } else if (is48Single) {
    // =========================================================================
    // 48" SINGLE VANITY (Centered Basin + Dual 3-Drawer Side Banks)
    // =========================================================================
    const bankW = Math.min(13, w * 0.27);
    const centerW = w - bankW * 2;
    const topFauxH = 5.5;
    const lowerDoorsH = h - 4 - topFauxH - 1.5;
    const lowerDoorsY = -h / 2 + 4 + lowerDoorsH / 2 + 0.2;
    const topFauxY = h / 2 - topFauxH / 2 - 0.5;

    // LEFT 3-DRAWER BANK
    const leftX = -w / 2 + bankW / 2;
    const drwH1 = 6.8;
    const drwH2 = 10.0;
    const drwH3 = 11.0;
    const dy1 = h / 2 - drwH1 / 2 - 0.5;
    const dy2 = dy1 - drwH1 / 2 - drwH2 / 2 - 0.6;
    const dy3 = dy2 - drwH2 / 2 - drwH3 / 2 - 0.6;

    [
      { h: drwH1, y: dy1 },
      { h: drwH2, y: dy2 },
      { h: drwH3, y: dy3 },
    ].forEach((dc) => {
      const drw = createCabinetDrawerFront(
        bankW - 0.8,
        dc.h,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(leftX, dc.y, d / 2 + 0.3);
      group.add(drw);
    });

    // RIGHT 3-DRAWER BANK
    const rightX = w / 2 - bankW / 2;
    [
      { h: drwH1, y: dy1 },
      { h: drwH2, y: dy2 },
      { h: drwH3, y: dy3 },
    ].forEach((dc) => {
      const drw = createCabinetDrawerFront(
        bankW - 0.8,
        dc.h,
        doorStyle,
        cabinetMat,
        brassMat,
        hwStyle,
      );
      drw.position.set(rightX, dc.y, d / 2 + 0.3);
      group.add(drw);
    });

    // CENTER SINK DOORS
    const centerFaux = createCabinetDrawerFront(
      centerW - 0.8,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    centerFaux.position.set(0, topFauxY, d / 2 + 0.3);
    group.add(centerFaux);

    const centerSplit = new THREE.Mesh(
      new THREE.BoxGeometry(centerW - 0.4, 0.5, d + 0.2),
      cabinetMat,
    );
    centerSplit.position.set(0, topFauxY - topFauxH / 2 - 0.3, 0.1);
    group.add(centerSplit);

    const dW = (centerW - 1) / 2 - 0.3;
    for (let i = 0; i < 2; i++) {
      const dx = -centerW / 4 + i * (centerW / 2);
      const hSide = i === 0 ? "right" : "left";
      const door = createCabinetFrontDoor(
        dW,
        lowerDoorsH,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        hSide,
        hwStyle,
        lowerDoorsH / 2 - 3.5,
      );
      door.position.set(dx, lowerDoorsY, d / 2 + 0.3);
      group.add(door);
    }
  } else if (is36Single) {
    // =========================================================================
    // 36" SINGLE VANITY (Top False Drawer + 2 Soft-Close Drawers)
    // =========================================================================
    const topFauxH = 5.5;
    const topFauxY = h / 2 - topFauxH / 2 - 0.5;
    const topFaux = createCabinetDrawerFront(
      w - 1.2,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    topFaux.position.set(0, topFauxY, d / 2 + 0.3);
    group.add(topFaux);

    const splitRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.6, 0.5, d + 0.2),
      cabinetMat,
    );
    splitRail.position.set(0, topFauxY - topFauxH / 2 - 0.3, 0.1);
    group.add(splitRail);

    // 2 Deep Soft-Close Drawers
    const drawerH = (h - 4 - topFauxH - 2.0) / 2;
    const dy1 = topFauxY - topFauxH / 2 - drawerH / 2 - 0.7;
    const dy2 = dy1 - drawerH - 0.6;

    const drw1 = createCabinetDrawerFront(
      w - 1.2,
      drawerH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    drw1.position.set(0, dy1, d / 2 + 0.3);
    group.add(drw1);

    const midRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.6, 0.5, d + 0.2),
      cabinetMat,
    );
    midRail.position.set(0, dy1 - drawerH / 2 - 0.3, 0.1);
    group.add(midRail);

    const drw2 = createCabinetDrawerFront(
      w - 1.2,
      drawerH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    drw2.position.set(0, dy2, d / 2 + 0.3);
    group.add(drw2);
  } else {
    // =========================================================================
    // 30" OR COMPACT SINGLE VANITY (Top False Drawer + 2 Lower Shaker Doors)
    // =========================================================================
    const topFauxH = 5.5;
    const topFauxY = h / 2 - topFauxH / 2 - 0.5;
    const topFaux = createCabinetDrawerFront(
      w - 1.2,
      topFauxH,
      doorStyle,
      cabinetMat,
      brassMat,
      hwStyle,
    );
    topFaux.position.set(0, topFauxY, d / 2 + 0.3);
    group.add(topFaux);

    const splitRail = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.6, 0.5, d + 0.2),
      cabinetMat,
    );
    splitRail.position.set(0, topFauxY - topFauxH / 2 - 0.3, 0.1);
    group.add(splitRail);

    const lowerDoorsH = h - 4 - topFauxH - 1.5;
    const lowerDoorsY = -h / 2 + 4 + lowerDoorsH / 2 + 0.2;
    const doorW = (w - 1.2) / 2 - 0.3;

    for (let i = 0; i < 2; i++) {
      const dx = -w / 4 + i * (w / 2);
      const hSide = i === 0 ? "right" : "left";
      const door = createCabinetFrontDoor(
        doorW,
        lowerDoorsH,
        doorStyle,
        cabinetMat,
        brassMat,
        defaultGlass,
        hSide,
        hwStyle,
        lowerDoorsH / 2 - 3.5,
      );
      door.position.set(dx, lowerDoorsY, d / 2 + 0.3);
      group.add(door);
    }
  }

  buildVanityCountertopAndSinks(
    group,
    w,
    h,
    d,
    isDouble,
    countertopMat,
    porcelainMat,
    chromeMat,
  );
  return;
  const topThick = 1.6;
  const edgeProfile = obj?.countertopEdge || "square";
  const vTop = buildCountertopSlabWithEdge(
    w,
    topThick,
    d + 1.2,
    edgeProfile,
    countertopMat,
    h,
  );
  vTop.position.set(0, h / 2 + topThick / 2, 0.6);
  group.add(vTop);

  // 4" Wall Backsplash Curb along back
  const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 4, 0.8), countertopMat);
  curb.position.set(0, h / 2 + topThick + 2, -d / 2 + 0.4);
  group.add(curb);

  // 5. Undermount Porcelain Basins & High-Arc Faucets
  const basinPositions = isDouble ? [-w / 4, w / 4] : [0];
  basinPositions.forEach((bx) => {
    const basinW = isDouble
      ? Math.min(18, (w / 2) * 0.7)
      : Math.min(20, w * 0.55);
    const basinD = Math.min(13, d * 0.65);
    const basinMesh = new THREE.Mesh(
      new THREE.BoxGeometry(basinW, 6, basinD),
      porcelainMat,
    );
    basinMesh.position.set(bx, h / 2 - 2, 0.8);
    group.add(basinMesh);

    // Chrome pop-up drain
    const drain = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16),
      chromeMat,
    );
    drain.position.set(bx, h / 2 - 4.9, 0.8);
    group.add(drain);

    // Modern Gooseneck Faucet
    const fZ = 0.8 - basinD / 2 - 1.6;
    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, h / 2 + topThick, fZ),
      new THREE.Vector3(bx, h / 2 + topThick + 7.5, fZ),
      new THREE.Vector3(bx, h / 2 + topThick + 9, fZ + 2.2),
      new THREE.Vector3(bx, h / 2 + topThick + 8, fZ + 3.8),
    ]);
    const spout = new THREE.Mesh(
      new THREE.TubeGeometry(fCurve, 16, 0.35, 8, false),
      chromeMat,
    );
    spout.castShadow = true;
    group.add(spout);

    // Faucet levers
    [-1.8, 1.8].forEach((lx) => {
      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.3, 0.4),
        chromeMat,
      );
      lever.position.set(bx + lx, h / 2 + topThick + 2.5, fZ);
      group.add(lever);
    });
  });
}

// Comfort-Height Elongated Toilet
function buildToilet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  porcelainMat: THREE.Material,
  chromeMat: THREE.Material,
) {
  // 1. Floor Trapway Pedestal
  const ped = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 16), porcelainMat);
  ped.position.set(0, -h / 2 + 4, 1);
  ped.castShadow = true;
  group.add(ped);

  // 2. Contoured Elongated Bowl
  const bowlOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(7, 5, 11, 24),
    porcelainMat,
  );
  bowlOuter.scale.set(1.0, 1.0, 1.35);
  bowlOuter.position.set(0, -h / 2 + 10, 3.5);
  bowlOuter.castShadow = true;
  group.add(bowlOuter);

  // 3. Ergonomic Toilet Seat & Lid
  const seat = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 0.8, 24),
    porcelainMat,
  );
  seat.scale.set(1.0, 1.0, 1.35);
  seat.position.set(0, -h / 2 + 15.6, 3.5);
  group.add(seat);

  // 4. Water Tank on Back
  const tankW = Math.min(w, 18);
  const tankH = h * 0.45;
  const tankD = 8.5;
  const tank = new THREE.Mesh(
    new THREE.BoxGeometry(tankW, tankH, tankD),
    porcelainMat,
  );
  tank.position.set(0, -h / 2 + 15 + tankH / 2, -d / 2 + tankD / 2);
  tank.castShadow = true;
  group.add(tank);

  // Tank beveled lid
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(tankW + 0.8, 1.2, tankD + 0.8),
    porcelainMat,
  );
  lid.position.set(0, -h / 2 + 15 + tankH + 0.6, -d / 2 + tankD / 2);
  group.add(lid);

  // Chrome flush trip lever
  const lever = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.4), chromeMat);
  lever.position.set(
    -tankW / 2 - 0.6,
    -h / 2 + 15 + tankH - 2,
    -d / 2 + tankD / 2,
  );
  group.add(lever);
}

function buildRealisticBathtub(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  porcelainMat: THREE.Material,
  chromeMat: THREE.Material,
  isAlcove: boolean = false,
  isClawfoot: boolean = false,
) {
  const floorY = -h / 2;
  const rimY = h / 2;

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    roughness: 0.05,
    metalness: 0.08,
    depthWrite: false,
  });

  const darkDrainMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.6,
  });

  if (isAlcove) {
    // Front Skirt / Apron Panel
    const apronH = h - 2.5;
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(w, apronH, 1.2),
      porcelainMat,
    );
    apron.position.set(0, floorY + 2.5 + apronH / 2, d / 2 - 0.6);
    apron.castShadow = true;
    group.add(apron);

    const toeRecess = new THREE.Mesh(
      new THREE.BoxGeometry(w, 2.5, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
    );
    toeRecess.position.set(0, floorY + 1.25, d / 2 - 1.0);
    group.add(toeRecess);

    const apronBead = new THREE.Mesh(
      new THREE.BoxGeometry(w - 2, 0.4, 0.3),
      porcelainMat,
    );
    apronBead.position.set(0, floorY + 5.0, d / 2 + 0.1);
    group.add(apronBead);

    // Surrounding Top Deck Perimeter
    const rearDeckD = 4.0;
    const frontLipD = 3.5;
    const endDeckW = 4.2;
    const cutD = d - rearDeckD - frontLipD;

    const rearDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.8, rearDeckD),
      porcelainMat,
    );
    rearDeck.position.set(0, rimY - 0.9, -d / 2 + rearDeckD / 2);
    group.add(rearDeck);

    const frontLip = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.8, frontLipD),
      porcelainMat,
    );
    frontLip.position.set(0, rimY - 0.9, d / 2 - frontLipD / 2);
    group.add(frontLip);

    const leftDeck = new THREE.Mesh(
      new THREE.BoxGeometry(endDeckW, 1.8, cutD),
      porcelainMat,
    );
    leftDeck.position.set(
      -w / 2 + endDeckW / 2,
      rimY - 0.9,
      -d / 2 + rearDeckD + cutD / 2,
    );
    group.add(leftDeck);

    const rightDeck = new THREE.Mesh(
      new THREE.BoxGeometry(endDeckW, 1.8, cutD),
      porcelainMat,
    );
    rightDeck.position.set(
      w / 2 - endDeckW / 2,
      rimY - 0.9,
      -d / 2 + rearDeckD + cutD / 2,
    );
    group.add(rightDeck);

    // Tile Flanges
    const flangeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.3,
    });
    const rearFlange = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.2, 0.3),
      flangeMat,
    );
    rearFlange.position.set(0, rimY + 0.6, -d / 2 + 0.15);
    group.add(rearFlange);

    const leftFlange = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 1.2, d),
      flangeMat,
    );
    leftFlange.position.set(-w / 2 + 0.15, rimY + 0.6, 0);
    group.add(leftFlange);

    const rightFlange = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 1.2, d),
      flangeMat,
    );
    rightFlange.position.set(w / 2 - 0.15, rimY + 0.6, 0);
    group.add(rightFlange);

    // Deep Bathing Cavity
    const basinCenterZ = -d / 2 + rearDeckD + cutD / 2;
    const basinDepth = h - 2.8;
    const basinFloorY = floorY + 2.0;
    const wellFloorW = w - endDeckW * 2 - 8.5;

    const tubFloor = new THREE.Mesh(
      new THREE.BoxGeometry(wellFloorW, 0.4, cutD - 1.0),
      porcelainMat,
    );
    tubFloor.position.set(1.5, basinFloorY, basinCenterZ);
    group.add(tubFloor);

    // Ergonomic 30° Sloping Lumbar Backrest on Left
    const slopeLen = Math.sqrt(Math.pow(8.5, 2) + Math.pow(basinDepth, 2));
    const slopeAngle = Math.atan2(8.5, basinDepth);
    const backrest = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, 0.45, cutD),
      porcelainMat,
    );
    backrest.rotation.z = -slopeAngle;
    backrest.position.set(
      -w / 2 + endDeckW + 4.25,
      basinFloorY + basinDepth / 2,
      basinCenterZ,
    );
    group.add(backrest);

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, basinDepth, cutD),
      porcelainMat,
    );
    rightWall.position.set(
      w / 2 - endDeckW,
      basinFloorY + basinDepth / 2,
      basinCenterZ,
    );
    group.add(rightWall);

    [-cutD / 2 + 0.25, cutD / 2 - 0.25].forEach((wz) => {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(w - endDeckW * 2, basinDepth, 0.45),
        porcelainMat,
      );
      sideWall.position.set(0, basinFloorY + basinDepth / 2, basinCenterZ + wz);
      group.add(sideWall);
    });

    // Drain & Wall Spout
    const drainX = w / 2 - endDeckW - 4.5;
    const drainRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.18, 12, 24),
      chromeMat,
    );
    drainRing.rotation.x = Math.PI / 2;
    drainRing.position.set(drainX, basinFloorY + 0.25, basinCenterZ);
    group.add(drainRing);

    const drainHole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.0, 1.2, 16),
      darkDrainMat,
    );
    drainHole.position.set(drainX, basinFloorY - 0.4, basinCenterZ);
    group.add(drainHole);

    const popUp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.4, 14),
      chromeMat,
    );
    popUp.position.set(drainX, basinFloorY + 0.45, basinCenterZ);
    group.add(popUp);

    const overflowPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.25, 16),
      chromeMat,
    );
    overflowPlate.rotation.z = Math.PI / 2;
    overflowPlate.position.set(
      w / 2 - endDeckW - 0.15,
      rimY - 4.5,
      basinCenterZ,
    );
    group.add(overflowPlate);

    const spout = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 1.2, 1.4),
      chromeMat,
    );
    spout.position.set(w / 2 - 1.5, rimY + 3.5, basinCenterZ);
    group.add(spout);

    const diverterKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.9, 10),
      chromeMat,
    );
    diverterKnob.position.set(w / 2 - 3.8, rimY + 4.3, basinCenterZ);
    group.add(diverterKnob);

    [-2.2, 2.2].forEach((offsetZ) => {
      const handleEscutcheon = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.2, 0.3, 16),
        chromeMat,
      );
      handleEscutcheon.rotation.z = Math.PI / 2;
      handleEscutcheon.position.set(
        w / 2 - 0.2,
        rimY + 6.5,
        basinCenterZ + offsetZ,
      );
      group.add(handleEscutcheon);

      const lever = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.18, 3.2, 8),
        chromeMat,
      );
      lever.rotation.x = Math.PI / 2;
      lever.position.set(w / 2 - 0.8, rimY + 6.5, basinCenterZ + offsetZ + 1.2);
      group.add(lever);
    });

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(w - endDeckW * 2 - 4.5, cutD - 1.2),
      waterMat,
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, rimY - 4.8, basinCenterZ);
    group.add(water);
  } else {
    // Sculptural Freestanding Oval Soaking Tub (DOUBLE-SIDED PORCELAIN BASIN & SOLID SUB-FLOOR)
    // Ensures the interior walls and basin bottom are 100% opaque porcelain with zero floor bleed-through
    const innerTubMat = (porcelainMat as THREE.MeshStandardMaterial).clone();
    innerTubMat.side = THREE.DoubleSide;

    // Solid subfloor slab covering entire bathtub footprint (blocks room flooring visibility completely)
    const tubSolidBase = new THREE.Mesh(
      new THREE.CircleGeometry(d / 2, 48),
      innerTubMat,
    );
    tubSolidBase.rotation.x = -Math.PI / 2;
    tubSolidBase.scale.set(w / d, 1.0, 1.0);
    tubSolidBase.position.set(0, floorY + 0.1, 0);
    tubSolidBase.receiveShadow = true;
    group.add(tubSolidBase);

    // 1. Exterior Oval Porcelain Shell (Double-sided porcelain)
    const tubShell = new THREE.Mesh(
      new THREE.CylinderGeometry(d / 2, (d / 2) * 0.76, h, 48, 1, true),
      innerTubMat,
    );
    tubShell.scale.set(w / d, 1.0, 1.0);
    tubShell.position.set(0, 0, 0);
    tubShell.castShadow = true;
    tubShell.receiveShadow = true;
    group.add(tubShell);

    // 2. Interior Ergonomic Basin Wall (Double-sided porcelain so inside is fully visible)
    const innerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(
        d / 2 - 1.6,
        (d / 2) * 0.72,
        h - 1.2,
        48,
        1,
        true,
      ),
      innerTubMat,
    );
    innerWall.scale.set((w - 3.2) / (d - 3.2), 1.0, 1.0);
    innerWall.position.set(0, 0.4, 0);
    innerWall.castShadow = true;
    innerWall.receiveShadow = true;
    group.add(innerWall);

    // 3. Rolled Top Rim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(d / 2 - 0.8, 0.85, 16, 48),
      innerTubMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set((w - 1.6) / (d - 1.6), 1.0, 1.0);
    rim.position.set(0, rimY, 0);
    rim.castShadow = true;
    group.add(rim);

    // 4. Solid Interior Basin Floor (Generously sized to overlap innerWall bottom with zero gap)
    const innerFloor = new THREE.Mesh(
      new THREE.CircleGeometry((d / 2) * 0.78, 48),
      innerTubMat,
    );
    innerFloor.rotation.x = -Math.PI / 2;
    innerFloor.scale.set((w - 3.2) / (d - 3.2), 1.0, 1.0);
    innerFloor.position.set(0, floorY + 1.2, 0);
    innerFloor.receiveShadow = true;
    group.add(innerFloor);

    // 5. Exterior Base Plate
    const outerFloor = new THREE.Mesh(
      new THREE.CircleGeometry((d / 2) * 0.76, 48),
      innerTubMat,
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.scale.set(w / d, 1.0, 1.0);
    outerFloor.position.set(0, floorY + 0.05, 0);
    group.add(outerFloor);

    // Authentic American Victorian Ball-and-Claw Feet
    if (isClawfoot) {
      const footMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.85,
        roughness: 0.25,
      });
      [
        [-w * 0.35, -d * 0.35],
        [w * 0.35, -d * 0.35],
        [-w * 0.35, d * 0.35],
        [w * 0.35, d * 0.35],
      ].forEach(([fx, fz]) => {
        const legGroup = new THREE.Group();
        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 3.8, 2.4),
          footMat,
        );
        bracket.position.set(0, 2.0, 0);
        legGroup.add(bracket);
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(1.4, 16, 16),
          footMat,
        );
        ball.position.set(0, 0.9, 0);
        legGroup.add(ball);
        legGroup.position.set(fx, floorY, fz);
        group.add(legGroup);
      });
    }

    const drainRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.18, 12, 24),
      chromeMat,
    );
    drainRing.rotation.x = Math.PI / 2;
    drainRing.position.set(0, floorY + 1.35, 0);
    group.add(drainRing);

    const drainHole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.0, 1.2, 16),
      darkDrainMat,
    );
    drainHole.position.set(0, floorY + 0.6, 0);
    group.add(drainHole);

    const popUp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.45, 14),
      chromeMat,
    );
    popUp.position.set(0, floorY + 1.6, 0);
    group.add(popUp);

    const overflowSlot = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.5, 0.25),
      chromeMat,
    );
    overflowSlot.position.set(0, rimY - 4.5, -d / 2 + 2.0);
    group.add(overflowSlot);

    // 6. Water Surface (positioned cleanly below rim inside the porcelain basin)
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(d / 2 - 2.0, 48),
      waterMat,
    );
    water.rotation.x = -Math.PI / 2;
    water.scale.set((w - 4.0) / (d - 4.0), 1.0, 1.0);
    water.position.set(0, rimY - 4.2, 0);
    group.add(water);

    // Floor-Mounted Tub Filler Faucet with Handheld Shower Wand
    const fillerX = -w / 2 - 4.5;
    const fillerZ = 0;

    const floorFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.7, 1.2, 20),
      chromeMat,
    );
    floorFlange.position.set(fillerX, floorY + 0.6, fillerZ);
    floorFlange.castShadow = true;
    floorFlange.receiveShadow = true;
    group.add(floorFlange);

    const riserBottomY = floorY + 1.2;
    const valveCenterY = rimY + 8;
    const riserHeight = valveCenterY - 1.8 - riserBottomY;
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, riserHeight, 18),
      chromeMat,
    );
    riser.position.set(fillerX, riserBottomY + riserHeight / 2, fillerZ);
    riser.castShadow = true;
    group.add(riser);

    const valveBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.6, 18),
      chromeMat,
    );
    valveBody.position.set(fillerX, valveCenterY, fillerZ);
    valveBody.castShadow = true;
    group.add(valveBody);

    const handleStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.4, 10),
      chromeMat,
    );
    handleStem.rotation.z = Math.PI / 2;
    handleStem.position.set(fillerX - 1.2, valveCenterY, fillerZ);
    group.add(handleStem);

    const handleLever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.22, 4.2, 10),
      chromeMat,
    );
    handleLever.position.set(fillerX - 1.9, valveCenterY + 1.2, fillerZ);
    handleLever.castShadow = true;
    group.add(handleLever);

    const diverterPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 1.0, 10),
      chromeMat,
    );
    diverterPin.position.set(fillerX, valveCenterY + 2.1, fillerZ - 0.5);
    group.add(diverterPin);

    const spoutStartY = valveCenterY + 1.8;
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fillerX, spoutStartY, fillerZ),
      new THREE.Vector3(fillerX, spoutStartY + 5.5, fillerZ),
      new THREE.Vector3(fillerX + 2.5, spoutStartY + 8.5, fillerZ),
      new THREE.Vector3(fillerX + 7.5, spoutStartY + 7.2, fillerZ),
      new THREE.Vector3(fillerX + 10.5, spoutStartY + 3.8, fillerZ),
    ]);
    const archSpout = new THREE.Mesh(
      new THREE.TubeGeometry(spoutCurve, 24, 0.52, 12, false),
      chromeMat,
    );
    archSpout.castShadow = true;
    group.add(archSpout);

    const aerator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.8, 14),
      chromeMat,
    );
    aerator.position.set(fillerX + 10.5, spoutStartY + 3.4, fillerZ);
    group.add(aerator);

    const bracketArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 1.6, 10),
      chromeMat,
    );
    bracketArm.rotation.x = Math.PI / 2;
    bracketArm.position.set(fillerX, valveCenterY - 0.4, fillerZ + 1.2);
    group.add(bracketArm);

    const wandCradle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.5, 1.2, 12),
      chromeMat,
    );
    wandCradle.position.set(fillerX, valveCenterY - 0.4, fillerZ + 2.0);
    group.add(wandCradle);

    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.28, 7.5, 12),
      chromeMat,
    );
    wand.position.set(fillerX, valveCenterY + 2.2, fillerZ + 2.0);
    wand.rotation.x = 0.15;
    group.add(wand);

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fillerX, valveCenterY - 1.0, fillerZ + 2.0),
      new THREE.Vector3(fillerX, valveCenterY - 6.5, fillerZ + 1.4),
      new THREE.Vector3(fillerX, valveCenterY - 4.2, fillerZ + 0.4),
      new THREE.Vector3(fillerX, valveCenterY - 1.8, fillerZ),
    ]);
    const hose = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 18, 0.22, 8, false),
      chromeMat,
    );
    group.add(hose);
  }
}

// Bathtub (Freestanding Soaking Tub, Clawfoot Tub or Alcove Built-in)
function buildBathtub(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  porcelainMat: THREE.Material,
  chromeMat: THREE.Material,
  isAlcove: boolean = false,
  isClawfoot: boolean = false,
) {
  buildRealisticBathtub(
    group,
    w,
    h,
    d,
    porcelainMat,
    chromeMat,
    isAlcove,
    isClawfoot,
  );
  return;
  if (isAlcove) {
    // Built-in Alcove Tub with Tile Backing
    const outerBox = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      porcelainMat,
    );
    outerBox.position.set(0, 0, 0);
    outerBox.castShadow = true;
    group.add(outerBox);

    // Deep interior bathing basin
    const innerBasin = new THREE.Mesh(
      new THREE.BoxGeometry(w - 6, h - 3, d - 6),
      porcelainMat,
    );
    innerBasin.position.set(0, 1.5, 0);
    group.add(innerBasin);

    // Chrome overflow & drain
    const drain = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16),
      chromeMat,
    );
    drain.position.set(w / 2 - 8, -h / 2 + 1.2, 0);
    group.add(drain);

    // Wall-mount tub spout & shower arm
    const spout = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 1.2), chromeMat);
    spout.position.set(w / 2 - 2, 4, 0);
    group.add(spout);
  } else {
    // Sculptural Freestanding Oval Soaking Tub
    const floorY = -h / 2;
    const rimY = h / 2;

    // 1. Exterior Oval Porcelain Shell
    const tubShell = new THREE.Mesh(
      new THREE.CylinderGeometry(d / 2, (d / 2) * 0.78, h, 36),
      porcelainMat,
    );
    tubShell.scale.set(w / d, 1.0, 1.0);
    tubShell.position.set(0, 0, 0);
    tubShell.castShadow = true;
    tubShell.receiveShadow = true;
    group.add(tubShell);

    // 2. Rolled Ergonomic Comfort Rim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(d / 2, 1.3, 14, 40),
      porcelainMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(w / d, 1.0, 1.0);
    rim.position.set(0, rimY, 0);
    rim.castShadow = true;
    group.add(rim);

    // 3. Recessed Deep Interior Soaking Well (Interior porcelain basin)
    const innerBasinMat = (porcelainMat as THREE.MeshStandardMaterial).clone();
    innerBasinMat.color = new THREE.Color(0xf1f5f9);
    innerBasinMat.roughness = 0.12;

    const innerWell = new THREE.Mesh(
      new THREE.CylinderGeometry(d / 2 - 1.8, (d / 2) * 0.72, h - 1.8, 32),
      innerBasinMat,
    );
    innerWell.scale.set((w - 3.6) / (d - 3.6), 1.0, 1.0);
    innerWell.position.set(0, 0.4, 0);
    group.add(innerWell);

    // 4. Soothing Crystal Spa Water Surface (Subtle translucent blue-tint reflection)
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transmission: 0.88,
      transparent: true,
      opacity: 0.65,
      roughness: 0.04,
      ior: 1.333,
      metalness: 0.05,
    });
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(d / 2 - 2.4, 32),
      waterMat,
    );
    water.rotation.x = -Math.PI / 2;
    water.scale.set((w - 4.8) / (d - 4.8), 1.0, 1.0);
    water.position.set(0, rimY - 3.2, 0);
    group.add(water);

    // 5. Chrome Pop-Up Center Drain & Overflow Plate
    const drain = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.3, 18),
      chromeMat,
    );
    drain.position.set(0, floorY + 1.2, 0);
    group.add(drain);

    const overflow = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.6, 0.3),
      chromeMat,
    );
    overflow.position.set(0, rimY - 4.5, -d / 2 + 2.2);
    group.add(overflow);

    // 6. CONTINUOUS, SEAMLESS ARCHITECTURAL FLOOR-MOUNTED TUB FILLER FAUCET
    const fillerX = -w / 2 - 4.5;
    const fillerZ = 0;

    // Floor Base Escutcheon Flange (Firmly mounted on floor)
    const floorFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.7, 1.2, 20),
      chromeMat,
    );
    floorFlange.position.set(fillerX, floorY + 0.6, fillerZ);
    floorFlange.castShadow = true;
    floorFlange.receiveShadow = true;
    group.add(floorFlange);

    // Continuous Vertical Standpipe Riser (From floor flange straight up to the valve body)
    const riserBottomY = floorY + 1.2;
    const valveCenterY = rimY + 8; // 8" above the tub rim (32" above floor)
    const riserHeight = valveCenterY - 1.8 - riserBottomY;
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, riserHeight, 18),
      chromeMat,
    );
    riser.position.set(fillerX, riserBottomY + riserHeight / 2, fillerZ);
    riser.castShadow = true;
    group.add(riser);

    // Mixer Valve Body / Diverter Block (Seamlessly connects standpipe to spout)
    const valveBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.6, 18),
      chromeMat,
    );
    valveBody.position.set(fillerX, valveCenterY, fillerZ);
    valveBody.castShadow = true;
    group.add(valveBody);

    // Single-Lever Control Handle
    const handleStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.4, 10),
      chromeMat,
    );
    handleStem.rotation.z = Math.PI / 2;
    handleStem.position.set(fillerX - 1.2, valveCenterY, fillerZ);
    group.add(handleStem);

    const handleLever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.22, 4.2, 10),
      chromeMat,
    );
    handleLever.position.set(fillerX - 1.9, valveCenterY + 1.2, fillerZ);
    handleLever.castShadow = true;
    group.add(handleLever);

    // Diverter Pin on Top of Valve
    const diverterPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 1.0, 10),
      chromeMat,
    );
    diverterPin.position.set(fillerX, valveCenterY + 2.1, fillerZ - 0.5);
    group.add(diverterPin);

    // Seamless Gooseneck Arch Spout (STARTS EXACTLY at the top of the valve body!)
    const spoutStartY = valveCenterY + 1.8;
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fillerX, spoutStartY, fillerZ),
      new THREE.Vector3(fillerX, spoutStartY + 5.5, fillerZ),
      new THREE.Vector3(fillerX + 2.5, spoutStartY + 8.5, fillerZ),
      new THREE.Vector3(fillerX + 7.5, spoutStartY + 7.2, fillerZ),
      new THREE.Vector3(fillerX + 10.5, spoutStartY + 3.8, fillerZ),
    ]);
    const archSpout = new THREE.Mesh(
      new THREE.TubeGeometry(spoutCurve, 24, 0.52, 12, false),
      chromeMat,
    );
    archSpout.castShadow = true;
    group.add(archSpout);

    // Aerator Nozzle at the tip of the spout
    const aerator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.8, 14),
      chromeMat,
    );
    aerator.position.set(fillerX + 10.5, spoutStartY + 3.4, fillerZ);
    group.add(aerator);

    // Hand Shower Bracket, Wand & Flexible Hose Loop
    const bracketArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 1.6, 10),
      chromeMat,
    );
    bracketArm.rotation.x = Math.PI / 2;
    bracketArm.position.set(fillerX, valveCenterY - 0.4, fillerZ + 1.2);
    group.add(bracketArm);

    const wandCradle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.5, 1.2, 12),
      chromeMat,
    );
    wandCradle.position.set(fillerX, valveCenterY - 0.4, fillerZ + 2.0);
    group.add(wandCradle);

    // Slim Modern Hand Shower Wand Resting in Cradle
    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.28, 7.5, 12),
      chromeMat,
    );
    wand.position.set(fillerX, valveCenterY + 2.2, fillerZ + 2.0);
    wand.rotation.x = 0.15;
    wand.castShadow = true;
    group.add(wand);

    // Flexible Shower Hose draping naturally from wand cradle down to bottom of valve body
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fillerX, valveCenterY - 1.0, fillerZ + 2.0),
      new THREE.Vector3(fillerX, valveCenterY - 6.5, fillerZ + 1.4),
      new THREE.Vector3(fillerX, valveCenterY - 4.2, fillerZ + 0.4),
      new THREE.Vector3(fillerX, valveCenterY - 1.8, fillerZ),
    ]);
    const hose = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 18, 0.22, 8, false),
      chromeMat,
    );
    group.add(hose);
  }
}

// Frameless or Black-Grid Architectural Glass Shower Enclosure
function buildShowerEnclosure(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  glassMat: THREE.Material,
  chromeMat: THREE.Material,
  porcelainMat: THREE.Material,
  isBlackGrid: boolean = false,
) {
  const hardwareMat = isBlackGrid
    ? new THREE.MeshStandardMaterial({
        color: 0x18181b,
        metalness: 0.85,
        roughness: 0.25,
      })
    : chromeMat;

  // 1. Low-profile white slate shower pan
  const pan = new THREE.Mesh(new THREE.BoxGeometry(w, 2.5, d), porcelainMat);
  pan.position.set(0, -h / 2 + 1.25, 0);
  pan.receiveShadow = true;
  group.add(pan);

  // Square stainless drain grate
  const grate = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 4), hardwareMat);
  grate.position.set(0, -h / 2 + 2.55, 0);
  group.add(grate);

  // 2. Tempered Glass Wall Panels (High Transparency)
  const glassPanelW = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, h - 3, d),
    glassMat,
  );
  glassPanelW.position.set(-w / 2 + 0.2, 1.5, 0);
  group.add(glassPanelW);

  // Front glass door (open a few inches)
  const doorWidth = w * 0.6;
  const glassDoor = new THREE.Mesh(
    new THREE.BoxGeometry(doorWidth, h - 3, 0.4),
    glassMat,
  );
  glassDoor.position.set(w / 2 - doorWidth / 2, 1.5, d / 2);
  group.add(glassDoor);

  const fixedW = w - doorWidth;
  const glassFixed = new THREE.Mesh(
    new THREE.BoxGeometry(fixedW, h - 3, 0.4),
    glassMat,
  );
  glassFixed.position.set(-w / 2 + fixedW / 2, 1.5, d / 2);
  group.add(glassFixed);

  // 3. Black Grid Architectural Mullions (American Crittall Walk-In Style)
  if (isBlackGrid) {
    const gridMat = hardwareMat;
    // Horizontal black grid bars
    for (let yStep = -h / 2 + 15; yStep < h / 2 - 5; yStep += 18) {
      const hBarFront = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.7, 0.6),
        gridMat,
      );
      hBarFront.position.set(0, yStep, d / 2 + 0.1);
      group.add(hBarFront);

      const hBarSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.7, d),
        gridMat,
      );
      hBarSide.position.set(-w / 2 + 0.1, yStep, 0);
      group.add(hBarSide);
    }
    // Vertical black grid bars
    [-w / 4, w / 4].forEach((vx) => {
      const vBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, h - 3, 0.6),
        gridMat,
      );
      vBar.position.set(vx, 1.5, d / 2 + 0.1);
      group.add(vBar);
    });
    const sideVBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, h - 3, 0.7),
      gridMat,
    );
    sideVBar.position.set(-w / 2 + 0.1, 1.5, 0);
    group.add(sideVBar);
  }

  // 4. Vertical Ladder Door Handle
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 20, 12),
    hardwareMat,
  );
  handle.position.set(w / 2 - doorWidth + 3, 0, d / 2 + 0.8);
  handle.castShadow = true;
  group.add(handle);

  // 5. Overhead Rainfall Shower Head & Arm
  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 14, 12),
    hardwareMat,
  );
  arm.rotation.z = Math.PI / 2;
  arm.position.set(-w / 4 + 7, h / 2 - 6, -d / 2 + 1);
  group.add(arm);

  const rainHead = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 5, 0.6, 24),
    hardwareMat,
  );
  rainHead.position.set(-w / 4 + 14, h / 2 - 8, -d / 2 + 1);
  rainHead.castShadow = true;
  group.add(rainHead);

  // Thermostatic control valve on wall
  const valve = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 0.8, 16),
    hardwareMat,
  );
  valve.position.set(-w / 4, -4, -d / 2 + 0.6);
  group.add(valve);
}

// Authentic American Artisan Decor Builders
function buildRunnerRug(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: any,
) {
  const rugMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.95,
    metalness: 0.05,
  });
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.9,
    metalness: 0.05,
  });
  const medallionMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.9,
    metalness: 0.05,
  });
  const fringeMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.95,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), rugMat);
  base.position.set(0, -h / 2 + 0.125, 0);
  base.receiveShadow = true;
  group.add(base);

  const borderThick = 2.5;
  const border = new THREE.Mesh(
    new THREE.BoxGeometry(w - 1, 0.28, d - 1),
    borderMat,
  );
  border.position.set(0, -h / 2 + 0.14, 0);
  group.add(border);

  const innerField = new THREE.Mesh(
    new THREE.BoxGeometry(w - borderThick * 2, 0.3, d - borderThick * 2),
    rugMat,
  );
  innerField.position.set(0, -h / 2 + 0.15, 0);
  group.add(innerField);

  const medCount = Math.max(2, Math.floor(w / 20));
  for (let i = 0; i < medCount; i++) {
    const medX = -w / 2 + (w / (medCount + 1)) * (i + 1);
    const med = new THREE.Mesh(new THREE.BoxGeometry(7, 0.32, 7), medallionMat);
    med.rotation.y = Math.PI / 4;
    med.position.set(medX, -h / 2 + 0.16, 0);
    group.add(med);
  }

  [-w / 2, w / 2].forEach((fx) => {
    const fringe = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.2, d),
      fringeMat,
    );
    fringe.position.set(fx + (fx < 0 ? -0.75 : 0.75), -h / 2 + 0.1, 0);
    group.add(fringe);
  });
}

function buildUtensilCrock(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: any,
) {
  const crockMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xa16207,
    roughness: 0.6,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.25,
  });
  const siliconeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.5,
  });

  const crockRadius = Math.min(w, d) / 2;
  const vessel = new THREE.Mesh(
    new THREE.CylinderGeometry(crockRadius, crockRadius * 0.9, h * 0.75, 24),
    crockMat,
  );
  vessel.position.set(0, -h / 2 + (h * 0.75) / 2, 0);
  vessel.castShadow = true;
  group.add(vessel);

  const utensilH = h * 0.85;
  const uY = -h / 2 + (h * 0.75) / 2 + 2;

  const s1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, utensilH, 10),
    woodMat,
  );
  s1.rotation.z = 0.2;
  s1.position.set(-1.2, uY + utensilH / 2, 0);
  group.add(s1);
  const s1Head = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), woodMat);
  s1Head.scale.set(1.2, 1.8, 0.5);
  s1Head.rotation.z = 0.2;
  s1Head.position.set(-1.2 - Math.sin(0.2) * (utensilH / 2), uY + utensilH, 0);
  group.add(s1Head);

  const s2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, utensilH * 0.95, 10),
    woodMat,
  );
  s2.rotation.z = -0.22;
  s2.position.set(1.4, uY + (utensilH * 0.95) / 2, 0.5);
  group.add(s2);
  const s2Blade = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 2.6, 0.3),
    siliconeMat,
  );
  s2Blade.rotation.z = -0.22;
  s2Blade.position.set(
    1.4 - Math.sin(-0.22) * ((utensilH * 0.95) / 2),
    uY + utensilH * 0.95,
    0.5,
  );
  group.add(s2Blade);

  const w1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, utensilH * 0.9, 10),
    steelMat,
  );
  w1.rotation.x = 0.2;
  w1.position.set(0, uY + (utensilH * 0.9) / 2, -1.2);
  group.add(w1);
  const wBall = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), steelMat);
  wBall.scale.set(1.0, 1.8, 1.0);
  wBall.rotation.x = 0.2;
  wBall.position.set(
    0,
    uY + utensilH * 0.9,
    -1.2 - Math.sin(0.2) * (utensilH * 0.45),
  );
  group.add(wBall);
}

function buildCanisterSet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj: any,
) {
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
  });
  const acaciaMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.6,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.25,
  });

  const sizes = [
    { scale: 1.0, x: -w * 0.32 },
    { scale: 0.82, x: 0 },
    { scale: 0.68, x: w * 0.32 },
  ];

  sizes.forEach(({ scale, x }) => {
    const cRadius = (w / 7.5) * scale;
    const cH = h * 0.75 * scale;
    const baseY = -h / 2 + cH / 2;

    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(cRadius, cRadius * 0.96, cH, 24),
      ceramicMat,
    );
    jar.position.set(x, baseY, 0);
    jar.castShadow = true;
    group.add(jar);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(cRadius + 0.2, cRadius + 0.2, 0.8 * scale, 24),
      acaciaMat,
    );
    lid.position.set(x, baseY + cH / 2 + 0.4 * scale, 0);
    lid.castShadow = true;
    group.add(lid);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.45 * scale, 12, 12),
      brassMat,
    );
    knob.position.set(x, baseY + cH / 2 + 0.8 * scale + 0.45 * scale, 0);
    group.add(knob);
  });
}

// Heated Towel Warmer Rack with Hung Towels
function buildTowelWarmer(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  chromeMat: THREE.Material,
  darkMetalMat: THREE.Material,
) {
  // Vertical side rails
  [-w / 2 + 1, w / 2 - 1].forEach((rx) => {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, h, 16),
      chromeMat,
    );
    rail.position.set(rx, 0, 0);
    rail.castShadow = true;
    group.add(rail);

    // Wall mounting standoffs
    [-h * 0.4, h * 0.4].forEach((sy) => {
      const standoff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 3, 12),
        chromeMat,
      );
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(rx, sy, -1.5);
      group.add(standoff);
    });
  });

  // 5 Horizontal warming rungs
  for (let r = 0; r < 5; r++) {
    const ry = -h * 0.38 + r * (h * 0.19);
    const rung = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, w - 2, 16),
      chromeMat,
    );
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, ry, 0);
    group.add(rung);
  }

  // Folded plush bath towel hanging over middle rung
  const towelMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.95,
  });
  const towel = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.65, h * 0.3, 1.6),
    towelMat,
  );
  towel.position.set(0, 0, 0.3);
  towel.castShadow = true;
  group.add(towel);
}

// Backlit LED Vanity Mirror
function buildLedMirror(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const depth = Math.max(1.8, d || 2.0);
  const borderLed = 1.6;

  // 1. Soft Warm Backlight Ambient Glow Halo behind the mirror on the wall
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xfff3db,
    transparent: true,
    opacity: 0.65,
  });
  const glowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 3.5, h + 3.5),
    glowMat,
  );
  glowPlane.position.set(0, 0, -depth / 2 - 0.1);
  group.add(glowPlane);

  // 2. Solid Rear Mounting Chassis (Brushed Anodized Aluminum)
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.8,
  });
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(w - 2, h - 2, depth - 0.4),
    chassisMat,
  );
  chassis.position.set(0, 0, 0);
  group.add(chassis);

  // 3. Frosted Perimeter LED Light Channel (Glowing Frosted Acrylic Border)
  const frostedLedMat = new THREE.MeshBasicMaterial({ color: 0xfffdeb });
  const ledFrame = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.4),
    frostedLedMat,
  );
  ledFrame.position.set(0, 0, depth / 2 - 0.3);
  group.add(ledFrame);

  // 4. Photorealistic Reflective Glass Mirror Face with Specular Sheen & Glare
  const mirrorTex = createMirrorGlassTexture("rect");
  const mirrorMat = new THREE.MeshPhysicalMaterial({
    map: mirrorTex,
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
  });
  const _oldLedMat = {
    map: mirrorTex,
    color: 0xffffff,
    metalness: 0.85,
    roughness: 0.08,
  };
  const mirror = new THREE.Mesh(
    new THREE.BoxGeometry(w - borderLed * 2, h - borderLed * 2, 0.4),
    mirrorMat,
  );
  mirror.position.set(0, 0, depth / 2 - 0.1);
  mirror.castShadow = true;
  group.add(mirror);

  // 5. Slim Polished Chrome / Matte Black Outer Edge Trim
  const trimColor = obj?.finishColor === "matte_black" ? 0x18181b : 0xc0c8d4;
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    metalness: 0.9,
    roughness: 0.15,
  });
  const trimTop = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.35, depth),
    trimMat,
  );
  trimTop.position.set(0, h / 2 - 0.175, 0);
  group.add(trimTop);
  const trimBot = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.35, depth),
    trimMat,
  );
  trimBot.position.set(0, -h / 2 + 0.175, 0);
  group.add(trimBot);
  const trimLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, h - 0.7, depth),
    trimMat,
  );
  trimLeft.position.set(-w / 2 + 0.175, 0, 0);
  group.add(trimLeft);
  const trimRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, h - 0.7, depth),
    trimMat,
  );
  trimRight.position.set(w / 2 - 0.175, 0, 0);
  group.add(trimRight);

  // Soft ambient point light pouring from mirror
  const mirrorLight = new THREE.PointLight(0xfff6eb, 0.75, 70);
  mirrorLight.position.set(0, 0, depth / 2 + 3);
  group.add(mirrorLight);
} /*
  group.add(mirrorLight);
  return;
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff3db });
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, h + 2), glowMat);
  glowPlane.position.set(0, 0, -0.2);
  group.add(glowPlane);

  // Frameless high-reflection mirror glass
  const mirrorMat = new THREE.MeshPhysicalMaterial({ map: mirrorTex, color: 0xffffff, roughness: 0.08, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.04, reflectivity: 0.95 }); const _oldLedMat = ({
    color: 0xffffff,
    metalness: 0.98,
    roughness: 0.04,
  });
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), mirrorMat);
  mirror.position.set(0, 0, 0.2);
  mirror.castShadow = true;
  group.add(mirror);

  // Soft ambient point light pouring from mirror back
  const mirrorLight = new THREE.PointLight(0xfff6eb, 0.6, 60);
  mirrorLight.position.set(0, 0, 2);
  group.add(mirrorLight);
}

// =====================================================================
*/ // BOTANICAL 3D HELPERS & GENERATORS (REALISTIC FLOWERS & PLANTS)
// =====================================================================

// Helper to create a curved, tapered sword blade for Snake Plant (Sansevieria)
function createSnakeBladeGeometry(
  leafH: number,
  maxW: number,
  arch: number,
  twist: number,
): THREE.BufferGeometry {
  const segsY = 14;
  const segsX = 4;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segsY; j++) {
    const v = j / segsY;
    const y = v * leafH;
    const zBend = Math.pow(v, 1.7) * arch;
    let wFactor = 0;
    if (v < 0.32) {
      wFactor = 0.25 + (v / 0.32) * 0.75;
    } else if (v < 0.72) {
      wFactor = 1.0 - ((v - 0.32) / 0.4) * 0.16;
    } else {
      wFactor =
        0.84 * Math.pow(Math.max(0, 1 - (v - 0.72) / 0.28), 1.25) + 0.02;
    }
    const curW = maxW * wFactor;
    const curTwist = Math.sin(v * Math.PI) * twist;
    const cosT = Math.cos(curTwist);
    const sinT = Math.sin(curTwist);

    for (let i = 0; i <= segsX; i++) {
      const u = (i / segsX) * 2 - 1;
      const localX = u * curW * 0.5;
      const localZ = -(1 - u * u) * (curW * 0.22) + zBend;

      const rx = localX * cosT - localZ * sinT;
      const rz = localX * sinT + localZ * cosT;

      vertices.push(rx, y, rz);
      uvs.push((u + 1) * 0.5, v);
    }
  }

  const stride = segsX + 1;
  for (let j = 0; j < segsY; j++) {
    for (let i = 0; i < segsX; i++) {
      const a = j * stride + i;
      const b = (j + 1) * stride + i;
      const c = (j + 1) * stride + (i + 1);
      const d = j * stride + (i + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper to create the thin gold margin border along the curved edges of Snake Plant blades
function createSnakeBladeEdgeGeometry(
  leafH: number,
  maxW: number,
  arch: number,
  twist: number,
  side: "left" | "right",
): THREE.BufferGeometry {
  const segsY = 14;
  const vertices: number[] = [];
  const indices: number[] = [];
  const edgeWidth = 0.26;

  for (let j = 0; j <= segsY; j++) {
    const v = j / segsY;
    const y = v * leafH;
    const zBend = Math.pow(v, 1.7) * arch;
    let wFactor = 0;
    if (v < 0.32) {
      wFactor = 0.25 + (v / 0.32) * 0.75;
    } else if (v < 0.72) {
      wFactor = 1.0 - ((v - 0.32) / 0.4) * 0.16;
    } else {
      wFactor =
        0.84 * Math.pow(Math.max(0, 1 - (v - 0.72) / 0.28), 1.25) + 0.02;
    }
    const curW = maxW * wFactor;
    const curTwist = Math.sin(v * Math.PI) * twist;
    const cosT = Math.cos(curTwist);
    const sinT = Math.sin(curTwist);

    const sign = side === "left" ? -1 : 1;
    const xOuter = sign * curW * 0.5;
    const zOuter = zBend;
    const rxOuter = xOuter * cosT - zOuter * sinT;
    const rzOuter = xOuter * sinT + zOuter * cosT;

    const inW = Math.max(0.01, curW * 0.5 - edgeWidth);
    const xInner = sign * inW;
    const uIn = inW / (curW * 0.5);
    const zInner = -(1 - uIn * uIn) * (curW * 0.22) + zBend;
    const rxInner = xInner * cosT - zInner * sinT;
    const rzInner = xInner * sinT + zInner * cosT;

    vertices.push(rxOuter, y, rzOuter);
    vertices.push(rxInner, y, rzInner);
  }

  for (let j = 0; j < segsY; j++) {
    const a = j * 2;
    const b = a + 1;
    const c = (j + 1) * 2 + 1;
    const d = (j + 1) * 2;
    indices.push(a, b, d);
    indices.push(b, c, d);
    indices.push(a, d, b);
    indices.push(b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper to create a curved, boat-cupped paddle leaf for Bird of Paradise (Strelitzia)
function createParadisePaddleLeafGeometry(
  leafL: number,
  leafW: number,
  droop: number,
): THREE.BufferGeometry {
  const segsY = 12;
  const segsX = 4;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segsY; j++) {
    const v = j / segsY;
    const y = v * leafL;
    const zDroop = -Math.pow(v, 1.8) * droop;

    let wFactor = 0;
    if (v < 0.45) {
      wFactor = 0.15 + (v / 0.45) * 0.85;
    } else {
      wFactor = Math.sin((1 - (v - 0.45) / 0.55) * Math.PI * 0.5);
    }
    const curW = leafW * Math.max(0.02, wFactor);

    for (let i = 0; i <= segsX; i++) {
      const u = (i / segsX) * 2 - 1;
      const localX = u * curW * 0.5;
      const vCup = Math.abs(u) * (curW * 0.16);
      const localZ = vCup + zDroop;

      vertices.push(localX, y, localZ);
      uvs.push((u + 1) * 0.5, v);
    }
  }

  const stride = segsX + 1;
  for (let j = 0; j < segsY; j++) {
    for (let i = 0; i < segsX; i++) {
      const a = j * stride + i;
      const b = (j + 1) * stride + i;
      const c = (j + 1) * stride + (i + 1);
      const d = j * stride + (i + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper to create iconic violin/fiddle shape for Fiddle Leaf Fig
function createFiddleLeafShape(w: number, l: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  shape.moveTo(0, 0);
  shape.bezierCurveTo(
    hw * 0.42,
    l * 0.14,
    hw * 0.32,
    l * 0.32,
    hw * 0.48,
    l * 0.48,
  );
  shape.bezierCurveTo(hw * 0.95, l * 0.62, hw, l * 0.82, hw * 0.52, l * 0.98);
  shape.bezierCurveTo(
    hw * 0.22,
    l * 1.02,
    -hw * 0.22,
    l * 1.02,
    -hw * 0.52,
    l * 0.98,
  );
  shape.bezierCurveTo(
    -hw,
    l * 0.82,
    -hw * 0.95,
    l * 0.62,
    -hw * 0.48,
    l * 0.48,
  );
  shape.bezierCurveTo(-hw * 0.32, l * 0.32, -hw * 0.42, l * 0.14, 0, 0);
  return shape;
}

// Helper to create iconic split heart shape for Monstera Deliciosa with smooth organic curves & fenestrations
function createMonsteraLeafShape(w: number, l: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w * 0.5;

  // Start at petiole attachment base
  shape.moveTo(0, 0);

  // Right side cordate base lobe
  shape.bezierCurveTo(
    hw * 0.45,
    l * 0.04,
    hw * 0.85,
    l * 0.14,
    hw * 0.9,
    l * 0.26,
  );
  // Notch 1 (smooth deep organic sinus)
  shape.bezierCurveTo(
    hw * 0.6,
    l * 0.3,
    hw * 0.42,
    l * 0.33,
    hw * 0.38,
    l * 0.35,
  );
  shape.bezierCurveTo(
    hw * 0.55,
    l * 0.38,
    hw * 0.82,
    l * 0.4,
    hw * 0.92,
    l * 0.48,
  );
  // Notch 2
  shape.bezierCurveTo(
    hw * 0.6,
    l * 0.53,
    hw * 0.42,
    l * 0.56,
    hw * 0.36,
    l * 0.6,
  );
  shape.bezierCurveTo(
    hw * 0.55,
    l * 0.65,
    hw * 0.74,
    l * 0.7,
    hw * 0.78,
    l * 0.78,
  );
  // Notch 3
  shape.bezierCurveTo(
    hw * 0.5,
    l * 0.82,
    hw * 0.36,
    l * 0.85,
    hw * 0.28,
    l * 0.88,
  );
  // Rounded leaf tip
  shape.bezierCurveTo(hw * 0.38, l * 0.94, hw * 0.18, l * 0.99, 0, l);

  // Left side (symmetric with natural flow)
  shape.bezierCurveTo(
    -hw * 0.18,
    l * 0.99,
    -hw * 0.38,
    l * 0.94,
    -hw * 0.28,
    l * 0.88,
  );
  shape.bezierCurveTo(
    -hw * 0.36,
    l * 0.85,
    -hw * 0.5,
    l * 0.82,
    -hw * 0.78,
    l * 0.78,
  );
  shape.bezierCurveTo(
    -hw * 0.74,
    l * 0.7,
    -hw * 0.55,
    l * 0.65,
    -hw * 0.36,
    l * 0.6,
  );
  shape.bezierCurveTo(
    -hw * 0.42,
    l * 0.56,
    -hw * 0.6,
    l * 0.53,
    -hw * 0.92,
    l * 0.48,
  );
  shape.bezierCurveTo(
    -hw * 0.82,
    l * 0.4,
    -hw * 0.55,
    l * 0.38,
    -hw * 0.38,
    l * 0.35,
  );
  shape.bezierCurveTo(
    -hw * 0.42,
    l * 0.33,
    -hw * 0.6,
    l * 0.3,
    -hw * 0.9,
    l * 0.26,
  );
  shape.bezierCurveTo(-hw * 0.85, l * 0.14, -hw * 0.45, l * 0.04, 0, 0);

  // Internal oval fenestrations along the central vein
  try {
    const h1 = new THREE.Path();
    h1.absellipse(
      hw * 0.16,
      l * 0.44,
      hw * 0.05,
      l * 0.08,
      0,
      Math.PI * 2,
      true,
      0.25,
    );
    shape.holes.push(h1);

    const h2 = new THREE.Path();
    h2.absellipse(
      -hw * 0.16,
      l * 0.46,
      hw * 0.05,
      l * 0.08,
      0,
      Math.PI * 2,
      true,
      -0.25,
    );
    shape.holes.push(h2);

    const h3 = new THREE.Path();
    h3.absellipse(
      hw * 0.14,
      l * 0.66,
      hw * 0.04,
      l * 0.06,
      0,
      Math.PI * 2,
      true,
      0.18,
    );
    shape.holes.push(h3);

    const h4 = new THREE.Path();
    h4.absellipse(
      -hw * 0.14,
      l * 0.68,
      hw * 0.04,
      l * 0.06,
      0,
      Math.PI * 2,
      true,
      -0.18,
    );
    shape.holes.push(h4);
  } catch (_) {}

  return shape;
}

// Helper to create a multi-layered garden rose / peony flower head
function createBotanicalRoseBloom(
  colorHex: number,
  scaleSize: number = 1.0,
): THREE.Group {
  const bloomGroup = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.52,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.65,
  });
  const sepalMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.6,
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.7 * scaleSize, 12, 12),
    coreMat,
  );
  core.scale.set(1.0, 0.75, 1.0);
  bloomGroup.add(core);

  for (let p = 0; p < 5; p++) {
    const angle = (p * Math.PI * 2) / 5 + 0.2;
    const petal = new THREE.Mesh(
      new THREE.SphereGeometry(
        1.2 * scaleSize,
        8,
        8,
        0,
        Math.PI,
        0,
        Math.PI * 0.75,
      ),
      petalMat,
    );
    petal.scale.set(0.9, 1.2, 0.45);
    petal.position.set(
      Math.cos(angle) * (0.5 * scaleSize),
      0.3 * scaleSize,
      Math.sin(angle) * (0.5 * scaleSize),
    );
    petal.rotation.y = angle + Math.PI / 2;
    petal.rotation.x = 0.55;
    petal.castShadow = true;
    bloomGroup.add(petal);
  }

  for (let p = 0; p < 7; p++) {
    const angle = (p * Math.PI * 2) / 7 + 0.45;
    const petal = new THREE.Mesh(
      new THREE.SphereGeometry(
        1.8 * scaleSize,
        8,
        8,
        0,
        Math.PI,
        0,
        Math.PI * 0.75,
      ),
      petalMat,
    );
    petal.scale.set(1.1, 1.2, 0.45);
    petal.position.set(
      Math.cos(angle) * (1.1 * scaleSize),
      0.2 * scaleSize,
      Math.sin(angle) * (1.1 * scaleSize),
    );
    petal.rotation.y = angle + Math.PI / 2;
    petal.rotation.x = 0.42;
    petal.castShadow = true;
    bloomGroup.add(petal);
  }

  for (let p = 0; p < 9; p++) {
    const angle = (p * Math.PI * 2) / 9 + 0.15;
    const petal = new THREE.Mesh(
      new THREE.SphereGeometry(
        2.3 * scaleSize,
        8,
        8,
        0,
        Math.PI,
        0,
        Math.PI * 0.7,
      ),
      petalMat,
    );
    petal.scale.set(1.3, 1.1, 0.45);
    petal.position.set(
      Math.cos(angle) * (1.8 * scaleSize),
      -0.1 * scaleSize,
      Math.sin(angle) * (1.8 * scaleSize),
    );
    petal.rotation.y = angle + Math.PI / 2;
    petal.rotation.x = 0.28;
    petal.castShadow = true;
    bloomGroup.add(petal);
  }

  for (let s = 0; s < 5; s++) {
    const angle = (s * Math.PI * 2) / 5;
    const sepal = new THREE.Mesh(
      new THREE.ConeGeometry(0.5 * scaleSize, 1.8 * scaleSize, 4),
      sepalMat,
    );
    sepal.position.set(
      Math.cos(angle) * (1.4 * scaleSize),
      -0.6 * scaleSize,
      Math.sin(angle) * (1.4 * scaleSize),
    );
    sepal.rotation.z = Math.cos(angle) * 0.9;
    sepal.rotation.x = Math.sin(angle) * 0.9;
    bloomGroup.add(sepal);
  }

  return bloomGroup;
}

// Helper to create branching silver-dollar eucalyptus sprigs
function createEucalyptusSprig(
  stemLen: number,
  stemMat: THREE.Material,
  leafMat: THREE.Material,
): THREE.Group {
  const sprig = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, stemLen, 8),
    stemMat,
  );
  stem.position.set(0, stemLen / 2, 0);
  sprig.add(stem);

  const numPairs = 5;
  for (let p = 0; p < numPairs; p++) {
    const frac = 0.35 + (p / numPairs) * 0.65;
    const ly = stemLen * frac;
    const pAngle = p * 1.5;
    [-1, 1].forEach((sign) => {
      const leaf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 0.08, 12),
        leafMat,
      );
      leaf.scale.set(1.0, 1.0, 0.85);
      leaf.position.set(
        Math.cos(pAngle) * (sign * 1.1),
        ly,
        Math.sin(pAngle) * (sign * 1.1),
      );
      leaf.rotation.x = 0.35;
      leaf.rotation.z = sign * 0.45;
      leaf.castShadow = true;
      sprig.add(leaf);
    });
  }
  return sprig;
}

// Helper to build organic multi-tuft foliage cloud for bonsai
function createBonsaiCloud(
  padW: number,
  padD: number,
  padH: number,
): THREE.Group {
  const cloud = new THREE.Group();
  const needlesA = new THREE.MeshStandardMaterial({
    color: 0x14422b,
    roughness: 0.55,
    metalness: 0.02,
  });
  const needlesB = new THREE.MeshStandardMaterial({
    color: 0x1e5338,
    roughness: 0.5,
    metalness: 0.02,
  });
  const needlesC = new THREE.MeshStandardMaterial({
    color: 0x2d6a4f,
    roughness: 0.48,
    metalness: 0.03,
  });

  const tufts = [
    {
      x: 0,
      y: 0.2,
      z: 0,
      rx: padW * 0.45,
      ry: padH * 0.45,
      rz: padD * 0.45,
      mat: needlesA,
    },
    {
      x: padW * 0.28,
      y: 0.05,
      z: padD * 0.12,
      rx: padW * 0.35,
      ry: padH * 0.38,
      rz: padD * 0.35,
      mat: needlesB,
    },
    {
      x: -padW * 0.26,
      y: 0.08,
      z: -padD * 0.1,
      rx: padW * 0.38,
      ry: padH * 0.4,
      rz: padD * 0.36,
      mat: needlesC,
    },
    {
      x: padW * 0.12,
      y: 0.15,
      z: -padD * 0.25,
      rx: padW * 0.32,
      ry: padH * 0.36,
      rz: padD * 0.32,
      mat: needlesA,
    },
    {
      x: -padW * 0.15,
      y: 0.12,
      z: padD * 0.24,
      rx: padW * 0.34,
      ry: padH * 0.38,
      rz: padD * 0.34,
      mat: needlesB,
    },
    {
      x: padW * 0.35,
      y: -0.1,
      z: -padD * 0.15,
      rx: padW * 0.26,
      ry: padH * 0.3,
      rz: padD * 0.26,
      mat: needlesC,
    },
    {
      x: -padW * 0.32,
      y: -0.08,
      z: padD * 0.18,
      rx: padW * 0.28,
      ry: padH * 0.32,
      rz: padD * 0.28,
      mat: needlesA,
    },
    {
      x: 0,
      y: padH * 0.32,
      z: 0,
      rx: padW * 0.3,
      ry: padH * 0.32,
      rz: padD * 0.3,
      mat: needlesB,
    },
  ];

  tufts.forEach((t) => {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), t.mat);
    tuft.scale.set(t.rx, t.ry, t.rz);
    tuft.position.set(t.x, t.y, t.z);
    tuft.castShadow = true;
    cloud.add(tuft);
  });
  return cloud;
}

// Japanese Juniper / Pine Bonsai Tree with ceramic dish, moss cushions, stones, and Nebari roots
function buildBonsaiTree(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const dishMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.82,
  });
  const mossMatA = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.95,
  });
  const mossMatB = new THREE.MeshStandardMaterial({
    color: 0x4d7c0f,
    roughness: 0.92,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3e2723,
    roughness: 0.85,
  });

  const dishH = 2.4;
  const footH = 0.5;
  const dishY = -h / 2 + footH + dishH / 2;

  const feetCoords = [
    [-w * 0.32, -d * 0.22],
    [w * 0.32, -d * 0.22],
    [-w * 0.32, d * 0.22],
    [w * 0.32, d * 0.22],
  ];
  feetCoords.forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, footH, 1.2),
      dishMat,
    );
    foot.position.set(fx, -h / 2 + footH / 2, fz);
    group.add(foot);
  });

  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(w * 0.42, w * 0.38, dishH, 32),
    dishMat,
  );
  dish.scale.set(1.0, 1.0, 0.72);
  dish.position.set(0, dishY, 0);
  dish.castShadow = true;
  group.add(dish);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(w * 0.42, 0.32, 10, 32),
    dishMat,
  );
  rim.scale.set(1.0, 0.72, 1.0);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, -h / 2 + footH + dishH, 0);
  group.add(rim);

  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.95,
  });
  const soil = new THREE.Mesh(new THREE.CircleGeometry(w * 0.4, 24), soilMat);
  soil.scale.set(1.0, 0.7, 1.0);
  soil.rotation.x = -Math.PI / 2;
  soil.position.set(0, -h / 2 + footH + dishH - 0.2, 0);
  group.add(soil);

  const mossCushions = [
    { x: -w * 0.12, z: w * 0.04, r: w * 0.22, sy: 0.22, mat: mossMatA },
    { x: w * 0.14, z: -w * 0.06, r: w * 0.18, sy: 0.2, mat: mossMatB },
    { x: 0, z: w * 0.12, r: w * 0.16, sy: 0.18, mat: mossMatA },
    { x: -w * 0.22, z: -w * 0.08, r: w * 0.14, sy: 0.16, mat: mossMatB },
  ];
  mossCushions.forEach((m) => {
    const moss = new THREE.Mesh(new THREE.SphereGeometry(m.r, 16, 12), m.mat);
    moss.scale.set(1.0, m.sy, 0.75);
    moss.position.set(m.x, -h / 2 + footH + dishH + 0.2, m.z);
    group.add(moss);
  });

  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5), stoneMat);
  r1.scale.set(1.3, 0.7, 1.0);
  r1.position.set(-w * 0.22, -h / 2 + footH + dishH + 0.7, w * 0.06);
  r1.castShadow = true;
  group.add(r1);

  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0), stoneMat);
  r2.scale.set(1.1, 0.6, 0.9);
  r2.position.set(w * 0.2, -h / 2 + footH + dishH + 0.5, -w * 0.06);
  group.add(r2);

  const rootY = -h / 2 + footH + dishH;
  [
    [
      new THREE.Vector3(-w * 0.04, rootY + 1.2, 0),
      new THREE.Vector3(-w * 0.12, rootY + 0.4, w * 0.08),
      new THREE.Vector3(-w * 0.18, rootY, w * 0.12),
    ],
    [
      new THREE.Vector3(-w * 0.02, rootY + 1.2, 0),
      new THREE.Vector3(w * 0.06, rootY + 0.3, w * 0.06),
      new THREE.Vector3(w * 0.12, rootY, w * 0.08),
    ],
    [
      new THREE.Vector3(-w * 0.04, rootY + 1.2, 0),
      new THREE.Vector3(-w * 0.08, rootY + 0.3, -w * 0.08),
      new THREE.Vector3(-w * 0.14, rootY, -w * 0.12),
    ],
  ].forEach((pts) => {
    const rCurve = new THREE.CatmullRomCurve3(pts);
    const rMesh = new THREE.Mesh(
      new THREE.TubeGeometry(rCurve, 8, 0.45, 6, false),
      darkWoodMat,
    );
    group.add(rMesh);
  });

  const trunkBaseY = rootY + 0.8;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-w * 0.04, trunkBaseY, 0),
    new THREE.Vector3(w * 0.06, trunkBaseY + h * 0.25, w * 0.04),
    new THREE.Vector3(-w * 0.05, trunkBaseY + h * 0.48, -w * 0.03),
    new THREE.Vector3(w * 0.03, trunkBaseY + h * 0.68, w * 0.02),
    new THREE.Vector3(0, trunkBaseY + h * 0.82, 0),
  ]);
  const trunk = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, 24, 1.15, 10, false),
    darkWoodMat,
  );
  trunk.castShadow = true;
  group.add(trunk);

  const cloudLevels = [
    {
      start: new THREE.Vector3(-w * 0.02, trunkBaseY + h * 0.28, 0),
      mid: new THREE.Vector3(-w * 0.14, trunkBaseY + h * 0.34, w * 0.08),
      end: new THREE.Vector3(-w * 0.25, trunkBaseY + h * 0.38, w * 0.1),
      pw: 4.8,
      pd: 3.4,
      ph: 1.4,
    },
    {
      start: new THREE.Vector3(w * 0.02, trunkBaseY + h * 0.46, 0),
      mid: new THREE.Vector3(w * 0.14, trunkBaseY + h * 0.52, -w * 0.06),
      end: new THREE.Vector3(w * 0.24, trunkBaseY + h * 0.56, -w * 0.08),
      pw: 4.5,
      pd: 3.2,
      ph: 1.3,
    },
    {
      start: new THREE.Vector3(-w * 0.03, trunkBaseY + h * 0.62, 0),
      mid: new THREE.Vector3(-w * 0.1, trunkBaseY + h * 0.67, -w * 0.06),
      end: new THREE.Vector3(-w * 0.16, trunkBaseY + h * 0.7, -w * 0.08),
      pw: 3.8,
      pd: 2.8,
      ph: 1.2,
    },
    {
      start: new THREE.Vector3(0, trunkBaseY + h * 0.78, 0),
      mid: new THREE.Vector3(w * 0.01, trunkBaseY + h * 0.82, 0),
      end: new THREE.Vector3(0, trunkBaseY + h * 0.86, 0),
      pw: 4.4,
      pd: 3.6,
      ph: 1.5,
    },
  ];

  cloudLevels.forEach((lvl) => {
    const bCurve = new THREE.CatmullRomCurve3([lvl.start, lvl.mid, lvl.end]);
    const bMesh = new THREE.Mesh(
      new THREE.TubeGeometry(bCurve, 10, 0.48, 6, false),
      darkWoodMat,
    );
    group.add(bMesh);

    const cloud = createBonsaiCloud(lvl.pw, lvl.pd, lvl.ph);
    cloud.position.copy(lvl.end);
    group.add(cloud);
  });
}

// Large Potted Floor Plant (Fiddle Leaf Fig / Monstera / Snake Plant)
function buildPottedPlant(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  /*
  const cid = (obj?.catalogId || "").toLowerCase();
  */ const isBonsai = (obj?.catalogId || "").toLowerCase().includes("bonsai");
  if (isBonsai) {
    buildBonsaiTree(group, w, h, d, obj);
    return;
  }
  const potColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0xf1f5f9);
  const potMat = new THREE.MeshStandardMaterial({
    color: potColor,
    roughness: 0.35,
    metalness: 0.04,
  });
  const potH = h * 0.32;

  // 1. Authentic American Mid-Century Solid Walnut Plant Stand
  const standH = potH * 0.72;
  const standR = w * 0.36;
  const legR = 0.85;
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21, // warm American walnut
    roughness: 0.65,
    metalness: 0.05,
  });

  // 4 Walnut Vertical Dowel Legs
  const legAngles = [
    Math.PI / 4,
    (3 * Math.PI) / 4,
    (5 * Math.PI) / 4,
    (7 * Math.PI) / 4,
  ];
  legAngles.forEach((ang) => {
    const lx = Math.cos(ang) * (standR + 0.8);
    const lz = Math.sin(ang) * (standR + 0.8);
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(legR, legR * 0.88, standH + 3.0, 16),
      walnutMat,
    );
    leg.position.set(lx, -h / 2 + (standH + 3.0) / 2, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  // Cross Stretchers Cradling Pot
  const crossStretcher1 = new THREE.Mesh(
    new THREE.BoxGeometry((standR + 0.8) * 2, 1.4, 1.2),
    walnutMat,
  );
  crossStretcher1.position.set(0, -h / 2 + standH * 0.45, 0);
  crossStretcher1.castShadow = true;
  group.add(crossStretcher1);

  const crossStretcher2 = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.4, (standR + 0.8) * 2),
    walnutMat,
  );
  crossStretcher2.position.set(0, -h / 2 + standH * 0.45, 0);
  crossStretcher2.castShadow = true;
  group.add(crossStretcher2);

  // 2. Contemporary Architectural Ceramic Cylinder Planter
  const potBottomY = -h / 2 + standH * 0.45 + 0.7;
  const potY = potBottomY + potH / 2;
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(standR, standR * 0.92, potH, 32),
    potMat,
  );
  pot.position.set(0, potY, 0);
  pot.castShadow = true;
  group.add(pot);

  // Rolled Top Rim Lip
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(standR, 0.6, 12, 32),
    potMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, potBottomY + potH, 0);
  rim.castShadow = true;
  group.add(rim);

  // Dark Potting Soil Surface
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x2b1810,
    roughness: 0.95,
  });
  const potTopY = potBottomY + potH;
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(standR - 0.5, 32),
    soilMat,
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.set(0, potTopY - 0.35, 0);
  group.add(soil);

  // Decorative Smooth River Stones / Pebble Mulch Ring
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.7,
  });
  for (let s = 0; s < 12; s++) {
    const sAng = (s * Math.PI * 2) / 12 + 0.15;
    const sDist = standR * (0.65 + (s % 3) * 0.08);
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.9, 1),
      stoneMat,
    );
    stone.scale.set(1.2, 0.5, 0.9);
    stone.position.set(
      Math.cos(sAng) * sDist,
      potTopY - 0.15,
      Math.sin(sAng) * sDist,
    );
    group.add(stone);
  }

  const cid = (obj?.catalogId || "").toLowerCase();
  const isSnake = cid.includes("snake");
  const isMonstera = cid.includes("monstera");
  const isParadise = cid.includes("paradise") || cid.includes("bop");

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4a3319,
    roughness: 0.75,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.42,
    metalness: 0.04,
  });
  const forestMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.38,
    metalness: 0.05,
  });

  if (false && "old_bonsai") {
    const dishMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.82,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x3f6212,
      roughness: 0.95,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
    });
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.44, w * 0.4, 2.2, 32),
      dishMat,
    );
    dish.scale.set(1.0, 1.0, 0.72);
    dish.position.set(0, -h / 2 + 1.1, 0);
    group.add(dish);

    const moss = new THREE.Mesh(
      new THREE.SphereGeometry(w * 0.38, 24, 16),
      mossMat,
    );
    moss.scale.set(1.0, 0.18, 0.7);
    moss.position.set(0, -h / 2 + 2.2, 0);
    group.add(moss);

    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4), stoneMat);
    r1.scale.set(1.2, 0.8, 1.0);
    r1.position.set(-w * 0.22, -h / 2 + 2.6, w * 0.05);
    group.add(r1);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w * 0.08, -h / 2 + 2.0, 0),
      new THREE.Vector3(-w * 0.02, -h / 2 + 5.5, w * 0.05),
      new THREE.Vector3(w * 0.08, -h / 2 + 8.5, -w * 0.04),
      new THREE.Vector3(-w * 0.04, -h / 2 + 11.5, w * 0.02),
      new THREE.Vector3(w * 0.02, -h / 2 + 14.0, 0),
    ]);
    const trunk = new THREE.Mesh(
      new THREE.TubeGeometry(trunkCurve, 24, 1.1, 10, false),
      darkWoodMat,
    );
    trunk.castShadow = true;
    group.add(trunk);

    [
      { x: -w * 0.18, y: -h / 2 + 8.5, z: w * 0.1, rx: 3.8, rz: 2.6 },
      { x: w * 0.2, y: -h / 2 + 10.5, z: -w * 0.08, rx: 4.2, rz: 3.0 },
      { x: -w * 0.12, y: -h / 2 + 13.0, z: w * 0.05, rx: 3.5, rz: 2.5 },
      { x: w * 0.04, y: -h / 2 + 15.0, z: 0, rx: 4.6, rz: 3.4 },
    ].forEach((p) => {
      const pad = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 16, 12),
        forestMat,
      );
      pad.scale.set(p.rx, 0.9, p.rz);
      pad.position.set(p.x, p.y, p.z);
      pad.castShadow = true;
      group.add(pad);
    });
    return;
  }

  if (isSnake) {
    const goldMarginMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const leafMatDark = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.34,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const leafMatMid = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.36,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const bladeMaxH = Math.max(16, h - (potTopY - -h / 2)) * 1.05;

    // 24 architectural sword blades in 4 concentric tiers for rich full rosette
    const leafConfigs = [
      // Tier 1: Apex center (4 tall, proud blades)
      {
        r: w * 0.38 * 0.15,
        hFrac: 1.0,
        arch: 0.7,
        twist: 0.1,
        w: 2.7,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.18,
        hFrac: 0.96,
        arch: 0.9,
        twist: -0.12,
        w: 2.6,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.16,
        hFrac: 1.02,
        arch: 0.8,
        twist: 0.11,
        w: 2.8,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.19,
        hFrac: 0.94,
        arch: 1.0,
        twist: -0.14,
        w: 2.5,
        mat: leafMatMid,
      },
      // Tier 2: Inner ring (6 tall graceful blades)
      {
        r: w * 0.38 * 0.38,
        hFrac: 0.88,
        arch: 1.6,
        twist: 0.18,
        w: 2.8,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.42,
        hFrac: 0.84,
        arch: 1.9,
        twist: -0.16,
        w: 2.7,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.36,
        hFrac: 0.91,
        arch: 1.5,
        twist: 0.15,
        w: 2.9,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.4,
        hFrac: 0.86,
        arch: 1.8,
        twist: -0.19,
        w: 2.8,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.39,
        hFrac: 0.89,
        arch: 1.7,
        twist: 0.17,
        w: 2.7,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.41,
        hFrac: 0.82,
        arch: 2.0,
        twist: -0.18,
        w: 2.6,
        mat: leafMatDark,
      },
      // Tier 3: Middle ring (7 medium fanning blades)
      {
        r: w * 0.38 * 0.6,
        hFrac: 0.78,
        arch: 2.6,
        twist: 0.24,
        w: 2.9,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.64,
        hFrac: 0.72,
        arch: 2.9,
        twist: -0.22,
        w: 2.8,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.58,
        hFrac: 0.8,
        arch: 2.4,
        twist: 0.2,
        w: 3.0,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.62,
        hFrac: 0.75,
        arch: 2.7,
        twist: -0.25,
        w: 2.9,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.6,
        hFrac: 0.77,
        arch: 2.5,
        twist: 0.22,
        w: 2.8,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.63,
        hFrac: 0.71,
        arch: 3.0,
        twist: -0.24,
        w: 2.7,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.59,
        hFrac: 0.79,
        arch: 2.5,
        twist: 0.21,
        w: 2.9,
        mat: leafMatMid,
      },
      // Tier 4: Outer ring (7 perimeter blades arching toward rim)
      {
        r: w * 0.38 * 0.78,
        hFrac: 0.65,
        arch: 3.8,
        twist: 0.32,
        w: 3.0,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.82,
        hFrac: 0.58,
        arch: 4.3,
        twist: -0.34,
        w: 2.9,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.76,
        hFrac: 0.67,
        arch: 3.6,
        twist: 0.29,
        w: 3.1,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.8,
        hFrac: 0.62,
        arch: 4.0,
        twist: -0.31,
        w: 3.0,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.75,
        hFrac: 0.66,
        arch: 3.7,
        twist: 0.28,
        w: 2.9,
        mat: leafMatDark,
      },
      {
        r: w * 0.38 * 0.81,
        hFrac: 0.57,
        arch: 4.4,
        twist: -0.35,
        w: 2.8,
        mat: leafMatMid,
      },
      {
        r: w * 0.38 * 0.78,
        hFrac: 0.63,
        arch: 3.9,
        twist: 0.3,
        w: 3.0,
        mat: leafMatDark,
      },
    ];
    const _oldDummyConfigs = null; /*
    const leafConfigs = [
      // Inner tier (4 tall, upright center leaves)
      { r: (w * 0.38) * 0.20, hFrac: 0.98, arch: 0.9, twist: 0.12, w: 2.4, mat: leafMatDark },
      { r: (w * 0.38) * 0.22, hFrac: 0.92, arch: 1.1, twist: -0.14, w: 2.3, mat: leafMatMid },
      { r: (w * 0.38) * 0.20, hFrac: 0.95, arch: 0.8, twist: 0.10, w: 2.4, mat: leafMatDark },
      { r: (w * 0.38) * 0.24, hFrac: 0.89, arch: 1.2, twist: -0.12, w: 2.2, mat: leafMatMid },
      // Middle tier (6 medium arched leaves)
      { r: (w * 0.38) * 0.48, hFrac: 0.82, arch: 2.2, twist: 0.22, w: 2.5, mat: leafMatMid },
      { r: (w * 0.38) * 0.52, hFrac: 0.76, arch: 2.5, twist: -0.20, w: 2.4, mat: leafMatDark },
      { r: (w * 0.38) * 0.46, hFrac: 0.85, arch: 2.0, twist: 0.18, w: 2.6, mat: leafMatMid },
      { r: (w * 0.38) * 0.50, hFrac: 0.78, arch: 2.4, twist: -0.24, w: 2.5, mat: leafMatDark },
      { r: (w * 0.38) * 0.48, hFrac: 0.80, arch: 2.3, twist: 0.20, w: 2.4, mat: leafMatMid },
      { r: (w * 0.38) * 0.52, hFrac: 0.74, arch: 2.6, twist: -0.22, w: 2.3, mat: leafMatDark },
      // Outer tier (6 lower fanning leaves)
      { r: (w * 0.38) * 0.70, hFrac: 0.65, arch: 3.6, twist: 0.30, w: 2.5, mat: leafMatDark },
      { r: (w * 0.38) * 0.74, hFrac: 0.58, arch: 4.2, twist: -0.32, w: 2.4, mat: leafMatMid },
      { r: (w * 0.38) * 0.68, hFrac: 0.68, arch: 3.4, twist: 0.28, w: 2.6, mat: leafMatDark },
      { r: (w * 0.38) * 0.72, hFrac: 0.62, arch: 3.9, twist: -0.30, w: 2.5, mat: leafMatMid },
      { r: (w * 0.38) * 0.67, hFrac: 0.66, arch: 3.5, twist: 0.26, w: 2.4, mat: leafMatDark },
      { r: (w * 0.38) * 0.74, hFrac: 0.56, arch: 4.4, twist: -0.34, w: 2.3, mat: leafMatMid },
    ];

    */
    leafConfigs.forEach((cfg, idx) => {
      const angle =
        (idx * Math.PI * 2) / leafConfigs.length +
        (idx % 2 === 0 ? 0.15 : -0.15);
      const leafH = bladeMaxH * cfg.hFrac;
      const lx = Math.cos(angle) * cfg.r;
      const lz = Math.sin(angle) * cfg.r;
      const ly = potTopY;

      const bladeGroup = new THREE.Group();
      bladeGroup.position.set(lx, ly, lz);
      bladeGroup.rotation.y = angle;

      const bladeGeo = createSnakeBladeGeometry(
        leafH,
        cfg.w,
        cfg.arch,
        cfg.twist,
      );
      const bladeMesh = new THREE.Mesh(bladeGeo, cfg.mat);
      bladeMesh.castShadow = true;
      bladeGroup.add(bladeMesh);

      const edgeLGeo = createSnakeBladeEdgeGeometry(
        leafH,
        cfg.w,
        cfg.arch,
        cfg.twist,
        "left",
      );
      const edgeL = new THREE.Mesh(edgeLGeo, goldMarginMat);
      bladeGroup.add(edgeL);

      const edgeRGeo = createSnakeBladeEdgeGeometry(
        leafH,
        cfg.w,
        cfg.arch,
        cfg.twist,
        "right",
      );
      const edgeR = new THREE.Mesh(edgeRGeo, goldMarginMat);
      bladeGroup.add(edgeR);

      group.add(bladeGroup);
    });
    return;
  }

  if (isParadise) {
    const petioleMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.45,
    });
    const paddleMatA = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.32,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const paddleMatB = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.3,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.4,
    });
    const spatheMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
    });
    const orangeCrestMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const blueTongueMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    const numStalks = 8;
    const maxAvailableH = h - potH;
    const potTopY = -h / 2 + potH;

    for (let i = 0; i < numStalks; i++) {
      const angle = (i * Math.PI * 2) / numStalks + (i % 2 === 0 ? 0.2 : -0.15);
      const stalkH = maxAvailableH * (0.62 + (i / numStalks) * 0.38);
      const archDist = w * (0.24 + (i % 3) * 0.08);

      const stalkGroup = new THREE.Group();
      stalkGroup.position.set(0, potTopY, 0);

      // Arching 3D petiole tube from pot to leaf attachment
      const p0 = new THREE.Vector3(
        Math.cos(angle) * (w * 0.06),
        0,
        Math.sin(angle) * (w * 0.06),
      );
      const p1 = new THREE.Vector3(
        Math.cos(angle) * (archDist * 0.35),
        stalkH * 0.42,
        Math.sin(angle) * (archDist * 0.35),
      );
      const p2 = new THREE.Vector3(
        Math.cos(angle) * (archDist * 0.78),
        stalkH * 0.82,
        Math.sin(angle) * (archDist * 0.78),
      );
      const p3 = new THREE.Vector3(
        Math.cos(angle) * archDist,
        stalkH,
        Math.sin(angle) * archDist,
      );

      const petioleCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      const petioleGeom = new THREE.TubeGeometry(
        petioleCurve,
        16,
        0.32,
        8,
        false,
      );
      const petioleMesh = new THREE.Mesh(petioleGeom, petioleMat);
      petioleMesh.castShadow = true;
      stalkGroup.add(petioleMesh);

      // Large boat-shaped paddle leaf at petiole apex
      const leafL = stalkH * 0.52;
      const leafW = w * 0.42;
      const droop = leafL * 0.28;

      const leafGroup = new THREE.Group();
      leafGroup.position.copy(p3);
      leafGroup.rotation.y = angle;
      leafGroup.rotation.x = 0.38;
      leafGroup.rotation.z = i % 2 === 0 ? 0.12 : -0.12;

      // Central leaf spine / midrib
      const midrib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.24, leafL, 8),
        spineMat,
      );
      midrib.position.set(0, leafL / 2, 0);
      leafGroup.add(midrib);

      // Curving paddle blade with natural cupping
      const leafGeo = createParadisePaddleLeafGeometry(leafL, leafW, droop);
      const leafMesh = new THREE.Mesh(
        leafGeo,
        i % 2 === 0 ? paddleMatA : paddleMatB,
      );
      leafMesh.castShadow = true;
      leafGroup.add(leafMesh);

      stalkGroup.add(leafGroup);
      group.add(stalkGroup);
    }

    // Iconic Strelitzia Crane Bloom in center
    const flowerGroup = new THREE.Group();
    flowerGroup.position.set(
      w * 0.05,
      potTopY + maxAvailableH * 0.55,
      -w * 0.05,
    );

    const fStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.35, maxAvailableH * 0.55, 8),
      petioleMat,
    );
    fStem.position.set(0, -maxAvailableH * 0.27, 0);
    flowerGroup.add(fStem);

    const spathe = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 7.5, 6),
      spatheMat,
    );
    spathe.rotation.z = Math.PI / 2.3;
    spathe.position.set(3.2, 0, 0);
    flowerGroup.add(spathe);

    for (let c = 0; c < 3; c++) {
      const crest = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 4.5 + c * 0.8, 4),
        orangeCrestMat,
      );
      crest.rotation.z = -0.35 - c * 0.22;
      crest.position.set(1.5 + c * 1.0, 2.0 + c * 0.5, 0);
      flowerGroup.add(crest);
    }

    const tongue = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 4.2, 4),
      blueTongueMat,
    );
    tongue.rotation.z = Math.PI / 2.4;
    tongue.position.set(2.8, 0.4, 0);
    flowerGroup.add(tongue);

    group.add(flowerGroup);
    return;
  }

  if (isMonstera) {
    const petioleMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.38,
      metalness: 0.04,
    });
    const leafMatMature = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.28,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const leafMatLush = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.26,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const midribMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.45,
    });

    const maxAvailableH = Math.max(16, h - (potTopY - -h / 2));

    // 16 Natural Botanical Leaves across 3 Natural Growth Tiers
    const monsteraConfigs = [
      // Tier 1: Lower Cascading Leaves (draping gracefully over pot rim)
      {
        frac: 0.38,
        arch: w * 0.46,
        pitch: 1.15,
        roll: 0.25,
        yaw: 0.2,
        wMult: 0.52,
        lMult: 0.58,
        mat: leafMatMature,
      },
      {
        frac: 0.35,
        arch: w * 0.48,
        pitch: 1.25,
        roll: -0.3,
        yaw: 1.1,
        wMult: 0.5,
        lMult: 0.56,
        mat: leafMatMature,
      },
      {
        frac: 0.42,
        arch: w * 0.45,
        pitch: 1.1,
        roll: 0.35,
        yaw: 2.1,
        wMult: 0.54,
        lMult: 0.6,
        mat: leafMatMature,
      },
      {
        frac: 0.36,
        arch: w * 0.47,
        pitch: 1.2,
        roll: -0.25,
        yaw: 3.2,
        wMult: 0.52,
        lMult: 0.58,
        mat: leafMatMature,
      },
      {
        frac: 0.4,
        arch: w * 0.44,
        pitch: 1.12,
        roll: 0.3,
        yaw: 4.3,
        wMult: 0.53,
        lMult: 0.59,
        mat: leafMatMature,
      },
      {
        frac: 0.37,
        arch: w * 0.49,
        pitch: 1.22,
        roll: -0.35,
        yaw: 5.3,
        wMult: 0.51,
        lMult: 0.57,
        mat: leafMatMature,
      },

      // Tier 2: Mid-Tier Spreading Leaves (full fanning foliage)
      {
        frac: 0.62,
        arch: w * 0.38,
        pitch: 0.75,
        roll: 0.2,
        yaw: 0.6,
        wMult: 0.48,
        lMult: 0.52,
        mat: leafMatLush,
      },
      {
        frac: 0.58,
        arch: w * 0.36,
        pitch: 0.82,
        roll: -0.22,
        yaw: 1.7,
        wMult: 0.46,
        lMult: 0.5,
        mat: leafMatMature,
      },
      {
        frac: 0.66,
        arch: w * 0.39,
        pitch: 0.72,
        roll: 0.24,
        yaw: 2.7,
        wMult: 0.49,
        lMult: 0.54,
        mat: leafMatLush,
      },
      {
        frac: 0.6,
        arch: w * 0.37,
        pitch: 0.8,
        roll: -0.18,
        yaw: 3.8,
        wMult: 0.47,
        lMult: 0.51,
        mat: leafMatMature,
      },
      {
        frac: 0.64,
        arch: w * 0.38,
        pitch: 0.76,
        roll: 0.22,
        yaw: 4.8,
        wMult: 0.48,
        lMult: 0.53,
        mat: leafMatLush,
      },
      {
        frac: 0.59,
        arch: w * 0.35,
        pitch: 0.84,
        roll: -0.2,
        yaw: 5.8,
        wMult: 0.46,
        lMult: 0.5,
        mat: leafMatMature,
      },

      // Tier 3: Upper Crown Majestic Leaves (tall proud center)
      {
        frac: 0.88,
        arch: w * 0.26,
        pitch: 0.42,
        roll: 0.12,
        yaw: 0.9,
        wMult: 0.44,
        lMult: 0.48,
        mat: leafMatLush,
      },
      {
        frac: 0.94,
        arch: w * 0.22,
        pitch: 0.36,
        roll: -0.14,
        yaw: 2.4,
        wMult: 0.42,
        lMult: 0.46,
        mat: leafMatLush,
      },
      {
        frac: 0.86,
        arch: w * 0.28,
        pitch: 0.45,
        roll: 0.15,
        yaw: 4.0,
        wMult: 0.45,
        lMult: 0.49,
        mat: leafMatLush,
      },
      {
        frac: 0.92,
        arch: w * 0.24,
        pitch: 0.38,
        roll: -0.12,
        yaw: 5.4,
        wMult: 0.43,
        lMult: 0.47,
        mat: leafMatLush,
      },
    ];

    monsteraConfigs.forEach((cfg) => {
      const stalkH = maxAvailableH * cfg.frac;
      const angle = cfg.yaw;

      const stalkGroup = new THREE.Group();
      stalkGroup.position.set(0, potTopY, 0);

      // Organic curved 4-point petiole
      const p0 = new THREE.Vector3(
        Math.cos(angle) * (w * 0.04),
        0,
        Math.sin(angle) * (w * 0.04),
      );
      const p1 = new THREE.Vector3(
        Math.cos(angle) * (cfg.arch * 0.35),
        stalkH * 0.38,
        Math.sin(angle) * (cfg.arch * 0.35),
      );
      const p2 = new THREE.Vector3(
        Math.cos(angle) * (cfg.arch * 0.75),
        stalkH * 0.78,
        Math.sin(angle) * (cfg.arch * 0.75),
      );
      const p3 = new THREE.Vector3(
        Math.cos(angle) * cfg.arch,
        stalkH,
        Math.sin(angle) * cfg.arch,
      );

      const petioleCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      const petioleGeo = new THREE.TubeGeometry(
        petioleCurve,
        16,
        0.28,
        8,
        false,
      );
      const petioleMesh = new THREE.Mesh(petioleGeo, petioleMat);
      petioleMesh.castShadow = true;
      stalkGroup.add(petioleMesh);

      const leafW = w * cfg.wMult;
      const leafL = stalkH * cfg.lMult;
      const shape = createMonsteraLeafShape(leafW, leafL);
      const leafGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 2,
      });

      const leafMesh = new THREE.Mesh(leafGeo, cfg.mat);
      leafMesh.position.copy(p3);
      leafMesh.rotation.y = angle + Math.PI / 2;
      leafMesh.rotation.x = cfg.pitch;
      leafMesh.rotation.z = cfg.roll;
      leafMesh.castShadow = true;
      stalkGroup.add(leafMesh);

      // Central Leaf Midrib Spine
      const midribGeo = new THREE.CylinderGeometry(0.12, 0.24, leafL * 0.95, 8);
      const midrib = new THREE.Mesh(midribGeo, midribMat);
      midrib.position.set(0, leafL * 0.48, 0.08);
      leafMesh.add(midrib);

      group.add(stalkGroup);
    });

    // 2 Emerging Core Unfurling Shoots (pale green new growth)
    const newShootMat = new THREE.MeshStandardMaterial({
      color: 0x86efac,
      roughness: 0.25,
      metalness: 0.02,
    });
    [-0.12, 0.14].forEach((offAng, i) => {
      const shootH = maxAvailableH * (0.65 + i * 0.1);
      const shootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(offAng * 6, potTopY, -offAng * 4),
        new THREE.Vector3(offAng * 9, potTopY + shootH * 0.5, -offAng * 6),
        new THREE.Vector3(offAng * 12, potTopY + shootH, -offAng * 8),
      ]);
      const shootMesh = new THREE.Mesh(
        new THREE.TubeGeometry(shootCurve, 12, 0.22, 8, false),
        newShootMat,
      );
      shootMesh.castShadow = true;
      group.add(shootMesh);
    });

    return;
  }

  // Fiddle Leaf Fig (Ficus lyrata) - Realistic architectural tree with 360-degree crown
  const availH = Math.max(18, h - (potTopY - -h / 2));

  // Lower main trunk
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, potTopY, 0),
    new THREE.Vector3(w * 0.02, potTopY + availH * 0.15, -w * 0.02),
    new THREE.Vector3(-w * 0.02, potTopY + availH * 0.32, w * 0.01),
  ]);
  const lowerTrunk = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, 12, 1.25, 10, false),
    darkWoodMat,
  );
  lowerTrunk.castShadow = true;
  group.add(lowerTrunk);

  // 3 prominent architectural branches spreading outward starting at 32% height
  const branchConfigs = [
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-w * 0.02, potTopY + availH * 0.32, w * 0.01),
        new THREE.Vector3(-w * 0.14, potTopY + availH * 0.52, w * 0.12),
        new THREE.Vector3(-w * 0.22, potTopY + availH * 0.78, w * 0.14),
      ]),
      r: 0.85,
    },
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-w * 0.02, potTopY + availH * 0.32, w * 0.01),
        new THREE.Vector3(w * 0.15, potTopY + availH * 0.55, -w * 0.1),
        new THREE.Vector3(w * 0.24, potTopY + availH * 0.82, -w * 0.12),
      ]),
      r: 0.82,
    },
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-w * 0.02, potTopY + availH * 0.32, w * 0.01),
        new THREE.Vector3(w * 0.03, potTopY + availH * 0.6, -w * 0.04),
        new THREE.Vector3(0, potTopY + availH * 0.9, 0),
      ]),
      r: 0.78,
    },
  ];
  branchConfigs.forEach((b) => {
    const bMesh = new THREE.Mesh(
      new THREE.TubeGeometry(b.curve, 14, b.r, 8, false),
      darkWoodMat,
    );
    bMesh.castShadow = true;
    group.add(bMesh);
  });

  const leafMatA = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.28,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const leafMatB = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.3,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.5,
  });

  // 26 architectural violin leaves fanning out in 360-degree crown
  const numFiddleLeaves = 26;
  for (let i = 0; i < numFiddleLeaves; i++) {
    const frac = 0.3 + (i / numFiddleLeaves) * 0.68;
    const yPos = potTopY + availH * frac;
    const angle = i * 2.399; // Golden spiral distribution for natural full radial spread
    const distFactor = 0.22 + Math.sin(frac * Math.PI) * 0.18;
    const leafDist = w * distFactor;
    const leafW = w * (0.36 + (1 - frac) * 0.12);
    const leafL = w * (0.46 + (1 - frac) * 0.16);

    const leafGroup = new THREE.Group();
    leafGroup.position.set(
      Math.cos(angle) * leafDist,
      yPos,
      Math.sin(angle) * leafDist,
    );
    leafGroup.rotation.y = angle + Math.PI / 2;
    leafGroup.rotation.x = 0.2 + (1 - frac) * 0.28;
    leafGroup.rotation.z = i % 2 === 0 ? 0.18 : -0.18;

    const stalkLen = Math.max(2.2, leafDist * 0.45);
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, stalkLen, 8),
      darkWoodMat,
    );
    stalk.position.set(
      -Math.cos(angle) * (stalkLen * 0.4),
      -0.4,
      -Math.sin(angle) * (stalkLen * 0.4),
    );
    stalk.rotation.z = Math.PI / 3.2;
    group.add(stalk);

    const shape = createFiddleLeafShape(leafW, leafL);
    const leafGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
    });
    const leafMesh = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMatA : leafMatB);
    leafMesh.castShadow = true;
    leafGroup.add(leafMesh);

    const midrib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.14, leafL, 6),
      spineMat,
    );
    midrib.position.set(0, leafL / 2, 0.1);
    leafGroup.add(midrib);

    group.add(leafGroup);
  }
  return;
}

function _oldFiddleDummy(
  group: any,
  w: any,
  h: any,
  potH: any,
  darkWoodMat: any,
) {
  const trunkH = (h - potH) * 0.72;
  const potTopY = -h / 2 + potH;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, potTopY, 0),
    new THREE.Vector3(w * 0.02, potTopY + trunkH * 0.35, -w * 0.02),
    new THREE.Vector3(-w * 0.03, potTopY + trunkH * 0.65, w * 0.01),
    new THREE.Vector3(0, potTopY + trunkH, 0),
  ]);
  const mainTrunk = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, 20, 0.95, 10, false),
    darkWoodMat,
  );
  mainTrunk.castShadow = true;
  group.add(mainTrunk);

  [-1, 1].forEach((sign) => {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, potTopY + trunkH * 0.65, 0),
      new THREE.Vector3(
        sign * w * 0.14,
        potTopY + trunkH * 0.85,
        sign * w * 0.08,
      ),
      new THREE.Vector3(sign * w * 0.22, potTopY + trunkH * 1.05, 0),
    ]);
    const branch = new THREE.Mesh(
      new THREE.TubeGeometry(bCurve, 14, 0.55, 8, false),
      darkWoodMat,
    );
    branch.castShadow = true;
    group.add(branch);
  });

  const leafMatA = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.28,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const leafMatB = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.3,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.5,
  });

  const numFiddleLeaves = 16;
  for (let i = 0; i < numFiddleLeaves; i++) {
    const frac = 0.28 + (i / numFiddleLeaves) * 0.72;
    const yPos = potTopY + (h - potH) * frac;
    const angle = i * 2.399;
    const leafDist = w * (0.16 + (i / numFiddleLeaves) * 0.18);
    const leafW = w * 0.38;
    const leafL = w * 0.5;

    const leafGroup = new THREE.Group();
    leafGroup.position.set(
      Math.cos(angle) * leafDist,
      yPos,
      Math.sin(angle) * leafDist,
    );
    leafGroup.rotation.y = angle + Math.PI / 2;
    leafGroup.rotation.x = 0.28;
    leafGroup.rotation.z = i % 2 === 0 ? 0.15 : -0.15;

    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, 3.8, 8),
      darkWoodMat,
    );
    stalk.position.set(-Math.cos(angle) * 1.8, -0.6, -Math.sin(angle) * 1.8);
    stalk.rotation.z = Math.PI / 3;
    group.add(stalk);

    const shape = createFiddleLeafShape(leafW, leafL);
    const leafGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
    });
    const leafMesh = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMatA : leafMatB);
    leafMesh.castShadow = true;
    leafGroup.add(leafMesh);

    const midrib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.14, leafL, 6),
      spineMat,
    );
    midrib.position.set(0, leafL / 2, 0.1);
    leafGroup.add(midrib);

    group.add(leafGroup);
  }
}
/* REMOVE_DUMMY
  const potH = 0; const h = 0; const w = 0; const leafMat: any = null; const leafMat2: any = null; const group: any = null;
    leaf.castShadow = true;
    group.add(leaf);
  }
  return;
}


function _dummyOldFiddleStalks() { if (false) for (let i = 0; i < 7; i++) { const potH=0, h=0, w=0, leafMat: any=null, leafMat2: any=null, group: any=null;
    const angle = (i * Math.PI * 2) / 7;
    const leafHeight = potH + (i * (h - potH)) / 7;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, leafHeight, 8), leafMat);
    stalk.position.set(Math.cos(angle) * (w * 0.12), -h / 2 + potH / 2 + leafHeight / 2, Math.sin(angle) * (w * 0.12));
    stalk.rotation.z = Math.sin(angle) * 0.18;
    stalk.rotation.x = Math.cos(angle) * 0.18;
    group.add(stalk);

    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.45, w * 0.3), i % 2 === 0 ? leafMat : leafMat2);
    leaf.position.set(Math.cos(angle) * (w * 0.28), -h / 2 + leafHeight, Math.sin(angle) * (w * 0.28));
    leaf.rotation.y = angle;
    leaf.rotation.x = Math.PI / 4;
    leaf.castShadow = true;
    group.add(leaf);
  }
}

// Realistic Decor Models
REMOVE_DUMMY */
function buildFlowerVase(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const cid = (obj?.catalogId || "").toLowerCase();
  const isOlive = cid.includes("olive");
  const isPampas = cid.includes("pampas");
  if (isOlive) {
    const urnMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.72,
    });
    const urnH = h * 0.48;
    const urn = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.32, w * 0.2, urnH, 24),
      urnMat,
    );
    urn.position.set(0, -h / 2 + urnH / 2, 0);
    urn.castShadow = true;
    group.add(urn);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(w * 0.32, 0.45, 12, 24),
      urnMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, -h / 2 + urnH, 0);
    group.add(rim);
    [-1, 1].forEach((sign) => {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sign * w * 0.28, -h / 2 + urnH * 0.75, 0),
        new THREE.Vector3(sign * (w * 0.38 + 1), -h / 2 + urnH * 0.55, 0),
        new THREE.Vector3(sign * w * 0.24, -h / 2 + urnH * 0.35, 0),
      ]);
      const handle = new THREE.Mesh(
        new THREE.TubeGeometry(handleCurve, 12, 0.3, 8, false),
        urnMat,
      );
      group.add(handle);
    });
    const woodStemMat = new THREE.MeshStandardMaterial({
      color: 0x5c4a38,
      roughness: 0.85,
    });
    const sageLeafMat = new THREE.MeshStandardMaterial({
      color: 0x4d6b47,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const silverLeafMat = new THREE.MeshStandardMaterial({
      color: 0x748e63,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const ripeOliveMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.28,
      metalness: 0.08,
    });

    const oliveBranches = [
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(w * 0.12, -h / 2 + urnH + h * 0.25, w * 0.06),
          new THREE.Vector3(w * 0.26, -h / 2 + urnH + h * 0.52, w * 0.1),
        ]),
        nodes: 7,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(-w * 0.14, -h / 2 + urnH + h * 0.28, w * 0.08),
          new THREE.Vector3(-w * 0.28, -h / 2 + urnH + h * 0.56, w * 0.12),
        ]),
        nodes: 7,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(w * 0.1, -h / 2 + urnH + h * 0.32, -w * 0.12),
          new THREE.Vector3(w * 0.22, -h / 2 + urnH + h * 0.6, -w * 0.2),
        ]),
        nodes: 8,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(-w * 0.1, -h / 2 + urnH + h * 0.3, -w * 0.14),
          new THREE.Vector3(-w * 0.24, -h / 2 + urnH + h * 0.58, -w * 0.22),
        ]),
        nodes: 7,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(0, -h / 2 + urnH + h * 0.35, 0),
          new THREE.Vector3(w * 0.04, -h / 2 + urnH + h * 0.66, 0),
        ]),
        nodes: 8,
      },
    ];

    oliveBranches.forEach((b, bIdx) => {
      const stemMesh = new THREE.Mesh(
        new THREE.TubeGeometry(b.curve, 14, 0.26, 6, false),
        woodStemMat,
      );
      stemMesh.castShadow = true;
      group.add(stemMesh);

      for (let n = 1; n <= b.nodes; n++) {
        const t = n / (b.nodes + 0.5);
        const pt = b.curve.getPoint(t);

        const nodeGroup = new THREE.Group();
        nodeGroup.position.copy(pt);

        // Pair of realistic lanceolate olive leaves in dusty sage and silver
        [-1, 1].forEach((sign) => {
          const leaf = new THREE.Mesh(
            new THREE.SphereGeometry(0.85, 8, 8),
            sign > 0 ? sageLeafMat : silverLeafMat,
          );
          leaf.scale.set(0.3, 1.45, 0.06);
          leaf.position.set(sign * 0.9, 0.4, 0);
          leaf.rotation.z = sign * 0.65;
          leaf.rotation.x = n % 2 === 0 ? 0.35 : -0.35;
          leaf.rotation.y = sign * 0.25;
          leaf.castShadow = true;
          nodeGroup.add(leaf);
        });

        // Small oblong Kalamata olive nestled naturally at node
        if (n === 2 || n === 5) {
          const olive = new THREE.Mesh(
            new THREE.SphereGeometry(0.34, 10, 8),
            ripeOliveMat,
          );
          olive.scale.set(0.75, 1.3, 0.75);
          olive.position.set(bIdx % 2 === 0 ? 0.7 : -0.7, -0.5, 0.2);
          nodeGroup.add(olive);
        }

        group.add(nodeGroup);
      }
    });
    return;
  }
  if (false as any) {
    function _oldOliveDummy() {
      const sageLeafMat = new THREE.MeshStandardMaterial({
        color: 0x4d7c0f,
        roughness: 0.55,
      });
      const silverLeafMat = new THREE.MeshStandardMaterial({
        color: 0x65a30d,
        roughness: 0.55,
      });
      const ripeOliveMat = new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        roughness: 0.25,
        metalness: 0.1,
      });
      const woodStemMat = new THREE.MeshStandardMaterial({
        color: 0x5c4033,
        roughness: 0.85,
      });
      const urnH = 9;
      const branches = [
        { angle: 0.4, pitch: 0.35, len: h * 0.55 },
        { angle: 1.8, pitch: 0.28, len: h * 0.62 },
        { angle: 3.4, pitch: 0.38, len: h * 0.58 },
        { angle: 4.9, pitch: 0.32, len: h * 0.6 },
        { angle: 0.0, pitch: 0.1, len: h * 0.68 },
      ];
      branches.forEach((b) => {
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.3, b.len, 8),
          woodStemMat,
        );
        stem.position.set(
          Math.cos(b.angle) * 1.5,
          -h / 2 + urnH + b.len / 2 - 1,
          Math.sin(b.angle) * 1.5,
        );
        stem.rotation.z = Math.cos(b.angle) * b.pitch;
        stem.rotation.x = Math.sin(b.angle) * b.pitch;
        group.add(stem);
        for (let l = 0; l < 5; l++) {
          const lf = new THREE.Mesh(
            new THREE.ConeGeometry(0.75, 2.4, 6),
            l % 2 === 0 ? sageLeafMat : silverLeafMat,
          );
          const lAngle = b.angle + (l % 2 === 0 ? 0.6 : -0.6);
          const ly = -h / 2 + urnH + b.len * (0.35 + l * 0.14);
          lf.position.set(
            Math.cos(b.angle) * (2 + l * 1.2),
            ly,
            Math.sin(b.angle) * (2 + l * 1.2),
          );
          lf.rotation.z = Math.cos(lAngle) * 0.7;
          lf.rotation.x = Math.sin(lAngle) * 0.7;
          lf.castShadow = true;
          group.add(lf);
        }
        const olive = new THREE.Mesh(
          new THREE.SphereGeometry(0.7, 12, 12),
          ripeOliveMat,
        );
        olive.scale.set(1.0, 1.35, 1.0);
        olive.position.set(
          Math.cos(b.angle) * 3.5,
          -h / 2 + urnH + b.len * 0.6,
          Math.sin(b.angle) * 3.5,
        );
        group.add(olive);
      });
      return;
    }
  }
  if (isPampas) {
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xf5ebe0,
      roughness: 0.88,
    });
    const ringRadius = w * 0.28;
    const tubeRadius = w * 0.11;
    const donutVase = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, tubeRadius, 24, 48),
      ceramicMat,
    );
    donutVase.position.set(0, -h / 2 + ringRadius + tubeRadius, 0);
    donutVase.castShadow = true;
    group.add(donutVase);
    const pampasMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.98,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0xd4a373,
      roughness: 0.8,
    });
    for (let p = 0; p < 5; p++) {
      const pAngle = (p * Math.PI) / 4 - 0.4;
      const pH = h * 0.55;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.2, pH, 8),
        stemMat,
      );
      stem.position.set(
        Math.sin(pAngle) * 2,
        -h / 2 + ringRadius * 2 + pH / 2 - 2,
        0,
      );
      stem.rotation.z = Math.sin(pAngle) * 0.25;
      group.add(stem);
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(1.6, pH * 0.7, 12),
        pampasMat,
      );
      plume.position.set(
        Math.sin(pAngle) * 4,
        -h / 2 + ringRadius * 2 + pH * 0.7,
        0,
      );
      plume.rotation.z = Math.sin(pAngle) * 0.35;
      plume.castShadow = true;
      group.add(plume);
    }
    return;
  }
  // TABLETOP FLOWER CENTERPIECE (PEONIES, ROSES & EUCALYPTUS)
  const vaseColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0xf0fdf4);
  const glassVaseMat = new THREE.MeshPhysicalMaterial({
    color: vaseColor,
    transmission: 0.9,
    transparent: true,
    opacity: 0.4,
    roughness: 0.06,
    ior: 1.5,
  });
  const vaseH = h * 0.52;
  const vaseR = w * 0.3;
  const vaseBottomY = -h / 2;
  const vaseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(vaseR * 0.58, 0),
    new THREE.Vector2(vaseR * 0.74, vaseH * 0.08),
    new THREE.Vector2(vaseR * 0.94, vaseH * 0.24),
    new THREE.Vector2(vaseR, vaseH * 0.43),
    new THREE.Vector2(vaseR * 0.92, vaseH * 0.58),
    new THREE.Vector2(vaseR * 0.72, vaseH * 0.74),
    new THREE.Vector2(vaseR * 0.56, vaseH * 0.86),
    new THREE.Vector2(vaseR * 0.59, vaseH * 0.97),
    new THREE.Vector2(vaseR * 0.66, vaseH),
    new THREE.Vector2(vaseR * 0.49, vaseH),
    new THREE.Vector2(vaseR * 0.45, vaseH * 0.94),
    new THREE.Vector2(vaseR * 0.49, vaseH * 0.84),
    new THREE.Vector2(vaseR * 0.66, vaseH * 0.72),
    new THREE.Vector2(vaseR * 0.85, vaseH * 0.56),
    new THREE.Vector2(vaseR * 0.87, vaseH * 0.42),
    new THREE.Vector2(vaseR * 0.8, vaseH * 0.27),
    new THREE.Vector2(vaseR * 0.6, vaseH * 0.13),
    new THREE.Vector2(0, vaseH * 0.12),
  ];
  const vase = new THREE.Mesh(
    new THREE.LatheGeometry(vaseProfile, 48),
    glassVaseMat,
  );
  vase.position.set(0, vaseBottomY, 0);
  vase.castShadow = true;
  group.add(vase);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(vaseR * 0.62, 0.16, 12, 40),
    glassVaseMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, vaseBottomY + vaseH * 0.99, 0);
  group.add(rim);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xb9d7d4,
    transmission: 0.35,
    transparent: true,
    opacity: 0.2,
    roughness: 0.12,
    ior: 1.333,
  });
  const waterHeight = vaseH * 0.42;
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(vaseR * 0.7, vaseR * 0.53, waterHeight, 32),
    waterMat,
  );
  water.position.set(0, vaseBottomY + waterHeight / 2 + vaseH * 0.08, 0);
  group.add(water);

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.6,
  });
  const eucaLeafMat = new THREE.MeshStandardMaterial({
    color: 0x546c4f,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  // 1. Sprigs of silver dollar eucalyptus fanning around perimeter
  const sprigAngles = [0.3, 1.8, 3.4, 4.9];
  sprigAngles.forEach((sa) => {
    const sprig = createEucalyptusSprig(vaseH * 1.15, stemMat, eucaLeafMat);
    sprig.position.set(
      Math.cos(sa) * 1.2,
      -h / 2 + vaseH * 0.3,
      Math.sin(sa) * 1.2,
    );
    sprig.rotation.z = Math.cos(sa) * 0.42;
    sprig.rotation.x = Math.sin(sa) * 0.42;
    group.add(sprig);
  });

  // 2. Realistic multi-layered garden rose / peony blossoms
  const bloomSpecs = [
    {
      x: -2.8,
      y: -h / 2 + vaseH + 3.2,
      z: 0.6,
      color: 0xfbcfe8,
      scale: 1.15,
      rx: 0.25,
      rz: -0.35,
    },
    {
      x: 2.6,
      y: -h / 2 + vaseH + 4.0,
      z: 1.6,
      color: 0xfffbeb,
      scale: 1.2,
      rx: 0.35,
      rz: 0.3,
    },
    {
      x: 0.0,
      y: -h / 2 + vaseH + 5.5,
      z: -1.8,
      color: 0xf472b6,
      scale: 1.25,
      rx: -0.35,
      rz: 0.0,
    },
    {
      x: 2.8,
      y: -h / 2 + vaseH + 2.8,
      z: -1.4,
      color: 0xffffff,
      scale: 1.05,
      rx: -0.22,
      rz: 0.32,
    },
    {
      x: -1.2,
      y: -h / 2 + vaseH + 4.8,
      z: 2.0,
      color: 0xfce7f3,
      scale: 1.1,
      rx: 0.38,
      rz: -0.18,
    },
  ];

  bloomSpecs.forEach((b) => {
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(b.x * 0.25, -h / 2 + 1.5, b.z * 0.25),
      new THREE.Vector3(b.x * 0.55, -h / 2 + vaseH * 0.6, b.z * 0.55),
      new THREE.Vector3(b.x, b.y - 1.2, b.z),
    ]);
    const stemGeom = new THREE.TubeGeometry(stemCurve, 12, 0.16, 6, false);
    const stem = new THREE.Mesh(stemGeom, stemMat);
    group.add(stem);

    const flowerHead = createBotanicalRoseBloom(b.color, b.scale);
    flowerHead.position.set(b.x, b.y, b.z);
    flowerHead.rotation.x = b.rx;
    flowerHead.rotation.z = b.rz;
    group.add(flowerHead);
  });
}
// Footed Carrara Marble Fruit Bowl
function _unusedOldBowlMesh(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {}
// Footed Carrara Marble Fruit Bowl
function buildMarbleFruitBowl(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
  baseY: number = -h / 2,
) {
  const horizontalScale = Math.min(w, d) / 14;
  const verticalScale = h / 10;
  const bowlRadius = Math.min(w, d) * 0.46;
  const bowlBottomY = baseY + h * 0.29;
  const bowlRimY = baseY + h * 0.84;
  const bowlDepth = bowlRimY - bowlBottomY;
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: obj?.finishColor ? new THREE.Color(obj.finishColor) : 0xf3f0e9,
    roughness: 0.34,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const footHeight = h * 0.075;
  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(bowlRadius * 0.3, bowlRadius * 0.34, footHeight, 40),
    ceramicMat,
  );
  foot.position.set(0, baseY + footHeight / 2, 0);
  foot.castShadow = true;
  group.add(foot);

  const stemTop = bowlBottomY + h * 0.04;
  const pedestalStem = new THREE.Mesh(
    new THREE.CylinderGeometry(bowlRadius * 0.115, bowlRadius * 0.16, stemTop - baseY - footHeight * 0.75, 32),
    ceramicMat,
  );
  pedestalStem.position.set(0, (baseY + footHeight + stemTop) / 2, 0);
  pedestalStem.castShadow = true;
  group.add(pedestalStem);

  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(bowlRadius * 0.3, 0),
    new THREE.Vector2(bowlRadius * 0.48, bowlDepth * 0.04),
    new THREE.Vector2(bowlRadius * 0.68, bowlDepth * 0.17),
    new THREE.Vector2(bowlRadius * 0.86, bowlDepth * 0.39),
    new THREE.Vector2(bowlRadius * 0.97, bowlDepth * 0.69),
    new THREE.Vector2(bowlRadius, bowlDepth * 0.94),
    new THREE.Vector2(bowlRadius * 0.98, bowlDepth),
    new THREE.Vector2(bowlRadius * 0.91, bowlDepth * 0.99),
    new THREE.Vector2(bowlRadius * 0.84, bowlDepth * 0.87),
    new THREE.Vector2(bowlRadius * 0.7, bowlDepth * 0.68),
    new THREE.Vector2(bowlRadius * 0.53, bowlDepth * 0.47),
    new THREE.Vector2(bowlRadius * 0.34, bowlDepth * 0.36),
    new THREE.Vector2(0, bowlDepth * 0.34),
  ];
  const basin = new THREE.Mesh(
    new THREE.LatheGeometry(bowlProfile, 64),
    ceramicMat,
  );
  basin.position.y = bowlBottomY;
  basin.castShadow = true;
  basin.receiveShadow = true;
  group.add(basin);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(bowlRadius * 0.99, Math.max(0.08, bowlRadius * 0.018), 12, 64),
    ceramicMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, bowlRimY - bowlDepth * 0.015, 0);
  rim.castShadow = true;
  group.add(rim);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a2d1f, roughness: 0.76 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x537a3b,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const appleGeometry = new THREE.SphereGeometry(1, 32, 24);
  const applePositions = appleGeometry.attributes.position;
  for (let i = 0; i < applePositions.count; i++) {
    const x = applePositions.getX(i);
    const y = applePositions.getY(i);
    const z = applePositions.getZ(i);
    const angle = Math.atan2(z, x);
    const lobe = 1 + Math.cos(angle * 5) * 0.035 * Math.pow(Math.abs(y), 2);
    const dimple = y > 0.7 ? 0.055 * Math.exp(-((x * x + z * z) / 0.025)) : 0;
    applePositions.setXYZ(i, x * lobe, y * 0.92 - dimple, z * lobe);
  }
  appleGeometry.computeVertexNormals();

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.5);
  leafShape.quadraticCurveTo(0.32, 0, 0, 0.75);
  leafShape.quadraticCurveTo(-0.32, 0, 0, -0.5);
  const fruitLeafGeometry = new THREE.ShapeGeometry(leafShape, 8);

  const addApple = (
    x: number,
    y: number,
    z: number,
    color: number,
    scale: number,
    leafRotation: number,
  ) => {
    const appleMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.31,
      metalness: 0,
    });
    const fruit = new THREE.Group();
    const body = new THREE.Mesh(appleGeometry, appleMat);
    body.scale.set(1.55 * scale, 1.55 * scale, 1.5 * scale);
    body.castShadow = true;
    fruit.add(body);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.085, 0.42, 8),
      stemMat,
    );
    stem.position.y = 1.45 * scale;
    stem.rotation.z = 0.13;
    stem.castShadow = true;
    fruit.add(stem);

    const leaf = new THREE.Mesh(fruitLeafGeometry, leafMat);
    leaf.position.set(0.22 * scale, 1.45 * scale, 0.03);
    leaf.rotation.set(-0.2, 0.35, leafRotation);
    leaf.scale.setScalar(scale);
    fruit.add(leaf);
    fruit.position.set(x, y, z);
    group.add(fruit);
  };

  const fruitY = baseY + h * 0.78;
  addApple(-1.8 * horizontalScale, fruitY - 0.1 * verticalScale, 0.25 * horizontalScale, 0x6f942e, 1, 0.72);
  addApple(1.4 * horizontalScale, fruitY - 0.18 * verticalScale, -1.1 * horizontalScale, 0xb94a35, 0.96, -0.62);

  const lemonMat = new THREE.MeshStandardMaterial({
    color: 0xe9bd45,
    roughness: 0.56,
    metalness: 0,
  });
  const lemonGeometry = new THREE.SphereGeometry(1, 28, 20);
  const lemons = [
    { x: -0.25, z: 2.5, rotation: 0.55, elevation: -0.1 },
    { x: -3.2, z: -1.8, rotation: -0.35, elevation: 1.2 },
  ];
  lemons.forEach((lemonSpec, index) => {
    const lemon = new THREE.Mesh(lemonGeometry, lemonMat);
    const size = (index === 0 ? 1.52 : 1.36) * horizontalScale;
    lemon.scale.set(size, size * 0.68, size * 0.73);
    lemon.rotation.set(0.12, 0.35, lemonSpec.rotation);
    lemon.position.set(
      lemonSpec.x * horizontalScale,
      fruitY + lemonSpec.elevation * verticalScale,
      lemonSpec.z * horizontalScale,
    );
    lemon.castShadow = true;
    group.add(lemon);
  });

  const pearMat = new THREE.MeshStandardMaterial({
    color: 0xa6a04a,
    roughness: 0.55,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const pearGeometry = new THREE.SphereGeometry(1, 32, 24);
  const pearPositions = pearGeometry.attributes.position;
  for (let i = 0; i < pearPositions.count; i++) {
    const x = pearPositions.getX(i);
    const y = pearPositions.getY(i);
    const z = pearPositions.getZ(i);
    const width =
      y > 0
        ? 0.76 - y * 0.44
        : 0.6 + 0.45 * Math.max(0, 1 - Math.abs(y + 0.1));
    pearPositions.setXYZ(i, x * width, y * 1.2, z * width);
  }
  pearGeometry.computeVertexNormals();
  const pear = new THREE.Mesh(pearGeometry, pearMat);
  pear.scale.set(
    1.15 * horizontalScale,
    1.35 * verticalScale,
    1.15 * horizontalScale,
  );
  pear.position.set(
    2.8 * horizontalScale,
    fruitY + 1.1 * verticalScale,
    1.5 * horizontalScale,
  );
  pear.rotation.z = -0.12;
  pear.castShadow = true;
  group.add(pear);

  const pearStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.36 * verticalScale, 8),
    stemMat,
  );
  pearStem.position.set(
    pear.position.x,
    pear.position.y + 1.48 * verticalScale,
    pear.position.z,
  );
  pearStem.rotation.z = -0.12;
  group.add(pearStem);

  const pearLeaf = new THREE.Mesh(fruitLeafGeometry, leafMat);
  pearLeaf.position.set(
    pear.position.x + 0.22 * horizontalScale,
    pear.position.y + 1.62 * verticalScale,
    pear.position.z,
  );
  pearLeaf.rotation.z = 0.7;
  pearLeaf.scale.setScalar(0.7 * horizontalScale);
  group.add(pearLeaf);
}

// Live-Edge Artisan Walnut Charcuterie Board
function buildCharcuterieBoard(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const woodColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0x5c3a21);
  const woodMat = new THREE.MeshStandardMaterial({
    color: woodColor,
    roughness: 0.38,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.8,
    roughness: 0.25,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
  });
  const saltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
  });

  const boardThick = 1.2;
  const handleW = 6.0;
  const mainW = w - handleW;

  const mainBoard = new THREE.Mesh(
    new THREE.BoxGeometry(mainW, boardThick, d),
    woodMat,
  );
  mainBoard.position.set(handleW / 2, -h / 2 + boardThick / 2, 0);
  mainBoard.castShadow = true;
  mainBoard.receiveShadow = true;
  group.add(mainBoard);

  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(handleW, boardThick * 0.9, d * 0.32),
    woodMat,
  );
  handle.position.set(-w / 2 + handleW / 2, -h / 2 + boardThick / 2, 0);
  handle.castShadow = true;
  group.add(handle);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.18, 12, 24),
    brassMat,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-w / 2 + 1.6, -h / 2 + boardThick / 2, 0);

  const cellar = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 1.8, 1.6, 24),
    marbleMat,
  );
  cellar.position.set(w * 0.22, -h / 2 + boardThick + 0.8, -d * 0.2);
  cellar.castShadow = true;
  group.add(cellar);
  const salt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 0.4, 24),
    saltMat,
  );
  salt.position.set(w * 0.22, -h / 2 + boardThick + 1.45, -d * 0.2);
  group.add(salt);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.2,
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.15, 0.9), bladeMat);
  blade.position.set(w * 0.05, -h / 2 + boardThick + 0.15, d * 0.15);
  blade.rotation.y = 0.45;
  blade.castShadow = true;
  group.add(blade);
}

// Satin Brass Taper Candle Trio
function buildCandleHolders(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.24,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xfaf5ef,
    roughness: 0.65,
  });
  const wickMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.9,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  const candles = [
    { x: -w * 0.26, hScale: 1.0 },
    { x: 0, hScale: 0.82 },
    { x: w * 0.26, hScale: 0.64 },
  ];

  candles.forEach((c) => {
    const holderH = h * 0.52 * c.hScale;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.7, 0.6, 24),
      brassMat,
    );
    base.position.set(c.x, -h / 2 + 0.3, 0);
    base.castShadow = true;
    group.add(base);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.5, holderH, 16),
      brassMat,
    );
    stem.position.set(c.x, -h / 2 + 0.6 + holderH / 2, 0);
    stem.castShadow = true;
    group.add(stem);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 0.7, 1.4, 20),
      brassMat,
    );
    cup.position.set(c.x, -h / 2 + 0.6 + holderH + 0.7, 0);
    group.add(cup);

    const taperH = h * 0.42 * c.hScale;
    const taper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, taperH, 16),
      waxMat,
    );
    taper.position.set(c.x, -h / 2 + 0.6 + holderH + 1.4 + taperH / 2, 0);
    taper.castShadow = true;
    group.add(taper);

    const wick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8),
      wickMat,
    );
    wick.position.set(c.x, -h / 2 + 0.6 + holderH + 1.4 + taperH + 0.3, 0);
    group.add(wick);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 1.2, 12),
      flameMat,
    );
    flame.position.set(c.x, -h / 2 + 0.6 + holderH + 1.4 + taperH + 0.9, 0);
    group.add(flame);
  });

  const candleLight = new THREE.PointLight(0xffedd5, 0.9, 48);
  candleLight.position.set(0, h * 0.35, 0);
  group.add(candleLight);
}

// Artisan Enameled Cast-Iron Cookware Set
function buildCookwareSet(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const enamelColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0x1d4ed8);
  const enamelMat = new THREE.MeshStandardMaterial({
    color: enamelColor,
    roughness: 0.18,
    metalness: 0.08,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    roughness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.24,
  });
  const blackIronMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.75,
  });

  const potR = Math.min(w * 0.28, d * 0.42);
  const potH = h * 0.62;
  const potY = -h / 2 + potH / 2;
  const potX = -w * 0.16;

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(potR, potR * 0.88, potH, 32),
    enamelMat,
  );
  pot.position.set(potX, potY, 0);
  pot.castShadow = true;
  group.add(pot);

  const innerCavity = new THREE.Mesh(
    new THREE.CylinderGeometry(potR * 0.94, potR * 0.84, 0.4, 32),
    creamMat,
  );
  innerCavity.position.set(potX, potY + potH / 2, 0);
  group.add(innerCavity);

  const lidR = potR * 0.98;
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(lidR, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.32),
    enamelMat,
  );
  lid.rotation.x = Math.PI;
  lid.position.set(potX, potY + potH / 2 + 1.2, 0);
  lid.castShadow = true;
  group.add(lid);

  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 0.7, 1.2, 20),
    brassMat,
  );
  knob.position.set(potX, potY + potH / 2 + 2.4, 0);
  knob.castShadow = true;
  group.add(knob);

  [-1, 1].forEach((sign) => {
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(potX + sign * (potR * 0.88), potY + potH * 0.3, 0),
      new THREE.Vector3(potX + sign * (potR + 2.2), potY + potH * 0.35, 0),
      new THREE.Vector3(potX + sign * (potR * 0.88), potY + potH * 0.4, 0),
    ]);
    const handle = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 12, 0.4, 8, false),
      enamelMat,
    );
    handle.castShadow = true;
    group.add(handle);
  });

  const panR = Math.min(w * 0.22, d * 0.36);
  const panH = h * 0.28;
  const panX = w * 0.26;
  const panY = -h / 2 + panH / 2;

  const skillet = new THREE.Mesh(
    new THREE.CylinderGeometry(panR, panR * 0.82, panH, 28),
    enamelMat,
  );
  skillet.position.set(panX, panY, 0);
  skillet.castShadow = true;
  group.add(skillet);

  const skilletInner = new THREE.Mesh(
    new THREE.CircleGeometry(panR * 0.94, 28),
    blackIronMat,
  );
  skilletInner.rotation.x = -Math.PI / 2;
  skilletInner.position.set(panX, panY + panH / 2 - 0.05, 0);
  group.add(skilletInner);

  const panHandle = new THREE.Mesh(
    new THREE.BoxGeometry(panR * 1.2, 0.65, 1.2),
    blackIronMat,
  );
  panHandle.position.set(panX + panR + panR * 0.6 - 0.2, panY + panH * 0.3, 0);
  panHandle.rotation.z = -0.12;
  panHandle.castShadow = true;
  group.add(panHandle);

  const loopEnd = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.22, 10, 16),
    blackIronMat,
  );
  loopEnd.rotation.x = Math.PI / 2;
  loopEnd.position.set(panX + panR * 2.2, panY + panH * 0.3 - 0.2, 0);
  group.add(loopEnd);
}

// Ceramic & Wood Fluted Spice Carousel
function buildSpiceCarousel(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const woodColor = obj?.finishColor
    ? new THREE.Color(obj.finishColor)
    : new THREE.Color(0xb45309);
  const woodMat = new THREE.MeshStandardMaterial({
    color: woodColor,
    roughness: 0.45,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xfafafa,
    roughness: 0.25,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.24,
  });

  const carouselR = Math.min(w, d) * 0.44;
  const baseH = 1.2;
  const spindleH = h * 0.78;

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(carouselR, carouselR * 1.05, baseH, 32),
    woodMat,
  );
  base.position.set(0, -h / 2 + baseH / 2, 0);
  base.castShadow = true;
  group.add(base);

  const spindle = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.5, spindleH, 20),
    woodMat,
  );
  spindle.position.set(0, -h / 2 + baseH + spindleH / 2, 0);
  spindle.castShadow = true;
  group.add(spindle);

  const finial = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.32, 12, 24),
    brassMat,
  );
  finial.position.set(0, -h / 2 + baseH + spindleH + 1.2, 0);
  finial.castShadow = true;
  group.add(finial);

  const numJars = 6;
  const jarR = carouselR * 0.26;
  const jarH = h * 0.52;
  const ringDist = carouselR * 0.65;

  for (let j = 0; j < numJars; j++) {
    const angle = (j * Math.PI * 2) / numJars;
    const jx = Math.sin(angle) * ringDist;
    const jz = Math.cos(angle) * ringDist;
    const jy = -h / 2 + baseH + jarH / 2;

    const jarGroup = new THREE.Group();
    jarGroup.position.set(jx, jy, jz);

    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(jarR, jarR, jarH, 20),
      ceramicMat,
    );
    jar.castShadow = true;
    jarGroup.add(jar);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(jarR * 1.04, jarR * 0.98, jarH * 0.22, 20),
      woodMat,
    );
    cap.position.set(0, jarH / 2 + jarH * 0.11, 0);
    cap.castShadow = true;
    jarGroup.add(cap);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(jarR * 1.02, jarR * 1.02, 1.0, 20),
      brassMat,
    );
    band.position.set(0, 0, 0);
    jarGroup.add(band);

    group.add(jarGroup);
  }
}

// Culinary Herb Planters in Brass Tray
function buildHerbPlanters(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  obj?: DesignObject,
) {
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc5a059,
    metalness: 0.8,
    roughness: 0.35,
  });
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xb4532a,
    roughness: 0.9,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x271a16,
    roughness: 0.95,
  });
  const basilMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.38,
    metalness: 0.03,
  });
  const basilStemMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.5,
  });
  const rosemaryWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4a321d,
    roughness: 0.8,
  });
  const rosemaryMat = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.55,
  });
  const thymeMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.55,
  });

  const trayThick = 0.8;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(w, trayThick, d), brassMat);
  tray.position.set(0, -h / 2 + trayThick / 2, 0);
  tray.castShadow = true;
  group.add(tray);

  const trayRim = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6),
    brassMat,
  );
  trayRim.position.set(0, -h / 2 + trayThick + 0.25, 0);
  group.add(trayRim);

  const potR = Math.min(w / 7.2, d * 0.42);
  const potH = h * 0.46;
  const potXOffsets = [-w * 0.3, 0, w * 0.3];

  potXOffsets.forEach((px, idx) => {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(potR, potR * 0.72, potH, 24),
      clayMat,
    );
    pot.position.set(px, -h / 2 + trayThick + potH / 2, 0);
    pot.castShadow = true;
    group.add(pot);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(potR, 0.35, 12, 24),
      clayMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, -h / 2 + trayThick + potH, 0);
    group.add(rim);

    const soil = new THREE.Mesh(
      new THREE.CircleGeometry(potR * 0.95, 20),
      soilMat,
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(px, -h / 2 + trayThick + potH - 0.15, 0);
    group.add(soil);

    const potTopY = -h / 2 + trayThick + potH;

    if (idx === 0) {
      // POT 1: SWEET ITALIAN BASIL
      for (let s = 0; s < 4; s++) {
        const sa = (s * Math.PI * 2) / 4 + 0.3;
        const stemH = h * 0.36;
        const sx = px + Math.cos(sa) * (potR * 0.35);
        const sz = Math.sin(sa) * (potR * 0.35);

        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.18, stemH, 8),
          basilStemMat,
        );
        stem.position.set(sx, potTopY + stemH / 2, sz);
        stem.rotation.z = Math.cos(sa) * 0.15;
        stem.rotation.x = Math.sin(sa) * 0.15;
        group.add(stem);

        for (let t = 0; t < 3; t++) {
          const ly = potTopY + stemH * (0.35 + t * 0.3);
          const tRot = sa + (t * Math.PI) / 2;
          [-1, 1].forEach((side) => {
            const leaf = new THREE.Mesh(
              new THREE.SphereGeometry(1.25, 8, 8),
              basilMat,
            );
            leaf.scale.set(1.0, 0.28, 0.72);
            leaf.position.set(
              sx + Math.cos(tRot) * (side * 1.3),
              ly,
              sz + Math.sin(tRot) * (side * 1.3),
            );
            leaf.rotation.y = tRot;
            leaf.rotation.x = side * 0.32;
            leaf.castShadow = true;
            group.add(leaf);
          });
        }
      }
    } else if (idx === 1) {
      // POT 2: TUSCAN ROSEMARY
      for (let r = 0; r < 7; r++) {
        const ra = (r * Math.PI * 2) / 7;
        const stemH = h * 0.44;
        const rx = px + Math.cos(ra) * (potR * 0.4);
        const rz = Math.sin(ra) * (potR * 0.4);

        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.24, stemH, 8),
          rosemaryWoodMat,
        );
        stem.position.set(rx, potTopY + stemH / 2, rz);
        stem.rotation.z = Math.cos(ra) * 0.18;
        stem.rotation.x = Math.sin(ra) * 0.18;
        group.add(stem);

        for (let w = 0; w < 5; w++) {
          const ny = potTopY + stemH * (0.25 + w * 0.16);
          for (let n = 0; n < 4; n++) {
            const na = ra + (n * Math.PI) / 2 + w * 0.4;
            const needle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.06, 0.08, 1.4, 4),
              rosemaryMat,
            );
            needle.position.set(
              rx + Math.cos(na) * 0.65,
              ny,
              rz + Math.sin(na) * 0.65,
            );
            needle.rotation.z = Math.cos(na) * 0.6;
            needle.rotation.x = Math.sin(na) * 0.6;
            group.add(needle);
          }
        }
      }
    } else {
      // POT 3: FRENCH THYME
      for (let c = 0; c < 12; c++) {
        const ca = (c * Math.PI * 2) / 12;
        const dist = (c < 6 ? 0.35 : 0.75) * potR;
        const cx = px + Math.cos(ca) * dist;
        const cz = Math.sin(ca) * dist;
        const cy = potTopY + 1.1 + (c < 6 ? 1.0 : 0.3);

        const cluster = new THREE.Mesh(
          new THREE.SphereGeometry(potR * 0.45, 10, 8),
          thymeMat,
        );
        cluster.scale.set(1.0, 0.65, 0.9);
        cluster.position.set(cx, cy, cz);
        cluster.castShadow = true;
        group.add(cluster);
      }
    }
  });
}
/* START LEGACY TAIL */
/*
  const cid = (obj?.catalogId || "").toLowerCase();
  const isOlive = cid.includes("olive");
  const isPampas = cid.includes("pampas");

  if (isOlive) {
    const urnMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
    const urnH = h * 0.48;
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.20, urnH, 24), urnMat);
    urn.position.set(0, -h / 2 + urnH / 2, 0);
    urn.castShadow = true;
    group.add(urn);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(w * 0.32, 0.45, 12, 24), urnMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, -h / 2 + urnH, 0);
    group.add(rim);

    [-1, 1].forEach((sign) => {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sign * w * 0.28, -h / 2 + urnH * 0.75, 0),
        new THREE.Vector3(sign * (w * 0.38 + 1), -h / 2 + urnH * 0.55, 0),
        new THREE.Vector3(sign * w * 0.24, -h / 2 + urnH * 0.35, 0),
      ]);
      const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.3, 8, false), urnMat);
      group.add(handle);
    });

    const woodStemMat = new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.85 });
    const sageLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d6b47, roughness: 0.45, side: THREE.DoubleSide });
    const silverLeafMat = new THREE.MeshStandardMaterial({ color: 0x748e63, roughness: 0.50, side: THREE.DoubleSide });
    const ripeOliveMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.28, metalness: 0.08 });

    const oliveBranches = [
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(w * 0.12, -h / 2 + urnH + h * 0.25, w * 0.06),
          new THREE.Vector3(w * 0.26, -h / 2 + urnH + h * 0.52, w * 0.10),
        ]),
        nodes: 7,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(-w * 0.14, -h / 2 + urnH + h * 0.28, w * 0.08),
          new THREE.Vector3(-w * 0.28, -h / 2 + urnH + h * 0.56, w * 0.12),
        ]),
        nodes: 7,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(w * 0.10, -h / 2 + urnH + h * 0.32, -w * 0.12),
          new THREE.Vector3(w * 0.22, -h / 2 + urnH + h * 0.60, -w * 0.20),
        ]),
        nodes: 8,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(-w * 0.10, -h / 2 + urnH + h * 0.30, -w * 0.14),
          new THREE.Vector3(-w * 0.24, -h / 2 + urnH + h * 0.58, -w * 0.22),
        ]),
        nodes: 7,
      },
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -h / 2 + urnH - 1, 0),
          new THREE.Vector3(0, -h / 2 + urnH + h * 0.35, 0),
          new THREE.Vector3(w * 0.04, -h / 2 + urnH + h * 0.66, 0),
        ]),
        nodes: 8,
      },
    ];

    oliveBranches.forEach((b, bIdx) => {
      const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(b.curve, 14, 0.26, 6, false), woodStemMat);
      stemMesh.castShadow = true;
      group.add(stemMesh);

      for (let n = 1; n <= b.nodes; n++) {
        const t = n / (b.nodes + 0.5);
        const pt = b.curve.getPoint(t);

        const nodeGroup = new THREE.Group();
        nodeGroup.position.copy(pt);

        // Pair of realistic lanceolate olive leaves in dusty sage and silver
        [-1, 1].forEach((sign) => {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), sign > 0 ? sageLeafMat : silverLeafMat);
          leaf.scale.set(0.30, 1.45, 0.06);
          leaf.position.set(sign * 0.9, 0.4, 0);
          leaf.rotation.z = sign * 0.65;
          leaf.rotation.x = (n % 2 === 0 ? 0.35 : -0.35);
          leaf.rotation.y = sign * 0.25;
          leaf.castShadow = true;
          nodeGroup.add(leaf);
        });

        // Small oblong Kalamata olive nestled naturally at node
        if (n === 2 || n === 5) {
          const olive = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), ripeOliveMat);
          olive.scale.set(0.75, 1.30, 0.75);
          olive.position.set((bIdx % 2 === 0 ? 0.7 : -0.7), -0.5, 0.2);
          nodeGroup.add(olive);
        }

        group.add(nodeGroup);
      }
    });
    return;
  }
  if (false as any) { function _oldOliveDummy() {
    const sageLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.55 });
    const silverLeafMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.55 });
    const ripeOliveMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.25, metalness: 0.1 });
    const woodStemMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85 });
    const urnH = 9;

    const branches = [
      { angle: 0.4, pitch: 0.35, len: h * 0.55 },
      { angle: 1.8, pitch: 0.28, len: h * 0.62 },
      { angle: 3.4, pitch: 0.38, len: h * 0.58 },
      { angle: 4.9, pitch: 0.32, len: h * 0.60 },
      { angle: 0.0, pitch: 0.10, len: h * 0.68 },
    ];
    branches.forEach((b) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, b.len, 8), woodStemMat);
      stem.position.set(Math.cos(b.angle) * 1.5, -h / 2 + urnH + b.len / 2 - 1, Math.sin(b.angle) * 1.5);
      stem.rotation.z = Math.cos(b.angle) * b.pitch;
      stem.rotation.x = Math.sin(b.angle) * b.pitch;
      group.add(stem);

      for (let l = 0; l < 5; l++) {
        const lf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.4, 6), l % 2 === 0 ? sageLeafMat : silverLeafMat);
        const lAngle = b.angle + (l % 2 === 0 ? 0.6 : -0.6);
        const ly = -h / 2 + urnH + b.len * (0.35 + l * 0.14);
        lf.position.set(Math.cos(b.angle) * (2 + l * 1.2), ly, Math.sin(b.angle) * (2 + l * 1.2));
        lf.rotation.z = Math.cos(lAngle) * 0.7;
        lf.rotation.x = Math.sin(lAngle) * 0.7;
        lf.castShadow = true;
        group.add(lf);
      }

      const olive = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 12), ripeOliveMat);
      olive.scale.set(1.0, 1.35, 1.0);
      olive.position.set(Math.cos(b.angle) * 3.5, -h / 2 + urnH + b.len * 0.6, Math.sin(b.angle) * 3.5);
      group.add(olive);
    });
    return;
  }

  }
  if (isPampas) {
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf5ebe0, roughness: 0.88 });
    const ringRadius = w * 0.28;
    const tubeRadius = w * 0.11;
    const donutVase = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, tubeRadius, 24, 48), ceramicMat);
    donutVase.position.set(0, -h / 2 + ringRadius + tubeRadius, 0);
    donutVase.castShadow = true;
    group.add(donutVase);

    const pampasMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.98 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.8 });
    for (let p = 0; p < 5; p++) {
      const pAngle = (p * Math.PI) / 4 - 0.4;
      const pH = h * 0.55;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, pH, 8), stemMat);
      stem.position.set(Math.sin(pAngle) * 2, -h / 2 + ringRadius * 2 + pH / 2 - 2, 0);
      stem.rotation.z = Math.sin(pAngle) * 0.25;
      group.add(stem);

      const plume = new THREE.Mesh(new THREE.ConeGeometry(1.6, pH * 0.7, 12), pampasMat);
      plume.position.set(Math.sin(pAngle) * 4, -h / 2 + ringRadius * 2 + pH * 0.7, 0);
      plume.rotation.z = Math.sin(pAngle) * 0.35;
      plume.castShadow = true;
      group.add(plume);
    }
    return;
  }

  const vaseColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0xf0fdf4);
  const glassVaseMat = new THREE.MeshPhysicalMaterial({
    color: vaseColor,
    transmission: 0.88,
    transparent: true,
    opacity: 0.45,
    roughness: 0.06,
  });
  const vaseH = h * 0.55;
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.35, w * 0.25, vaseH, 24), glassVaseMat);
  vase.position.set(0, -h / 2 + vaseH / 2, 0);
  vase.castShadow = true;
  group.add(vase);

  // Water fill level
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, roughness: 0.05 });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.31, w * 0.23, vaseH * 0.65, 20), waterMat);
  water.position.set(0, -h / 2 + (vaseH * 0.65) / 2 + 0.4, 0);
  group.add(water);

  const flowerMatPink = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.6 });
  const flowerMatWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });

  const bloomPositions = [
    { x: -2.5, y: -h / 2 + vaseH + 3, z: 0, mat: flowerMatPink, r: 3.2 },
    { x: 2.2, y: -h / 2 + vaseH + 4, z: 1.5, mat: flowerMatWhite, r: 3.0 },
    { x: 0, y: -h / 2 + vaseH + 5.5, z: -1.8, mat: flowerMatPink, r: 3.4 },
    { x: 2.5, y: -h / 2 + vaseH + 2.5, z: -1.2, mat: flowerMatWhite, r: 2.8 },
  ];

  bloomPositions.forEach((b) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, vaseH + 2, 8), stemMat);
    stem.position.set(b.x * 0.5, -h / 2 + vaseH / 2, b.z * 0.5);
    group.add(stem);

    const bloom = new THREE.Mesh(new THREE.SphereGeometry(b.r, 16, 16), b.mat);
    bloom.scale.set(1.0, 0.8, 1.0);
    bloom.position.set(b.x, b.y, b.z);
    bloom.castShadow = true;
    group.add(bloom);
  });
}
// Footed Carrara Marble Fruit Bowl
function _unusedOldBowlMesh(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
}
// Footed Carrara Marble Fruit Bowl
function buildMarbleFruitBowl(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  const marbleColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0xf8fafc);
  const marbleMat = new THREE.MeshStandardMaterial({
    color: marbleColor,
    roughness: 0.22,
    metalness: 0.04,
  });

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.24, w * 0.28, 2.6, 32), marbleMat);
  foot.position.set(0, -h / 2 + 1.3, 0);
  foot.castShadow = true;
  group.add(foot);

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.12, w * 0.18, 2.0, 24), marbleMat);
  riser.position.set(0, -h / 2 + 3.3, 0);
  group.add(riser);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.22, 5.0, 36), marbleMat);
  bowl.position.set(0, -h / 2 + 6.8, 0);
  bowl.castShadow = true;
  group.add(bowl);

  const appleMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.04 });
  const lemonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const pearMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.48 });
  const grapeMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.3, metalness: 0.08 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8 });

  const apple = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 16), appleMat);
  apple.position.set(-2.6, -h / 2 + 8.6, -0.6);
  apple.scale.set(1.0, 0.92, 1.0);
  apple.castShadow = true;
  group.add(apple);
  const appleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6), stemMat);
  appleStem.position.set(-2.6, -h / 2 + 10.9, -0.6);
  group.add(appleStem);

  const lemon = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 16), lemonMat);
  lemon.position.set(2.4, -h / 2 + 8.8, 1.2);
  lemon.scale.set(1.25, 0.9, 0.9);
  lemon.rotation.y = 0.45;
  lemon.castShadow = true;
  group.add(lemon);

  const pearBottom = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 16), pearMat);
  pearBottom.position.set(0.4, -h / 2 + 8.6, -2.2);
  pearBottom.castShadow = true;
  group.add(pearBottom);
  const pearTop = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.5, 16), pearMat);
  pearTop.position.set(0.4, -h / 2 + 10.4, -2.2);
  pearTop.rotation.z = 0.15;
  group.add(pearTop);

  const grapeClusterX = w * 0.32;
  const grapeClusterZ = -1.2;
  for (let g = 0; g < 14; g++) {
    const r = 0.72;
    const grape = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), grapeMat);
    const gy = -h / 2 + 8.4 - (g * 0.38);
    const gx = grapeClusterX + Math.sin(g * 1.4) * 1.1;
    const gz = grapeClusterZ + Math.cos(g * 1.4) * 0.9;
    grape.position.set(gx, gy, gz);
    grape.castShadow = true;
    group.add(grape);
  }
}

// Live-Edge Artisan Walnut Charcuterie Board
function buildCharcuterieBoard(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  const woodColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0x5c3a21);
  const woodMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.38 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.25 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
  const saltMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });

  const boardThick = 1.2;
  const handleW = 6.0;
  const mainW = w - handleW;

  const mainBoard = new THREE.Mesh(new THREE.BoxGeometry(mainW, boardThick, d), woodMat);
  mainBoard.position.set(handleW / 2, -h / 2 + boardThick / 2, 0);
  mainBoard.castShadow = true;
  mainBoard.receiveShadow = true;
  group.add(mainBoard);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(handleW, boardThick * 0.9, d * 0.32), woodMat);
  handle.position.set(-w / 2 + handleW / 2, -h / 2 + boardThick / 2, 0);
  handle.castShadow = true;
  group.add(handle);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.18, 12, 24), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-w / 2 + 1.6, -h / 2 + boardThick / 2, 0);


  const cellar = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.8, 1.6, 24), marbleMat);
  cellar.position.set(w * 0.22, -h / 2 + boardThick + 0.8, -d * 0.2);
  cellar.castShadow = true;
  group.add(cellar);
  const salt = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.4, 24), saltMat);
  salt.position.set(w * 0.22, -h / 2 + boardThick + 1.45, -d * 0.2);
  group.add(salt);

  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.2 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.15, 0.9), bladeMat);
  blade.position.set(w * 0.05, -h / 2 + boardThick + 0.15, d * 0.15);
  blade.rotation.y = 0.45;
  blade.castShadow = true;
  group.add(blade);
}

// Satin Brass Taper Candle Trio
function buildCandleHolders(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.24 });
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ef, roughness: 0.65 });
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  const candles = [
    { x: -w * 0.26, hScale: 1.0 },
    { x: 0, hScale: 0.82 },
    { x: w * 0.26, hScale: 0.64 },
  ];

  candles.forEach((c) => {
    const holderH = (h * 0.52) * c.hScale;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 0.6, 24), brassMat);
    base.position.set(c.x, -h / 2 + 0.3, 0);
    base.castShadow = true;
    group.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, holderH, 16), brassMat);
    stem.position.set(c.x, -h / 2 + 0.6 + holderH / 2, 0);
    stem.castShadow = true;
    group.add(stem);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.7, 1.4, 20), brassMat);
    cup.position.set(c.x, -h / 2 + 0.6 + holderH + 0.7, 0);
    group.add(cup);

    const taperH = (h * 0.42) * c.hScale;
    const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, taperH, 16), waxMat);
    taper.position.set(c.x, -h / 2 + 0.6 + holderH + 1.4 + taperH / 2, 0);
    taper.castShadow = true;
    group.add(taper);

    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), wickMat);
    wick.position.set(c.x, -h / 2 + 0.6 + holderH + 1.4 + taperH + 0.3, 0);
    group.add(wick);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 12), flameMat);
    flame.position.set(c.x, -h / 2 + 0.6 + holderH + 1.4 + taperH + 0.9, 0);
    group.add(flame);
  });

  const candleLight = new THREE.PointLight(0xffedd5, 0.9, 48);
  candleLight.position.set(0, h * 0.35, 0);
  group.add(candleLight);
}

// Artisan Enameled Cast-Iron Cookware Set
function buildCookwareSet(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  const enamelColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0x1d4ed8);
  const enamelMat = new THREE.MeshStandardMaterial({
    color: enamelColor,
    roughness: 0.18,
    metalness: 0.08,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.22 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.24 });
  const blackIronMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 });

  const potR = Math.min(w * 0.28, d * 0.42);
  const potH = h * 0.62;
  const potY = -h / 2 + potH / 2;
  const potX = -w * 0.16;

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(potR, potR * 0.88, potH, 32), enamelMat);
  pot.position.set(potX, potY, 0);
  pot.castShadow = true;
  group.add(pot);

  const innerCavity = new THREE.Mesh(new THREE.CylinderGeometry(potR * 0.94, potR * 0.84, 0.4, 32), creamMat);
  innerCavity.position.set(potX, potY + potH / 2, 0);
  group.add(innerCavity);

  const lidR = potR * 0.98;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(lidR, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.32), enamelMat);
  lid.rotation.x = Math.PI;
  lid.position.set(potX, potY + potH / 2 + 1.2, 0);
  lid.castShadow = true;
  group.add(lid);

  const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.7, 1.2, 20), brassMat);
  knob.position.set(potX, potY + potH / 2 + 2.4, 0);
  knob.castShadow = true;
  group.add(knob);

  [-1, 1].forEach((sign) => {
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(potX + sign * (potR * 0.88), potY + potH * 0.3, 0),
      new THREE.Vector3(potX + sign * (potR + 2.2), potY + potH * 0.35, 0),
      new THREE.Vector3(potX + sign * (potR * 0.88), potY + potH * 0.4, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.4, 8, false), enamelMat);
    handle.castShadow = true;
    group.add(handle);
  });

  const panR = Math.min(w * 0.22, d * 0.36);
  const panH = h * 0.28;
  const panX = w * 0.26;
  const panY = -h / 2 + panH / 2;

  const skillet = new THREE.Mesh(new THREE.CylinderGeometry(panR, panR * 0.82, panH, 28), enamelMat);
  skillet.position.set(panX, panY, 0);
  skillet.castShadow = true;
  group.add(skillet);

  const skilletInner = new THREE.Mesh(new THREE.CircleGeometry(panR * 0.94, 28), blackIronMat);
  skilletInner.rotation.x = -Math.PI / 2;
  skilletInner.position.set(panX, panY + panH / 2 - 0.05, 0);
  group.add(skilletInner);

  const panHandle = new THREE.Mesh(new THREE.BoxGeometry(panR * 1.2, 0.65, 1.2), blackIronMat);
  panHandle.position.set(panX + panR + (panR * 0.6) - 0.2, panY + panH * 0.3, 0);
  panHandle.rotation.z = -0.12;
  panHandle.castShadow = true;
  group.add(panHandle);

  const loopEnd = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.22, 10, 16), blackIronMat);
  loopEnd.rotation.x = Math.PI / 2;
  loopEnd.position.set(panX + panR * 2.2, panY + panH * 0.3 - 0.2, 0);
  group.add(loopEnd);
}

// Ceramic & Wood Fluted Spice Carousel
function buildSpiceCarousel(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  const woodColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0xb45309);
  const woodMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.45 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.25 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.24 });

  const carouselR = Math.min(w, d) * 0.44;
  const baseH = 1.2;
  const spindleH = h * 0.78;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(carouselR, carouselR * 1.05, baseH, 32), woodMat);
  base.position.set(0, -h / 2 + baseH / 2, 0);
  base.castShadow = true;
  group.add(base);

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, spindleH, 20), woodMat);
  spindle.position.set(0, -h / 2 + baseH + spindleH / 2, 0);
  spindle.castShadow = true;
  group.add(spindle);

  const finial = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.32, 12, 24), brassMat);
  finial.position.set(0, -h / 2 + baseH + spindleH + 1.2, 0);
  finial.castShadow = true;
  group.add(finial);

  const numJars = 6;
  const jarR = carouselR * 0.26;
  const jarH = h * 0.52;
  const ringDist = carouselR * 0.65;

  for (let j = 0; j < numJars; j++) {
    const angle = (j * Math.PI * 2) / numJars;
    const jx = Math.sin(angle) * ringDist;
    const jz = Math.cos(angle) * ringDist;
    const jy = -h / 2 + baseH + jarH / 2;

    const jarGroup = new THREE.Group();
    jarGroup.position.set(jx, jy, jz);

    const jar = new THREE.Mesh(new THREE.CylinderGeometry(jarR, jarR, jarH, 20), ceramicMat);
    jar.castShadow = true;
    jarGroup.add(jar);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(jarR * 1.04, jarR * 0.98, jarH * 0.22, 20), woodMat);
    cap.position.set(0, jarH / 2 + (jarH * 0.11), 0);
    cap.castShadow = true;
    jarGroup.add(cap);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(jarR * 1.02, jarR * 1.02, 1.0, 20), brassMat);
    band.position.set(0, 0, 0);
    jarGroup.add(band);

    group.add(jarGroup);
  }
}

// Culinary Herb Planters in Brass Tray
function buildHerbPlanters(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc5a059, metalness: 0.80, roughness: 0.35 });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.90 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x271a16, roughness: 0.95 });
  const basilMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.38, metalness: 0.03 });
  const basilStemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
  const rosemaryWoodMat = new THREE.MeshStandardMaterial({ color: 0x4a321d, roughness: 0.8 });
  const rosemaryMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.55 });
  const thymeMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 });

  const trayThick = 0.8;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(w, trayThick, d), brassMat);
  tray.position.set(0, -h / 2 + trayThick / 2, 0);
  tray.castShadow = true;
  group.add(tray);

  const trayRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), brassMat);
  trayRim.position.set(0, -h / 2 + trayThick + 0.25, 0);
  group.add(trayRim);

  const potR = Math.min(w / 7.2, d * 0.42);
  const potH = h * 0.46;
  const potXOffsets = [-w * 0.3, 0, w * 0.3];

  potXOffsets.forEach((px, idx) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(potR, potR * 0.72, potH, 24), clayMat);
    pot.position.set(px, -h / 2 + trayThick + potH / 2, 0);
    pot.castShadow = true;
    group.add(pot);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(potR, 0.35, 12, 24), clayMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, -h / 2 + trayThick + potH, 0);
    group.add(rim);

    const soil = new THREE.Mesh(new THREE.CircleGeometry(potR * 0.95, 20), soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(px, -h / 2 + trayThick + potH - 0.15, 0);
    group.add(soil);

    const potTopY = -h / 2 + trayThick + potH;

    if (idx === 0) {
      // POT 1: SWEET ITALIAN BASIL
      for (let s = 0; s < 4; s++) {
        const sa = (s * Math.PI * 2) / 4 + 0.3;
        const stemH = h * 0.36;
        const sx = px + Math.cos(sa) * (potR * 0.35);
        const sz = Math.sin(sa) * (potR * 0.35);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, stemH, 8), basilStemMat);
        stem.position.set(sx, potTopY + stemH / 2, sz);
        stem.rotation.z = Math.cos(sa) * 0.15;
        stem.rotation.x = Math.sin(sa) * 0.15;
        group.add(stem);

        for (let t = 0; t < 3; t++) {
          const ly = potTopY + stemH * (0.35 + t * 0.3);
          const tRot = sa + (t * Math.PI) / 2;
          [-1, 1].forEach((side) => {
            const leaf = new THREE.Mesh(new THREE.SphereGeometry(1.25, 8, 8), basilMat);
            leaf.scale.set(1.0, 0.28, 0.72);
            leaf.position.set(
              sx + Math.cos(tRot) * (side * 1.3),
              ly,
              sz + Math.sin(tRot) * (side * 1.3)
            );
            leaf.rotation.y = tRot;
            leaf.rotation.x = side * 0.32;
            leaf.castShadow = true;
            group.add(leaf);
          });
        }
      }
    } else if (idx === 1) {
      // POT 2: TUSCAN ROSEMARY
      for (let r = 0; r < 7; r++) {
        const ra = (r * Math.PI * 2) / 7;
        const stemH = h * 0.44;
        const rx = px + Math.cos(ra) * (potR * 0.4);
        const rz = Math.sin(ra) * (potR * 0.4);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, stemH, 8), rosemaryWoodMat);
        stem.position.set(rx, potTopY + stemH / 2, rz);
        stem.rotation.z = Math.cos(ra) * 0.18;
        stem.rotation.x = Math.sin(ra) * 0.18;
        group.add(stem);

        for (let w = 0; w < 5; w++) {
          const ny = potTopY + stemH * (0.25 + w * 0.16);
          for (let n = 0; n < 4; n++) {
            const na = ra + (n * Math.PI) / 2 + w * 0.4;
            const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 4), rosemaryMat);
            needle.position.set(
              rx + Math.cos(na) * 0.65,
              ny,
              rz + Math.sin(na) * 0.65
            );
            needle.rotation.z = Math.cos(na) * 0.6;
            needle.rotation.x = Math.sin(na) * 0.6;
            group.add(needle);
          }
        }
      }
    } else {
      // POT 3: FRENCH THYME
      for (let c = 0; c < 12; c++) {
        const ca = (c * Math.PI * 2) / 12;
        const dist = (c < 6 ? 0.35 : 0.75) * potR;
        const cx = px + Math.cos(ca) * dist;
        const cz = Math.sin(ca) * dist;
        const cy = potTopY + 1.1 + (c < 6 ? 1.0 : 0.3);

        const cluster = new THREE.Mesh(new THREE.SphereGeometry(potR * 0.45, 10, 8), thymeMat);
        cluster.scale.set(1.0, 0.65, 0.9);
        cluster.position.set(cx, cy, cz);
        cluster.castShadow = true;
        group.add(cluster);
      }
    }
  });
}
/* START LEGACY TAIL */
/*
  const vaseColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0xf0fdf4);
  const glassVaseMat = new THREE.MeshPhysicalMaterial({
    color: vaseColor,
    transmission: 0.88,
    transparent: true,
    opacity: 0.45,
    roughness: 0.06,
  });
  const vaseH = h * 0.55;
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.35, w * 0.25, vaseH, 24), glassVaseMat);
  vase.position.set(0, -h / 2 + vaseH / 2, 0);
  vase.castShadow = true;
  group.add(vase);

  const flowerMatPink = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.6 });
  const flowerMatWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });

  const bloomPositions = [
    { x: -2.5, y: -h / 2 + vaseH + 3, z: 0, mat: flowerMatPink, r: 3.2 },
    { x: 2.2, y: -h / 2 + vaseH + 4, z: 1.5, mat: flowerMatWhite, r: 3.0 },
    { x: 0, y: -h / 2 + vaseH + 5.5, z: -1.8, mat: flowerMatPink, r: 3.4 },
    { x: 2.5, y: -h / 2 + vaseH + 2.5, z: -1.2, mat: flowerMatWhite, r: 2.8 },
  ];

  bloomPositions.forEach((b) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, vaseH + 2, 8), stemMat);
    stem.position.set(b.x * 0.5, -h / 2 + vaseH / 2, b.z * 0.5);
    group.add(stem);

    const bloom = new THREE.Mesh(new THREE.SphereGeometry(b.r, 16, 16), b.mat);
    bloom.scale.set(1.0, 0.8, 1.0);
    bloom.position.set(b.x, b.y, b.z);
    bloom.castShadow = true;
    group.add(bloom);
  });
}

// Footed Carrara Marble Fruit Bowl
function _unusedOldBowlMesh(group: THREE.Group, w: number, h: number, d: number, obj?: DesignObject) {
  return; } function _oldDuplicateFruitBowl(group: any, w: number, h: number, d: number) { const bowlColor = obj?.finishColor ? new THREE.Color(obj.finishColor) : new THREE.Color(0xf8fafc);
  const bowlMat = new THREE.MeshStandardMaterial({ color: bowlColor, roughness: 0.25 });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.26, 2.5, 24), bowlMat);
  foot.position.set(0, -h / 2 + 1.25, 0);
  group.add(foot);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.24, 4.5, 32), bowlMat);
  bowl.position.set(0, -h / 2 + 4.75, 0);
  bowl.castShadow = true;
  group.add(bowl);

  const lemonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const appleMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.35 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });

  const fruits = [
    { x: -2.5, y: -h / 2 + 6.2, z: 0, mat: lemonMat, r: 2.0 },
    { x: 2.2, y: -h / 2 + 6.4, z: 1.2, mat: appleMat, r: 2.2 },
    { x: 0, y: -h / 2 + 6.8, z: -2.0, mat: orangeMat, r: 2.1 },
    { x: 0, y: -h / 2 + 8.2, z: 0, mat: lemonMat, r: 1.9 },
  ];

  fruits.forEach((f) => { return; }); }
*/
function _unusedStubWrap() {
  [].forEach(() => {
    // fruitMesh.position.set(f.x, f.y, f.z);
    // fruitMesh.castShadow = true;
    // group.add(fruitMesh);
  });
}

"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  DesignObject,
  DesignValidationIssue,
  RoomDimensions,
  WallOpening,
} from "@/modules/kitchen-rooms/types/design";
import {
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Maximize,
  ArrowLeftRight,
  X,
  Eye,
  Edit3,
  Copy,
  Scissors,
  ClipboardPaste,
  CopyPlus,
  Ungroup,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import {
  createProjectMaterialPreviewUrl,
  loadProjectMaterials,
  PROJECT_MATERIALS_UPDATED_EVENT,
  revokeProjectMaterialPreviewUrl,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import {
  stepOpeningAlongWalls,
  projectPointToRoomWalls,
  rotateOpeningToNextWall,
} from "@/modules/kitchen-rooms/lib/wall-navigation";
import {
  formatFeetInches,
  calculateRoomAreaSqFt,
  calculateRoomPerimeterLF,
} from "@/modules/kitchen-rooms/lib/design-engine/cad-math";
import { toast } from "sonner";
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
import type { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";

export interface Planner2DProps {
  dimensions: RoomDimensions;
  onUpdateDimensions?: (
    dims: RoomDimensions,
    objectShift?: { dx: number; dz: number },
  ) => void;
  openings: WallOpening[];
  objects: DesignObject[];
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  selectedOpeningId?: string | null;
  onSelectOpening?: (id: string | null) => void;
  onUpdateOpening?: (updated: WallOpening) => void;
  onDeleteOpening?: (id: string) => void;
  onAddOpening?: (opening: WallOpening) => void;
  onUpdateObject: (updated: DesignObject) => void;
  onDeleteObject: (id: string) => void;
  onAddDesignObject?: (obj: DesignObject) => void;
  /** A catalog card dropped on the plan; room coordinates in inches. */
  onDropCatalogItem?: (item: CatalogItem, roomX: number, roomZ: number) => void;
  cabinetColor?: string;
  wallColor?: string;
  wallDesign?: string;
  wallName?: string;
  floorColor?: string;
  floorDesign?: string;
  isActive?: boolean;
  zoomAction?: { type: "in" | "out" | "fit"; id: number } | null;
  onScaleChange?: (scalePct: number) => void;
  activeTool?: "view" | "move";
  lockViewport?: boolean;
  onContextMenuItem?: (payload: {
    objectId?: string;
    objectName: string;
    clientX: number;
    clientY: number;
  }) => void;
  onPickSceneTarget?: (payload: {
    objectId?: string;
    objectName?: string;
    point: { x: number; y: number; z: number; view: "2d"; label: string };
  }) => void;
  activeCommentPoint?: { x: number; y?: number; z?: number } | null;
  commentPins?: Array<{
    id: string;
    index: number;
    objectId?: string;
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
  activeValidationAlert?: DesignValidationIssue | null;
  onDismissAlert?: () => void;
  onSelectSurface?: (surface: "wall" | "floor" | "ceiling" | null) => void;
  roomType?: string;
  projectName?: string;
  projectId?: string;
  ceilingName?: string;
  ceilingCustomUploadId?: string;
  floorCustomUploadId?: string;
  countertopCustomUploadId?: string;
}

// Global persistent 2D view state: preserves pan and zoom across 2D, Split, 3D, and Elevation mode switches
let savedGlobal2DViewState: {
  scale: number;
  pan: { x: number; y: number };
  hasFitted: boolean;
} | null = null;

export function Planner2D({
  dimensions,
  onUpdateDimensions,
  openings,
  objects,
  selectedObjectId,
  onSelectObject,
  selectedOpeningId,
  onSelectOpening,
  onUpdateOpening,
  onDeleteOpening,
  onAddOpening,
  onUpdateObject,
  onDeleteObject,
  onAddDesignObject,
  onDropCatalogItem,
  cabinetColor = "#003f7d",
  wallColor = "#F8FAFC",
  wallDesign = "paint",
  wallName = "Soft Linen Gray",
  floorColor = "#D4B996",
  floorDesign = "hardwood_oak",
  isActive = true,
  zoomAction,
  onScaleChange,
  activeTool = "view",
  lockViewport = false,
  onContextMenuItem,
  onPickSceneTarget,
  activeCommentPoint,
  commentPins = [],
  activeValidationAlert,
  onDismissAlert,
  onSelectSurface,
  roomType,
  projectName,
  projectId,
  ceilingName,
  ceilingCustomUploadId,
  floorCustomUploadId,
  countertopCustomUploadId,
}: Planner2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [custom2DFloorImg, setCustom2DFloorImg] =
    useState<HTMLImageElement | null>(null);
  const [custom2DCeilingThumbUrl, setCustom2DCeilingThumbUrl] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!projectId) {
      setCustom2DFloorImg(null);
      setCustom2DCeilingThumbUrl(null);
      return;
    }
    let cancelled = false;
    const objectUrls: string[] = [];

    const refresh2DCustomSurfaces = async () => {
      try {
        const uploads = await loadProjectMaterials(projectId);
        if (cancelled) return;

        const floorUpload = uploads.find(
          (u) =>
            u.applied &&
            (u.itemType.toLowerCase() === "flooring" ||
              u.itemType.toLowerCase() === "tile"),
        );
        if (floorUpload && floorCustomUploadId) {
          const url = createProjectMaterialPreviewUrl(floorUpload);
          if (url.startsWith("blob:")) objectUrls.push(url);
          const img = new Image();
          img.onload = () => {
            if (!cancelled) setCustom2DFloorImg(img);
          };
          img.src = url;
        } else {
          setCustom2DFloorImg(null);
        }

        const ceilUpload = uploads.find(
          (u) => u.applied && u.itemType.toLowerCase().includes("ceiling"),
        );
        if (ceilUpload && ceilingCustomUploadId) {
          const url = createProjectMaterialPreviewUrl(ceilUpload);
          if (url.startsWith("blob:")) objectUrls.push(url);
          setCustom2DCeilingThumbUrl(url);
        } else {
          setCustom2DCeilingThumbUrl(null);
        }
      } catch {
        // Ignore non-fatal 2D custom surface load errors
      }
    };

    const handleUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ projectId?: string }>).detail;
      if (detail?.projectId === projectId) void refresh2DCustomSurfaces();
    };
    window.addEventListener(PROJECT_MATERIALS_UPDATED_EVENT, handleUpdated);
    void refresh2DCustomSurfaces();

    return () => {
      cancelled = true;
      window.removeEventListener(PROJECT_MATERIALS_UPDATED_EVENT, handleUpdated);
      objectUrls.forEach(revokeProjectMaterialPreviewUrl);
    };
  }, [projectId, floorCustomUploadId, ceilingCustomUploadId]);

  // Live CAD cursor coordinate tracking in room inches
  const [cursorRoomCoords, setCursorRoomCoords] = useState<{
    x: number;
    z: number;
  } | null>(null);

  // Viewport transforms (Pan & Zoom)
  const [scale, setScale] = useState<number>(() =>
    savedGlobal2DViewState ? savedGlobal2DViewState.scale : 2.6,
  ); // pixels per inch
  const scaleRef = useRef<number>(scale);
  const [pan, setPan] = useState<{ x: number; y: number }>(() =>
    savedGlobal2DViewState ? savedGlobal2DViewState.pan : { x: 120, y: 110 },
  );
  const panRef = useRef<{ x: number; y: number }>(pan);
  const lastCursorPosRef = useRef<{ x: number; y: number }>({ x: 450, y: 350 });
  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    panRef.current = pan;
    if (initialFitDoneRef.current) {
      savedGlobal2DViewState = {
        scale: scaleRef.current,
        pan,
        hasFitted: true,
      };
    }
  }, [pan]);

  useEffect(() => {
    scaleRef.current = scale;
    if (initialFitDoneRef.current) {
      savedGlobal2DViewState = { scale, pan: panRef.current, hasFitted: true };
    }
  }, [scale]);

  // Precision Zoom anchored directly at cursor position (screen coordinates)
  const zoomAtPoint = useCallback(
    (targetScreenX: number, targetScreenY: number, factor: number) => {
      const curScale = scaleRef.current;
      const curPan = panRef.current;
      const newScale = Math.max(1.0, Math.min(7.0, curScale * factor));
      if (Math.abs(newScale - curScale) < 0.001) return;

      const ratio = newScale / curScale;
      const newPanX = targetScreenX - (targetScreenX - curPan.x) * ratio;
      const newPanY = targetScreenY - (targetScreenY - curPan.y) * ratio;

      scaleRef.current = newScale;
      const newPan = { x: newPanX, y: newPanY };
      panRef.current = newPan;
      setScale(newScale);
      setPan(newPan);
    },
    [],
  );

  // 2D Interaction: Drag, drop, and resize are ALWAYS active all the time without enabling anything

  // Object dragging state
  const [draggingObjectId, setDraggingObjectId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  // Opening dragging state
  const [draggingOpeningId, setDraggingOpeningId] = useState<string | null>(
    null,
  );
  const [openingDragOffset, setOpeningDragOffset] = useState<number>(0);
  const openingDragOffsetRef = useRef<number>(0);
  const lastOpeningWallRef = useRef<string | null>(null);
  const wallItemCurrentWallRef = useRef<"north" | "south" | "east" | "west">(
    "north",
  );
  const wallItemGrabRatioRef = useRef<number>(0.5);

  // Wall & corner dragging & resizing state
  const [resizingWall, setResizingWall] = useState<
    "north" | "south" | "east" | "west" | null
  >(null);
  const [resizingCorner, setResizingCorner] = useState<
    "nw" | "ne" | "sw" | "se" | null
  >(null);
  const [wallDragStart, setWallDragStart] = useState<{
    mouseX: number;
    mouseY: number;
    initialW: number;
    initialL: number;
    initialPanX: number;
    initialPanY: number;
  }>({
    mouseX: 0,
    mouseY: 0,
    initialW: 0,
    initialL: 0,
    initialPanX: 0,
    initialPanY: 0,
  });
  const wallDragDeltaRef = useRef<{ dx: number; dz: number }>({ dx: 0, dz: 0 });

  // Object interactive resizing state
  const [resizingObjectHandle, setResizingObjectHandle] = useState<{
    objectId: string;
    handle: string;
    initialW: number;
    initialD: number;
    initialX: number;
    initialZ: number;
    startMouseX: number;
    startMouseY: number;
  } | null>(null);

  // Right-click custom context menu dropdown state
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    roomX: number;
    roomZ: number;
    targetObjectId: string | null;
    targetOpeningId?: string | null;
    targetSurface?: "wall" | "floor" | null;
    targetWallName?: "north" | "south" | "east" | "west" | null;
  } | null>(null);

  // Clipboard for copy & cut operations
  const [clipboard, setClipboard] = useState<{
    item: DesignObject;
    isCut: boolean;
  } | null>(null);

  const contextMenuRef = useRef<HTMLDivElement | null>(null);

  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;
  const initialFitDoneRef = useRef(Boolean(savedGlobal2DViewState?.hasFitted));

  // Fit room inside canvas viewport with comfortable clearance from top toolbars & side dimensions
  const fitToView = useCallback(() => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    if (clientWidth < 100 || clientHeight < 100) return;

    // Balanced clearance around room boundaries and dimension lines now that top toolbar is removed
    const marginTop = 60;
    const marginBottom = 60;
    const marginLeft = 60;
    const marginRight = 60;

    const availableW = clientWidth - (marginLeft + marginRight);
    const availableH = clientHeight - (marginTop + marginBottom);
    if (availableW <= 0 || availableH <= 0) return;

    const dims = dimensionsRef.current;
    const scaleX = availableW / dims.widthInches;
    const scaleY = availableH / dims.lengthInches;
    const optimalScale = Math.max(0.6, Math.min(scaleX, scaleY));

    const roomW = dims.widthInches * optimalScale;
    const roomH = dims.lengthInches * optimalScale;

    // Center horizontally within available width (offset by marginLeft)
    const centeredX = Math.round(marginLeft + (availableW - roomW) / 2);
    // Center vertically within available height (offset by marginTop)
    const centeredY = Math.round(marginTop + (availableH - roomH) / 2);

    scaleRef.current = optimalScale;
    setScale(optimalScale);
    const newPan = { x: centeredX, y: centeredY };
    panRef.current = newPan;
    setPan(newPan);
    initialFitDoneRef.current = true;
    if (!lockViewport) {
      savedGlobal2DViewState = {
        scale: optimalScale,
        pan: newPan,
        hasFitted: true,
      };
    }
  }, [lockViewport]);

  // Listen for external zoom / fit actions from bottom toolbar
  useEffect(() => {
    if (!zoomAction || lockViewport) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const targetX = rect ? rect.width / 2 : 450;
    const targetY = rect ? rect.height / 2 : 350;

    if (zoomAction.type === "in") {
      zoomAtPoint(targetX, targetY, 1.25);
    } else if (zoomAction.type === "out") {
      zoomAtPoint(targetX, targetY, 0.8);
    } else if (zoomAction.type === "fit") {
      fitToView();
    }
  }, [zoomAction, zoomAtPoint, fitToView]);

  // Auto-pan to center the landmark point in 2D when an alert is highlighted
  useEffect(() => {
    if (!activeValidationAlert || !containerRef.current) return;
    let targetX = activeValidationAlert.point?.x;
    let targetZ = activeValidationAlert.point?.z;

    if (targetX === undefined || targetZ === undefined) {
      if (activeValidationAlert.objectId) {
        const obj = objects.find(
          (o) => o.id === activeValidationAlert.objectId,
        );
        if (obj) {
          targetX = obj.position.x + (obj.dimensions?.width || 24) / 2;
          targetZ = obj.position.z + (obj.dimensions?.depth || 24) / 2;
        }
      }
    }

    if (targetX !== undefined && targetZ !== undefined) {
      const { clientWidth, clientHeight } = containerRef.current;
      const centeredPanX = clientWidth / 2 - targetX * scale;
      const centeredPanY = clientHeight / 2 - targetZ * scale;
      panRef.current = { x: centeredPanX, y: centeredPanY };
      setPan({ x: centeredPanX, y: centeredPanY });
    }
  }, [activeValidationAlert, scale, objects]);

  const lastReportedScalePct = useRef<number>(-1);
  useEffect(() => {
    if (onScaleChange) {
      const pct = Math.round((scale / 2.6) * 100);
      if (pct !== lastReportedScalePct.current) {
        lastReportedScalePct.current = pct;
        onScaleChange(pct);
      }
    }
  }, [scale, onScaleChange]);

  // Container size tracking via ResizeObserver for instant crisp redraws on mode switch (2D / Split)
  const [containerSize, setContainerSize] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let prevW = 0;
    let prevH = 0;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (
          width > 100 &&
          height > 100 &&
          (Math.abs(width - prevW) > 5 || Math.abs(height - prevH) > 5)
        ) {
          const wasHidden = prevW === 0 || prevH === 0;
          setContainerSize({ width, height });
          if (lockViewport) {
            fitToView();
            initialFitDoneRef.current = true;
          } else if (!initialFitDoneRef.current && !savedGlobal2DViewState) {
            fitToView();
            initialFitDoneRef.current = true;
          } else if (prevW > 0 && prevH > 0 && !wasHidden) {
            // Keep the exact same room focus point at the center of the resized viewport
            const deltaW = (width - prevW) / 2;
            const deltaH = (height - prevH) / 2;
            setPan((prevPan) => {
              const updatedPan = {
                x: Math.round(prevPan.x + deltaW),
                y: Math.round(prevPan.y + deltaH),
              };
              panRef.current = updatedPan;
              if (savedGlobal2DViewState) {
                savedGlobal2DViewState.pan = updatedPan;
              }
              return updatedPan;
            });
          }
          prevW = width;
          prevH = height;
        }
      }
    });

    ro.observe(container);
    return () => ro.disconnect();
  }, [fitToView, lockViewport]);

  useEffect(() => {
    if (isActive) {
      if (
        lockViewport ||
        (!initialFitDoneRef.current && !savedGlobal2DViewState)
      ) {
        const t = setTimeout(() => {
          fitToView();
          initialFitDoneRef.current = true;
        }, 60);
        return () => clearTimeout(t);
      }
    }
  }, [isActive, fitToView, lockViewport]);

  // Transform between Screen coordinates and Room (Inches) coordinates
  const screenToRoom = useCallback(
    (screenX: number, screenY: number) => {
      const roomX = (screenX - pan.x) / scale;
      const roomZ = (screenY - pan.y) / scale;
      return { x: roomX, z: roomZ };
    },
    [pan, scale],
  );

  const roomToScreen = useCallback(
    (roomX: number, roomZ: number) => {
      const screenX = roomX * scale + pan.x;
      const screenY = roomZ * scale + pan.y;
      return { x: screenX, y: screenY };
    },
    [pan, scale],
  );

  // Check if point hits a wall opening (door or window) or its door swing arc
  const getOpeningAtPoint = useCallback(
    (roomX: number, roomZ: number) => {
      const pad = 14; // In inches for easy clicking
      for (let i = openings.length - 1; i >= 0; i--) {
        const op = openings[i];
        const opW = op.widthInches || op.width || 36;
        const curOffset =
          typeof op.offsetInches === "number"
            ? op.offsetInches
            : (op.offset ?? 0);

        if (op.wall === "north") {
          if (
            roomX >= curOffset - 4 &&
            roomX <= curOffset + opW + 4 &&
            roomZ >= -pad &&
            roomZ <= pad + (op.type === "door" ? opW : 0)
          ) {
            return op;
          }
        } else if (op.wall === "south") {
          if (
            roomX >= curOffset - 4 &&
            roomX <= curOffset + opW + 4 &&
            roomZ >=
              dimensions.lengthInches - pad - (op.type === "door" ? opW : 0) &&
            roomZ <= dimensions.lengthInches + pad
          ) {
            return op;
          }
        } else if (op.wall === "west") {
          if (
            roomZ >= curOffset - 4 &&
            roomZ <= curOffset + opW + 4 &&
            roomX >= -pad &&
            roomX <= pad + (op.type === "door" ? opW : 0)
          ) {
            return op;
          }
        } else if (op.wall === "east") {
          if (
            roomZ >= curOffset - 4 &&
            roomZ <= curOffset + opW + 4 &&
            roomX >=
              dimensions.widthInches - pad - (op.type === "door" ? opW : 0) &&
            roomX <= dimensions.widthInches + pad
          ) {
            return op;
          }
        }
      }
      return null;
    },
    [openings, dimensions],
  );

  // Helper to convert inches to architectural feet & inches
  const formatFeetInches = useCallback((totalInches: number): string => {
    const rounded = Math.round(totalInches);
    const ft = Math.floor(rounded / 12);
    const inch = rounded % 12;
    if (inch === 0) return `${ft}' 0" (${rounded}")`;
    return `${ft}' ${inch}" (${rounded}")`;
  }, []);

  // Check if a specific wall is active in current layout
  const isWallActive = useCallback(
    (wall: "north" | "south" | "east" | "west") => {
      if (dimensions.activeWalls) {
        return Boolean(dimensions.activeWalls[wall]);
      }
      return dimensions.layoutType !== "empty";
    },
    [dimensions.layoutType, dimensions.activeWalls],
  );

  const hasAnyWall =
    isWallActive("north") ||
    isWallActive("south") ||
    isWallActive("east") ||
    isWallActive("west");

  // Check if point hits a room corner for resizing both dimensions simultaneously
  const getCornerAtPoint = useCallback(
    (roomX: number, roomZ: number): "nw" | "ne" | "sw" | "se" | null => {
      if (!hasAnyWall) return null;
      const pad = 18; // in inches
      const distSq = (x1: number, z1: number, x2: number, z2: number) =>
        (x1 - x2) ** 2 + (z1 - z2) ** 2;

      if (distSq(roomX, roomZ, 0, 0) <= pad * pad) return "nw";
      if (distSq(roomX, roomZ, dimensions.widthInches, 0) <= pad * pad)
        return "ne";
      if (distSq(roomX, roomZ, 0, dimensions.lengthInches) <= pad * pad)
        return "sw";
      if (
        distSq(roomX, roomZ, dimensions.widthInches, dimensions.lengthInches) <=
        pad * pad
      )
        return "se";
      return null;
    },
    [dimensions.widthInches, dimensions.lengthInches, hasAnyWall],
  );

  // Check if point hits an outer wall boundary for interactive resizing
  const getWallAtPoint = useCallback(
    (
      roomX: number,
      roomZ: number,
    ): "north" | "south" | "east" | "west" | null => {
      if (!hasAnyWall) return null;
      const pad = 12; // inches
      if (
        isWallActive("north") &&
        roomZ >= -pad &&
        roomZ <= pad &&
        roomX >= 0 &&
        roomX <= dimensions.widthInches
      ) {
        return "north";
      }
      if (
        isWallActive("south") &&
        roomZ >= dimensions.lengthInches - pad &&
        roomZ <= dimensions.lengthInches + pad &&
        roomX >= 0 &&
        roomX <= dimensions.widthInches
      ) {
        return "south";
      }
      if (
        isWallActive("west") &&
        roomX >= -pad &&
        roomX <= pad &&
        roomZ >= 0 &&
        roomZ <= dimensions.lengthInches
      ) {
        return "west";
      }
      if (
        isWallActive("east") &&
        roomX >= dimensions.widthInches - pad &&
        roomX <= dimensions.widthInches + pad &&
        roomZ >= 0 &&
        roomZ <= dimensions.lengthInches
      ) {
        return "east";
      }
      return null;
    },
    [dimensions, isWallActive, hasAnyWall],
  );

  // Check if point is inside an object (testing topmost visual objects first)
  const getObjectAtPoint = useCallback(
    (roomX: number, roomZ: number) => {
      // Sort so topmost visual objects come LAST in sortedByTop (checked first in reverse loop)
      const sortedByTop = [...objects].sort((a, b) => {
        const aY = typeof a.position.y === "number" ? a.position.y : 0;
        const bY = typeof b.position.y === "number" ? b.position.y : 0;
        if (Math.abs(aY - bY) > 0.1) return aY - bY;

        const aIsDecor = isCountertopItem(a) || isWallDecorItem(a);
        const bIsDecor = isCountertopItem(b) || isWallDecorItem(b);
        if (aIsDecor && !bIsDecor) return 1;
        if (!aIsDecor && bIsDecor) return -1;

        const aArea = a.dimensions.width * a.dimensions.depth;
        const bArea = b.dimensions.width * b.dimensions.depth;
        return bArea - aArea; // Smaller area comes last (checked first)
      });

      for (let i = sortedByTop.length - 1; i >= 0; i--) {
        const obj = sortedByTop[i];
        const isRotated = obj.rotation === 90 || obj.rotation === 270;
        const w = isRotated ? obj.dimensions.depth : obj.dimensions.width;
        const d = isRotated ? obj.dimensions.width : obj.dimensions.depth;
        const isWall =
          obj.category === "wall" ||
          obj.catalogId.includes("wall") ||
          obj.name.toLowerCase().includes("wall");
        const isDecor = isCountertopItem(obj) || isWallDecorItem(obj);
        const pad = isDecor
          ? 12
          : isWall
            ? 16
            : Math.max(4, (14 - Math.min(w, d)) / 2);

        const rawX = obj.position.x;
        const rawZ = obj.position.z;

        if (
          roomX >= rawX - pad &&
          roomX <= rawX + w + pad &&
          roomZ >= rawZ - pad &&
          roomZ <= rawZ + d + pad
        ) {
          return obj;
        }
      }
      return null;
    },
    [objects],
  );

  // Check if point hits an interactive resize handle of an object
  const getObjectResizeHandleAtPoint = useCallback(
    (roomX: number, roomZ: number, obj: DesignObject): string | null => {
      const isRot = obj.rotation === 90 || obj.rotation === 270;
      const w = isRot ? obj.dimensions.depth : obj.dimensions.width;
      const d = isRot ? obj.dimensions.width : obj.dimensions.depth;
      const x = obj.position.x;
      const z = obj.position.z;

      // Screen-accurate hit radius (~9px) converted to room inches.
      // Capped to at most 25% of item's dimension so the middle of the item is always the move/drag zone.
      const curScale = scaleRef.current || 2.6;
      const pad = Math.min(Math.max(1.5, 9 / curScale), Math.min(w, d) * 0.25);

      const handles = [
        { id: "e", x: x + w, z: z + d / 2 },
        { id: "w", x: x, z: z + d / 2 },
        { id: "s", x: x + w / 2, z: z + d },
        { id: "n", x: x + w / 2, z: z },
        { id: "se", x: x + w, z: z + d },
        { id: "sw", x: x, z: z + d },
        { id: "ne", x: x + w, z: z },
        { id: "nw", x: x, z: z },
      ];

      for (const h of handles) {
        const dx = roomX - h.x;
        const dz = roomZ - h.z;
        if (dx * dx + dz * dz <= pad * pad) {
          return h.id;
        }
      }
      return null;
    },
    [],
  );

  // -------------------------------------------------------------
  // Main Canvas Render Loop (High-DPI 110° Top-Down Axonometric)
  // -------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width =
      containerSize.width || containerRef.current?.clientWidth || 900;
    const height =
      containerSize.height || containerRef.current?.clientHeight || 650;

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 1. Canvas Dot Grid Background
    const dotSpacing = 24;
    ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
    for (let x = 12; x < width; x += dotSpacing) {
      for (let y = 12; y < height; y += dotSpacing) {
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.save();
    ctx.translate(pan.x, pan.y);

    const roomW = dimensions.widthInches * scale;
    const roomL = dimensions.lengthInches * scale;
    const wallThick = 5.5 * scale;
    // 2. Room Floor or Empty Canvas Clean Slate
    if (hasAnyWall) {
      ctx.save();
      // Pure White 2D CAD Blueprint Floor (Clean Professional Architectural Standard)
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, roomW, roomL);

      if (custom2DFloorImg && floorCustomUploadId) {
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.drawImage(custom2DFloorImg, 0, 0, roomW, roomL);
        ctx.restore();
      }

      // Clip subtle architectural monochrome grid strictly inside room perimeter
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, roomW, roomL);
      ctx.clip();

      const tileSize = 24 * scale; // 24" standard architectural grid
      ctx.strokeStyle = "rgba(15, 23, 42, 0.06)";
      ctx.lineWidth = 0.8;
      for (let x = tileSize; x < roomW; x += tileSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, roomL);
        ctx.stroke();
      }
      for (let y = tileSize; y < roomL; y += tileSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(roomW, y);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    // Helper: Rounded Rectangle
    const drawRoundedRect = (
      c: CanvasRenderingContext2D,
      rx: number,
      ry: number,
      rw: number,
      rh: number,
      radius: number,
    ) => {
      c.beginPath();
      c.moveTo(rx + radius, ry);
      c.lineTo(rx + rw - radius, ry);
      c.quadraticCurveTo(rx + rw, ry, rx + rw, ry + radius);
      c.lineTo(rx + rw, ry + rh - radius);
      c.quadraticCurveTo(rx + rw, ry + rh, rx + rw - radius, ry + rh);
      c.lineTo(rx + radius, ry + rh);
      c.quadraticCurveTo(rx, ry + rh, rx, ry + rh - radius);
      c.lineTo(rx, ry + radius);
      c.quadraticCurveTo(rx, ry, rx + radius, ry);
      c.closePath();
    };

    // Helper: 3-Hole Widespread Bathroom Faucet
    const drawWidespreadFaucet = (fx: number, fy: number) => {
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#334155";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy + 7);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx - 6, fy, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = "#64748b";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + 6, fy, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = "#64748b";
      ctx.fill();
    };

    // Helper: Oval Undermount Ceramic Basin
    const drawOvalBasin = (bx: number, by: number, bw: number, bh: number) => {
      const ocx = bx + bw / 2;
      const ocy = by + bh / 2;
      const basinGrad = ctx.createRadialGradient(
        ocx - bw * 0.15,
        ocy - bh * 0.15,
        2,
        ocx,
        ocy,
        bw / 2,
      );
      basinGrad.addColorStop(0, "#ffffff");
      basinGrad.addColorStop(0.7, "#ffffff");
      basinGrad.addColorStop(1, "#ffffff");

      ctx.beginPath();
      ctx.ellipse(ocx, ocy, bw / 2, bh / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = basinGrad;
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ocx, ocy, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#64748b";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ocx, ocy, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
    };

    // Helper: Simple Clean Architectural Counter/Bar Stool & Chair
    const drawLuxuryStool = (
      cx: number,
      cy: number,
      radius: number,
      backrestSide: "east" | "west" | "north" | "south" | "none" = "east",
    ) => {
      ctx.save();

      // 1. Subtle soft architectural shadow
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.08)";
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.restore();

      // 2. Clean architectural seat disc (pure white with crisp outline)
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 3. Simple clean curved backrest arc (standard architectural floor plan symbol)
      if (backrestSide !== "none") {
        let startAngle = -Math.PI / 2.3;
        let endAngle = Math.PI / 2.3;
        if (backrestSide === "west") {
          startAngle = Math.PI / 2 + Math.PI / 8;
          endAngle = (3 * Math.PI) / 2 - Math.PI / 8;
        } else if (backrestSide === "north") {
          startAngle = Math.PI + Math.PI / 8;
          endAngle = 2 * Math.PI - Math.PI / 8;
        } else if (backrestSide === "south") {
          startAngle = Math.PI / 8;
          endAngle = Math.PI - Math.PI / 8;
        }

        ctx.beginPath();
        ctx.arc(cx, cy, radius + 2.5, startAngle, endAngle, false);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      ctx.restore();
    };

    // Helper: 110° Front Face Reveal (Door/Drawer elevation + Countertop bevel + Toe-kick)
    const draw110FrontReveal = (
      fx: number,
      fy: number,
      fw: number,
      revealH: number = 8.5,
      type: "doors" | "drawers" | "vanity" | "island" = "doors",
    ) => {
      ctx.save();
      // 1. Countertop Edge Bevel (Top 2.5px)
      const bevelGrad = ctx.createLinearGradient(fx, fy, fx, fy + 2.5);
      bevelGrad.addColorStop(0, "#ffffff");
      bevelGrad.addColorStop(1, "#ffffff");
      ctx.fillStyle = bevelGrad;
      ctx.fillRect(fx, fy, fw, 2.5);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 0.7;
      ctx.strokeRect(fx, fy, fw, 2.5);

      // 2. Cabinet Face / Shaker Front (Middle height)
      const faceY = fy + 2.5;
      const faceH = Math.max(3, revealH - 4.5);
      const faceGrad = ctx.createLinearGradient(fx, faceY, fx, faceY + faceH);
      faceGrad.addColorStop(0, "#ffffff");
      faceGrad.addColorStop(1, "#ffffff");
      ctx.fillStyle = faceGrad;
      ctx.fillRect(fx, faceY, fw, faceH);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(fx, faceY, fw, faceH);

      // 3. Hardware Pulls & Door/Drawer Separations
      if (type === "drawers") {
        const dH = faceH / 3;
        for (let i = 0; i < 3; i++) {
          const dy = faceY + i * dH;
          ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
          ctx.lineWidth = 0.6;
          ctx.strokeRect(fx + 2, dy + 0.5, fw - 4, dH - 1);
          ctx.fillStyle = "#334155";
          ctx.fillRect(fx + fw * 0.28, dy + dH * 0.45, fw * 0.44, 1.2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(fx + fw * 0.28, dy + dH * 0.45, fw * 0.44, 0.4);
        }
      } else if (type === "vanity") {
        if (fw >= 52 * scale) {
          // Double Vanity: Left Sink Doors + Center 3-Drawer Bank + Right Sink Doors
          const centerBankW = Math.min(18 * scale, fw * 0.26);
          const sideW = (fw - centerBankW) / 2;
          const bankX = fx + sideW;

          // Center 3 Drawers
          const dH = faceH / 3;
          for (let i = 0; i < 3; i++) {
            const dy = faceY + i * dH;
            ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(bankX + 1, dy + 0.5, centerBankW - 2, dH - 1);
            ctx.fillStyle = "#334155";
            ctx.fillRect(
              bankX + centerBankW * 0.25,
              dy + dH * 0.45,
              centerBankW * 0.5,
              1.2,
            );
          }

          // Left & Right Doors
          [fx + sideW / 2, fx + fw - sideW / 2].forEach((midX) => {
            ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(midX, faceY);
            ctx.lineTo(midX, faceY + faceH);
            ctx.stroke();

            ctx.fillStyle = "#334155";
            ctx.fillRect(midX - 2.8, faceY + 1.2, 1.0, faceH - 2.4);
            ctx.fillRect(midX + 1.8, faceY + 1.2, 1.0, faceH - 2.4);
          });
        } else if (fw >= 40 * scale) {
          // 48" Single Vanity: Dual Side 3-Drawer Banks + Center Sink Doors
          const bankW = Math.min(13 * scale, fw * 0.27);
          const centerW = fw - bankW * 2;
          const dH = faceH / 3;

          [fx, fx + fw - bankW].forEach((bx) => {
            for (let i = 0; i < 3; i++) {
              const dy = faceY + i * dH;
              ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
              ctx.lineWidth = 0.5;
              ctx.strokeRect(bx + 1, dy + 0.5, bankW - 2, dH - 1);
              ctx.fillStyle = "#334155";
              ctx.fillRect(
                bx + bankW * 0.22,
                dy + dH * 0.45,
                bankW * 0.56,
                1.1,
              );
            }
          });

          const centerMidX = fx + fw / 2;
          ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(centerMidX, faceY);
          ctx.lineTo(centerMidX, faceY + faceH);
          ctx.stroke();

          ctx.fillStyle = "#334155";
          ctx.fillRect(centerMidX - 2.5, faceY + 1.2, 1.0, faceH - 2.4);
          ctx.fillRect(centerMidX + 1.5, faceY + 1.2, 1.0, faceH - 2.4);
        } else {
          // Top False Drawer + Lower Doors
          const fauxH = Math.min(faceH * 0.3, 3);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
          ctx.lineWidth = 0.6;
          ctx.strokeRect(fx + 1, faceY + 0.5, fw - 2, fauxH);

          const midX = fx + fw / 2;
          ctx.beginPath();
          ctx.moveTo(midX, faceY + fauxH);
          ctx.lineTo(midX, faceY + faceH);
          ctx.stroke();

          ctx.fillStyle = "#334155";
          ctx.fillRect(
            midX - 2.8,
            faceY + fauxH + 1.0,
            1.0,
            faceH - fauxH - 2.0,
          );
          ctx.fillRect(
            midX + 1.8,
            faceY + fauxH + 1.0,
            1.0,
            faceH - fauxH - 2.0,
          );
        }
      } else {
        // Standard Base Cabinet: Top Cutlery Drawer + Lower Shaker Doors
        const drawerH = Math.min(faceH * 0.32, 3.2);
        const lowerH = faceH - drawerH;

        // Top Drawer with Centered Horizontal Pull
        ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(fx + 1.5, faceY + 0.5, fw - 3, drawerH - 0.5);
        ctx.fillStyle = "#334155";
        ctx.fillRect(fx + fw * 0.32, faceY + drawerH * 0.42, fw * 0.36, 1.0);

        // Lower Doors
        if (fw > 26 * scale) {
          const midX = fx + fw / 2;
          ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(midX, faceY + drawerH);
          ctx.lineTo(midX, faceY + faceH);
          ctx.stroke();

          ctx.fillStyle = "#334155";
          ctx.fillRect(midX - 3.2, faceY + drawerH + 1.0, 1.0, lowerH - 2.0);
          ctx.fillRect(midX + 2.2, faceY + drawerH + 1.0, 1.0, lowerH - 2.0);
        } else {
          ctx.fillStyle = "#334155";
          ctx.fillRect(fx + fw - 4, faceY + drawerH + 1.0, 1.0, lowerH - 2.0);
        }
      }

      // 4. Recessed Toe-Kick Cavity Shadow (Bottom 2px)
      const toeKickY = faceY + faceH;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(fx + 2, toeKickY, fw - 4, 2);

      ctx.restore();
    };

    // Helper: Modern Ergonomic Dining Chair in 2D with rotatable cushion and curved backrest
    const drawModernChair2D = (
      cx: number,
      cy: number,
      cw: number,
      cd: number,
      facingAngle: number,
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(facingAngle);

      const halfW = cw / 2;
      const halfD = cd / 2;

      // Pure White and Black American Architectural CAD Dining Chair
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.4;

      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(-halfW, -halfD, cw, cd, 3);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-halfW, -halfD, cw, cd);
        ctx.strokeRect(-halfW, -halfD, cw, cd);
      }

      // 4 solid dark corner leg posts in CAD charcoal
      ctx.fillStyle = "#0f172a";
      [
        [-halfW + 3, -halfD + 3],
        [halfW - 3, -halfD + 3],
        [-halfW + 3, halfD - 3],
        [halfW - 3, halfD - 3],
      ].forEach(([lx, ly]) => {
        ctx.beginPath();
        ctx.arc(lx, ly, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Curved line in the direction of the table sitting
      ctx.beginPath();
      ctx.moveTo(-halfW + 3, -halfD + 4);
      ctx.quadraticCurveTo(0, halfD * 0.45, halfW - 3, -halfD + 4);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.restore();
    };

    // 4. Draw All Placed Design Objects (Sorted by Z-layer & elevation so items on top are always visible)
    const sortedObjects = [...objects].sort((a, b) => {
      // Dragging object should always render on top of other objects during drag
      if (draggingObjectId) {
        if (a.id === draggingObjectId) return 1;
        if (b.id === draggingObjectId) return -1;
      }

      // 2. PRIMARY SORT: Elevation (Y position). Items at higher elevation MUST ALWAYS render ON TOP of items below them!
      const aY = typeof a.position.y === "number" ? a.position.y : 0;
      const bY = typeof b.position.y === "number" ? b.position.y : 0;
      if (Math.abs(aY - bY) > 0.1) return aY - bY;

      // 3. SECONDARY SORT: Countertop items & tabletop decor on top of base furniture
      const aIsDecor = isCountertopItem(a);
      const bIsDecor = isCountertopItem(b);
      if (aIsDecor && !bIsDecor) return 1;
      if (!aIsDecor && bIsDecor) return -1;

      // 4. TERTIARY SORT: Smaller area on top of larger base area (e.g. countertop slab/sink on base cabinet)
      const aArea = a.dimensions.width * a.dimensions.depth;
      const bArea = b.dimensions.width * b.dimensions.depth;
      if (aArea !== bArea) return bArea - aArea;

      // 5. Selected object on top ONLY if at the same elevation level! Never allow a bottom item to render over an item stacked on top of it!
      if (a.id === selectedObjectId) return 1;
      if (b.id === selectedObjectId) return -1;
      return 0;
    });

    sortedObjects.forEach((obj) => {
      if (!ctx) return;
      const isRotated = obj.rotation === 90 || obj.rotation === 270;
      const w =
        (isRotated ? obj.dimensions.depth : obj.dimensions.width) * scale;
      const d =
        (isRotated ? obj.dimensions.width : obj.dimensions.depth) * scale;
      const shiftX =
        resizingWall || resizingCorner ? wallDragDeltaRef.current.dx : 0;
      const shiftZ =
        resizingWall || resizingCorner ? wallDragDeltaRef.current.dz : 0;

      const rawX = obj.position.x;
      const rawZ = obj.position.z;

      const x = (rawX + shiftX) * scale;
      const y = (rawZ + shiftZ) * scale;
      const isSelected = obj.id === selectedObjectId;

      ctx.save();

      // Check item categorization
      const isFridge =
        obj.catalogId.includes("fridge") ||
        (obj as any).renderType === "appliance_fridge" ||
        obj.name.toLowerCase().includes("refrigerator");
      const isCooktop =
        (obj as any).renderType === "appliance_cooktop" ||
        obj.catalogId.includes("cooktop") ||
        obj.catalogId.includes("range-36") ||
        obj.name.toLowerCase().includes("cooktop");
      const isGasRange =
        !isCooktop &&
        (obj.catalogId.includes("range-30") ||
          (obj as any).renderType === "appliance_range" ||
          obj.name.toLowerCase().includes("gas range") ||
          obj.name.toLowerCase().includes("pro-style gas"));
      const isDishwasher =
        obj.catalogId.includes("dishwasher") ||
        (obj as any).renderType === "appliance_dishwasher" ||
        obj.name.includes("Dishwasher") ||
        obj.name.includes("(DW)");
      const isMicrowave =
        (obj.catalogId.includes("micro") ||
          (obj as any).renderType === "appliance_microwave" ||
          obj.name.toLowerCase().includes("microwave")) &&
        !isChimneyItem(obj);
      const isHood = isChimneyItem(obj);
      const isDoubleSink =
        obj.catalogId.includes("double") ||
        obj.catalogId === "base-sink-36" ||
        (obj as any).renderType === "sink_double";
      const isApronSink =
        obj.catalogId.includes("apron") ||
        (obj as any).renderType === "sink_apron";
      const isPrepSink =
        obj.catalogId.includes("prep") ||
        (obj as any).renderType === "sink_prep" ||
        (obj.dimensions.width <= 20 &&
          (obj.catalogId.includes("sink") || obj.category === "sink_faucet"));
      const isSingleSink =
        !isPrepSink &&
        !isApronSink &&
        !isDoubleSink &&
        (obj.catalogId.includes("single") ||
          obj.catalogId.includes("32") ||
          (obj as any).renderType === "sink_single" ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("single")) ||
          obj.category === "sink_faucet");
      const isLinen =
        (obj.catalogId || "").toLowerCase().includes("linen") ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("linen"));
      const isVanity =
        !isLinen &&
        (obj.category === "vanity" ||
          ((obj.catalogId || "").toLowerCase().includes("vanity") &&
            !(obj.catalogId || "").toLowerCase().includes("linen")));
      const isBathtub = obj.catalogId.includes("tub");
      const isShower = obj.catalogId.includes("shower");
      const isToilet = obj.catalogId.includes("toilet");
      const isTowelRack = obj.catalogId.includes("towel");
      const isDiningSet =
        (obj as any).renderType?.includes("dining_set") ||
        obj.catalogId.includes("set") ||
        obj.subcategory === "dining_set" ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("dining set")) ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("bistro set")) ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("table +"));
      const isStool =
        !isDiningSet &&
        (obj.catalogId.includes("stool") ||
          (obj as any).renderType === "furniture_stool");
      const isDiningChair =
        !isDiningSet &&
        (obj.catalogId.includes("chair") ||
          (obj as any).renderType === "chair_dining");
      const isDiningTable =
        !isDiningSet &&
        obj.category !== "decor" &&
        (obj as any).renderType !== "decor_vase" &&
        !obj.catalogId.includes("flower") &&
        !obj.catalogId.includes("vase") &&
        !obj.catalogId.includes("decor") &&
        (obj.catalogId.includes("dining-table") ||
          obj.catalogId.includes("table-dining") ||
          obj.catalogId.includes("table") ||
          (obj as any).renderType?.includes("table"));
      const isIslandPrep =
        obj.catalogId.includes("prep-table") ||
        obj.catalogId.includes("island-prep");
      const isIsland =
        obj.category === "island_cabinet" || obj.catalogId.includes("island");
      const isPillar =
        (obj.category as any) === "pillar" ||
        obj.catalogId.includes("pillar") ||
        obj.catalogId.includes("column") ||
        obj.catalogId.includes("bumpout") ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("pillar")) ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("column"));
      const isRoundColumn =
        isPillar &&
        (obj.catalogId.includes("round") || obj.catalogId.includes("column"));
      const isTall =
        !isPillar &&
        (obj.category === "tall_cabinet" ||
          obj.catalogId.includes("tall") ||
          obj.catalogId.includes("pantry") ||
          obj.catalogId.includes("linen") ||
          isLinen);
      const isWallCab =
        obj.category === "wall_cabinet" || obj.catalogId.includes("wall");
      const isGlassWallCab =
        isWallCab &&
        (obj.doorStyle === "glass_inset" ||
          obj.catalogId.includes("glass") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("glass")));
      const isOpenWallCab =
        isWallCab &&
        ((obj.doorStyle as any) === "open_shelf" ||
          obj.catalogId.includes("open") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("open")));
      const isDrawerBase =
        (obj.catalogId || "").toLowerCase().includes("drawer") ||
        (obj.name || "").toLowerCase().includes("drawer") ||
        (obj.id || "").toLowerCase().includes("drawer") ||
        (obj.catalogId || "").toLowerCase().includes("db24") ||
        (obj.catalogId || "").toLowerCase().includes("db30");
      const isCornerBase = obj.catalogId.includes("corner");
      const isPlant =
        (obj.category as any) === "plant" ||
        (obj as any).renderType === "decor_plant" ||
        obj.catalogId.includes("plant") ||
        obj.catalogId.includes("fig") ||
        obj.catalogId.includes("leaf") ||
        obj.catalogId.includes("fiddle") ||
        obj.catalogId.includes("monstera") ||
        obj.catalogId.includes("bonsai") ||
        obj.catalogId.includes("paradise") ||
        obj.catalogId.includes("bop") ||
        obj.catalogId.includes("snake") ||
        (Boolean(obj.name) &&
          (obj.name.toLowerCase().includes("plant") ||
            obj.name.toLowerCase().includes("fig") ||
            obj.name.toLowerCase().includes("bonsai") ||
            obj.name.toLowerCase().includes("monstera") ||
            obj.name.toLowerCase().includes("paradise") ||
            obj.name.toLowerCase().includes("snake")));
      const isVase =
        (obj as any).renderType === "decor_vase" ||
        obj.catalogId.includes("flower") ||
        obj.catalogId.includes("vase") ||
        obj.catalogId.includes("olive") ||
        obj.catalogId.includes("pampas") ||
        (Boolean(obj.name) &&
          (obj.name.toLowerCase().includes("flower") ||
            obj.name.toLowerCase().includes("vase") ||
            obj.name.toLowerCase().includes("olive") ||
            obj.name.toLowerCase().includes("pampas")));
      const isFruitBowl =
        obj.catalogId.includes("fruit") || obj.catalogId.includes("bowl");
      const isCharcuterie =
        obj.catalogId.includes("board") ||
        obj.catalogId.includes("charcuterie") ||
        (obj as any).renderType === "decor_board";
      const isCandles =
        obj.catalogId.includes("candle") ||
        (obj as any).renderType === "decor_candles";
      const isHerbs =
        obj.catalogId.includes("herb") ||
        (obj as any).renderType === "decor_herbs";
      const isCookware =
        obj.catalogId.includes("cookware") || obj.catalogId.includes("cook");
      const isSpice = obj.catalogId.includes("spice");
      const isMirror =
        obj.catalogId.includes("mirror") ||
        (obj as any).renderType === "bath_mirror" ||
        (Boolean(obj.name) && obj.name.toLowerCase().includes("mirror"));
      const isRoundMirror =
        isMirror &&
        (obj.catalogId.includes("round") ||
          obj.catalogId.includes("mirr-rnd") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("round")) ||
          obj.dimensions.width === obj.dimensions.height);
      const isWall =
        ((obj.category as any) === "wall" ||
          obj.catalogId.includes("wall-solid") ||
          obj.catalogId.includes("wall-half") ||
          obj.catalogId.includes("island-wall")) &&
        obj.category !== "decor" &&
        !isMirror &&
        !obj.catalogId.includes("art") &&
        !obj.catalogId.includes("shelf") &&
        !(
          Boolean(obj.name) &&
          (obj.name.toLowerCase().includes("art") ||
            obj.name.toLowerCase().includes("shelf") ||
            obj.name.toLowerCase().includes("mirror"))
        );

      // A. Soft Drop Shadow for Realistic Elevation & Depth (110° Top-Down Axonometric)
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.16)";
      ctx.shadowBlur = isIsland
        ? 16
        : isFridge
          ? 14
          : isBathtub
            ? 12
            : isPillar
              ? 10
              : 9;
      ctx.shadowOffsetX = 4.5;
      ctx.shadowOffsetY = 8.5;
      ctx.fillStyle = "#ffffff";
      if (
        isDiningSet ||
        isDiningTable ||
        isDiningChair ||
        isStool ||
        isPlant ||
        isVase ||
        isFruitBowl ||
        isCharcuterie ||
        isCandles ||
        isHerbs ||
        isCookware ||
        isSpice ||
        isRoundMirror
      ) {
        // Do not draw solid white background box for dining pairs, tables, and chairs!
        // This ensures the authentic room floor/grid shows through cleanly between chairs and under tables.
      } else if (isRoundColumn) {
        ctx.beginPath();
        ctx.ellipse(
          x + w / 2,
          y + d / 2,
          Math.max(1, w / 2 - 1),
          Math.max(1, d / 2 - 1),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else if (isBathtub && obj.catalogId.includes("freestanding")) {
        ctx.beginPath();
        ctx.ellipse(
          x + w / 2,
          y + d / 2,
          w / 2 - 2,
          d / 2 - 2,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else if (isToilet) {
        ctx.beginPath();
        ctx.ellipse(
          x + w / 2,
          y + d * 0.65,
          w * 0.35,
          d * 0.35,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else {
        ctx.fillRect(x + 1, y + 1, w - 2, d - 2);
      }
      ctx.restore();

      // B. Render Each American Accessory in Consistent Theme

      // 1. REFRIGERATOR (French Door 36" - Modern Stainless Architectural Top-Down)
      if (isFridge) {
        // Cabinet Chassis
        const fridgeGrad = ctx.createLinearGradient(x, y, x + w, y + d);
        fridgeGrad.addColorStop(0, "#ffffff");
        fridgeGrad.addColorStop(0.35, "#ffffff");
        fridgeGrad.addColorStop(0.7, "#ffffff");
        fridgeGrad.addColorStop(1, "#ffffff");

        ctx.fillStyle = fridgeGrad;
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        // Subtle inner beveled metallic highlight
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(x + 1.5, y + 1.5, w - 3, d - 3);

        // Rear compressor ventilation coil slots at the back
        ctx.fillStyle = "rgba(15, 23, 42, 0.12)";
        ctx.fillRect(x + 4, y + 2, w - 8, 3.5);
        for (let vx = x + 8; vx < x + w - 8; vx += 5) {
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(vx, y + 2.5);
          ctx.lineTo(vx, y + 5);
          ctx.stroke();
        }

        // French Doors Vertical Center Split Seam running down the center
        const splitX = x + w / 2;
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(splitX, y + 6);
        ctx.lineTo(splitX, y + d - 6);
        ctx.stroke();

        // Left French Door: Recessed Ice / Filtered Water Dispenser
        const dispW = Math.max(7, w * 0.22);
        const dispD = Math.max(9, d * 0.28);
        const dispX = x + 4;
        const dispY = y + (d - dispD) * 0.45;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(dispX, dispY, dispW, dispD);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.strokeRect(dispX, dispY, dispW, dispD);

        // Dispenser Ice Cradle & Glowing Cyan LED Touch Bar
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(dispX + 1.5, dispY + 2, dispW - 3, 2);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dispX + 2, dispY + 5.5, dispW - 4, dispD - 7.5);

        // Pro French Door Tubular Handles (Adjacent at the center split!)
        const handleLen = d * 0.42;
        const handleY = y + (d - handleLen) * 0.45;
        // Left Handle
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(splitX - 3.5, handleY, 2.2, handleLen);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(splitX - 3.0, handleY, 0.8, handleLen);

        // Right Handle
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(splitX + 1.5, handleY, 2.2, handleLen);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(splitX + 2.0, handleY, 0.8, handleLen);

        // Bottom Pull-Out Freezer Drawer Reveal Line & Horizontal Bar Handle
        const freezerY = y + d - 6.5;
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 2, freezerY);
        ctx.lineTo(x + w - 2, freezerY);
        ctx.stroke();

        // Horizontal Freezer Handle
        const fHandleW = w * 0.6;
        const fHandleX = x + (w - fHandleW) / 2;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(fHandleX, y + d - 4.5, fHandleW, 2.2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(fHandleX, y + d - 4.5, fHandleW, 0.8);
      }

      // 2. PRO-STYLE GAS RANGE (30" - Continuous Cast-Iron Grates & Bullnose Dials)
      else if (isGasRange) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        const gw = w - 6;
        const gh = d - 10;
        // Left & Right Cast Iron Continuous Grates
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, (gw - 2) / 2, gh);
        ctx.strokeRect(x + 3 + (gw - 2) / 2 + 2, y + 3, (gw - 2) / 2, gh);

        // 5 Heavy-Duty Gas Burners with Brass Center Igniter Caps
        const gasBurners = [
          { cx: x + 3 + gw * 0.22, cy: y + 3 + gh * 0.28, r: 5.5 },
          { cx: x + 3 + gw * 0.22, cy: y + 3 + gh * 0.72, r: 6.5 },
          { cx: x + 3 + gw * 0.5, cy: y + 3 + gh * 0.5, r: 7.5 },
          { cx: x + 3 + gw * 0.78, cy: y + 3 + gh * 0.28, r: 6.5 },
          { cx: x + 3 + gw * 0.78, cy: y + 3 + gh * 0.72, r: 5.5 },
        ];
        gasBurners.forEach((b) => {
          // Cast-iron outer ring
          ctx.beginPath();
          ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
          ctx.fillStyle = "#1e293b";
          ctx.fill();
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1;
          ctx.stroke();
          // Grate crossbars
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(b.cx - b.r, b.cy);
          ctx.lineTo(b.cx + b.r, b.cy);
          ctx.moveTo(b.cx, b.cy - b.r);
          ctx.lineTo(b.cx, b.cy + b.r);
          ctx.stroke();
          // Brass inner flame spreader
          ctx.beginPath();
          ctx.arc(b.cx, b.cy, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = "#f59e0b";
          ctx.fill();
        });

        // Front Commercial Bullnose Rail & 5 Precision Stainless Dials
        const ctrlY = y + d - 9;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(x, ctrlY, w, 9);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, ctrlY, w, 9);

        // Pro towel-bar oven handle reveal
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + w * 0.1, ctrlY + 5.5, w * 0.8, 2.5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + w * 0.12, ctrlY + 5.5, w * 0.76, 0.8);

        // 5 Heavy-Duty Dial Knobs
        for (let i = 0; i < 5; i++) {
          const kx = x + w * (0.16 + i * 0.17);
          ctx.beginPath();
          ctx.arc(kx, ctrlY + 2.8, 2.0, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // 3. CERAMIC INDUCTION COOKTOP (36" - Sleek Black Glass with Glowing Amber Induction Rings)
      else if (isCooktop) {
        // Cabinet base reveal rim
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        // Frameless Polished Ceramic Glass Surface
        const cookW = w - 4;
        const cookH = d - 8;
        const glassGrad = ctx.createLinearGradient(
          x + 2,
          y + 2,
          x + 2 + cookW,
          y + 2 + cookH,
        );
        glassGrad.addColorStop(0, "#090d16");
        glassGrad.addColorStop(0.5, "#0f172a");
        glassGrad.addColorStop(1, "#090d16");

        ctx.fillStyle = glassGrad;
        ctx.fillRect(x + 2, y + 2, cookW, cookH);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 2, y + 2, cookW, cookH);

        // 5 Radiant Induction Cooking Elements with Amber / Gold Glowing Rings
        const inductionZones = [
          {
            cx: x + 2 + cookW * 0.22,
            cy: y + 2 + cookH * 0.3,
            r: Math.min(cookW, cookH) * 0.2,
          },
          {
            cx: x + 2 + cookW * 0.22,
            cy: y + 2 + cookH * 0.72,
            r: Math.min(cookW, cookH) * 0.16,
          },
          {
            cx: x + 2 + cookW * 0.5,
            cy: y + 2 + cookH * 0.5,
            r: Math.min(cookW, cookH) * 0.26,
          },
          {
            cx: x + 2 + cookW * 0.78,
            cy: y + 2 + cookH * 0.3,
            r: Math.min(cookW, cookH) * 0.16,
          },
          {
            cx: x + 2 + cookW * 0.78,
            cy: y + 2 + cookH * 0.72,
            r: Math.min(cookW, cookH) * 0.2,
          },
        ];

        inductionZones.forEach((z) => {
          // Outer radiant glowing ring
          ctx.beginPath();
          ctx.arc(z.cx, z.cy, z.r, 0, Math.PI * 2);
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Inner concentric ring
          ctx.beginPath();
          ctx.arc(z.cx, z.cy, z.r * 0.62, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Induction central crosshair
          ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(z.cx - z.r * 0.35, z.cy);
          ctx.lineTo(z.cx + z.r * 0.35, z.cy);
          ctx.moveTo(z.cx, z.cy - z.r * 0.35);
          ctx.lineTo(z.cx, z.cy + z.r * 0.35);
          ctx.stroke();
        });

        // Front Capacitive Touch Slider Glow Line (Cyan)
        const touchY = y + cookH - 1.5;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x + cookW * 0.35, touchY);
        ctx.lineTo(x + cookW * 0.65, touchY);
        ctx.stroke();
        ctx.lineCap = "butt";

        // Touch button dots
        [-cookW * 0.18, cookW * 0.18].forEach((offset) => {
          ctx.beginPath();
          ctx.arc(x + cookW * 0.5 + offset, touchY, 1.2, 0, Math.PI * 2);
          ctx.fillStyle = "#38bdf8";
          ctx.fill();
        });

        // Front Shaker Pot-and-Pan Drawer Face
        draw110FrontReveal(x, y + d - 7.5, w, 7.5, "drawers");
      }

      // 4. BUILT-IN DISHWASHER (24" Stainless Steel with Top Hidden Controls)
      else if (isDishwasher) {
        const dwGrad = ctx.createLinearGradient(x, y, x + w, y + d);
        dwGrad.addColorStop(0, "#ffffff");
        dwGrad.addColorStop(0.5, "#ffffff");
        dwGrad.addColorStop(1, "#ffffff");

        ctx.fillStyle = dwGrad;
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        // Top Recessed Digital Control Strip
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x + 2, y + 2, w - 4, 4.5);

        // Cycle Status Indicator LED (Green Active Glow)
        ctx.beginPath();
        ctx.arc(x + 7, y + 4.2, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "#22c55e";
        ctx.fill();

        // Control button indicator dots
        for (let bx = x + 14; bx < x + w - 8; bx += 6) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(bx, y + 3.5, 3, 1.4);
        }

        // Front Stainless Door Face Reveal
        const dwFaceY = y + d - 8.5;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, dwFaceY, w, 8.5);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x, dwFaceY, w, 8.5);

        // Pro Towel-Bar Handle with Stainless Sheen
        const hW = w - 8;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(x + 4, dwFaceY + 2.5, hW, 2.5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + 5, dwFaceY + 2.5, hW - 2, 0.8);

        // Recessed Black Toe Kick
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x + 2, y + d - 2.5, w - 4, 2.5);
      }

      // 5A. OVER-THE-RANGE MICROWAVE (30" - Ventilation Grille, Tinted Door & Digital Keypad)
      else if (isMicrowave) {
        // Brushed Stainless Cabinet Shroud
        const micGrad = ctx.createLinearGradient(x, y, x + w, y + d);
        micGrad.addColorStop(0, "#ffffff");
        micGrad.addColorStop(0.5, "#ffffff");
        micGrad.addColorStop(1, "#ffffff");

        ctx.fillStyle = micGrad;
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x, y, w, d);

        // Top Exhaust Ventilation Grille Louvers
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(x + 3, y + 2, w - 6, 3.5);
        for (let vx = x + 6; vx < x + w - 6; vx += 4) {
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(vx, y + 2.5);
          ctx.lineTo(vx, y + 5);
          ctx.stroke();
        }

        // Left 70%: Tinted Black Glass Door Cavity
        const doorW = (w - 8) * 0.7;
        const doorH = d - 9;
        const doorX = x + 3;
        const doorY = y + 6.5;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(doorX, doorY, doorW, doorH);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.strokeRect(doorX, doorY, doorW, doorH);

        // Interior Rotating Turntable Ring
        ctx.beginPath();
        ctx.ellipse(
          doorX + doorW / 2,
          doorY + doorH / 2,
          doorW * 0.32,
          doorH * 0.35,
          0,
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Vertical Door Handle Reveal
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(doorX + doorW - 3.5, doorY + 2, 2.2, doorH - 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(doorX + doorW - 3.0, doorY + 2, 0.8, doorH - 4);

        // Right 30%: Digital Touch Keypad Panel
        const padX = doorX + doorW + 2;
        const padW = w - (padX - x) - 3;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(padX, doorY, padW, doorH);

        // Digital display bar (no text on 2D plan)
        ctx.fillStyle = "#090d16";
        ctx.fillRect(padX + 2, doorY + 2, padW - 4, 3.5);

        // Keypad button dots grid
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            ctx.fillStyle = "#64748b";
            ctx.beginPath();
            ctx.arc(
              padX + 4 + c * (padW - 8),
              doorY + 8 + r * 3,
              0.8,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }

        // Green Start / Red Stop Dots
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(padX + 3.5, doorY + doorH - 3, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(padX + padW - 3.5, doorY + doorH - 3, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5B. ARCHITECTURAL CHIMNEY RANGE HOOD (TOP-DOWN 2D ARCHITECTURAL BLACK & WHITE CAD)
      else if (isHood) {
        const cid = (obj.catalogId || "").toLowerCase();
        const cName = (obj.name || "").toLowerCase();
        const style = (obj.applianceStyle || "").toLowerCase();
        const isPro =
          cid.includes("pro") ||
          cName.includes("48") ||
          style === "pro_hood" ||
          obj.dimensions.width >= 44;
        const isWood =
          !isPro &&
          (style === "rustic_wood_hood" ||
            cid.includes("wood") ||
            cid.includes("mantel") ||
            cName.includes("wood") ||
            cName.includes("mantel") ||
            cName.includes("shiplap"));

        // 1. Outer Canopy Body (Crisp Architectural White with Dark Stroke)
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(x, y, w, d);

        if (isWood) {
          // American Wood Hood Mantel: shiplap lines + front timber beam mantle
          const plankStep = (d - 6) / 3;
          ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
          ctx.lineWidth = 1.0;
          for (let pi = 1; pi <= 3; pi++) {
            ctx.beginPath();
            ctx.moveTo(x + 2, y + pi * plankStep);
            ctx.lineTo(x + w - 2, y + pi * plankStep);
            ctx.stroke();
          }

          // Timber Mantle Front Lip
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x, y + d - 5, w, 5);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x, y + d - 5, w, 5);
        } else if (isPro) {
          // American Commercial Pro Canopy: front commercial rail
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x, y + d - 5, w, 5);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x, y + d - 5, w, 5);
        } else {
          // Classic American Stainless Pyramid: diagonal pyramid crease lines to flue
          const flueW = Math.max(12, w * 0.4);
          const flueD = Math.max(8, d * 0.45);
          const flueX = x + (w - flueW) / 2;
          const flueY = y;

          ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(x + 2, y + 2);
          ctx.lineTo(flueX, flueY + flueD);
          ctx.moveTo(x + w - 2, y + 2);
          ctx.lineTo(flueX + flueW, flueY + flueD);
          ctx.moveTo(x + 2, y + d - 2);
          ctx.lineTo(flueX, flueY + flueD);
          ctx.moveTo(x + w - 2, y + d - 2);
          ctx.lineTo(flueX + flueW, flueY + flueD);
          ctx.stroke();
        }

        // 2. Central Flue Duct(s)
        const flueW = isPro ? Math.max(18, w * 0.52) : Math.max(12, w * 0.38);
        const flueD = Math.max(8, d * 0.45);
        const flueX = x + (w - flueW) / 2;
        const flueY = y;

        if (isPro) {
          const singleW = (flueW - 4) / 2;
          [flueX, flueX + singleW + 4].forEach((fx) => {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(fx, flueY, singleW, flueD);
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.4;
            ctx.strokeRect(fx, flueY, singleW, flueD);
          });
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(flueX, flueY, flueW, flueD);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(flueX, flueY, flueW, flueD);
        }

        // 3. Commercial Baffle Filter Slots in clean black line art
        const filterAreaW = w - 12;
        const filterAreaD = Math.max(6, d * 0.35);
        const filterX = x + 6;
        const filterY = y + (d - filterAreaD) / 2 + 2;

        ctx.strokeStyle = "rgba(15, 23, 42, 0.3)";
        ctx.lineWidth = 0.8;
        const slotStep = 4.5;
        for (
          let sx = filterX + 2;
          sx < filterX + filterAreaW - 2;
          sx += slotStep
        ) {
          ctx.beginPath();
          ctx.moveTo(sx, filterY);
          ctx.lineTo(sx, filterY + filterAreaD);
          ctx.stroke();
        }
      }

      // 6. UNDERMOUNT DOUBLE BOWL SINK (36" - ARCHITECTURAL BLUEPRINT 2D)
      else if (isDoubleSink) {
        // Cabinet & Countertop Base
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        const cutoutX = x + 3.5;
        const cutoutY = y + 4.5;
        const cutoutW = w - 7;
        const cutoutH = d - 10;

        // Countertop Cutout Rim
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.5;
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(cutoutX, cutoutY, cutoutW, cutoutH, 3);
          ctx.stroke();
        } else {
          ctx.strokeRect(cutoutX, cutoutY, cutoutW, cutoutH);
        }

        const bridgeW = 3.5;
        const basinW = (cutoutW - bridgeW - 4) / 2;
        const basinH = cutoutH - 4;
        const basinY = cutoutY + 2;

        // Draw Left & Right Bowls
        const leftX = cutoutX + 2;
        const rightX = cutoutX + 2 + basinW + bridgeW;

        [leftX, rightX].forEach((bx) => {
          const bGrad = ctx.createRadialGradient(
            bx + basinW * 0.4,
            basinY + basinH * 0.4,
            2,
            bx + basinW / 2,
            basinY + basinH / 2,
            basinW,
          );
          bGrad.addColorStop(0, "#ffffff");
          bGrad.addColorStop(0.65, "#ffffff");
          bGrad.addColorStop(1, "#ffffff");
          ctx.fillStyle = bGrad;

          if (ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(bx, basinY, basinW, basinH, 3);
            ctx.fill();
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else {
            ctx.fillRect(bx, basinY, basinW, basinH);
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 1.2;
            ctx.strokeRect(bx, basinY, basinW, basinH);
          }

          // Subtle Bottom Rinse Grid lines
          ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(bx + 3, basinY + basinH * 0.35);
          ctx.lineTo(bx + basinW - 3, basinY + basinH * 0.35);
          ctx.moveTo(bx + 3, basinY + basinH * 0.65);
          ctx.lineTo(bx + basinW - 3, basinY + basinH * 0.65);
          ctx.stroke();

          // Chrome Drain Strainer (Flange ring + dark drain core + stopper plug)
          const dx = bx + basinW / 2;
          const dy = basinY + basinH / 2;
          ctx.beginPath();
          ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = "#1e293b";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(dx, dy, 1.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        });

        // Center Divider Bridge
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cutoutX + 2 + basinW, basinY, bridgeW, basinH);

        // Commercial Gooseneck Faucet with Dual Handles centered behind divider
        const fcX = cutoutX + cutoutW / 2;
        const fcY = cutoutY + 1.5;

        // Base Flange
        ctx.beginPath();
        ctx.arc(fcX, fcY, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#475569";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(fcX, fcY, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        // Dual Hot & Cold Lever Handles
        ctx.beginPath();
        ctx.moveTo(fcX - 8, fcY);
        ctx.lineTo(fcX + 8, fcY);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Arched Spout extending forward over divider
        ctx.beginPath();
        ctx.moveTo(fcX, fcY);
        ctx.lineTo(fcX, fcY + 13);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // Tip Aerator
        ctx.beginPath();
        ctx.arc(fcX, fcY + 13, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = "#334155";
        ctx.fill();

        draw110FrontReveal(x, y + d - 7.5, w, 7.5, "doors");
      }

      // 7. FARMHOUSE / APRON-FRONT SINK (36" - PROTRUDING WHITE APRON)
      else if (isApronSink) {
        // Cabinet Body
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        // Massive Deep White Fireclay Single Basin
        const basinX = x + 3.5;
        const basinY = y + 4.5;
        const basinW = w - 7;
        const basinH = d - 10;

        const sinkGrad = ctx.createRadialGradient(
          basinX + basinW / 2,
          basinY + basinH / 2,
          2,
          basinX + basinW / 2,
          basinY + basinH / 2,
          basinW / 2,
        );
        sinkGrad.addColorStop(0, "#ffffff");
        sinkGrad.addColorStop(0.7, "#ffffff");
        sinkGrad.addColorStop(1, "#ffffff");
        ctx.fillStyle = sinkGrad;

        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(basinX, basinY, basinW, basinH, 5);
          ctx.fill();
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else {
          ctx.fillRect(basinX, basinY, basinW, basinH);
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(basinX, basinY, basinW, basinH);
        }

        // Rear-Center Chrome Drain Strainer
        const adx = basinX + basinW / 2;
        const ady = basinY + basinH / 2 + 1;
        ctx.beginPath();
        ctx.arc(adx, ady, 5.0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(adx, ady, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(adx, ady, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        // THE SIGNATURE PROTRUDING FRONT APRON (extends forward past cabinet by 6px)
        const apronY = y + d - 5;
        const apronH = 9.5;
        ctx.fillStyle = "#ffffff";
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(x - 1, apronY, w + 2, apronH, 3);
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          ctx.fillRect(x - 1, apronY, w + 2, apronH);
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x - 1, apronY, w + 2, apronH);
        }

        // Apron Soft Drop Shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
        ctx.fillRect(x - 1, apronY + apronH, w + 2, 2.5);

        // Commercial Bridge Faucet (Dual Posts, Bridge Pipe & Victorian Spout)
        const fcX = basinX + basinW / 2;
        const fcY = basinY + 1.5;

        // Two Bridge Pipe Riser Posts
        [-7.5, 7.5].forEach((px) => {
          ctx.beginPath();
          ctx.arc(fcX + px, fcY, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = "#334155";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(fcX + px, fcY, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        });

        // Connecting Bridge Bar
        ctx.beginPath();
        ctx.moveTo(fcX - 7.5, fcY);
        ctx.lineTo(fcX + 7.5, fcY);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Spout arching forward into basin
        ctx.beginPath();
        ctx.moveTo(fcX, fcY);
        ctx.lineTo(fcX, fcY + 14);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 3.4;
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(fcX, fcY + 14, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = "#334155";
        ctx.fill();
      }

      // 8. SINGLE BASIN UNDERMOUNT SINK (32" - EXPANSIVE WITH X-DRAIN CHANNELS)
      else if (isSingleSink) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        const basinX = x + 3.5;
        const basinY = y + 4.5;
        const basinW = w - 7;
        const basinH = d - 10;

        const sGrad = ctx.createRadialGradient(
          basinX + basinW * 0.4,
          basinY + basinH * 0.4,
          2,
          basinX + basinW / 2,
          basinY + basinH / 2,
          basinW / 2,
        );
        sGrad.addColorStop(0, "#ffffff");
        sGrad.addColorStop(0.65, "#ffffff");
        sGrad.addColorStop(1, "#ffffff");
        ctx.fillStyle = sGrad;

        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(basinX, basinY, basinW, basinH, 4);
          ctx.fill();
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.3;
          ctx.stroke();
        } else {
          ctx.fillRect(basinX, basinY, basinW, basinH);
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.3;
          ctx.strokeRect(basinX, basinY, basinW, basinH);
        }

        const sdx = basinX + basinW / 2;
        const sdy = basinY + basinH / 2 - 1.5;

        // Architectural X-Crease Channel Lines to Drain
        ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(basinX + 3, basinY + 3);
        ctx.lineTo(sdx, sdy);
        ctx.moveTo(basinX + basinW - 3, basinY + 3);
        ctx.lineTo(sdx, sdy);
        ctx.moveTo(basinX + 3, basinY + basinH - 3);
        ctx.lineTo(sdx, sdy);
        ctx.moveTo(basinX + basinW - 3, basinY + basinH - 3);
        ctx.lineTo(sdx, sdy);
        ctx.stroke();

        // Chrome Drain Strainer
        ctx.beginPath();
        ctx.arc(sdx, sdy, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sdx, sdy, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sdx, sdy, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        // Contemporary Pull-Down Faucet
        const fx = basinX + basinW / 2;
        const fy = basinY + 1.5;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.0, 0, Math.PI * 2);
        ctx.fillStyle = "#334155";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(fx, fy, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        // Single side lever
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 7, fy);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Spout
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy + 12);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 3.0;
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        draw110FrontReveal(x, y + d - 7.5, w, 7.5, "doors");
      }

      // 8b. BAR / PREP SINK (18" - COMPACT SQUARE BASIN + SINGLE DOOR REVEAL)
      else if (isPrepSink) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        // Compact Centered Prep Basin
        const basinX = x + 3.5;
        const basinY = y + 4.5;
        const basinW = w - 7;
        const basinH = d - 10;

        const pGrad = ctx.createRadialGradient(
          basinX + basinW / 2,
          basinY + basinH / 2,
          2,
          basinX + basinW / 2,
          basinY + basinH / 2,
          basinW / 2,
        );
        pGrad.addColorStop(0, "#ffffff");
        pGrad.addColorStop(0.7, "#ffffff");
        pGrad.addColorStop(1, "#ffffff");
        ctx.fillStyle = pGrad;

        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(basinX, basinY, basinW, basinH, 3);
          ctx.fill();
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.fillRect(basinX, basinY, basinW, basinH);
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(basinX, basinY, basinW, basinH);
        }

        // Center Chrome Drain
        const pdx = basinX + basinW / 2;
        const pdy = basinY + basinH / 2;
        ctx.beginPath();
        ctx.arc(pdx, pdy, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pdx, pdy, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = "#1e293b";
        ctx.fill();

        // Compact Slimline Bar Faucet
        const fx = basinX + basinW / 2;
        const fy = basinY + 1.5;
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#334155";
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy + 9);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Single Door Reveal Line with Handle on Right Edge
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(x + 1, y + d - 6.5, w - 2, 5.5);
        ctx.fillStyle = "#003f7d";
        ctx.fillRect(x + w - 4, y + d - 5.5, 2, 3.5);
      }

      // 9. BATHROOM VANITIES (Single & Double - 110° VIEW)
      else if (isVanity) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x, y, w, d);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.9)";
        ctx.strokeRect(x + 1.5, y + 1.5, w - 3, d - 3);

        const isDouble = w >= 55 * scale;
        if (isDouble) {
          const basinW = w * 0.28;
          const basinH = d * 0.55;
          const basinY = y + (d - basinH) / 2 + 2;

          const leftX = x + w * 0.15;
          drawOvalBasin(leftX, basinY, basinW, basinH);
          drawWidespreadFaucet(leftX + basinW / 2, basinY - 2);

          const rightX = x + w * 0.57;
          drawOvalBasin(rightX, basinY, basinW, basinH);
          drawWidespreadFaucet(rightX + basinW / 2, basinY - 2);

          ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
          ctx.beginPath();
          ctx.moveTo(x + w * 0.46, y + 4);
          ctx.lineTo(x + w * 0.46, y + d - 4);
          ctx.moveTo(x + w * 0.54, y + 4);
          ctx.lineTo(x + w * 0.54, y + d - 4);
          ctx.stroke();
        } else {
          const basinW = Math.min(w * 0.62, d * 0.72);
          const basinH = d * 0.55;
          const basinX = x + (w - basinW) / 2;
          const basinY = y + (d - basinH) / 2 + 2;

          drawOvalBasin(basinX, basinY, basinW, basinH);
          drawWidespreadFaucet(basinX + basinW / 2, basinY - 2);
        }

        draw110FrontReveal(x, y + d - 8.5, w, 8.5, "vanity");
      }

      // 10. BATHTUBS (Freestanding & Alcove)
      else if (isBathtub) {
        const isFreestanding = obj.catalogId.includes("freestanding");
        if (isFreestanding) {
          const cx = x + w / 2;
          const cy = y + d / 2;
          const rx = w / 2 - 2;
          const ry = d / 2 - 2;

          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          const inRx = rx - 4.5;
          const inRy = ry - 4.5;
          const tubGrad = ctx.createRadialGradient(
            cx - inRx * 0.2,
            cy - inRy * 0.2,
            2,
            cx,
            cy,
            inRx,
          );
          tubGrad.addColorStop(0, "#ffffff");
          tubGrad.addColorStop(0.7, "#ffffff");
          tubGrad.addColorStop(1, "#ffffff");

          ctx.beginPath();
          ctx.ellipse(cx, cy, inRx, inRy, 0, 0, Math.PI * 2);
          ctx.fillStyle = tubGrad;
          ctx.fill();
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx - inRx * 0.6, cy, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#64748b";
          ctx.fill();

          const faucetX = cx + inRx * 0.75;
          const faucetY = cy;
          ctx.beginPath();
          ctx.arc(faucetX, faucetY, 4, 0, Math.PI * 2);
          ctx.fillStyle = "#334155";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(faucetX, faucetY);
          ctx.lineTo(faucetX - 9, faucetY);
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x, y, w, d);
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, w, d);

          ctx.fillStyle = "rgba(0,0,0,0.06)";
          ctx.fillRect(x, y + d - 4, w, 4);

          const basinMargin = 5;
          const bw = w - basinMargin * 2;
          const bh = d - basinMargin * 2 - 2;
          const tubGrad = ctx.createRadialGradient(
            x + bw * 0.5,
            y + bh * 0.4,
            2,
            x + bw / 2,
            y + bh / 2,
            bw / 2,
          );
          tubGrad.addColorStop(0, "#ffffff");
          tubGrad.addColorStop(0.7, "#ffffff");
          tubGrad.addColorStop(1, "#ffffff");

          ctx.fillStyle = tubGrad;
          drawRoundedRect(ctx, x + basinMargin, y + basinMargin, bw, bh, 8);
          ctx.fill();
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x + basinMargin + 8, y + d / 2, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#64748b";
          ctx.fill();
        }
      }

      // 11. WALK-IN GLASS SHOWER
      else if (isShower) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, w, d);

        const showerTile = 12 * scale;
        ctx.strokeStyle = "rgba(226, 232, 240, 0.8)";
        ctx.lineWidth = 0.8;
        for (let sx = x + showerTile; sx < x + w; sx += showerTile) {
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx, y + d);
          ctx.stroke();
        }
        for (let sy = y + showerTile; sy < y + d; sy += showerTile) {
          ctx.beginPath();
          ctx.moveTo(x, sy);
          ctx.lineTo(x + w, sy);
          ctx.stroke();
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + w / 2 - 4, y + d / 2 - 4, 8, 8);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x + w / 2 - 4, y + d / 2 - 4, 8, 8);

        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y + d);
        ctx.lineTo(x + w, y + d);
        ctx.lineTo(x + w, y);
        ctx.stroke();

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(x + w, y + d, 20, Math.PI, 1.5 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(x + 12, y + d / 2, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#64748b";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 12. ELONGATED TOILET
      else if (isToilet) {
        const tankDepth = d * 0.35;
        const tankW = w * 0.9;
        const tankX = x + (w - tankW) / 2;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(tankX, y, tankW, tankDepth);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(tankX, y, tankW, tankDepth);

        ctx.beginPath();
        ctx.arc(tankX + tankW / 2, y + tankDepth / 2, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        const bowlW = w * 0.65;
        const bowlH = d * 0.65;
        const bowlCX = x + w / 2;
        const bowlCY = y + tankDepth + bowlH / 2 - 2;

        ctx.beginPath();
        ctx.ellipse(bowlCX, bowlCY, bowlW / 2, bowlH / 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(
          bowlCX,
          bowlCY + 2,
          bowlW * 0.38,
          bowlH * 0.38,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(
          bowlCX,
          bowlCY + 4,
          bowlW * 0.2,
          bowlH * 0.22,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }

      // 13. HEATED TOWEL RACK
      else if (isTowelRack) {
        ctx.fillStyle = "#334155";
        ctx.fillRect(x + 2, y, 3, d);
        ctx.fillRect(x + w - 5, y, 3, d);

        const bars = 5;
        for (let i = 0; i < bars; i++) {
          const by = y + (d / (bars + 1)) * (i + 1);
          ctx.beginPath();
          ctx.moveTo(x + 2, by);
          ctx.lineTo(x + w - 2, by);
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // 14. LUXURY SITTING STOOL (STANDALONE - ENLARGED 22" SCALE)
      else if (isStool) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const r = Math.max(14 * (scale / 3.8), Math.min(w, d) / 2);
        drawLuxuryStool(cx, cy, r, "east");
      }

      // 15. CENTER KITCHEN ISLAND WITH OVERHANG & ENLARGED SITTING SEATS (110° VIEW)
      else if (isIsland) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(x, y, w, d);

        ctx.strokeStyle = "rgba(226, 232, 240, 0.9)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, w - 4, d - 4);

        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x + 3, y + 3, w - 6, d - 6);
        ctx.setLineDash([]);

        draw110FrontReveal(x, y + d - 8.5, w, 8.5, "island");

        const stoolRadius = 14 * (scale / 3.8);
        const stoolX = x + w + stoolRadius + 6;
        const stoolYPositions = [y + d * 0.2, y + d * 0.5, y + d * 0.8];

        stoolYPositions.forEach((sy) => {
          drawLuxuryStool(stoolX, sy, stoolRadius, "east");
        });
      }

      // 16. TALL UTILITY / PANTRY / LINEN CABINETS (110° View)
      else if (isTall) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y + d / 2);
        ctx.lineTo(x + w, y + d / 2);
        ctx.stroke();

        ctx.fillStyle = "#334155";
        ctx.fillRect(x + w - 4, y + 6, 2, d * 0.35);
        ctx.fillRect(x + w - 4, y + d / 2 + 6, 2, d * 0.35);

        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x, y + d - 2.5, w, 2.5);
      }

      // 17. UPPER WALL CABINETS (Pure White & Black Architectural CAD with Overhead Dashes)
      else if (isWallCab) {
        if (isGlassWallCab) {
          // Glass front upper cabinet: white fill, outer dashed CAD border, inner frame & subtle glass slashes
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x, y, w, d);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(x, y, w, d);
          ctx.setLineDash([]);

          // Inset frame
          const inset = Math.min(3, w * 0.08);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.3)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + inset, y + inset, w - inset * 2, d - inset * 2);

          // Center mullion divider if wide
          if (w > 20 * scale) {
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y);
            ctx.lineTo(x + w / 2, y + d);
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }

          // Architectural glass glare diagonal reflections in subtle monochrome
          ctx.beginPath();
          ctx.moveTo(x + w * 0.2, y + d * 0.75);
          ctx.lineTo(x + w * 0.35, y + d * 0.25);
          ctx.moveTo(x + w * 0.28, y + d * 0.75);
          ctx.lineTo(x + w * 0.43, y + d * 0.25);
          if (w > 20 * scale) {
            ctx.moveTo(x + w * 0.7, y + d * 0.75);
            ctx.lineTo(x + w * 0.85, y + d * 0.25);
            ctx.moveTo(x + w * 0.78, y + d * 0.75);
            ctx.lineTo(x + w * 0.93, y + d * 0.25);
          }
          ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (isOpenWallCab) {
          // Open shelf upper cabinet: pure white CAD with open shelf line
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x, y, w, d);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, w, d);

          // Horizontal shelf divider line
          ctx.beginPath();
          ctx.moveTo(x + 2, y + d * 0.5);
          ctx.lineTo(x + w - 2, y + d * 0.5);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.4)";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Open front marker
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(x, y + d - 2.5, w, 2.5);
        } else {
          // Standard Overhead Wall Cabinet: pure white with overhead dashed boundary
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x, y, w, d);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(x, y, w, d);
          ctx.setLineDash([]);

          if (w > 20 * scale) {
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y);
            ctx.lineTo(x + w / 2, y + d);
            ctx.strokeStyle = "rgba(15, 23, 42, 0.4)";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      // 18. 3-DRAWER BASE BANK (110° View)
      else if (isDrawerBase) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        draw110FrontReveal(x, y + d - 9, w, 9, "drawers");
      }

      // 19. CORNER LAZY SUSAN (110° View)
      else if (isCornerBase) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        ctx.beginPath();
        ctx.arc(x + w / 2, y + d / 2, Math.min(w, d) * 0.38, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(x + w / 2, y + d / 2, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#64748b";
        ctx.fill();

        ctx.fillStyle = "rgba(0, 0, 0, 0.06)";
        ctx.fillRect(x, y + d - 3.5, w, 3.5);
      }

      // 19A2. AMERICAN DINING SETS & TABLES (Table + Attached Chairs Unified - Pure White & Black CAD)
      else if (isDiningSet || isDiningTable) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const rotRad = ((obj.rotation || 0) * Math.PI) / 180;
        const unrotatedW = obj.dimensions.width * scale;
        const unrotatedD = obj.dimensions.depth * scale;
        const cid = (obj.catalogId || "").toLowerCase();
        const rType = (obj as any).renderType || "";

        const isRound =
          cid.includes("round") ||
          rType.includes("round") ||
          (!cid.includes("oval") && unrotatedW === unrotatedD);
        const isOval = cid.includes("oval") || rType.includes("oval");
        const isBistro = cid.includes("bistro") || rType.includes("bistro");
        const isCounter = cid.includes("counter") || rType.includes("counter");

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotRad);

        const chairSize = Math.max(12, Math.min(unrotatedW, unrotatedD) * 0.22);

        if (isRound) {
          // Center round table in pure white & black CAD
          const tableRadius = Math.min(unrotatedW, unrotatedD) * 0.34;
          ctx.beginPath();
          ctx.arc(0, 0, tableRadius, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Subtle pedestal architectural ring
          ctx.beginPath();
          ctx.arc(0, 0, tableRadius * 0.45, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.2)";
          ctx.lineWidth = 1;
          ctx.stroke();

          // Center CAD crosshair
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.lineTo(4, 0);
          ctx.moveTo(0, -4);
          ctx.lineTo(0, 4);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();

          if (isDiningSet) {
            const dist = tableRadius + chairSize * 0.45;
            drawModernChair2D(0, -dist, chairSize, chairSize, 0);
            drawModernChair2D(0, dist, chairSize, chairSize, Math.PI);
            drawModernChair2D(-dist, 0, chairSize, chairSize, Math.PI / 2);
            drawModernChair2D(dist, 0, chairSize, chairSize, -Math.PI / 2);
          }
        } else if (isOval) {
          // Center Oval Table + 6 Attached Chairs (Pure White & Black CAD)
          const rx = unrotatedW * 0.42;
          const ry = unrotatedD * 0.28;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Inner elliptical CAD line
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.15)";
          ctx.lineWidth = 1;
          ctx.stroke();

          if (isDiningSet) {
            const distY = ry + chairSize * 0.45;
            const colStep = rx * 0.55;
            [-colStep, 0, colStep].forEach((cxPos) => {
              drawModernChair2D(cxPos, -distY, chairSize, chairSize, 0);
              drawModernChair2D(cxPos, distY, chairSize, chairSize, Math.PI);
            });
          }
        } else if (isBistro) {
          // Compact Bistro Square Table + 2 Attached Chairs
          const tblW = unrotatedW * 0.55;
          const tblD = unrotatedD * 0.55;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-tblW / 2, -tblD / 2, tblW, tblD);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.strokeRect(-tblW / 2, -tblD / 2, tblW, tblD);

          // Center CAD crosshair
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.lineTo(4, 0);
          ctx.moveTo(0, -4);
          ctx.lineTo(0, 4);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();

          if (isDiningSet) {
            const dist = tblD / 2 + chairSize * 0.45;
            drawModernChair2D(0, -dist, chairSize, chairSize, 0);
            drawModernChair2D(0, dist, chairSize, chairSize, Math.PI);
          }
        } else if (isCounter) {
          // Counter Island Table + 4 Attached Stools
          const tblW = unrotatedW * 0.88;
          const tblD = unrotatedD * 0.52;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-tblW / 2, -tblD / 2, tblW, tblD);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.strokeRect(-tblW / 2, -tblD / 2, tblW, tblD);

          // Subtle architectural inner border
          ctx.strokeStyle = "rgba(15, 23, 42, 0.15)";
          ctx.lineWidth = 1;
          ctx.strokeRect(-tblW / 2 + 3, -tblD / 2 + 3, tblW - 6, tblD - 6);

          if (isDiningSet) {
            const stoolR = Math.max(7, chairSize * 0.38);
            const sX1 = -tblW * 0.25;
            const sX2 = tblW * 0.25;
            const sYDist = tblD / 2 + stoolR + 2;
            [
              [sX1, -sYDist],
              [sX2, -sYDist],
              [sX1, sYDist],
              [sX2, sYDist],
            ].forEach(([sx, sy]) => {
              ctx.beginPath();
              ctx.arc(sx, sy, stoolR, 0, Math.PI * 2);
              ctx.fillStyle = "#ffffff";
              ctx.fill();
              ctx.strokeStyle = "#0f172a";
              ctx.lineWidth = 1.4;
              ctx.stroke();

              ctx.beginPath();
              ctx.arc(sx, sy, stoolR * 0.55, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
              ctx.lineWidth = 1;
              ctx.stroke();
            });
          }
        } else {
          // Standard Rectangular American Dining Set (Table + Attached Chairs)
          const tblW = unrotatedW * 0.92;
          const tblD = unrotatedD * 0.56;

          // Table Top in Pure White & Crisp Black Outline
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-tblW / 2, -tblD / 2, tblW, tblD);
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.strokeRect(-tblW / 2, -tblD / 2, tblW, tblD);

          // Architectural subtle runner / table frame
          ctx.strokeStyle = "rgba(15, 23, 42, 0.15)";
          ctx.lineWidth = 1;
          ctx.strokeRect(-tblW * 0.35, -tblD * 0.35, tblW * 0.7, tblD * 0.7);

          if (isDiningSet) {
            const isLarge8Seat = unrotatedW >= 80 * scale;
            const numChairsPerSide = isLarge8Seat ? 4 : 3;
            const chairW = Math.min(chairSize, (tblW * 0.85) / numChairsPerSide);
            const chairD = chairW * 0.92;
            const distY = tblD / 2 + chairD * 0.45;

            const xs: number[] = [];
            if (numChairsPerSide === 4) {
              const step = (tblW * 0.78) / 3;
              const startX = -((tblW * 0.78) / 2);
              for (let i = 0; i < 4; i++) xs.push(startX + i * step);
            } else {
              const colStep = (tblW * 0.7) / 2;
              xs.push(-colStep, 0, colStep);
            }

            xs.forEach((chairX) => {
              drawModernChair2D(chairX, -distY, chairW, chairD, 0);
              drawModernChair2D(chairX, distY, chairW, chairD, Math.PI);
            });
          }
        }

        ctx.restore();
      }

      // 19C. DINING CHAIRS & ARMCHAIRS (Modern Ergonomic - Fully Rotatable in 2D & 3D)
      else if (isDiningChair) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const rotRad = ((obj.rotation || 0) * Math.PI) / 180;
        const chairSize = Math.min(w, d) - 4;
        drawModernChair2D(cx, cy, chairSize, chairSize, rotRad);
      }

      // 19D. BUTCHER BLOCK PREP ISLAND (Pure White & Black CAD)
      else if (isIslandPrep) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, d);

        // Slats in subtle CAD architectural line
        const slatStep = d / 4;
        ctx.strokeStyle = "rgba(15, 23, 42, 0.2)";
        ctx.lineWidth = 1;
        for (let sy = y + slatStep; sy < y + d - 2; sy += slatStep) {
          ctx.beginPath();
          ctx.moveTo(x + 2, sy);
          ctx.lineTo(x + w - 2, sy);
          ctx.stroke();
        }

        // Side handle
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x - 3, y + d * 0.25, 3, d * 0.5);
      }

      // 19E. POTTED FLOOR PLANT (Architectural Snake Plant / BOP / Monstera / Fiddle Leaf)
      else if (isPlant) {
        const radius = Math.min(w, d) / 2;
        const cx = x + w / 2;
        const cy = y + d / 2;
        const potRadius = radius * 0.62;

        const pCid = (obj.catalogId || "").toLowerCase();
        const is2dSnake =
          pCid.includes("snake") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("snake"));
        const is2dParadise =
          pCid.includes("paradise") ||
          pCid.includes("bop") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("paradise"));
        const is2dMonstera =
          pCid.includes("monstera") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("monstera"));
        const is2dBonsai =
          pCid.includes("bonsai") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("bonsai"));

        if (is2dBonsai) {
          // Oval dark slate stoneware dish
          ctx.beginPath();
          ctx.ellipse(cx, cy, w * 0.44, d * 0.38, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#1e293b";
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Dark substrate soil
          ctx.beginPath();
          ctx.ellipse(cx, cy, w * 0.38, d * 0.32, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#1c1917";
          ctx.fill();

          // Undulating live moss cushions
          const mossMounds = [
            {
              dx: -w * 0.12,
              dy: d * 0.04,
              rx: w * 0.18,
              ry: d * 0.16,
              color: "#365314",
            },
            {
              dx: w * 0.14,
              dy: -d * 0.06,
              rx: w * 0.16,
              ry: d * 0.14,
              color: "#4d7c0f",
            },
            {
              dx: 0,
              dy: d * 0.1,
              rx: w * 0.14,
              ry: d * 0.12,
              color: "#365314",
            },
            {
              dx: -w * 0.2,
              dy: -d * 0.08,
              rx: w * 0.12,
              ry: d * 0.1,
              color: "#4d7c0f",
            },
          ];
          mossMounds.forEach((m) => {
            ctx.beginPath();
            ctx.ellipse(cx + m.dx, cy + m.dy, m.rx, m.ry, 0, 0, Math.PI * 2);
            ctx.fillStyle = m.color;
            ctx.fill();
          });

          // Slate accent stones
          ctx.beginPath();
          ctx.ellipse(
            cx - w * 0.2,
            cy + d * 0.06,
            2.5,
            2.0,
            0.4,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = "#64748b";
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(
            cx + w * 0.18,
            cy - d * 0.06,
            2.0,
            1.6,
            -0.3,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = "#475569";
          ctx.fill();

          // Gnarled ancient Moyogi trunk line
          ctx.strokeStyle = "#3e2723";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(cx - w * 0.06, cy + d * 0.08);
          ctx.quadraticCurveTo(
            cx + w * 0.08,
            cy + d * 0.02,
            cx - w * 0.04,
            cy - d * 0.06,
          );
          ctx.quadraticCurveTo(cx + w * 0.04, cy - d * 0.12, cx, cy - d * 0.16);
          ctx.stroke();

          // Tiered organic cloud foliage pads (Tamamono)
          const clouds = [
            { dx: -w * 0.24, dy: d * 0.08, rx: w * 0.22, ry: d * 0.18 },
            { dx: w * 0.22, dy: -d * 0.08, rx: w * 0.2, ry: d * 0.16 },
            { dx: -w * 0.14, dy: -d * 0.14, rx: w * 0.18, ry: d * 0.14 },
            { dx: w * 0.04, dy: -d * 0.18, rx: w * 0.22, ry: d * 0.17 },
          ];
          clouds.forEach((cl, cIdx) => {
            ctx.beginPath();
            ctx.ellipse(
              cx + cl.dx,
              cy + cl.dy,
              cl.rx,
              cl.ry,
              0,
              0,
              Math.PI * 2,
            );
            ctx.fillStyle = cIdx % 2 === 0 ? "#14422b" : "#1e5338";
            ctx.fill();
            ctx.strokeStyle = "#0f291e";
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Inner evergreen tufts
            ctx.beginPath();
            ctx.ellipse(
              cx + cl.dx + 2,
              cy + cl.dy - 1,
              cl.rx * 0.6,
              cl.ry * 0.6,
              0,
              0,
              Math.PI * 2,
            );
            ctx.fillStyle = "#2d6a4f";
            ctx.fill();
          });
        } else if (is2dSnake) {
          ctx.beginPath();
          ctx.arc(cx, cy, potRadius, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, potRadius * 0.82, 0, Math.PI * 2);
          ctx.fillStyle = "#271a16";
          ctx.fill();

          const numBlades = 14;
          for (let i = 0; i < numBlades; i++) {
            const angle =
              (i * Math.PI * 2) / numBlades + (i % 2 === 0 ? 0.15 : -0.1);
            const dist = (i < 6 ? 0.45 : 0.85) * (potRadius * 1.05);
            const bW = radius * 0.16;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(bW * 0.9, dist * 0.4, 0, dist);
            ctx.quadraticCurveTo(-bW * 0.9, dist * 0.4, 0, 0);
            ctx.fillStyle = "#facc15";
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(bW * 0.65, dist * 0.4, 0, dist);
            ctx.quadraticCurveTo(-bW * 0.65, dist * 0.4, 0, 0);
            ctx.fillStyle = i % 2 === 0 ? "#14532d" : "#166534";
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, dist);
            ctx.strokeStyle = "rgba(74, 222, 128, 0.4)";
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.restore();
          }
        } else if (is2dParadise) {
          ctx.beginPath();
          ctx.arc(cx, cy, potRadius, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, potRadius * 0.82, 0, Math.PI * 2);
          ctx.fillStyle = "#271a16";
          ctx.fill();

          const numPaddles = 8;
          for (let i = 0; i < numPaddles; i++) {
            const angle =
              (i * Math.PI * 2) / numPaddles + (i % 2 === 0 ? 0.2 : 0);
            const pLen = radius * (0.85 + (i % 3) * 0.15);
            const pW = radius * 0.32;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);

            ctx.strokeStyle = "#14532d";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, pLen * 0.35);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, pLen * 0.3);
            ctx.bezierCurveTo(pW, pLen * 0.5, pW * 0.8, pLen * 0.85, 0, pLen);
            ctx.bezierCurveTo(
              -pW * 0.8,
              pLen * 0.85,
              -pW,
              pLen * 0.5,
              0,
              pLen * 0.3,
            );
            ctx.fillStyle = i % 2 === 0 ? "#166534" : "#15803d";
            ctx.fill();
            ctx.strokeStyle = "#14532d";
            ctx.lineWidth = 1.0;
            ctx.stroke();

            ctx.strokeStyle = "#22c55e";
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(0, pLen * 0.3);
            ctx.lineTo(0, pLen);
            ctx.stroke();

            ctx.restore();
          }
        } else if (is2dMonstera) {
          ctx.beginPath();
          ctx.arc(cx, cy, potRadius, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, potRadius * 0.82, 0, Math.PI * 2);
          ctx.fillStyle = "#271a16";
          ctx.fill();

          const numMon = 7;
          for (let i = 0; i < numMon; i++) {
            const angle = (i * Math.PI * 2) / numMon;
            const dist = radius * 0.95;
            const mW = radius * 0.4;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);

            ctx.beginPath();
            ctx.moveTo(0, dist * 0.3);
            ctx.bezierCurveTo(mW, dist * 0.5, mW * 0.9, dist * 0.85, 0, dist);
            ctx.bezierCurveTo(
              -mW * 0.9,
              dist * 0.85,
              -mW,
              dist * 0.5,
              0,
              dist * 0.3,
            );
            ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
            ctx.fill();
            ctx.strokeStyle = "#14532d";
            ctx.lineWidth = 1.0;
            ctx.stroke();

            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(mW * 0.65, dist * 0.55);
            ctx.lineTo(mW * 0.2, dist * 0.55);
            ctx.moveTo(-mW * 0.65, dist * 0.55);
            ctx.lineTo(-mW * 0.2, dist * 0.55);
            ctx.moveTo(mW * 0.55, dist * 0.72);
            ctx.lineTo(mW * 0.15, dist * 0.72);
            ctx.moveTo(-mW * 0.55, dist * 0.72);
            ctx.lineTo(-mW * 0.15, dist * 0.72);
            ctx.stroke();

            ctx.restore();
          }
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, potRadius, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, potRadius * 0.82, 0, Math.PI * 2);
          ctx.fillStyle = "#271a16";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, potRadius * 0.18, 0, Math.PI * 2);
          ctx.fillStyle = "#3d2716";
          ctx.fill();

          const numLeaves = 8;
          for (let i = 0; i < numLeaves; i++) {
            const angle = (i * Math.PI * 2) / numLeaves;
            const fLen = radius * 0.95;
            const fW = radius * 0.35;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(
              fW * 0.35,
              fLen * 0.3,
              fW,
              fLen * 0.7,
              fW * 0.5,
              fLen,
            );
            ctx.bezierCurveTo(0, fLen * 1.05, -fW * 0.5, fLen, -fW, fLen * 0.7);
            ctx.bezierCurveTo(-fW * 0.35, fLen * 0.3, 0, 0, 0, 0);
            ctx.fillStyle = i % 2 === 0 ? "#166534" : "#14532d";
            ctx.fill();
            ctx.strokeStyle = "#14532d";
            ctx.lineWidth = 1.0;
            ctx.stroke();

            ctx.strokeStyle = "#4ade80";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, fLen);
            ctx.stroke();

            ctx.restore();
          }
        }
      }

      // 19F. TABLETOP FLOWER CENTERPIECE VASE (ROSE / PEONY & EUCALYPTUS)
      else if (isVase) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const r = Math.min(w, d) / 2;
        const vCid = (obj.catalogId || "").toLowerCase();
        const is2dOlive =
          vCid.includes("olive") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("olive"));
        const is2dPampas =
          vCid.includes("pampas") ||
          (Boolean(obj.name) && obj.name.toLowerCase().includes("pampas"));

        if (is2dOlive) {
          // Fluted Charcoal / Slate Urn
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
          ctx.fillStyle = "#334155";
          ctx.fill();
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Handles on sides
          [-1, 1].forEach((sign) => {
            ctx.beginPath();
            ctx.arc(cx + sign * (r * 0.62), cy, r * 0.16, 0, Math.PI * 2);
            ctx.fillStyle = "#1e293b";
            ctx.fill();
          });

          // Radiating olive boughs with opposite lanceolate leaves & dark olives
          for (let b = 0; b < 6; b++) {
            const bAngle = (b * Math.PI * 2) / 6 + 0.3;
            const bLen = r * 0.95;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(bAngle);

            ctx.strokeStyle = "#5c4a38";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, bLen);
            ctx.stroke();

            // 4 pairs of lanceolate olive leaves
            for (let l = 1; l <= 4; l++) {
              const ly = bLen * (0.35 + l * 0.16);
              [-1, 1].forEach((side) => {
                ctx.beginPath();
                ctx.ellipse(
                  side * (r * 0.22),
                  ly,
                  r * 0.09,
                  r * 0.2,
                  side * 0.5,
                  0,
                  Math.PI * 2,
                );
                ctx.fillStyle = side > 0 ? "#546c4f" : "#6a8463";
                ctx.fill();
                ctx.strokeStyle = "#3f523c";
                ctx.lineWidth = 0.6;
                ctx.stroke();
              });

              if (l === 2 || l === 4) {
                ctx.beginPath();
                ctx.arc(r * 0.12, ly + 2, r * 0.08, 0, Math.PI * 2);
                ctx.fillStyle = "#1c1917";
                ctx.fill();
              }
            }

            ctx.restore();
          }
        } else if (is2dPampas) {
          // Donut ceramic vase
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
          ctx.fillStyle = "#f5ebe0";
          ctx.fill();
          ctx.strokeStyle = "#d5c5b5";
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Center hole of donut vase
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
          ctx.fillStyle = "#e8dcd0";
          ctx.fill();
          ctx.stroke();

          // Feathery pampas grass plumes radiating outwards
          for (let p = 0; p < 7; p++) {
            const pAngle = (p * Math.PI * 2) / 7 + 0.2;
            const pLen = r * 0.95;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(pAngle);

            ctx.beginPath();
            ctx.moveTo(0, r * 0.25);
            ctx.quadraticCurveTo(r * 0.18, pLen * 0.6, 0, pLen);
            ctx.quadraticCurveTo(-r * 0.18, pLen * 0.6, 0, r * 0.25);
            ctx.fillStyle = p % 2 === 0 ? "#fef3c7" : "#fde68a";
            ctx.fill();
            ctx.strokeStyle = "#d4a373";
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.restore();
          }
        } else {
          const cx = x + w / 2;
          const cy = y + d / 2;
          const r = Math.min(w, d) / 2;

          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
          ctx.fill();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 1.5;
          ctx.stroke();

          for (let e = 0; e < 6; e++) {
            const ea = (e * Math.PI * 2) / 6 + 0.25;
            const ex = cx + Math.cos(ea) * (r * 0.85);
            const ey = cy + Math.sin(ea) * (r * 0.85);
            ctx.beginPath();
            ctx.arc(ex, ey, r * 0.16, 0, Math.PI * 2);
            ctx.fillStyle = "#65a30d";
            ctx.fill();
            ctx.strokeStyle = "#4d7c0f";
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }

          const blooms = [
            {
              dx: -r * 0.26,
              dy: -r * 0.2,
              color: "#fbcfe8",
              stroke: "#db2777",
              size: r * 0.38,
            },
            {
              dx: r * 0.26,
              dy: -r * 0.15,
              color: "#ffffff",
              stroke: "#cbd5e1",
              size: r * 0.36,
            },
            {
              dx: 0,
              dy: r * 0.26,
              color: "#f472b6",
              stroke: "#be185d",
              size: r * 0.4,
            },
            {
              dx: -r * 0.12,
              dy: r * 0.05,
              color: "#fdf2f8",
              stroke: "#f472b6",
              size: r * 0.32,
            },
          ];

          blooms.forEach((b) => {
            const bx = cx + b.dx;
            const by = cy + b.dy;

            ctx.beginPath();
            ctx.arc(bx, by, b.size, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.strokeStyle = b.stroke;
            ctx.lineWidth = 0.9;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(bx, by, b.size * 0.65, 0, Math.PI * 2);
            ctx.strokeStyle = b.stroke;
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(bx, by, b.size * 0.28, 0, Math.PI * 2);
            ctx.fillStyle = "#fef08a";
            ctx.fill();
          });
        }
      }

      // 19G. FOOTED MARBLE FRUIT BOWL
      else if (isFruitBowl) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const r = Math.min(w, d) / 2;

        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Fruit inside
        const fruits = [
          { dx: -r * 0.25, dy: -r * 0.1, color: "#facc15" }, // lemon
          { dx: r * 0.2, dy: -r * 0.2, color: "#65a30d" }, // green apple
          { dx: 0, dy: r * 0.25, color: "#f97316" }, // orange
        ];
        fruits.forEach((f) => {
          ctx.beginPath();
          ctx.arc(cx + f.dx, cy + f.dy, r * 0.26, 0, Math.PI * 2);
          ctx.fillStyle = f.color;
          ctx.fill();
          ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        });
      }

      // 19G1. ARTISAN LIVE-EDGE WALNUT SERVING BOARD
      else if (isCharcuterie) {
        const boardW = w * 0.82;
        const boardD = d * 0.78;
        const bx = x + (w - boardW) / 2;
        const by = y + (d - boardD) / 2;

        ctx.fillStyle = "#854d0e";
        ctx.beginPath();
        ctx.roundRect(bx, by, boardW, boardD, 4);
        ctx.fill();
        ctx.strokeStyle = "#54361e";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = "#713f12";
        ctx.fillRect(bx + boardW, by + boardD * 0.35, w * 0.14, boardD * 0.3);
        ctx.strokeStyle = "#54361e";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + boardW, by + boardD * 0.35, w * 0.14, boardD * 0.3);

        ctx.beginPath();
        ctx.arc(
          bx + boardW * 0.25,
          by + boardD * 0.5,
          boardD * 0.22,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(bx + boardW * 0.55, by + boardD * 0.3);
        ctx.lineTo(bx + boardW * 0.8, by + boardD * 0.7);
        ctx.stroke();
      }

      // 19G2. SATIN BRASS TAPER CANDLE TRIO
      else if (isCandles) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const r = Math.min(w, d) / 2;

        const candlePositions = [
          { dx: -w * 0.24, dy: 0, r: r * 0.36 },
          { dx: 0, dy: -d * 0.08, r: r * 0.42 },
          { dx: w * 0.24, dy: 0, r: r * 0.34 },
        ];

        candlePositions.forEach((cp) => {
          ctx.beginPath();
          ctx.arc(cx + cp.dx, cy + cp.dy, cp.r, 0, Math.PI * 2);
          ctx.fillStyle = "#d97706";
          ctx.fill();
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx + cp.dx, cy + cp.dy, cp.r * 0.48, 0, Math.PI * 2);
          ctx.fillStyle = "#fefce8";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx + cp.dx, cy + cp.dy, cp.r * 0.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ea580c";
          ctx.fill();
        });
      }

      // 19G3. CULINARY HERB TRIO IN BRASS TROUGH
      else if (isHerbs) {
        ctx.fillStyle = "#c5a059";
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, w - 4, d - 4, 3);
        ctx.fill();
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const potR = (d - 6) / 2;
        const potXs = [x + w * 0.22, x + w * 0.5, x + w * 0.78];

        potXs.forEach((px, idx) => {
          ctx.beginPath();
          ctx.arc(px, y + d / 2, potR * 0.88, 0, Math.PI * 2);
          ctx.fillStyle = "#b4532a";
          ctx.fill();
          ctx.strokeStyle = "#9a3412";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, y + d / 2, potR * 0.72, 0, Math.PI * 2);
          ctx.fillStyle = "#271a16";
          ctx.fill();

          if (idx === 0) {
            for (let b = 0; b < 5; b++) {
              const ba = (b * Math.PI * 2) / 5;
              const bx = px + Math.cos(ba) * (potR * 0.38);
              const by = y + d / 2 + Math.sin(ba) * (potR * 0.38);
              ctx.beginPath();
              ctx.arc(bx, by, potR * 0.34, 0, Math.PI * 2);
              ctx.fillStyle = "#16a34a";
              ctx.fill();
              ctx.strokeStyle = "#15803d";
              ctx.lineWidth = 0.8;
              ctx.stroke();
            }
          } else if (idx === 1) {
            for (let n = 0; n < 8; n++) {
              const na = (n * Math.PI * 2) / 8;
              ctx.strokeStyle = "#14532d";
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(px, y + d / 2);
              ctx.lineTo(
                px + Math.cos(na) * (potR * 0.75),
                y + d / 2 + Math.sin(na) * (potR * 0.75),
              );
              ctx.stroke();
            }
          } else {
            for (let t = 0; t < 6; t++) {
              const ta = (t * Math.PI * 2) / 6;
              const tx = px + Math.cos(ta) * (potR * 0.32);
              const ty = y + d / 2 + Math.sin(ta) * (potR * 0.32);
              ctx.beginPath();
              ctx.arc(tx, ty, potR * 0.28, 0, Math.PI * 2);
              ctx.fillStyle = "#15803d";
              ctx.fill();
            }
          }
        });
      }

      // 19G4. ENAMELED COOKWARE SET
      else if (isCookware) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        ctx.beginPath();
        ctx.arc(cx - w * 0.18, cy, d * 0.38, 0, Math.PI * 2);
        ctx.fillStyle = "#0f766e";
        ctx.fill();
        ctx.strokeStyle = "#134e4a";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - w * 0.18, cy, d * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "#d97706";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + w * 0.22, cy, d * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = "#1c1917";
        ctx.fill();
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#1c1917";
        ctx.fillRect(cx + w * 0.22 + d * 0.3, cy - 2, w * 0.16, 4);
      }

      // 19G5. CERAMIC SPICE CAROUSEL
      else if (isSpice) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const r = Math.min(w, d) / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = "#292524";
        ctx.fill();
        ctx.strokeStyle = "#1c1917";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const jarColors = [
          "#b45309",
          "#15803d",
          "#991b1b",
          "#ca8a04",
          "#475569",
          "#7c2d12",
        ];
        for (let j = 0; j < 6; j++) {
          const ja = (j * Math.PI * 2) / 6;
          const jx = cx + Math.cos(ja) * (r * 0.55);
          const jy = cy + Math.sin(ja) * (r * 0.55);
          ctx.beginPath();
          ctx.arc(jx, jy, r * 0.2, 0, Math.PI * 2);
          ctx.fillStyle = jarColors[j];
          ctx.fill();
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // 19H. WALL MIRRORS (ROUND BRASS OR BACKLIT RECTANGULAR LED)
      else if (isRoundMirror) {
        const cx = x + w / 2;
        const cy = y + d / 2;
        const rad = Math.max(6, Math.min(w, d) / 2);

        // Satin Brass Rim Ring
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fillStyle = "#d97706";
        ctx.fill();
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Inner Brass Highlight
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, rad - 1.2), 0, Math.PI * 2);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();

        // Reflective Silver-Blue Glass Disc (Authentic Mirror Shade)
        const mGrad = ctx.createLinearGradient(cx, cy - rad, cx, cy + rad);
        mGrad.addColorStop(0, "#ffffff");
        mGrad.addColorStop(0.5, "#ffffff");
        mGrad.addColorStop(1, "#ffffff");
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(3, rad - 2.2), 0, Math.PI * 2);
        ctx.fillStyle = mGrad;
        ctx.fill();
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Diagonal Reflection Glare Lines
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(3, rad - 2.2), 0, Math.PI * 2);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(cx - rad * 0.6, cy + rad * 0.6);
        ctx.lineTo(cx + rad * 0.4, cy - rad * 0.7);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = 2.0;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - rad * 0.3, cy + rad * 0.8);
        ctx.lineTo(cx + rad * 0.7, cy - rad * 0.4);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
      } else if (isMirror) {
        // Backlit LED Vanity Mirror (Rectangular)
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(x - 2, y - 2, w + 4, d + 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);

        // Reflection sheen line
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, d);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(x + 4, y + d - 2);
        ctx.lineTo(x + w * 0.6, y + 2);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();
      }

      // 19I. FRAMED WALL ART CANVAS
      else if (obj.catalogId.includes("art")) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x + 1.5, y + 1.5, w - 3, d - 3);
        ctx.fillStyle = "#475569";
        ctx.font = "bold 9px Inter, sans-serif";
        ctx.textAlign = "center";
        // ctx.fillText("ART", x + w / 2, y + d / 2 + 3);
      }

      // 19J. FLOATING WALL DISPLAY SHELF
      else if (obj.catalogId.includes("shelf")) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);
        ctx.fillStyle = "#475569";
        ctx.font = "bold 9px Inter, sans-serif";
        ctx.textAlign = "center";
        // ctx.fillText("SHELF", x + w / 2, y + d / 2 + 3);
      }

      // 19J2. ARCHITECTURAL FREESTANDING / PARTITION WALL
      else if (isWall) {
        // Solid dark wall body
        ctx.fillStyle = "#334155";
        ctx.fillRect(x, y, w, d);

        // 45° White Drywall Hatch Lines
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, d);
        ctx.clip();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 1.2;
        const totalDist = w + d;
        for (let offset = -d; offset < totalDist; offset += 9) {
          ctx.beginPath();
          ctx.moveTo(x + offset, y);
          ctx.lineTo(x + offset + d, y + d);
          ctx.stroke();
        }
        ctx.restore();

        // Architectural Perimeter Stroke
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
        ctx.strokeRect(x, y, w, d);
      }

      // 19K. ARCHITECTURAL STRUCTURAL PILLAR / COLUMN (From Scratch Builder)
      else if (isPillar) {
        if (isRoundColumn) {
          const cx = x + w / 2;
          const cy = y + d / 2;
          const rad = Math.max(4, Math.min(w, d) / 2);

          // Base solid fill (architectural concrete/plaster)
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();

          // Outer solid rim
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();

          // Inner dashed concentric ring
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Structural 45-degree crosshair
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.2;
          const arm = rad * 0.65;
          ctx.beginPath();
          ctx.moveTo(cx - arm, cy - arm);
          ctx.lineTo(cx + arm, cy + arm);
          ctx.moveTo(cx - arm, cy + arm);
          ctx.lineTo(cx + arm, cy - arm);
          ctx.stroke();

          // Center solid point
          ctx.fillStyle = "#1e293b";
          ctx.beginPath();
          ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Rectangular / Square Structural Pillar or Bump-Out Chase
          const isChase = obj.catalogId.includes("bumpout");

          // Solid background fill
          ctx.fillStyle = isChase ? "#ffffff" : "#ffffff";
          ctx.fillRect(x, y, w, d);

          // 45-degree architectural concrete hatching lines
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, w, d);
          ctx.clip();

          ctx.strokeStyle = isChase
            ? "rgba(100, 116, 139, 0.45)"
            : "rgba(51, 65, 85, 0.65)";
          ctx.lineWidth = 1.2;
          const hatchStep = 8;
          const totalDist = w + d;
          for (let offset = -d; offset < totalDist; offset += hatchStep) {
            ctx.beginPath();
            ctx.moveTo(x + offset, y);
            ctx.lineTo(x + offset + d, y + d);
            ctx.stroke();
          }

          // Center crosshair
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y + d);
          ctx.moveTo(x + w, y);
          ctx.lineTo(x, y + d);
          ctx.stroke();

          ctx.restore();

          // Perimeter concrete border
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x, y, w, d);

          // Inner offset border
          ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
          ctx.lineWidth = 1;
          ctx.strokeRect(
            x + 1.5,
            y + 1.5,
            Math.max(0, w - 3),
            Math.max(0, d - 3),
          );
        }
      }

      // 20. STANDARD BASE CABINETS (110° Top-Down Axonometric)
      else {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, w, d);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, d);
        ctx.strokeStyle = "rgba(241, 245, 249, 0.9)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1.5, y + 1.5, w - 3, d - 3);

        const isNorth = y < 30 * scale;
        const isSouth = y > (dimensions.lengthInches - 40) * scale;
        const isWest = x < 30 * scale;

        if (isNorth) {
          draw110FrontReveal(x, y + d - 8.5, w, 8.5, "doors");
        } else if (isSouth) {
          ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
          ctx.fillRect(x, y, w, 3.5);
          ctx.fillStyle = "#64748b";
          ctx.fillRect(x + w * 0.25, y + 1.2, w * 0.5, 1.2);
        } else if (isWest) {
          ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
          ctx.fillRect(x + w - 3.5, y, 3.5, d);
          ctx.fillStyle = "#64748b";
          ctx.fillRect(x + w - 2.5, y + d * 0.25, 1.2, d * 0.5);
        } else {
          ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
          ctx.fillRect(x, y, 3.5, d);
          ctx.fillStyle = "#64748b";
          ctx.fillRect(x + 1.2, y + d * 0.25, 1.2, d * 0.5);
        }
      }

      // Architectural readable identification label on 2D floor plan
      if (
        w >= 10 * scale &&
        d >= 10 * scale &&
        !isPlant &&
        !isVase &&
        !isFruitBowl
      ) {
        let label = obj.name || "";
        if (!label) {
          if (isPillar) {
            if (isRoundColumn) label = `COL Ø${obj.dimensions.width}"`;
            else if (obj.catalogId.includes("bumpout"))
              label = `CHASE ${obj.dimensions.width}"×${obj.dimensions.depth}"`;
            else
              label = `COL ${obj.dimensions.width}"×${obj.dimensions.depth}"`;
          } else if (isFridge) label = 'REF 36"';
          else if (isCooktop) label = 'INDUCTION 36"';
          else if (isGasRange) label = 'GAS RANGE 30"';
          else if (isDishwasher) label = 'DISHWASHER 24"';
          else if (isDoubleSink) label = 'DBL SINK 36"';
          else if (isApronSink) label = 'APRON SINK 36"';
          else if (isSingleSink) label = 'SINK 32"';
          else if (isPrepSink) label = 'PREP 18"';
          else if (isIsland) label = "ISLAND";
          else if (isVanity) label = "VANITY";
          else if (isBathtub) label = "TUB";
          else if (isToilet) label = "WC";
          else if (isHood) label = `CHIMNEY ${obj.dimensions.width}"`;
          else if (isMicrowave) label = `OTR MIC ${obj.dimensions.width}"`;
          else if (isDiningSet) label = "DINING SET";
          else if (isDiningTable) label = "TABLE";
          else if (isDiningChair) label = "CHAIR";
          else if (isStool) label = "STOOL";
          else if (isTall) label = `Tall Cab ${obj.dimensions.width}"`;
          else if (isGlassWallCab) label = `Glass Cab ${obj.dimensions.width}"`;
          else if (isOpenWallCab) label = `Shelf Cab ${obj.dimensions.width}"`;
          else if (isWallCab) label = `Upper Cab ${obj.dimensions.width}"`;
          else if (
            obj.category === "base_cabinet" ||
            isDrawerBase ||
            isCornerBase
          )
            label = `Base Cab ${obj.dimensions.width}"`;
        }

        // Item text labels intentionally hidden in 2D for a clean architectural CAD plan
      }

      // C. Selection Highlight & Interactive Resize Handles (Pure Black & White CAD Style)
      if (isSelected) {
        ctx.save();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 2, y - 2, w + 4, d + 4);

        const isChair =
          (obj.catalogId || "").includes("chair") ||
          obj.subcategory === "chair" ||
          (obj as any).renderType === "chair_dining" ||
          (obj.catalogId || "").includes("stool") ||
          (obj as any).renderType === "furniture_stool" ||
          (obj.name || "").toLowerCase().includes("chair") ||
          (obj.name || "").toLowerCase().includes("stool");
        if (!isChair) {
          // 8 Interactive Resize Handles: 4 corners + 4 edge centers
          const handles = [
            { cx: x - 2, cy: y - 2, isCorner: true },
            { cx: x + w + 2, cy: y - 2, isCorner: true },
            { cx: x - 2, cy: y + d + 2, isCorner: true },
            { cx: x + w + 2, cy: y + d + 2, isCorner: true },
            { cx: x + w + 2, cy: y + d / 2, isCorner: false },
            { cx: x - 2, cy: y + d / 2, isCorner: false },
            { cx: x + w / 2, cy: y - 2, isCorner: false },
            { cx: x + w / 2, cy: y + d + 2, isCorner: false },
          ];

          handles.forEach((h) => {
            ctx.beginPath();
            if (h.isCorner) {
              ctx.arc(h.cx, h.cy, 4.5, 0, Math.PI * 2);
            } else {
              ctx.rect(h.cx - 3.5, h.cy - 3.5, 7, 7);
            }
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.stroke();
          });

          // Floating Dimension Tooltip on top of selected element
          ctx.font = "bold 10px Inter, sans-serif";
          const nameHeader = obj.name ? `${obj.name} · ` : "";
          const dimStr = `${nameHeader}${Math.round(obj.dimensions.width)}" × ${Math.round(obj.dimensions.depth)}"`;
          const txtW = ctx.measureText(dimStr).width + 16;
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(x + w / 2 - txtW / 2, y - 24, txtW, 18);
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(dimStr, x + w / 2, y - 15);
        }

        ctx.restore();
      }

      ctx.restore();
    });

    // 5. Outer Room Walls (Only active walls drawn)
    if (hasAnyWall) {
      ctx.save();
      ctx.fillStyle = wallColor || "#F8FAFC";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.8;

      const allFourActive =
        isWallActive("north") &&
        isWallActive("south") &&
        isWallActive("east") &&
        isWallActive("west");

      if (allFourActive) {
        ctx.beginPath();
        // Outer perimeter
        ctx.rect(
          -wallThick,
          -wallThick,
          roomW + wallThick * 2,
          roomL + wallThick * 2,
        );
        // Inner room perimeter (cutout hole)
        ctx.rect(0, 0, roomW, roomL);
        ctx.fill("evenodd");

        // Outer wall boundary stroke
        ctx.strokeRect(
          -wallThick,
          -wallThick,
          roomW + wallThick * 2,
          roomL + wallThick * 2,
        );
        // Inner wall boundary stroke
        ctx.strokeRect(0, 0, roomW, roomL);
      } else {
        // Draw individual active walls
        if (isWallActive("north")) {
          ctx.fillRect(0, -wallThick, roomW, wallThick);
          ctx.strokeRect(0, -wallThick, roomW, wallThick);
        }
        if (isWallActive("south")) {
          ctx.fillRect(0, roomL, roomW, wallThick);
          ctx.strokeRect(0, roomL, roomW, wallThick);
        }
        if (isWallActive("west")) {
          ctx.fillRect(-wallThick, 0, wallThick, roomL);
          ctx.strokeRect(-wallThick, 0, wallThick, roomL);
        }
        if (isWallActive("east")) {
          ctx.fillRect(roomW, 0, wallThick, roomL);
          ctx.strokeRect(roomW, 0, wallThick, roomL);
        }
      }
      ctx.restore();
    }

    // 5B. Architectural Wall Openings (Doors with 90° Swing Arc & Windows with Glazing)
    ctx.save();
    openings.forEach((op) => {
      const opW = (op.widthInches || op.width || 36) * scale;
      let effectiveOffset =
        typeof op.offsetInches === "number"
          ? op.offsetInches
          : (op.offset ?? 0);
      if (resizingWall || resizingCorner) {
        if (
          (op.wall === "north" || op.wall === "south") &&
          wallDragDeltaRef.current.dx !== 0
        ) {
          effectiveOffset += wallDragDeltaRef.current.dx;
        } else if (
          (op.wall === "east" || op.wall === "west") &&
          wallDragDeltaRef.current.dz !== 0
        ) {
          effectiveOffset += wallDragDeltaRef.current.dz;
        }
      }
      const opOffset = effectiveOffset * scale;
      const swingSide = op.swingSide || "inswing";
      const swingDir = op.swingDirection || "right";

      let wallX = 0;
      let wallY = 0;
      let isHoriz = true;

      if (op.wall === "north") {
        wallX = opOffset;
        wallY = -wallThick;
        isHoriz = true;
      } else if (op.wall === "south") {
        wallX = opOffset;
        wallY = roomL;
        isHoriz = true;
      } else if (op.wall === "west") {
        wallX = -wallThick;
        wallY = opOffset;
        isHoriz = false;
      } else if (op.wall === "east") {
        wallX = roomW;
        wallY = opOffset;
        isHoriz = false;
      }

      // Cutout in the wall (cleans inner and outer wall strokes so doors & windows always stay clearly visible)
      ctx.fillStyle = "#fafbfa";
      if (isHoriz) {
        ctx.fillRect(wallX, wallY - 1.5, opW, wallThick + 3);
      } else {
        ctx.fillRect(wallX - 1.5, wallY, wallThick + 3, opW);
      }

      const isDoorType =
        op.type === "door" ||
        op.type === "double_door" ||
        op.type === "sliding_door" ||
        op.type === "bifold_door";
      if (isDoorType) {
        // Draw Door Jambs on both sides
        ctx.fillStyle = "#1e293b";
        if (isHoriz) {
          ctx.fillRect(wallX - 2, wallY, 3, wallThick);
          ctx.fillRect(wallX + opW - 1, wallY, 3, wallThick);
        } else {
          ctx.fillRect(wallX, wallY - 2, wallThick, 3);
          ctx.fillRect(wallX, wallY + opW - 1, wallThick, 3);
        }

        const doorStyle =
          op.style ||
          (op.type === "double_door"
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
                                  : op.name?.toLowerCase().includes("patio") ||
                                      op.name?.toLowerCase().includes("slider")
                                    ? "patio_slider"
                                    : op.name?.toLowerCase().includes("barn")
                                      ? "barn_door"
                                      : op.name?.toLowerCase().includes("slat")
                                        ? "modern_slat"
                                        : op.name
                                              ?.toLowerCase()
                                              .includes("pivot")
                                          ? "glass_pivot"
                                          : op.name
                                                ?.toLowerCase()
                                                .includes("arch")
                                            ? "arch_door"
                                            : op.name
                                                  ?.toLowerCase()
                                                  .includes("six") ||
                                                op.name
                                                  ?.toLowerCase()
                                                  .includes("colonial")
                                              ? "six_panel"
                                              : "shaker");
        // Draw Door Leaf & 90° Swing Arc
        ctx.save();
        const isDouble =
          doorStyle === "french" ||
          doorStyle === "double_barn" ||
          doorStyle === "plantation_pantry" ||
          op.type === "double_door";
        const isSlider =
          doorStyle === "patio_slider" ||
          doorStyle === "barn_door" ||
          doorStyle === "barn_kbrace" ||
          doorStyle === "double_barn" ||
          doorStyle === "pocket_door";
        const isBarn =
          doorStyle === "barn_door" ||
          doorStyle === "barn_kbrace" ||
          doorStyle === "double_barn";
        const isPivot = doorStyle === "glass_pivot";
        const isSlat = doorStyle === "modern_slat";

        const leafFill = isBarn
          ? "#c8a97e"
          : isSlat
            ? "#d4b996"
            : isPivot
              ? "#18181b"
              : isSlider
                ? "rgba(224, 242, 254, 0.85)"
                : "#ffffff";
        const leafStroke = isPivot
          ? "#0f172a"
          : isBarn || isSlat
            ? "#78350f"
            : isSlider
              ? "#0284c7"
              : "#0f172a";

        let hingeX = wallX;
        let hingeY = op.wall === "north" ? 0 : roomL;

        if (isSlider) {
          ctx.setLineDash([]);
          if (isHoriz) {
            ctx.fillStyle = isBarn ? "#c8a97e" : "rgba(224, 242, 254, 0.75)";
            ctx.strokeStyle = leafStroke;
            ctx.lineWidth = 1.4;
            ctx.fillRect(wallX, wallY + 0.5, opW * 0.52, wallThick * 0.45);
            ctx.strokeRect(wallX, wallY + 0.5, opW * 0.52, wallThick * 0.45);

            ctx.fillStyle = isBarn ? "#d4b996" : "rgba(186, 230, 253, 0.9)";
            ctx.fillRect(
              wallX + opW * 0.46,
              wallY + wallThick * 0.5,
              opW * 0.52,
              wallThick * 0.45,
            );
            ctx.strokeRect(
              wallX + opW * 0.46,
              wallY + wallThick * 0.5,
              opW * 0.52,
              wallThick * 0.45,
            );

            if (isBarn) {
              ctx.beginPath();
              ctx.moveTo(wallX + opW * 0.48, wallY + wallThick * 0.5);
              ctx.lineTo(wallX + opW * 0.96, wallY + wallThick * 0.92);
              ctx.strokeStyle = "#78350f";
              ctx.lineWidth = 1.2;
              ctx.stroke();

              ctx.fillStyle = "#0f172a";
              ctx.fillRect(
                wallX - 6,
                wallY + (op.wall === "north" ? wallThick : -2),
                opW + 18,
                2.5,
              );
              ctx.beginPath();
              ctx.arc(
                wallX + opW * 0.58,
                wallY + (op.wall === "north" ? wallThick : -1),
                2,
                0,
                Math.PI * 2,
              );
              ctx.arc(
                wallX + opW * 0.88,
                wallY + (op.wall === "north" ? wallThick : -1),
                2,
                0,
                Math.PI * 2,
              );
              ctx.fill();
            }

            ctx.beginPath();
            ctx.moveTo(wallX + opW * 0.58, wallY + wallThick * 0.72);
            ctx.lineTo(wallX + opW * 0.82, wallY + wallThick * 0.72);
            ctx.lineTo(wallX + opW * 0.78, wallY + wallThick * 0.72 - 2.5);
            ctx.moveTo(wallX + opW * 0.82, wallY + wallThick * 0.72);
            ctx.lineTo(wallX + opW * 0.78, wallY + wallThick * 0.72 + 2.5);
            ctx.strokeStyle = isBarn ? "#78350f" : "#0284c7";
            ctx.lineWidth = 1.3;
            ctx.stroke();
          } else {
            ctx.fillStyle = isBarn ? "#c8a97e" : "rgba(224, 242, 254, 0.75)";
            ctx.strokeStyle = leafStroke;
            ctx.lineWidth = 1.4;
            ctx.fillRect(wallX + 0.5, wallY, wallThick * 0.45, opW * 0.52);
            ctx.strokeRect(wallX + 0.5, wallY, wallThick * 0.45, opW * 0.52);

            ctx.fillStyle = isBarn ? "#d4b996" : "rgba(186, 230, 253, 0.9)";
            ctx.fillRect(
              wallX + wallThick * 0.5,
              wallY + opW * 0.46,
              wallThick * 0.45,
              opW * 0.52,
            );
            ctx.strokeRect(
              wallX + wallThick * 0.5,
              wallY + opW * 0.46,
              wallThick * 0.45,
              opW * 0.52,
            );

            if (isBarn) {
              ctx.beginPath();
              ctx.moveTo(wallX + wallThick * 0.5, wallY + opW * 0.48);
              ctx.lineTo(wallX + wallThick * 0.92, wallY + opW * 0.96);
              ctx.strokeStyle = "#78350f";
              ctx.lineWidth = 1.2;
              ctx.stroke();

              ctx.fillStyle = "#0f172a";
              ctx.fillRect(
                wallX + (op.wall === "west" ? wallThick : -2),
                wallY - 6,
                2.5,
                opW + 18,
              );
              ctx.beginPath();
              ctx.arc(
                wallX + (op.wall === "west" ? wallThick : -1),
                wallY + opW * 0.58,
                2,
                0,
                Math.PI * 2,
              );
              ctx.arc(
                wallX + (op.wall === "west" ? wallThick : -1),
                wallY + opW * 0.88,
                2,
                0,
                Math.PI * 2,
              );
              ctx.fill();
            }

            ctx.beginPath();
            ctx.moveTo(wallX + wallThick * 0.72, wallY + opW * 0.58);
            ctx.lineTo(wallX + wallThick * 0.72, wallY + opW * 0.82);
            ctx.lineTo(wallX + wallThick * 0.72 - 2.5, wallY + opW * 0.78);
            ctx.moveTo(wallX + wallThick * 0.72, wallY + opW * 0.82);
            ctx.lineTo(wallX + wallThick * 0.72 + 2.5, wallY + opW * 0.78);
            ctx.strokeStyle = isBarn ? "#78350f" : "#0284c7";
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }
        } else if (isDouble) {
          const halfW = opW / 2;
          ctx.beginPath();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = "#003f7d";
          ctx.lineWidth = 1.3;

          if (op.wall === "north") {
            ctx.arc(wallX, 0, halfW, 0, Math.PI / 2, false);
            ctx.moveTo(wallX + opW, 0);
            ctx.arc(wallX + opW, 0, halfW, Math.PI, Math.PI / 2, true);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillRect(wallX, 0, 2.5, halfW);
            ctx.strokeRect(wallX, 0, 2.5, halfW);
            ctx.fillRect(wallX + opW - 2.5, 0, 2.5, halfW);
            ctx.strokeRect(wallX + opW - 2.5, 0, 2.5, halfW);
          } else if (op.wall === "south") {
            ctx.arc(wallX, roomL, halfW, 0, (3 * Math.PI) / 2, true);
            ctx.moveTo(wallX + opW, roomL);
            ctx.arc(
              wallX + opW,
              roomL,
              halfW,
              Math.PI,
              (3 * Math.PI) / 2,
              false,
            );
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillRect(wallX, roomL - halfW, 2.5, halfW);
            ctx.strokeRect(wallX, roomL - halfW, 2.5, halfW);
            ctx.fillRect(wallX + opW - 2.5, roomL - halfW, 2.5, halfW);
            ctx.strokeRect(wallX + opW - 2.5, roomL - halfW, 2.5, halfW);
          } else if (op.wall === "west") {
            ctx.arc(0, wallY, halfW, 0, Math.PI / 2, false);
            ctx.moveTo(0, wallY + opW);
            ctx.arc(0, wallY + opW, halfW, 0, -Math.PI / 2, true);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillRect(0, wallY, halfW, 2.5);
            ctx.strokeRect(0, wallY, halfW, 2.5);
            ctx.fillRect(0, wallY + opW - 2.5, halfW, 2.5);
            ctx.strokeRect(0, wallY + opW - 2.5, halfW, 2.5);
          } else {
            ctx.arc(roomW, wallY, halfW, Math.PI, Math.PI / 2, true);
            ctx.moveTo(roomW, wallY + opW);
            ctx.arc(
              roomW,
              wallY + opW,
              halfW,
              Math.PI,
              (3 * Math.PI) / 2,
              false,
            );
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillRect(roomW - halfW, wallY, halfW, 2.5);
            ctx.strokeRect(roomW - halfW, wallY, halfW, 2.5);
            ctx.fillRect(roomW - halfW, wallY + opW - 2.5, halfW, 2.5);
            ctx.strokeRect(roomW - halfW, wallY + opW - 2.5, halfW, 2.5);
          }
        } else {
          if (op.wall === "north") {
            const swingIntoRoom = swingSide === "inswing";
            hingeX = swingDir === "right" ? wallX + opW : wallX;
            hingeY = swingIntoRoom ? 0 : -wallThick;

            // Dashed Swing Arc
            ctx.beginPath();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = "#003f7d";
            ctx.lineWidth = 1.3;
            if (swingDir === "right") {
              ctx.arc(hingeX, hingeY, opW, Math.PI, Math.PI / 2, true);
            } else {
              ctx.arc(hingeX, hingeY, opW, 0, Math.PI / 2, false);
            }
            ctx.stroke();

            // Door Leaf
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillStyle = leafFill;
            ctx.strokeStyle = leafStroke;
            ctx.fillRect(
              hingeX - (swingDir === "right" ? 2.5 : 0),
              hingeY,
              2.5,
              opW,
            );
            ctx.strokeRect(
              hingeX - (swingDir === "right" ? 2.5 : 0),
              hingeY,
              2.5,
              opW,
            );
          } else if (op.wall === "south") {
            const swingIntoRoom = swingSide === "inswing";
            hingeX = swingDir === "right" ? wallX + opW : wallX;
            hingeY = swingIntoRoom ? roomL : roomL + wallThick;

            // Dashed Swing Arc
            ctx.beginPath();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = "#003f7d";
            ctx.lineWidth = 1.3;
            if (swingDir === "right") {
              ctx.arc(hingeX, hingeY, opW, Math.PI, (3 * Math.PI) / 2, false);
            } else {
              ctx.arc(hingeX, hingeY, opW, 0, (3 * Math.PI) / 2, true);
            }
            ctx.stroke();

            // Door Leaf
            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillStyle = leafFill;
            ctx.strokeStyle = leafStroke;
            ctx.fillRect(
              hingeX - (swingDir === "right" ? 2.5 : 0),
              hingeY - opW,
              2.5,
              opW,
            );
            ctx.strokeRect(
              hingeX - (swingDir === "right" ? 2.5 : 0),
              hingeY - opW,
              2.5,
              opW,
            );
          } else if (op.wall === "west") {
            hingeX = swingSide === "inswing" ? 0 : -wallThick;
            hingeY = swingDir === "right" ? wallY + opW : wallY;

            ctx.beginPath();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = "#003f7d";
            ctx.lineWidth = 1.3;
            ctx.arc(hingeX, hingeY, opW, -Math.PI / 2, 0, false);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillStyle = leafFill;
            ctx.strokeStyle = leafStroke;
            ctx.fillRect(hingeX, hingeY - 1.5, opW, 2.5);
            ctx.strokeRect(hingeX, hingeY - 1.5, opW, 2.5);
          } else if (op.wall === "east") {
            hingeX = swingSide === "inswing" ? roomW : roomW + wallThick;
            hingeY = swingDir === "right" ? wallY + opW : wallY;

            ctx.beginPath();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = "#003f7d";
            ctx.lineWidth = 1.3;
            ctx.arc(hingeX, hingeY, opW, -Math.PI / 2, Math.PI, true);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.6;
            ctx.fillStyle = leafFill;
            ctx.strokeStyle = leafStroke;
            ctx.fillRect(hingeX - opW, hingeY - 1.5, opW, 2.5);
            ctx.strokeRect(hingeX - opW, hingeY - 1.5, opW, 2.5);
          }

          // Architectural Readable 2D Identification Label
          // opW is in canvas pixels; the label shows real inches.
          const opWIn = Math.round(op.widthInches || op.width || 36);
          const doorLabel = op.doorSpec
            ? `${op.doorSpec.leafCount > 1 ? "DBL " : ""}${op.doorSpec.name.toUpperCase().slice(0, 22)} ${opWIn}"`
            : doorStyle === "french"
              ? `FRENCH ${opWIn}"`
              : doorStyle === "patio_slider"
                ? `PATIO ${opWIn}"`
                : doorStyle === "barn_door" || doorStyle === "barn_kbrace"
                  ? `BARN ${opWIn}"`
                  : doorStyle === "double_barn"
                    ? `DBL BARN ${opWIn}"`
                    : doorStyle === "dutch_door"
                      ? `DUTCH ${opWIn}"`
                      : doorStyle === "plantation_pantry"
                        ? `PANTRY ${opWIn}"`
                        : doorStyle === "craftsman_dentil" ||
                            doorStyle === "craftsman_3panel"
                          ? `CRAFTSMAN ${opWIn}"`
                          : doorStyle === "farmhouse_5panel"
                            ? `FARMHOUSE ${opWIn}"`
                            : doorStyle === "pocket_door"
                              ? `POCKET ${opWIn}"`
                              : doorStyle === "prairie_single"
                                ? `PRAIRIE ${opWIn}"`
                                : doorStyle === "modern_slat"
                                  ? `SLAT ${opWIn}"`
                                  : doorStyle === "glass_pivot"
                                    ? `PIVOT ${opWIn}"`
                                    : doorStyle === "arch_door"
                                      ? `ARCH ${opWIn}"`
                                      : doorStyle === "six_panel"
                                        ? `COLONIAL ${opWIn}"`
                                        : `SHAKER ${opWIn}"`;

          ctx.save();
          ctx.font = "bold 8px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#003f7d";
          if (isHoriz) {
            const lblY = op.wall === "north" ? 11 : roomL - 11;
            ctx.fillText(doorLabel, wallX + opW / 2, lblY);
          } else {
            const lblX = op.wall === "west" ? 11 : roomW - 11;
            ctx.fillText(doorLabel, lblX, wallY + opW / 2);
          }
          ctx.restore();
        }
        ctx.restore();
      } else if (op.type === "window") {
        // Window with double glazed blue line & trim sills
        ctx.save();
        if (isHoriz) {
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wallX - 3, wallY);
          ctx.lineTo(wallX + opW + 3, wallY);
          ctx.moveTo(wallX - 3, wallY + wallThick);
          ctx.lineTo(wallX + opW + 3, wallY + wallThick);
          ctx.stroke();

          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(wallX, wallY + wallThick * 0.35);
          ctx.lineTo(wallX + opW, wallY + wallThick * 0.35);
          ctx.moveTo(wallX, wallY + wallThick * 0.65);
          ctx.lineTo(wallX + opW, wallY + wallThick * 0.65);
          ctx.stroke();
        } else {
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wallX, wallY - 3);
          ctx.lineTo(wallX, wallY + opW + 3);
          ctx.moveTo(wallX + wallThick, wallY - 3);
          ctx.lineTo(wallX + wallThick, wallY + opW + 3);
          ctx.stroke();

          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(wallX + wallThick * 0.35, wallY);
          ctx.lineTo(wallX + wallThick * 0.35, wallY + opW);
          ctx.moveTo(wallX + wallThick * 0.65, wallY);
          ctx.lineTo(wallX + wallThick * 0.65, wallY + opW);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Architectural Readable 2D Identification Label & Features for Windows
      if (op.type === "window") {
        const resolvedWinStyle =
          op.style ||
          (op.name?.toLowerCase().includes("crittall")
            ? "crittall_black"
            : op.name?.toLowerCase().includes("picture")
              ? "picture_window"
              : op.name?.toLowerCase().includes("transom")
                ? "transom_window"
                : op.name?.toLowerCase().includes("arch")
                  ? "arch_window"
                  : op.name?.toLowerCase().includes("bay")
                    ? "bay_window"
                    : op.name?.toLowerCase().includes("casement")
                      ? "casement"
                      : "double_hung");

        if (resolvedWinStyle === "bay_window") {
          const bayD = 10 * scale;
          ctx.strokeStyle = "#0284c7";
          ctx.fillStyle = "rgba(224, 242, 254, 0.4)";
          ctx.lineWidth = 1.4;
          if (op.wall === "north") {
            ctx.fillRect(wallX, wallY - bayD, opW, bayD);
            ctx.strokeRect(wallX, wallY - bayD, opW, bayD);
          } else if (op.wall === "south") {
            ctx.fillRect(wallX, wallY + wallThick, opW, bayD);
            ctx.strokeRect(wallX, wallY + wallThick, opW, bayD);
          } else if (op.wall === "west") {
            ctx.fillRect(wallX - bayD, wallY, bayD, opW);
            ctx.strokeRect(wallX - bayD, wallY, bayD, opW);
          } else if (op.wall === "east") {
            ctx.fillRect(wallX + wallThick, wallY, bayD, opW);
            ctx.strokeRect(wallX + wallThick, wallY, bayD, opW);
          }
        }

        const winLabel =
          resolvedWinStyle === "crittall_black"
            ? 'CRITTALL 48"'
            : resolvedWinStyle === "picture_window"
              ? 'PICTURE 60"'
              : resolvedWinStyle === "transom_window"
                ? 'TRANSOM 48"'
                : resolvedWinStyle === "arch_window"
                  ? 'ARCH 36"'
                  : resolvedWinStyle === "bay_window"
                    ? 'GARDEN BAY 48"'
                    : resolvedWinStyle === "casement"
                      ? 'CASEMENT 36"'
                      : 'COLONIAL 36"';

        ctx.save();
        ctx.font = "bold 8px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle =
          resolvedWinStyle === "crittall_black" ? "#0f172a" : "#0284c7";
        if (isHoriz) {
          const lblY = op.wall === "north" ? 11 : roomL - 11;
          ctx.fillText(winLabel, wallX + opW / 2, lblY);
        } else {
          const lblX = op.wall === "west" ? 11 : roomW - 11;
          ctx.fillText(winLabel, lblX, wallY + opW / 2);
        }
        ctx.restore();
      }

      // 5C. Active Selection Highlight on Wall Opening
      if (op.id === selectedOpeningId) {
        ctx.save();
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 2]);
        if (isHoriz) {
          ctx.strokeRect(wallX - 3, wallY - 3, opW + 6, wallThick + 6);
        } else {
          ctx.strokeRect(wallX - 3, wallY - 3, wallThick + 6, opW + 6);
        }
        ctx.setLineDash([]);
        ctx.fillStyle = "#0284c7";
        const nodes = isHoriz
          ? [
              { x: wallX - 3, y: wallY - 3 },
              { x: wallX + opW + 3, y: wallY - 3 },
              { x: wallX - 3, y: wallY + wallThick + 3 },
              { x: wallX + opW + 3, y: wallY + wallThick + 3 },
            ]
          : [
              { x: wallX - 3, y: wallY - 3 },
              { x: wallX + wallThick + 3, y: wallY - 3 },
              { x: wallX - 3, y: wallY + opW + 3 },
              { x: wallX + wallThick + 3, y: wallY + opW + 3 },
            ];
        nodes.forEach((n) => {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
        ctx.restore();
      }
    });
    ctx.restore();

    // 6. Clean Architectural Dimension Callouts, Corner Handles & Center Curve Nodes (Only when walls exist)
    if (hasAnyWall) {
      ctx.save();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.2;
      ctx.fillStyle = "#1e293b";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const widthFtIn = formatFeetInches(dimensions.widthInches);
      const lengthFtIn = formatFeetInches(dimensions.lengthInches);

      // TOP: Clean Architectural North Dimension Line
      const topDimY = -wallThick - 18;
      ctx.beginPath();
      ctx.moveTo(0, -wallThick - 2);
      ctx.lineTo(0, topDimY - 6);
      ctx.moveTo(roomW, -wallThick - 2);
      ctx.lineTo(roomW, topDimY - 6);
      ctx.moveTo(0, topDimY);
      ctx.lineTo(roomW, topDimY);
      // 45° Tick marks
      ctx.moveTo(-4, topDimY + 4);
      ctx.lineTo(4, topDimY - 4);
      ctx.moveTo(roomW - 4, topDimY + 4);
      ctx.lineTo(roomW + 4, topDimY - 4);
      ctx.stroke();

      // Centered Width Dimension Text
      ctx.font = "bold 11px Inter, sans-serif";
      const northTextW = ctx.measureText(widthFtIn).width + 12;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(roomW / 2 - northTextW / 2, topDimY - 8, northTextW, 16);
      ctx.fillStyle = "#1e293b";
      ctx.fillText(widthFtIn, roomW / 2, topDimY);

      // LEFT: Clean Architectural West Dimension Line
      const leftDimX = -wallThick - 22;
      ctx.beginPath();
      ctx.moveTo(-wallThick - 2, 0);
      ctx.lineTo(leftDimX - 6, 0);
      ctx.moveTo(-wallThick - 2, roomL);
      ctx.lineTo(leftDimX - 6, roomL);
      ctx.moveTo(leftDimX, 0);
      ctx.lineTo(leftDimX, roomL);
      // 45° Tick marks
      ctx.moveTo(leftDimX + 4, -4);
      ctx.lineTo(leftDimX - 4, 4);
      ctx.moveTo(leftDimX + 4, roomL - 4);
      ctx.lineTo(leftDimX - 4, roomL + 4);
      ctx.stroke();

      // Centered Length Dimension Text
      const westTextW = ctx.measureText(lengthFtIn).width + 12;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(leftDimX - westTextW / 2, roomL / 2 - 8, westTextW, 16);
      ctx.fillStyle = "#1e293b";
      ctx.fillText(lengthFtIn, leftDimX, roomL / 2);

      // 4 Draggable Corner Handles (Resize both dimensions simultaneously)
      const corners = [
        { id: "nw", x: 0, y: 0 },
        { id: "ne", x: roomW, y: 0 },
        { id: "sw", x: 0, y: roomL },
        { id: "se", x: roomW, y: roomL },
      ];
      corners.forEach((c) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "#003f7d";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#003f7d";
        ctx.fill();
        ctx.restore();
      });

      // Active Resizing Dynamic Guidelines
      if (resizingWall || resizingCorner) {
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(0, 0, roomW, roomL);
        ctx.setLineDash([]);
      }

      ctx.restore();
    }

    // 14. Landmark Spotlight Beacon for Active Fit Alert / Validation Issue
    if (activeValidationAlert) {
      let ptX = activeValidationAlert.point?.x;
      let ptZ = activeValidationAlert.point?.z;
      if (ptX === undefined || ptZ === undefined) {
        if (activeValidationAlert.objectId) {
          const obj = objects.find(
            (o) => o.id === activeValidationAlert.objectId,
          );
          if (obj) {
            ptX = obj.position.x + (obj.dimensions?.width || 24) / 2;
            ptZ = obj.position.z + (obj.dimensions?.depth || 24) / 2;
          }
        }
      }

      if (ptX !== undefined && ptZ !== undefined) {
        const cx = ptX * scale;
        const cy = ptZ * scale;

        ctx.save();

        // 1. Radiant ground beacon spotlight (large radial gradient)
        const beaconRadius = Math.max(40 * scale, 64);
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, beaconRadius);
        const isError = activeValidationAlert.severity === "error";
        const colorCore = isError
          ? "rgba(239, 68, 68, 0.45)"
          : "rgba(245, 158, 11, 0.45)";
        const colorMid = isError
          ? "rgba(239, 68, 68, 0.18)"
          : "rgba(245, 158, 11, 0.18)";
        const colorEdge = isError
          ? "rgba(239, 68, 68, 0)"
          : "rgba(245, 158, 11, 0)";

        grad.addColorStop(0, colorCore);
        grad.addColorStop(0.5, colorMid);
        grad.addColorStop(1, colorEdge);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, beaconRadius, 0, Math.PI * 2);
        ctx.fill();

        // 2. Concentric radar target rings
        const ringColor = isError
          ? "rgba(239, 68, 68, 0.9)"
          : "rgba(245, 158, 11, 0.9)";
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);

        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(16 * scale, 22), 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(28 * scale, 38), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crosshairs
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.5;
        const chSize = 10;
        ctx.beginPath();
        ctx.moveTo(cx - chSize, cy);
        ctx.lineTo(cx + chSize, cy);
        ctx.moveTo(cx, cy - chSize);
        ctx.lineTo(cx, cy + chSize);
        ctx.stroke();

        // 3. Central bright landmark pin
        ctx.fillStyle = isError ? "#ef4444" : "#f59e0b";
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    // 15. Saved comment pins + active reference point target
    if (commentPins && commentPins.length > 0) {
      commentPins.forEach((pin) => {
        if (!pin.point) return;
        const px = pin.point.x;
        const pz = typeof pin.point.z === "number" ? pin.point.z : pin.point.y;
        const cx = px * scale;
        const cy = pz * scale;
        const status = pin.resolutionStatus ?? (pin.resolved ? "done" : "open");
        const fill =
          status === "done"
            ? "#059669"
            : status === "rejected"
              ? "#e11d48"
              : "#003f7d";

        ctx.save();
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(pin.index), cx, cy + 0.5);
        ctx.restore();
      });
    }

    if (activeCommentPoint) {
      const px = activeCommentPoint.x;
      const pz =
        typeof activeCommentPoint.z === "number"
          ? activeCommentPoint.z
          : (activeCommentPoint.y ?? 0);
      const cx = px * scale;
      const cy = pz * scale;

      ctx.save();
      ctx.strokeStyle = "#003f7d";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#003f7d";
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }, [
    dimensions,
    openings,
    objects,
    selectedObjectId,
    selectedOpeningId,
    pan,
    scale,
    cabinetColor,
    wallColor,
    wallDesign,
    wallName,
    resizingWall,
    formatFeetInches,
    containerSize,
    activeValidationAlert,
    commentPins,
    activeCommentPoint,
  ]);

  // Keyboard navigation & Object/Opening transformation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lockViewport || activeTool === "view") return;
      if (
        (e.target as HTMLElement)?.tagName === "INPUT" ||
        (e.target as HTMLElement)?.tagName === "TEXTAREA"
      )
        return;

      // Opening keyboard controls
      if (selectedOpeningId) {
        const op = openings.find((o) => o.id === selectedOpeningId);
        if (op) {
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            const step = stepOpeningAlongWalls(op, -2, dimensions);
            onUpdateOpening?.({
              ...op,
              wall: step.wall,
              offsetInches: step.offsetInches,
              offset: step.offsetInches,
            });
            return;
          }
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = stepOpeningAlongWalls(op, 2, dimensions);
            onUpdateOpening?.({
              ...op,
              wall: step.wall,
              offsetInches: step.offsetInches,
              offset: step.offsetInches,
            });
            return;
          }
          if (e.key === "r" || e.key === "R") {
            e.preventDefault();
            const rotated = rotateOpeningToNextWall(op, dimensions, "cw");
            onUpdateOpening?.({
              ...op,
              wall: rotated.wall,
              offsetInches: rotated.offsetInches,
              offset: rotated.offsetInches,
            });
            return;
          }
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            onDeleteOpening?.(op.id);
            onSelectOpening?.(null);
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            onSelectOpening?.(null);
            return;
          }
        }
      }

      // Furniture/Cabinet keyboard controls
      if (selectedObjectId) {
        const obj = objects.find((o) => o.id === selectedObjectId);
        if (obj) {
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            onDeleteObject(obj.id);
            onSelectObject(null);
            return;
          }
          if (
            e.key === "ArrowLeft" ||
            e.key === "ArrowRight" ||
            e.key === "ArrowUp" ||
            e.key === "ArrowDown"
          ) {
            e.preventDefault();
            const step = e.shiftKey ? 6 : 1;
            let dx = 0;
            let dz = 0;
            if (e.key === "ArrowLeft") dx = -step;
            if (e.key === "ArrowRight") dx = step;
            if (e.key === "ArrowUp") dz = -step;
            if (e.key === "ArrowDown") dz = step;

            const isRot = obj.rotation === 90 || obj.rotation === 270;
            const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
            const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;
            const maxX = Math.max(0, dimensions.widthInches - effW);
            const maxZ = Math.max(0, dimensions.lengthInches - effD);
            const newX = Math.max(0, Math.min(maxX, obj.position.x + dx));
            const newZ = Math.max(0, Math.min(maxZ, obj.position.z + dz));

            onUpdateObject({
              ...obj,
              position: { ...obj.position, x: newX, z: newZ },
            });
            return;
          }
          if ((e.ctrlKey || e.metaKey) && (e.key === "d" || e.key === "D")) {
            e.preventDefault();
            if (onAddDesignObject) {
              const isRot = obj.rotation === 90 || obj.rotation === 270;
              const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
              const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;
              const maxX = Math.max(0, dimensions.widthInches - effW);
              const maxZ = Math.max(0, dimensions.lengthInches - effD);
              const dupX = Math.min(maxX, obj.position.x + 12);
              const dupZ = Math.min(maxZ, obj.position.z + 12);
              const duplicated: DesignObject = {
                ...obj,
                id: `obj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                name: `${obj.name} (Copy)`,
                position: { ...obj.position, x: dupX, z: dupZ },
              };
              onAddDesignObject(duplicated);
              onSelectObject(duplicated.id);
            }
            return;
          }
          if (e.key === "r" || e.key === "R") {
            e.preventDefault();
            const newRot = (obj.rotation + 90) % 360;
            const isRot = newRot === 90 || newRot === 270;
            const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
            const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;

            const maxX = Math.max(0, dimensions.widthInches - effW);
            const maxZ = Math.max(0, dimensions.lengthInches - effD);
            let finalX = Math.max(0, Math.min(maxX, obj.position.x));
            let finalZ = Math.max(0, Math.min(maxZ, obj.position.z));

            onUpdateObject({
              ...obj,
              rotation: newRot,
              position: {
                ...obj.position,
                x: finalX,
                z: finalZ,
              },
            });
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            onSelectObject(null);
            return;
          }
        }
      }

      // Viewport Fit to view hotkey
      if (
        !selectedObjectId &&
        !selectedOpeningId &&
        (e.key === "f" || e.key === "F")
      ) {
        e.preventDefault();
        fitToView();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedOpeningId,
    selectedObjectId,
    openings,
    objects,
    dimensions,
    onUpdateOpening,
    onDeleteOpening,
    onSelectOpening,
    onUpdateObject,
    onDeleteObject,
    onSelectObject,
  ]);

  // Pointer event handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const roomPos = screenToRoom(clientX, clientY);
    lastCursorPosRef.current = { x: clientX, y: clientY };

    setContextMenu(null);

    if (activeTool !== "view") {
      // 0. Check if an interactive resize handle of the selected object was clicked
      if (selectedObjectId) {
        const curSelected = objects.find((o) => o.id === selectedObjectId);
        if (curSelected) {
          const handle = getObjectResizeHandleAtPoint(
            roomPos.x,
            roomPos.z,
            curSelected,
          );
          if (handle) {
            setResizingObjectHandle({
              objectId: curSelected.id,
              handle,
              initialW: curSelected.dimensions.width,
              initialD: curSelected.dimensions.depth,
              initialX: curSelected.position.x,
              initialZ: curSelected.position.z,
              startMouseX: clientX,
              startMouseY: clientY,
            });
            return;
          }
        }
      }

      // 1. Check if a room corner handle was clicked for interactive dual-axis resizing
      if (onUpdateDimensions) {
        const clickedCorner = getCornerAtPoint(roomPos.x, roomPos.z);
        if (clickedCorner) {
          if (e && e.currentTarget) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
          }
          onSelectOpening?.(null);
          onSelectObject(null);
          setResizingCorner(clickedCorner);
          wallDragDeltaRef.current = { dx: 0, dz: 0 };
          setWallDragStart({
            mouseX: clientX,
            mouseY: clientY,
            initialW: dimensions.widthInches,
            initialL: dimensions.lengthInches,
            initialPanX: pan.x,
            initialPanY: pan.y,
          });
          return;
        }
      }

      // 2. Check if a wall opening (door or window) was clicked
      const clickedOpening = getOpeningAtPoint(roomPos.x, roomPos.z);
      if (clickedOpening) {
        if (e && e.currentTarget) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        onSelectObject(null);
        onSelectOpening?.(clickedOpening.id);
        setDraggingOpeningId(clickedOpening.id);
        const curOffset =
          typeof clickedOpening.offsetInches === "number"
            ? clickedOpening.offsetInches
            : (clickedOpening.offset ?? 0);
        const mouseAlongWall =
          clickedOpening.wall === "north" || clickedOpening.wall === "south"
            ? roomPos.x
            : roomPos.z;
        const opW = clickedOpening.widthInches || clickedOpening.width || 36;
        const grabOffset = Math.max(
          0,
          Math.min(opW, mouseAlongWall - curOffset),
        );
        setOpeningDragOffset(grabOffset);
        openingDragOffsetRef.current = grabOffset;
        lastOpeningWallRef.current = clickedOpening.wall;
        return;
      }

      // 3. Check if a wall or cabinet/furniture object was clicked (Immediate selection & dragging!)
      const clickedObj = getObjectAtPoint(roomPos.x, roomPos.z);
      if (clickedObj) {
        if (e && e.currentTarget) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        onSelectOpening?.(null);
        onSelectObject(clickedObj.id);
        setDraggingObjectId(clickedObj.id);
        setDragOffset({
          x: roomPos.x - clickedObj.position.x,
          y: roomPos.z - clickedObj.position.z,
        });

        const rot = clickedObj.rotation || 0;
        let initWall: "north" | "south" | "east" | "west" = "north";
        if (rot === 90) initWall = "west";
        else if (rot === 270) initWall = "east";
        else if (rot === 180) initWall = "south";
        else initWall = "north";
        wallItemCurrentWallRef.current = initWall;

        const itemW = clickedObj.dimensions.width;
        let offsetAlong = 0;
        if (rot === 90 || rot === 270) {
          offsetAlong = roomPos.z - clickedObj.position.z;
        } else {
          offsetAlong = roomPos.x - clickedObj.position.x;
        }
        const ratio = Math.max(0, Math.min(1, offsetAlong / (itemW || 1)));
        wallItemGrabRatioRef.current = isNaN(ratio) ? 0.5 : ratio;
        return;
      }

      // 4. Check if an outer room wall edge was clicked for single-axis resizing
      if (onUpdateDimensions) {
        const clickedWall = getWallAtPoint(roomPos.x, roomPos.z);
        if (clickedWall) {
          if (e && e.currentTarget) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
          }
          onSelectOpening?.(null);
          onSelectObject(null);
          setResizingWall(clickedWall);
          wallDragDeltaRef.current = { dx: 0, dz: 0 };
          setWallDragStart({
            mouseX: clientX,
            mouseY: clientY,
            initialW: dimensions.widthInches,
            initialL: dimensions.lengthInches,
            initialPanX: pan.x,
            initialPanY: pan.y,
          });
          return;
        }
      }
    }

    // 4. Clicked empty room space (or locked viewport): deselect or select object in read-only mode, no panning
    if (lockViewport) {
      const clickedOpening = getOpeningAtPoint(roomPos.x, roomPos.z);
      const clickedObj = clickedOpening
        ? null
        : getObjectAtPoint(roomPos.x, roomPos.z);
      onSelectOpening?.(clickedOpening ? clickedOpening.id : null);
      onSelectObject(clickedObj ? clickedObj.id : null);

      if (onPickSceneTarget) {
        const clampedX = Math.max(
          0,
          Math.min(dimensions.widthInches, Number(roomPos.x.toFixed(1))),
        );
        const clampedZ = Math.max(
          0,
          Math.min(dimensions.lengthInches, Number(roomPos.z.toFixed(1))),
        );
        const ptLabel = `${formatFeetInches(clampedX)} × ${formatFeetInches(clampedZ)}`;
        onPickSceneTarget({
          objectId: clickedObj?.id || clickedOpening?.id,
          objectName:
            clickedObj?.name ||
            clickedOpening?.name ||
            (clickedOpening
              ? `${clickedOpening.type.replace(/_/g, " ")} (${clickedOpening.wall} wall)`
              : undefined),
          point: {
            x: clampedX,
            y: 0,
            z: clampedZ,
            view: "2d",
            label: ptLabel,
          },
        });
      }
      return;
    }

    onSelectOpening?.(null);
    onSelectObject(null);
    isPanningRef.current = true;
    setIsPanning(true);
    dragStartRef.current = {
      x: e.clientX - panRef.current.x,
      y: e.clientY - panRef.current.y,
    };
    setDragStart(dragStartRef.current);
    if (canvasRef.current) canvasRef.current.style.cursor = "grabbing";
  };

  const rafRef = useRef<number | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    lastCursorPosRef.current = { x: clientX, y: clientY };
    setCursorRoomCoords(screenToRoom(clientX, clientY));

    // A0. Resizing Placed Design Object or Freely Placed Wall (Locked 1:1 to Cursor)
    if (resizingObjectHandle) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const curObj = objects.find(
          (o) => o.id === resizingObjectHandle.objectId,
        );
        if (!curObj) return;

        const roomPos = screenToRoom(clientX, clientY);
        const isRot = curObj.rotation === 90 || curObj.rotation === 270;
        const h = resizingObjectHandle.handle;

        const anchorX = resizingObjectHandle.initialX;
        const anchorZ = resizingObjectHandle.initialZ;
        const initW = resizingObjectHandle.initialW;
        const initD = resizingObjectHandle.initialD;

        let newW = initW;
        let newD = initD;
        let newX = anchorX;
        let newZ = anchorZ;

        const clampE = true;
        const clampW = true;
        const clampS = true;
        const clampN = true;

        if (!isRot) {
          // East / West handles
          if (h.includes("e")) {
            newX = anchorX;
            const maxW = clampE
              ? Math.max(6, dimensions.widthInches - anchorX)
              : 600;
            newW = Math.max(6, Math.min(maxW, Math.round(roomPos.x - anchorX)));
          } else if (h.includes("w")) {
            const anchorRight = anchorX + initW;
            const minX = clampW ? 0 : -600;
            newX = Math.max(
              minX,
              Math.min(anchorRight - 6, Math.round(roomPos.x)),
            );
            newW = Math.max(6, anchorRight - newX);
          }

          // South / North handles
          if (h.includes("s")) {
            newZ = anchorZ;
            const maxD = clampS
              ? Math.max(4, dimensions.lengthInches - anchorZ)
              : 600;
            newD = Math.max(4, Math.min(maxD, Math.round(roomPos.z - anchorZ)));
          } else if (h.includes("n")) {
            const anchorBottom = anchorZ + initD;
            const minZ = clampN ? 0 : -600;
            newZ = Math.max(
              minZ,
              Math.min(anchorBottom - 4, Math.round(roomPos.z)),
            );
            newD = Math.max(4, anchorBottom - newZ);
          }
        } else {
          // Rotated 90° or 270°: screen X affects depth, screen Y affects width
          if (h.includes("e")) {
            newX = anchorX;
            const maxD = clampE
              ? Math.max(4, dimensions.widthInches - anchorX)
              : 600;
            newD = Math.max(4, Math.min(maxD, Math.round(roomPos.x - anchorX)));
          } else if (h.includes("w")) {
            const anchorRight = anchorX + initD;
            const minX = clampW ? 0 : -600;
            newX = Math.max(
              minX,
              Math.min(anchorRight - 4, Math.round(roomPos.x)),
            );
            newD = Math.max(4, anchorRight - newX);
          }

          if (h.includes("s")) {
            newZ = anchorZ;
            const maxW = clampS
              ? Math.max(6, dimensions.lengthInches - anchorZ)
              : 600;
            newW = Math.max(6, Math.min(maxW, Math.round(roomPos.z - anchorZ)));
          } else if (h.includes("n")) {
            const anchorBottom = anchorZ + initW;
            const minZ = clampN ? 0 : -600;
            newZ = Math.max(
              minZ,
              Math.min(anchorBottom - 6, Math.round(roomPos.z)),
            );
            newW = Math.max(6, anchorBottom - newZ);
          }
        }

        onUpdateObject({
          ...curObj,
          dimensions: {
            ...curObj.dimensions,
            width: newW,
            depth: newD,
          },
          position: {
            ...curObj.position,
            x: newX,
            z: newZ,
          },
        });
      });
      return;
    }

    // A. Dragging Wall Opening Along Its Wall and Across Adjacent Walls
    if (draggingOpeningId) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const roomPos = screenToRoom(clientX, clientY);
        const op = openings.find((o) => o.id === draggingOpeningId);
        if (!op) return;

        const opW = op.widthInches || op.width || 36;
        const currentWall = (lastOpeningWallRef.current as any) || op.wall;
        const target = projectPointToRoomWalls(
          roomPos.x,
          roomPos.z,
          dimensions,
          opW,
          currentWall,
          openingDragOffsetRef.current,
        );

        if (target.wall !== currentWall) {
          lastOpeningWallRef.current = target.wall;
          const newMouseCoord =
            target.wall === "north" || target.wall === "south"
              ? roomPos.x
              : roomPos.z;
          openingDragOffsetRef.current = Math.max(
            0,
            Math.min(opW, newMouseCoord - target.offsetInches),
          );
          setOpeningDragOffset(openingDragOffsetRef.current);
        }

        onUpdateOpening?.({
          ...op,
          wall: target.wall,
          offsetInches: target.offsetInches,
          offset: target.offsetInches,
        });
      });
      return;
    }

    // B. Dragging Cabinet / Furniture Object or Partition Wall (Strictly Contained Inside Walls Structure)
    if (draggingObjectId) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const roomPos = screenToRoom(clientX, clientY);
        const targetObj = objects.find((o) => o.id === draggingObjectId);
        if (!targetObj) return;

        const isPillar =
          (targetObj.category as any) === "pillar" ||
          targetObj.catalogId.includes("pillar") ||
          targetObj.catalogId.includes("column") ||
          targetObj.catalogId.includes("bumpout");

        const origW = targetObj.dimensions.width;
        const origD = targetObj.dimensions.depth;
        const curRot = targetObj.rotation || 0;

        const isRotated = curRot === 90 || curRot === 270;
        const effW = isRotated ? origD : origW;
        const effD = isRotated ? origW : origD;

        const rawX = Math.round(roomPos.x - dragOffset.x);
        const rawZ = Math.round(roomPos.z - dragOffset.y);

        let finalX: number;
        let finalZ: number;
        let finalRot = curRot;
        let finalY: number;

        const isWallMounted =
          isWallMountedItem(targetObj) ||
          isWallCabinetItem(targetObj) ||
          isChimneyItem(targetObj) ||
          isWallDecorItem(targetObj);

        if (isChimneyItem(targetObj)) {
          // Range hoods / chimneys strictly snap above cooktop/range or to perimeter walls at 66"!
          const snapped = snapChimneyToWallOrRange(
            targetObj,
            roomPos.x,
            roomPos.z,
            dimensions.widthInches,
            dimensions.lengthInches,
            objects,
            false,
            dimensions.activeWalls,
            wallItemCurrentWallRef.current,
            wallItemGrabRatioRef.current,
          );
          wallItemCurrentWallRef.current = snapped.wall;
          finalX = snapped.x;
          finalZ = snapped.z;
          finalRot = snapped.rotation;
          finalY = 66;
        } else if (isWallMounted && hasAnyWall) {
          // Wall cabinets MUST be set on the perimeter walls and auto set height!
          const snapped = snapWallCabinetToWall(
            targetObj,
            roomPos.x,
            roomPos.z,
            dimensions.widthInches,
            dimensions.lengthInches,
            objects,
            dimensions.activeWalls,
            wallItemCurrentWallRef.current,
            wallItemGrabRatioRef.current,
          );
          wallItemCurrentWallRef.current = snapped.wall;
          finalX = snapped.x;
          finalZ = snapped.z;
          finalRot = snapped.rotation;
          finalY = snapped.y;
        } else {
          const isRotated = curRot === 90 || curRot === 270;
          const effW = isRotated ? origD : origW;
          const effD = isRotated ? origW : origD;
          const maxX = Math.max(0, dimensions.widthInches - effW);
          const maxZ = Math.max(0, dimensions.lengthInches - effD);
          finalX = Math.max(0, Math.min(maxX, rawX));
          finalZ = Math.max(0, Math.min(maxZ, rawZ));

          // Check if placed on top of another object (e.g. countertop, island, dining table, shelf)
          const otherObjects = objects.filter((o) => o.id !== targetObj.id);
          const stackY = calculateStackedElevation(
            {
              ...targetObj,
              rotation: curRot,
              position: { ...targetObj.position, y: undefined },
            },
            finalX,
            finalZ,
            otherObjects,
          );
          finalY = stackY;
        }

        if (
          targetObj.position.x !== finalX ||
          targetObj.position.z !== finalZ ||
          targetObj.position.y !== finalY ||
          targetObj.rotation !== finalRot
        ) {
          onUpdateObject({
            ...targetObj,
            rotation: finalRot,
            position: {
              ...targetObj.position,
              x: finalX,
              y: finalY,
              z: finalZ,
            },
          });
        }
      });
      return;
    }

    // C1. Resizing Both Dimensions from Corner (Anchoring opposite corner)
    if (resizingCorner && onUpdateDimensions) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        let newW = wallDragStart.initialW;
        let newL = wallDragStart.initialL;
        let shiftPanX = 0;
        let shiftPanY = 0;
        let deltaObjX = 0;
        let deltaObjZ = 0;

        if (resizingCorner === "se") {
          // Anchored at NW corner (0, 0). Expands East and South.
          const deltaX = (clientX - wallDragStart.mouseX) / scale;
          const deltaY = (clientY - wallDragStart.mouseY) / scale;
          newW = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialW + deltaX)),
          );
          newL = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialL + deltaY)),
          );
        } else if (resizingCorner === "ne") {
          // Anchored at SW corner (0, initialL). Expands East and North.
          const deltaX = (clientX - wallDragStart.mouseX) / scale;
          const deltaY = (wallDragStart.mouseY - clientY) / scale;
          newW = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialW + deltaX)),
          );
          newL = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialL + deltaY)),
          );
          const diffL = newL - wallDragStart.initialL;
          shiftPanY = -diffL * scale;
          deltaObjZ = diffL;
        } else if (resizingCorner === "sw") {
          // Anchored at NE corner (initialW, 0). Expands West and South.
          const deltaX = (wallDragStart.mouseX - clientX) / scale;
          const deltaY = (clientY - wallDragStart.mouseY) / scale;
          newW = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialW + deltaX)),
          );
          newL = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialL + deltaY)),
          );
          const diffW = newW - wallDragStart.initialW;
          shiftPanX = -diffW * scale;
          deltaObjX = diffW;
        } else if (resizingCorner === "nw") {
          // Anchored at SE corner (initialW, initialL). Expands West and North.
          const deltaX = (wallDragStart.mouseX - clientX) / scale;
          const deltaY = (wallDragStart.mouseY - clientY) / scale;
          newW = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialW + deltaX)),
          );
          newL = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialL + deltaY)),
          );
          const diffW = newW - wallDragStart.initialW;
          const diffL = newL - wallDragStart.initialL;
          shiftPanX = -diffW * scale;
          shiftPanY = -diffL * scale;
          deltaObjX = diffW;
          deltaObjZ = diffL;
        }

        wallDragDeltaRef.current = { dx: deltaObjX, dz: deltaObjZ };
        const newPan = {
          x: wallDragStart.initialPanX + shiftPanX,
          y: wallDragStart.initialPanY + shiftPanY,
        };
        panRef.current = newPan;
        setPan(newPan);

        if (
          newW !== dimensions.widthInches ||
          newL !== dimensions.lengthInches
        ) {
          onUpdateDimensions({
            ...dimensions,
            widthInches: newW,
            lengthInches: newL,
          });
        }
      });
      return;
    }

    // C3. Resizing Single Room Wall (Edge) (Anchoring opposite wall)
    if (resizingWall && onUpdateDimensions) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        let newW = wallDragStart.initialW;
        let newL = wallDragStart.initialL;
        let shiftPanX = 0;
        let shiftPanY = 0;
        let deltaObjX = 0;
        let deltaObjZ = 0;

        if (resizingWall === "east") {
          // Anchored at West wall (x = 0). Expands East.
          const deltaX = (clientX - wallDragStart.mouseX) / scale;
          newW = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialW + deltaX)),
          );
        } else if (resizingWall === "west") {
          // Anchored at East wall (x = initialW). Expands West.
          const deltaX = (wallDragStart.mouseX - clientX) / scale;
          newW = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialW + deltaX)),
          );
          const diffW = newW - wallDragStart.initialW;
          shiftPanX = -diffW * scale;
          deltaObjX = diffW;
        } else if (resizingWall === "south") {
          // Anchored at North wall (y = 0). Expands South.
          const deltaY = (clientY - wallDragStart.mouseY) / scale;
          newL = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialL + deltaY)),
          );
        } else if (resizingWall === "north") {
          // Anchored at South wall (y = initialL). Expands North.
          const deltaY = (wallDragStart.mouseY - clientY) / scale;
          newL = Math.max(
            48,
            Math.min(1200, Math.round(wallDragStart.initialL + deltaY)),
          );
          const diffL = newL - wallDragStart.initialL;
          shiftPanY = -diffL * scale;
          deltaObjZ = diffL;
        }

        wallDragDeltaRef.current = { dx: deltaObjX, dz: deltaObjZ };
        const newPan = {
          x: wallDragStart.initialPanX + shiftPanX,
          y: wallDragStart.initialPanY + shiftPanY,
        };
        panRef.current = newPan;
        setPan(newPan);

        if (
          newW !== dimensions.widthInches ||
          newL !== dimensions.lengthInches
        ) {
          onUpdateDimensions({
            ...dimensions,
            widthInches: newW,
            lengthInches: newL,
          });
        }
      });
      return;
    }

    // D. Panning Viewport
    if (isPanning) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
      return;
    }

    // E. Dynamic Cursor Hinting (when hovering without dragging)
    if (
      !resizingObjectHandle &&
      !draggingOpeningId &&
      !draggingObjectId &&
      !isPanning
    ) {
      const roomPos = screenToRoom(clientX, clientY);

      // Check selected object resize handles cursor first
      if (selectedObjectId) {
        const curSelected = objects.find((o) => o.id === selectedObjectId);
        if (curSelected) {
          const h = getObjectResizeHandleAtPoint(
            roomPos.x,
            roomPos.z,
            curSelected,
          );
          if (h && canvasRef.current) {
            if (h === "e" || h === "w") {
              canvasRef.current.style.cursor = "ew-resize";
              return;
            } else if (h === "n" || h === "s") {
              canvasRef.current.style.cursor = "ns-resize";
              return;
            } else if (h === "nw" || h === "se") {
              canvasRef.current.style.cursor = "nwse-resize";
              return;
            } else if (h === "ne" || h === "sw") {
              canvasRef.current.style.cursor = "nesw-resize";
              return;
            }
          }
        }
      }

      const hitCorner = getCornerAtPoint(roomPos.x, roomPos.z);
      const hitOpening = getOpeningAtPoint(roomPos.x, roomPos.z);
      const hitObj = getObjectAtPoint(roomPos.x, roomPos.z);
      const hitWall = getWallAtPoint(roomPos.x, roomPos.z);

      if (canvasRef.current) {
        if (hitCorner === "nw" || hitCorner === "se") {
          canvasRef.current.style.cursor = "nwse-resize";
        } else if (hitCorner === "ne" || hitCorner === "sw") {
          canvasRef.current.style.cursor = "nesw-resize";
        } else if (hitOpening || hitObj) {
          canvasRef.current.style.cursor = "move";
        } else if (hitWall === "north" || hitWall === "south") {
          canvasRef.current.style.cursor = "ns-resize";
        } else if (hitWall === "east" || hitWall === "west") {
          canvasRef.current.style.cursor = "ew-resize";
        } else {
          canvasRef.current.style.cursor = "crosshair";
        }
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (e && e.currentTarget) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }

    if (resizingWall || resizingCorner) {
      const finalDx = wallDragDeltaRef.current.dx;
      const finalDz = wallDragDeltaRef.current.dz;
      if ((finalDx !== 0 || finalDz !== 0) && onUpdateDimensions) {
        onUpdateDimensions(
          {
            ...dimensions,
            widthInches: dimensions.widthInches,
            lengthInches: dimensions.lengthInches,
          },
          { dx: finalDx, dz: finalDz },
        );
      }
      wallDragDeltaRef.current = { dx: 0, dz: 0 };
    }

    setResizingObjectHandle(null);
    setDraggingObjectId(null);
    setDraggingOpeningId(null);
    lastOpeningWallRef.current = null;
    setResizingCorner(null);
    setResizingWall(null);
    setIsPanning(false);
    isPanningRef.current = false;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = "default";
    }
  };

  const handlePointerLeave = () => {
    setCursorRoomCoords(null);
    if (isPanningRef.current) {
      setIsPanning(false);
      isPanningRef.current = false;
    }
    setResizingObjectHandle(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (lockViewport) return;
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    lastCursorPosRef.current = { x: mouseX, y: mouseY };

    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    zoomAtPoint(mouseX, mouseY, zoomFactor);
  };

  const handleRotate = () => {
    if (!selectedObjectId) return;
    const obj = objects.find((o) => o.id === selectedObjectId);
    if (!obj) return;
    const nextRot = (obj.rotation + 90) % 360;
    onUpdateObject({ ...obj, rotation: nextRot });
  };

  // Right-Click Context Menu event & handlers
  useEffect(() => {
    const handleGlobalPointerDown = (e: MouseEvent | PointerEvent) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setContextMenu(null);
      }
    };
    window.addEventListener("pointerdown", handleGlobalPointerDown);
    return () =>
      window.removeEventListener("pointerdown", handleGlobalPointerDown);
  }, []);

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (onContextMenuItem) {
      e.preventDefault();
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const clientX = e.clientX - rect.left;
      const clientY = e.clientY - rect.top;
      const roomPos = screenToRoom(clientX, clientY);

      const clickedOpening = getOpeningAtPoint(roomPos.x, roomPos.z);
      if (clickedOpening) {
        onSelectObject(null);
        onSelectOpening?.(clickedOpening.id);
        onContextMenuItem({
          objectId: clickedOpening.id,
          objectName:
            clickedOpening.name ||
            `${clickedOpening.type.replace(/_/g, " ")} (${clickedOpening.wall} wall)`,
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }

      const clickedObj = getObjectAtPoint(roomPos.x, roomPos.z);
      if (clickedObj) {
        onSelectOpening?.(null);
        onSelectObject(clickedObj.id);
        onContextMenuItem({
          objectId: clickedObj.id,
          objectName: clickedObj.name,
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }

      onContextMenuItem({
        objectName: "General Room Layout",
        clientX: e.clientX,
        clientY: e.clientY,
      });
      return;
    }

    if (lockViewport) return;
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const roomPos = screenToRoom(clientX, clientY);

    // 1. Check if an opening (door or window) was clicked
    const clickedOpening = getOpeningAtPoint(roomPos.x, roomPos.z);
    if (clickedOpening) {
      onSelectObject(null);
      onSelectOpening?.(clickedOpening.id);
      setContextMenu({
        x: clientX,
        y: clientY,
        roomX: roomPos.x,
        roomZ: roomPos.z,
        targetObjectId: null,
        targetOpeningId: clickedOpening.id,
      });
      return;
    }

    // 2. Check regular item object
    const clickedObj = getObjectAtPoint(roomPos.x, roomPos.z);
    if (clickedObj) {
      onSelectOpening?.(null);
      onSelectObject(clickedObj.id);
      onSelectSurface?.(null);
      setContextMenu({
        x: clientX,
        y: clientY,
        roomX: roomPos.x,
        roomZ: roomPos.z,
        targetObjectId: clickedObj.id,
        targetOpeningId: null,
      });
      return;
    }

    // 3. Check walls or floor inside room boundaries
    const wallThresh = 24; // inches
    let clickedSurface: "wall" | "floor" | null = null;
    let clickedWallName: "north" | "south" | "east" | "west" | null = null;

    if (
      Math.abs(roomPos.z) <= wallThresh &&
      roomPos.x >= 0 &&
      roomPos.x <= dimensions.widthInches
    ) {
      clickedSurface = "wall";
      clickedWallName = "north";
    } else if (
      Math.abs(roomPos.z - dimensions.lengthInches) <= wallThresh &&
      roomPos.x >= 0 &&
      roomPos.x <= dimensions.widthInches
    ) {
      clickedSurface = "wall";
      clickedWallName = "south";
    } else if (
      Math.abs(roomPos.x) <= wallThresh &&
      roomPos.z >= 0 &&
      roomPos.z <= dimensions.lengthInches
    ) {
      clickedSurface = "wall";
      clickedWallName = "west";
    } else if (
      Math.abs(roomPos.x - dimensions.widthInches) <= wallThresh &&
      roomPos.z >= 0 &&
      roomPos.z <= dimensions.lengthInches
    ) {
      clickedSurface = "wall";
      clickedWallName = "east";
    } else if (
      roomPos.x >= 0 &&
      roomPos.x <= dimensions.widthInches &&
      roomPos.z >= 0 &&
      roomPos.z <= dimensions.lengthInches
    ) {
      clickedSurface = "floor";
    }

    if (clickedSurface) {
      onSelectObject(null);
      onSelectOpening?.(null);
      onSelectSurface?.(clickedSurface);
      setContextMenu({
        x: clientX,
        y: clientY,
        roomX: roomPos.x,
        roomZ: roomPos.z,
        targetObjectId: null,
        targetOpeningId: null,
        targetSurface: clickedSurface,
        targetWallName: clickedWallName,
      });
      return;
    }

    setContextMenu(null);
  };

  const handleMenuDuplicateOpening = () => {
    const targetId = contextMenu?.targetOpeningId || selectedOpeningId;
    const op = openings.find((o) => o.id === targetId);
    if (op && onAddOpening) {
      const wallLen =
        op.wall === "north" || op.wall === "south"
          ? dimensions.widthInches
          : dimensions.lengthInches;
      const opW = op.widthInches || op.width || 36;
      const maxOffset = Math.max(0, wallLen - opW);
      const curOffset =
        typeof op.offsetInches === "number"
          ? op.offsetInches
          : (op.offset ?? 0);

      // Place duplicate strictly within the wall, shifted aside by opW + 8 inches so both display clearly
      let newOffset = curOffset + opW + 8;
      if (newOffset > maxOffset) {
        const backwardOffset = curOffset - opW - 8;
        if (backwardOffset >= 0) {
          newOffset = backwardOffset;
        } else {
          newOffset = Math.max(0, Math.min(maxOffset, curOffset + 12));
          if (newOffset === curOffset && maxOffset > 0) {
            newOffset =
              curOffset > maxOffset / 2
                ? Math.max(0, curOffset - 12)
                : Math.min(maxOffset, curOffset + 12);
          }
        }
      }

      const newOpening: WallOpening = {
        ...op,
        id: `opening-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: op.name ? `${op.name} (Copy)` : undefined,
        offsetInches: Math.round(newOffset),
        offset: Math.round(newOffset),
      };

      onAddOpening(newOpening);
      onSelectOpening?.(newOpening.id);
      toast.success(`Duplicated ${op.type === "door" ? "Door" : "Window"}`);
    }
    setContextMenu(null);
  };

  const handleMenuRotateOpening = () => {
    const targetId = contextMenu?.targetOpeningId || selectedOpeningId;
    const op = openings.find((o) => o.id === targetId);
    if (op && onUpdateOpening) {
      const rotated = rotateOpeningToNextWall(op, dimensions, "cw");
      onUpdateOpening({
        ...op,
        wall: rotated.wall,
        offsetInches: rotated.offsetInches,
        offset: rotated.offsetInches,
      });
      toast.success(`Rotated to ${rotated.wall.toUpperCase()} wall`);
    }
    setContextMenu(null);
  };

  const handleMenuFlipSwing = () => {
    const targetId = contextMenu?.targetOpeningId || selectedOpeningId;
    const op = openings.find((o) => o.id === targetId);
    if (op && onUpdateOpening) {
      const nextSide = op.swingSide === "outswing" ? "inswing" : "outswing";
      onUpdateOpening({ ...op, swingSide: nextSide });
    }
    setContextMenu(null);
  };

  const handleMenuFlipHinge = () => {
    const targetId = contextMenu?.targetOpeningId || selectedOpeningId;
    const op = openings.find((o) => o.id === targetId);
    if (op && onUpdateOpening) {
      const nextDir = op.swingDirection === "left" ? "right" : "left";
      onUpdateOpening({ ...op, swingDirection: nextDir });
    }
    setContextMenu(null);
  };

  const handleMenuDeleteOpening = () => {
    const targetId = contextMenu?.targetOpeningId || selectedOpeningId;
    if (targetId && onDeleteOpening) {
      onDeleteOpening(targetId);
      onSelectOpening?.(null);
      toast.success("Removed opening");
    }
    setContextMenu(null);
  };

  const handleMenuDuplicate = () => {
    const targetId = contextMenu?.targetObjectId || selectedObjectId;
    const obj = objects.find((o) => o.id === targetId);
    if (obj && onAddDesignObject) {
      const isRot = obj.rotation === 90 || obj.rotation === 270;
      const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
      const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;

      let targetX = obj.position.x + 8;
      let targetZ = obj.position.z + 8;
      if (hasAnyWall) {
        const maxX = Math.max(0, dimensions.widthInches - effW);
        const maxZ = Math.max(0, dimensions.lengthInches - effD);
        if (isWallActive("west") && targetX < 0) targetX = 0;
        if (isWallActive("east") && targetX > maxX) targetX = maxX;
        if (isWallActive("north") && targetZ < 0) targetZ = 0;
        if (isWallActive("south") && targetZ > maxZ) targetZ = maxZ;
      }

      const otherObjects = objects.filter((o) => o.id !== obj.id);
      const targetY = calculateStackedElevation(
        { ...obj, position: { ...obj.position, y: undefined } },
        targetX,
        targetZ,
        otherObjects,
      );
      const newObj: DesignObject = {
        ...obj,
        id: `obj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: `${obj.name} (Copy)`,
        position: {
          ...obj.position,
          x: targetX,
          y: targetY,
          z: targetZ,
        },
      };
      onAddDesignObject(newObj);
      onSelectObject(newObj.id);
    }
    setContextMenu(null);
  };

  const handleMenuCopy = () => {
    const targetId = contextMenu?.targetObjectId || selectedObjectId;
    const obj = objects.find((o) => o.id === targetId);
    if (obj) {
      setClipboard({ item: { ...obj }, isCut: false });
    }
    setContextMenu(null);
  };

  const handleMenuCut = () => {
    const targetId = contextMenu?.targetObjectId || selectedObjectId;
    const obj = objects.find((o) => o.id === targetId);
    if (obj) {
      setClipboard({ item: { ...obj }, isCut: true });
      onDeleteObject(obj.id);
      onSelectObject(null);
    }
    setContextMenu(null);
  };

  const handleMenuPaste = () => {
    if (clipboard && onAddDesignObject && contextMenu) {
      const isRot =
        clipboard.item.rotation === 90 || clipboard.item.rotation === 270;
      const w = isRot
        ? clipboard.item.dimensions.depth
        : clipboard.item.dimensions.width;
      const d = isRot
        ? clipboard.item.dimensions.width
        : clipboard.item.dimensions.depth;

      let targetX = Math.round(contextMenu.roomX - w / 2);
      let targetZ = Math.round(contextMenu.roomZ - d / 2);
      if (hasAnyWall) {
        const maxX = Math.max(0, dimensions.widthInches - w);
        const maxZ = Math.max(0, dimensions.lengthInches - d);
        if (isWallActive("west") && targetX < 0) targetX = 0;
        if (isWallActive("east") && targetX > maxX) targetX = maxX;
        if (isWallActive("north") && targetZ < 0) targetZ = 0;
        if (isWallActive("south") && targetZ > maxZ) targetZ = maxZ;
      }

      const otherObjects = objects.filter((o) => o.id !== clipboard.item.id);
      const targetY = calculateStackedElevation(
        {
          ...clipboard.item,
          position: { ...clipboard.item.position, y: undefined },
        },
        targetX,
        targetZ,
        otherObjects,
      );
      const newObj: DesignObject = {
        ...clipboard.item,
        id: `obj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        position: {
          ...clipboard.item.position,
          x: targetX,
          y: targetY,
          z: targetZ,
        },
      };
      onAddDesignObject(newObj);
      onSelectObject(newObj.id);
      setClipboard(null); // Clear clipboard once pasted so Cut and Copy are restored!
    }
    setContextMenu(null);
  };

  const handleMenuRotate = () => {
    const targetId = contextMenu?.targetObjectId || selectedObjectId;
    const obj = objects.find((o) => o.id === targetId);
    if (obj) {
      const newRot = (obj.rotation + 90) % 360;
      const isRot = newRot === 90 || newRot === 270;
      const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
      const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;

      let newX = obj.position.x;
      let newZ = obj.position.z;
      if (hasAnyWall) {
        const maxX = Math.max(0, dimensions.widthInches - effW);
        const maxZ = Math.max(0, dimensions.lengthInches - effD);
        if (isWallActive("west") && newX < 0) newX = 0;
        if (isWallActive("east") && newX > maxX) newX = maxX;
        if (isWallActive("north") && newZ < 0) newZ = 0;
        if (isWallActive("south") && newZ > maxZ) newZ = maxZ;
      }

      onUpdateObject({
        ...obj,
        rotation: newRot,
        position: {
          ...obj.position,
          x: newX,
          z: newZ,
        },
      });
    }
    setContextMenu(null);
  };

  const handleMenuDelete = () => {
    const targetId = contextMenu?.targetObjectId || selectedObjectId;
    if (targetId) {
      onDeleteObject(targetId);
      onSelectObject(null);
    }
    setContextMenu(null);
  };

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => {
        if (!onDropCatalogItem || !e.dataTransfer.types.includes("application/json")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(e) => {
        if (!onDropCatalogItem) return;
        const json = e.dataTransfer.getData("application/json");
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!json || !rect) return;
        e.preventDefault();
        let item: CatalogItem;
        try {
          item = JSON.parse(json) as CatalogItem;
        } catch {
          return;
        }
        if (!item?.id || !item.defaultDimensions) return;
        const pos = screenToRoom(e.clientX - rect.left, e.clientY - rect.top);
        onDropCatalogItem(item, pos.x, pos.z);
      }}
      className="relative w-full h-full bg-[#fdfdfd] overflow-hidden select-none border border-slate-200 rounded-lg shadow-xs"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        className={`absolute inset-0 w-full h-full ${lockViewport ? "touch-pan-y cursor-default" : "touch-none"}`}
      />

      {/* Active Custom Ceiling / Countertop Badge in 2D Plan */}
      {(custom2DCeilingThumbUrl || countertopCustomUploadId) && (
        <div className="absolute top-3 right-3 z-10 pointer-events-none select-none flex flex-col gap-1.5 items-end">
          {custom2DCeilingThumbUrl && (
            <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-2 py-1.5 shadow-xs flex items-center gap-2">
              <img
                src={custom2DCeilingThumbUrl}
                alt={ceilingName || "Custom Ceiling"}
                className="w-6 h-6 rounded-md object-cover border border-slate-200"
              />
              <div className="text-[10px] leading-tight">
                <div className="font-bold text-slate-800">
                  {ceilingName || "Custom Ceiling"}
                </div>
                <div className="text-slate-400">Ceiling active in 2D/3D</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sleek Architectural Coordinate Badge */}
      <div className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-4 z-10 pointer-events-none select-none">
        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-full px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-mono text-slate-600 shadow-xs flex items-center gap-1.5 sm:gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {cursorRoomCoords &&
          cursorRoomCoords.x >= 0 &&
          cursorRoomCoords.x <= dimensions.widthInches &&
          cursorRoomCoords.z >= 0 &&
          cursorRoomCoords.z <= dimensions.lengthInches ? (
            <div className="flex items-center gap-1.5 font-medium">
              <span className="text-slate-400 font-sans text-[10px]">X</span>
              <span className="text-slate-700">
                {Math.floor(Math.round(cursorRoomCoords.x) / 12)}'{" "}
                {Math.round(cursorRoomCoords.x) % 12}"
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-400 font-sans text-[10px]">Z</span>
              <span className="text-slate-700">
                {Math.floor(Math.round(cursorRoomCoords.z) / 12)}'{" "}
                {Math.round(cursorRoomCoords.z) % 12}"
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-500 font-sans text-[10px]">
              <span>
                Room: {Math.floor(dimensions.widthInches / 12)}'{" "}
                {Math.round(dimensions.widthInches % 12)}" ×{" "}
                {Math.floor(dimensions.lengthInches / 12)}'{" "}
                {Math.round(dimensions.lengthInches % 12)}"
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Floating Landmark Alert Callout Card in 2D Plan */}
      {activeValidationAlert &&
        (() => {
          let ptX = activeValidationAlert.point?.x;
          let ptZ = activeValidationAlert.point?.z;
          if (ptX === undefined || ptZ === undefined) {
            if (activeValidationAlert.objectId) {
              const obj = objects.find(
                (o) => o.id === activeValidationAlert.objectId,
              );
              if (obj) {
                ptX = obj.position.x + (obj.dimensions?.width || 24) / 2;
                ptZ = obj.position.z + (obj.dimensions?.depth || 24) / 2;
              }
            }
          }
          if (ptX === undefined || ptZ === undefined) return null;

          const screenPos = roomToScreen(ptX, ptZ);
          const cardWidth = 280;
          const contW = containerSize.width || 800;
          const contH = containerSize.height || 600;

          let left = screenPos.x + 18;
          if (left + cardWidth > contW - 20) {
            left = Math.max(16, screenPos.x - cardWidth - 18);
          }
          const top = Math.max(70, Math.min(contH - 220, screenPos.y - 40));

          const isError = activeValidationAlert.severity === "error";

          return (
            <div
              style={{
                left: `${Math.round(left)}px`,
                top: `${Math.round(top)}px`,
              }}
              className="absolute z-50 pointer-events-auto bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-xl shadow-2xl p-3.5 w-72 text-slate-800 animate-in fade-in zoom-in-95 duration-200"
            >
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
            </div>
          );
        })()}

      {/* Custom Context Menu Dropdown on Right-Click or Item/Opening Selection */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          style={{
            left: Math.min(contextMenu.x, (containerSize.width || 800) - 190),
            top: Math.min(contextMenu.y, (containerSize.height || 600) - 230),
          }}
          className="absolute z-50 min-w-[170px] bg-white/95 backdrop-blur-md rounded-lg shadow-2xl border border-slate-200/90 py-1.5 px-1 animate-in fade-in zoom-in-95 duration-100 select-none text-xs"
        >
          {contextMenu.targetOpeningId ? (
            (() => {
              const op = openings.find(
                (o) => o.id === contextMenu.targetOpeningId,
              );
              if (!op) return null;
              return (
                <>
                  {/* Header */}
                  <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 mb-1 truncate flex items-center justify-between gap-2">
                    <span className="truncate">
                      {op.type === "door" ? "🚪 " : "🪟 "}
                      {op.name || `${op.widthInches || op.width}" ${op.type}`}
                    </span>
                    <span className="text-[#003f7d] font-mono shrink-0 uppercase">
                      {op.wall}
                    </span>
                  </div>

                  {/* Duplicate (Shows ONLY duplicate, NO cut, copy or paste!) */}
                  <button
                    onClick={handleMenuDuplicateOpening}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <CopyPlus className="h-3.5 w-3.5 text-slate-500" />
                    <span>Duplicate</span>
                  </button>

                  {/* Rotate Wall 90° */}
                  <button
                    onClick={handleMenuRotateOpening}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                    <span>Rotate Wall</span>
                  </button>

                  {/* Door Specific Controls */}
                  {op.type === "door" && (
                    <>
                      <button
                        onClick={handleMenuFlipSwing}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
                        <span className="capitalize">
                          Flip Swing ({op.swingSide || "inswing"})
                        </span>
                      </button>
                      <button
                        onClick={handleMenuFlipHinge}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                      >
                        <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                        <span>
                          Flip Hinge (
                          {op.swingDirection === "left" ? "Left" : "Right"})
                        </span>
                      </button>
                    </>
                  )}

                  <div className="w-full h-[1px] bg-slate-100 my-1" />

                  {/* Delete */}
                  <button
                    onClick={handleMenuDeleteOpening}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    <span>Delete</span>
                  </button>
                </>
              );
            })()
          ) : contextMenu.targetSurface ? (
            <div className="flex flex-col">
              {/* Header */}
              <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 truncate border-b border-slate-100 mb-0.5">
                {contextMenu.targetSurface === "floor"
                  ? floorDesign
                    ? `${floorDesign.replace("_", " ")} Floor`
                    : "Floor Surface"
                  : `${contextMenu.targetWallName ? contextMenu.targetWallName.charAt(0).toUpperCase() + contextMenu.targetWallName.slice(1) + " " : ""}Wall Surface`}
              </div>

              <div className="flex flex-col gap-0.5">
                {/* Top Option with Icon */}
                <button
                  onClick={() => {
                    toast.info(
                      contextMenu.targetSurface === "floor"
                        ? "Floor pattern rotated 90°"
                        : "Accent wall configured",
                    );
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-md text-xs font-medium hover:bg-slate-100 flex items-center justify-between text-slate-700 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                    <span>
                      {contextMenu.targetSurface === "floor"
                        ? "Rotate Pattern 90°"
                        : "Set Accent Wall"}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {contextMenu.targetSurface === "floor"
                      ? "Pattern"
                      : contextMenu.targetWallName || "Wall"}
                  </span>
                </button>

                <div className="w-full h-[1px] bg-slate-100 my-1" />

                {/* Deselect */}
                <button
                  onClick={() => {
                    if (onSelectSurface) onSelectSurface(null);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  Deselect
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const targetObj = objects.find(
                (o) => o.id === contextMenu.targetObjectId,
              );
              if (!targetObj) return null;

              return (
                <div className="flex flex-col">
                  {/* Header */}
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 truncate border-b border-slate-100 mb-0.5">
                    {targetObj.name}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    {/* Rotate 90° (Top option with icon) */}
                    <button
                      onClick={handleMenuRotate}
                      className="w-full text-left px-2 py-1.5 rounded-md text-xs font-medium hover:bg-slate-100 flex items-center justify-between text-slate-700 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                        <span>Rotate 90°</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {targetObj.rotation || 0}°
                      </span>
                    </button>

                    {/* Duplicate */}
                    <button
                      onClick={handleMenuDuplicate}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-100 text-slate-700 cursor-pointer transition-colors"
                    >
                      Duplicate
                    </button>

                    <div className="w-full h-[1px] bg-slate-100 my-1" />

                    {/* Delete */}
                    <button
                      onClick={handleMenuDelete}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}

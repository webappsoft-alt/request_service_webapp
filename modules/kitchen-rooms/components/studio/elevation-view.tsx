"use client";

import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Move } from "lucide-react";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { DesignObject, WallOpening, RoomDimensions } from "@/modules/kitchen-rooms/types/design";
import { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";

export interface ElevationViewProps {
  onSwitchTo3D?: () => void;
  onSwitchTo2D?: () => void;
  activeWall?: WallSelection;
  onSelectWall?: (wall: WallSelection) => void;
  onAddObjectToWall?: (
    item: CatalogItem,
    wall: WallSelection,
    offsetU?: number,
  ) => void;
  selectedObjectId?: string | null;
  onSelectObject?: (id: string | null) => void;
  isInspectorOpen?: boolean;
  onToggleInspector?: () => void;
  zoomAction?: { type: "in" | "out" | "fit"; id: number } | null;
  onScaleChange?: (scalePct: number) => void;
}

export type WallSelection = "north" | "south" | "east" | "west";

export interface ElevationGraphicItem {
  id: string;
  name: string;
  category: string;
  type: "cabinet" | "appliance" | "opening" | "fixture" | "other";
  u: number; // offset along wall from left (inches)
  span: number; // width along wall (inches)
  v: number; // elevation from floor (inches)
  height: number; // vertical height (inches)
  rawObject?: DesignObject;
  rawOpening?: WallOpening;
}

/**
 * Determines which wall an object belongs to based on orientation and proximity.
 */
export function getAssignedWall(
  obj: DesignObject,
  dims: RoomDimensions,
): WallSelection | null {
  const rot = (obj.rotation || 0) % 360;
  const isRot = rot === 90 || rot === 270;
  const effW = isRot ? obj.dimensions.depth : obj.dimensions.width;
  const effD = isRot ? obj.dimensions.width : obj.dimensions.depth;

  const distNorth = Math.max(0, obj.position.z);
  const distSouth = Math.max(
    0,
    (dims.lengthInches || 144) - (obj.position.z + effD),
  );
  const distWest = Math.max(0, obj.position.x);
  const distEast = Math.max(
    0,
    (dims.widthInches || 168) - (obj.position.x + effW),
  );

  // 1. Strict rotation assignment if within 36" of that wall
  if (rot === 0 && distNorth <= 36) return "north";
  if (rot === 180 && distSouth <= 36) return "south";
  if (rot === 90 && distWest <= 36) return "west";
  if (rot === 270 && distEast <= 36) return "east";

  // 2. Minimum distance assignment
  const dists: { wall: WallSelection; dist: number }[] = [
    { wall: "north" as WallSelection, dist: distNorth },
    { wall: "south" as WallSelection, dist: distSouth },
    { wall: "west" as WallSelection, dist: distWest },
    { wall: "east" as WallSelection, dist: distEast },
  ].filter((d) => d.dist <= 36);

  if (dists.length > 0) {
    dists.sort((a, b) => a.dist - b.dist);
    return dists[0].wall;
  }

  return null;
}

export function ElevationView({
  activeWall: controlledActiveWall,
  onSelectWall,
  onAddObjectToWall,
  selectedObjectId: controlledSelectedId,
  onSelectObject,
  zoomAction,
  onScaleChange,
}: ElevationViewProps) {
  const { project, updateObject, updateOpening } = useProject();
  const dims = project.dimensions;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // -------------------------------------------------------------
  // Scale & Pan state for cursor zoom and canvas panning
  // -------------------------------------------------------------
  const [scale, setScale] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1.0);
  const panRef = useRef({ x: 0, y: 0 });
  const isCanvasPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  // Fit to screen view
  const fitToView = useCallback(() => {
    scaleRef.current = 1.0;
    panRef.current = { x: 0, y: 0 };
    setScale(1.0);
    setPan({ x: 0, y: 0 });
    onScaleChange?.(100);
  }, [onScaleChange]);

  // Precision zoom anchored directly to the mouse cursor position
  const zoomAtPoint = useCallback(
    (targetScreenX: number, targetScreenY: number, factor: number) => {
      const curScale = scaleRef.current;
      const curPan = panRef.current;
      const newScale = Math.max(0.35, Math.min(4.0, curScale * factor));
      if (Math.abs(newScale - curScale) < 0.001) return;

      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? rect.width / 2 : 400;
      const cy = rect ? rect.height / 2 : 300;

      const ratio = newScale / curScale;
      const newPanX =
        targetScreenX - cx - (targetScreenX - cx - curPan.x) * ratio;
      const newPanY =
        targetScreenY - cy - (targetScreenY - cy - curPan.y) * ratio;

      scaleRef.current = newScale;
      const newPan = { x: newPanX, y: newPanY };
      panRef.current = newPan;
      setScale(newScale);
      setPan(newPan);
      onScaleChange?.(Math.round(newScale * 100));
    },
    [onScaleChange],
  );

  // Handle external zoom actions (+, -, fit) from BottomToolbar2D
  useEffect(() => {
    if (!zoomAction) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 400;
    const cy = rect ? rect.height / 2 : 300;

    if (zoomAction.type === "in") {
      zoomAtPoint(cx, cy, 1.25);
    } else if (zoomAction.type === "out") {
      zoomAtPoint(cx, cy, 0.8);
    } else if (zoomAction.type === "fit") {
      fitToView();
    }
  }, [zoomAction, zoomAtPoint, fitToView]);

  // Non-passive wheel event listener anchored to cursor
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomAtPoint(mouseX, mouseY, factor);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [zoomAtPoint]);

  // Calculate item counts for each wall
  const wallCounts = useMemo(() => {
    const counts: Record<WallSelection, number> = {
      north: 0,
      south: 0,
      east: 0,
      west: 0,
    };
    (project.objects || []).forEach((obj) => {
      const w = getAssignedWall(obj, dims);
      if (w) counts[w]++;
    });
    (project.openings || []).forEach((op) => {
      if (op.wall && counts[op.wall] !== undefined) counts[op.wall]++;
    });
    return counts;
  }, [project.objects, project.openings, dims]);

  // Internal wall selection state with fallback
  const [internalWall, setInternalWall] = useState<WallSelection>("north");
  const activeWall = controlledActiveWall || internalWall;

  const handleSelectWall = (w: WallSelection) => {
    if (onSelectWall) onSelectWall(w);
    setInternalWall(w);
  };

  // Only on initial mount: if default activeWall has 0 items but another wall has items, switch to wall with most items
  const hasAutoPickedWall = useRef(false);
  useEffect(() => {
    if (hasAutoPickedWall.current) return;
    if ((wallCounts[activeWall] || 0) === 0) {
      const sorted = (
        ["north", "south", "east", "west"] as WallSelection[]
      ).sort((a, b) => (wallCounts[b] || 0) - (wallCounts[a] || 0));
      if ((wallCounts[sorted[0]] || 0) > 0) {
        hasAutoPickedWall.current = true;
        handleSelectWall(sorted[0]);
      }
    } else {
      hasAutoPickedWall.current = true;
    }
  }, [wallCounts, activeWall]);

  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null,
  );
  const selectedObjectId =
    controlledSelectedId !== undefined
      ? controlledSelectedId
      : internalSelectedId;

  const setSelectedObjectId = (id: string | null) => {
    if (onSelectObject) onSelectObject(id);
    setInternalSelectedId(id);
  };

  const [isDragOver, setIsDragOver] = useState(false);

  // Interactive dragging of placed items
  const [draggingItem, setDraggingItem] = useState<{
    id: string;
    isOpening: boolean;
    startX: number;
    startY: number;
    startU: number;
    startV: number;
    span: number;
    height: number;
    currentU: number;
    currentV: number;
    grabOffsetU?: number;
  } | null>(null);
  const draggingItemRef = useRef<{
    id: string;
    isOpening: boolean;
    startX: number;
    startY: number;
    startU: number;
    startV: number;
    span: number;
    height: number;
    currentU: number;
    currentV: number;
    grabOffsetU?: number;
  } | null>(null);

  const wallLen =
    activeWall === "north" || activeWall === "south"
      ? dims.widthInches || 168
      : dims.lengthInches || 144;
  const roomH = dims.heightInches || 108;

  // Standard architectural scale: 1 SVG coordinate unit = 1 inch
  const padLeft = 28;
  const padRight = 36;
  const padTop = 56; // Generous top clearance so ceiling & top dimensions sit comfortably below floating wall switcher
  const padBottom = 26;

  const vbW = padLeft + wallLen + padRight;
  const vbH = padTop + roomH + padBottom;
  const floorY = padTop + roomH;
  const ceilingY = padTop;

  // Derive items placed on the currently selected wall
  const {
    wallItems,
    countertopSpans,
    firstCabinetId,
    upperCabinetHeight,
  } = useMemo(() => {
    const items: ElevationGraphicItem[] = [];
    const baseCabinetsForCountertop: { u: number; span: number }[] = [];
    let firstCab: string | null = null;
    let maxUpperH = 36;

    // 1. Wall Openings (Doors & Windows)
    (project.openings || [])
      .filter((op) => op.wall === activeWall)
      .forEach((op) => {
        let u = op.offsetInches ?? 18;
        const span = op.widthInches ?? 36;
        if (activeWall === "south" || activeWall === "west") {
          u = Math.max(0, wallLen - (u + span));
        }

        const isDoor = op.type !== "window";
        const v = isDoor ? 0 : (op.sillHeightInches ?? 36);
        const h = op.heightInches ?? (isDoor ? 84 : 48);

        // Override if currently dragging
        if (draggingItem && draggingItem.id === op.id) {
          u = draggingItem.currentU;
        }

        items.push({
          id: op.id,
          name: op.name || (isDoor ? "Door Opening" : "Window Opening"),
          category: op.type,
          type: "opening",
          u: Math.max(0, u),
          span: Math.min(wallLen, span),
          v,
          height: h,
          rawOpening: op,
        });
      });

    // 2. Placed Design Objects (Cabinets, Appliances, Fixtures)
    (project.objects || []).forEach((obj) => {
      const assigned = getAssignedWall(obj, dims);
      if (assigned !== activeWall) return;

      const itemW = obj.dimensions.width;
      const itemD = obj.dimensions.depth;
      const h =
        obj.dimensions.height || (obj.category === "base_cabinet" ? 34.5 : 36);
      let v =
        typeof obj.position.y === "number"
          ? obj.position.y
          : obj.category === "wall_cabinet"
            ? 54
            : 0;

      let u = 0;
      const span = itemW;

      if (activeWall === "north") {
        u = obj.position.x;
      } else if (activeWall === "south") {
        u = (dims.widthInches || 168) - (obj.position.x + itemW);
      } else if (activeWall === "east") {
        u = obj.position.z;
      } else if (activeWall === "west") {
        u = (dims.lengthInches || 144) - (obj.position.z + itemW);
      }

      // Override if currently dragging
      if (draggingItem && draggingItem.id === obj.id) {
        u = draggingItem.currentU;
        v = draggingItem.currentV;
      }

      if (span > 0) {
        const cat = (obj.category || "").toLowerCase();
        const itemType =
          cat.includes("cabinet") || cat === "vanity"
            ? "cabinet"
            : cat.includes("appliance")
              ? "appliance"
              : cat.includes("fixture") || cat.includes("sink")
                ? "fixture"
                : "other";

        items.push({
          id: obj.id,
          name: obj.name,
          category: obj.category,
          type: itemType,
          u: Math.max(0, u),
          span,
          v,
          height: h,
          rawObject: obj,
        });

        if (!firstCab && itemType === "cabinet") {
          firstCab = obj.id;
        }

        if (cat === "wall_cabinet") {
          maxUpperH = Math.max(maxUpperH, h);
        }

        // Track base cabinets for continuous countertop run
        if (cat === "base_cabinet" || cat === "vanity") {
          baseCabinetsForCountertop.push({ u: Math.max(0, u), span });
        }
      }
    });

    // Merge adjacent base cabinet countertop spans
    baseCabinetsForCountertop.sort((a, b) => a.u - b.u);
    const mergedCountertops: { u: number; span: number }[] = [];
    for (const b of baseCabinetsForCountertop) {
      const last = mergedCountertops[mergedCountertops.length - 1];
      if (last && b.u <= last.u + last.span + 2) {
        last.span = Math.max(last.span, b.u + b.span - last.u);
      } else {
        mergedCountertops.push({ ...b });
      }
    }

    // Sort items left-to-right along the wall
    items.sort((a, b) => a.u - b.u);

    return {
      wallItems: items,
      countertopSpans: mergedCountertops,
      firstCabinetId: firstCab,
      upperCabinetHeight: maxUpperH,
    };
  }, [project.objects, project.openings, activeWall, dims, wallLen, draggingItem]);

  // Auto-select first cabinet on active wall if none is selected
  useEffect(() => {
    if (firstCabinetId && !selectedObjectId) {
      setSelectedObjectId(firstCabinetId);
    }
  }, [firstCabinetId, selectedObjectId]);

  const hasWallCabinets = wallItems.some(
    (item) => item.rawObject?.category === "wall_cabinet",
  );

  // -------------------------------------------------------------
  // HTML5 Drag & Drop from Toolbox2D
  // -------------------------------------------------------------
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const jsonStr = e.dataTransfer.getData("application/json");
    if (!jsonStr) return;

    try {
      const item = JSON.parse(jsonStr) as CatalogItem;
      const svg = svgRef.current;
      if (!svg) return;

      let mouseSvgX = 0;
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const svgPt = pt.matrixTransform(ctm.inverse());
        mouseSvgX = svgPt.x;
      } else {
        const rect = svg.getBoundingClientRect();
        if (!rect || rect.width <= 0) return;
        mouseSvgX = ((e.clientX - rect.left) / rect.width) * vbW;
      }

      const itemW = item.defaultDimensions?.width || 36;
      const dropU = Math.max(
        0,
        Math.min(wallLen - itemW, Math.round(mouseSvgX - padLeft - itemW / 2)),
      );

      if (onAddObjectToWall) {
        onAddObjectToWall(item, activeWall, dropU);
      }
    } catch (err) {
      console.error("Drop error:", err);
    }
  };

  // -------------------------------------------------------------
  // Canvas Background Panning (Dragging Empty Canvas)
  // -------------------------------------------------------------
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    // Only pan if clicking canvas background (not an item)
    isCanvasPanningRef.current = true;
    panStartRef.current = {
      x: e.clientX - panRef.current.x,
      y: e.clientY - panRef.current.y,
    };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (!isCanvasPanningRef.current) return;
    const newPan = {
      x: e.clientX - panStartRef.current.x,
      y: e.clientY - panStartRef.current.y,
    };
    panRef.current = newPan;
    setPan(newPan);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent) => {
    if (!isCanvasPanningRef.current) return;
    isCanvasPanningRef.current = false;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {}
  };

  // -------------------------------------------------------------
  // Interactive Pointer Dragging: Window-level listeners ensure zero sticking
  // and fluid, uninhibited movement over any obstacles in the route
  // -------------------------------------------------------------
  const handlePointerDownItem = (
    item: ElevationGraphicItem,
    e: React.PointerEvent,
  ) => {
    e.stopPropagation();
    setSelectedObjectId(item.id);

    const svg = svgRef.current;
    let grabOffsetU = item.span / 2;
    if (svg) {
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const svgPt = pt.matrixTransform(ctm.inverse());
        // Exact grab position relative to item's left edge in SVG coordinate inches
        grabOffsetU = svgPt.x - (padLeft + item.u);
      }
    }

    const dragData = {
      id: item.id,
      isOpening: item.type === "opening",
      startX: e.clientX,
      startY: e.clientY,
      startU: item.u,
      startV: item.v,
      span: item.span,
      height: item.height,
      currentU: item.u,
      currentV: item.v,
      grabOffsetU,
    };
    draggingItemRef.current = dragData;
    setDraggingItem(dragData);
  };

  useEffect(() => {
    if (!draggingItem) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      const cur = draggingItemRef.current;
      if (!cur) return;

      const svg = svgRef.current;
      if (!svg) return;

      let targetU = cur.startU;
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const svgPt = pt.matrixTransform(ctm.inverse());
        const grab = cur.grabOffsetU !== undefined ? cur.grabOffsetU : (cur.span / 2);
        const rawU = svgPt.x - padLeft - grab;
        targetU = Math.max(
          0,
          Math.min(wallLen - cur.span, Math.round(rawU)),
        );
      } else {
        const svgRect = svg.getBoundingClientRect();
        if (svgRect && svgRect.width > 0) {
          const deltaPxX = e.clientX - cur.startX;
          const deltaInchesX = deltaPxX * (vbW / svgRect.width);
          targetU = Math.max(
            0,
            Math.min(wallLen - cur.span, Math.round(cur.startU + deltaInchesX)),
          );
        }
      }

      // Base items remain on the floor baseline (v = 0) in empty wall space
      // They do NOT arbitrarily climb into thin air
      const isBaseTier = cur.startV < 40;
      let targetV = isBaseTier ? 0 : cur.startV;

      // Find other cabinets/appliances on this wall that this item can move over
      // (Doors & windows are strictly excluded from climbing)
      const cabinetObstacles = wallItems.filter((o) => {
        if (o.id === cur.id) return false;
        if (o.type === "opening") return false; // Doors & windows cannot be climbed over
        return isBaseTier ? o.v < 40 : true;
      });

      const crossing = cabinetObstacles.filter(
        (obs) => targetU < obs.u + obs.span && targetU + cur.span > obs.u,
      );

      // ONLY elevate when passing over another cabinet on the floor:
      if (crossing.length > 0 && isBaseTier) {
        const maxObstacleTop = Math.max(...crossing.map((o) => o.v + o.height));
        targetV = maxObstacleTop;
      }

      // Subtle magnetic snap when within 2" of adjacent cabinet, door/window, or wall ends when near floor
      if (targetV < 6) {
        for (const obs of wallItems) {
          if (obs.id === cur.id) continue;
          if (Math.abs(targetU + cur.span - obs.u) <= 2) {
            targetU = obs.u - cur.span;
            break;
          }
          if (Math.abs(targetU - (obs.u + obs.span)) <= 2) {
            targetU = obs.u + obs.span;
            break;
          }
        }
        if (targetU <= 2) targetU = 0;
        if (Math.abs(targetU + cur.span - wallLen) <= 2) {
          targetU = wallLen - cur.span;
        }
      }

      const updated = { ...cur, currentU: targetU, currentV: targetV };
      draggingItemRef.current = updated;
      setDraggingItem(updated);
    };

    const handleWindowPointerUp = () => {
      const cur = draggingItemRef.current;
      if (!cur) return;

      draggingItemRef.current = null;
      setDraggingItem(null);

      const finalU = cur.currentU;
      const itemId = cur.id;
      const isOp = cur.isOpening;
      const itemSpan = cur.span;

      if (isOp) {
        let openingOffset = finalU;
        if (activeWall === "south" || activeWall === "west") {
          openingOffset = Math.max(0, wallLen - (finalU + itemSpan));
        }
        const op = (project.openings || []).find((o) => o.id === itemId);
        if (op) {
          updateOpening({
            ...op,
            offsetInches: openingOffset,
            offset: openingOffset,
          });
        }
      } else {
        const obj = (project.objects || []).find((o) => o.id === itemId);
        if (!obj) return;

        const itemW = obj.dimensions.width;
        const itemD = obj.dimensions.depth;
        const roomW = dims.widthInches || 168;
        const roomL = dims.lengthInches || 144;

        let resolvedU = finalU;
        let newY = cur.currentV;

        // If placed on top of another cabinet (newY > 0), IT STAYS PLACED THERE (does not move down)
        // If dropped on the floor (newY === 0), ensure it does not overlap doorway or window openings
        if (newY === 0) {
          const openings = (project.openings || [])
            .filter((op) => op.wall === activeWall)
            .map((op) => {
              let u = op.offsetInches ?? 18;
              const span = op.widthInches ?? 36;
              if (activeWall === "south" || activeWall === "west") {
                u = Math.max(0, wallLen - (u + span));
              }
              return { u, span };
            });

          for (const op of openings) {
            if (resolvedU < op.u + op.span && resolvedU + itemW > op.u) {
              const center = resolvedU + itemW / 2;
              const opCenter = op.u + op.span / 2;
              if (center < opCenter) {
                resolvedU = Math.max(0, op.u - itemW);
              } else {
                resolvedU = Math.min(wallLen - itemW, op.u + op.span);
              }
            }
          }
        }

        let newX = obj.position.x;
        let newZ = obj.position.z;
        let newRot = obj.rotation || 0;

        if (activeWall === "north") {
          newX = resolvedU;
          newZ = 0;
          newRot = 0;
        } else if (activeWall === "south") {
          newX = roomW - (resolvedU + itemW);
          newZ = roomL - itemD;
          newRot = 180;
        } else if (activeWall === "east") {
          newX = roomW - itemD;
          newZ = resolvedU;
          newRot = 270;
        } else if (activeWall === "west") {
          newX = 0;
          newZ = roomL - (resolvedU + itemW);
          newRot = 90;
        }

        updateObject(itemId, {
          rotation: newRot,
          position: { ...obj.position, x: newX, y: newY, z: newZ },
        });
      }
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerUp);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
    };
  }, [
    draggingItem,
    vbW,
    vbH,
    wallLen,
    roomH,
    wallItems,
    activeWall,
    project.openings,
    project.objects,
    dims,
    updateOpening,
    updateObject,
  ]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none bg-[#fdfdfd] flex items-center justify-center cursor-default"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onDoubleClick={(e) => {
        if (
          e.target === containerRef.current ||
          (e.target as Element).tagName === "svg" ||
          (e.target as Element).id === "bgRect"
        ) {
          fitToView();
        }
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* 1. Floating Wall Selector Switcher Pills at Top Center */}
      <div
        className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center bg-white/95 backdrop-blur-md p-1 rounded-2xl border border-slate-200/90 shadow-sm gap-1 pointer-events-auto"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {(["north", "south", "east", "west"] as const).map((w) => {
          const count = wallCounts[w] || 0;
          const isSelected = activeWall === w;
          return (
            <button
              key={w}
              type="button"
              onClick={() => {
                handleSelectWall(w);
                setSelectedObjectId(null);
              }}
              className={`px-3.5 py-1.5 rounded-xl font-semibold transition-all cursor-pointer capitalize flex items-center gap-2 text-xs ${
                isSelected
                  ? "bg-[#003f7d] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
              }`}
            >
              <span>{w} Wall</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  isSelected
                    ? "bg-white/25 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Drop zone highlight border when dragging from Toolbox */}
      {isDragOver && (
        <div className="absolute inset-2 border-2 border-dashed border-[#003f7d] bg-[#003f7d]/5 rounded-xl z-20 pointer-events-none flex items-center justify-center">
          <div className="bg-[#003f7d] text-white px-4 py-2 rounded-lg font-bold text-xs shadow-lg flex items-center gap-2">
            <Move className="h-4 w-4 animate-bounce" />
            <span>Drop item anywhere on {activeWall.toUpperCase()} wall to place</span>
          </div>
        </div>
      )}

      {/* 2. Scaled & Panned Canvas Layer (Supports Mouse Wheel Zoom & Pan) */}
      <div
        className="w-full h-full flex items-center justify-center pt-[76px] pb-6 px-6"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: "center center",
          transition: isCanvasPanningRef.current ? "none" : "transform 0.05s ease-out",
        }}
      >
        {/* Dynamic SVG Elevation Drawing Surface (Full Canvas, Edge-to-Edge) */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full h-full select-none font-sans object-contain pointer-events-auto"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {/* Subtle architectural drafting background grid matching 2D canvas */}
            <pattern
              id="elevationGrid"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r="0.4" fill="#cbd5e1" opacity="0.6" />
            </pattern>
            <linearGradient id="countertopGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="60%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="hoodGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="35%" stopColor="#f1f5f9" />
              <stop offset="70%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
          </defs>

          {/* Canvas background dot grid */}
          <rect
            id="bgRect"
            x="0"
            y="0"
            width={vbW}
            height={vbH}
            fill="url(#elevationGrid)"
          />

          {/* 1. Finished Wall Boundary & Grid */}
          <rect
            x={padLeft}
            y={ceilingY}
            width={wallLen}
            height={roomH}
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.4"
            strokeDasharray="2 2"
          />

          {/* Ceiling Line */}
          <line
            x1={padLeft - 4}
            y1={ceilingY}
            x2={padLeft + wallLen + 4}
            y2={ceilingY}
            stroke="#475569"
            strokeWidth="0.45"
          />
          <text
            x={padLeft + wallLen - 2}
            y={ceilingY - 1.5}
            fontSize="2.2"
            fontWeight="bold"
            fill="#64748b"
            textAnchor="end"
          >
            CEILING
          </text>

          {/* Floor Line */}
          <line
            x1={padLeft - 6}
            y1={floorY}
            x2={padLeft + wallLen + 6}
            y2={floorY}
            stroke="#0f172a"
            strokeWidth="0.75"
          />
          <text
            x={padLeft + wallLen / 2}
            y={floorY + 4}
            fontSize="2.4"
            fontWeight="bold"
            fill="#475569"
            letterSpacing="0.4"
            textAnchor="middle"
          >
            FLOOR LINE
          </text>

          {/* 2. Top Overall Dimension Line */}
          <g>
            <line
              x1={padLeft}
              y1={ceilingY - 13}
              x2={padLeft}
              y2={ceilingY - 2}
              stroke="#64748b"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft + wallLen}
              y1={ceilingY - 13}
              x2={padLeft + wallLen}
              y2={ceilingY - 2}
              stroke="#64748b"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft}
              y1={ceilingY - 8.5}
              x2={padLeft + wallLen}
              y2={ceilingY - 8.5}
              stroke="#334155"
              strokeWidth="0.25"
            />
            {/* Architectural 45° Hash Arrows */}
            <line
              x1={padLeft - 1.4}
              y1={ceilingY - 7.1}
              x2={padLeft + 1.4}
              y2={ceilingY - 9.9}
              stroke="#0f172a"
              strokeWidth="0.4"
            />
            <line
              x1={padLeft + wallLen - 1.4}
              y1={ceilingY - 7.1}
              x2={padLeft + wallLen + 1.4}
              y2={ceilingY - 9.9}
              stroke="#0f172a"
              strokeWidth="0.4"
            />
            {/* Centered Pill Label */}
            <rect
              x={padLeft + wallLen / 2 - 18}
              y={ceilingY - 11.5}
              width="36"
              height="6"
              rx="1.2"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="0.2"
            />
            <text
              x={padLeft + wallLen / 2}
              y={ceilingY - 7.5}
              fontSize="2.8"
              fontWeight="bold"
              fontFamily="monospace"
              fill="#0f172a"
              textAnchor="middle"
            >
              {wallLen}" ({Math.floor(wallLen / 12)}'-{wallLen % 12}")
            </text>
          </g>

          {/* 3. Right Vertical Wall Height Dimension */}
          <g>
            <line
              x1={padLeft + wallLen + 7}
              y1={ceilingY}
              x2={padLeft + wallLen + 7}
              y2={floorY}
              stroke="#64748b"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft + wallLen + 4}
              y1={ceilingY}
              x2={padLeft + wallLen + 10}
              y2={ceilingY}
              stroke="#475569"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft + wallLen + 4}
              y1={floorY}
              x2={padLeft + wallLen + 10}
              y2={floorY}
              stroke="#475569"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft + wallLen + 5.6}
              y1={ceilingY + 1.4}
              x2={padLeft + wallLen + 8.4}
              y2={ceilingY - 1.4}
              stroke="#0f172a"
              strokeWidth="0.4"
            />
            <line
              x1={padLeft + wallLen + 5.6}
              y1={floorY + 1.4}
              x2={padLeft + wallLen + 8.4}
              y2={floorY - 1.4}
              stroke="#0f172a"
              strokeWidth="0.4"
            />
            <text
              x={padLeft + wallLen + 12}
              y={ceilingY + roomH / 2 - 1.2}
              fontSize="2.7"
              fill="#0f172a"
              fontWeight="bold"
            >
              {roomH}" ({Math.floor(roomH / 12)}'-{roomH % 12}")
            </text>
            <text
              x={padLeft + wallLen + 12}
              y={ceilingY + roomH / 2 + 2.4}
              fontSize="2.0"
              fill="#64748b"
            >
              Finished Wall Height
            </text>
          </g>

          {/* 4. Left Vertical Height Callouts */}
          <g>
            {/* 34 1/2" Base Cabinet Height */}
            <line
              x1={padLeft - 8}
              y1={floorY}
              x2={padLeft - 8}
              y2={floorY - 34.5}
              stroke="#64748b"
              strokeWidth="0.22"
            />
            <line
              x1={padLeft - 11}
              y1={floorY - 34.5}
              x2={padLeft - 5}
              y2={floorY - 34.5}
              stroke="#64748b"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft - 9.4}
              y1={floorY + 1.4}
              x2={padLeft - 6.6}
              y2={floorY - 1.4}
              stroke="#0f172a"
              strokeWidth="0.35"
            />
            <line
              x1={padLeft - 9.4}
              y1={floorY - 33.1}
              x2={padLeft - 6.6}
              y2={floorY - 35.9}
              stroke="#0f172a"
              strokeWidth="0.35"
            />
            <text
              x={padLeft - 12}
              y={floorY - 17.25}
              fontSize="2.4"
              fill="#334155"
              fontWeight="bold"
              textAnchor="middle"
              transform={`rotate(-90 ${padLeft - 12} ${floorY - 17.25})`}
            >
              34 1/2"
            </text>

            {/* 18" Backsplash Gap */}
            <line
              x1={padLeft - 8}
              y1={floorY - 36}
              x2={padLeft - 8}
              y2={floorY - 54}
              stroke="#64748b"
              strokeWidth="0.22"
            />
            <line
              x1={padLeft - 11}
              y1={floorY - 54}
              x2={padLeft - 5}
              y2={floorY - 54}
              stroke="#64748b"
              strokeWidth="0.25"
            />
            <line
              x1={padLeft - 9.4}
              y1={floorY - 34.6}
              x2={padLeft - 6.6}
              y2={floorY - 37.4}
              stroke="#0f172a"
              strokeWidth="0.35"
            />
            <line
              x1={padLeft - 9.4}
              y1={floorY - 52.6}
              x2={padLeft - 6.6}
              y2={floorY - 55.4}
              stroke="#0f172a"
              strokeWidth="0.35"
            />
            <text
              x={padLeft - 12}
              y={floorY - 45}
              fontSize="2.4"
              fill="#334155"
              fontWeight="bold"
              textAnchor="middle"
              transform={`rotate(-90 ${padLeft - 12} ${floorY - 45})`}
            >
              18"
            </text>

            {/* Upper Cabinet Height (if wall cabinets exist) */}
            {hasWallCabinets && (
              <>
                <line
                  x1={padLeft - 8}
                  y1={floorY - 54}
                  x2={padLeft - 8}
                  y2={floorY - 54 - upperCabinetHeight}
                  stroke="#64748b"
                  strokeWidth="0.22"
                />
                <line
                  x1={padLeft - 11}
                  y1={floorY - 54 - upperCabinetHeight}
                  x2={padLeft - 5}
                  y2={floorY - 54 - upperCabinetHeight}
                  stroke="#64748b"
                  strokeWidth="0.25"
                />
                <line
                  x1={padLeft - 9.4}
                  y1={floorY - 54 - upperCabinetHeight + 1.4}
                  x2={padLeft - 6.6}
                  y2={floorY - 54 - upperCabinetHeight - 1.4}
                  stroke="#0f172a"
                  strokeWidth="0.35"
                />
                <text
                  x={padLeft - 12}
                  y={floorY - 54 - upperCabinetHeight / 2}
                  fontSize="2.4"
                  fill="#334155"
                  fontWeight="bold"
                  textAnchor="middle"
                  transform={`rotate(-90 ${padLeft - 12} ${
                    floorY - 54 - upperCabinetHeight / 2
                  })`}
                >
                  {upperCabinetHeight}"
                </text>
              </>
            )}
          </g>

          {/* 5. Render Wall Openings (Doors & Windows) */}
          {wallItems
            .filter((item) => item.type === "opening")
            .sort((a, b) => {
              if (draggingItem?.id === a.id) return 1;
              if (draggingItem?.id === b.id) return -1;
              return 0;
            })
            .map((item) => {
              const x = padLeft + item.u;
              const y = floorY - (item.v + item.height);
              const w = item.span;
              const h = item.height;
              const isWindow = item.category === "window";
              const isSelected = selectedObjectId === item.id;
              const isCurrentlyDragging = draggingItem?.id === item.id;

              return (
                <g
                  key={item.id}
                  onPointerDown={(e) => handlePointerDownItem(item, e)}
                  className="cursor-grab active:cursor-grabbing group"
                  style={{
                    pointerEvents:
                      draggingItem && !isCurrentlyDragging ? "none" : "auto",
                  }}
                >
                  {isWindow ? (
                    <>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        fill="#ffffff"
                        stroke={isSelected ? "#003f7d" : "#0284c7"}
                        strokeWidth={isSelected ? "0.45" : "0.35"}
                        rx="0.4"
                      />
                      <rect
                        x={x + 1.5}
                        y={y + 1.5}
                        width={w - 3}
                        height={h - 3}
                        fill="#e0f2fe"
                        stroke="#0284c7"
                        strokeWidth="0.2"
                      />
                      <line
                        x1={x + w / 2}
                        y1={y + 1.5}
                        x2={x + w / 2}
                        y2={y + h - 1.5}
                        stroke="#0284c7"
                        strokeWidth="0.25"
                      />
                      <line
                        x1={x + 1.5}
                        y1={y + h / 2}
                        x2={x + w - 1.5}
                        y2={y + h / 2}
                        stroke="#0284c7"
                        strokeWidth="0.25"
                      />
                      <rect
                        x={x - 1.5}
                        y={y + h - 0.8}
                        width={w + 3}
                        height={1.6}
                        fill="#bae6fd"
                        stroke="#0284c7"
                        strokeWidth="0.3"
                        rx="0.3"
                      />
                      <text
                        x={x + w / 2}
                        y={y + h / 2 + 1}
                        fontSize="2.1"
                        fill="#0369a1"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        WINDOW {item.span}"
                      </text>
                    </>
                  ) : (
                    <>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        fill="#ffffff"
                        stroke={isSelected ? "#003f7d" : "#b45309"}
                        strokeWidth={isSelected ? "0.45" : "0.4"}
                      />
                      <rect
                        x={x + 1.5}
                        y={y + 2}
                        width={w - 3}
                        height={h * 0.42}
                        fill="#fef3c7"
                        stroke="#d97706"
                        strokeWidth="0.25"
                      />
                      <rect
                        x={x + 1.5}
                        y={y + h * 0.48}
                        width={w - 3}
                        height={h * 0.48}
                        fill="#fef3c7"
                        stroke="#d97706"
                        strokeWidth="0.25"
                      />
                      <circle
                        cx={x + w - 3}
                        cy={y + h / 2}
                        r="0.9"
                        fill="#b45309"
                      />
                      <text
                        x={x + w / 2}
                        y={y + 6}
                        fontSize="2.2"
                        fill="#92400e"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        DOOR {item.span}"
                      </text>
                    </>
                  )}

                  {/* Dragging Position Pill */}
                  {isCurrentlyDragging && (
                    <g>
                      <rect
                        x={x + w / 2 - 12}
                        y={y - 8}
                        width="24"
                        height="5.5"
                        rx="1.2"
                        fill="#003f7d"
                      />
                      <text
                        x={x + w / 2}
                        y={y - 4.5}
                        fontSize="2.2"
                        fill="#ffffff"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        X: {Math.round(item.u)}"
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* 6. Continuous Countertop Slabs with Overhang */}
          {countertopSpans.map((slab, idx) => {
            const sx = padLeft + Math.max(0, slab.u - 0.8);
            const sy = floorY - 36;
            const sw = slab.span + 1.6;
            const sh = 1.5;
            return (
              <g key={`countertop-${idx}`}>
                <rect
                  x={sx}
                  y={sy}
                  width={sw}
                  height={sh}
                  fill="url(#countertopGrad)"
                  stroke="#003f7d"
                  strokeWidth="0.32"
                  rx="0.25"
                />
                <line
                  x1={sx + 0.3}
                  y1={sy + sh}
                  x2={sx + sw - 0.3}
                  y2={sy + sh}
                  stroke="#002b56"
                  strokeWidth="0.4"
                />
              </g>
            );
          })}

          {/* 7. Placed Cabinets & Fixtures with Real-Time Dragging (Dragged item rendered on top) */}
          {wallItems
            .filter((item) => item.type !== "opening")
            .sort((a, b) => {
              if (draggingItem?.id === a.id) return 1;
              if (draggingItem?.id === b.id) return -1;
              return 0;
            })
            .map((item) => {
              const x = padLeft + item.u;
              const y = floorY - (item.v + item.height);
              const w = item.span;
              const h = item.height;
              const isSelected = selectedObjectId === item.id;
              const isCurrentlyDragging = draggingItem?.id === item.id;
              const obj = item.rawObject;
              const cat = (obj?.category || "").toLowerCase();
              const isBase = cat === "base_cabinet" || cat === "vanity";
              const isWall = cat === "wall_cabinet";
              const isTall = cat === "tall_cabinet";
              const isHood =
                (obj?.catalogId || "").includes("hood") || cat.includes("hood");
              const isRange =
                (obj?.catalogId || "").includes("range") ||
                (obj?.catalogId || "").includes("stove");
              const isFridge =
                (obj?.catalogId || "").includes("fridge") ||
                (obj?.catalogId || "").includes("refrigerator");
              const isSinkCabinet =
                (obj?.catalogId || "").includes("sink") ||
                (obj?.name || "").toLowerCase().includes("sink") ||
                obj?.cabinetConfig?.hasSinkCutout;

              return (
                <g
                  key={item.id}
                  onPointerDown={(e) => handlePointerDownItem(item, e)}
                  className="cursor-grab active:cursor-grabbing group"
                  style={{
                    filter: isCurrentlyDragging
                      ? "drop-shadow(0 12px 24px rgba(0,63,125,0.5))"
                      : undefined,
                    opacity: isCurrentlyDragging ? 0.95 : 1,
                    pointerEvents:
                      draggingItem && !isCurrentlyDragging ? "none" : "auto",
                    cursor: isCurrentlyDragging ? "grabbing" : "grab",
                  }}
                >
                  {/* Outer Cabinet Box */}
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill={
                      isSelected || isCurrentlyDragging
                        ? "#eff6ff"
                        : "#faf8f5"
                    }
                    stroke={
                      isSelected || isCurrentlyDragging
                        ? "#003f7d"
                        : "#334155"
                    }
                    strokeWidth={
                      isSelected || isCurrentlyDragging ? "0.45" : "0.32"
                    }
                    rx="0.3"
                  />

                  {/* Toe Kick for Base & Tall Cabinets */}
                  {(isBase || isTall) && (
                    <rect
                      x={x}
                      y={floorY - 4}
                      width={w}
                      height={4}
                      fill="#1e293b"
                      stroke="#0f172a"
                      strokeWidth="0.25"
                    />
                  )}

                  {/* Range Hood Canopy & Flue */}
                  {isHood ? (
                    <>
                      <rect
                        x={x + w / 2 - 3}
                        y={ceilingY}
                        width={6}
                        height={y - ceilingY}
                        fill="url(#hoodGrad)"
                        stroke="#475569"
                        strokeWidth="0.3"
                      />
                      <path
                        d={`M ${x} ${y + h} L ${x + 3} ${y} L ${x + w - 3} ${y} L ${x + w} ${y + h} Z`}
                        fill="url(#hoodGrad)"
                        stroke="#334155"
                        strokeWidth="0.35"
                      />
                      <line
                        x1={x + 1}
                        y1={y + h - 1}
                        x2={x + w - 1}
                        y2={y + h - 1}
                        stroke="#1e293b"
                        strokeWidth="0.4"
                      />
                    </>
                  ) : isFridge ? (
                    <>
                      <rect
                        x={x + 1}
                        y={y + 1}
                        width={w - 2}
                        height={h - 2}
                        fill="#f1f5f9"
                        stroke="#64748b"
                        strokeWidth="0.25"
                      />
                      <line
                        x1={x}
                        y1={y + h * 0.38}
                        x2={x + w}
                        y2={y + h * 0.38}
                        stroke="#475569"
                        strokeWidth="0.35"
                      />
                      <line
                        x1={x + w / 2 - 1.2}
                        y1={y + 4}
                        x2={x + w / 2 - 1.2}
                        y2={y + h * 0.34}
                        stroke="#0f172a"
                        strokeWidth="0.45"
                        strokeLinecap="round"
                      />
                      <line
                        x1={x + w / 2 + 1.2}
                        y1={y + 4}
                        x2={x + w / 2 + 1.2}
                        y2={y + h * 0.34}
                        stroke="#0f172a"
                        strokeWidth="0.45"
                        strokeLinecap="round"
                      />
                      <line
                        x1={x + 5}
                        y1={y + h * 0.45}
                        x2={x + w - 5}
                        y2={y + h * 0.45}
                        stroke="#0f172a"
                        strokeWidth="0.45"
                        strokeLinecap="round"
                      />
                    </>
                  ) : isRange ? (
                    <>
                      <rect
                        x={x + 1}
                        y={y + 1}
                        width={w - 2}
                        height={2.5}
                        fill="#334155"
                      />
                      <rect
                        x={x + 2}
                        y={y + 7}
                        width={w - 4}
                        height={h - 11}
                        fill="#0f172a"
                        rx="0.6"
                      />
                      <line
                        x1={x + 4}
                        y1={y + 5.5}
                        x2={x + w - 4}
                        y2={y + 5.5}
                        stroke="#cbd5e1"
                        strokeWidth="0.5"
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <>
                      {/* Shaker Door / Drawer Panels matching Page 5 */}
                      {w >= 30 ? (
                        <>
                          <line
                            x1={x + w / 2}
                            y1={y + (isBase ? 2.5 : 1)}
                            x2={x + w / 2}
                            y2={y + h - (isBase ? 4.5 : 1)}
                            stroke="#94a3b8"
                            strokeWidth="0.25"
                          />
                          <rect
                            x={x + 1.2}
                            y={y + (isBase ? 2.5 : 1.5)}
                            width={w / 2 - 2.2}
                            height={h - (isBase ? 7 : 3)}
                            fill="#f4f0e8"
                            stroke="#cbd5e1"
                            strokeWidth="0.2"
                            rx="0.2"
                          />
                          <rect
                            x={x + w / 2 + 1}
                            y={y + (isBase ? 2.5 : 1.5)}
                            width={w / 2 - 2.2}
                            height={h - (isBase ? 7 : 3)}
                            fill="#f4f0e8"
                            stroke="#cbd5e1"
                            strokeWidth="0.2"
                            rx="0.2"
                          />
                          <line
                            x1={x + w / 2 - 1.4}
                            y1={isBase ? y + 5 : y + h - 8}
                            x2={x + w / 2 - 1.4}
                            y2={isBase ? y + 9 : y + h - 4}
                            stroke="#b45309"
                            strokeWidth="0.4"
                            strokeLinecap="round"
                          />
                          <line
                            x1={x + w / 2 + 1.4}
                            y1={isBase ? y + 5 : y + h - 8}
                            x2={x + w / 2 + 1.4}
                            y2={isBase ? y + 9 : y + h - 4}
                            stroke="#b45309"
                            strokeWidth="0.4"
                            strokeLinecap="round"
                          />
                        </>
                      ) : (
                        <>
                          <rect
                            x={x + 1.2}
                            y={y + (isBase ? 2.5 : 1.5)}
                            width={w - 2.4}
                            height={h - (isBase ? 7 : 3)}
                            fill="#f4f0e8"
                            stroke="#cbd5e1"
                            strokeWidth="0.2"
                            rx="0.2"
                          />
                          <line
                            x1={x + w - 2}
                            y1={isBase ? y + 5 : y + h - 8}
                            x2={x + w - 2}
                            y2={isBase ? y + 9 : y + h - 4}
                            stroke="#b45309"
                            strokeWidth="0.4"
                            strokeLinecap="round"
                          />
                        </>
                      )}

                      {/* Sink Cutout & Gooseneck Faucet */}
                      {isSinkCabinet && (
                        <g>
                          <path
                            d={`M ${x + w / 2} ${floorY - 36} L ${x + w / 2} ${floorY - 45} A 3.5 3.5 0 0 1 ${x + w / 2 + 3.5} ${floorY - 41.5}`}
                            fill="none"
                            stroke="#475569"
                            strokeWidth="0.4"
                            strokeLinecap="round"
                          />
                          <rect
                            x={x + w / 2 - 1}
                            y={floorY - 36.5}
                            width="2"
                            height="0.6"
                            fill="#334155"
                            rx="0.1"
                          />
                        </g>
                      )}
                    </>
                  )}

                  {/* Cabinet Name Badge */}
                  <text
                    x={x + w / 2}
                    y={y + 4.2}
                    fontSize="2.2"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                    fill={isSelected ? "#003f7d" : "#475569"}
                    textAnchor="middle"
                  >
                    {item.span}" {isBase ? "BASE" : isWall ? "WALL" : ""}
                  </text>

                  {/* Selection or Dragging Highlight Ring */}
                  {(isSelected || isCurrentlyDragging) && (
                    <rect
                      x={x - 0.5}
                      y={y - 0.5}
                      width={w + 1}
                      height={h + 1}
                      fill="none"
                      stroke="#003f7d"
                      strokeWidth="0.6"
                      rx="0.4"
                      strokeDasharray="1.2 0.6"
                    />
                  )}

                  {/* Live Dragging Floating Indicator */}
                  {isCurrentlyDragging && (
                    <g>
                      <line
                        x1={x}
                        y1={ceilingY}
                        x2={x}
                        y2={floorY}
                        stroke="#003f7d"
                        strokeWidth="0.25"
                        strokeDasharray="1 1"
                      />
                      <line
                        x1={x + w}
                        y1={ceilingY}
                        x2={x + w}
                        y2={floorY}
                        stroke="#003f7d"
                        strokeWidth="0.25"
                        strokeDasharray="1 1"
                      />
                      <rect
                        x={x + w / 2 - 12}
                        y={y - 8}
                        width="24"
                        height="5.5"
                        rx="1.2"
                        fill="#003f7d"
                      />
                      <text
                        x={x + w / 2}
                        y={y - 4.5}
                        fontSize="2.2"
                        fill="#ffffff"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        X: {Math.round(item.u)}"
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

          {/* 8. Bottom Itemized Width Dimension Extension Line */}
          {wallItems.length > 0 && (
            <g>
              <line
                x1={padLeft}
                y1={floorY + 8}
                x2={padLeft + wallLen}
                y2={floorY + 8}
                stroke="#64748b"
                strokeWidth="0.25"
              />
              {wallItems.map((item) => {
                const ix = padLeft + item.u;
                const iw = item.span;
                return (
                  <g key={`dim-${item.id}`}>
                    <line
                      x1={ix}
                      y1={floorY + 6.2}
                      x2={ix}
                      y2={floorY + 9.8}
                      stroke="#475569"
                      strokeWidth="0.28"
                    />
                    <line
                      x1={ix + iw}
                      y1={floorY + 6.2}
                      x2={ix + iw}
                      y2={floorY + 9.8}
                      stroke="#475569"
                      strokeWidth="0.28"
                    />
                    <rect
                      x={ix + iw / 2 - 4}
                      y={floorY + 6.2}
                      width="8"
                      height="3.6"
                      fill="#ffffff"
                    />
                    <text
                      x={ix + iw / 2}
                      y={floorY + 8.9}
                      fontSize="2.4"
                      fontFamily="monospace"
                      fill="#334155"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {Math.round(item.span)}"
                    </text>
                  </g>
                );
              })}

              <text
                x={padLeft + wallLen + 7}
                y={floorY + 8.2}
                fontSize="2.2"
                fill="#334155"
                fontWeight="bold"
              >
                24" (2'-0")
              </text>
              <text
                x={padLeft + wallLen + 7}
                y={floorY + 10.8}
                fontSize="1.8"
                fill="#64748b"
              >
                Countertop Depth
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

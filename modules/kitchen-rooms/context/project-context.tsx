"use client";

import { carryRestingItems, findWallSlot } from "@/modules/kitchen-rooms/lib/spatial/placement";
import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import {
  ProjectDesign,
  DesignObject,
  MaterialPalette,
  RoomDimensions,
  WallOpening,
} from "@/modules/kitchen-rooms/types/design";
import { CatalogItem, CATALOG_ITEMS } from "@/modules/kitchen-rooms/types/catalog";
import { RoomTemplate, ROOM_TEMPLATES } from "@/modules/kitchen-rooms/types/templates";
import { NewProjectConfig } from "@/modules/kitchen-rooms/components/studio/new-project-modal";
import { toast } from "sonner";
import { ProjectApi } from "@/modules/kitchen-rooms/lib/api/project-api";
import { buildCommercialEstimate } from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";
import { saveProjectToRecent, getStoredRecentProjects } from "@/modules/kitchen-rooms/lib/projects/project-storage";
import { getDiningChairPositions } from "@/modules/kitchen-rooms/lib/parametric/dining-chair-layout";
import {
  calculateStackedElevation,
  isWallObject,
  isFloorItem,
  isCountertopItem,
  isWallDecorItem,
  isWallCabinetItem,
  snapWallCabinetToWall,
  isChimneyItem,
  snapChimneyToWallOrRange,
} from "@/modules/kitchen-rooms/lib/object-stacking";

export const DEFAULT_ROOM_DIMENSIONS: RoomDimensions = {
  widthInches: 168,  // 14 feet
  lengthInches: 144, // 12 feet
  heightInches: 108, // 9 feet ceiling
  layoutType: "empty",
  activeWalls: {
    north: false,
    south: false,
    east: false,
    west: false,
  },
};

export const DEFAULT_OPENINGS: WallOpening[] = [
  {
    id: "door-main",
    type: "door",
    wall: "north",
    offsetInches: 18,
    widthInches: 36,
    heightInches: 84,
  },
  {
    id: "win-sink",
    type: "window",
    wall: "north",
    offsetInches: 72,
    widthInches: 36,
    heightInches: 48,
    sillHeightInches: 42,
  },
];

export const DEFAULT_MATERIALS: MaterialPalette = {
  cabinetFinish: {
    id: "warm-white",
    name: "Warm White (Benjamin Moore OC-122)",
    color: "#F8F7F2",
    type: "paint",
  },
  countertop: {
    id: "calacatta-aurora",
    name: "Calacatta Aurora (MSI Quartz)",
    color: "#F1F0EA",
    material: "quartz",
    pricePerSqFt: 85,
  },
  backsplash: {
    id: "subway-tile",
    name: "Classic Light Gray Subway",
    color: "#E2E8F0",
    material: "subway_tile",
  },
  flooring: {
    id: "light-oak",
    name: "Light Oak Wide Plank",
    color: "#D8C2A7",
    material: "hardwood_oak",
  },
  wallPaint: {
    id: "soft-linen",
    name: "Soft Linen Gray",
    color: "#F8FAFC",
  },
  ceiling: {
    id: "smooth_white",
    name: "Architectural Smooth White",
    design: "smooth_white",
    color: "#FAFBFC",
  },
  doorsWindows: {
    id: "dw-white",
    name: "Crisp Architectural White",
    doorColor: "#FFFFFF",
    windowColor: "#FFFFFF",
    trimColor: "#FFFFFF",
  },
};

export const DEFAULT_OBJECTS: DesignObject[] = [
  {
    id: "obj-base-nw",
    catalogId: "base-standard-36",
    name: "Base Cabinet 42\"",
    category: "base_cabinet",
    position: { x: 24, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 42, height: 34.5, depth: 24 },
    doorStyle: "shaker",
    unitPrice: 420,
    laborHours: 1.5,
  },
  {
    id: "obj-cooktop",
    catalogId: "appliance-range-30",
    name: "Pro Gas Range 30\"",
    category: "appliance",
    position: { x: 69, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 30, height: 36, depth: 26 },
    unitPrice: 1950,
    laborHours: 2.5,
  },
  {
    id: "obj-hood",
    catalogId: "appliance-hood-36",
    name: "Chimney Range Hood 36\"",
    category: "appliance",
    position: { x: 66, y: 66, z: 0 },
    rotation: 0,
    dimensions: { width: 36, height: 42, depth: 20 },
    unitPrice: 680,
    laborHours: 2.0,
  },
  {
    id: "obj-wall-nw",
    catalogId: "wall-standard-30",
    name: "Upper Cabinet 42\"",
    category: "wall_cabinet",
    position: { x: 24, y: 54, z: 0 },
    rotation: 0,
    dimensions: { width: 42, height: 36, depth: 12 },
    doorStyle: "shaker",
    unitPrice: 380,
    laborHours: 1.5,
  },
  {
    id: "obj-wall-ne",
    catalogId: "wall-standard-30",
    name: "Upper Cabinet 42\"",
    category: "wall_cabinet",
    position: { x: 102, y: 54, z: 0 },
    rotation: 0,
    dimensions: { width: 42, height: 36, depth: 12 },
    doorStyle: "shaker",
    unitPrice: 380,
    laborHours: 1.5,
  },
  {
    id: "obj-base-ne",
    catalogId: "base-standard-36",
    name: "Base Cabinet 42\"",
    category: "base_cabinet",
    position: { x: 102, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 42, height: 34.5, depth: 24 },
    doorStyle: "shaker",
    unitPrice: 420,
    laborHours: 1.5,
  },
  {
    id: "obj-corner-nw",
    catalogId: "base-corner-36",
    name: "Corner Base 36\"",
    category: "base_cabinet",
    position: { x: 0, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 24, height: 34.5, depth: 36 },
    doorStyle: "shaker",
    unitPrice: 580,
    laborHours: 2.0,
  },
  {
    id: "obj-ref",
    catalogId: "appliance-fridge-36",
    name: "French Door Refrigerator 36\"",
    category: "appliance",
    position: { x: 0, y: 0, z: 36 },
    rotation: 0,
    dimensions: { width: 28, height: 70, depth: 36 },
    unitPrice: 2200,
    laborHours: 2.0,
  },
  {
    id: "obj-base-sw",
    catalogId: "base-standard-36",
    name: "Base Cabinet 48\"",
    category: "base_cabinet",
    position: { x: 0, y: 0, z: 72 },
    rotation: 0,
    dimensions: { width: 24, height: 34.5, depth: 48 },
    doorStyle: "shaker",
    unitPrice: 620,
    laborHours: 2.0,
  },
  {
    id: "obj-base-sw-bottom",
    catalogId: "base-standard-36",
    name: "Base Cabinet 48\"",
    category: "base_cabinet",
    position: { x: 0, y: 0, z: 120 },
    rotation: 180,
    dimensions: { width: 48, height: 34.5, depth: 24 },
    doorStyle: "shaker",
    unitPrice: 590,
    laborHours: 2.0,
  },
  {
    id: "obj-sink",
    catalogId: "base-sink-36",
    name: "Double Bowl Undermount Sink 36\"",
    category: "base_cabinet",
    position: { x: 48, y: 0, z: 120 },
    rotation: 180,
    dimensions: { width: 36, height: 34.5, depth: 24 },
    doorStyle: "shaker",
    unitPrice: 680,
    laborHours: 2.5,
  },
  {
    id: "obj-base-s-mid",
    catalogId: "base-standard-36",
    name: "Base Cabinet 36\"",
    category: "base_cabinet",
    position: { x: 84, y: 0, z: 120 },
    rotation: 180,
    dimensions: { width: 36, height: 34.5, depth: 24 },
    doorStyle: "shaker",
    unitPrice: 460,
    laborHours: 1.8,
  },
  {
    id: "obj-base-se",
    catalogId: "base-standard-36",
    name: "Base Cabinet 48\"",
    category: "base_cabinet",
    position: { x: 120, y: 0, z: 120 },
    rotation: 180,
    dimensions: { width: 48, height: 34.5, depth: 24 },
    doorStyle: "shaker",
    unitPrice: 590,
    laborHours: 2.0,
  },
  {
    id: "obj-base-ne-run",
    catalogId: "base-standard-36",
    name: "Base Cabinet 66\"",
    category: "base_cabinet",
    position: { x: 144, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 24, height: 34.5, depth: 66 },
    doorStyle: "shaker",
    unitPrice: 720,
    laborHours: 2.2,
  },
  {
    id: "obj-dw",
    catalogId: "appliance-dishwasher-24",
    name: "Built-In Dishwasher 24\" (DW)",
    category: "appliance",
    position: { x: 144, y: 0, z: 66 },
    rotation: 0,
    dimensions: { width: 24, height: 34, depth: 24 },
    unitPrice: 850,
    laborHours: 2.0,
  },
  {
    id: "obj-base-se-run",
    catalogId: "base-standard-36",
    name: "Base Cabinet 30\"",
    category: "base_cabinet",
    position: { x: 144, y: 0, z: 90 },
    rotation: 0,
    dimensions: { width: 24, height: 34.5, depth: 30 },
    doorStyle: "shaker",
    unitPrice: 380,
    laborHours: 1.5,
  },
  {
    id: "obj-island",
    catalogId: "island-unit-72",
    name: "Center Kitchen Island with Seating",
    category: "island_cabinet",
    position: { x: 68, y: 0, z: 38 },
    rotation: 0,
    dimensions: { width: 32, height: 34.5, depth: 68 },
    doorStyle: "shaker",
    unitPrice: 1650,
    laborHours: 4.5,
  },
];

export interface ProjectHistorySnapshot {
  objects: DesignObject[];
  openings: WallOpening[];
  dimensions: RoomDimensions;
  materials: MaterialPalette;
}

interface ProjectContextType {
  project: ProjectDesign;
  /** Returns the latest project state, including updates not yet rendered. */
  getLatestProject: () => ProjectDesign;
  setProject: React.Dispatch<React.SetStateAction<ProjectDesign>>;
  applyTemplate: (template: RoomTemplate, customName?: string) => Promise<string>;
  /** Replace the current project's room with a template (undoable, same project id). */
  applyTemplateInPlace: (template: RoomTemplate) => string;
  createScratchProject: (config: NewProjectConfig) => Promise<string>;
  loadProjectFromDb: (projectId: string) => Promise<boolean>;
  loadRecentProject: (projId: string) => void;
  clearRoom: () => void;
  applyLayout: (layoutType: "single" | "galley" | "l_shape" | "u_shape" | "island" | "empty") => void;
  toggleWall: (wall: "north" | "south" | "east" | "west") => void;
  toggleSolidWall: () => void;
  setAllWalls: (allActive: boolean) => void;
  addIslandWall: () => void;
  addObject: (
    item: CatalogItem,
    options?: { wall?: "north" | "south" | "east" | "west"; x?: number; y?: number; z?: number; rotation?: number; name?: string; generatedAssetId?: string }
  ) => void;
  addMultipleObjects: (objs: DesignObject[]) => void;
  addDesignObject: (obj: DesignObject) => void;
  updateObject: (updatedOrId: DesignObject | string, partialUpdates?: Partial<DesignObject>) => void;
  deleteObject: (id: string) => void;
  addOpening: (opening: WallOpening) => void;
  updateOpening: (updated: WallOpening) => void;
  deleteOpening: (id: string) => void;
  updateMaterials: (materials: Partial<MaterialPalette>) => void;
  updateDimensions: (
    dimensions: Partial<RoomDimensions>,
    objectShift?: { dx: number; dz: number }
  ) => void;
  /**
   * Groups every change until endHistoryBatch() into ONE undo step (one AI
   * command that edits 12 cabinets must be undone with a single "undo").
   */
  beginHistoryBatch: () => void;
  endHistoryBatch: () => void;
  /** Restores the previous snapshot. Returns false when there is nothing to undo. */
  undo: () => boolean;
  /** Re-applies the last undone snapshot. Returns false when there is nothing to redo. */
  redo: () => boolean;
  canUndo: boolean;
  canRedo: boolean;
  updateProjectName: (name: string) => void;
  saveCurrentProject: () => Promise<void>;
  selectedObjectId: string | null;
  setSelectedObjectId: (id: string | null) => void;
  selectedOpeningId: string | null;
  setSelectedOpeningId: (id: string | null) => void;
  separateDiningSet: (objectId: string) => void;
}

export function decomposeCompoundDiningSet(item: DesignObject): DesignObject[] {
  const cid = (item.catalogId || "").toLowerCase();
  const nameLower = (item.name || "").toLowerCase();
  const isRound = cid.includes("round") || nameLower.includes("round");
  const isOval = cid.includes("oval") || nameLower.includes("oval");
  const isBistro = cid.includes("bistro") || nameLower.includes("bistro");
  const isCounter = cid.includes("counter") || nameLower.includes("counter") || nameLower.includes("stool");

  let tableCatId = "dining-table-rect-72";
  let tableName = 'Dining Table 72" × 36"';
  let tableW = 72;
  let tableD = 36;
  let tableH = 30;

  if (isRound) {
    tableCatId = "dining-table-round-48";
    tableName = 'Round Dining Table 48"';
    tableW = 48;
    tableD = 48;
  } else if (isOval) {
    tableCatId = "dining-table-oval-72";
    tableName = 'Mid-Century Oval Dining Table 72" × 40"';
    tableW = 72;
    tableD = 40;
  } else if (isBistro) {
    tableCatId = "dining-table-bistro-36";
    tableName = 'French Marble Café Bistro Table 36" × 36"';
    tableW = 36;
    tableD = 36;
  } else if (isCounter) {
    tableCatId = "island-prep-table";
    tableName = 'Butcher Block Prep Island Table 60" × 30"';
    tableW = 60;
    tableD = 30;
    tableH = 36;
  }

  const rot = item.rotation || 0;
  const isRot = rot === 90 || rot === 270;
  const origW = isRot ? item.dimensions.depth : item.dimensions.width;
  const origD = isRot ? item.dimensions.width : item.dimensions.depth;
  const centerX = item.position.x + origW / 2;
  const centerZ = item.position.z + origD / 2;

  const tableObj: DesignObject = {
    id: `${item.id}-tbl`,
    catalogId: tableCatId,
    name: tableName,
    category: "furniture",
    subcategory: "table",
    position: {
      x: Math.round(centerX - (isRot ? tableD : tableW) / 2),
      y: 0,
      z: Math.round(centerZ - (isRot ? tableW : tableD) / 2),
    },
    rotation: rot,
    dimensions: { width: tableW, height: tableH, depth: tableD },
    finishColor: item.finishColor,
    secondaryColor: item.secondaryColor,
    unitPrice: item.unitPrice || 980,
  };

  const chairs: DesignObject[] = [];
  const chairW = 18;
  const chairD = 18;
  const chairH = 32;
  const chairCatId = isCounter ? "stool-bar-walnut" : "dining-chair-modern";
  const chairName = isCounter ? "Walnut Bar Stool" : "Modern Dining Chair";
  const chairPositions = getDiningChairPositions(tableObj, {
    width: chairW,
    depth: chairD,
  });
  chairPositions.forEach((position, index) => {
    chairs.push({
      id: `${item.id}-chr-${index}`,
      catalogId: chairCatId,
      name: `${chairName} ${index + 1}`,
      category: "furniture",
      subcategory: "chair",
      position: { x: position.x, y: position.y, z: position.z },
      rotation: position.rotation,
      dimensions: { width: chairW, height: chairH, depth: chairD },
      finishColor: item.finishColor,
    });
  });

  return [tableObj, ...chairs];
}

export function getRoomDesignSignature(proj: ProjectDesign | null | undefined): string {
  if (!proj || !proj.id) return "";
  return JSON.stringify({
    id: proj.id,
    w: proj.dimensions?.widthInches,
    l: proj.dimensions?.lengthInches,
    h: proj.dimensions?.heightInches,
    theme: proj.materials?.cabinetFinish?.id,
    walls: proj.dimensions?.activeWalls,
    openings: (proj.openings || []).map((o) => ({
      id: o.id,
      w: o.wall,
      off: o.offsetInches,
      wi: o.widthInches,
      hi: o.heightInches,
    })),
    objs: (proj.objects || []).map((o) => ({
      id: o.id,
      cat: o.catalogId,
      x: Math.round(o.position?.x || 0),
      y: Math.round(o.position?.y || 0),
      z: Math.round(o.position?.z || 0),
      rot: o.rotation || 0,
      dim: o.dimensions,
      fin: o.finishColor,
      door: o.doorStyle,
    })),
    mats: proj.materials,
  });
}

export function getEstimateSignature(proj: ProjectDesign | null | undefined): string {
  if (!proj || !proj.id) return "";
  return JSON.stringify({
    roomSig: getRoomDesignSignature(proj),
    settings: proj.estimateSettings || null,
    snapshots: (proj.estimateSnapshots || []).map((s) => ({
      id: s.id,
      status: s.status,
      isOfficialApproved: s.isOfficialApproved,
      grandTotal: s.grandTotal,
    })),
    changeOrders: proj.changeOrders || [],
    approval: proj.proposalApproval || null,
  });
}

function buildEstimateSavePayload(proj: ProjectDesign) {
  const est = buildCommercialEstimate(proj);
  return {
    subtotal: est.summary.customerSubtotal,
    taxAmount: est.summary.taxAmount,
    totalAmount: est.summary.revisedContractTotal,
    marginPercent: est.summary.grossMarginPct,
    bomItemsJson: est.lines,
    laborJson: {
      laborHoursTotal: est.summary.laborHoursTotal,
      laborHourlyRate: est.settings.laborHourlyRate,
      laborSellTotal: est.summary.laborSellTotal,
      estimateSettings: proj.estimateSettings,
      estimateSnapshots: proj.estimateSnapshots || [],
      changeOrders: proj.changeOrders || [],
      proposalApproval: proj.proposalApproval,
      summary: est.summary,
    },
    notes: `Rev ${proj.revision} · ${proj.name}`,
  };
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const lastSavedSignatureRef = useRef<string>("");
  const lastSavedEstimateSignatureRef = useRef<string>("");
  const isHydratingFromDbRef = useRef<boolean>(false);
  const loadingProjectIdRef = useRef<string | null>(null);
  const loadedProjectIdRef = useRef<string | null>(null);

  const [project, setProjectState] = useState<ProjectDesign>({
    id: "proj-blank",
    name: "New Room Project",
    clientName: "Client Project",
    clientEmail: "",
    roomType: "kitchen",
    dimensions: DEFAULT_ROOM_DIMENSIONS,
    openings: [],
    objects: [],
    materials: DEFAULT_MATERIALS,
    revision: 1,
    status: "draft",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // Client-side hydration from localStorage to prevent SSR mismatch
  useEffect(() => {
    try {
      const saved = localStorage.getItem("rs_kitchen_project");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.objects)) {
          parsed.objects = parsed.objects
            .filter(
              (o: any) =>
                !o.name?.toLowerCase().includes("solid wall") &&
                !o.id?.includes("wall-solid")
            )
            .map((o: any) => {
              const isSink =
                o.category === "sink_faucet" ||
                o.id?.includes("sink") ||
                o.catalogId?.includes("sink");
              if (isSink && o.dimensions && o.dimensions.height < 25) {
                o = {
                  ...o,
                  dimensions: {
                    ...o.dimensions,
                    height: 34.5,
                    depth: o.dimensions.depth < 22 ? 24 : o.dimensions.depth,
                  },
                };
              }
              const isGlassCab =
                o.catalogId?.includes("glass") ||
                o.name?.toLowerCase().includes("glass");
              if (isGlassCab && (!o.doorStyle || o.doorStyle === "shaker")) {
                o = {
                  ...o,
                  doorStyle: "glass_inset",
                };
              }
              return o;
            });

          const flatObjects: DesignObject[] = [];
          parsed.objects.forEach((o: DesignObject) => {
            const isCompoundSet =
              o.subcategory === "dining_set" ||
              o.catalogId.includes("dining-set") ||
              (Boolean(o.name) && o.name.toLowerCase().includes("dining set")) ||
              (Boolean(o.name) && o.name.toLowerCase().includes("bistro set")) ||
              (Boolean(o.name) && o.name.toLowerCase().includes("table +"));
            if (isCompoundSet) {
              flatObjects.push(...decomposeCompoundDiningSet(o));
            } else {
              flatObjects.push(o);
            }
          });
          parsed.objects = flatObjects;
        }
        if (Array.isArray(parsed.openings)) {
          parsed.openings = parsed.openings.map((op: WallOpening) => {
            const isDoor = op.type !== "window";
            return isDoor ? { ...op, elevation: 0, sillHeightInches: 0 } : op;
          });
        }
        setProject(parsed);
      }
    } catch (e) {
      // Fallback to default
    }
  }, []);

  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(null);

  // Undo / Redo history with full architectural project snapshots
  // The stacks live in refs so undo/redo apply synchronously (an AI tool call
  // can verify the result immediately) and stay side-effect free under
  // StrictMode; the state copies only drive re-renders and canUndo/canRedo.
  const undoStackRef = useRef<ProjectHistorySnapshot[]>([]);
  const redoStackRef = useRef<ProjectHistorySnapshot[]>([]);
  const [undoStack, setUndoStack] = useState<ProjectHistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectHistorySnapshot[]>([]);
  const commitHistory = useCallback(
    (nextUndo: ProjectHistorySnapshot[], nextRedo: ProjectHistorySnapshot[]) => {
      undoStackRef.current = nextUndo;
      redoStackRef.current = nextRedo;
      setUndoStack(nextUndo);
      setRedoStack(nextRedo);
    },
    []
  );

  const projectRef = useRef(project);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  // Eagerly-applied setter: every update is computed against the LATEST project
  // (projectRef) and written back to the ref synchronously. This guarantees that
  // several mutations fired in the same tick (e.g. multiple AI tool calls run in a
  // loop without a re-render in between) build on each other instead of
  // overwriting one another with a stale `project` closure.
  const setProject = useCallback(
    (updater: ProjectDesign | ((prev: ProjectDesign) => ProjectDesign)) => {
      const prev = projectRef.current;
      let next =
        typeof updater === "function"
          ? (updater as (prev: ProjectDesign) => ProjectDesign)(prev)
          : updater;
      // Items resting on a table/counter move, rotate and re-seat with it, so a
      // fruit bowl never ends up floating where its table used to be.
      if (next && prev && next.objects !== prev.objects && Array.isArray(next.objects) && Array.isArray(prev.objects)) {
        const carried = carryRestingItems(prev.objects as any, next.objects as any) as DesignObject[];
        if (carried !== next.objects) next = { ...next, objects: carried };
      }
      projectRef.current = next;
      setProjectState(next);
    },
    []
  );

  // The provider lives in the root layout, so it outlives a single project.
  // Undo history must never carry one project's objects into another.
  const historyProjectIdRef = useRef<string>(project.id);
  useEffect(() => {
    if (historyProjectIdRef.current === project.id) return;
    historyProjectIdRef.current = project.id;
    commitHistory([], []);
  }, [project.id, commitHistory]);

  const historyBatchRef = useRef<{ depth: number; pushed: boolean; timer: ReturnType<typeof setTimeout> | null }>({
    depth: 0,
    pushed: false,
    timer: null,
  });
  const endHistoryBatch = useCallback(() => {
    const b = historyBatchRef.current;
    b.depth = Math.max(0, b.depth - 1);
    if (b.depth === 0) {
      b.pushed = false;
      if (b.timer) clearTimeout(b.timer);
      b.timer = null;
    }
  }, []);
  const beginHistoryBatch = useCallback(() => {
    const b = historyBatchRef.current;
    b.depth += 1;
    if (b.depth === 1) b.pushed = false;
    // Safety net: a batch can never stay open (and swallow history) forever.
    if (b.timer) clearTimeout(b.timer);
    b.timer = setTimeout(() => {
      b.depth = 0;
      b.pushed = false;
      b.timer = null;
    }, 60_000);
  }, []);

  const pushHistorySnapshot = useCallback(() => {
    const batch = historyBatchRef.current;
    if (batch.depth > 0) {
      // Inside a batch only the state BEFORE the first change is recorded.
      if (batch.pushed) return;
      batch.pushed = true;
    }
    const current = projectRef.current;
    const snapshot: ProjectHistorySnapshot = {
      objects: current.objects,
      openings: current.openings,
      dimensions: current.dimensions,
      materials: current.materials,
    };
    commitHistory([...undoStackRef.current.slice(-30), snapshot], []);
  }, [commitHistory]);

  // Sync to localStorage and persist 2D/3D design state to DB strictly when modified
  useEffect(() => {
    try {
      localStorage.setItem("rs_kitchen_project", JSON.stringify(project));
      if (project?.id && project.id !== "proj-1287" && project.id !== "proj-blank") {
        saveProjectToRecent(project);
      }
    } catch (e) {
      // Ignored
    }

    // Skip auto-save if we just loaded this exact state from the database
    if (isHydratingFromDbRef.current) {
      isHydratingFromDbRef.current = false;
      return;
    }

    // Only persist saved projects (ignore temporary default proj-1287 / proj-blank)
    if (!project?.id || project.id === "proj-1287" || project.id === "proj-blank" || project.id.startsWith("proj-1287")) {
      return;
    }

    const currentSig = getRoomDesignSignature(project);
    const currentEstSig = getEstimateSignature(project);
    const roomChanged = Boolean(currentSig && currentSig !== lastSavedSignatureRef.current);
    const estChanged = Boolean(currentEstSig && currentEstSig !== lastSavedEstimateSignatureRef.current);

    if (!roomChanged && !estChanged) {
      return;
    }

    // Debounced automatic database persistence for actual modifications
    const timer = setTimeout(() => {
      if (roomChanged && currentSig !== lastSavedSignatureRef.current) {
        lastSavedSignatureRef.current = currentSig;

        ProjectApi.saveRoomDesign(project.id, {
          widthInches: project.dimensions?.widthInches || 168,
          lengthInches: project.dimensions?.lengthInches || 144,
          heightInches: project.dimensions?.heightInches || 108,
          theme: project.materials?.cabinetFinish?.id || "warm_wood",
          materialsJson: project.materials,
          objectsJson: project.objects || [],
          wallsJson: {
            openings: project.openings || [],
            activeWalls: project.dimensions?.activeWalls,
          },
        }).catch(() => {
          // Silent background fallback if DB is establishing connection
        });
      }

      if (estChanged && currentEstSig !== lastSavedEstimateSignatureRef.current) {
        lastSavedEstimateSignatureRef.current = currentEstSig;

        ProjectApi.saveEstimate(project.id, buildEstimateSavePayload(project)).catch(() => {
          // Silent background fallback if DB is establishing connection
        });
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [project]);

  const pushState = (newObjects: DesignObject[]) => {
    pushHistorySnapshot();
    setProject((prev) => ({
      ...prev,
      objects: newObjects,
      updatedAt: new Date().toISOString(),
    }));
  };

  const snapshotOf = (p: ProjectDesign): ProjectHistorySnapshot => ({
    objects: p.objects,
    openings: p.openings,
    dimensions: p.dimensions,
    materials: p.materials,
  });

  const restoreSnapshot = (snap: ProjectHistorySnapshot) => {
    setProject((p) => ({
      ...p,
      objects: snap.objects,
      openings: snap.openings,
      dimensions: snap.dimensions,
      materials: snap.materials,
      updatedAt: new Date().toISOString(),
    }));
  };

  const undo = (): boolean => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return false;
    const previous = stack[stack.length - 1];
    const current = snapshotOf(projectRef.current);
    commitHistory(stack.slice(0, -1), [current, ...redoStackRef.current.slice(0, 30)]);
    restoreSnapshot(previous);
    return true;
  };

  const redo = (): boolean => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return false;
    const next = stack[0];
    const current = snapshotOf(projectRef.current);
    commitHistory([...undoStackRef.current.slice(-30), current], stack.slice(1));
    restoreSnapshot(next);
    return true;
  };

  const loadProjectFromDb = useCallback(async (projectId: string): Promise<boolean> => {
    if (!projectId) return false;
    // Single-call deduplication guard: if this project is already loading or loaded, return immediately
    if (loadingProjectIdRef.current === projectId || loadedProjectIdRef.current === projectId) {
      return true;
    }
    loadingProjectIdRef.current = projectId;

    // Instant Zero-Latency Hydration (0ms 3D model display)
    // Instantly populate full design objects from local cache so the 3D model renders immediately without waiting for network round-trips
    try {
      const stored = getStoredRecentProjects();
      const match = stored.find((p) => p.id === projectId);
      if (match && match.fullDesign && Array.isArray(match.fullDesign.objects) && match.fullDesign.objects.length > 0) {
        setProject(match.fullDesign);
      } else {
        const saved = localStorage.getItem("rs_kitchen_project");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.id === projectId && Array.isArray(parsed.objects) && parsed.objects.length > 0) {
            setProject(parsed);
          }
        }
      }
    } catch {
      // Background catch
    }

    try {
      const res = await ProjectApi.getProjectById(projectId);
      if (!res?.success || !res.data) {
        // Fallback to locally stored recent project if backend doesn't have it
        const stored = getStoredRecentProjects();
        const match = stored.find((p) => p.id === projectId);
        if (match && match.fullDesign) {
          loadedProjectIdRef.current = match.fullDesign.id;
          isHydratingFromDbRef.current = true;
          lastSavedSignatureRef.current = getRoomDesignSignature(match.fullDesign);
          setProject(match.fullDesign);
          setSelectedObjectId(null);
          setSelectedOpeningId(null);
          return true;
        }
        return false;
      }
      const dbProj = res.data;
      const room = Array.isArray(dbProj.rooms) ? dbProj.rooms[0] : null;
      const dbObjects = Array.isArray(room?.objectsJson) ? room.objectsJson : [];
      const dbEstimate = Array.isArray(dbProj.estimates) ? dbProj.estimates[0] : null;
      const estMeta = dbEstimate?.laborJson && typeof dbEstimate.laborJson === "object" ? dbEstimate.laborJson : {};

      // Guard against race conditions: never wipe out rich in-memory objects with an empty DB room
      const objectsToUse =
        dbObjects.length > 0
          ? dbObjects
          : project?.id === projectId && Array.isArray(project.objects) && project.objects.length > 0
          ? project.objects
          : dbObjects;

      const loadedProject: ProjectDesign = {
        id: dbProj.id,
        name: dbProj.title,
        clientName: dbProj.clientName || "Valued Client",
        clientEmail: dbProj.clientEmail || "",
        clientPhone: dbProj.clientPhone || "",
        roomType: dbProj.roomType || "kitchen",
        status: dbProj.status || "draft",
        revision: room?.version || 1,
        createdAt: dbProj.createdAt,
        updatedAt: dbProj.updatedAt,
        dimensions: {
          widthInches: room?.widthInches || 168,
          lengthInches: room?.lengthInches || 144,
          heightInches: room?.heightInches || 108,
          layoutType: "custom",
          activeWalls: room?.wallsJson?.activeWalls || { north: true, south: true, east: true, west: true },
        },
        materials: room?.materialsJson || DEFAULT_MATERIALS,
        objects: objectsToUse,
        openings: (Array.isArray(room?.wallsJson?.openings) ? room.wallsJson.openings : []).map((op: WallOpening) => {
          const isDoor = op.type !== "window";
          return isDoor ? { ...op, elevation: 0, sillHeightInches: 0 } : op;
        }),
        estimateSettings: estMeta.estimateSettings || (project?.id === projectId ? project.estimateSettings : undefined),
        estimateSnapshots: Array.isArray(estMeta.estimateSnapshots)
          ? estMeta.estimateSnapshots
          : project?.id === projectId
          ? project.estimateSnapshots
          : undefined,
        changeOrders: Array.isArray(estMeta.changeOrders)
          ? estMeta.changeOrders
          : project?.id === projectId
          ? project.changeOrders
          : undefined,
        proposalApproval: estMeta.proposalApproval || (project?.id === projectId ? project.proposalApproval : undefined),
      };

      // Record loaded state and signature so auto-save won't trigger a redundant POST /room or /estimates
      loadedProjectIdRef.current = projectId;
      isHydratingFromDbRef.current = true;
      lastSavedSignatureRef.current = getRoomDesignSignature(loadedProject);
      lastSavedEstimateSignatureRef.current = getEstimateSignature(loadedProject);

      setProject(loadedProject);
      setSelectedObjectId(null);
      setSelectedOpeningId(null);
      return true;
    } catch (err) {
      console.error("Failed to load project from DB:", err);
      // Fallback to locally stored recent project
      const stored = getStoredRecentProjects();
      const match = stored.find((p) => p.id === projectId);
      if (match && match.fullDesign) {
        loadedProjectIdRef.current = match.fullDesign.id;
        isHydratingFromDbRef.current = true;
        lastSavedSignatureRef.current = getRoomDesignSignature(match.fullDesign);
        setProject(match.fullDesign);
        setSelectedObjectId(null);
        setSelectedOpeningId(null);
        return true;
      }
      return false;
    } finally {
      loadingProjectIdRef.current = null;
    }
  }, []);

  /**
   * Replaces the CURRENT project's room with a template (one undo step).
   * Used inside the editor and by the AI: applyTemplate() below creates a new
   * project, which inside the editor silently moved the user's work to a
   * different project than the one in the URL.
   */
  const applyTemplateInPlace = (template: RoomTemplate): string => {
    const stamp = Date.now();
    pushHistorySnapshot();
    setProject((prev) => ({
      ...prev,
      roomType: template.roomType || prev.roomType,
      dimensions: {
        widthInches: template.dimensions.widthInches,
        lengthInches: template.dimensions.lengthInches,
        heightInches: template.dimensions.heightInches,
        layoutType: template.dimensions.layoutType,
        activeWalls: template.dimensions.activeWalls || { north: true, south: true, east: true, west: true },
      },
      objects: template.objects.map((obj, i) => ({ ...obj, id: `template-obj-${stamp}-${i}` })),
      openings: template.openings.map((op, i) => ({ ...op, id: `template-op-${stamp}-${i}` })),
      materials: { ...prev.materials, ...template.materials },
      updatedAt: new Date().toISOString(),
    }));
    setSelectedObjectId(null);
    setSelectedOpeningId(null);
    return projectRef.current.id;
  };

  const applyTemplate = async (template: RoomTemplate, customName?: string): Promise<string> => {
    const finalName = customName || template.name;
    let createdId = `proj-template-${Date.now()}`;

    const templateObjects = template.objects.map((obj, i) => ({
      ...obj,
      id: `template-obj-${Date.now()}-${i}`,
    }));
    const templateOpenings = template.openings.map((op, i) => ({
      ...op,
      id: `template-op-${Date.now()}-${i}`,
    }));
    const templateMaterials = {
      ...project.materials,
      ...template.materials,
    };

    try {
      const res = await ProjectApi.createProject({
        title: finalName,
        clientName: project.clientName || "Valued Client",
        clientEmail: project.clientEmail || undefined,
        roomType: template.roomType?.includes("bath") ? "bathroom" : "kitchen",
        widthInches: template.dimensions.widthInches,
        lengthInches: template.dimensions.lengthInches,
        heightInches: template.dimensions.heightInches,
        objectsJson: templateObjects,
        materialsJson: templateMaterials,
        wallsJson: {
          openings: templateOpenings,
          activeWalls: template.dimensions.activeWalls,
        },
        theme: templateMaterials.cabinetFinish?.id || "warm_wood",
      });
      if (res?.data?.id) {
        createdId = res.data.id;
      }
    } catch (e) {
      console.warn("ProjectApi.createProject fallback:", e);
    }

    const newProject: ProjectDesign = {
      id: createdId,
      name: finalName,
      clientName: project.clientName || "Valued Client",
      clientEmail: project.clientEmail || "",
      roomType: template.roomType || "kitchen",
      revision: 1,
      status: "draft",
      dimensions: {
        widthInches: template.dimensions.widthInches,
        lengthInches: template.dimensions.lengthInches,
        heightInches: template.dimensions.heightInches,
        layoutType: template.dimensions.layoutType,
        activeWalls: template.dimensions.activeWalls,
      },
      objects: templateObjects,
      openings: templateOpenings,
      materials: templateMaterials,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Record signature so auto-save won't duplicate the save
    loadedProjectIdRef.current = createdId;
    isHydratingFromDbRef.current = true;
    lastSavedSignatureRef.current = getRoomDesignSignature(newProject);

    setProject(newProject);
    setSelectedObjectId(null);
    setSelectedOpeningId(null);
    saveProjectToRecent(newProject);

    // Save initial template layout directly to DB exactly once
    ProjectApi.saveRoomDesign(createdId, {
      widthInches: template.dimensions.widthInches,
      lengthInches: template.dimensions.lengthInches,
      heightInches: template.dimensions.heightInches,
      theme: templateMaterials.cabinetFinish?.id || "warm_wood",
      materialsJson: templateMaterials,
      objectsJson: templateObjects,
      wallsJson: {
        openings: templateOpenings,
        activeWalls: template.dimensions.activeWalls,
      },
    }).catch(() => {});

    toast.success(`Loaded "${finalName}" template!`);
    return createdId;
  };

  const createScratchProject = async (config: NewProjectConfig): Promise<string> => {
    // Map floor id to material type for 3D visualizer
    let floorMaterial: any = "hardwood_oak";
    if (config.preferredFloor?.id === "herringbone-parquet") floorMaterial = "herringbone";
    else if (config.preferredFloor?.id === "calacatta-marble") floorMaterial = "marble_calacatta";
    else if (config.preferredFloor?.id === "modern-tile") floorMaterial = "porcelain_tile";
    else if (config.preferredFloor?.id === "slate-charcoal") floorMaterial = "slate_hex";
    else if (config.preferredFloor?.id === "smoked-walnut") floorMaterial = "walnut";

    // Map ceiling id to ceiling design
    let ceilingDesign: any = "smooth_white";
    if (config.preferredCeiling?.id === "coffered-beams") ceilingDesign = "coffered_beams";
    else if (config.preferredCeiling?.id === "acoustic-wood-slats") ceilingDesign = "slat_wood_ceiling";
    else if (config.preferredCeiling?.id === "wood-shiplap") ceilingDesign = "shiplap_wood";
    else if (config.preferredCeiling?.id === "concrete-loft") ceilingDesign = "timber_beams";

    // Map wall id to design
    let wallDesign: any = "paint";
    if (config.preferredWallColor?.id === "subway-tile") wallDesign = "subway_tile";
    else if (config.preferredWallColor?.id === "vertical-slat-wall") wallDesign = "slat_wood";
    else if (config.preferredWallColor?.id === "wainscoting-molding") wallDesign = "shiplap";
    else if (config.preferredWallColor?.id === "linen-stucco") wallDesign = "venetian_plaster";

    const updatedMaterials: MaterialPalette = {
      ...project.materials,
      wallPaint: {
        id: config.preferredWallColor?.id || project.materials.wallPaint.id,
        name: config.preferredWallColor?.name || project.materials.wallPaint.name,
        color: config.preferredWallColor?.color || project.materials.wallPaint.color,
        design: wallDesign,
      },
      flooring: {
        id: config.preferredFloor?.id || project.materials.flooring.id,
        name: config.preferredFloor?.name || project.materials.flooring.name,
        color: config.preferredFloor?.color || project.materials.flooring.color,
        material: floorMaterial,
      },
      ceiling: {
        id: config.preferredCeiling?.id || "smooth_white",
        name: config.preferredCeiling?.name || "Architectural Smooth White",
        color: config.preferredCeiling?.color || "#FAFBFC",
        design: ceilingDesign,
      },
    };

    let createdId = `proj-${Date.now()}`;
    try {
      const res = await ProjectApi.createProject({
        title: config.projectName || "Custom Room Project",
        clientName: project.clientName || "Valued Client",
        clientEmail: project.clientEmail || undefined,
        roomType: config.roomType || "kitchen",
        widthInches: config.dimensions.widthInches,
        lengthInches: config.dimensions.lengthInches,
      });
      if (res?.data?.id) {
        createdId = res.data.id;
      }
    } catch (e) {
      console.warn("ProjectApi.createProject fallback:", e);
    }

    const initialProject: ProjectDesign = {
      id: createdId,
      name: config.projectName || "Custom Room Project",
      clientName: project.clientName || "Valued Client",
      clientEmail: project.clientEmail || "",
      roomType: config.roomType || "kitchen",
      revision: 1,
      status: "draft",
      dimensions: {
        widthInches: config.dimensions.widthInches,
        lengthInches: config.dimensions.lengthInches,
        heightInches: config.dimensions.heightInches,
        layoutType: "custom",
        activeWalls: { north: true, south: true, east: true, west: true },
      },
      objects: [],
      openings: [],
      materials: updatedMaterials,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Record signature so auto-save won't duplicate the save
    loadedProjectIdRef.current = createdId;
    isHydratingFromDbRef.current = true;
    lastSavedSignatureRef.current = getRoomDesignSignature(initialProject);

    setProject(initialProject);
    setSelectedObjectId(null);
    setSelectedOpeningId(null);
    saveProjectToRecent(initialProject);

    // Save initial blank room design in DB exactly once
    ProjectApi.saveRoomDesign(createdId, {
      widthInches: config.dimensions.widthInches,
      lengthInches: config.dimensions.lengthInches,
      heightInches: config.dimensions.heightInches,
      theme: updatedMaterials.cabinetFinish?.id || "warm_wood",
      materialsJson: updatedMaterials,
      objectsJson: [],
      wallsJson: {
        openings: [],
        activeWalls: { north: true, south: true, east: true, west: true },
      },
    }).catch(() => {});

    toast.success(`Project "${config.projectName}" initialized with 4 boundary walls & finishes!`);
    return createdId;
  };

  const loadRecentProject = (projId: string) => {
    // 1. Try local storage recent projects first (instant response)
    const stored = getStoredRecentProjects();
    const match = stored.find((p) => p.id === projId);
    if (match && match.fullDesign) {
      loadedProjectIdRef.current = match.fullDesign.id;
      isHydratingFromDbRef.current = true;
      lastSavedSignatureRef.current = getRoomDesignSignature(match.fullDesign);
      setProject(match.fullDesign);
      setSelectedObjectId(null);
      setSelectedOpeningId(null);
      return;
    }

    // 2. Fetch from DB
    if (projId && projId !== "proj-blank") {
      loadProjectFromDb(projId);
      return;
    }
  };

  const updateProjectName = (newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setProject((prev) => {
      const updated = {
        ...prev,
        name: trimmed,
        updatedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem("rs_kitchen_project", JSON.stringify(updated));
        if (updated.id && updated.id !== "proj-1287" && updated.id !== "proj-blank") {
          saveProjectToRecent(updated);
        }
      } catch (e) {
        // Ignored
      }
      return updated;
    });

    if (
      project?.id &&
      project.id !== "proj-1287" &&
      project.id !== "proj-blank" &&
      !project.id.startsWith("proj-1287")
    ) {
      ProjectApi.updateProject(project.id, { title: trimmed }).catch(() => {});
    }
    toast.success(`Project renamed to "${trimmed}"`);
  };

  const saveCurrentProject = async () => {
    try {
      localStorage.setItem("rs_kitchen_project", JSON.stringify(project));
      if (project?.id && project.id !== "proj-1287" && project.id !== "proj-blank") {
        saveProjectToRecent(project);
      }
      if (
        project?.id &&
        project.id !== "proj-1287" &&
        project.id !== "proj-blank" &&
        !project.id.startsWith("proj-1287")
      ) {
        await ProjectApi.saveRoomDesign(project.id, {
          widthInches: project.dimensions?.widthInches || 168,
          lengthInches: project.dimensions?.lengthInches || 144,
          heightInches: project.dimensions?.heightInches || 108,
          theme: project.materials?.cabinetFinish?.id || "warm_wood",
          materialsJson: project.materials,
          objectsJson: project.objects || [],
          wallsJson: {
            openings: project.openings || [],
            activeWalls: project.dimensions?.activeWalls,
          },
        });
        await ProjectApi.saveEstimate(project.id, buildEstimateSavePayload(project));
      }
      toast.success("Project saved successfully");
    } catch {
      toast.error("Failed to save project");
    }
  };

  const clearRoom = () => {
    pushHistorySnapshot();
    setProject((prev) => ({
      ...prev,
      dimensions: {
        ...prev.dimensions,
        layoutType: "empty",
        activeWalls: { north: false, south: false, east: false, west: false },
      },
      objects: [],
      openings: [],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedObjectId(null);
    setSelectedOpeningId(null);
    toast.info("Cleared room to blank slate.");
  };

  const applyLayout = (
    layoutType: "single" | "galley" | "l_shape" | "u_shape" | "island" | "empty"
  ) => {
    pushHistorySnapshot();
    if (layoutType === "single") {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: "single",
          activeWalls: { north: true, south: false, east: false, west: false },
        },
        objects: [
          {
            id: `base-sink-${Date.now()}`,
            catalogId: "base-sink-36",
            name: "Double Bowl Undermount Sink 36\"",
            category: "base_cabinet",
            position: { x: 30, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 680,
            laborHours: 2,
          },
          {
            id: `base-cook-${Date.now()}`,
            catalogId: "base-standard-36",
            name: "Induction Cooktop Base 36\"",
            category: "base_cabinet",
            position: { x: 70, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
          {
            id: `base-ref-${Date.now()}`,
            catalogId: "appliance-fridge-36",
            name: "French Door Refrigerator 36\"",
            category: "appliance",
            position: { x: 110, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 70, depth: 30 },
            doorStyle: "shaker",
            unitPrice: 2200,
            laborHours: 2,
          },
        ],
      }));
      toast.success("Applied Single Wall kitchen layout");
    } else if (layoutType === "galley") {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: "galley",
          activeWalls: { north: true, south: true, east: false, west: false },
        },
        objects: [
          {
            id: `base-sink-${Date.now()}`,
            catalogId: "base-sink-36",
            name: "Double Bowl Undermount Sink 36\"",
            category: "base_cabinet",
            position: { x: 48, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 680,
            laborHours: 2,
          },
          {
            id: `base-cook-${Date.now()}`,
            catalogId: "base-standard-36",
            name: "Induction Cooktop Base 36\"",
            category: "base_cabinet",
            position: { x: 48, y: 0, z: Math.max(0, prev.dimensions.lengthInches - 24) },
            rotation: 180,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
        ],
      }));
      toast.success("Applied Galley dual-wall kitchen layout");
    } else if (layoutType === "l_shape") {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: "l_shape",
          activeWalls: { north: true, south: false, east: false, west: true },
        },
        objects: [
          {
            id: `base-corner-${Date.now()}`,
            catalogId: "base-corner-36",
            name: "Corner Base 36\"",
            category: "base_cabinet",
            position: { x: 0, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 36 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
          {
            id: `base-sink-${Date.now()}`,
            catalogId: "base-sink-36",
            name: "Double Bowl Undermount Sink 36\"",
            category: "base_cabinet",
            position: { x: 36, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 680,
            laborHours: 2,
          },
          {
            id: `base-cook-${Date.now()}`,
            catalogId: "base-standard-36",
            name: "Cooktop Base 36\"",
            category: "base_cabinet",
            position: { x: 0, y: 0, z: 36 },
            rotation: 90,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
        ],
      }));
      toast.success("Applied L-Shape kitchen layout");
    } else if (layoutType === "u_shape") {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: "u_shape",
          activeWalls: { north: true, south: true, east: false, west: true },
        },
        objects: [
          {
            id: `base-corner-nw-${Date.now()}`,
            catalogId: "base-corner-36",
            name: "Corner Base NW 36\"",
            category: "base_cabinet",
            position: { x: 0, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 36 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
          {
            id: `base-sink-${Date.now()}`,
            catalogId: "base-sink-36",
            name: "Double Bowl Undermount Sink 36\"",
            category: "base_cabinet",
            position: { x: 42, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 680,
            laborHours: 2,
          },
          {
            id: `base-cook-${Date.now()}`,
            catalogId: "base-standard-36",
            name: "Cooktop Base 36\"",
            category: "base_cabinet",
            position: { x: 0, y: 0, z: 42 },
            rotation: 90,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
        ],
      }));
      toast.success("Applied U-Shape 3-wall kitchen layout");
    } else if (layoutType === "island") {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: "island",
          activeWalls: { north: true, south: true, east: true, west: true },
        },
        objects: [
          {
            id: `base-sink-${Date.now()}`,
            catalogId: "base-sink-36",
            name: "Double Bowl Undermount Sink 36\"",
            category: "base_cabinet",
            position: { x: 36, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 680,
            laborHours: 2,
          },
          {
            id: `base-cook-${Date.now()}`,
            catalogId: "base-standard-36",
            name: "Induction Cooktop Base 36\"",
            category: "base_cabinet",
            position: { x: 80, y: 0, z: 0 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 24 },
            doorStyle: "shaker",
            unitPrice: 580,
            laborHours: 2,
          },
          {
            id: `island-${Date.now()}`,
            catalogId: "island-unit-72",
            name: "Center Kitchen Island with Seating",
            category: "island_cabinet",
            position: { x: 48, y: 0, z: 48 },
            rotation: 0,
            dimensions: { width: 36, height: 34.5, depth: 72 },
            doorStyle: "shaker",
            unitPrice: 1650,
            laborHours: 4,
          },
        ],
      }));
      toast.success("Applied Kitchen Island layout");
    } else if (layoutType === "empty") {
      setProject((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: "custom",
          activeWalls: { north: true, south: true, east: true, west: true },
        },
      }));
      toast.success("Enclosed room with 4 perimeter walls");
    }
  };

  const toggleWall = (wall: "north" | "south" | "east" | "west") => {
    pushHistorySnapshot();
    setProject((prev) => {
      const current = prev.dimensions.activeWalls || {
        north: false,
        south: false,
        east: false,
        west: false,
      };
      const nextState = !Boolean(current[wall]);
      const updatedActive = {
        north: Boolean(current.north),
        south: Boolean(current.south),
        east: Boolean(current.east),
        west: Boolean(current.west),
        [wall]: nextState,
      };
      const hasAny = Object.values(updatedActive).some(Boolean);
      const wallName = wall.charAt(0).toUpperCase() + wall.slice(1);

      toast.success(
        nextState
          ? `Added ${wallName} Wall`
          : `Removed ${wallName} Wall`,
        { id: `wall-toggle-${wall}` }
      );

      return {
        ...prev,
        dimensions: {
          ...prev.dimensions,
          layoutType: hasAny ? "custom" : "empty",
          activeWalls: updatedActive,
        },
      };
    });
  };

  const toggleSolidWall = () => {
    toggleWall("north");
  };

  const setAllWalls = (allActive: boolean) => {
    pushHistorySnapshot();
    toast.success(
      allActive
        ? "Enclosed room with all 4 perimeter walls"
        : "Cleared perimeter walls",
      { id: "all-walls-status-toast" }
    );
    setProject((prev) => ({
      ...prev,
      dimensions: {
        ...prev.dimensions,
        layoutType: allActive ? "custom" : "empty",
        activeWalls: {
          north: allActive,
          south: allActive,
          east: allActive,
          west: allActive,
        },
      },
    }));
  };

  const addIslandWall = () => {
    addObject({
      id: `island-wall-${Date.now()}`,
      name: "Island Partition Wall 60\"",
      category: "pillar",
      renderType: "pillar",
      price: 280,
      laborHours: 2.0,
      sku: "IW-60",
      description: "Architectural island partition wall",
      iconName: "square",
      defaultDimensions: { width: 60, height: 40, depth: 4.5 },
    });
  };

  const clampObjectToRoom = (obj: DesignObject, dims: RoomDimensions): DesignObject => {
    const hasAnyWall = dims.activeWalls ? Object.values(dims.activeWalls).some(Boolean) : false;
    if (hasAnyWall && isChimneyItem(obj)) {
      const snapped = snapChimneyToWallOrRange(
        obj,
        obj.position.x,
        obj.position.z,
        dims.widthInches,
        dims.lengthInches,
        project.objects,
        false,
        dims.activeWalls
      );
      return {
        ...obj,
        rotation: snapped.rotation,
        position: {
          ...obj.position,
          x: snapped.x,
          y: snapped.y,
          z: snapped.z,
        },
      };
    }
    if (hasAnyWall && isWallCabinetItem(obj)) {
      // The item's rotation already says which wall it hangs on. Without this
      // hint a cabinet in a corner (equally close to two walls) was re-snapped
      // to the north wall, e.g. the first cabinet of "fill the east wall".
      const rot = (((obj.rotation || 0) % 360) + 360) % 360;
      const wallFromRotation =
        rot === 0 ? "north" : rot === 180 ? "south" : rot === 90 ? "west" : rot === 270 ? "east" : undefined;
      const snapped = snapWallCabinetToWall(
        obj,
        obj.position.x,
        obj.position.z,
        dims.widthInches,
        dims.lengthInches,
        project.objects,
        dims.activeWalls,
        wallFromRotation as "north" | "south" | "east" | "west" | undefined
      );
      return {
        ...obj,
        rotation: snapped.rotation,
        position: {
          ...obj.position,
          x: snapped.x,
          y: snapped.y,
          z: snapped.z,
        },
      };
    }
    const isRot = obj.rotation === 90 || obj.rotation === 270;
    const w = isRot ? obj.dimensions.depth : obj.dimensions.width;
    const d = isRot ? obj.dimensions.width : obj.dimensions.depth;
    const roomH = dims.heightInches || 108;

    const maxW = Math.max(0, dims.widthInches - w);
    const maxD = Math.max(0, dims.lengthInches - d);
    const maxY = Math.max(0, roomH - obj.dimensions.height);

    const posX = Math.max(0, Math.min(maxW, obj.position.x));
    const posZ = Math.max(0, Math.min(maxD, obj.position.z));
    const posY =
      typeof obj.position.y === "number"
        ? Math.max(0, Math.min(maxY, obj.position.y))
        : obj.position.y;

    if (posX === obj.position.x && posZ === obj.position.z && posY === obj.position.y) {
      return obj;
    }
    return {
      ...obj,
      position: {
        ...obj.position,
        x: posX,
        y: posY,
        z: posZ,
      },
    };
  };

  const addObject = (
    item: CatalogItem,
    options?: { wall?: "north" | "south" | "east" | "west"; x?: number; y?: number; z?: number; rotation?: number; name?: string; generatedAssetId?: string }
  ) => {
    const project = projectRef.current;
    const isSinkItem = item.category === "sink_faucet" || item.id.includes("sink") || item.name.toLowerCase().includes("sink");
    const itemW = item.defaultDimensions.width;
    const itemH = isSinkItem && item.defaultDimensions.height < 25 ? 34.5 : item.defaultDimensions.height;
    const itemD = isSinkItem && item.defaultDimensions.depth < 22 ? 24 : item.defaultDimensions.depth;

    const maxRoomX = Math.max(0, project.dimensions.widthInches - itemW);
    const maxRoomZ = Math.max(0, project.dimensions.lengthInches - itemD);

    const defaultCenterX = Math.max(0, Math.min(maxRoomX, Math.round(project.dimensions.widthInches / 2 - itemW / 2)));
    const defaultCenterZ = Math.max(0, Math.min(maxRoomZ, Math.round(project.dimensions.lengthInches / 2 - itemD / 2)));

    const hasAnyActiveWall = project.dimensions.activeWalls
      ? Object.values(project.dimensions.activeWalls).some(Boolean)
      : false;

    const explicitPosition =
      options &&
      typeof options.x === "number" &&
      typeof options.y === "number" &&
      typeof options.z === "number"
        ? { x: options.x, y: options.y, z: options.z }
        : undefined;
    let posX = explicitPosition?.x ?? defaultCenterX;
    let posZ = explicitPosition?.z ?? defaultCenterZ;
    let posY = explicitPosition?.y ?? 0;
    let rotation = options?.rotation ?? 0;

    const itemDimensions = { width: itemW, height: itemH, depth: itemD };

    const tempCandidate = {
      catalogId: item.id,
      name: item.name,
      category: item.category,
      subcategory: (item as any).subcategory,
      renderType: (item as any).renderType,
      artStyle: (item as any).artStyle,
      decorStyle: (item as any).decorStyle,
      dimensions: itemDimensions,
      rotation: 0,
    };

    if (explicitPosition) {
      // Caller-provided coordinates take precedence over automatic snapping.
    } else if (isChimneyItem(tempCandidate)) {
      // -------------------------------------------------------------
      // RANGE HOODS & CHIMNEYS: SNAP ABOVE RANGE/COOKTOP OR TO PERIMETER WALL AT 66"
      // -------------------------------------------------------------
      const snapped = snapChimneyToWallOrRange(
        tempCandidate,
        options?.x ?? defaultCenterX,
        options?.z ?? defaultCenterZ,
        project.dimensions.widthInches,
        project.dimensions.lengthInches,
        project.objects,
        options?.x === undefined,
        project.dimensions.activeWalls
      );
      posX = snapped.x;
      posZ = snapped.z;
      rotation = options?.rotation !== undefined ? options.rotation : snapped.rotation;
      posY = 66;
    } else if (isWallCabinetItem(tempCandidate)) {
      // -------------------------------------------------------------
      // WALL CABINETS: STRICTLY SET TO PERIMETER WALLS & AUTO HEIGHT!
      // -------------------------------------------------------------
      if (options?.wall) {
        const rawW = String(options.wall).toLowerCase();
        const wall = (rawW.includes("left") || rawW === "west") ? "west"
          : (rawW.includes("right") || rawW === "east") ? "east"
          : (rawW.includes("bottom") || rawW.includes("back") || rawW === "south") ? "south"
          : "north";
        posY = 54;
        if (wall === "north") {
          rotation = 0;
          posZ = 0;
          const northCabs = project.objects.filter((o) => isWallCabinetItem(o) && o.position.z <= 6);
          if (northCabs.length > 0) {
            const maxRight = Math.max(...northCabs.map((o) => o.position.x + o.dimensions.width));
            posX = maxRight + 2 <= maxRoomX ? maxRight + 2 : 4;
          } else {
            posX = 12;
          }
        } else if (wall === "south") {
          rotation = 180;
          posZ = Math.max(0, project.dimensions.lengthInches - itemD);
          const southCabs = project.objects.filter((o) => isWallCabinetItem(o) && o.position.z >= project.dimensions.lengthInches - itemD - 6);
          if (southCabs.length > 0) {
            const maxRight = Math.max(...southCabs.map((o) => o.position.x + o.dimensions.width));
            posX = maxRight + 2 <= maxRoomX ? maxRight + 2 : 4;
          } else {
            posX = 12;
          }
        } else if (wall === "west") {
          rotation = 90;
          posX = 0;
          const westCabs = project.objects.filter((o) => isWallCabinetItem(o) && o.position.x <= 6);
          if (westCabs.length > 0) {
            const maxDown = Math.max(...westCabs.map((o) => o.position.z + (o.rotation === 90 || o.rotation === 270 ? o.dimensions.width : o.dimensions.depth)));
            posZ = maxDown + 2 <= maxRoomZ ? maxDown + 2 : 4;
          } else {
            posZ = 12;
          }
        } else if (wall === "east") {
          rotation = 270;
          posX = Math.max(0, project.dimensions.widthInches - itemD);
          const eastCabs = project.objects.filter((o) => isWallCabinetItem(o) && o.position.x >= project.dimensions.widthInches - itemD - 6);
          if (eastCabs.length > 0) {
            const maxDown = Math.max(...eastCabs.map((o) => o.position.z + (o.rotation === 90 || o.rotation === 270 ? o.dimensions.width : o.dimensions.depth)));
            posZ = maxDown + 2 <= maxRoomZ ? maxDown + 2 : 4;
          } else {
            posZ = 12;
          }
        }
      } else {
        const snapped = snapWallCabinetToWall(
          tempCandidate,
          options?.x ?? defaultCenterX,
          options?.z ?? defaultCenterZ,
          project.dimensions.widthInches,
          project.dimensions.lengthInches,
          project.objects,
          project.dimensions.activeWalls
        );
        posX = snapped.x;
        posZ = snapped.z;
        rotation = snapped.rotation;
        posY = snapped.y;
      }
    } else if (isWallDecorItem(tempCandidate)) {
      // -------------------------------------------------------------
      // WALL DECORATION & ACCESSORIES: MUST BE SET IN THE WALL!
      // -------------------------------------------------------------
      const activeWalls = project.dimensions.activeWalls;
      const isNorthActive = activeWalls ? Boolean(activeWalls.north) : true;
      const isWestActive = activeWalls ? Boolean(activeWalls.west) : true;
      const isEastActive = activeWalls ? Boolean(activeWalls.east) : false;
      const isSouthActive = activeWalls ? Boolean(activeWalls.south) : false;

      let targetWall: "north" | "west" | "east" | "south" = "north";
      if (options?.wall) {
        targetWall = options.wall;
      } else if (isNorthActive) {
        targetWall = "north";
      } else if (isWestActive) {
        targetWall = "west";
      } else if (isEastActive) {
        targetWall = "east";
      } else if (isSouthActive) {
        targetWall = "south";
      }

      posY = typeof options?.y === "number" ? options.y : 50; // Standard eye-level mounting elevation

      // Never stack wall pieces on top of each other: find the slot nearest the
      // wall center that is clear of other art/mirrors/shelves/cabinets/appliances
      // (6" apart) and of windows and doors.
      const slot = findWallSlot({
        item: { name: item.name, dimensions: itemDimensions },
        wall: targetWall,
        room: project.dimensions,
        objects: project.objects as any,
        openings: (project.openings || []) as any,
        elevation: posY,
        gap: 6,
      });
      if (slot.ok) {
        posX = slot.x!;
        posZ = slot.z!;
        rotation = slot.rotation!;
      } else {
        // Wall is full at this height: keep the wall's orientation, centered.
        rotation = targetWall === "north" ? 0 : targetWall === "south" ? 180 : targetWall === "west" ? 90 : 270;
        if (targetWall === "north" || targetWall === "south") {
          posZ = targetWall === "north" ? 0 : maxRoomZ;
          posX = Math.max(0, Math.round(project.dimensions.widthInches / 2 - itemW / 2));
        } else {
          posX = targetWall === "west" ? 0 : Math.max(0, project.dimensions.widthInches - itemD);
          posZ = Math.max(0, Math.round(project.dimensions.lengthInches / 2 - itemW / 2));
        }
        console.warn("[addObject] " + (slot.reason || "No free wall slot"));
      }
    } else if (isFloorItem(tempCandidate)) {
      posY = 0;
      if (options?.wall) {
        const rawW = String(options.wall).toLowerCase();
        const wall = (rawW.includes("left") || rawW === "west") ? "west"
          : (rawW.includes("right") || rawW === "east") ? "east"
          : (rawW.includes("bottom") || rawW.includes("back") || rawW === "south") ? "south"
          : "north";
        if (wall === "north") {
          rotation = 0;
          posZ = 0;
          const northItems = project.objects.filter((o) => isFloorItem(o) && o.position.z <= 6);
          if (northItems.length > 0) {
            const maxRight = Math.max(...northItems.map((o) => o.position.x + o.dimensions.width));
            posX = maxRight + 2 <= maxRoomX ? maxRight + 2 : 4;
          } else {
            posX = 12;
          }
        } else if (wall === "south") {
          rotation = 180;
          posZ = Math.max(0, project.dimensions.lengthInches - itemD);
          const southItems = project.objects.filter((o) => isFloorItem(o) && o.position.z >= project.dimensions.lengthInches - itemD - 6);
          if (southItems.length > 0) {
            const maxRight = Math.max(...southItems.map((o) => o.position.x + o.dimensions.width));
            posX = maxRight + 2 <= maxRoomX ? maxRight + 2 : 4;
          } else {
            posX = 12;
          }
        } else if (wall === "west") {
          rotation = 90;
          posX = 0;
          const westItems = project.objects.filter((o) => isFloorItem(o) && o.position.x <= 6);
          if (westItems.length > 0) {
            const maxDown = Math.max(...westItems.map((o) => o.position.z + (o.rotation === 90 || o.rotation === 270 ? o.dimensions.width : o.dimensions.depth)));
            posZ = maxDown + 2 <= maxRoomZ ? maxDown + 2 : 4;
          } else {
            posZ = 12;
          }
        } else if (wall === "east") {
          rotation = 270;
          posX = Math.max(0, project.dimensions.widthInches - itemD);
          const eastItems = project.objects.filter((o) => isFloorItem(o) && o.position.x >= project.dimensions.widthInches - itemD - 6);
          if (eastItems.length > 0) {
            const maxDown = Math.max(...eastItems.map((o) => o.position.z + (o.rotation === 90 || o.rotation === 270 ? o.dimensions.width : o.dimensions.depth)));
            posZ = maxDown + 2 <= maxRoomZ ? maxDown + 2 : 4;
          } else {
            posZ = 12;
          }
        }
      } else {
        const isFurnitureItem =
          tempCandidate.category === "furniture" ||
          (tempCandidate.category !== "decor" &&
            (tempCandidate.catalogId.includes("table") || tempCandidate.catalogId.includes("chair") || tempCandidate.catalogId.includes("set")));
        const spacing = isFurnitureItem ? 20 : 4;

        // Check collision with room boundaries or any existing floor object
        const checkCollision = (cx: number, cz: number) => {
          if (cx < 0 || cx > maxRoomX || cz < 0 || cz > maxRoomZ) {
            return true; // Outside room boundaries = invalid collision
          }
          return project.objects.some((o) => {
            if (!isFloorItem(o)) return false;
            const oW = o.rotation === 90 || o.rotation === 270 ? o.dimensions.depth : o.dimensions.width;
            const oD = o.rotation === 90 || o.rotation === 270 ? o.dimensions.width : o.dimensions.depth;
            return (
              cx + itemW > o.position.x &&
              cx < o.position.x + oW &&
              cz + itemD > o.position.z &&
              cz < o.position.z + oD
            );
          });
        };

        // 1. If default center position is free, place there
        if (!checkCollision(posX, posZ)) {
          // posX and posZ already set to center
        } else {
          let foundSpot: { x: number; z: number } | null = null;

          const floorObjects = project.objects.filter((o) => isFloorItem(o));
          const sortedByX = [...floorObjects].sort((a, b) => a.position.x - b.position.x);

          // A. First try to the right of each existing item along z = defaultCenterZ
          for (const o of sortedByX) {
            const oW = o.rotation === 90 || o.rotation === 270 ? o.dimensions.depth : o.dimensions.width;
            const testX = o.position.x + oW + spacing;
            if (!checkCollision(testX, posZ)) {
              foundSpot = { x: testX, z: posZ };
              break;
            }
          }

          // B. If space ran out to the right, try to the left of each existing item along z = defaultCenterZ
          if (!foundSpot) {
            for (let i = sortedByX.length - 1; i >= 0; i--) {
              const o = sortedByX[i];
              const testX = o.position.x - itemW - spacing;
              if (!checkCollision(testX, posZ)) {
                foundSpot = { x: testX, z: posZ };
                break;
              }
            }
          }

          // C. If that row has no room left in either direction, place somewhere else in the room (different Z rows)
          if (!foundSpot) {
            const zOffsets = [28, -28, 36, -36, 48, -48, 60, -60, 72, -72, 84, -84, 96, -96, 12, -12, 108, -108];
            for (const dz of zOffsets) {
              const testZ = posZ + dz;
              if (hasAnyActiveWall && (testZ < 0 || testZ > maxRoomZ)) continue;

              // Try center of this row
              if (!checkCollision(defaultCenterX, testZ)) {
                foundSpot = { x: defaultCenterX, z: testZ };
                break;
              }

              // Try adjacent to existing objects in this row
              for (const o of sortedByX) {
                const oW = o.rotation === 90 || o.rotation === 270 ? o.dimensions.depth : o.dimensions.width;
                const rightX = o.position.x + oW + spacing;
                if (!checkCollision(rightX, testZ)) {
                  foundSpot = { x: rightX, z: testZ };
                  break;
                }
                const leftX = o.position.x - itemW - spacing;
                if (!checkCollision(leftX, testZ)) {
                  foundSpot = { x: leftX, z: testZ };
                  break;
                }
              }
              if (foundSpot) break;
            }
          }

          // D. Comprehensive grid search across the interior room floor (4" steps)
          if (!foundSpot) {
            const step = 4;
            for (let cz = 0; cz <= maxRoomZ; cz += step) {
              for (let cx = 0; cx <= maxRoomX; cx += step) {
                if (!checkCollision(cx, cz)) {
                  foundSpot = { x: cx, z: cz };
                  break;
                }
              }
              if (foundSpot) break;
            }
          }

          if (foundSpot) {
            posX = foundSpot.x;
            posZ = foundSpot.z;
          } else {
            posX = defaultCenterX;
            posZ = defaultCenterZ;
            posY = 0;
            toast.warning(`No free floor space for ${item.name}: it was placed at the room centre on top of other items. Move or remove something to make room.`);
          }
        }
      }
    } else {
      // Countertop decor, accessories, or wall items calculate elevation
      posY = calculateStackedElevation(tempCandidate, posX, posZ, project.objects);
    }

    // Strictly constrain newly placed item inside room boundaries
    const rotIs90Or270 = rotation === 90 || rotation === 270;
    const effItemW = rotIs90Or270 ? itemD : itemW;
    const effItemD = rotIs90Or270 ? itemW : itemD;
    posX = Math.max(0, Math.min(Math.max(0, project.dimensions.widthInches - effItemW), posX));
    posZ = Math.max(0, Math.min(Math.max(0, project.dimensions.lengthInches - effItemD), posZ));

    if (
      item.subcategory === "dining_set" ||
      item.id.includes("dining-set") ||
      item.name.toLowerCase().includes("dining set") ||
      item.name.toLowerCase().includes("bistro set")
    ) {
      const cid = item.id.toLowerCase();
      const isRound = cid.includes("round");
      const isOval = cid.includes("oval");
      const isBistro = cid.includes("bistro");
      const isCounter = cid.includes("counter");

      let tableCatId = "dining-table-rect-72";
      let tableName = 'Dining Table 72" × 36"';
      let tableW = 72;
      let tableD = 36;
      let tableH = 30;

      if (isRound) {
        tableCatId = "dining-table-round-48";
        tableName = 'American Shaker Round Dining Table 48"';
        tableW = 48;
        tableD = 48;
      } else if (isOval) {
        tableCatId = "dining-table-oval-72";
        tableName = 'American Mid-Century Oval Dining Table 72" × 40"';
        tableW = 72;
        tableD = 40;
      } else if (isBistro) {
        tableCatId = "dining-table-bistro-36";
        tableName = 'American Breakfast Nook Bistro Table 36" × 36"';
        tableW = 36;
        tableD = 36;
      } else if (isCounter) {
        tableCatId = "island-prep-table";
        tableName = 'American Gathering Island Table 60" × 30"';
        tableW = 60;
        tableD = 30;
        tableH = 36;
      }

      const tableObj: DesignObject = {
        id: `obj-${Date.now()}-tbl`,
        catalogId: tableCatId,
        name: tableName,
        category: "furniture",
        subcategory: "table",
        position: { x: posX, y: 0, z: posZ },
        rotation: 0,
        dimensions: { width: tableW, height: tableH, depth: tableD },
        finishColor: (item as any).finishColor,
        secondaryColor: (item as any).secondaryColor,
        unitPrice: item.price,
      };

      const chairs: DesignObject[] = [];
      const chairW = 18;
      const chairD = 18;
      const chairH = 32;
      const chairCatId = isCounter ? "stool-bar-walnut" : "dining-chair-modern";
      const chairName = isCounter ? "American Swivel Bar Stool" : "American Dining Chair";
      const chairPositions = getDiningChairPositions(tableObj, {
        width: chairW,
        depth: chairD,
      });
      chairPositions.forEach((position, index) => {
        chairs.push({
          id: `obj-${Date.now()}-chr-${index}`,
          catalogId: chairCatId,
          name: `${chairName} ${index + 1}`,
          category: "furniture",
          subcategory: "chair",
          position: { x: position.x, y: position.y, z: position.z },
          rotation: position.rotation,
          dimensions: { width: chairW, height: chairH, depth: chairD },
          finishColor: (item as any).finishColor,
        });
      });

      pushState([...project.objects, tableObj, ...chairs]);
      setSelectedObjectId(tableObj.id);
      toast.success(`Added ${item.name}! Chairs are independent and can be moved or rearranged freely.`);
      return;
    }

    // Auto-orient standalone chair/stool to face towards nearest table or island if not explicitly set
    if (
      options?.rotation === undefined &&
      (item.subcategory === "chair" ||
        (item as any).subcategory === "stool" ||
        item.id.includes("chair") ||
        item.id.includes("stool"))
    ) {
      const tables = project.objects.filter(
        (o) =>
          o.category !== "decor" &&
          (o.subcategory === "table" ||
            o.catalogId.includes("table") ||
            o.catalogId.includes("island") ||
            o.id.includes("tbl"))
      );
      if (tables.length > 0) {
        const chairCenterX = posX + itemW / 2;
        const chairCenterZ = posZ + itemD / 2;
        let closestTbl = tables[0];
        let minDistSq = Infinity;
        for (const tbl of tables) {
          const tblW = tbl.dimensions?.width ?? 48;
          const tblD = tbl.dimensions?.depth ?? 36;
          const tblCenterX = tbl.position.x + tblW / 2;
          const tblCenterZ = tbl.position.z + tblD / 2;
          const distSq = (tblCenterX - chairCenterX) ** 2 + (tblCenterZ - chairCenterZ) ** 2;
          if (distSq < minDistSq) {
            minDistSq = distSq;
            closestTbl = tbl;
          }
        }
        if (minDistSq < 14400) {
          const tblW = closestTbl.dimensions?.width ?? 48;
          const tblD = closestTbl.dimensions?.depth ?? 36;
          const tblCenterX = closestTbl.position.x + tblW / 2;
          const tblCenterZ = closestTbl.position.z + tblD / 2;
          const dx = tblCenterX - chairCenterX;
          const dz = tblCenterZ - chairCenterZ;
          if (Math.abs(dz) >= Math.abs(dx)) {
            rotation = dz > 0 ? 0 : 180;
          } else {
            rotation = dx > 0 ? 90 : 270;
          }
        }
      }
    }

    // Allot clean, sequential architectural name so user & AI assistant can distinctly reference and remember it
    const baseName = options?.name || item.name;
    const sameItems = project.objects.filter(
      (o) => o.catalogId === item.id || o.name.startsWith(baseName)
    );
    const allottedName = sameItems.length > 0 ? `${baseName} #${sameItems.length + 1}` : baseName;

    const newObj: DesignObject = {
      id: `obj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      catalogId: item.id,
      name: allottedName,
      category: item.category,
      subcategory: (item as any).subcategory,
      renderType: (item as any).renderType,
      artStyle: (item as any).artStyle,
      decorStyle: (item as any).decorStyle,
      position: {
        x: posX,
        y: Math.max(0, posY),
        z: posZ,
      },
      rotation: rotation,
      dimensions: itemDimensions,
      doorStyle:
        (item as any).doorStyle ||
        (item.id.includes("glass") || item.name.toLowerCase().includes("glass")
          ? "glass_inset"
          : item.id.includes("fluted") || item.name.toLowerCase().includes("fluted")
          ? "fluted"
          : item.id.includes("open") || item.name.toLowerCase().includes("open")
          ? "open_shelf"
          : item.category === "pillar"
          ? undefined
          : "shaker"),
      unitPrice: item.price,
      laborHours: item.laborHours,
      applianceStyle: (item as any).applianceStyle,
      hasWaterDispenser: item.hasWaterDispenser,
      waterDispenserRequested: item.waterDispenserRequested,
      applianceFinish: item.applianceFinish,
      finishColor: (item as any).finishColor,
      secondaryColor: (item as any).secondaryColor,
      ...((item as any).hardwareFinish ? { hardwareFinish: (item as any).hardwareFinish } : {}),
      ...(options?.generatedAssetId ? { generatedAssetId: options.generatedAssetId } : {}),
    };

    const clampedNewObj = clampObjectToRoom(newObj, project.dimensions);
    pushState([...project.objects, clampedNewObj]);
    setSelectedObjectId(clampedNewObj.id);
  };

  const addMultipleObjects = (objs: DesignObject[]) => {
    if (objs.length === 0) return;
    pushHistorySnapshot();
    setProject((prev) => {
      // Ensure all objects have unique allotted human-readable names
      const namedObjs = objs.map((obj, idx) => {
        const named = !obj.name
          ? {
              ...obj,
              name:
                CATALOG_ITEMS.find((c) => c.id === obj.catalogId)?.name ||
                `Item #${idx + 1}`,
            }
          : obj;
        return clampObjectToRoom(named, prev.dimensions);
      });
      return {
        ...prev,
        objects: [...prev.objects, ...namedObjs],
        updatedAt: new Date().toISOString(),
      };
    });
    if (objs.length > 0) {
      setSelectedObjectId(objs[0].id);
    }
  };

  const addDesignObject = (obj: DesignObject) => {
    const project = projectRef.current;
    const clamped = clampObjectToRoom(obj, project.dimensions);
    const otherObjects = project.objects.filter((o) => o.id !== clamped.id);
    const stackedY = calculateStackedElevation(
      { ...clamped, position: { ...clamped.position, y: undefined } },
      clamped.position.x,
      clamped.position.z,
      otherObjects,
      { defaultY: clamped.position.y }
    );
    const finalObj: DesignObject = {
      ...clamped,
      position: {
        ...clamped.position,
        y: stackedY,
      },
    };
    pushState([...project.objects, finalObj]);
    setSelectedObjectId(finalObj.id);
  };

  const updateObject = (
    updatedOrId: DesignObject | string,
    partialUpdates?: Partial<DesignObject>
  ) => {
    pushHistorySnapshot();
    setProject((prev) => {
      if (typeof updatedOrId === "string") {
        return {
          ...prev,
          objects: prev.objects.map((o) =>
            o.id === updatedOrId
              ? clampObjectToRoom({ ...o, ...partialUpdates }, prev.dimensions)
              : o
          ),
          updatedAt: new Date().toISOString(),
        };
      } else {
        return {
          ...prev,
          objects: prev.objects.map((o) =>
            o.id === updatedOrId.id
              ? clampObjectToRoom(updatedOrId, prev.dimensions)
              : o
          ),
          updatedAt: new Date().toISOString(),
        };
      }
    });
  };

  const deleteObject = (id: string) => {
    pushHistorySnapshot();
    setProject((prev) => ({
      ...prev,
      objects: prev.objects.filter((o) => o.id !== id),
      updatedAt: new Date().toISOString(),
    }));
    if (selectedObjectId === id) setSelectedObjectId(null);
  };

  const addOpening = (opening: WallOpening) => {
    pushHistorySnapshot();
    const isDoor = opening.type !== "window";
    const sanitized: WallOpening = isDoor
      ? { ...opening, elevation: 0, sillHeightInches: 0 }
      : opening;
    setProject((prev) => ({
      ...prev,
      openings: [...prev.openings, sanitized],
      updatedAt: new Date().toISOString(),
    }));
  };

  const updateOpening = (updated: WallOpening) => {
    pushHistorySnapshot();
    const isDoor = updated.type !== "window";
    const sanitized: WallOpening = isDoor
      ? { ...updated, elevation: 0, sillHeightInches: 0 }
      : updated;
    setProject((prev) => ({
      ...prev,
      openings: prev.openings.map((op) => (op.id === sanitized.id ? sanitized : op)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const deleteOpening = (id: string) => {
    pushHistorySnapshot();
    setProject((prev) => ({
      ...prev,
      openings: prev.openings.filter((op) => op.id !== id),
      updatedAt: new Date().toISOString(),
    }));
    if (selectedOpeningId === id) setSelectedOpeningId(null);
  };

  const updateMaterials = (materials: Partial<MaterialPalette>) => {
    pushHistorySnapshot();
    setProject((prev) => ({
      ...prev,
      materials: {
        ...prev.materials,
        ...materials,
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const updateDimensions = (
    dimensions: Partial<RoomDimensions>,
    objectShift?: { dx: number; dz: number }
  ) => {
    pushHistorySnapshot();
    setProject((prev) => {
      const currentHasAnyWall = prev.dimensions.activeWalls
        ? Object.values(prev.dimensions.activeWalls).some(Boolean)
        : false;
      const resolvedActiveWalls =
        dimensions.activeWalls ??
        (currentHasAnyWall
          ? prev.dimensions.activeWalls
          : { north: true, south: true, east: true, west: true });

      const nextDims: RoomDimensions = {
        ...prev.dimensions,
        ...dimensions,
        activeWalls: resolvedActiveWalls,
        layoutType:
          dimensions.layoutType ??
          (prev.dimensions.layoutType === "empty" ? "custom" : prev.dimensions.layoutType),
      };
      const dx = objectShift?.dx ?? 0;
      const dz = objectShift?.dz ?? 0;

      let nextObjects = prev.objects;
      if (dx !== 0 || dz !== 0) {
        nextObjects = prev.objects.map((o) => ({
          ...o,
          position: {
            ...o.position,
            x: Math.max(0, o.position.x + dx),
            z: Math.max(0, o.position.z + dz),
          },
        }));
      }
      const clampedObjects = nextObjects.map((o) => clampObjectToRoom(o, nextDims));

      let nextOpenings = prev.openings;
      if (dx !== 0 || dz !== 0) {
        nextOpenings = prev.openings.map((op) => {
          const w = op.widthInches || op.width || 36;
          let offset = typeof op.offsetInches === "number" ? op.offsetInches : (op.offset ?? 0);
          if (dx !== 0 && (op.wall === "north" || op.wall === "south")) {
            offset = Math.max(0, Math.min(nextDims.widthInches - w, offset + dx));
          } else if (dz !== 0 && (op.wall === "east" || op.wall === "west")) {
            offset = Math.max(0, Math.min(nextDims.lengthInches - w, offset + dz));
          }
          return {
            ...op,
            offsetInches: offset,
            offset: offset,
          };
        });
      }

      return {
        ...prev,
        dimensions: nextDims,
        objects: clampedObjects,
        openings: nextOpenings,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  // Dev/QA-only inspection hook: browser automation reads the real canonical
  // state (never the agent's reply) to verify every AI operation.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || typeof window === "undefined") return;
    (window as any).__KR_QA__ = {
      getProject: () => projectRef.current,
      getSelectedObjectId: () => selectedObjectId,
      undoDepth: undoStack.length,
      redoDepth: redoStack.length,
    };
  }, [project, selectedObjectId, undoStack.length, redoStack.length]);

  const separateDiningSet = (objectId: string) => {
    const project = projectRef.current;
    const target = project.objects.find((o) => o.id === objectId);
    if (!target) return;
    const decomposed = decomposeCompoundDiningSet(target);
    const updated = project.objects.filter((o) => o.id !== objectId).concat(decomposed);
    pushState(updated);
    setSelectedObjectId(decomposed[0].id);
    toast.success(`Separated ${target.name}! Chairs and table can now be moved or rearranged individually.`);
  };

  return (
    <ProjectContext.Provider
      value={{
        project,
        getLatestProject: () => projectRef.current,
        setProject,
        applyTemplate,
        applyTemplateInPlace,
        createScratchProject,
        loadProjectFromDb,
        loadRecentProject,
        clearRoom,
        applyLayout,
        toggleWall,
        toggleSolidWall,
        setAllWalls,
        addIslandWall,
        addObject,
        addMultipleObjects,
        addDesignObject,
        updateObject,
        deleteObject,
        separateDiningSet,
        addOpening,
        updateOpening,
        deleteOpening,
        updateMaterials,
        updateDimensions,
        undo,
        redo,
        beginHistoryBatch,
        endHistoryBatch,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        updateProjectName,
        saveCurrentProject,
        selectedObjectId,
        setSelectedObjectId,
        selectedOpeningId,
        setSelectedOpeningId,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};

/** Same as useProject but returns undefined outside a ProjectProvider. */
export const useOptionalProject = () => useContext(ProjectContext);

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return context;
};

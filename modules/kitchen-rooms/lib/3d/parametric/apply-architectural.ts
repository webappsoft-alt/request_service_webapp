/**
 * Applies AI ceiling / door specs to project data. Pure functions so the
 * sidebar, the Assets panel and tests share one behaviour.
 */
import type { DesignObject, MaterialPalette, RoomDimensions, WallOpening } from "@/modules/kitchen-rooms/types/design";
import { findWallSlot, rectOf, rectsOverlap, type PlacedLike, type Rect } from "@/modules/kitchen-rooms/lib/spatial/placement";
import type { CeilingSpec, DoorSpec } from "./architectural-spec";
import { designCategoryForCabinet, type CabinetSpec } from "./cabinet-spec";
import type { WindowSpec } from "./window-spec";

type CeilingMaterial = NonNullable<MaterialPalette["ceiling"]>;

export function ceilingMaterialFromSpec(spec: CeilingSpec, uploadId: string, name?: string): CeilingMaterial {
  return {
    id: `custom-ceil-${uploadId}`,
    name: name || spec.name,
    design: "smooth_white",
    color: spec.fieldColor,
    customUploadId: uploadId,
    ceilingSpec: spec,
  };
}

export type DoorApplyResult =
  | { ok: true; opening: WallOpening; created: boolean; resized: boolean; note?: string }
  | { ok: false; reason: string };

const isDoorType = (o: WallOpening) => o.type !== "window" && o.type !== "pass_through" && o.type !== "cased_opening";

function wallLength(wall: WallOpening["wall"], dims: RoomDimensions): number {
  return wall === "north" || wall === "south" ? dims.widthInches : dims.lengthInches;
}

function opOffset(o: WallOpening): number {
  return typeof o.offset === "number" ? o.offset : (o.offsetInches ?? 0);
}

function opWidth(o: WallOpening): number {
  return o.width || o.widthInches || 36;
}

function fits(wall: WallOpening["wall"], offset: number, width: number, others: WallOpening[], dims: RoomDimensions): boolean {
  const len = wallLength(wall, dims);
  if (offset < 2 || offset + width > len - 2) return false;
  return others
    .filter((o) => o.wall === wall)
    .every((o) => offset + width + 2 <= opOffset(o) || opOffset(o) + opWidth(o) + 2 <= offset);
}

/**
 * Puts the door design on `targetId` (or the first door in the room). The
 * opening is resized to the spec when that still fits on its wall; otherwise
 * its size is kept and the result says so. With no door in the room a new
 * one is added on the first wall with room for it.
 */
export function applyDoorSpec(
  spec: DoorSpec,
  ctx: { openings: WallOpening[]; dimensions: RoomDimensions },
  targetId?: string,
): DoorApplyResult {
  const dims = ctx.dimensions;
  const maxH = Math.max(72, dims.heightInches - 6);
  const height = Math.min(spec.height, maxH);
  const type: WallOpening["type"] = spec.leafCount === 2 ? "double_door" : "door";
  const base = {
    name: spec.name,
    type,
    style: "ai_spec",
    color: spec.leafColor,
    frameColor: spec.frameColor,
    doorSpec: { ...spec, height },
  };

  const target = targetId
    ? ctx.openings.find((o) => o.id === targetId)
    : ctx.openings.find(isDoorType);
  if (targetId && !target) return { ok: false, reason: `No opening with id ${targetId}.` };
  if (target && !isDoorType(target)) {
    return { ok: false, reason: `"${target.name || target.id}" is a ${target.type.replace(/_/g, " ")}, not a door.` };
  }

  if (target) {
    const others = ctx.openings.filter((o) => o.id !== target.id);
    const oldW = opWidth(target);
    const oldOff = opOffset(target);
    const len = wallLength(target.wall, dims);
    let off = oldOff + (oldW - spec.width) / 2;
    off = Math.max(2, Math.min(len - spec.width - 2, off));
    const canResize = fits(target.wall, off, spec.width, others, dims);
    const width = canResize ? spec.width : oldW;
    const offset = canResize ? Math.round(off * 100) / 100 : oldOff;
    const opening: WallOpening = {
      ...target,
      ...base,
      offsetInches: offset,
      offset,
      widthInches: width,
      width,
      heightInches: height,
      height,
      doorSpec: { ...base.doorSpec, width },
    };
    return {
      ok: true,
      opening,
      created: false,
      resized: canResize && (width !== oldW || height !== (target.height || target.heightInches)),
      note: canResize
        ? undefined
        : `kept the existing ${Math.round(oldW)}" width because a ${Math.round(spec.width)}" door does not fit on the ${target.wall} wall`,
    };
  }

  for (const wall of ["south", "west", "east", "north"] as const) {
    const len = wallLength(wall, dims);
    const off = Math.round((len - spec.width) / 2);
    if (fits(wall, off, spec.width, ctx.openings, dims)) {
      const opening: WallOpening = {
        id: `door-${Date.now().toString(36)}`,
        wall,
        offsetInches: off,
        offset: off,
        widthInches: spec.width,
        width: spec.width,
        heightInches: height,
        height,
        swingSide: "inswing",
        swingDirection: "right",
        ...base,
      };
      return { ok: true, opening, created: true, resized: false };
    }
  }
  return { ok: false, reason: `No wall has ${Math.round(spec.width + 4)}" of free space for this door.` };
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

export type WindowApplyResult =
  | { ok: true; opening: WallOpening; created: boolean; resized: boolean; note?: string }
  | { ok: false; reason: string };

/**
 * Puts the window design on `targetId` (or the first window). Resized about
 * its centre when that fits on the wall; the sill follows the spec unless the
 * window would reach the ceiling. With no window, one is added on the first
 * wall with room for it.
 */
export function applyWindowSpec(
  spec: WindowSpec,
  ctx: { openings: WallOpening[]; dimensions: RoomDimensions },
  targetId?: string,
): WindowApplyResult {
  const dims = ctx.dimensions;
  const height = Math.min(spec.height, dims.heightInches - 10);
  const sill = Math.max(0, Math.min(spec.sillHeight, dims.heightInches - 6 - height));
  const base = {
    name: spec.name,
    type: "window" as const,
    style: "ai_spec",
    color: spec.frameColor,
    frameColor: spec.trimColor,
    sillHeightInches: sill,
    elevation: sill,
  };
  const target = targetId ? ctx.openings.find((o) => o.id === targetId) : ctx.openings.find((o) => o.type === "window");
  if (targetId && !target) return { ok: false, reason: `No opening with id ${targetId}.` };
  if (target && target.type !== "window") {
    return { ok: false, reason: `"${target.name || target.id}" is a ${target.type.replace(/_/g, " ")}, not a window.` };
  }
  if (target) {
    const others = ctx.openings.filter((o) => o.id !== target.id);
    const oldW = opWidth(target);
    const oldOff = opOffset(target);
    const len = wallLength(target.wall, dims);
    let off = oldOff + (oldW - spec.width) / 2;
    off = Math.max(2, Math.min(len - spec.width - 2, off));
    const canResize = fits(target.wall, off, spec.width, others, dims);
    const width = canResize ? spec.width : oldW;
    const offset = canResize ? Math.round(off * 100) / 100 : oldOff;
    const opening: WallOpening = {
      ...target,
      ...base,
      offsetInches: offset,
      offset,
      widthInches: width,
      width,
      heightInches: height,
      height,
      windowSpec: { ...spec, width, height, sillHeight: sill },
    };
    return {
      ok: true,
      opening,
      created: false,
      resized: canResize && (width !== oldW || height !== (target.height || target.heightInches)),
      note: canResize
        ? undefined
        : `kept the existing ${Math.round(oldW)}" width because a ${Math.round(spec.width)}" window does not fit on the ${target.wall} wall`,
    };
  }
  for (const wall of ["north", "east", "west", "south"] as const) {
    const len = wallLength(wall, dims);
    const off = Math.round((len - spec.width) / 2);
    if (fits(wall, off, spec.width, ctx.openings, dims)) {
      return {
        ok: true,
        created: true,
        resized: false,
        opening: {
          id: `window-${Date.now().toString(36)}`,
          wall,
          offsetInches: off,
          offset: off,
          widthInches: spec.width,
          width: spec.width,
          heightInches: height,
          height,
          ...base,
          windowSpec: { ...spec, height, sillHeight: sill },
        },
      };
    }
  }
  return { ok: false, reason: `No wall has ${Math.round(spec.width + 4)}" of free space for this window.` };
}

// ---------------------------------------------------------------------------
// Cabinets
// ---------------------------------------------------------------------------

const DOOR_STYLE_FOR_FRONT: Record<CabinetSpec["frontStyle"], string> = {
  shaker: "shaker",
  slim_shaker: "slim_shaker",
  slab: "slab",
  raised_panel: "raised_panel",
  beaded_shaker: "beaded_shaker",
  beadboard: "beadboard",
  fluted: "fluted",
  louvered: "louvered",
  cathedral_arch: "cathedral_arch",
};

const HARDWARE_STYLE: Record<CabinetSpec["hardware"], DesignObject["hardwareStyle"]> = {
  bar_pull: "modern_bar",
  knob: "traditional_knob",
  cup_pull: "cup_pull",
  edge_pull: "handleless_j",
  none: "none",
};

/** DesignObject for a cabinet spec at `placed`. Catalog fields mirror the spec for BOM and estimates. */
export function designObjectFromCabinetSpec(
  spec: CabinetSpec,
  placed: { position: { x: number; y: number; z: number }; rotation: 0 | 90 | 180 | 270 },
  opts: { id?: string; thumbnailUrl?: string } = {},
): DesignObject {
  const doors = spec.zones.filter((z) => z.kind === "door" || z.kind === "glass_door").reduce((a, z) => a + z.columns, 0);
  const drawers = spec.zones.filter((z) => z.kind === "drawer").reduce((a, z) => a + z.columns, 0);
  const shelves = spec.zones.reduce((a, z) => a + z.shelves, 0);
  return {
    id: opts.id || `ai-cabinet-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    catalogId: `ai-spec-cabinet-${spec.category === "wall" ? "upper" : spec.category}`,
    name: spec.name,
    category: designCategoryForCabinet(spec.category),
    renderType: "spec_cabinet",
    position: { ...placed.position },
    rotation: placed.rotation,
    dimensions: { width: spec.width, height: spec.height, depth: spec.depth },
    doorStyle: spec.zones.every((z) => z.kind === "glass_door") ? "glass_inset" : DOOR_STYLE_FOR_FRONT[spec.frontStyle],
    finishColor: spec.finishColor,
    secondaryColor: spec.countertop ? spec.countertopColor : undefined,
    hardwareStyle: HARDWARE_STYLE[spec.hardware],
    cabinetConfig: {
      doorsCount: doors,
      drawersCount: drawers,
      shelfCount: shelves,
      toeKickHeightInches: spec.base === "toe_kick" ? spec.baseHeight : 0,
      fillerLeftInches: 0,
      fillerRightInches: 0,
      hingeSide: doors >= 2 ? "double" : "left",
      endPanelLeft: false,
      endPanelRight: false,
    },
    cabinetSpec: spec,
    ...(opts.thumbnailUrl ? { thumbnailUrl: opts.thumbnailUrl } : {}),
  } as DesignObject;
}

/**
 * Plans where a generated cabinet goes: base and tall cabinets against the
 * first wall with free floor run, wall cabinets at 54" above the floor on
 * the first wall with free space, islands in open floor with a 36" aisle
 * (30" if the room is tight).
 */
export function createPlacedCabinet(
  spec: CabinetSpec,
  project: { dimensions: RoomDimensions; objects: DesignObject[]; openings?: WallOpening[] },
): { ok: true; object: DesignObject; where: string } | { ok: false; reason: string } {
  const dims = project.dimensions;
  const objects = project.objects || [];
  const topExtra = (spec.countertop ? spec.countertopThickness : 0) + (spec.crown ? 3.6 : 0);
  if (spec.category === "island") {
    const W = dims.widthInches;
    const L = dims.lengthInches;
    const w = spec.width;
    const d = spec.depth + spec.seatingOverhang + 1;
    for (const aisle of [36, 30]) {
      if (w + 2 * aisle > W || d + 2 * aisle > L) continue;
      const cx = W / 2 - w / 2;
      const cz = L / 2 - d / 2;
      const cands: Array<{ x: number; z: number; dist: number }> = [];
      for (let x = aisle; x <= W - w - aisle; x += 2) {
        for (let z = aisle; z <= L - d - aisle; z += 2) cands.push({ x, z, dist: (x - cx) ** 2 + (z - cz) ** 2 });
      }
      cands.sort((a, b) => a.dist - b.dist);
      const blockers = objects.filter((o) => (Number(o.position?.y) || 0) < spec.height);
      for (const c of cands) {
        const r: Rect = { x0: c.x - aisle, x1: c.x + w + aisle, z0: c.z - aisle, z1: c.z + d + aisle };
        if (blockers.some((o) => rectsOverlap(r, rectOf(o as PlacedLike)))) continue;
        return {
          ok: true,
          object: designObjectFromCabinetSpec(spec, { position: { x: Math.round(c.x), y: 0, z: Math.round(c.z) }, rotation: 0 }),
          where: `in the middle of the room with a ${aisle}" aisle`,
        };
      }
    }
    return { ok: false, reason: `There is no open floor for a ${Math.round(w)}" x ${Math.round(d)}" island with a 30" aisle around it.` };
  }

  const elevation = spec.category === "wall" ? 54 : 0;
  if (elevation + spec.height + topExtra > dims.heightInches) {
    return { ok: false, reason: `${spec.name} (${Math.round(spec.height + topExtra)}" tall) does not fit under the ${dims.heightInches}" ceiling${elevation ? ` at ${elevation}"` : ""}.` };
  }
  const openings = (project.openings || []).map((o) => ({
    wall: o.wall,
    offsetInches: opOffset(o),
    widthInches: opWidth(o),
    heightInches: o.height || o.heightInches,
    sillHeightInches: o.sillHeightInches,
    type: o.type,
  }));
  let firstReason = "";
  for (const wall of ["north", "east", "west", "south"] as const) {
    if (dims.activeWalls && dims.activeWalls[wall] === false) continue;
    const slot = findWallSlot({
      item: { name: spec.name, dimensions: { width: spec.width, depth: spec.depth, height: spec.height + topExtra } },
      wall,
      room: dims,
      objects: objects as PlacedLike[],
      openings,
      elevation,
      gap: 0,
    });
    if (slot.ok) {
      return {
        ok: true,
        object: designObjectFromCabinetSpec(spec, { position: { x: slot.x!, y: elevation, z: slot.z! }, rotation: slot.rotation! }),
        where: `on the ${wall} wall${elevation ? ` at ${elevation}" above the floor` : ""}`,
      };
    }
    firstReason = firstReason || slot.reason || "";
  }
  return { ok: false, reason: firstReason || `No wall has free space for ${spec.name}.` };
}

// ---------------------------------------------------------------------------
// One entry point for every architectural kind
// ---------------------------------------------------------------------------

export type ArchitecturalApplyInput =
  | { kind: "ceiling"; spec: CeilingSpec }
  | { kind: "door"; spec: DoorSpec }
  | { kind: "window"; spec: WindowSpec }
  | { kind: "cabinet"; spec: CabinetSpec };

export type ArchitecturalApplyPlan =
  | { ok: true; action: "set_ceiling"; ceiling: CeilingMaterial; message: string }
  | { ok: true; action: "add_opening" | "update_opening"; opening: WallOpening; message: string }
  | { ok: true; action: "add_object"; object: DesignObject; message: string }
  | { ok: false; reason: string };

/**
 * What applying a ceiling / door / window / cabinet spec changes in the
 * project. Callers dispatch the action; nothing is mutated here.
 */
export function planArchitecturalApply(
  input: ArchitecturalApplyInput,
  ctx: {
    uploadId: string;
    label?: string;
    project: { dimensions: RoomDimensions; openings?: WallOpening[]; objects?: DesignObject[] };
    openingId?: string;
    thumbnailUrl?: string;
  },
): ArchitecturalApplyPlan {
  const { project } = ctx;
  switch (input.kind) {
    case "ceiling":
      return {
        ok: true,
        action: "set_ceiling",
        ceiling: ceilingMaterialFromSpec(input.spec, ctx.uploadId, ctx.label),
        message: `Built "${input.spec.name}" as a 3D ceiling`,
      };
    case "door":
    case "window": {
      const r =
        input.kind === "door"
          ? applyDoorSpec(input.spec, { openings: project.openings || [], dimensions: project.dimensions }, ctx.openingId)
          : applyWindowSpec(input.spec, { openings: project.openings || [], dimensions: project.dimensions }, ctx.openingId);
      if (!r.ok) return r;
      return {
        ok: true,
        action: r.created ? "add_opening" : "update_opening",
        opening: r.opening,
        message: `Built "${input.spec.name}" as a 3D ${input.kind} on the ${r.opening.wall} wall${r.note ? ` (${r.note})` : ""}`,
      };
    }
    case "cabinet": {
      const r = createPlacedCabinet(input.spec, {
        dimensions: project.dimensions,
        objects: project.objects || [],
        openings: project.openings || [],
      });
      if (!r.ok) return r;
      const object = ctx.thumbnailUrl ? { ...r.object, thumbnailUrl: ctx.thumbnailUrl } : r.object;
      return {
        ok: true,
        action: "add_object",
        object,
        message: `Placed "${input.spec.name}" as a 3D cabinet ${r.where}`,
      };
    }
  }
}

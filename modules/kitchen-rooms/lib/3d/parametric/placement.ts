/**
 * Where a newly placed AI-generated object goes, and the DesignObject that
 * represents it. Uses the shared spatial contract in lib/spatial/placement.ts
 * (x/z = footprint min corner, y = base, rotation 0 faces south / +z).
 */
import type { DesignObject, WallOpening } from "@/modules/kitchen-rooms/types/design";
import {
  findWallSlot,
  isSupportSurface,
  placeOnSurface,
  rectOf,
  rectsOverlap,
  isTabletopItem,
  type PlacedLike,
  type Rect,
  type Side,
} from "@/modules/kitchen-rooms/lib/spatial/placement";
import {
  categoryForKind,
  defaultElevationForSpec,
  placementForKind,
  sanitizeObjectSpec,
  type ParametricObjectSpec,
} from "./spec";

export interface SpecPlacementInput {
  spec: ParametricObjectSpec;
  room: {
    widthInches: number;
    lengthInches: number;
    heightInches?: number;
    activeWalls?: Partial<Record<Side, boolean>>;
  };
  objects: DesignObject[];
  openings?: WallOpening[];
}

export type SpecPlacement =
  | { ok: true; position: { x: number; y: number; z: number }; rotation: 0 | 90 | 180 | 270; where: string }
  | { ok: false; reason: string };

const WALL_ORDER: Side[] = ["north", "east", "west", "south"];

/** Kinds that belong against a wall rather than in open floor. */
const AGAINST_WALL = new Set(["sofa", "storage", "bench"]);

function floorBlockers(objects: DesignObject[], height: number): DesignObject[] {
  return objects.filter((o) => {
    const y = Number(o.position?.y) || 0;
    if (o.parametricSpec && sanitizeObjectSpec(o.parametricSpec).kind === "rug") return false;
    if (isTabletopItem(o as any) && y > 0) return false;
    return y < height;
  });
}

/** Nearest free floor spot to the room centre, 2" grid, 6" clearance. */
function findFloorSpot(
  spec: ParametricObjectSpec,
  room: SpecPlacementInput["room"],
  objects: DesignObject[],
  ignoreCollisions = false,
): { x: number; z: number } | null {
  const W = room.widthInches;
  const L = room.lengthInches;
  const w = spec.width;
  const d = spec.depth;
  if (w > W || d > L) return null;
  const clearance = 6;
  const blockers = ignoreCollisions ? [] : floorBlockers(objects, spec.height);
  const cx = W / 2 - w / 2;
  const cz = L / 2 - d / 2;
  const candidates: Array<{ x: number; z: number; dist: number }> = [];
  for (let x = 0; x <= W - w + 1e-6; x += 2) {
    for (let z = 0; z <= L - d + 1e-6; z += 2) {
      candidates.push({ x, z, dist: (x - cx) ** 2 + (z - cz) ** 2 });
    }
  }
  candidates.push({ x: cx, z: cz, dist: -1 });
  candidates.sort((a, b) => a.dist - b.dist);
  for (const c of candidates) {
    const x = Math.round(Math.max(0, Math.min(W - w, c.x)));
    const z = Math.round(Math.max(0, Math.min(L - d, c.z)));
    const r: Rect = { x0: x - clearance, x1: x + w + clearance, z0: z - clearance, z1: z + d + clearance };
    if (blockers.some((o) => rectsOverlap(r, rectOf(o as PlacedLike)))) continue;
    return { x, z };
  }
  return null;
}

export function planSpecPlacement(input: SpecPlacementInput): SpecPlacement {
  const spec = sanitizeObjectSpec(input.spec);
  const { room, objects } = input;
  const ceilingH = room.heightInches || 108;
  const placement = placementForKind(spec.kind);
  const walls = WALL_ORDER.filter((w) => room.activeWalls?.[w] !== false);
  const openings = (input.openings || []).map((o) => ({
    wall: o.wall,
    offsetInches: o.offsetInches,
    widthInches: o.widthInches,
    heightInches: o.heightInches,
    sillHeightInches: o.sillHeightInches,
    type: o.type,
  }));

  if (spec.height > ceilingH) {
    return { ok: false, reason: `${spec.name} is ${spec.height}" tall, taller than the ${ceilingH}" ceiling.` };
  }

  if (placement === "wall" || (AGAINST_WALL.has(spec.kind) && walls.length > 0)) {
    const elevation = defaultElevationForSpec(spec, ceilingH);
    let firstReason = "";
    for (const wall of walls.length ? walls : WALL_ORDER) {
      const slot = findWallSlot({
        item: { name: spec.name, dimensions: { width: spec.width, depth: spec.depth, height: spec.height } },
        wall,
        room,
        objects: objects as PlacedLike[],
        openings,
        elevation,
        gap: 6,
      });
      if (slot.ok) {
        return {
          ok: true,
          position: { x: slot.x!, y: elevation, z: slot.z! },
          rotation: slot.rotation!,
          where: `on the ${wall} wall`,
        };
      }
      firstReason = firstReason || slot.reason || "";
    }
    if (placement === "wall") {
      return { ok: false, reason: firstReason || `No free wall space for ${spec.name}.` };
    }
    // Furniture that prefers a wall can still stand in open floor.
  }

  if (placement === "tabletop") {
    const surfaces = objects
      .filter((o) => isSupportSurface(o as PlacedLike))
      .sort((a, b) => b.dimensions.width * b.dimensions.depth - a.dimensions.width * a.dimensions.depth);
    for (const surface of surfaces) {
      const r = placeOnSurface(
        { dimensions: { width: spec.width, depth: spec.depth, height: spec.height }, rotation: 0 },
        surface as PlacedLike,
        objects as PlacedLike[],
      );
      if (r.ok && r.position) {
        return {
          ok: true,
          position: r.position,
          rotation: (r.rotation ?? 0) as 0 | 90 | 180 | 270,
          where: `on ${surface.name}`,
        };
      }
    }
  }

  if (placement === "ceiling") {
    // Hang over the largest table or island if there is one, else room centre.
    const target = objects
      .filter((o) => /island|table/i.test(`${o.catalogId} ${o.name} ${o.category}`) && !/chair|stool/i.test(o.name || ""))
      .sort((a, b) => b.dimensions.width * b.dimensions.depth - a.dimensions.width * a.dimensions.depth)[0];
    const cx = target ? rectOf(target as PlacedLike) : null;
    const centerX = cx ? (cx.x0 + cx.x1) / 2 : room.widthInches / 2;
    const centerZ = cx ? (cx.z0 + cx.z1) / 2 : room.lengthInches / 2;
    return {
      ok: true,
      position: {
        x: Math.round(Math.max(0, Math.min(room.widthInches - spec.width, centerX - spec.width / 2))),
        y: defaultElevationForSpec(spec, ceilingH),
        z: Math.round(Math.max(0, Math.min(room.lengthInches - spec.depth, centerZ - spec.depth / 2))),
      },
      rotation: 0,
      where: target ? `above ${target.name}` : "from the ceiling at the room centre",
    };
  }

  const spot = findFloorSpot(spec, room, objects, spec.kind === "rug");
  if (!spot) {
    return {
      ok: false,
      reason: `There is no clear floor space for ${spec.name} (${spec.width}" x ${spec.depth}").`,
    };
  }
  return {
    ok: true,
    position: { x: spot.x, y: 0, z: spot.z },
    rotation: 0,
    where: spec.kind === "rug" ? "on the floor at the room centre" : "in open floor space",
  };
}

/** DesignObject for a placed spec. catalogId avoids words that other placement heuristics key on. */
export function designObjectFromSpec(
  spec: ParametricObjectSpec,
  placed: { position: { x: number; y: number; z: number }; rotation: number },
  opts: { id?: string; thumbnailUrl?: string; sourceImageId?: string } = {},
): DesignObject {
  const s = sanitizeObjectSpec(spec);
  const id = opts.id || `ai-model-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const placement = placementForKind(s.kind);
  return {
    id,
    catalogId: `ai-model-${placement}`,
    name: s.name,
    category: categoryForKind(s.kind),
    subcategory: s.kind === "table" ? "table" : s.kind === "chair" || s.kind === "stool" ? "chair" : undefined,
    renderType: `parametric_${s.kind}`,
    position: { ...placed.position },
    rotation: placed.rotation,
    dimensions: { width: s.width, height: s.height, depth: s.depth },
    finishColor: s.primaryColor,
    secondaryColor: s.secondaryColor,
    parametricSpec: s,
    ...(opts.thumbnailUrl ? { thumbnailUrl: opts.thumbnailUrl } : {}),
  } as DesignObject;
}

/** Plan a placement in `project` and return the ready-to-add DesignObject. */
export function createPlacedSpecObject(
  spec: ParametricObjectSpec,
  project: {
    dimensions: SpecPlacementInput["room"];
    objects: DesignObject[];
    openings?: WallOpening[];
  },
): { ok: true; object: DesignObject; where: string } | { ok: false; reason: string } {
  const plan = planSpecPlacement({
    spec,
    room: project.dimensions,
    objects: project.objects || [],
    openings: project.openings || [],
  });
  if (!plan.ok) return plan;
  return {
    ok: true,
    object: designObjectFromSpec(spec, { position: plan.position, rotation: plan.rotation }),
    where: plan.where,
  };
}

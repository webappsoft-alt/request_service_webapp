/**
 * Walking rules for the realistic, view-only walkthrough (Drawings >
 * Walkthrough): a person-height camera that stays inside the walls and walks
 * around cabinets, islands, appliances and tables instead of through them.
 *
 * World coordinates match the 3D viewer: the room is centred on the origin,
 * x runs west -> east, z runs north -> south (north wall at z = -length/2),
 * all in inches. Item positions are the item's corner in room coordinates
 * (0..width, 0..length), with width/depth swapped at 90/270 degrees.
 */
import type { DesignObject, RoomDimensions, WallOpening } from "@/modules/kitchen-rooms/types/design";

/** Standing eye height of an adult (inches). */
export const WALK_EYE_HEIGHT = 64;

/** Walkthrough lighting: less flat ambient light, the environment map fills. */
export const WALK_AMBIENT_SCALE = 0.4;
export const WALK_HEMI_SCALE = 0.55;

/** Keys that move the visitor (all other keys are ignored in a walkthrough). */
export const WALK_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
]);

/** Clearance kept between the visitor's eye point and walls or furniture. */
const BODY_RADIUS = 10;

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const BLOCKING_HIGH = new Set(["wall_cabinet", "appliance", "tall_cabinet", "pillar", "wall"]);

const BLOCKING = new Set([
  "base_cabinet",
  "tall_cabinet",
  "island_cabinet",
  "appliance",
  "vanity",
  "bath_fixture",
  "pillar",
  "wall",
]);

/** Items a person cannot walk through: floor-standing furniture, and
 *  anything hanging at head height (upper cabinets, hoods, shelves). */
function blocks(o: DesignObject): boolean {
  const h = o.dimensions?.height ?? 0;
  const bottom = o.position?.y ?? 0;
  const top = bottom + h;
  const atHeadHeight = bottom < WALK_EYE_HEIGHT + 6 && top > WALK_EYE_HEIGHT - 10;
  if (bottom > 24 || h < 16) {
    // Wall-hung or low: only in the way when it is at head height.
    return atHeadHeight && o.category !== "decor" && BLOCKING_HIGH.has(o.category);
  }
  if (BLOCKING.has(o.category)) return true;
  if (o.category === "furniture") {
    const text = `${o.catalogId || ""} ${o.name || ""}`.toLowerCase();
    // Tables, sets and sofas block; single chairs and stools are stepped past.
    if (/chair|stool/.test(text) && !/table|set/.test(text)) return false;
    return /table|dining|set|sofa|bench|sideboard|island|cabinet/.test(text);
  }
  return false;
}

/** World-space footprints (grown by the body radius) of blocking items. */
export function walkObstacles(dims: RoomDimensions, objects: DesignObject[]): Rect[] {
  const W = dims.widthInches || 180;
  const L = dims.lengthInches || 144;
  const rects: Rect[] = [];
  for (const o of objects || []) {
    if (!o?.position || !o.dimensions || !blocks(o)) continue;
    const rot = ((o.rotation || 0) % 360 + 360) % 360;
    const quarter = rot === 90 || rot === 270;
    const diagonal = rot % 90 !== 0;
    const big = Math.max(o.dimensions.width, o.dimensions.depth);
    const effW = diagonal ? big : quarter ? o.dimensions.depth : o.dimensions.width;
    const effD = diagonal ? big : quarter ? o.dimensions.width : o.dimensions.depth;
    const x0 = o.position.x - W / 2;
    const z0 = o.position.z - L / 2;
    rects.push({
      minX: x0 - BODY_RADIUS,
      maxX: x0 + effW + BODY_RADIUS,
      minZ: z0 - BODY_RADIUS,
      maxZ: z0 + effD + BODY_RADIUS,
    });
  }
  return rects;
}

const inside = (r: Rect, x: number, z: number) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;

function clampToRoom(dims: RoomDimensions, x: number, z: number) {
  const hx = (dims.widthInches || 180) / 2 - BODY_RADIUS - 4;
  const hz = (dims.lengthInches || 144) / 2 - BODY_RADIUS - 4;
  return { x: Math.max(-hx, Math.min(hx, x)), z: Math.max(-hz, Math.min(hz, z)) };
}

/** Nearest point just outside `r` (used when standing inside an item). */
function pushOut(r: Rect, x: number, z: number) {
  const options = [
    { x: r.minX - 0.01, z, d: x - r.minX },
    { x: r.maxX + 0.01, z, d: r.maxX - x },
    { x, z: r.minZ - 0.01, d: z - r.minZ },
    { x, z: r.maxZ + 0.01, d: r.maxZ - z },
  ].sort((a, b) => a.d - b.d);
  return options[0];
}

/**
 * Where the visitor ends up when trying to move from `from` to `to`: inside
 * the room, never inside furniture, sliding along an item when walking into
 * it at an angle.
 */
export function resolveWalkPosition(
  from: { x: number; z: number },
  to: { x: number; z: number },
  dims: RoomDimensions,
  objects: DesignObject[],
): { x: number; z: number } {
  const rects = walkObstacles(dims, objects);
  const free = (p: { x: number; z: number }) => !rects.some((r) => inside(r, p.x, p.z));
  const target = clampToRoom(dims, to.x, to.z);
  if (free(target)) return target;

  const start = clampToRoom(dims, from.x, from.z);
  if (free(start)) {
    // Slide along the item: keep whichever axis is still free.
    const slideX = { x: target.x, z: start.z };
    if (free(slideX)) return slideX;
    const slideZ = { x: start.x, z: target.z };
    if (free(slideZ)) return slideZ;
    return start;
  }

  // Already inside something (e.g. the start point is on the island): step
  // out to the nearest free edge, a few times for overlapping items.
  let p = target;
  for (let i = 0; i < 4; i++) {
    const hit = rects.find((r) => inside(r, p.x, p.z));
    if (!hit) break;
    const out = pushOut(hit, p.x, p.z);
    p = clampToRoom(dims, out.x, out.z);
  }
  return p;
}

/** Free distance (inches) from a point to the nearest wall or item. */
function clearance(dims: RoomDimensions, rects: Rect[], x: number, z: number): number {
  const hx = (dims.widthInches || 180) / 2;
  const hz = (dims.lengthInches || 144) / 2;
  let d = Math.min(hx - Math.abs(x), hz - Math.abs(z));
  for (const r of rects) {
    if (inside(r, x, z)) return 0;
    const dx = Math.max(r.minX - x, 0, x - r.maxX);
    const dz = Math.max(r.minZ - z, 0, z - r.maxZ);
    d = Math.min(d, Math.hypot(dx, dz) + BODY_RADIUS);
  }
  return d;
}

/**
 * A natural first view: just inside the first door when there is open floor
 * there; otherwise the most open spot towards the edge of the room, looking
 * across the room's centre so most of the design is in view.
 */
export function walkStartPose(
  dims: RoomDimensions,
  objects: DesignObject[],
  openings: WallOpening[] = [],
): { x: number; z: number; yaw: number } {
  const W = dims.widthInches || 180;
  const L = dims.lengthInches || 144;
  const rects = walkObstacles(dims, objects);
  const face = (x: number, z: number) => {
    // yaw 0 looks north (-z); forward = (-sin yaw, -cos yaw).
    const dx = -x;
    const dz = -z;
    return Math.hypot(dx, dz) < 1 ? 0 : Math.atan2(-dx, -dz);
  };

  const door = openings.find((o) => /door|cased/.test(o.type));
  if (door) {
    const step = 30;
    const off = Number(door.offsetInches ?? door.offset ?? 0);
    const along = off + (door.widthInches || door.width || 36) / 2;
    const spot =
      door.wall === "north"
        ? { x: along - W / 2, z: -L / 2 + step }
        : door.wall === "south"
          ? { x: along - W / 2, z: L / 2 - step }
          : door.wall === "west"
            ? { x: -W / 2 + step, z: along - L / 2 }
            : { x: W / 2 - step, z: along - L / 2 };
    if (clearance(dims, rects, spot.x, spot.z) >= 24) {
      return { ...spot, yaw: face(spot.x, spot.z) };
    }
  }

  // Grid search: open floor (>= 24" clear when possible), far from the centre.
  let best: { x: number; z: number; score: number } | null = null;
  const hx = W / 2 - BODY_RADIUS - 4;
  const hz = L / 2 - BODY_RADIUS - 4;
  for (let x = -hx; x <= hx; x += 6) {
    for (let z = -hz; z <= hz; z += 6) {
      const c = clearance(dims, rects, x, z);
      if (c <= 0) continue;
      const score = Math.min(c, 30) * 3 + Math.hypot(x, z);
      if (!best || score > best.score) best = { x, z, score };
    }
  }
  const p = best ?? resolveWalkPosition({ x: 0, z: L / 2 - 30 }, { x: 0, z: L / 2 - 30 }, dims, objects);
  return { x: p.x, z: p.z, yaw: face(p.x, p.z) };
}

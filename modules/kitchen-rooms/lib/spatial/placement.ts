/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  SPATIAL PLACEMENT CONTRACT (single source of truth for AI + editor placement)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Units: inches. Room spans x ∈ [0, widthInches], z ∈ [0, lengthInches],
 *  y ∈ [0, heightInches] (y = 0 is the finished floor).
 *
 *  Compass mapping (matches the 2D planner and the 3D viewer):
 *    North wall = z = 0                 South wall = z = lengthInches
 *    West wall  = x = 0                 East wall  = x = widthInches
 *    "North–South axis" = the Z axis;   "East–West axis" = the X axis.
 *
 *  Object anchor (DesignObject.position):
 *    x, z = MIN CORNER of the object's axis-aligned floor footprint.
 *    y    = BOTTOM of the object (its base), NOT its center.
 *    The 3D viewer renders the mesh group centered at
 *    (x + spanX/2, y + height/2, z + spanZ/2) and every procedural mesh is
 *    built from base −height/2, so an object whose y equals a surface top
 *    rests exactly flush on it.
 *
 *  Rotation (DesignObject.rotation, degrees, only 0/90/180/270 for placement):
 *    Applied as THREE rotation.y = rotation·π/180. Local front is +Z.
 *      0   → front faces +Z (south)   — e.g. items against the north wall
 *      90  → front faces +X (east)    — e.g. items against the west wall
 *      180 → front faces −Z (north)   — e.g. items against the south wall
 *      270 → front faces −X (west)    — e.g. items against the east wall
 *    Footprint: at 0/180 spanX = width, spanZ = depth; at 90/270 they swap.
 *    So a table's LONG axis runs East–West at 0/180 (when width ≥ depth) and
 *    North–South at 90/270.
 *
 *  Seating: a chair at rotation r faces the direction above. Chairs on the
 *  west side of a table use 90 (face east), east side 270 (face west), north
 *  side 0 (face south), south side 180 (face north).
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { getDiningChairPositions, type DiningChairPosition } from "@/modules/kitchen-rooms/lib/parametric/dining-chair-layout";

export type Side = "north" | "south" | "east" | "west";

export interface RoomBounds {
  widthInches: number;
  lengthInches: number;
  heightInches?: number;
}

export interface PlacedLike {
  id?: string;
  catalogId?: string;
  name?: string;
  category?: string;
  subcategory?: string;
  position: { x: number; y?: number; z: number };
  rotation?: number;
  dimensions: { width: number; height: number; depth: number };
}

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Normalizes any angle to one of 0/90/180/270 (nearest quarter turn). */
export function normalizeQuarterTurn(rotation: number | undefined): 0 | 90 | 180 | 270 {
  const r = ((Math.round((Number(rotation) || 0) / 90) * 90) % 360 + 360) % 360;
  return r as 0 | 90 | 180 | 270;
}

export function spanOf(
  dims: { width: number; depth: number },
  rotation: number | undefined,
): { spanX: number; spanZ: number } {
  const r = normalizeQuarterTurn(rotation);
  const swapped = r === 90 || r === 270;
  return swapped
    ? { spanX: dims.depth, spanZ: dims.width }
    : { spanX: dims.width, spanZ: dims.depth };
}

export function rectOf(o: PlacedLike): Rect {
  const { spanX, spanZ } = spanOf(o.dimensions, o.rotation);
  const x = Number(o.position.x) || 0;
  const z = Number(o.position.z) || 0;
  return { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
}

export function rectsOverlap(a: Rect, b: Rect, slack = 0.25): boolean {
  return a.x0 < b.x1 - slack && a.x1 > b.x0 + slack && a.z0 < b.z1 - slack && a.z1 > b.z0 + slack;
}

export function rectInsideRoom(r: Rect, room: RoomBounds, eps = 0.01): boolean {
  return r.x0 >= -eps && r.z0 >= -eps && r.x1 <= room.widthInches + eps && r.z1 <= room.lengthInches + eps;
}

export function topOf(o: PlacedLike): number {
  return (Number(o.position.y) || 0) + (Number(o.dimensions.height) || 0);
}

// ── Classification helpers (kept local & explicit; no guessing elsewhere) ──

export function isTable(o: { subcategory?: string; catalogId?: string; category?: string }): boolean {
  const cid = String(o.catalogId || "").toLowerCase();
  return o.subcategory === "table" || (o.category === "furniture" && cid.includes("table") && !cid.includes("set"));
}

export function isChair(o: { subcategory?: string; catalogId?: string; name?: string }): boolean {
  return o.subcategory === "chair" || /\b(chair|stool)\b|chair-|stool-/i.test(`${o.catalogId || ""} ${o.name || ""}`);
}

/** Small items that must rest on a supporting surface (tabletop / counter decor). */
export function isTabletopItem(o: { category?: string; catalogId?: string; name?: string; renderType?: string }): boolean {
  const cid = String(o.catalogId || "").toLowerCase();
  const rt = String((o as any).renderType || "").toLowerCase();
  if (cid.includes("micro") || rt === "appliance_microwave") return false;
  if (cid.includes("wall-art") || cid.includes("mirror") || cid.includes("art-")) return false;
  if (o.category === "decor") {
    // Floor plants and large floor decor are not tabletop items: tall plants
    // (Fig Tree 60", Snake Plant 32", Paradise Plant 66") stand on the floor.
    if (/tree|floor|monstera|fig|fiddle|snake|paradise|olive|rug|runner/.test(cid)) return false;
    const h = Number((o as any).dimensions?.height ?? (o as any).defaultDimensions?.height) || 0;
    if (rt === "decor_plant" && h >= 24) return false;
    return true;
  }
  return /fruit|bowl|vase|flower|candle|board|herb|cookware|spice/.test(cid) || rt.startsWith("decor_");
}

/** Surfaces that can carry tabletop items. */
export function isSupportSurface(o: PlacedLike): boolean {
  const cat = String(o.category || "").toLowerCase();
  const cid = String(o.catalogId || "").toLowerCase();
  if (isChair(o)) return false;
  if (cid.includes("hood") || cid.includes("fridge") || cat === "decor" || cat === "wall_cabinet") return false;
  return (
    isTable(o) ||
    cat === "base_cabinet" ||
    cat === "countertop" ||
    cat === "island_cabinet" ||
    cat === "vanity" ||
    cid.startsWith("base-") ||
    cid.startsWith("island-") ||
    cid.includes("dishwasher")
  );
}

/**
 * The object `item` rests on: its footprint center lies inside the support's
 * footprint and its base is within `tolerance` of the support's top. Returns
 * the highest such support, or undefined (resting on the floor / unsupported).
 */
export function findSupport(item: PlacedLike, objects: PlacedLike[], tolerance = 1.5): PlacedLike | undefined {
  const r = rectOf(item);
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const y = Number(item.position.y) || 0;
  let best: PlacedLike | undefined;
  for (const s of objects) {
    if (!s || s.id === item.id || !isSupportSurface(s)) continue;
    const sr = rectOf(s);
    if (cx < sr.x0 || cx > sr.x1 || cz < sr.z0 || cz > sr.z1) continue;
    if (Math.abs(topOf(s) - y) > tolerance) continue;
    if (!best || topOf(s) > topOf(best)) best = s;
  }
  return best;
}

/** Human/AI-readable support status for a tabletop item. */
export function supportStatus(item: PlacedLike, objects: PlacedLike[]): string {
  if (isCounterAppliance(item as any)) {
    // A microwave may legitimately be wall-mounted over a range: only report
    // a support when it has one, or that it is sitting on the floor.
    const s = findSupport(item, objects);
    if (s) return `on:${s.name || s.catalogId} [id:${s.id}]`;
    return (Number(item.position.y) || 0) <= 1 ? "on:floor (should be on a counter)" : "";
  }
  if (!isTabletopItem(item as any)) return "";
  const s = findSupport(item, objects);
  if (s) return `on:${s.name || s.catalogId} [id:${s.id}]`;
  const y = Number(item.position.y) || 0;
  return y > 1 ? `FLOATING (no surface under it at ${Math.round(y)}in)` : "on:floor";
}

// ── Surface placement (e.g. "put the fruit bowl on the table") ────────────

export interface SurfacePlacementResult {
  ok: boolean;
  reason?: string;
  surface?: PlacedLike;
  position?: { x: number; y: number; z: number };
  rotation?: number;
}

/**
 * Deterministically places `item` flush on top of `surface`:
 *   y = surface.y + surface.height (exact top), footprint fully inside the
 *   surface top with `inset` margin, no overlap with items already resting on
 *   that surface. Tries center first, then a fixed grid ordered by distance
 *   from center. Never returns coordinates outside the surface.
 */
export function placeOnSurface(
  item: { id?: string; dimensions: { width: number; depth: number; height: number }; rotation?: number },
  surface: PlacedLike,
  objects: PlacedLike[],
  inset = 1,
): SurfacePlacementResult {
  const sr = rectOf(surface);
  // Keep the item's own orientation aligned with the surface.
  const rotation = normalizeQuarterTurn(item.rotation ?? surface.rotation ?? 0);
  const { spanX, spanZ } = spanOf(item.dimensions, rotation);
  if (spanX > sr.x1 - sr.x0 + 1e-6 || spanZ > sr.z1 - sr.z0 + 1e-6) {
    return {
      ok: false,
      surface,
      reason: `There isn't enough clear space on ${surface.name || "the surface"}: its top (${Math.round(sr.x1 - sr.x0)}x${Math.round(sr.z1 - sr.z0)}in) is smaller than the item (${spanX}x${spanZ}in).`,
    };
  }
  // Edge margin shrinks to zero for items that exactly fit the top.
  inset = Math.max(0, Math.min(inset, (sr.x1 - sr.x0 - spanX) / 2, (sr.z1 - sr.z0 - spanZ) / 2));
  const topY = topOf(surface);
  const resting = objects.filter(
    (o) => o.id !== item.id && o.id !== surface.id && findSupport(o, objects)?.id === surface.id,
  );
  const cx = (sr.x0 + sr.x1) / 2;
  const cz = (sr.z0 + sr.z1) / 2;
  const minX = sr.x0 + inset;
  const maxX = sr.x1 - inset - spanX;
  const minZ = sr.z0 + inset;
  const maxZ = sr.z1 - inset - spanZ;
  const candidates: Array<{ x: number; z: number; d: number }> = [];
  const step = 2;
  for (let x = minX; x <= maxX + 1e-6; x += step) {
    for (let z = minZ; z <= maxZ + 1e-6; z += step) {
      candidates.push({ x, z, d: (x + spanX / 2 - cx) ** 2 + (z + spanZ / 2 - cz) ** 2 });
    }
  }
  candidates.push({ x: cx - spanX / 2, z: cz - spanZ / 2, d: -1 }); // exact center first
  candidates.sort((a, b) => a.d - b.d);
  for (const c of candidates) {
    const x = Math.round(Math.max(minX, Math.min(maxX, c.x)) * 10) / 10;
    const z = Math.round(Math.max(minZ, Math.min(maxZ, c.z)) * 10) / 10;
    const r: Rect = { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
    if (resting.some((o) => rectsOverlap(r, rectOf(o)))) continue;
    return { ok: true, surface, position: { x, y: topY, z }, rotation };
  }
  return {
    ok: false,
    surface,
    reason: `There isn't enough clear space left on ${surface.name || "the surface"} (other items already occupy its top).`,
  };
}

// ── Table + chairs on a side of the room ──────────────────────────────────

export interface DiningGroupPlan {
  ok: boolean;
  reason?: string;
  table?: { x: number; y: number; z: number; rotation: 0 | 90 | 180 | 270; spanX: number; spanZ: number };
  seats?: DiningChairPosition[];
  longAxis?: "north-south" | "east-west";
}

export interface DiningGroupInput {
  table: { catalogId?: string; name?: string; dimensions: { width: number; depth: number; height: number } };
  chair?: { width: number; depth: number; height: number };
  /** Number of chairs (defaults to the table's full layout). 0 = table only. */
  chairCount?: number;
  side: Side;
  room: RoomBounds;
  /** Objects to avoid (the table's own chairs / resting decor should be excluded by the caller). */
  obstacles: PlacedLike[];
  chairGap?: number;
  /** Space kept between the outermost chair back and the wall. */
  wallClearance?: number;
  /**
   * Where along the wall to start searching: "center" (default), "start"
   * (the west end of a north/south wall, the north end of an east/west wall)
   * or "end". Used for "table in the north-west corner".
   */
  anchor?: "center" | "start" | "end";
}

const FLOOR_BAND_TOP = 40; // anything whose base is above this cannot block floor furniture

function blocksFloor(o: PlacedLike): boolean {
  return (Number(o.position.y) || 0) < FLOOR_BAND_TOP && !isTabletopItem(o as any);
}

/**
 * Plans a table (+ chairs) on a side of the room with an explicit, deterministic
 * orientation contract:
 *   • east / west side  → table LONG axis runs North–South (spans along Z),
 *     chairs go on the table's East and West sides.
 *   • north / south side → LONG axis runs East–West (spans along X),
 *     chairs go on the North and South sides.
 * The whole group (table + chairs) is pushed off the wall by the chair depth
 * + gap + wall clearance so chairs on the wall side fit, kept inside the room,
 * centered along the wall, and slid along the wall in 2" steps to avoid
 * collisions. Returns ok:false with a concrete reason if it cannot fit.
 */
export function planDiningGroupOnSide(input: DiningGroupInput): DiningGroupPlan {
  const { table, side, room } = input;
  const chair = input.chair ?? { width: 20, depth: 20, height: 33 };
  const gap = input.chairGap ?? 4;
  const wallClearance = input.wallClearance ?? 6;
  const withChairs = (input.chairCount ?? 1) > 0;

  const w = table.dimensions.width;
  const d = table.dimensions.depth;
  const alongZ = side === "east" || side === "west";
  // Long axis parallel to the wall the user named.
  let rotation: 0 | 90 = 0;
  if (Math.abs(w - d) > 0.5) {
    const longIsWidth = w > d;
    rotation = alongZ ? (longIsWidth ? 90 : 0) : longIsWidth ? 0 : 90;
  }
  const { spanX, spanZ } = spanOf(table.dimensions, rotation);
  const sideOffset = withChairs ? chair.depth + gap + wallClearance : 2;

  // Perpendicular coordinate (distance from the named wall).
  let fixedX: number | undefined;
  let fixedZ: number | undefined;
  if (side === "east") fixedX = room.widthInches - sideOffset - spanX;
  if (side === "west") fixedX = sideOffset;
  if (side === "north") fixedZ = sideOffset;
  if (side === "south") fixedZ = room.lengthInches - sideOffset - spanZ;

  const wallLen = alongZ ? room.lengthInches : room.widthInches;
  const span = alongZ ? spanZ : spanX;
  if ((fixedX !== undefined && fixedX < 0) || (fixedZ !== undefined && fixedZ < 0) || span > wallLen) {
    return {
      ok: false,
      reason: `The room (${room.widthInches}x${room.lengthInches}in) is too small for ${table.name || "this table"}${withChairs ? " with chairs on both sides" : ""} on the ${side} side.`,
    };
  }

  const anchor = input.anchor ?? "center";
  const center = anchor === "start" ? 0 : anchor === "end" ? wallLen - span : (wallLen - span) / 2;
  const offsets: number[] = [0];
  for (let k = 2; k <= wallLen; k += 2) {
    if (anchor === "start") offsets.push(k);
    else if (anchor === "end") offsets.push(-k);
    else offsets.push(k, -k);
  }

  const blockers = input.obstacles.filter(blocksFloor);
  let lastReason = "";
  for (const off of offsets) {
    const along = Math.round(center + off);
    if (along < 0 || along + span > wallLen) continue;
    const x = fixedX !== undefined ? Math.round(fixedX) : along;
    const z = fixedZ !== undefined ? Math.round(fixedZ) : along;
    const tableRect: Rect = { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
    if (!rectInsideRoom(tableRect, room)) continue;

    let seats: DiningChairPosition[] = [];
    if (withChairs) {
      const all = getDiningChairPositions(
        { catalogId: table.catalogId, name: table.name, position: { x, y: 0, z }, dimensions: { width: w, depth: d }, rotation },
        { width: chair.width, depth: chair.depth },
        gap,
      );
      seats = input.chairCount !== undefined ? all.slice(0, input.chairCount) : all;
    }
    const seatRects = seats.map((s) => {
      const sp = spanOf({ width: chair.width, depth: chair.depth }, s.rotation);
      return { x0: s.x, x1: s.x + sp.spanX, z0: s.z, z1: s.z + sp.spanZ };
    });
    if (!seatRects.every((r) => rectInsideRoom(r, room))) {
      lastReason = "chairs would extend outside the room";
      continue;
    }
    const hit = blockers.find((o) => [tableRect, ...seatRects].some((r) => rectsOverlap(r, rectOf(o))));
    if (hit) {
      lastReason = `it would collide with ${hit.name || hit.catalogId}`;
      continue;
    }
    return {
      ok: true,
      table: { x, y: 0, z, rotation, spanX, spanZ },
      seats,
      longAxis: spanZ >= spanX ? "north-south" : "east-west",
    };
  }
  return {
    ok: false,
    reason: `No clear spot on the ${side} side fits ${table.name || "the table"}${withChairs ? " with its chairs" : ""} (${lastReason || "not enough space"}). Nothing was changed.`,
  };
}

// ── Keep resting items attached to their support when it moves ────────────

/**
 * When a supporting object (table, counter, island…) is moved, rotated or
 * resized, items resting on it in `prev` move with it rigidly:
 *   local offset from the support center is rotated by the support's rotation
 *   delta (THREE Y-rotation: x' = x·cosθ + z·sinθ, z' = −x·sinθ + z·cosθ),
 *   re-clamped inside the new top, and y snaps to the new top.
 * If the support was removed, resting items drop to the floor (y = 0).
 * Items the caller changed in the same update are left untouched.
 */
export function carryRestingItems<T extends PlacedLike>(prev: T[], next: T[]): T[] {
  if (prev === next || prev.length === 0) return next;
  const nextById = new Map(next.map((o) => [o.id, o]));
  if (prev.every((item) => !item.id || nextById.get(item.id) === item)) {
    return next;
  }
  const patches = new Map<string, T>();

  const poseChanged = (a: PlacedLike, b: PlacedLike) =>
    a.position.x !== b.position.x ||
    (a.position.y ?? 0) !== (b.position.y ?? 0) ||
    a.position.z !== b.position.z ||
    normalizeQuarterTurn(a.rotation) !== normalizeQuarterTurn(b.rotation) ||
    a.dimensions.width !== b.dimensions.width ||
    a.dimensions.depth !== b.dimensions.depth ||
    a.dimensions.height !== b.dimensions.height;

  for (const item of prev) {
    if (!item.id || !(isTabletopItem(item as any) || isCounterAppliance(item as any))) continue;
    const itemNext = nextById.get(item.id);
    if (!itemNext || itemNext !== item) continue; // deleted or changed by the caller
    const support = findSupport(item, prev);
    if (!support?.id) continue;
    const supportNext = nextById.get(support.id);
    if (supportNext && !poseChanged(support, supportNext)) continue;

    if (!supportNext) {
      patches.set(item.id, { ...item, position: { ...item.position, y: 0 } });
      continue;
    }
    const sPrev = rectOf(support);
    const sNext = rectOf(supportNext);
    const iRect = rectOf(item);
    const ox = (iRect.x0 + iRect.x1) / 2 - (sPrev.x0 + sPrev.x1) / 2;
    const oz = (iRect.z0 + iRect.z1) / 2 - (sPrev.z0 + sPrev.z1) / 2;
    const delta = normalizeQuarterTurn(supportNext.rotation) - normalizeQuarterTurn(support.rotation);
    const th = (delta * Math.PI) / 180;
    const rx = Math.round((ox * Math.cos(th) + oz * Math.sin(th)) * 100) / 100;
    const rz = Math.round((-ox * Math.sin(th) + oz * Math.cos(th)) * 100) / 100;
    const newRot = normalizeQuarterTurn((item.rotation || 0) + delta);
    const { spanX, spanZ } = spanOf(item.dimensions, newRot);
    let x = (sNext.x0 + sNext.x1) / 2 + rx - spanX / 2;
    let z = (sNext.z0 + sNext.z1) / 2 + rz - spanZ / 2;
    x = Math.max(sNext.x0, Math.min(sNext.x1 - spanX, x));
    z = Math.max(sNext.z0, Math.min(sNext.z1 - spanZ, z));
    patches.set(item.id, {
      ...item,
      rotation: newRot,
      position: { ...item.position, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, y: topOf(supportNext) },
    });
  }
  if (patches.size === 0) return next;
  return next.map((o) => (o.id && patches.has(o.id) ? (patches.get(o.id) as T) : o));
}

// ── Corners ───────────────────────────────────────────────────────────────

export type Corner = "north_west" | "north_east" | "south_west" | "south_east";

/**
 * Parses a corner in any word order / spelling: "northwest", "north-west",
 * "east north corner", "NE", "top left" (top = north, left = west), "north_west".
 * Returns undefined unless exactly one north/south AND one east/west term is present.
 */
export function parseCorner(raw?: string): Corner | undefined {
  const t = String(raw || "")
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\bnorth\s*(east|west)\b/g, "north $1")
    .replace(/\bsouth\s*(east|west)\b/g, "south $1")
    .trim();
  const compact = t.replace(/\s+/g, "");
  const abbrev: Record<string, Corner> = { nw: "north_west", ne: "north_east", sw: "south_west", se: "south_east", wn: "north_west", en: "north_east", ws: "south_west", es: "south_east" };
  if (abbrev[compact.replace(/corner$/, "")]) return abbrev[compact.replace(/corner$/, "")];
  const ns = new Set<string>();
  const ew = new Set<string>();
  for (const m of t.matchAll(/\b(north|south|east|west|top|bottom|left|right|upper|lower)\b/g)) {
    const w = m[1];
    if (w === "north" || w === "top" || w === "upper") ns.add("north");
    if (w === "south" || w === "bottom" || w === "lower") ns.add("south");
    if (w === "east" || w === "right") ew.add("east");
    if (w === "west" || w === "left") ew.add("west");
  }
  if (ns.size !== 1 || ew.size !== 1) return undefined;
  return `${[...ns][0]}_${[...ew][0]}` as Corner;
}

/** Finds a corner phrase inside free text ("put a plant in the east north corner"). */
export function findCornerInText(text?: string): Corner | undefined {
  const t = String(text || "").toLowerCase();
  const m =
    t.match(/\b((?:north|south|east|west|top|bottom|left|right)[\s-]*(?:north|south|east|west|top|bottom|left|right)?)[\s-]*corner\b/) ||
    t.match(/\bcorner\s+(?:of\s+the\s+room\s+)?(?:at|on|in|to)?\s*(?:the\s+)?((?:north|south|east|west)[\s-]*(?:north|south|east|west))\b/) ||
    t.match(/\b(n\.?\s?[ew]\.?|s\.?\s?[ew]\.?)\s+corner\b/);
  return m ? parseCorner(m[1].replace(/\./g, "")) : undefined;
}

export function cornerWalls(c: Corner): { ns: "north" | "south"; ew: "east" | "west" } {
  const [ns, ew] = c.split("_") as ["north" | "south", "east" | "west"];
  return { ns, ew };
}

export interface CornerOpening {
  wall: string;
  offsetInches?: number;
  widthInches?: number;
  sillHeightInches?: number;
  heightInches?: number;
  type?: string;
}

export interface CornerPlacementInput {
  item: { name?: string; dimensions: { width: number; depth: number; height: number } };
  corner: Corner;
  room: RoomBounds;
  objects: PlacedLike[];
  /** "floor" items stand in the corner; "wall" items hang on one of the two corner walls. */
  mount: "floor" | "wall";
  /** Elevation of the item base for wall-mounted items (e.g. 54 for upper cabinets). */
  elevation?: number;
  /** Which of the two corner walls a wall-mounted item hangs on (default: the north/south wall). */
  wall?: "north" | "south" | "east" | "west";
  /** Distance kept from each wall (0 for cabinets that sit flush). */
  gap?: number;
  openings?: CornerOpening[];
  /** How far from the exact corner the search may slide, in inches. */
  maxSlide?: number;
}

export interface CornerPlacement {
  ok: boolean;
  reason?: string;
  x?: number;
  y?: number;
  z?: number;
  rotation?: 0 | 90 | 180 | 270;
  wall?: "north" | "south" | "east" | "west";
  /** Inches the item had to slide away from the exact corner to avoid something. */
  slid?: number;
}

/**
 * Deterministic corner placement (coordinate contract at the top of this file).
 *  - Floor items: footprint touches both corner walls (minus `gap`); the item faces
 *    into the room (north corners → rot 0 facing south, south corners → rot 180).
 *    If the exact corner is taken it slides diagonally / along the walls in 2"
 *    steps, nearest first, up to `maxSlide`.
 *  - Wall items: hung on the chosen corner wall with the back against it, at the
 *    corner end, sliding along that wall away from the corner to avoid other
 *    wall-band items and doors/windows.
 * Returns ok:false with the blocking item when nothing fits; it never overlaps.
 */
export function planCornerPlacement(input: CornerPlacementInput): CornerPlacement {
  const { item, corner, room, mount } = input;
  const W = room.widthInches;
  const L = room.lengthInches;
  const gap = input.gap ?? 2;
  const maxSlide = input.maxSlide ?? 60;
  const { ns, ew } = cornerWalls(corner);
  const name = item.name || "the item";

  if (mount === "floor") {
    const rotation: 0 | 180 = ns === "north" ? 0 : 180;
    const { spanX, spanZ } = spanOf(item.dimensions, rotation);
    if (spanX + 2 * gap > W || spanZ + 2 * gap > L) {
      return { ok: false, reason: `${name} is larger than the room.` };
    }
    const baseX = ew === "west" ? gap : W - gap - spanX;
    const baseZ = ns === "north" ? gap : L - gap - spanZ;
    const dirX = ew === "west" ? 1 : -1;
    const dirZ = ns === "north" ? 1 : -1;
    const blockers = input.objects.filter(blocksFloor);
    const candidates: Array<{ dx: number; dz: number; d: number }> = [];
    for (let dx = 0; dx <= maxSlide; dx += 2) {
      for (let dz = 0; dz <= maxSlide; dz += 2) candidates.push({ dx, dz, d: Math.hypot(dx, dz) });
    }
    candidates.sort((a, b) => a.d - b.d || a.dx + a.dz - (b.dx + b.dz));
    let firstHit: PlacedLike | undefined;
    for (const c of candidates) {
      const x = Math.round(baseX + dirX * c.dx);
      const z = Math.round(baseZ + dirZ * c.dz);
      const r: Rect = { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
      if (!rectInsideRoom(r, room)) continue;
      const hit = blockers.find((o) => rectsOverlap(r, rectOf(o)));
      if (hit) {
        firstHit = firstHit || hit;
        continue;
      }
      return { ok: true, x, y: 0, z, rotation, slid: Math.round(c.d) };
    }
    return {
      ok: false,
      reason: `The ${corner.replace("_", "-")} corner is occupied${firstHit ? ` by ${firstHit.name || firstHit.catalogId} [id:${firstHit.id}]` : ""}, and there is no free spot within ${maxSlide}in of it. Nothing was changed.`,
    };
  }

  // Wall-mounted
  const wall = input.wall && (input.wall === ns || input.wall === ew) ? input.wall : ns;
  const rotation: 0 | 90 | 180 | 270 = wall === "north" ? 0 : wall === "south" ? 180 : wall === "west" ? 90 : 270;
  const { spanX, spanZ } = spanOf(item.dimensions, rotation);
  const y = input.elevation ?? 50;
  const h = item.dimensions.height;
  const alongX = wall === "north" || wall === "south";
  const wallLen = alongX ? W : L;
  const span = alongX ? spanX : spanZ;
  if (span + gap > wallLen) return { ok: false, reason: `${name} is wider than the ${wall} wall.` };
  // Which end of this wall is the corner?
  const cornerAtStart = alongX ? ew === "west" : ns === "north";
  const fixedX = wall === "west" ? 0 : wall === "east" ? W - spanX : undefined;
  const fixedZ = wall === "north" ? 0 : wall === "south" ? L - spanZ : undefined;
  const bandBlockers = input.objects.filter((o) => {
    const oy = Number(o.position.y) || 0;
    const oh = Number(o.dimensions?.height) || 0;
    return oy < y + h - 0.5 && oy + oh > y + 0.5 && !isTabletopItem(o as any);
  });
  const openings = (input.openings || []).filter((op) => op.wall === wall);
  let firstHit = "";
  for (let k = 0; k <= Math.min(maxSlide * 2, wallLen); k += 2) {
    const along = cornerAtStart ? gap + k : wallLen - gap - span - k;
    if (along < 0 || along + span > wallLen) break;
    const x = fixedX !== undefined ? Math.round(fixedX) : Math.round(along);
    const z = fixedZ !== undefined ? Math.round(fixedZ) : Math.round(along);
    const r: Rect = { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
    const hit = bandBlockers.find((o) => rectsOverlap(r, rectOf(o)));
    if (hit) {
      firstHit = firstHit || `${hit.name || hit.catalogId} [id:${hit.id}]`;
      continue;
    }
    const a0 = alongX ? x : z;
    const opHit = openings.find((op) => {
      const sill = op.sillHeightInches ?? (op.type === "window" ? 36 : 0);
      const top = sill + (op.heightInches ?? (op.type === "window" ? 48 : 84));
      const o0 = op.offsetInches ?? 0;
      const o1 = o0 + (op.widthInches ?? 36);
      return a0 < o1 && a0 + span > o0 && y < top && y + h > sill;
    });
    if (opHit) {
      firstHit = firstHit || `the ${opHit.type || "opening"} on the ${wall} wall`;
      continue;
    }
    return { ok: true, x, y, z, rotation, wall, slid: k };
  }
  return {
    ok: false,
    reason: `No free space on the ${wall} wall at the ${corner.replace("_", "-")} corner${firstHit ? ` (blocked by ${firstHit})` : ""}. Nothing was changed.`,
  };
}

// ── Counter / surface placement near a point (e.g. a room corner) ─────────

/** Small appliances that sit on a counter (never the floor): microwave, toaster, coffee maker. */
export function isCounterAppliance(o: { category?: string; catalogId?: string; name?: string; renderType?: string }): boolean {
  const rt = String((o as any).renderType || "").toLowerCase();
  if (rt === "appliance_microwave") return true;
  if (String(o.category || "").toLowerCase() !== "appliance") return false;
  return /micro|toaster|coffee|espresso/.test(`${o.catalogId || ""} ${o.name || ""}`.toLowerCase());
}

/** Items that belong ON a counter/table: tabletop decor and countertop appliances. */
export function needsSurface(o: { category?: string; catalogId?: string; name?: string; renderType?: string }): boolean {
  return isTabletopItem(o) || isCounterAppliance(o);
}

export interface CounterPlacementInput {
  item: { id?: string; name?: string; dimensions: { width: number; depth: number; height: number } };
  /** Candidate support surfaces (the caller filters by kind: counters, tables …). */
  supports: PlacedLike[];
  /** Every object in the room, for collision checks. */
  objects: PlacedLike[];
  /** The placement is pulled as close as possible to this point (a room corner, a surface center…). */
  target: { x: number; z: number };
  /** The item must be within this many inches of the target (default: unlimited). */
  maxDistance?: number;
  /** Margin kept from the counter's outer edges (default 1"). */
  inset?: number;
}

export interface CounterPlacement {
  ok: boolean;
  reason?: string;
  position?: { x: number; y: number; z: number };
  rotation?: 0 | 90 | 180 | 270;
  /** The support under the item's center. */
  surface?: PlacedLike;
}

const rectDistance = (p: { x: number; z: number }, r: Rect) => {
  const dx = Math.max(r.x0 - p.x, 0, p.x - r.x1);
  const dz = Math.max(r.z0 - p.z, 0, p.z - r.z1);
  return Math.hypot(dx, dz);
};

/**
 * Places an item flush on a counter run / table top as close as possible to
 * `target`. Adjacent supports of the same height are treated as ONE continuous
 * top, so a 30" microwave can straddle two 24" base cabinets. The item:
 *  - is fully supported (every sampled point of its footprint, plus `inset`, is
 *    over a support, all at the same top height ±0.6"), so it never overhangs;
 *  - rests at exactly that top (y), facing the same way as the nearest support;
 *  - does not intersect anything in its height band (other counter items,
 *    sinks, hoods, low wall cabinets…).
 * Returns ok:false with a concrete reason instead of guessing.
 */
export function placeOnCounterNear(input: CounterPlacementInput): CounterPlacement {
  const { item, target } = input;
  const inset = input.inset ?? 1;
  const maxDistance = input.maxDistance ?? Infinity;
  const name = item.name || "the item";
  const supports = input.supports.filter((s) => s && s.id !== item.id);
  if (supports.length === 0) return { ok: false, reason: `There is no surface to place ${name} on.` };

  const ranked = supports
    .map((s) => ({ s, r: rectOf(s), d: rectDistance(target, rectOf(s)) }))
    .sort((a, b) => a.d - b.d);
  const nearest = ranked[0];
  if (nearest.d > maxDistance) {
    return { ok: false, reason: `There is no surface within ${Math.round(maxDistance)}in of that spot.` };
  }
  const rotation = normalizeQuarterTurn(nearest.s.rotation ?? 0);
  const { spanX, spanZ } = spanOf(item.dimensions, rotation);
  const h = Number(item.dimensions.height) || 0;
  const pool = ranked.filter((c) => c.d <= maxDistance + Math.max(spanX, spanZ) + 48).map((c) => c);
  const supportIds = new Set(supports.map((s) => s.id));

  const topAt = (px: number, pz: number): number | undefined => {
    let top: number | undefined;
    for (const c of pool) {
      if (px >= c.r.x0 - 1e-6 && px <= c.r.x1 + 1e-6 && pz >= c.r.z0 - 1e-6 && pz <= c.r.z1 + 1e-6) {
        const t = topOf(c.s);
        if (top === undefined || t > top) top = t;
      }
    }
    return top;
  };
  const samples = (a: number, b: number) => {
    const n = Math.max(1, Math.ceil((b - a) / 3));
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  };
  const supportedTop = (r: Rect): number | undefined => {
    let top: number | undefined;
    for (const sx of samples(r.x0 - inset, r.x1 + inset)) {
      for (const sz of samples(r.z0 - inset, r.z1 + inset)) {
        const t = topAt(sx, sz);
        if (t === undefined) return undefined;
        if (top === undefined) top = t;
        else if (Math.abs(t - top) > 0.6) return undefined;
      }
    }
    return top;
  };

  const bx0 = Math.min(...pool.map((c) => c.r.x0));
  const bx1 = Math.max(...pool.map((c) => c.r.x1));
  const bz0 = Math.min(...pool.map((c) => c.r.z0));
  const bz1 = Math.max(...pool.map((c) => c.r.z1));
  const candidates: Array<{ x: number; z: number; d: number; dc: number }> = [];
  for (let x = bx0 + inset; x + spanX <= bx1 - inset + 1e-6; x += 1) {
    for (let z = bz0 + inset; z + spanZ <= bz1 - inset + 1e-6; z += 1) {
      const r: Rect = { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
      const d = rectDistance(target, r);
      if (d > maxDistance) continue;
      candidates.push({ x, z, d, dc: Math.hypot(x + spanX / 2 - target.x, z + spanZ / 2 - target.z) });
    }
  }
  candidates.sort((a, b) => a.d - b.d || a.dc - b.dc);

  let blocker: PlacedLike | undefined;
  for (const c of candidates) {
    const x = Math.round(c.x * 2) / 2;
    const z = Math.round(c.z * 2) / 2;
    const r: Rect = { x0: x, x1: x + spanX, z0: z, z1: z + spanZ };
    const y = supportedTop(r);
    if (y === undefined) continue;
    const hit = input.objects.find((o) => {
      if (!o || o.id === item.id || supportIds.has(o.id)) return false;
      const oy = Number(o.position.y) || 0;
      const oh = Number(o.dimensions?.height) || 0;
      if (!(oy < y + h - 0.5 && oy + oh > y + 0.5)) return false;
      return rectsOverlap(r, rectOf(o));
    });
    if (hit) {
      blocker = blocker || hit;
      continue;
    }
    const cx = x + spanX / 2;
    const cz = z + spanZ / 2;
    const surface =
      pool.find((p) => cx >= p.r.x0 && cx <= p.r.x1 && cz >= p.r.z0 && cz <= p.r.z1 && Math.abs(topOf(p.s) - y) <= 0.6)?.s ??
      nearest.s;
    return { ok: true, position: { x, y, z }, rotation, surface };
  }
  return {
    ok: false,
    reason: blocker
      ? `There isn't enough clear counter space there: ${blocker.name || blocker.catalogId} [id:${blocker.id}] is in the way. Nothing was changed.`
      : `There isn't a continuous counter large enough for ${name} (${spanX}x${spanZ}in) there. Nothing was changed.`,
  };
}

/** The room point of a corner (north = z 0, west = x 0). */
export function cornerPoint(corner: Corner, room: RoomBounds): { x: number; z: number } {
  const { ns, ew } = cornerWalls(corner);
  return { x: ew === "west" ? 0 : room.widthInches, z: ns === "north" ? 0 : room.lengthInches };
}

// ── Free slot along a wall (paintings, mirrors, shelves, anything on a wall) ──

export interface WallSlotInput {
  item: { id?: string; name?: string; dimensions: { width: number; depth: number; height: number } };
  wall: Side;
  room: RoomBounds;
  objects: PlacedLike[];
  openings?: CornerOpening[];
  /** Base height of the item (0 for floor items, 50 for art, 54 for upper cabinets). */
  elevation: number;
  /** Clear space kept to neighbours along the wall (default 6" — art never touches art). */
  gap?: number;
  /** Preferred start position along the wall (x for north/south, z for east/west). Default: centered. */
  preferAlong?: number;
  /** Ids that must not count as obstacles (the item itself, things resting on it). */
  ignoreIds?: string[];
}

export interface WallSlot {
  ok: boolean;
  reason?: string;
  x?: number;
  z?: number;
  rotation?: 0 | 90 | 180 | 270;
  /** How far the slot is from the preferred position, in inches. */
  shifted?: number;
}

/**
 * Deterministic, collision-free slot on a wall. The item's back is against the
 * wall (north rot 0, south 180, west 90, east 270). Starting at the preferred
 * position (default: wall center) it searches outward in 2" steps and returns
 * the first spot where nothing in its height band overlaps it (other art,
 * mirrors, shelves, cabinets, appliances…) with `gap` inches of clear space on
 * each side, and where it does not cover a window or door. Never overlaps;
 * returns ok:false with the reason when the wall is full.
 */
export function findWallSlot(input: WallSlotInput): WallSlot {
  const { item, wall, room } = input;
  const W = room.widthInches;
  const L = room.lengthInches;
  const gap = input.gap ?? 6;
  const y = input.elevation;
  const h = Number(item.dimensions.height) || 0;
  const rotation: 0 | 90 | 180 | 270 = wall === "north" ? 0 : wall === "south" ? 180 : wall === "west" ? 90 : 270;
  const { spanX, spanZ } = spanOf(item.dimensions, rotation);
  const alongX = wall === "north" || wall === "south";
  const wallLen = alongX ? W : L;
  const span = alongX ? spanX : spanZ;
  if (span > wallLen) return { ok: false, reason: `${item.name || "The item"} is wider than the ${wall} wall.` };
  const fixedX = wall === "west" ? 0 : wall === "east" ? W - spanX : undefined;
  const fixedZ = wall === "north" ? 0 : wall === "south" ? L - spanZ : undefined;

  const ignore = new Set([item.id, ...(input.ignoreIds || [])].filter(Boolean) as string[]);
  const blockers = input.objects.filter((o) => {
    if (!o || (o.id !== undefined && ignore.has(o.id))) return false;
    const oy = Number(o.position.y) || 0;
    const oh = Number(o.dimensions?.height) || 0;
    return oy < y + h - 0.5 && oy + oh > y + 0.5;
  });
  const openings = (input.openings || []).filter((op) => op.wall === wall);

  const maxStart = wallLen - span;
  const preferred = Math.max(0, Math.min(maxStart, input.preferAlong ?? maxStart / 2));
  const offsets: number[] = [0];
  for (let k = 2; k <= wallLen; k += 2) offsets.push(k, -k);

  let firstBlock = "";
  for (const off of offsets) {
    const along = Math.round(preferred + off);
    if (along < 0 || along > maxStart) continue;
    const x = fixedX !== undefined ? Math.round(fixedX) : along;
    const z = fixedZ !== undefined ? Math.round(fixedZ) : along;
    // Footprint widened by `gap` along the wall: neighbours keep clear space.
    const r: Rect = alongX
      ? { x0: x - gap, x1: x + spanX + gap, z0: z, z1: z + spanZ }
      : { x0: x, x1: x + spanX, z0: z - gap, z1: z + spanZ + gap };
    const hit = blockers.find((o) => rectsOverlap(r, rectOf(o)));
    if (hit) {
      firstBlock = firstBlock || `${hit.name || hit.catalogId} [id:${hit.id}]`;
      continue;
    }
    const opHit = openings.find((op) => {
      const sill = op.sillHeightInches ?? (op.type === "window" ? 36 : 0);
      const top = sill + (op.heightInches ?? (op.type === "window" ? 48 : 84));
      const o0 = op.offsetInches ?? 0;
      const o1 = o0 + (op.widthInches ?? 36);
      return along < o1 + 2 && along + span > o0 - 2 && y < top && y + h > sill;
    });
    if (opHit) {
      firstBlock = firstBlock || `the ${opHit.type || "opening"}`;
      continue;
    }
    return { ok: true, x, z, rotation, shifted: Math.abs(along - Math.round(preferred)) };
  }
  return {
    ok: false,
    reason: `The ${wall} wall has no free space for ${item.name || "this item"} at ${Math.round(y)}in${firstBlock ? ` (blocked by ${firstBlock})` : ""}. Nothing was changed.`,
  };
}

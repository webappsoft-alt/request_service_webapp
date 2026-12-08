/**
 * Shared, deterministic scene geometry helpers used by the AI tool handlers and
 * by the room-state summaries sent to the model (chat + voice).
 *
 * Conventions (matching project-context addObject):
 *  - position.{x,z} is the min corner of the footprint in room inches.
 *  - rotation 90/270 swaps the footprint's width/depth.
 *  - north wall: z = 0, south wall: z = lengthInches,
 *    west wall: x = 0, east wall: x = widthInches.
 */
import { isChimneyItem, isWallCabinetItem } from "@/modules/kitchen-rooms/lib/object-stacking";
import { supportStatus, spanOf } from "@/modules/kitchen-rooms/lib/spatial/placement";

export type CardinalWall = "north" | "south" | "east" | "west";

export type ObjectKind =
  | "hood"
  | "wall_cabinet"
  | "base_cabinet"
  | "tall_cabinet"
  | "island"
  | "appliance"
  | "sink"
  | "furniture"
  | "decor"
  | "other";

export interface RoomDims {
  widthInches: number;
  lengthInches: number;
  heightInches?: number;
}

const WALL_TOLERANCE = 8;

export function classifyObject(o: any): ObjectKind {
  if (!o) return "other";
  const cat = String(o.category || "").toLowerCase();
  const cid = String(o.catalogId || "").toLowerCase();
  if (isChimneyItem(o)) return "hood";
  if (isWallCabinetItem(o)) return "wall_cabinet";
  if (cat === "tall_cabinet" || cid.startsWith("tall-")) return "tall_cabinet";
  if (cat === "island_cabinet" || cid.startsWith("island-")) return "island";
  if (cat === "base_cabinet" || cid.startsWith("base-")) return "base_cabinet";
  if (cat === "sink_faucet" || cid.includes("sink")) return "sink";
  if (cat === "appliance") return "appliance";
  if (cat === "furniture") return "furniture";
  if (cat === "decor") return "decor";
  return "other";
}

export function footprint(o: any) {
  const rot = ((Number(o?.rotation) || 0) % 360 + 360) % 360;
  const swapped = rot === 90 || rot === 270;
  const w = Number(o?.dimensions?.width) || 24;
  const d = Number(o?.dimensions?.depth) || 24;
  const h = Number(o?.dimensions?.height) || 30;
  const x = Number(o?.position?.x) || 0;
  const z = Number(o?.position?.z) || 0;
  const y = Number(o?.position?.y) || 0;
  const spanX = swapped ? d : w;
  const spanZ = swapped ? w : d;
  return { x0: x, x1: x + spanX, z0: z, z1: z + spanZ, y0: y, y1: y + h, rot };
}

/** Which perimeter wall an object is mounted/placed against, or undefined (free-standing). */
export function getObjectWall(o: any, dims: RoomDims): CardinalWall | undefined {
  const f = footprint(o);
  const near: CardinalWall[] = [];
  if (f.z0 <= WALL_TOLERANCE) near.push("north");
  if (f.z1 >= dims.lengthInches - WALL_TOLERANCE) near.push("south");
  if (f.x0 <= WALL_TOLERANCE) near.push("west");
  if (f.x1 >= dims.widthInches - WALL_TOLERANCE) near.push("east");
  if (near.length === 0) return undefined;
  if (near.length === 1) return near[0];
  // Corner: the rotation tells which wall the item's back faces.
  const byRot: Record<number, CardinalWall> = { 0: "north", 180: "south", 90: "west", 270: "east" };
  const rotWall = byRot[f.rot];
  if (rotWall && near.includes(rotWall)) return rotWall;
  return near[0];
}

/** Interval [start, end] of the object measured along the given wall. */
export function alongWallRange(o: any, wall: CardinalWall): [number, number] {
  const f = footprint(o);
  return wall === "north" || wall === "south" ? [f.x0, f.x1] : [f.z0, f.z1];
}

export function rangesOverlap(a: [number, number], b: [number, number], slack = 0.5): boolean {
  return a[0] < b[1] - slack && a[1] > b[0] + slack;
}

/**
 * Objects of the given kinds on the same wall as `target` whose span along the
 * wall overlaps the target's span (and, when `requireVerticalOverlap`, whose
 * elevation band overlaps too).
 */
export function findOverlappingOnWall(
  target: any,
  objects: any[],
  dims: RoomDims,
  opts: { kinds?: ObjectKind[]; requireVerticalOverlap?: boolean } = {},
): any[] {
  const wall = getObjectWall(target, dims);
  if (!wall) return [];
  const tRange = alongWallRange(target, wall);
  const tf = footprint(target);
  return objects.filter((o) => {
    if (!o || o.id === target.id) return false;
    if (opts.kinds && !opts.kinds.includes(classifyObject(o))) return false;
    if (getObjectWall(o, dims) !== wall) return false;
    if (!rangesOverlap(alongWallRange(o, wall), tRange)) return false;
    if (opts.requireVerticalOverlap) {
      const of = footprint(o);
      if (!(of.y0 < tf.y1 - 0.5 && of.y1 > tf.y0 + 0.5)) return false;
    }
    return true;
  });
}

/** Map free text (singular or plural) to an object kind, if it names one. */
export function kindFromText(text: string): ObjectKind | "any_cabinet" | undefined {
  // "north wall cabinets" means cabinets ON the north wall, not "wall cabinets".
  const t = String(text || "")
    .toLowerCase()
    .replace(/\b(north|south|east|west|left|right|top|bottom|front|back)\s+(wall|side)\b/g, "$1");
  if (/\b(upper|wall|hanging|overhead)[\s-]*(cabinets?|cupboards?|units?)\b/.test(t) || /\buppers\b/.test(t))
    return "wall_cabinet";
  if (/\b(base|lower|floor)[\s-]*(cabinets?|cupboards?|units?)\b/.test(t) || /\blowers\b/.test(t))
    return "base_cabinet";
  if (/\b(tall|pantry)[\s-]*(cabinets?|units?)?\b/.test(t)) return "tall_cabinet";
  if (/\bislands?\b/.test(t)) return "island";
  if (/\bsinks?\b/.test(t)) return "sink";
  if (/\b(cabinets?|cupboards?)\b/.test(t)) return "any_cabinet";
  // Checked last: "cabinets over the chimney" targets cabinets, not the chimney.
  if (/\b(hoods?|chimneys?|range\s*hoods?|vents?)\b/.test(t)) return "hood";
  return undefined;
}

export function matchesKind(o: any, kind: ObjectKind | "any_cabinet"): boolean {
  const k = classifyObject(o);
  if (kind === "any_cabinet") return k === "wall_cabinet" || k === "base_cabinet" || k === "tall_cabinet" || k === "island";
  return k === kind;
}

export function normalizeWallWord(raw?: string): CardinalWall | undefined {
  const t = String(raw || "").toLowerCase();
  if (/\bnorth\b|\btop\b/.test(t)) return "north";
  if (/\bsouth\b|\bbottom\b/.test(t)) return "south";
  if (/\beast\b|\bright\b/.test(t)) return "east";
  if (/\bwest\b|\bleft\b/.test(t)) return "west";
  return undefined;
}

/** One compact, unambiguous line per object for the model's room state. */
export function describeObjectForAI(o: any, dims: RoomDims, all?: any[]): string {
  const f = footprint(o);
  const kind = classifyObject(o);
  const wall = getObjectWall(o, dims);
  const r = (n: number) => Math.round(n);
  const along = wall ? alongWallRange(o, wall) : undefined;
  const loc = wall
    ? `wall:${wall} along:${r(along![0])}-${r(along![1])}in`
    : `free-standing x:${r(f.x0)}-${r(f.x1)} z:${r(f.z0)}-${r(f.z1)}`;
  const support = all ? supportStatus(o, all) : "";
  const isTableLike = o.subcategory === "table" || /dining-table|table-/.test(String(o.catalogId || ""));
  const sp = spanOf({ width: Number(o.dimensions?.width) || 0, depth: Number(o.dimensions?.depth) || 0 }, o.rotation);
  const axis = isTableLike && Math.abs(sp.spanX - sp.spanZ) > 0.5 ? ` | long-axis:${sp.spanZ > sp.spanX ? "north-south" : "east-west"}` : "";
  return `[id:${o.id}] ${o.name} | kind:${kind} | catalogId:${o.catalogId || "-"} | ${loc} | elevation:${r(f.y0)}-${r(f.y1)}in | ${r(o.dimensions?.width || 0)}W x ${r(o.dimensions?.height || 0)}H x ${r(o.dimensions?.depth || 0)}D | rot:${f.rot}${axis}${support ? ` | ${support}` : ""}`;
}

export function describeSceneForAI(objects: any[], dims: RoomDims): string {
  if (!Array.isArray(objects) || objects.length === 0) return "No items placed yet.";
  return objects.map((o) => describeObjectForAI(o, dims, objects)).join("\n");
}

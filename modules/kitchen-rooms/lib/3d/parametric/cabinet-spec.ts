/**
 * Spec for an AI-generated cabinet. Same contract as the ceiling and door
 * specs: the LLM fills the schema, the image is drawn from it, a vision pass
 * corrects it against the finished image, and build-cabinet.ts turns it into
 * geometry (carcass, toe kick or legs, drawer and door fronts with their
 * profiles, glass, open shelves, hardware, countertop, crown).
 *
 * The front is described as horizontal zones, top to bottom; each zone holds
 * 1-4 equal fronts side by side. That covers drawer bases, sink bases, door
 * bases with a drawer over the doors, glass uppers, open shelving, pantries
 * and islands.
 */
import { B, E, I, N, S, bool, hex, int, num, pick, str, strict } from "./architectural-spec";

export const CABINET_CATEGORIES = ["base", "wall", "tall", "island"] as const;
export const CABINET_FRONT_STYLES = [
  "shaker",
  "slim_shaker",
  "slab",
  "raised_panel",
  "beaded_shaker",
  "beadboard",
  "fluted",
  "louvered",
  "cathedral_arch",
] as const;
export const CABINET_ZONE_KINDS = ["drawer", "door", "glass_door", "open"] as const;
export const CABINET_HARDWARE = ["bar_pull", "knob", "cup_pull", "edge_pull", "none"] as const;
export const CABINET_BASES = ["toe_kick", "legs", "none"] as const;
export const CABINET_MATERIALS = ["painted", "stained_wood"] as const;
export const CABINET_OVERLAYS = ["full", "inset"] as const;
export const COUNTERTOP_MATERIALS = ["stone", "wood", "solid"] as const;
export const CABINET_GLASS = ["clear", "frosted", "reeded"] as const;
export const CABINET_SINK_MATERIALS = ["stainless_steel", "white_ceramic", "black_composite"] as const;

export interface CabinetZone {
  kind: (typeof CABINET_ZONE_KINDS)[number];
  /** Relative height of this zone. */
  heightRatio: number;
  /** Fronts side by side in this zone (drawers or doors), 1-4. */
  columns: number;
  /** Shelves visible behind glass or in an open zone. */
  shelves: number;
}

export interface CabinetSpec {
  version: 1;
  name: string;
  description: string;
  category: (typeof CABINET_CATEGORIES)[number];
  /** Cabinet box incl. toe kick / legs, excl. countertop and crown, inches. */
  width: number;
  height: number;
  depth: number;
  zones: CabinetZone[];
  frontStyle: (typeof CABINET_FRONT_STYLES)[number];
  overlay: (typeof CABINET_OVERLAYS)[number];
  finishColor: string;
  finishMaterial: (typeof CABINET_MATERIALS)[number];
  interiorColor: string;
  glassType: (typeof CABINET_GLASS)[number];
  /** Muntin grid in each glass front (1x1 = plain glass). */
  glassMuntinCols: number;
  glassMuntinRows: number;
  hardware: (typeof CABINET_HARDWARE)[number];
  hardwareColor: string;
  /** Bar / edge pull length, inches. */
  pullLength: number;
  base: (typeof CABINET_BASES)[number];
  baseHeight: number;
  countertop: boolean;
  countertopColor: string;
  countertopMaterial: (typeof COUNTERTOP_MATERIALS)[number];
  countertopThickness: number;
  sinkBasins: 0 | 1 | 2;
  sinkMaterial: (typeof CABINET_SINK_MATERIALS)[number];
  faucet: boolean;
  /** Island: countertop overhang at the back for seating, inches. */
  seatingOverhang: number;
  crown: boolean;
}

const SIZE: Record<CabinetSpec["category"], { w: [number, number, number]; h: [number, number, number]; d: [number, number, number] }> = {
  base: { w: [9, 30, 60], h: [28, 34.5, 38], d: [12, 24, 30] },
  wall: { w: [9, 30, 60], h: [12, 30, 48], d: [9, 12, 24] },
  tall: { w: [12, 24, 48], h: [72, 90, 108], d: [12, 24, 30] },
  island: { w: [30, 72, 144], h: [28, 34.5, 42], d: [24, 36, 60] },
};

export function cabinetSizeRanges(category: CabinetSpec["category"]) {
  return SIZE[category];
}

function sanitizeZone(raw: unknown): CabinetZone | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = pick(r.kind, CABINET_ZONE_KINDS, "door");
  return {
    kind,
    heightRatio: num(r.heightRatio, 0.1, 1, 10),
    columns: int(r.columns, 1, 1, 4),
    shelves: int(r.shelves, 0, kind === "open" || kind === "glass_door" ? 1 : 0, 6),
  };
}

function defaultZones(category: CabinetSpec["category"]): CabinetZone[] {
  switch (category) {
    case "wall":
      return [{ kind: "door", heightRatio: 1, columns: 2, shelves: 0 }];
    case "tall":
      return [
        { kind: "door", heightRatio: 1, columns: 2, shelves: 0 },
        { kind: "door", heightRatio: 2.2, columns: 2, shelves: 0 },
      ];
    default:
      return [
        { kind: "drawer", heightRatio: 0.22, columns: 1, shelves: 0 },
        { kind: "door", heightRatio: 0.78, columns: 2, shelves: 0 },
      ];
  }
}

export function sanitizeCabinetSpec(input: unknown, fallbackName?: string): CabinetSpec {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const category = pick(r.category, CABINET_CATEGORIES, "base");
  const sz = SIZE[category];
  const zonesRaw = Array.isArray(r.zones) ? r.zones : [];
  let zones = zonesRaw.map(sanitizeZone).filter((z): z is CabinetZone => Boolean(z)).slice(0, 8);
  if (!zones.length) zones = defaultZones(category);
  const floorStanding = category !== "wall";
  const base = floorStanding ? pick(r.base, CABINET_BASES, "toe_kick") : "none";
  const width = num(r.width, sz.w[0], sz.w[1], sz.w[2]);
  const countertop = category === "base" || category === "island" ? bool(r.countertop, true) : false;
  const requestedSinkBasins = int(r.sinkBasins, 0, 0, 2);
  const sinkBasins: CabinetSpec["sinkBasins"] =
    countertop && requestedSinkBasins > 0 && width >= 18
      ? requestedSinkBasins > 1 && width >= 30
        ? 2
        : 1
      : 0;
  return {
    version: 1,
    name: str(r.name, fallbackName || "Custom Cabinet", 60),
    description: str(r.description, "", 400),
    category,
    width,
    height: num(r.height, sz.h[0], sz.h[1], sz.h[2]),
    depth: num(r.depth, sz.d[0], sz.d[1], sz.d[2]),
    zones,
    frontStyle: pick(r.frontStyle, CABINET_FRONT_STYLES, "shaker"),
    overlay: pick(r.overlay, CABINET_OVERLAYS, "full"),
    finishColor: hex(r.finishColor, "#f2f0ea"),
    finishMaterial: pick(r.finishMaterial, CABINET_MATERIALS, "painted"),
    interiorColor: hex(r.interiorColor, hex(r.finishColor, "#f2f0ea")),
    glassType: pick(r.glassType, CABINET_GLASS, "clear"),
    glassMuntinCols: int(r.glassMuntinCols, 1, 1, 4),
    glassMuntinRows: int(r.glassMuntinRows, 1, 1, 6),
    hardware: pick(r.hardware, CABINET_HARDWARE, "bar_pull"),
    hardwareColor: hex(r.hardwareColor, "#b08d57"),
    pullLength: num(r.pullLength, 1, 6, 18),
    base,
    baseHeight: base === "none" ? 0 : num(r.baseHeight, base === "legs" ? 3 : 2.5, base === "legs" ? 6 : 4, base === "legs" ? 12 : 6),
    countertop,
    countertopColor: hex(r.countertopColor, "#eeeeea"),
    countertopMaterial: pick(r.countertopMaterial, COUNTERTOP_MATERIALS, "stone"),
    countertopThickness: num(r.countertopThickness, 0.75, 1.25, 3),
    sinkBasins,
    sinkMaterial: pick(r.sinkMaterial, CABINET_SINK_MATERIALS, "stainless_steel"),
    faucet: sinkBasins > 0 && bool(r.faucet, true),
    seatingOverhang: category === "island" ? num(r.seatingOverhang, 0, 0, 16) : 0,
    crown: category === "wall" || category === "tall" ? bool(r.crown, false) : false,
  };
}

export function cabinetSpecJsonSchema(): Record<string, unknown> {
  return strict({
    name: S,
    description: S,
    category: E(CABINET_CATEGORIES),
    width: N,
    height: N,
    depth: N,
    zones: {
      type: "array",
      items: strict({
        kind: E(CABINET_ZONE_KINDS),
        heightRatio: N,
        columns: I,
        shelves: I,
      }),
    },
    frontStyle: E(CABINET_FRONT_STYLES),
    overlay: E(CABINET_OVERLAYS),
    finishColor: S,
    finishMaterial: E(CABINET_MATERIALS),
    interiorColor: S,
    glassType: E(CABINET_GLASS),
    glassMuntinCols: I,
    glassMuntinRows: I,
    hardware: E(CABINET_HARDWARE),
    hardwareColor: S,
    pullLength: N,
    base: E(CABINET_BASES),
    baseHeight: N,
    countertop: B,
    countertopColor: S,
    countertopMaterial: E(COUNTERTOP_MATERIALS),
    countertopThickness: N,
    sinkBasins: I,
    sinkMaterial: E(CABINET_SINK_MATERIALS),
    faucet: B,
    seatingOverhang: N,
    crown: B,
  });
}

const q = (n: number) => `${Math.round(n * 10) / 10}"`;
const H = (c: string) => c.toUpperCase();

function zoneText(z: CabinetZone, s: CabinetSpec): string {
  const n = z.columns;
  switch (z.kind) {
    case "drawer":
      return n === 1 ? "one full-width drawer" : `${n} drawers side by side`;
    case "door":
      return n === 1 ? "one door" : `${n} doors side by side`;
    case "glass_door":
      return `${n === 1 ? "one glass door" : `${n} glass doors side by side`} (${s.glassType} glass${s.glassMuntinCols * s.glassMuntinRows > 1 ? `, ${s.glassMuntinCols}x${s.glassMuntinRows} muntins` : ""}${z.shelves ? `, ${z.shelves} shelves visible inside` : ""})`;
    case "open":
      return `an open shelf bay with ${z.shelves} shelves`;
  }
}

export function describeCabinetForImage(s: CabinetSpec): string {
  const cat = { base: "base cabinet", wall: "wall (upper) cabinet", tall: "tall pantry cabinet", island: "kitchen island" }[s.category];
  const total = s.zones.reduce((a, z) => a + z.heightRatio, 0);
  const rows = s.zones
    .map((z) => `${zoneText(z, s)} (${Math.round((z.heightRatio / total) * 100)}% of the front height)`)
    .join(", then ");
  const parts = [
    `${cat}, ${q(s.width)} wide x ${q(s.height)} tall x ${q(s.depth)} deep`,
    `${s.finishMaterial === "stained_wood" ? "stained wood" : "painted"} finish in ${H(s.finishColor)}`,
    `${s.frontStyle.replace(/_/g, " ")} fronts, ${s.overlay === "inset" ? "inset in a visible face frame" : "full overlay"}`,
    `front layout from top to bottom: ${rows}`,
    s.hardware === "none"
      ? "no visible hardware (push to open)"
      : `${s.hardware.replace(/_/g, " ")} hardware in ${H(s.hardwareColor)}`,
    s.base === "toe_kick" ? `recessed ${q(s.baseHeight)} toe kick` : s.base === "legs" ? `raised on ${q(s.baseHeight)} furniture legs` : "",
    s.countertop
      ? `${q(s.countertopThickness)} ${s.countertopMaterial} countertop in ${H(s.countertopColor)}${s.seatingOverhang > 0 ? ` overhanging ${q(s.seatingOverhang)} at the back for seating` : ""}`
      : "no countertop",
    s.sinkBasins > 0
      ? `integrated ${s.sinkBasins === 1 ? "single-basin" : "double-basin"} ${s.sinkMaterial.replace(/_/g, " ")} sink${s.faucet ? ` with a faucet in ${H(s.hardwareColor)}` : ""}`
      : "no sink or faucet",
    s.crown ? "crown moulding on top" : "",
  ].filter(Boolean);
  return `${s.name}: ${parts.join("; ")}.${s.description ? ` ${s.description}` : ""}`;
}

/** Category for an upload / item type, or null when it is not a cabinet. */
export function cabinetCategoryForItemType(itemType: string): CabinetSpec["category"] | null {
  const t = itemType.trim().toLowerCase();
  if (!/cabinet|island|pantry/.test(t)) return null;
  if (/island/.test(t)) return "island";
  if (/wall|upper/.test(t)) return "wall";
  if (/tall|pantry/.test(t)) return "tall";
  return "base";
}

export function designCategoryForCabinet(c: CabinetSpec["category"]): "base_cabinet" | "wall_cabinet" | "tall_cabinet" | "island_cabinet" {
  return c === "wall" ? "wall_cabinet" : c === "tall" ? "tall_cabinet" : c === "island" ? "island_cabinet" : "base_cabinet";
}

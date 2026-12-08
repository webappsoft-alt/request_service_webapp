/**
 * Parametric object spec: the single description that both the AI image and
 * the Three.js model are produced from.
 *
 * Flow (spec first): prompt -> LLM fills this schema -> sanitizeObjectSpec ->
 * (a) buildParametricObject renders it in 3D, (b) describeSpecForImage turns it
 * into the image prompt. Because the picture is generated from the spec, the
 * picture and the 3D model describe the same object.
 *
 * Every enum value here must have builder support in build-object.ts; adding
 * a value the builder ignores makes the model and the image drift apart.
 */

export const OBJECT_KINDS = [
  "chair",
  "stool",
  "bench",
  "table",
  "sofa",
  "storage",
  "floor_lamp",
  "table_lamp",
  "pendant",
  "vase",
  "planter",
  "mirror",
  "wall_art",
  "rug",
] as const;
export type ObjectKind = (typeof OBJECT_KINDS)[number];

export const MATERIAL_KINDS = [
  "wood",
  "metal",
  "fabric",
  "leather",
  "stone",
  "glass",
  "ceramic",
  "rattan",
  "plastic",
  "plaster",
] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export const FINISHES = ["matte", "satin", "gloss"] as const;
export const LEG_STYLES = [
  "none",
  "straight",
  "tapered",
  "turned",
  "hairpin",
  "pedestal",
  "sled",
  "x_base",
  "splayed",
] as const;
export const SEAT_SHAPES = ["rect", "round"] as const;
export const BACK_STYLES = [
  "none",
  "solid",
  "upholstered",
  "vertical_slats",
  "horizontal_slats",
  "spindles",
  "ladder",
  "cross_x",
  "curved_shell",
  "curved_rail",
] as const;
export const TOP_SHAPES = ["rect", "round", "oval"] as const;
export const EDGE_PROFILES = ["square", "rounded", "bevel"] as const;
export const STORAGE_STYLES = [
  "doors",
  "drawers",
  "doors_and_drawers",
  "open_shelves",
  "glass_doors",
] as const;
export const BASE_STYLES = ["legs", "plinth"] as const;
export const SHADE_SHAPES = [
  "drum",
  "cone",
  "dome",
  "globe",
  "bell",
  "cage",
  "linear",
] as const;
export const VESSEL_SHAPES = [
  "cylinder",
  "bulb",
  "amphora",
  "bottle",
  "bowl",
  "tapered",
  "cube",
] as const;
export const PLANT_STYLES = [
  "none",
  "leafy",
  "tall_grass",
  "tree",
  "succulent",
  "flowers",
] as const;
/**
 * Flower head forms the builder renders (plantStyle "flowers"):
 * cluster = hydrangea/lilac/viburnum dome of small florets; rose = rose,
 * peony, ranunculus, garden rose, carnation (layered cupped petals); cup =
 * tulip; daisy = daisy, gerbera, cosmos, sunflower, anemone (flat ray petals
 * around a centre); spike = delphinium, lavender, snapdragon, larkspur,
 * foxglove, stock (florets up a tall stem); spray = baby's breath, waxflower,
 * filler (tiny dots on branching stems); lily = lily, orchid, calla (open
 * trumpet of pointed petals); pompom = allium, craspedia, chrysanthemum
 * button, thistle (a single round ball).
 */
export const FLOWER_FORMS = ["cluster", "rose", "cup", "daisy", "spike", "spray", "lily", "pompom"] as const;
export type FlowerForm = (typeof FLOWER_FORMS)[number];
export const FOLIAGE_STYLES = ["none", "sparse", "lush", "eucalyptus", "trailing"] as const;
export const ARRANGEMENT_SHAPES = ["dome", "loose", "tall", "cascading"] as const;
export const MAX_BLOOM_GROUPS = 4;

export interface BloomGroup {
  form: FlowerForm;
  /** Petal colour, #rrggbb. */
  color: string;
  /** Number of heads of this flower in the arrangement. */
  count: number;
}

export const FRAME_SHAPES = ["rect", "round", "arch", "oval"] as const;
export const ART_STYLES = [
  "abstract",
  "landscape",
  "geometric",
  "botanical",
  "minimal",
] as const;
export const RUG_PATTERNS = [
  "solid",
  "border",
  "stripes",
  "geometric",
  "medallion",
] as const;

export type Placement = "floor" | "tabletop" | "wall" | "ceiling";

export interface ParametricObjectSpec {
  version: 1;
  kind: ObjectKind;
  name: string;
  /** Short visual description used to keep the image faithful to the model. */
  description: string;
  /** Overall bounding box in inches. */
  width: number;
  depth: number;
  height: number;
  primaryMaterial: MaterialKind;
  primaryColor: string;
  secondaryMaterial: MaterialKind;
  secondaryColor: string;
  accentColor: string;
  finish: (typeof FINISHES)[number];
  legStyle: (typeof LEG_STYLES)[number];
  legCount: number;
  seatShape: (typeof SEAT_SHAPES)[number];
  seatHeight: number;
  cushioned: boolean;
  backStyle: (typeof BACK_STYLES)[number];
  slatCount: number;
  hasArms: boolean;
  topShape: (typeof TOP_SHAPES)[number];
  topThickness: number;
  edgeProfile: (typeof EDGE_PROFILES)[number];
  storageStyle: (typeof STORAGE_STYLES)[number];
  doorCount: number;
  drawerCount: number;
  shelfCount: number;
  baseStyle: (typeof BASE_STYLES)[number];
  shadeShape: (typeof SHADE_SHAPES)[number];
  vesselShape: (typeof VESSEL_SHAPES)[number];
  plantStyle: (typeof PLANT_STYLES)[number];
  /**
   * Vessel (vase or pot) size in inches, separate from the overall box that
   * also holds the plant or bouquet. Missing in older specs; the builder
   * then uses its previous proportions.
   */
  vesselWidth?: number;
  vesselHeight?: number;
  /** Flowers in the arrangement (plantStyle "flowers"), largest group first. */
  blooms?: BloomGroup[];
  foliage?: (typeof FOLIAGE_STYLES)[number];
  foliageColor?: string;
  arrangement?: (typeof ARRANGEMENT_SHAPES)[number];
  frameShape: (typeof FRAME_SHAPES)[number];
  frameWidth: number;
  artStyle: (typeof ART_STYLES)[number];
  rugPattern: (typeof RUG_PATTERNS)[number];
  /** Wall art: the generated picture shown on the canvas (cropped JPEG data
   *  URL or image URL), so the 3D piece matches the image the user picked. */
  artImageUrl?: string;
}

type Range = [min: number, def: number, max: number];

/** Real-world size ranges (inches) per kind: [min, default, max]. */
export const KIND_DIMENSIONS: Record<
  ObjectKind,
  { width: Range; depth: Range; height: Range }
> = {
  chair: { width: [15, 19, 30], depth: [16, 21, 32], height: [28, 34, 44] },
  stool: { width: [13, 17, 22], depth: [13, 17, 22], height: [18, 36, 46] },
  bench: { width: [30, 48, 84], depth: [12, 16, 24], height: [16, 18, 36] },
  table: { width: [16, 60, 108], depth: [16, 36, 54], height: [14, 30, 42] },
  sofa: { width: [48, 80, 108], depth: [28, 36, 44], height: [26, 32, 40] },
  storage: { width: [16, 48, 96], depth: [11, 18, 26], height: [20, 34, 90] },
  floor_lamp: { width: [10, 16, 26], depth: [10, 16, 26], height: [44, 62, 76] },
  table_lamp: { width: [7, 13, 20], depth: [7, 13, 20], height: [12, 22, 32] },
  pendant: { width: [5, 16, 40], depth: [5, 16, 40], height: [12, 30, 54] },
  vase: { width: [3, 7, 30], depth: [3, 7, 30], height: [5, 12, 40] },
  planter: { width: [8, 18, 32], depth: [8, 18, 32], height: [12, 48, 90] },
  mirror: { width: [12, 28, 60], depth: [0.8, 1.5, 3], height: [12, 36, 72] },
  wall_art: { width: [10, 30, 72], depth: [0.6, 1.5, 3], height: [10, 24, 54] },
  rug: { width: [24, 96, 168], depth: [24, 60, 144], height: [0.25, 0.5, 1] },
};

export function placementForKind(kind: ObjectKind): Placement {
  switch (kind) {
    case "table_lamp":
    case "vase":
      return "tabletop";
    case "pendant":
      return "ceiling";
    case "mirror":
    case "wall_art":
      return "wall";
    default:
      return "floor";
  }
}

/** Object category used by the rest of the studio (spatial rules, estimates). */
export function categoryForKind(kind: ObjectKind): "furniture" | "decor" {
  switch (kind) {
    case "chair":
    case "stool":
    case "bench":
    case "table":
    case "sofa":
    case "storage":
      return "furniture";
    default:
      return "decor";
  }
}

const KIND_ALIASES: Array<[RegExp, ObjectKind]> = [
  [/\b(bar\s*stool|counter\s*stool|stool)s?\b/i, "stool"],
  [/\b(sofa|couch|loveseat|sectional|settee)s?\b/i, "sofa"],
  [/\b(bench|banquette)(es)?\b/i, "bench"],
  [/\b(chair|armchair|seat)s?\b/i, "chair"],
  [/\b(table|desk|console)s?\b/i, "table"],
  [/\b(sideboard|credenza|dresser|buffet|bookcase|bookshelf|shelving|cabinet|hutch|chest|storage|nightstand)s?\b/i, "storage"],
  [/\b(pendant|chandelier|hanging\s*light|ceiling\s*light)s?\b/i, "pendant"],
  [/\bfloor\s*lamps?\b/i, "floor_lamp"],
  [/\b(lamp|table\s*light)s?\b/i, "table_lamp"],
  [/\b(planter|plant|tree|fig|monstera|palm|pot)s?\b/i, "planter"],
  [/\b(vase|jar|urn|vessel|bottle)s?\b/i, "vase"],
  [/\bmirrors?\b/i, "mirror"],
  [/\b(art|painting|canvas|print|artwork|poster|frame)s?\b/i, "wall_art"],
  [/\b(rug|carpet|runner)s?\b/i, "rug"],
];

/** Best-effort kind from free text; null when the text names no supported kind. */
export function inferKindFromText(text: string): ObjectKind | null {
  for (const [re, kind] of KIND_ALIASES) {
    if (re.test(text)) return kind;
  }
  return null;
}

const SURFACE_ITEM_TYPES = new Set([
  "ceiling",
  "countertop",
  "flooring",
  "wall finish",
  "wall",
  "backsplash",
  "tile",
]);

/**
 * Item types that are built by the existing parametric catalog (cabinets,
 * appliances, plumbing) or are architectural surfaces. A spec-built model
 * would duplicate or fight those, so they keep the image-only flow.
 */
const NON_SPEC_ITEM_TYPES = new Set([
  "base cabinet",
  "wall cabinet",
  "tall cabinet",
  "island cabinet",
  "sink",
  "faucet",
  "vanity",
  "bath fixture",
  "appliance",
  "range hood",
  "chimney",
  "hardware",
  "door",
  "window",
]);

/** Whether an item type should get a spec-built 3D model. */
export function itemTypeSupportsObjectSpec(itemType: string): boolean {
  const t = itemType.trim().toLowerCase();
  if (!t || SURFACE_ITEM_TYPES.has(t) || NON_SPEC_ITEM_TYPES.has(t)) return false;
  return true;
}

function clamp(n: unknown, [min, def, max]: Range): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : def;
  return Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
}

function clampInt(n: unknown, min: number, def: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : def;
  return Math.min(max, Math.max(min, v));
}

function pick<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  def: T[number],
): T[number] {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T[number])
    : def;
}

const HEX = /^#[0-9a-f]{6}$/i;
function color(value: unknown, def: string): string {
  if (typeof value !== "string") return def;
  const v = value.trim();
  if (HEX.test(v)) return v.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) {
    return (
      "#" +
      v
        .slice(1)
        .split("")
        .map((c) => c + c)
        .join("")
    ).toLowerCase();
  }
  return def;
}

function text(value: unknown, def: string, max: number): string {
  if (typeof value !== "string") return def;
  const v = value.replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : def;
}

const LEG_DEFAULT: Record<ObjectKind, (typeof LEG_STYLES)[number]> = {
  chair: "tapered",
  stool: "straight",
  bench: "straight",
  table: "tapered",
  sofa: "tapered",
  storage: "tapered",
  floor_lamp: "pedestal",
  table_lamp: "pedestal",
  pendant: "none",
  vase: "none",
  planter: "none",
  mirror: "none",
  wall_art: "none",
  rug: "none",
};

function sanitizeBlooms(value: unknown, fallbackColor: string): BloomGroup[] {
  const list = Array.isArray(value) ? value : [];
  const out: BloomGroup[] = [];
  for (const g of list) {
    if (!g || typeof g !== "object" || out.length >= MAX_BLOOM_GROUPS) continue;
    const r = g as Record<string, unknown>;
    if (!(FLOWER_FORMS as readonly string[]).includes(r.form as string)) continue;
    out.push({
      form: r.form as FlowerForm,
      color: color(r.color, fallbackColor),
      count: clampInt(r.count, 1, 5, 40),
    });
  }
  return out.length ? out : [{ form: "rose", color: fallbackColor, count: 9 }];
}

/**
 * Vessel size and arrangement fields. Only vases and planters carry them;
 * absent values keep the builder's earlier proportions so older specs render
 * as before.
 */
function vesselAndPlant(
  raw: Record<string, unknown>,
  kind: ObjectKind,
  plantStyle: (typeof PLANT_STYLES)[number],
  width: number,
  height: number,
  accent: string,
): Partial<ParametricObjectSpec> {
  if (kind !== "vase" && kind !== "planter") return {};
  const out: Partial<ParametricObjectSpec> = {};
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined);
  const vw = num(raw.vesselWidth);
  const vh = num(raw.vesselHeight);
  if (vw !== undefined) out.vesselWidth = Math.round(Math.min(width, Math.max(2, vw)) * 100) / 100;
  if (vh !== undefined) {
    // With a plant, leave at least 15% of the height for it.
    const maxH = plantStyle === "none" ? height : Math.max(2, height * 0.85);
    out.vesselHeight = Math.round(Math.min(maxH, Math.max(2, vh)) * 100) / 100;
  }
  if (plantStyle === "flowers") {
    out.blooms = sanitizeBlooms(raw.blooms, accent);
    out.arrangement = pick(raw.arrangement, ARRANGEMENT_SHAPES, "dome");
  }
  if (plantStyle !== "none") {
    out.foliage = pick(raw.foliage, FOLIAGE_STYLES, plantStyle === "flowers" ? "sparse" : "lush");
    out.foliageColor = color(raw.foliageColor, "#4f7a3e");
  }
  return out;
}

/**
 * Validate and repair any spec-shaped input. Never throws: unknown enum values
 * fall back to defaults, numbers are clamped to real-world ranges, and
 * cross-field rules (seat below overall height, etc.) are enforced.
 */
export function sanitizeObjectSpec(
  input: unknown,
  fallback?: { kind?: ObjectKind; name?: string },
): ParametricObjectSpec {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const kind = pick(raw.kind, OBJECT_KINDS, fallback?.kind ?? "chair");
  const dims = KIND_DIMENSIONS[kind];
  const width = clamp(raw.width, dims.width);
  const depth = clamp(raw.depth, dims.depth);
  const height = clamp(raw.height, dims.height);

  const isSeat = kind === "chair" || kind === "stool" || kind === "bench" || kind === "sofa";
  const seatDefault =
    kind === "stool" ? Math.min(30, height - 2) : kind === "sofa" ? 18 : 18;
  const seatHeight = isSeat
    ? Math.round(
        Math.min(height - (kind === "bench" ? 0 : 1), Math.max(10, typeof raw.seatHeight === "number" && Number.isFinite(raw.seatHeight) ? raw.seatHeight : seatDefault)) * 100,
      ) / 100
    : 0;

  const legStyle = pick(raw.legStyle, LEG_STYLES, LEG_DEFAULT[kind]);
  const legCountDefault = legStyle === "pedestal" ? 1 : legStyle === "none" ? 0 : 4;
  let legCount = clampInt(raw.legCount, 0, legCountDefault, 6);
  if (legStyle === "pedestal" || legStyle === "x_base") legCount = 1;
  if (legStyle === "sled") legCount = 2;
  if (legStyle === "none") legCount = 0;
  if (["straight", "tapered", "turned", "hairpin", "splayed"].includes(legStyle) && legCount < 3) {
    legCount = 4;
  }

  const plantStyle = pick(raw.plantStyle, PLANT_STYLES, kind === "planter" ? "leafy" : "none");

  return {
    version: 1,
    kind,
    name: text(raw.name, fallback?.name || `Custom ${kind.replace(/_/g, " ")}`, 60),
    description: text(raw.description, "", 400),
    width,
    depth,
    height,
    primaryMaterial: pick(raw.primaryMaterial, MATERIAL_KINDS, "wood"),
    primaryColor: color(raw.primaryColor, "#8b6a4a"),
    secondaryMaterial: pick(raw.secondaryMaterial, MATERIAL_KINDS, "metal"),
    secondaryColor: color(raw.secondaryColor, "#2b2b2b"),
    accentColor: color(raw.accentColor, "#c8a15a"),
    finish: pick(raw.finish, FINISHES, "satin"),
    legStyle,
    legCount,
    seatShape: pick(raw.seatShape, SEAT_SHAPES, "rect"),
    seatHeight,
    cushioned: typeof raw.cushioned === "boolean" ? raw.cushioned : kind === "sofa",
    backStyle: pick(
      raw.backStyle,
      BACK_STYLES,
      kind === "chair" ? "vertical_slats" : kind === "sofa" ? "upholstered" : "none",
    ),
    slatCount: clampInt(raw.slatCount, 1, 5, 12),
    hasArms: typeof raw.hasArms === "boolean" ? raw.hasArms : kind === "sofa",
    topShape: pick(raw.topShape, TOP_SHAPES, "rect"),
    topThickness: clamp(raw.topThickness, [0.5, 1.25, 4]),
    edgeProfile: pick(raw.edgeProfile, EDGE_PROFILES, "rounded"),
    storageStyle: pick(raw.storageStyle, STORAGE_STYLES, "doors"),
    doorCount: clampInt(raw.doorCount, 0, 2, 6),
    drawerCount: clampInt(raw.drawerCount, 0, 0, 8),
    shelfCount: clampInt(raw.shelfCount, 0, 2, 8),
    baseStyle: pick(raw.baseStyle, BASE_STYLES, "legs"),
    shadeShape: pick(raw.shadeShape, SHADE_SHAPES, kind === "pendant" ? "dome" : "drum"),
    vesselShape: pick(raw.vesselShape, VESSEL_SHAPES, kind === "planter" ? "tapered" : "bulb"),
    plantStyle,
    ...vesselAndPlant(raw, kind, plantStyle, width, height, color(raw.accentColor, "#c8a15a")),
    frameShape: pick(raw.frameShape, FRAME_SHAPES, "rect"),
    frameWidth: clamp(raw.frameWidth, [0, 1.5, 6]),
    artStyle: pick(raw.artStyle, ART_STYLES, "abstract"),
    rugPattern: pick(raw.rugPattern, RUG_PATTERNS, "border"),
    ...(kind === "wall_art" && typeof raw.artImageUrl === "string" && /^(data:image\/|https?:\/\/|\/)/.test(raw.artImageUrl)
      ? { artImageUrl: raw.artImageUrl }
      : {}),
  };
}

/** Bottom elevation (inches) for a newly placed object of this spec. */
export function defaultElevationForSpec(
  spec: ParametricObjectSpec,
  ceilingHeight: number,
): number {
  switch (placementForKind(spec.kind)) {
    case "ceiling":
      return Math.max(0, ceilingHeight - spec.height);
    case "wall":
      // Center art and mirrors around 57" eye level, never below 30".
      return Math.max(30, Math.round(57 - spec.height / 2));
    default:
      return 0;
  }
}

/** OpenAI strict JSON schema for ParametricObjectSpec. */
export function objectSpecJsonSchema(): Record<string, unknown> {
  const str = { type: "string" };
  const num = { type: "number" };
  const int = { type: "integer" };
  const bool = { type: "boolean" };
  const en = (values: readonly string[]) => ({ type: "string", enum: [...values] });
  const properties: Record<string, unknown> = {
    kind: en(OBJECT_KINDS),
    name: str,
    description: str,
    width: num,
    depth: num,
    height: num,
    primaryMaterial: en(MATERIAL_KINDS),
    primaryColor: str,
    secondaryMaterial: en(MATERIAL_KINDS),
    secondaryColor: str,
    accentColor: str,
    finish: en(FINISHES),
    legStyle: en(LEG_STYLES),
    legCount: int,
    seatShape: en(SEAT_SHAPES),
    seatHeight: num,
    cushioned: bool,
    backStyle: en(BACK_STYLES),
    slatCount: int,
    hasArms: bool,
    topShape: en(TOP_SHAPES),
    topThickness: num,
    edgeProfile: en(EDGE_PROFILES),
    storageStyle: en(STORAGE_STYLES),
    doorCount: int,
    drawerCount: int,
    shelfCount: int,
    baseStyle: en(BASE_STYLES),
    shadeShape: en(SHADE_SHAPES),
    vesselShape: en(VESSEL_SHAPES),
    plantStyle: en(PLANT_STYLES),
    vesselWidth: num,
    vesselHeight: num,
    blooms: {
      type: "array",
      description: "Flowers by type, largest group first; [] unless plantStyle is flowers",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { form: en(FLOWER_FORMS), color: str, count: int },
        required: ["form", "color", "count"],
      },
    },
    foliage: en(FOLIAGE_STYLES),
    foliageColor: str,
    arrangement: en(ARRANGEMENT_SHAPES),
    frameShape: en(FRAME_SHAPES),
    frameWidth: num,
    artStyle: en(ART_STYLES),
    rugPattern: en(RUG_PATTERNS),
  };
  return {
    type: "object",
    additionalProperties: false,
    properties,
    required: Object.keys(properties),
  };
}

const MATERIAL_WORD: Record<MaterialKind, string> = {
  wood: "wood",
  metal: "metal",
  fabric: "upholstered fabric",
  leather: "leather",
  stone: "stone",
  glass: "glass",
  ceramic: "ceramic",
  rattan: "woven rattan",
  plastic: "molded",
  plaster: "plaster",
};

const NAMED_COLORS: Array<[string, string]> = [
  ["white", "#f8f8f6"], ["warm white", "#f1ece1"], ["cream", "#ece6da"], ["beige", "#d8c8ae"],
  ["sand", "#c9b18f"], ["taupe", "#8f8172"], ["light gray", "#c9c9c9"], ["gray", "#8a8a8a"],
  ["charcoal", "#3a3a3a"], ["black", "#1c1c1c"], ["natural oak", "#c89f6d"], ["white oak", "#d8c3a0"],
  ["honey", "#b9823f"], ["teak", "#9a6a3a"], ["walnut brown", "#6b4a32"], ["dark espresso", "#3b2a20"],
  ["cognac", "#9a5a2c"], ["terracotta", "#b8603e"], ["rust", "#9c4a2a"], ["blush pink", "#e3b9b0"],
  ["dusty rose", "#c08a86"], ["burgundy", "#6e2433"], ["mustard", "#c99a2e"], ["brass", "#b08d57"],
  ["gold", "#c9a44a"], ["copper", "#b26b43"], ["chrome", "#c4cad0"], ["sage green", "#9caf88"],
  ["olive", "#6b6b3a"], ["forest green", "#2f4f3a"], ["emerald", "#1f6b4f"], ["teal", "#2c6e6a"],
  ["sky blue", "#a9c6dc"], ["navy", "#1f2f4f"], ["cobalt", "#2f4fa0"], ["lavender", "#b9aed4"],
];

function colorWord(hex: string): string {
  const c = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  let best = NAMED_COLORS[0][0];
  let bestD = Infinity;
  for (const [name, h] of NAMED_COLORS) {
    const n = parseInt(h.slice(1), 16);
    const d = (r - ((n >> 16) & 255)) ** 2 + (g - ((n >> 8) & 255)) ** 2 + (b - (n & 255)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return `${best} (${hex.toUpperCase()})`;
}

function fmt(n: number): string {
  return `${Math.round(n)}"`;
}

const FORM_WORD: Record<FlowerForm, string> = {
  cluster: "hydrangea-like cluster heads",
  rose: "roses / peony-like layered blooms",
  cup: "tulips",
  daisy: "daisy-like open flowers",
  spike: "tall delphinium-like flower spikes",
  spray: "baby's breath filler sprays",
  lily: "lilies",
  pompom: "round pompom / allium heads",
};

function vesselSize(spec: ParametricObjectSpec): string {
  if (!spec.vesselWidth && !spec.vesselHeight) return "";
  return ` (${spec.vesselWidth ? fmt(spec.vesselWidth) + " wide" : ""}${spec.vesselWidth && spec.vesselHeight ? " x " : ""}${spec.vesselHeight ? fmt(spec.vesselHeight) + " tall" : ""})`;
}

function describeBouquet(spec: ParametricObjectSpec): string {
  const blooms = (spec.blooms || []).map((b) => `${b.count} ${colorWord(b.color)} ${FORM_WORD[b.form]}`);
  const foliage =
    !spec.foliage || spec.foliage === "none"
      ? "no greenery"
      : `${spec.foliage} greenery in ${colorWord(spec.foliageColor || "#4f7a3e")}`;
  return `holding a ${spec.arrangement || "dome"}-shaped bouquet of ${blooms.join(", ") || "flowers"}, with ${foliage}`;
}

/**
 * Image prompt text generated from the spec only, so the rendered picture
 * shows exactly the parts the 3D builder will produce.
 */
export function describeSpecForImage(spec: ParametricObjectSpec): string {
  const prim = `${MATERIAL_WORD[spec.primaryMaterial]} in ${colorWord(spec.primaryColor)}`;
  const sec = `${MATERIAL_WORD[spec.secondaryMaterial]} in ${colorWord(spec.secondaryColor)}`;
  const size = `${fmt(spec.width)} wide x ${fmt(spec.depth)} deep x ${fmt(spec.height)} tall`;
  const legs =
    spec.legStyle === "none"
      ? "no visible legs"
      : spec.legStyle === "pedestal"
        ? `a single pedestal base in ${sec}`
        : spec.legStyle === "x_base"
          ? `an X-shaped base in ${sec}`
          : spec.legStyle === "sled"
            ? `two sled-style runner legs in ${sec}`
            : `${spec.legCount} ${spec.legStyle.replace(/_/g, " ")} legs in ${sec}`;
  const parts: string[] = [];
  switch (spec.kind) {
    case "chair":
    case "stool":
    case "bench":
      parts.push(
        `${spec.seatShape === "round" ? "round" : "rectangular"} seat at ${fmt(spec.seatHeight)} in ${prim}${spec.cushioned ? " with a fabric cushion" : ""}`,
        legs,
        spec.backStyle === "none"
          ? "no backrest"
          : spec.backStyle === "curved_rail"
            ? "open back: two back posts with one wide curved backrest panel across the top only"
            : `${spec.backStyle.replace(/_/g, " ")} backrest${/slats|spindles|ladder/.test(spec.backStyle) ? ` with ${spec.slatCount} pieces` : ""}`,
        spec.hasArms ? "armrests" : "no armrests",
      );
      break;
    case "sofa":
      parts.push(
        `upholstered body in ${prim}`,
        `seat cushions at ${fmt(spec.seatHeight)}`,
        spec.hasArms ? "track armrests on both sides" : "armless",
        legs,
      );
      break;
    case "table":
      parts.push(
        `${spec.topShape} top ${spec.topThickness.toFixed(1)}" thick with ${spec.edgeProfile} edge in ${prim}`,
        legs,
      );
      break;
    case "storage":
      parts.push(
        `cabinet body in ${prim}`,
        spec.storageStyle === "open_shelves"
          ? `${spec.shelfCount} open shelves`
          : spec.storageStyle === "drawers"
            ? `${spec.drawerCount || 3} drawers`
            : spec.storageStyle === "doors_and_drawers"
              ? `${spec.drawerCount || 2} drawers above ${spec.doorCount || 2} doors`
              : `${spec.doorCount || 2} ${spec.storageStyle === "glass_doors" ? "glass-panel " : ""}doors`,
        `handles in ${colorWord(spec.accentColor)}`,
        spec.baseStyle === "plinth" ? "a recessed plinth base" : legs,
      );
      break;
    case "floor_lamp":
    case "table_lamp":
      parts.push(
        `${spec.shadeShape} shade in ${prim}`,
        `slim stem and round base in ${sec}`,
      );
      break;
    case "pendant":
      parts.push(
        `${spec.shadeShape} pendant shade in ${prim}`,
        `hanging from a thin cord with a ceiling canopy in ${sec}`,
      );
      break;
    case "vase":
      parts.push(`${spec.vesselShape} vessel${vesselSize(spec)} in ${prim}`);
      if (spec.plantStyle === "flowers") parts.push(describeBouquet(spec));
      else if (spec.plantStyle !== "none") parts.push(`holding ${spec.plantStyle.replace(/_/g, " ")} stems`);
      break;
    case "planter":
      parts.push(
        `${spec.vesselShape} pot${vesselSize(spec)} in ${prim}`,
        spec.plantStyle === "none"
          ? "empty"
          : spec.plantStyle === "flowers"
            ? describeBouquet(spec)
            : `with a ${spec.plantStyle.replace(/_/g, " ")} plant`,
      );
      break;
    case "mirror":
      parts.push(`${spec.frameShape} mirror with a ${spec.frameWidth.toFixed(1)}" frame in ${prim}`);
      break;
    case "wall_art":
      parts.push(
        `${spec.frameShape} framed ${spec.artStyle} artwork, frame in ${prim}`,
        `dominant colors ${colorWord(spec.secondaryColor)} and ${colorWord(spec.accentColor)}`,
      );
      break;
    case "rug":
      parts.push(
        `${spec.rugPattern} pattern rug, main color ${colorWord(spec.primaryColor)}`,
        `pattern colors ${colorWord(spec.secondaryColor)} and ${colorWord(spec.accentColor)}`,
      );
      break;
  }
  return `${spec.name}: ${spec.kind.replace(/_/g, " ")}, ${size}, ${spec.finish} finish; ${parts.join("; ")}.${spec.description ? ` ${spec.description}` : ""}`;
}

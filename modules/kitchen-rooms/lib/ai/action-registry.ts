import {
  CATALOG_ITEMS,
  CatalogItem,
  LUXURY_COLOR_SWATCHES,
  PRESET_CEILING_DESIGNS,
  PRESET_COUNTERTOPS,
  PRESET_DOOR_STYLES,
  PRESET_FINISHES,
  PRESET_FLOOR_DESIGNS,
} from "@/modules/kitchen-rooms/types/catalog";
import { ROOM_TEMPLATES } from "@/modules/kitchen-rooms/types/templates";
import { deriveCabinetConfig } from "@/modules/kitchen-rooms/lib/parametric/cabinet-rules";
import { computeCountertopRuns } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";
import { getDiningChairPositions } from "@/modules/kitchen-rooms/lib/parametric/dining-chair-layout";
import { validateProjectDesign } from "@/modules/kitchen-rooms/lib/validation/design-validator";
import { isWallDecorItem, isChimneyItem } from "@/modules/kitchen-rooms/lib/object-stacking";
import { encodeDecorShelf, isDecorGroupId } from "@/modules/kitchen-rooms/lib/catalog/decor-groups";
import {
  findSupport,
  isTabletopItem,
  isTable,
  isChair,
  placeOnSurface,
  planDiningGroupOnSide,
  planCornerPlacement,
  parseCorner,
  findCornerInText,
  cornerWalls,
  cornerPoint,
  placeOnCounterNear,
  needsSurface,
  isCounterAppliance,
  findWallSlot,
  type Corner,
  rectOf,
  rectsOverlap,
  rectInsideRoom,
  spanOf,
  type Side,
} from "@/modules/kitchen-rooms/lib/spatial/placement";
import {
  classifyObject,
  describeObjectForAI,
  findOverlappingOnWall,
  getObjectWall as sceneObjectWall,
  alongWallRange,
  rangesOverlap,
  kindFromText,
  matchesKind,
  normalizeWallWord,
  type ObjectKind,
} from "@/modules/kitchen-rooms/lib/ai/scene-geometry";
import type { ImageGenerationRequest } from "@/modules/kitchen-rooms/lib/ai/image-count";

// =========================================================================
// ZERO-DEPENDENCY VALIDATION SCHEMAS FOR ALL ASSISTANT TOOLS
// (Replaces external zod dependency with native type-safe parsers)
// =========================================================================

// =========================================================================
// PHONETIC + FUZZY MISPRONUNCIATION MATCHING HELPERS
// =========================================================================

/**
 * Closest catalog shelf for a request the catalog can't match exactly, so the
 * user gets that category's options instead of a dead end. Most specific first.
 */
const SHELF_FALLBACK_RULES: Array<[RegExp, string]> = [
  [/\b(painting|picture|canvas|art|print|poster|frame)s?\b/, "decor_wall_art"],
  [/\b(plant|tree|bonsai|herb|greenery|fern|succulent)s?\b/, "decor_plants"],
  [/\b(vase|flower|urn|bouquet)s?\b/, "decor_vases"],
  [/\b(fruit|bowl|centerpiece|candle|board)s?\b/, "decor_tabletop"],
  [/\b(cookware|pot|pan|canister|utensil|spice|crock)s?\b/, "decor_kitchen"],
  [/\bmirrors?\b/, "decor_mirrors"],
  [/\b(rug|runner|mat|carpet)s?\b/, "decor_rugs"],
  [/\bshel(f|ves)\b/, "decor_shelves"],
  [/\b(decor|decoration|ornament|accessor(y|ies))\b/, "decor"],
  [/\b(dining set|table set)s?\b/, "dining_sets"],
  [/\b(chair|stool|seat|bench|armchair)s?\b/, "chairs"],
  [/\btables?\b/, "tables"],
  [/\b(sofa|couch|bed|wardrobe|dresser|desk|furniture)s?\b/, "furniture"],
  [/\b(hood|chimney|chimneys)\b/, "chimneys"],
  [/\b(fridge|refrigerator|oven|range|stove|cooktop|microwave|dishwasher|freezer|appliance|toaster|washer|dryer)s?\b/, "appliances"],
  [/\b(sink|faucet|tap)s?\b/, "sinks"],
  [/\b(toilet|bath|bathtub|tub|shower|vanity|vanities|bidet|bathroom)s?\b/, "bathroom"],
  [/\b(upper|wall|hanging|overhead)[- ]?cabinets?\b/, "wall_cabinets"],
  [/\b(cabinet|drawer|pantry|island|cupboard)s?\b/, "base_cabinets"],
  [/\b(countertop|counter|worktop|quartz|granite|marble)s?\b/, "countertops"],
  [/\b(handle|pull|knob|hardware)s?\b/, "hardware"],
  [/\b(window)s?\b/, "windows"],
  [/\b(door)s?\b/, "doors"],
  [/\b(ceiling|chandelier|pendant|light|lamp|fan)s?\b/, "ceiling"],
  [/\b(floor|flooring|tile|plank|parquet)s?\b/, "flooring"],
  [/\b(paint|colou?r)s?\b/, "wall_colors"],
  [/\b(wall|backsplash|wallpaper|brick|shiplap)s?\b/, "wall_designs"],
  [/\b(template|layout|design)s?\b/, "templates"],
];

export function guessCatalogShelf(text: string): string | undefined {
  const value = String(text || "").toLowerCase().replace(/[-_]+/g, " ");
  if (!value.trim()) return undefined;
  for (const [pattern, shelf] of SHELF_FALLBACK_RULES) {
    if (pattern.test(value)) return shelf;
  }
  return undefined;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

function phoneticSkeleton(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/ph/g, "f")
    .replace(/[cq]/g, "k")
    .replace(/z/g, "s")
    .replace(/v/g, "w")
    .replace(/(.)\1+/g, "$1");
}

/**
 * Matches if `text` contains any target keyword directly OR if any spoken token/bigram
 * is phonetically / edit-distance close to a target keyword (handles accents & mispronunciations).
 */
/** Common words that are one edit away from a catalog keyword but mean something else. */
const FUZZY_PROTECTED_WORDS = new Set([
  "flower", "flowers", "floral", "plant", "plants", "planter", "planters", "vase", "vases",
  "power", "tower", "slower", "lover", "cover", "over", "orange", "change", "strange",
  "table", "tables", "decor", "decorator", "decoration", "decorations", "painting", "paintings",
  "candle", "candles", "mirror", "mirrors", "bowl", "bowls", "board", "boards", "basket", "lamp",
]);

export function fuzzyMatchAny(text: string, keywords: string[]): boolean {
  const clean = (text || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return false;

  const words = clean.split(" ").filter(Boolean);
  const bigrams: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}${words[i + 1]}`);
  }
  const candidates = [...words, ...bigrams];

  for (const kw of keywords) {
    const kLow = kw.toLowerCase().trim();
    if (!kLow) continue;
    // Keyword must START a word: "flower" must not match "lower" (a lower
    // cabinet), "orange" must not match "range". Plurals still match ("drawers").
    if ((" " + clean).includes(" " + kLow)) return true;

    const kCompact = kLow.replace(/\s+/g, "");
    // Short words (<5 chars) require exact substring/word match to avoid false positives
    if (kCompact.length < 5) continue;

    const maxDist = kCompact.length >= 7 ? 2 : 1;
    const kSkel = phoneticSkeleton(kCompact);

    for (const token of candidates) {
      // Real vocabulary words are never "typos" of another keyword.
      if (FUZZY_PROTECTED_WORDS.has(token)) continue;
      if (Math.abs(token.length - kCompact.length) > maxDist + 1) continue;
      if (levenshteinDistance(token, kCompact) <= maxDist) return true;
      const tSkel = phoneticSkeleton(token);
      if (tSkel.length >= 4 && kSkel.length >= 4 && levenshteinDistance(tSkel, kSkel) <= 1) {
        return true;
      }
    }
  }
  return false;
}

export function resolveFloorDesign(rawInput: string): (typeof PRESET_FLOOR_DESIGNS)[0] {
  const clean = (rawInput || "").toLowerCase().replace(/['"#]/g, "").trim();

  // 1. Direct ID or exact name match
  const exact = PRESET_FLOOR_DESIGNS.find(
    (d) => d.id === clean || d.material === clean || d.name.toLowerCase() === clean
  );
  if (exact) return exact;

  // 2. Positional / Numbered match (1st to 8th)
  if (/\b(?:first|1st|number\s*1|option\s*1)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[0];
  if (/\b(?:second|2nd|number\s*2|option\s*2)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[1];
  if (/\b(?:third|3rd|number\s*3|option\s*3)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[2];
  if (/\b(?:fourth|4th|number\s*4|option\s*4)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[3];
  if (/\b(?:fifth|5th|number\s*5|option\s*5)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[4];
  if (/\b(?:sixth|6th|number\s*6|option\s*6)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[5];
  if (/\b(?:seventh|7th|number\s*7|option\s*7)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[6];
  if (/\b(?:eighth|8th|number\s*8|option\s*8)\b/i.test(clean)) return PRESET_FLOOR_DESIGNS[7];

  // 3. Phonetic, fuzzy & keyword matching for all 8 architectural flooring presets:
  if (fuzzyMatchAny(clean, ["herringbone", "herring", "parquet", "parque", "chevron", "zig", "hairingbone"])) {
    return PRESET_FLOOR_DESIGNS[2];
  }

  if (fuzzyMatchAny(clean, ["walnut", "dark wood", "espresso", "chocolate"])) {
    return PRESET_FLOOR_DESIGNS[1];
  }

  if (fuzzyMatchAny(clean, ["calacatta", "calcutta", "marble", "white tile", "stone tile"]) || clean.includes("24x24") || clean.includes('24"')) {
    return PRESET_FLOOR_DESIGNS[3];
  }

  if (fuzzyMatchAny(clean, ["slate", "hex", "hexagon", "charcoal", "black tile"])) {
    return PRESET_FLOOR_DESIGNS[4];
  }

  if (fuzzyMatchAny(clean, ["terrazzo", "venetian", "speckle"])) {
    return PRESET_FLOOR_DESIGNS[5];
  }

  if (fuzzyMatchAny(clean, ["checker", "checkered", "checkerboard", "french check", "chess", "black and white"])) {
    return PRESET_FLOOR_DESIGNS[6];
  }

  if (fuzzyMatchAny(clean, ["concrete", "cement", "polished", "industrial floor", "grey floor", "gray floor"])) {
    return PRESET_FLOOR_DESIGNS[7];
  }

  if (fuzzyMatchAny(clean, ["oak", "light oak", "natural oak", "plank", "hardwood", "wood"])) {
    return PRESET_FLOOR_DESIGNS[0];
  }

  // 4. Default for "that design for floor", "that design", "apply floor design"
  return PRESET_FLOOR_DESIGNS[2]; // Herringbone Parquet
}

export function resolveCeilingDesign(rawInput: string): (typeof PRESET_CEILING_DESIGNS)[0] {
  const clean = (rawInput || "").toLowerCase().replace(/['"#]/g, "").trim();

  const exact = PRESET_CEILING_DESIGNS.find(
    (d) => d.id === clean || d.design === clean || d.name.toLowerCase() === clean
  );
  if (exact) return exact;

  // Positional / Numbered match (1st to 6th)
  if (/\b(?:first|1st|number\s*1|option\s*1)\b/i.test(clean)) return PRESET_CEILING_DESIGNS[0];
  if (/\b(?:second|2nd|number\s*2|option\s*2)\b/i.test(clean)) return PRESET_CEILING_DESIGNS[1];
  if (/\b(?:third|3rd|number\s*3|option\s*3)\b/i.test(clean)) return PRESET_CEILING_DESIGNS[2];
  if (/\b(?:fourth|4th|number\s*4|option\s*4)\b/i.test(clean)) return PRESET_CEILING_DESIGNS[3];
  if (/\b(?:fifth|5th|number\s*5|option\s*5)\b/i.test(clean)) return PRESET_CEILING_DESIGNS[4];
  if (/\b(?:sixth|6th|number\s*6|option\s*6)\b/i.test(clean)) return PRESET_CEILING_DESIGNS[5];

  if (fuzzyMatchAny(clean, ["coffered", "coffer", "grid beam", "grid"])) return PRESET_CEILING_DESIGNS[1];
  if (fuzzyMatchAny(clean, ["timber", "rustic beam", "exposed beam", "beam"])) return PRESET_CEILING_DESIGNS[2];
  if (fuzzyMatchAny(clean, ["shiplap", "plank"])) return PRESET_CEILING_DESIGNS[3];
  if (fuzzyMatchAny(clean, ["tray", "cove", "glow"])) return PRESET_CEILING_DESIGNS[4];
  if (fuzzyMatchAny(clean, ["slat wood", "slat", "scandinavian"])) return PRESET_CEILING_DESIGNS[5];
  if (fuzzyMatchAny(clean, ["smooth", "white", "minimalist"])) return PRESET_CEILING_DESIGNS[0];

  return PRESET_CEILING_DESIGNS[1]; // Luxury Coffered Grid Beams default for "that ceiling design"
}

export function parseDimensionValue(raw: any, fallbackInches: number): number {
  if (raw === undefined || raw === null || raw === "") return fallbackInches;
  if (typeof raw === "string") {
    // Check for feet pattern: "16'", "16 ft", "16 feet"
    const ftMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/i);
    if (ftMatch) {
      return Math.round(parseFloat(ftMatch[1]) * 12);
    }
    // Check for inches pattern: "192\"", "192 in", "192 inches"
    const inMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:"|in|inches)/i);
    if (inMatch) {
      return Math.round(parseFloat(inMatch[1]));
    }
  }
  const num = Number(raw);
  if (isNaN(num) || num <= 0) return fallbackInches;
  // If the number is 45 or less, it is overwhelmingly in FEET (e.g. 10 to 45 ft room)
  // because architectural rooms are never under 5 feet (60 inches)
  if (num <= 45) {
    return Math.round(num * 12);
  }
  return Math.round(num);
}

export const ResizeRoomSchema = {
  parse: (args: any, currentDims?: { widthInches?: number; lengthInches?: number; heightInches?: number }) => {
    const rawData = args?.dimensions || args || {};

    const target = String(rawData.target || rawData.dimension || "").toLowerCase();
    const val = rawData.value ?? rawData.amount;

    const rawW =
      rawData.widthInches ??
      rawData.widthFeet ??
      rawData.width ??
      rawData.w ??
      (target.includes("width") || target.includes("wide") ? val : undefined);

    const rawL =
      rawData.lengthInches ??
      rawData.lengthFeet ??
      rawData.length ??
      rawData.l ??
      (target.includes("length") || target.includes("depth") || target.includes("deep") ? val : undefined);

    const rawH =
      rawData.heightInches ??
      rawData.heightFeet ??
      rawData.height ??
      rawData.h ??
      (target.includes("height") || target.includes("tall") ? val : undefined);

    const fallbackW = currentDims?.widthInches || 168;
    const fallbackL = currentDims?.lengthInches || 144;
    const fallbackH = currentDims?.heightInches || 108;

    const widthInches = Math.max(60, Math.min(720, parseDimensionValue(rawW, fallbackW)));
    const lengthInches = Math.max(60, Math.min(720, parseDimensionValue(rawL, fallbackL)));
    const heightInches = Math.max(84, Math.min(240, parseDimensionValue(rawH, fallbackH)));

    return {
      widthInches,
      lengthInches,
      heightInches,
      encloseAllWalls: rawData?.encloseAllWalls !== false,
    };
  },
};

export const AddSuitePresetSchema = {
  parse: (args: any) => ({
    suiteType: String(args?.suiteType || "master_bathroom").toLowerCase(),
    preferredWall: ["north", "south", "east", "west"].includes(args?.preferredWall)
      ? args.preferredWall
      : "north",
  }),
};

export function normalizeTargetWall(rawWall?: string, fallbackFromInput?: string): "north" | "south" | "east" | "west" {
  const combined = `${rawWall || ""} ${fallbackFromInput || ""}`.toLowerCase().trim();
  if (combined.includes("south") || combined.includes("bottom") || combined.includes("back")) return "south";
  if (combined.includes("east") || combined.includes("right")) return "east";
  if (combined.includes("west") || combined.includes("left")) return "west";
  if (combined.includes("north") || combined.includes("top") || combined.includes("front")) return "north";
  return "north";
}

export function findExplicitWallInText(
  input: string,
): "north" | "south" | "east" | "west" | undefined {
  const wallMatch = input
    .toLowerCase()
    .match(/\b(north|south|east|west|left|right|top|bottom|front|back)\s+(?:wall|side)\b/);
  return wallMatch ? normalizeTargetWall(wallMatch[1]) : undefined;
}

export function isExplicitDiningSetRequest(input: string): boolean {
  const excludesChairs =
    /\b(?:without|no|excluding|exclude|minus|not|omit(?:ting)?|skip(?:ping)?)\b(?:\s+(?:any|the|extra))?\s+chairs?\b/i.test(input) ||
    /\b(?:leave\s+(?:the\s+)?chairs?\s+out|(?:don['’]t|do\s+not|never)\s+(?:add|include|want|need)\s+chairs?)\b/i.test(input);
  if (excludesChairs) return false;

  return (
    /\b(?:dining\s+set|table\s+set)\b/i.test(input) ||
    /\btable\b.{0,40}\b(?:and|with|including|plus)\b.{0,24}\bchairs?\b/i.test(input) ||
    /\bchairs?\b.{0,24}\b(?:and|with|around)\b.{0,24}\btable\b/i.test(input)
  );
}

export function isStandaloneTableRequest(input: string): boolean {
  return (
    /\b(?:add|place|put|set|insert)\b/i.test(input) &&
    /\btables?\b/i.test(input) &&
    !isExplicitDiningSetRequest(input) &&
    !/\b(?:on|onto|to)\s+(?:the\s+)?(?:dining\s+)?tables?\b/i.test(input) &&
    !/\b(?:fruit\s+(?:bowl|ball)|bowls?|flowers?|vases?|centerpieces?|plants?|decor|artwork|paintings?|pictures?|canvases?)\b/i.test(input)
  );
}

export function isWindowSideWallArtRequest(input: string): boolean {
  return (
    /\b(paintings?|pictures?|wall\s+art|framed\s+art|artwork|canvases?|art)\b/i.test(input) &&
    /\b(windows?)\b/i.test(input) &&
    /\b(?:beside|next\s+to|near|adjacent\s+to|side\s+of|on\s+the\s+side)\b/i.test(input)
  );
}

export function isMoveWindowSideWallArtRequest(input: string): boolean {
  return (
    isWindowSideWallArtRequest(input) &&
    /\b(?:move|set|put|place|position|shift|hang|relocate)\b/i.test(input) &&
    !/\badd\s+(?:a|an|another|new)?\s*(?:painting|picture|wall\s+art|framed\s+art|artwork|canvas|art)\b/i.test(input)
  );
}

export function isChairArrangementRequest(input: string): boolean {
  return (
    /\b(?:chairs?|seats?)\b/i.test(input) &&
    /\b(?:tables?|dining\s+table)\b/i.test(input) &&
    /\b(?:around|surround(?:ing)?|each\s+side|both\s+sides|all\s+sides)\b/i.test(input) &&
    /\b(?:add|place|put|arrange|set|move|position|surround)\b/i.test(input)
  );
}

const TABLE_REQUEST_WORDS = new Set([
  "add", "place", "put", "set", "insert", "create", "bring", "get", "want",
  "need", "show", "find", "choose", "give", "please", "could", "would", "you",
  "can", "do", "exactly", "dead", "simple", "basic", "classic",
  "i", "me", "a", "an", "the", "one", "another", "just", "only", "single",
  "standalone", "with", "without", "no", "not", "any", "chairs", "chair",
  "in", "at", "to", "on", "onto", "along", "against", "near", "by", "of",
  "for", "from", "center", "centered", "central", "middle", "room", "wall",
  "side", "north", "south", "east", "west", "left", "right", "top", "bottom",
  "front", "back", "round", "oval", "farmhouse", "trestle", "glass", "steel",
  "bistro", "marble", "cafe", "live", "edge", "slab", "rect", "rectangle",
  "rectangular", "dining", "table", "tables", "american", "modern", "walnut",
  "wood", "wooden", "inch", "inches", "in", "ft", "feet", "foot", "wide",
  "long", "by", "x", "and",
]);

const TABLE_STYLE_RULES: Array<{ catalogId: string; pattern: RegExp }> = [
  { catalogId: "dining-table-round-48", pattern: /\bround\b/i },
  { catalogId: "dining-table-oval-72", pattern: /\boval\b/i },
  { catalogId: "dining-table-farmhouse-84", pattern: /\b(?:farmhouse|trestle)\b/i },
  { catalogId: "dining-table-glass-60", pattern: /\b(?:glass|steel)\b/i },
  { catalogId: "dining-table-bistro-36", pattern: /\b(?:bistro|marble|cafe|café)\b/i },
  { catalogId: "dining-table-live-edge-84", pattern: /\b(?:live[\s-]?edge|slab)\b/i },
];

function resolveStandaloneTableItem(itemText: string): CatalogItem | undefined {
  if (/\btables\b/i.test(itemText)) return undefined;

  const normalized = itemText
    .replace(/café/gi, "cafe")
    .replace(/don['’]t/gi, "do not");
  const requestedStyles = TABLE_STYLE_RULES.filter(({ pattern }) => pattern.test(normalized));
  if (requestedStyles.length > 1) return undefined;

  const item = CATALOG_ITEMS.find(
    (catalogItem) =>
      catalogItem.id ===
      (requestedStyles[0]?.catalogId ?? "dining-table-rect-72"),
  );
  if (!item) return undefined;

  const unknownWords = normalized
    .replace(/\b\d+(?:\.\d+)?\b/g, " ")
    .replace(/[^a-z0-9\s-]/gi, " ")
    .split(/[\s-]+/)
    .filter((word) => word && !TABLE_REQUEST_WORDS.has(word.toLowerCase()));
  if (unknownWords.length > 0) return undefined;

  const requestedDimensions = [...normalized.matchAll(/\b\d+(?:\.\d+)?\b/g)].map(
    (match) => Number(match[0]),
  );
  const availableDimensions = [
    item.defaultDimensions.width,
    item.defaultDimensions.depth,
  ];
  if (requestedDimensions.some((value) => !availableDimensions.includes(value))) {
    return undefined;
  }

  return item;
}

/**
 * Decor nouns → exact decor catalog item. Returns undefined unless the text is
 * clearly about decor (and not about a cabinet, appliance or furniture piece).
 */
export function resolveDecorItem(text: string): CatalogItem | undefined {
  const t = String(text || "")
    .toLowerCase()
    .replace(/\b(decorators?|decorations?|decorative|decor|pieces?|items?|accents?|accessor(?:y|ies))\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return undefined;
  // Cabinetry / appliances / furniture are resolved by the main rules.
  if (/\b(cabinets?|cupboards?|drawers?|pullouts?|vanit(?:y|ies)|sinks?|fridges?|refrigerators?|ranges?|ovens?|hoods?|dishwashers?|chairs?|stools?|sets?|islands?)\b/.test(t)) {
    return undefined;
  }
  const pick = (id: string) => CATALOG_ITEMS.find((c) => c.id === id);
  const rules: Array<[RegExp, string]> = [
    [/\b(pampas|ceramic\s+vases?)\b/, "decor-vase-pampas"],
    [/\b(olive|urns?)\b/, "decor-olive-branches"],
    [/\b(flowers?|floral|bouquets?|blooms?|roses?|tulips?|peonies|centerpiece\s+flowers?)\b/, "decor-table-flowers"],
    [/\bvases?\b/, "decor-table-flowers"],
    [/\bsnake\s+plants?\b/, "decor-plant-snake"],
    [/\b(fig|fiddle|indoor\s+trees?|trees?)\b/, "decor-fiddle-leaf"],
    [/\b(bird\s+of\s+paradise|paradise)\b/, "decor-bird-of-paradise"],
    [/\bbonsai\b/, "decor-bonsai-juniper"],
    [/\b(herbs?|herb\s+planters?)\b/, "decor-herb-planters"],
    [/\b(monstera|plants?|greenery|potted|planters?)\b/, "decor-monstera"],
    [/\blemons?\b/, "decor-lemon-bowl"],
    [/\b(fruits?|bowls?|centerpieces?|centrepieces?)\b/, "decor-fruit-bowl"],
    [/\bcandles?\b/, "decor-candle-holders"],
    [/\b(charcuterie|serving\s+boards?)\b/, "decor-charcuterie-board"],
    [/\bcutting\s+boards?\b/, "decor-cutting-board-stack"],
    [/\b(pot\s+racks?|hanging\s+pots?|copper\s+(?:pots?|rack))\b/, "decor-copper-cookware-rack"],
    [/\b(cookware|pots?|pans?)\b/, "decor-cookware-set"],
    [/\bspice\s+(?:carousel|rack|organi[sz]er)s?\b/, "decor-spice-carousel"],
    [/\bcanisters?\b/, "decor-countertop-canisters"],
    [/\b(crocks?|utensil\s+holders?)\b/, "decor-stoneware-crock"],
    [/\b(rugs?|runners?)\b/, "decor-runner-vintage"],
    [/\bmirrors?\b/, "decor-wall-mirror-round"],
    [/\b(wall|display|floating)\s+shel(?:f|ves)\b/, "decor-wall-shelf"],
  ];
  for (const [re, id] of rules) {
    if (re.test(t)) return pick(id);
  }
  return undefined;
}

export function resolveCatalogItem(
  rawInput?: string,
  itemType?: string,
  activeContext?: string
): CatalogItem | undefined {
  const clean = String(rawInput || itemType || "").toLowerCase().trim();
  const stripped = clean.replace(/['"#\-_]/g, " ").replace(/\s+/g, " ").trim();

  // Strip directional placement phrases so "on north wall" is not confused with a "wall cabinet"
  // Also strip room-corner locations ("in the north-west corner") so they never
  // resolve to a corner CABINET; "corner cabinet" itself is kept.
  const itemText = clean
    .replace(/(?:on|to|in|at|against|along)?\s*(?:the\s+)?(?:north|south|east|west|left|right|top|bottom|front|back)\s+wall\b/gi, "")
    .replace(
      /(?:on|to|in|into|at|near)?\s*(?:the\s+)?(?:(?:north|south|east|west|top|bottom|left|right)[\s-]*){1,2}corner(?:\s+of\s+the\s+room)?\b/gi,
      "",
    )
    .replace(/(?:in|at|into)\s+(?:the|a)\s+corner(?:\s+of\s+the\s+room)?\b/gi, "")
    .trim();

  // 1. Direct ID match
  if (clean) {
    const direct = CATALOG_ITEMS.find((c) => c.id.toLowerCase() === clean);
    if (direct) return direct;
  }

  // 2. Exact or normalized item name match
  if (stripped) {
    const exactNameMatch = CATALOG_ITEMS.find((c) => {
      const cNorm = c.name.toLowerCase().replace(/['"#\-_]/g, " ").replace(/\s+/g, " ").trim();
      return cNorm === stripped || stripped.includes(cNorm);
    });
    if (exactNameMatch) return exactNameMatch;
  }

  // 2B. Decor by name ("flower decorator", "table flowers", "a plant", "candles").
  // Runs before the table / appliance / cabinet rules so decor words never turn
  // into furniture or cabinets ("flower" once resolved to a LOWER cabinet).
  const decor = resolveDecorItem(itemText);
  if (decor) return decor;

  const mentionsStandaloneTable =
    /\btables?\b/i.test(itemText) &&
    !isExplicitDiningSetRequest(itemText) &&
    !/\b(?:on|onto|to)\s+(?:the\s+)?(?:dining\s+)?tables?\b/i.test(itemText);
  if (mentionsStandaloneTable) {
    return resolveStandaloneTableItem(itemText);
  }

  const has36 = itemText.includes("36") || clean.includes("36");
  const has30 = itemText.includes("30") || clean.includes("30");
  const has24 = itemText.includes("24") || clean.includes("24");
  const has18 = itemText.includes("18") || clean.includes("18");
  const has12 = itemText.includes("12") || clean.includes("12");
  const has60 = itemText.includes("60") || clean.includes("60");
  const has72 = itemText.includes("72") || clean.includes("72");

  // 3. Specific Named Appliances, Plumbing, Bathroom, Tall Units, Islands & Specialty Cabinets FIRST
  if (fuzzyMatchAny(itemText, ["vanity"])) {
    if (has36 || itemText.includes("single")) return CATALOG_ITEMS.find((c) => c.id === "vanity-single-36");
    return CATALOG_ITEMS.find((c) => c.id === "vanity-double-60") || CATALOG_ITEMS.find((c) => c.category === "vanity");
  }
  if (clean === "bath-toilet-modern" || fuzzyMatchAny(itemText, ["toilet", "commode"]) || /\bwc\b/.test(itemText)) {
    return CATALOG_ITEMS.find((c) => c.id === "bath-toilet-elongated") ||
      CATALOG_ITEMS.find((c) => c.category === "bath_fixture" && c.id.includes("toilet"));
  }
  if (itemText.includes("tub") || fuzzyMatchAny(itemText, ["bathtub"])) {
    return CATALOG_ITEMS.find((c) => c.id === "bath-tub-freestanding") ||
      CATALOG_ITEMS.find((c) => c.id.includes("tub"));
  }
  if (fuzzyMatchAny(itemText, ["shower"])) {
    return CATALOG_ITEMS.find((c) => c.id === "bath-shower-glass-48") ||
      CATALOG_ITEMS.find((c) => c.id.includes("shower"));
  }
  if (fuzzyMatchAny(itemText, ["chimney"]) || itemText.includes("hood") || itemText.includes("vent")) {
    return CATALOG_ITEMS.find((c) => c.id === "appliance-hood-36") ||
      CATALOG_ITEMS.find((c) => c.id.includes("hood"));
  }
  if (fuzzyMatchAny(itemText, ["dishwasher"])) {
    return CATALOG_ITEMS.find((c) => c.id === "appliance-dishwasher-24");
  }
  if (fuzzyMatchAny(itemText, ["fridge", "refrigerator", "freezer"])) {
    if (fuzzyMatchAny(itemText, ["bridge", "cabinet", "upper"]) || itemText.includes("over")) {
      return CATALOG_ITEMS.find((c) => c.id === "wall-bridge-36-18");
    }
    return CATALOG_ITEMS.find((c) => c.id === "appliance-fridge-36") ||
      CATALOG_ITEMS.find((c) => c.category === "appliance" && c.id.includes("fridge"));
  }
  if (itemText.includes("oven") && (itemText.includes("tall") || fuzzyMatchAny(itemText, ["cabinet", "double"]))) {
    return CATALOG_ITEMS.find((c) => c.id === "tall-oven-30");
  }
  if (fuzzyMatchAny(itemText, ["range", "stove", "cooktop"]) || itemText.includes("oven")) {
    return CATALOG_ITEMS.find((c) => c.id === "appliance-range-30") ||
      CATALOG_ITEMS.find((c) => c.category === "appliance" && c.id.includes("range"));
  }
  if (fuzzyMatchAny(itemText, ["island"])) {
    if (has60 || itemText.includes("prep") || itemText.includes("sink")) {
      return CATALOG_ITEMS.find((c) => c.id === "island-prep-60");
    }
    if (has72 || fuzzyMatchAny(itemText, ["seating"])) {
      return CATALOG_ITEMS.find((c) => c.id === "island-unit-72");
    }
    return CATALOG_ITEMS.find((c) => c.id === "island-unit-72") || CATALOG_ITEMS.find((c) => c.category === "island_cabinet");
  }
  if (fuzzyMatchAny(itemText, ["pantry", "utility", "broom"])) {
    if (fuzzyMatchAny(itemText, ["utility", "broom"]) || has18) return CATALOG_ITEMS.find((c) => c.id === "tall-broom-18");
    if (fuzzyMatchAny(itemText, ["glass"])) return CATALOG_ITEMS.find((c) => c.id === "tall-glass-pantry-30");
    if (has24 || itemText.includes("single")) return CATALOG_ITEMS.find((c) => c.id === "tall-pantry-24");
    return CATALOG_ITEMS.find((c) => c.id === "tall-pantry-30");
  }
  if (fuzzyMatchAny(itemText, ["apron", "farmhouse"])) {
    return CATALOG_ITEMS.find((c) => c.id === "base-apron-sink-36");
  }
  if (itemText.includes("sink") || fuzzyMatchAny(itemText, ["basin", "faucet"])) {
    if (fuzzyMatchAny(itemText, ["cabinet", "undermount"]) || itemText.includes("base")) {
      return CATALOG_ITEMS.find((c) => c.id === "base-sink-36") || CATALOG_ITEMS.find((c) => c.id === "sink-double-undermount");
    }
    return CATALOG_ITEMS.find((c) => c.id === "sink-double-undermount") ||
      CATALOG_ITEMS.find((c) => c.category === "sink_faucet");
  }

  if (/\b(paintings?|pictures?|wall\s+art|artwork|canvases?)\b/.test(itemText)) {
    if (/\bbauhaus|geometric\b/.test(itemText)) {
      return CATALOG_ITEMS.find((c) => c.id === "decor-wall-art-bauhaus");
    }
    if (/\b(landscape|botanical|nature)\b/.test(itemText)) {
      return CATALOG_ITEMS.find((c) => c.id === "decor-wall-art-landscape");
    }
    return CATALOG_ITEMS.find((c) => c.id === "decor-wall-art-abstract");
  }
  if (/\bfruit\s+(?:bowl|ball)\b/.test(itemText)) {
    return CATALOG_ITEMS.find((c) => c.id === "decor-fruit-bowl");
  }

  // Specialty Cabinetry by Function & Door Type (Fuzzy Mispronunciation Tolerant)
  if (fuzzyMatchAny(itemText, ["glass", "mullion"]) && (fuzzyMatchAny(itemText, ["cabinet", "upper", "display"]) || itemText.includes("wall") || has30 || has36)) {
    if (has36 || itemText.includes("wide")) return CATALOG_ITEMS.find((c) => c.id === "wall-glass-36-36");
    return CATALOG_ITEMS.find((c) => c.id === "wall-glass-30-36");
  }
  if (itemText.includes("open") || fuzzyMatchAny(itemText, ["shelf"])) {
    return CATALOG_ITEMS.find((c) => c.id === "wall-open-24");
  }
  if (fuzzyMatchAny(itemText, ["bridge"]) || itemText.includes("over-fridge") || itemText.includes("over fridge")) {
    return CATALOG_ITEMS.find((c) => c.id === "wall-bridge-36-18");
  }
  if (fuzzyMatchAny(itemText, ["diagonal"])) {
    return CATALOG_ITEMS.find((c) => c.id === "wall-corner-24");
  }
  if (fuzzyMatchAny(itemText, ["trash", "waste", "garbage", "recycling"])) {
    return CATALOG_ITEMS.find((c) => c.id === "base-trash-18");
  }
  if (fuzzyMatchAny(itemText, ["spice", "pullout"])) {
    return CATALOG_ITEMS.find((c) => c.id === "base-standard-12");
  }
  if (itemText.includes("lazy") || fuzzyMatchAny(itemText, ["susan"]) || (fuzzyMatchAny(itemText, ["corner"]) && !fuzzyMatchAny(itemText, ["upper", "diagonal"]) && !itemText.includes("wall"))) {
    return CATALOG_ITEMS.find((c) => c.id === "base-corner-36");
  }
  if (fuzzyMatchAny(itemText, ["drawer"])) {
    if (has30 || itemText.includes("deep")) return CATALOG_ITEMS.find((c) => c.id === "base-drawer-30");
    return CATALOG_ITEMS.find((c) => c.id === "base-drawer-24");
  }

  // 4. Upper Cabinets vs Base Cabinets by Size
  const isWallCab =
    itemText.includes("wall") ||
    fuzzyMatchAny(itemText, ["upper", "overhead"]) ||
    itemText.includes("top cabinet") ||
    /\bw\s*(?:36|30|24|18|12)\b/.test(itemText) ||
    itemType === "wall_cabinet" ||
    itemType === "wall";

  const isBaseCab =
    itemText.includes("base") ||
    fuzzyMatchAny(itemText, ["lower"]) ||
    /\bb\s*(?:36|30|24|18|12)\b/.test(itemText) ||
    itemType === "base_cabinet";

  if (isWallCab && !isBaseCab) {
    if (fuzzyMatchAny(itemText, ["corner"])) return CATALOG_ITEMS.find((c) => c.id === "wall-corner-24");
    if (has36) return CATALOG_ITEMS.find((c) => c.id === "wall-standard-36");
    if (has30) return CATALOG_ITEMS.find((c) => c.id === "wall-standard-30");
    if (has24) return CATALOG_ITEMS.find((c) => c.id === "wall-standard-24");
    if (has18) return CATALOG_ITEMS.find((c) => c.id === "wall-standard-18");
    return CATALOG_ITEMS.find((c) => c.id === "wall-standard-36") || CATALOG_ITEMS.find((c) => c.id === "wall-standard-30");
  }

  if (isBaseCab) {
    if (has36) return CATALOG_ITEMS.find((c) => c.id === "base-standard-36");
    if (has30) return CATALOG_ITEMS.find((c) => c.id === "base-standard-30");
    if (has24) return CATALOG_ITEMS.find((c) => c.id === "base-standard-24");
    if (has18) return CATALOG_ITEMS.find((c) => c.id === "base-standard-18");
    if (has12) return CATALOG_ITEMS.find((c) => c.id === "base-standard-12");
    return CATALOG_ITEMS.find((c) => c.id === "base-standard-36");
  }

  // 3B. Individual Chairs, Stools, Tables & Dining Sets
  if (fuzzyMatchAny(itemText, ["stool", "bar stool", "barstool"])) {
    return CATALOG_ITEMS.find((c) => c.id === "stool-bar-walnut") || CATALOG_ITEMS.find((c) => c.subcategory === "chair");
  }
  if (isExplicitDiningSetRequest(itemText)) {
    if (fuzzyMatchAny(itemText, ["round"])) return CATALOG_ITEMS.find((c) => c.id === "dining-set-round-4");
    if (fuzzyMatchAny(itemText, ["bistro"])) return CATALOG_ITEMS.find((c) => c.id === "dining-set-bistro-2");
    if (fuzzyMatchAny(itemText, ["oval"])) return CATALOG_ITEMS.find((c) => c.id === "dining-set-oval-6");
    if (fuzzyMatchAny(itemText, ["counter"])) return CATALOG_ITEMS.find((c) => c.id === "dining-set-counter-4");
    return CATALOG_ITEMS.find((c) => c.id === "dining-set-rect-6");
  }
  const negatesChairs = /\b(?:without|no|excluding|exclude|minus|not)\s+(?:any\s+)?chairs?\b/i.test(itemText);
  if (fuzzyMatchAny(itemText, ["chair", "armchair", "wishbone", "velvet", "boucle", "nordic"]) && !itemText.includes("set") && !negatesChairs) {
    if (fuzzyMatchAny(itemText, ["wishbone"])) return CATALOG_ITEMS.find((c) => c.id === "dining-chair-wishbone");
    if (fuzzyMatchAny(itemText, ["velvet", "emerald"])) return CATALOG_ITEMS.find((c) => c.id === "dining-chair-velvet");
    if (fuzzyMatchAny(itemText, ["boucle", "armchair"])) return CATALOG_ITEMS.find((c) => c.id === "dining-chair-boucle");
    if (fuzzyMatchAny(itemText, ["nordic", "wood", "spindle"])) return CATALOG_ITEMS.find((c) => c.id === "dining-chair-wood");
    return CATALOG_ITEMS.find((c) => c.id === "dining-chair-modern") || CATALOG_ITEMS.find((c) => c.subcategory === "chair");
  }
  // Standalone Size Mention ("add 36", "add 30", "add 24")
  if (has36) {
    return activeContext === "wall_cabinets"
      ? CATALOG_ITEMS.find((c) => c.id === "wall-standard-36")
      : CATALOG_ITEMS.find((c) => c.id === "base-standard-36");
  }
  if (has30) {
    return activeContext === "wall_cabinets"
      ? CATALOG_ITEMS.find((c) => c.id === "wall-standard-30")
      : CATALOG_ITEMS.find((c) => c.id === "base-standard-30");
  }
  if (has24) {
    return activeContext === "wall_cabinets"
      ? CATALOG_ITEMS.find((c) => c.id === "wall-standard-24")
      : CATALOG_ITEMS.find((c) => c.id === "base-standard-24");
  }
  if (has18) {
    return activeContext === "wall_cabinets"
      ? CATALOG_ITEMS.find((c) => c.id === "wall-standard-18")
      : CATALOG_ITEMS.find((c) => c.id === "base-standard-18");
  }
  if (has12) {
    return CATALOG_ITEMS.find((c) => c.id === "base-standard-12");
  }

  // 5. Generic Cabinet Fallback
  if (
    itemText.includes("cabinet") ||
    itemText.includes("cupboard") ||
    itemText === "that" ||
    itemText === "this" ||
    itemText === "it" ||
    !itemText
  ) {
    if (activeContext === "wall_cabinets") {
      return CATALOG_ITEMS.find((c) => c.id === "wall-standard-36") || CATALOG_ITEMS.find((c) => c.id === "wall-standard-30");
    }
    return CATALOG_ITEMS.find((c) => c.id === "base-standard-36") ||
      CATALOG_ITEMS.find((c) => c.id === "base-standard-30") ||
      CATALOG_ITEMS.find((c) => c.category === "base_cabinet");
  }

  // 6. Fuzzy match on item id, name, description, or sku
  return CATALOG_ITEMS.find(
    (c) =>
      c.id.toLowerCase().includes(itemText) ||
      c.name.toLowerCase().includes(itemText) ||
      c.name.toLowerCase().replace(/['"#\-_]/g, "").includes(stripped) ||
      c.sku.toLowerCase() === itemText
  );
}

export const AddCatalogObjectSchema = {
  parse: (args: any) => ({
    catalogId: String(args?.catalogId || args?.id || args?.name || "base-standard-36").trim(),
    wall: normalizeTargetWall(args?.wall || args?.direction || args?.preferredWall),
    itemType: args?.itemType,
    besideWindow: args?.besideWindow === true,
    windowSide: args?.windowSide,
  }),
};

export const AddWallOpeningSchema = {
  parse: (args: any) => {
    const typeStr = String(args?.type || "").toLowerCase();
    const nameStr = String(args?.name || "").toLowerCase();
    let rawType = "door";
    if (["window", "door", "sliding_door", "cased_opening", "double_door", "bifold_door"].includes(args?.type)) {
      rawType = args.type;
    } else if (typeStr.includes("win") || nameStr.includes("win")) {
      rawType = "window";
    } else if (typeStr.includes("door") || nameStr.includes("door") || typeStr.includes("slider")) {
      rawType = "door";
    }
    const isDoor = rawType !== "window";
    const defaultWidth = isDoor ? 36 : 48;
    const defaultHeight = isDoor ? 84 : 48;
    const defaultSill = isDoor ? 0 : 40;
    const rawSill = args?.sillHeightInches !== undefined
      ? Number(args.sillHeightInches)
      : (args?.elevation !== undefined ? Number(args.elevation) : defaultSill);

    return {
      name: String(args?.name || (isDoor ? "Door" : "Window")),
      type: rawType,
      wall: ["north", "south", "east", "west"].includes(args?.wall) ? args.wall : "east",
      widthInches: Math.max(18, Math.min(144, Number(args?.widthInches) || defaultWidth)),
      heightInches: Math.max(24, Math.min(120, Number(args?.heightInches) || defaultHeight)),
      // Doors must always be grounded on the floor (sillHeightInches = 0)
      sillHeightInches: isDoor ? 0 : Math.max(0, Math.min(84, isNaN(rawSill) ? defaultSill : rawSill)),
      offsetInches: Math.max(0, Number(args?.offsetInches) || 48),
      centered: args?.centered === true,
    };
  },
};

export const ApplyMaterialsPaletteSchema = {
  parse: (args: any) => ({
    wallDesign: args?.wallDesign || args?.wall_design || args?.design,
    countertopMaterial: args?.countertopMaterial || args?.countertop_material || args?.material,
    colorHex: args?.colorHex || args?.color,
  }),
};

export const SetViewportModeSchema = {
  parse: (args: any) => ({
    mode: ["2d", "3d", "split"].includes(args?.mode) ? args.mode : undefined,
    action: args?.action,
  }),
};

export const ShowCatalogShelfSchema = {
  parse: (args: any) => ({
    category: String(args?.category || "walls"),
    decorTypes: Array.isArray(args?.decorTypes) ? (args.decorTypes as unknown[]).filter(isDecorGroupId) : undefined,
  }),
};

export const ClearRoomSchema = {
  parse: (args: any) => ({
    confirmed: Boolean(args?.confirmed),
  }),
};

export const DeleteObjectSchema = {
  parse: (args: any) => {
    const ids = Array.isArray(args?.objectIds)
      ? args.objectIds
      : args?.objectId
      ? [args.objectId]
      : typeof args?.id === "string"
      ? [args.id]
      : [];
    const cat = String(args?.category || "").toLowerCase().trim();
    const validCats = ["hood", "wall_cabinet", "base_cabinet", "tall_cabinet", "island", "appliance", "sink", "furniture", "decor", "any_cabinet"];
    return {
      targetName: String(args?.targetName || args?.name || "").trim(),
      objectIds: ids.map((x: any) => String(x).trim()).filter(Boolean) as string[],
      category: validCats.includes(cat) ? cat : undefined,
      wall: args?.wall ? String(args.wall) : undefined,
      overlapsObjectId: args?.overlapsObjectId ? String(args.overlapsObjectId) : undefined,
      all: args?.all === true,
    };
  },
};

export const MoveObjectSchema = {
  parse: (args: any) => ({
    targetName: String(args?.targetName || args?.name || args?.id || "").trim(),
    wall: normalizeTargetWall(args?.wall || args?.direction || args?.targetWall),
    besideWindow: args?.besideWindow === true,
    windowSide: args?.windowSide,
  }),
};

export function findPlacedObject(targetName: string, objects: any[]): any | undefined {
  if (!Array.isArray(objects) || objects.length === 0) return undefined;
  if (!targetName) return objects[objects.length - 1];

  const clean = targetName.toLowerCase().replace(/['"#]/g, "").trim();
  if (
    /^(?:it|that|this|(?:the\s+)?last(?:\s+one)?|the\s+one|that\s+one|this\s+one|previous|recent|the\s+recent|item|the\s+item|selected|current|selected\s+item|the\s+selected(?:\s+item|\s+object)?|active\s+item)?$/.test(
      clean,
    )
  ) {
    return objects[objects.length - 1];
  }

  // 1. Direct ID match
  const byId = objects.find((o) => o.id === targetName || o.id.toLowerCase() === clean);
  if (byId) return byId;

  // 2. Wall-specific filtering (e.g. "north wall cabinet", "the one on the north wall")
  if (clean.includes("north") || clean.includes("south") || clean.includes("east") || clean.includes("west")) {
    const targetWall = clean.includes("north") ? "north" : clean.includes("south") ? "south" : clean.includes("west") ? "west" : "east";
    const wallMatches = objects.filter((o) => {
      if (targetWall === "north" && o.position.z <= 6) return true;
      if (targetWall === "south" && o.position.z >= 100) return true;
      if (targetWall === "west" && o.position.x <= 6) return true;
      if (targetWall === "east" && o.position.x >= 100) return true;
      return false;
    });
    if (wallMatches.length > 0) {
      const kind = kindFromText(clean);
      if (kind) {
        const byKind = wallMatches.filter((o) => matchesKind(o, kind));
        if (byKind.length > 0) return byKind[byKind.length - 1];
        return undefined;
      }
      return wallMatches[wallMatches.length - 1];
    }
  }

  // 3. Exact or substring match on name
  const byName = objects.find((o) => {
    const oName = (o.name || "").toLowerCase().replace(/['"#]/g, "").trim();
    return oName === clean || oName.includes(clean) || clean.includes(oName);
  });
  if (byName) return byName;

  // 4. Decor-specific semantic matching (plants, vases, mirrors, bowls, art, shelves, accessories)
  if (
    clean.includes("plant") ||
    clean.includes("tree") ||
    clean.includes("fig") ||
    clean.includes("monstera") ||
    clean.includes("snake") ||
    clean.includes("bonsai")
  ) {
    const plantObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("plant") ||
          o.catalogId?.includes("fig") ||
          o.catalogId?.includes("monstera") ||
          o.catalogId?.includes("bonsai") ||
          o.name?.toLowerCase().includes("tree") ||
          o.name?.toLowerCase().includes("plant"))
    );
    if (plantObj) return plantObj;
  }

  if (clean.includes("vase") || clean.includes("flower") || clean.includes("olive") || clean.includes("peony")) {
    const vaseObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("vase") ||
          o.catalogId?.includes("flower") ||
          o.catalogId?.includes("olive") ||
          o.name?.toLowerCase().includes("vase"))
    );
    if (vaseObj) return vaseObj;
  }

  if (clean.includes("bowl") || clean.includes("fruit")) {
    const bowlObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("bowl") || o.name?.toLowerCase().includes("fruit"))
    );
    if (bowlObj) return bowlObj;
  }

  if (clean.includes("mirror")) {
    const mirrorObj = objects.find(
      (o) =>
        o.catalogId?.includes("mirror") ||
        o.name?.toLowerCase().includes("mirror")
    );
    if (mirrorObj) return mirrorObj;
  }

  if (clean.includes("art") || clean.includes("canvas") || clean.includes("painting") || clean.includes("bauhaus") || clean.includes("frame")) {
    const artObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("art") || o.name?.toLowerCase().includes("art"))
    );
    if (artObj) return artObj;
  }

  if (clean.includes("shelf") || clean.includes("shelving")) {
    const shelfObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("shelf") || o.name?.toLowerCase().includes("shelf"))
    );
    if (shelfObj) return shelfObj;
  }

  if (clean.includes("candle")) {
    const candleObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("candle") || o.name?.toLowerCase().includes("candle"))
    );
    if (candleObj) return candleObj;
  }

  if (clean.includes("herb")) {
    const herbObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("herb") || o.name?.toLowerCase().includes("herb"))
    );
    if (herbObj) return herbObj;
  }

  if (clean.includes("board") || clean.includes("serving") || clean.includes("charcuterie")) {
    const boardObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("board") || o.name?.toLowerCase().includes("board"))
    );
    if (boardObj) return boardObj;
  }

  if (clean.includes("cookware") || clean.includes("dutch") || clean.includes("pot") || clean.includes("pan")) {
    const cookObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("cook") || o.name?.toLowerCase().includes("cookware"))
    );
    if (cookObj) return cookObj;
  }

  if (clean.includes("spice")) {
    const spiceObj = objects.find(
      (o) =>
        o.category === "decor" &&
        (o.catalogId?.includes("spice") || o.name?.toLowerCase().includes("spice"))
    );
    if (spiceObj) return spiceObj;
  }

  // 5. Match by number/index (e.g., "#1", "number 1", "first")
  const numMatch = clean.match(/(?:number|\#|no\.)?\s*(\d+)/i);
  if (numMatch) {
    const targetIdx = parseInt(numMatch[1], 10);
    const matches = objects.filter((o) => {
      if ((clean.includes("wall") || clean.includes("upper")) && o.category === "wall_cabinet") return true;
      if (clean.includes("base") && o.category === "base_cabinet") return true;
      if (clean.includes("cabinet") && (o.category === "base_cabinet" || o.category === "wall_cabinet" || o.category === "tall_cabinet")) return true;
      if (clean.includes("decor") && o.category === "decor") return true;
      if (clean.includes("chair") && o.category === "furniture") return true;
      if (clean.includes("vanity") && (o.category === "vanity" || o.category === "bath_fixture")) return true;
      return true;
    });
    if (matches[targetIdx - 1]) return matches[targetIdx - 1];
  }

  // 6. Match by category or catalog ID
  const byCat = objects.find((o) => {
    const cat = (o.category || "").toLowerCase();
    const cid = (o.catalogId || "").toLowerCase();
    return cat.includes(clean) || clean.includes(cat) || cid.includes(clean) || clean.includes(cid);
  });
  if (byCat) return byCat;

  // 7. Fuzzy keyword match: match individual words in item name
  const cleanTokens = clean.split(/\s+/).filter((w) => w.length >= 3);
  if (cleanTokens.length > 0) {
    const byToken = objects.find((o) => {
      const oName = (o.name || "").toLowerCase();
      const oCid = (o.catalogId || "").toLowerCase();
      return cleanTokens.some((tok) => oName.includes(tok) || oCid.includes(tok));
    });
    if (byToken) return byToken;
  }

  return undefined;
}

// =========================================================================
// ACTION REGISTRY INTERFACES & EXECUTOR
// =========================================================================

export interface Camera3DCommand {
  id: number;
  position?:
    | "center"
    | "inside"
    | "outside"
    | "north"
    | "south"
    | "east"
    | "west"
    | "north_east"
    | "north_west"
    | "south_east"
    | "south_west"
    | "next_corner"
    | "top_down";
  vantage?: "inside" | "outside";
  heightPreset?: "floor" | "low" | "counter" | "eye_level" | "high" | "ceiling" | "bird_eye";
  heightDelta?: "higher" | "lower";
  heightInches?: number;
  lookAtWall?: "north" | "south" | "east" | "west";
}

export interface ActionDispatcherContext {
  onUpdateDimensions?: (dims: any) => void;
  onSetAllWalls?: (active: boolean) => void;
  onToggleWall?: (wall: "north" | "south" | "east" | "west") => void;
  onAddMultipleObjects?: (objs: any[]) => void;
  onAddObject?: (item: any, opts?: any) => void;
  /** True when `project` is a live getter that reflects mutations immediately;
   *  enables strict before/after verification of add/delete tools. */
  liveProject?: boolean;
  onUpdateObject?: (id: string, updates: any) => void;
  onAddOpening?: (opening: any) => void;
  onUpdateOpening?: (updated: any) => void;
  onDeleteOpening?: (id: string) => void;
  onApplyMaterials?: (mats: any) => void;
  onSelectHardware?: (hw: "gold-bar" | "gold-pull" | "matte-black" | "nickel") => void;
  onSelectDesignMode?: (mode: "2d" | "3d" | "split") => void;
  onMoveCamera3D?: (command: Camera3DCommand) => void;
  onSelectTab?: (tab: "design" | "materials" | "quotes" | "review" | "notes" | "crm") => void;
  onSelectObject?: (id: string | null) => void;
  selectedObjectId?: string | null;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onFitToView?: () => void;
  onToggleLighting?: () => void;
  onToggleCeiling?: () => void;
  onToggleAutoRotate?: () => void;
  /** Returns false when there was nothing to undo. */
  onUndo?: () => boolean | void;
  /** Returns false when there was nothing to redo. */
  onRedo?: () => boolean | void;
  onClearRoom?: () => void;
  onDeleteObject?: (id: string) => void;
  onApplyTemplate?: (template: any) => void;
  activeTemplateId?: string;
  onApplyLayout?: (layoutType: string) => void;
  openCatalogShelf?: (category: string) => void;
  currentShelf?: string;
  requestDestructiveConfirmation?: (actionType: "clear_room" | "bulk_delete", details: string) => void;
  onGenerateDesignImage?: (args: {
    prompt: string;
    itemType?: string;
    editPrevious?: boolean;
    title?: string;
    count?: number;
    items?: ImageGenerationRequest[];
  }) => Promise<{ success: boolean; message: string; userMessage?: string }>;
  onApplyGeneratedImage?: (args: {
    target: "ceiling" | "countertop" | "flooring" | "wall" | "backsplash" | "door" | "window" | "cabinet" | "room" | "save_only";
    wall?: "north" | "south" | "east" | "west" | "all";
    saveToUploads?: boolean;
    imageId?: string;
    openingId?: string;
    option?: number;
  }) => Promise<{ success: boolean; message: string; userMessage?: string }>;
  project: any;
}

const recentActionCache = new Map<string, number>();

/** Clears the short duplicate-action guard (tests / new session). */
export function clearRecentActionCache(): void {
  recentActionCache.clear();
}

export function checkAndRecordAction(actionKey: string, cooldownMs = 2500): boolean {
  const now = Date.now();
  const lastTime = recentActionCache.get(actionKey);
  if (lastTime && now - lastTime < cooldownMs) {
    return true; // Already executed recently, skip duplicate
  }
  recentActionCache.set(actionKey, now);
  if (recentActionCache.size > 50) {
    for (const [k, t] of recentActionCache.entries()) {
      if (now - t > 10000) recentActionCache.delete(k);
    }
  }
  return false;
}

function findSurfacePlacement(
  item: CatalogItem | { id?: string; defaultDimensions?: any; dimensions?: any; rotation?: number },
  targetSurface: "table" | "island" | "countertop",
  objects: any[],
  surfaceObjectId?: string,
): { surfaceFound: boolean; position?: { x: number; y: number; z: number }; surface?: any; reason?: string } {
  const isSurfaceKind = (object: any): boolean => {
    if (targetSurface === "table") return isTable(object);
    if (targetSurface === "island") {
      return object.category === "island_cabinet" || String(object.catalogId || "").startsWith("island-");
    }
    return (
      object.category === "island_cabinet" ||
      object.category === "vanity" ||
      (object.category === "base_cabinet" &&
        !object.catalogId?.toLowerCase().includes("sink") &&
        !object.name?.toLowerCase().includes("sink"))
    );
  };
  const surfaces = surfaceObjectId
    ? objects.filter((object) => object.id === surfaceObjectId)
    : objects.filter(isSurfaceKind);
  if (surfaces.length === 0) return { surfaceFound: false };

  const dims = (item as any).dimensions || (item as any).defaultDimensions;
  const probe = { id: (item as any).id, dimensions: dims, rotation: (item as any).rotation ?? 0 };
  const others = objects.filter((o) => o.id !== probe.id);
  let lastReason: string | undefined;
  for (const surface of surfaces) {
    const res = placeOnSurface(probe, surface, others);
    if (res.ok && res.position) {
      return { surfaceFound: true, position: res.position, surface };
    }
    lastReason = res.reason;
  }
  // No single cabinet is big enough (e.g. a 30" microwave on 24" bases): treat
  // adjacent counters of the same height as one continuous top.
  if (targetSurface !== "table" && dims) {
    const first = rectOf(surfaces[0]);
    const spanning = placeOnCounterNear({
      item: { id: probe.id, dimensions: dims },
      supports: surfaces,
      objects: others,
      target: { x: (first.x0 + first.x1) / 2, z: (first.z0 + first.z1) / 2 },
    });
    if (spanning.ok && spanning.position) {
      return { surfaceFound: true, position: spanning.position, surface: spanning.surface };
    }
    lastReason = spanning.reason || lastReason;
  }
  return { surfaceFound: true, reason: lastReason };
}

const NAMED_WALL_COLORS: Array<[RegExp, string]> = [
  [/\b(sage|soft\s*sage|mint|eucalyptus)\b/i, "#CCD5C0"],
  [/\b(forest|hunter|emerald|dark\s*green|green)\b/i, "#2F4F3E"],
  [/\b(navy|coastal\s*navy|midnight|dark\s*blue|blue)\b/i, "#002f5e"],
  [/\b(sky|light\s*blue|powder\s*blue|baby\s*blue)\b/i, "#BFDBFE"],
  [/\b(teal|turquoise)\b/i, "#0F766E"],
  [/\b(charcoal|dark\s*gr[ae]y|anthracite|graphite)\b/i, "#334155"],
  [/\b(slate|medium\s*gr[ae]y|gr[ae]y)\b/i, "#94A3B8"],
  [/\b(greige|warm\s*greige|taupe)\b/i, "#D4CFC7"],
  [/\b(oatmeal|sand|beige|tan|warm\s*sand)\b/i, "#D8C2A7"],
  [/\b(terracotta|brick\s*red|rust|crimson|red|burgundy)\b/i, "#991B1B"],
  [/\b(blush|pink|rose)\b/i, "#E8B4B8"],
  [/\b(cream|ivory|linen|off\s*white)\b/i, "#F5F0E6"],
  [/\b(alabaster|chantilly|pure\s*white|white)\b/i, "#FFFFFF"],
  [/\b(black|matte\s*black|obsidian|espresso)\b/i, "#1E293B"],
  [/\b(yellow|mustard|gold|ochre)\b/i, "#D97706"],
];

export function resolveWallColorHex(raw?: string): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (/^#[0-9A-Fa-f]{3,8}$/.test(trimmed)) return trimmed;
  for (const [pattern, hex] of NAMED_WALL_COLORS) {
    if (pattern.test(trimmed)) return hex;
  }
  return undefined;
}

export function resolveCabinetColorSwatch(raw?: string): { hex: string; name: string } | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  const low = trimmed.toLowerCase();
  if (/^#[0-9A-Fa-f]{3,8}$/.test(trimmed)) {
    const known = LUXURY_COLOR_SWATCHES.find((s) => s.hex.toLowerCase() === low);
    return { hex: trimmed, name: known ? known.name : trimmed };
  }
  const swatch =
    LUXURY_COLOR_SWATCHES.find((s) => s.name.toLowerCase() === low) ||
    LUXURY_COLOR_SWATCHES.find((s) => s.name.toLowerCase().includes(low) || low.includes(s.name.toLowerCase().split(" ")[0]));
  if (swatch) return { hex: swatch.hex, name: swatch.name };

  const preset = PRESET_FINISHES.find(
    (p) => p.id.toLowerCase() === low || p.name.toLowerCase().includes(low)
  );
  if (preset) return { hex: preset.color, name: preset.name };

  const wallHex = resolveWallColorHex(trimmed);
  if (wallHex) return { hex: wallHex, name: trimmed };
  return undefined;
}

export function resolveDoorStyleId(
  raw?: string
): "shaker" | "slab" | "fluted" | "glass_inset" | "raised_panel" | "handleless" | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const low = raw.toLowerCase().trim();
  const exact = PRESET_DOOR_STYLES.find(
    (s) => s.id === low || s.name.toLowerCase() === low
  );
  if (exact) return exact.id as any;
  if (low.includes("flut") || low.includes("louver") || low.includes("reed") || low.includes("slat")) return "fluted";
  if (low.includes("slab") || low.includes("flat") || low.includes("flush")) return "slab";
  if (low.includes("glass") || low.includes("inset") || low.includes("vitrine")) return "glass_inset";
  if (low.includes("raised") || low.includes("traditional") || low.includes("pillow")) return "raised_panel";
  if (low.includes("handleless") || low.includes("j-pull") || low.includes("j pull") || low.includes("finger")) return "handleless";
  if (low.includes("shaker")) return "shaker";
  return undefined;
}

function resolveTargetObject(targetName: string | undefined, ctx: ActionDispatcherContext): any | undefined {
  const objs = ctx.project?.objects;
  if (!Array.isArray(objs) || objs.length === 0) return undefined;
  const clean = String(targetName || "").trim();
  const isDeictic =
    !clean ||
    /^(it|that|this|selected|current|the selected.*|selected item|active item|the last one|last one|previous)$/i.test(
      clean,
    );
  if (isDeictic && ctx.selectedObjectId) {
    const sel = objs.find((o: any) => o.id === ctx.selectedObjectId);
    if (sel) return sel;
  }
  return findPlacedObject(clean, objs);
}

const CABINET_CATEGORIES = new Set(["base_cabinet", "wall_cabinet", "tall_cabinet", "island_cabinet", "vanity"]);
const CABINET_TYPE_BY_CATEGORY: Record<string, string> = {
  base_cabinet: "base",
  wall_cabinet: "upper",
  tall_cabinet: "tall",
  island_cabinet: "island",
  vanity: "vanity",
};

/** Cabinet group filter ("all base cabinets", "everything but the island"). */
function requestedCabinetTypes(args: any): Set<string> | null {
  const list = Array.isArray(args?.cabinetTypes) ? args.cabinetTypes.filter((t: unknown) => typeof t === "string") : [];
  return list.length > 0 ? new Set(list) : null;
}

function adjustCabinetsAroundOpenings(
  targetWall: string | undefined,
  ctx: ActionDispatcherContext,
): { success: boolean; message: string } {
  if (!ctx.onUpdateObject) {
    return { success: false, message: "Update operation not supported." };
  }
  const dims = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144, heightInches: 108 };
  const objects = ctx.project?.objects || [];
  const openings = ctx.project?.openings || [];

  const wallsToCheck: Array<"north" | "south" | "east" | "west"> = targetWall
    ? [targetWall.toLowerCase() as "north" | "south" | "east" | "west"]
    : ["north", "south", "east", "west"];

  let movedCount = 0;
  let removedCount = 0;

  for (const wall of wallsToCheck) {
    const wallOpenings = openings.filter((op: any) => op.wall === wall);
    if (wallOpenings.length === 0) continue;

    const isHorizontalWall = wall === "north" || wall === "south";
    const wallSpan = isHorizontalWall ? dims.widthInches : dims.lengthInches;

    // Identify upper/wall/tall/base cabinets mounted on this wall
    const wallCabinets = objects.filter((o: any) => {
      if (
        o.category !== "wall_cabinet" &&
        o.category !== "tall_cabinet" &&
        o.category !== "base_cabinet"
      ) {
        return false;
      }
      const x = o.position?.x || 0;
      const z = o.position?.z || 0;
      const isRotated = o.rotation === 90 || o.rotation === 270;
      const d = isRotated ? (o.dimensions?.width || 12) : (o.dimensions?.depth || 12);
      const w = isRotated ? (o.dimensions?.depth || 12) : (o.dimensions?.width || 12);
      if (wall === "north") return z <= 12;
      if (wall === "south") return z + d >= dims.lengthInches - 12;
      if (wall === "west") return x <= 12;
      return x + w >= dims.widthInches - 12;
    });

    if (wallCabinets.length === 0) continue;

    // Compute blocked intervals from openings on this wall (exact opening span, supporting alias fields)
    const blocked: Array<{ start: number; end: number; op: any }> = wallOpenings.map((op: any) => {
      const offset = op.offsetInches ?? op.offset ?? 0;
      const opW = op.widthInches ?? op.width ?? (op.type === "window" ? 48 : 36);
      const start = Math.max(0, offset);
      const end = Math.min(wallSpan, offset + opW);
      return { start, end, op };
    });

    const overlapsOpening = (start: number, end: number, cabY: number, cabH: number) =>
      blocked.some((b) => {
        if (end <= b.start + 0.5 || start >= b.end - 0.5) return false;
        const sill = b.op.sillHeightInches ?? b.op.elevation ?? (b.op.type === "window" ? 36 : 0);
        const opH = b.op.heightInches ?? b.op.height ?? (b.op.type === "window" ? 48 : 84);
        const opTop = sill + opH;
        return cabY < opTop - 0.5 && cabY + cabH > sill + 0.5;
      });

    // Track already-occupied segments from non-overlapping cabinets on this wall
    const occupied: Array<{ start: number; end: number }> = [];
    const toRelocate: any[] = [];

    for (const cab of wallCabinets) {
      const start = isHorizontalWall ? cab.position?.x || 0 : cab.position?.z || 0;
      const cabLen = cab.dimensions?.width || 24;
      const end = start + cabLen;
      const cabY = cab.position?.y ?? (cab.category === "wall_cabinet" ? 54 : 0);
      const cabH = cab.dimensions?.height || 30;
      if (overlapsOpening(start, end, cabY, cabH)) {
        toRelocate.push(cab);
      } else {
        occupied.push({ start, end });
      }
    }

    for (const cab of toRelocate) {
      const cabLen = cab.dimensions?.width || 24;
      const cabY = cab.position?.y ?? (cab.category === "wall_cabinet" ? 54 : 0);
      const cabH = cab.dimensions?.height || 30;
      const curStart = isHorizontalWall ? cab.position?.x || 0 : cab.position?.z || 0;

      // Search candidate positions along the wall for the closest non-overlapping slot
      let bestPos: number | null = null;
      let bestDist = Infinity;
      for (let cand = 0; cand <= wallSpan - cabLen; cand += 1) {
        const candEnd = cand + cabLen;
        if (overlapsOpening(cand, candEnd, cabY, cabH)) continue;
        const hitsCab = occupied.some((occ) => cand < occ.end - 0.5 && candEnd > occ.start + 0.5);
        if (hitsCab) continue;
        const dist = Math.abs(cand - curStart);
        if (dist < bestDist) {
          bestDist = dist;
          bestPos = cand;
        }
      }

      if (bestPos !== null) {
        occupied.push({ start: bestPos, end: bestPos + cabLen });
        ctx.onUpdateObject(cab.id, {
          position: {
            ...cab.position,
            ...(isHorizontalWall ? { x: bestPos } : { z: bestPos }),
          },
        });
        movedCount++;
      } else if (ctx.onDeleteObject) {
        ctx.onDeleteObject(cab.id);
        removedCount++;
      }
    }
  }

  if (movedCount > 0 || removedCount > 0) {
    const parts: string[] = [];
    if (movedCount > 0) parts.push(`repositioned ${movedCount} cabinet${movedCount > 1 ? "s" : ""}`);
    if (removedCount > 0) parts.push(`removed ${removedCount} overlapping cabinet${removedCount > 1 ? "s" : ""}`);
    return {
      success: true,
      message: `Adjusted cabinets (${parts.join(" and ")}) so none overlap the window or door opening.`,
    };
  }
  return {
    success: true,
    message: "All cabinets are already clear of windows and doors on that wall, or there is not enough free wall space to shift them further.",
  };
}

type CardinalWall = "north" | "south" | "east" | "west";

function getEffectiveDimensions(object: any): { width: number; depth: number } {
  const width =
    Number(object?.dimensions?.width ?? object?.defaultDimensions?.width) || 0;
  const depth =
    Number(object?.dimensions?.depth ?? object?.defaultDimensions?.depth) || 0;
  const isRotated = object?.rotation === 90 || object?.rotation === 270;
  return isRotated ? { width: depth, depth: width } : { width, depth };
}

function getObjectWall(
  object: any,
  room: { widthInches: number; lengthInches: number },
): CardinalWall | undefined {
  const { width, depth } = getEffectiveDimensions(object);
  const x = Number(object?.position?.x) || 0;
  const z = Number(object?.position?.z) || 0;
  const edges: Array<{ wall: CardinalWall; distance: number }> = [
    { wall: "north", distance: Math.abs(z) },
    { wall: "south", distance: Math.abs(room.lengthInches - (z + depth)) },
    { wall: "west", distance: Math.abs(x) },
    { wall: "east", distance: Math.abs(room.widthInches - (x + width)) },
  ];
  edges.sort((a, b) => a.distance - b.distance);
  return edges[0].distance <= 12 ? edges[0].wall : undefined;
}

function findBesideWindowPlacement(
  item: any,
  ctx: ActionDispatcherContext,
  requestedWall?: string,
  requestedSide?: "before" | "after",
): { x: number; y: number; z: number; rotation: number } | undefined {
  const room = ctx.project?.dimensions || {
    widthInches: 168,
    lengthInches: 144,
  };
  const objects: any[] = Array.isArray(ctx.project?.objects)
    ? ctx.project.objects
    : [];
  const openings: any[] = Array.isArray(ctx.project?.openings)
    ? ctx.project.openings
    : [];
  const wallFromObject = item?.position
    ? getObjectWall(item, room)
    : undefined;
  const windowWalls = Array.from(
    new Set(
      openings
        .filter((opening) =>
          String(opening.type || "").toLowerCase().includes("window"),
        )
        .map((opening) => opening.wall)
        .filter((openingWall) =>
          ["north", "south", "east", "west"].includes(openingWall),
        ),
    ),
  ) as CardinalWall[];
  const wall = ["north", "south", "east", "west"].includes(requestedWall || "")
    ? (requestedWall as CardinalWall)
    : wallFromObject || (windowWalls.length === 1 ? windowWalls[0] : undefined);
  if (!wall) return undefined;

  const width =
    Number(item?.dimensions?.width ?? item?.defaultDimensions?.width) || 0;
  const depth =
    Number(item?.dimensions?.depth ?? item?.defaultDimensions?.depth) || 0;
  const span = width;
  const height = Number(item?.dimensions?.height) || 48;
  const y = Number(item?.position?.y) || 0;
  const wallLength =
    wall === "north" || wall === "south"
      ? room.widthInches
      : room.lengthInches;
  if (span <= 0 || span > wallLength) return undefined;

  const verticalOverlap = (opening: any) => {
    const sill = Number(
      opening.sillHeightInches ??
        opening.elevation ??
        (opening.type === "window" ? 36 : 0),
    );
    const openingHeight = Number(
      opening.heightInches ??
        opening.height ??
        (opening.type === "window" ? 48 : 84),
    );
    return y < sill + openingHeight && y + height > sill;
  };
  const wallOpenings = openings.filter(
    (opening) => opening.wall === wall && verticalOverlap(opening),
  );
  const windows = wallOpenings.filter((opening) =>
    String(opening.type || "").toLowerCase().includes("window"),
  );
  if (windows.length === 0) return undefined;

  const currentStart =
    wall === "north" || wall === "south"
      ? Number(item?.position?.x) || 0
      : Number(item?.position?.z) || 0;
  const selectedWindow = [...windows].sort((a, b) => {
    const offsetA = Number(a.offsetInches ?? a.offset) || 0;
    const offsetB = Number(b.offsetInches ?? b.offset) || 0;
    const widthA = Number(a.widthInches ?? a.width) || 48;
    const widthB = Number(b.widthInches ?? b.width) || 48;
    const centerA = offsetA + widthA / 2;
    const centerB = offsetB + widthB / 2;
    const currentCenter = currentStart + span / 2;
    return Math.abs(centerA - currentCenter) - Math.abs(centerB - currentCenter);
  })[0];
  const windowStart = Number(selectedWindow.offsetInches ?? selectedWindow.offset) || 0;
  const windowWidth =
    Number(selectedWindow.widthInches ?? selectedWindow.width) || 48;
  const windowEnd = windowStart + windowWidth;
  const gap = 4;
  const candidates: Array<{ start: number; side: "before" | "after" }> = [];
  for (let distance = 0; distance <= wallLength; distance += 2) {
    candidates.push(
      { start: windowStart - gap - span - distance, side: "before" },
      { start: windowEnd + gap + distance, side: "after" },
    );
  }

  const occupiedIntervals = objects.flatMap((object) => {
    if (object.id === item.id || getObjectWall(object, room) !== wall) return [];
    const objectY = Number(object.position?.y) || 0;
    const objectHeight = Number(object.dimensions?.height) || 30;
    if (y >= objectY + objectHeight || objectY >= y + height) return [];
    const { width: objectWidth, depth: objectDepth } =
      getEffectiveDimensions(object);
    const objectStart =
      wall === "north" || wall === "south"
        ? Number(object.position?.x) || 0
        : Number(object.position?.z) || 0;
    const objectSpan =
      wall === "north" || wall === "south" ? objectWidth : objectDepth;
    return [{ start: objectStart, end: objectStart + objectSpan }];
  });
  const openingIntervals = wallOpenings.map((opening) => {
    const start = Number(opening.offsetInches ?? opening.offset) || 0;
    const openingWidth =
      Number(opening.widthInches ?? opening.width) || 36;
    return { start, end: start + openingWidth };
  });

  const safeCandidates = candidates.filter(
    ({ start }) =>
      start >= 0 &&
      start + span <= wallLength &&
      !openingIntervals.some(
        (interval) => start < interval.end && start + span > interval.start,
      ) &&
      !occupiedIntervals.some(
        (interval) => start < interval.end && start + span > interval.start,
      ),
  );
  safeCandidates.sort((a, b) => {
    const sidePenalty = (candidate: typeof a) =>
      requestedSide && candidate.side !== requestedSide ? 1 : 0;
    const sideDifference = sidePenalty(a) - sidePenalty(b);
    if (sideDifference !== 0) return sideDifference;
    return Math.abs(a.start - currentStart) - Math.abs(b.start - currentStart);
  });
  const placement = safeCandidates[0];
  if (!placement) return undefined;

  const isHorizontalWall = wall === "north" || wall === "south";
  return {
    x: isHorizontalWall
      ? placement.start
      : wall === "west"
        ? 0
        : room.widthInches - depth,
    y,
    z: isHorizontalWall
      ? wall === "north"
        ? 0
        : room.lengthInches - depth
      : placement.start,
    rotation:
      wall === "north" ? 0 : wall === "south" ? 180 : wall === "west" ? 90 : 270,
  };
}

function applyObjectCustomizations(
  obj: any,
  args: Record<string, any>,
  ctx: ActionDispatcherContext
): { success: boolean; message: string } {
  if (!ctx.onUpdateObject) {
    return { success: false, message: "Update operation not supported." };
  }
  // Corner + surface, or a counter-only item moved to a corner.
  const cornerOnSurface = parseCorner(args.corner);
  if (cornerOnSurface && (args.targetSurface || args.surfaceObjectId || needsSurface(surfaceShape(obj)))) {
    const onSurface = moveOnSurfaceInCorner(obj, cornerOnSurface, args, ctx);
    if (onSurface.success || args.targetSurface || args.surfaceObjectId || isCounterAppliance(surfaceShape(obj))) {
      return onSurface;
    }
  }
  // Put an existing item onto a table / island / countertop, flush on its top.
  if (args.targetSurface || args.surfaceObjectId) {
    const objects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
    const placement = findSurfacePlacement(obj, args.targetSurface || "table", objects, args.surfaceObjectId);
    if (!placement.position) {
      return {
        success: false,
        message: placement.surfaceFound
          ? placement.reason || `There isn't enough clear space on the ${args.targetSurface || "surface"} for ${obj.name}.`
          : `I couldn't find ${args.surfaceObjectId ? `an object with id ${args.surfaceObjectId}` : `an existing ${args.targetSurface}`} to place ${obj.name} on. Nothing was changed.`,
      };
    }
    ctx.onUpdateObject(obj.id, { position: { ...placement.position }, rotation: obj.rotation ?? 0 });
    return {
      success: true,
      message: `Placed ${obj.name} [id:${obj.id}] on ${placement.surface?.name} [id:${placement.surface?.id}], resting flush on its top at ${Math.round(placement.position.y)}in.`,
    };
  }
  // Corner moves ("move the plant to the north-west corner").
  const cornerForMove = parseCorner(args.corner);
  if (cornerForMove && args.widthInches === undefined && args.scaleFactor === undefined) {
    return moveToCorner(obj, cornerForMove, args, ctx);
  }
  // Tables moved to a side keep the deterministic orientation and take their chairs along.
  const sideForTable = args.wall || args.direction || args.targetWall;
  if (sideForTable && isTable(obj) && args.widthInches === undefined && args.scaleFactor === undefined) {
    return moveDiningToSide(obj, normalizeTargetWall(sideForTable), ctx);
  }
  if (args.besideWindow === true) {
    if (!isWallDecorItem(obj)) {
      return { success: false, message: "Only wall art can be moved beside a window." };
    }
    const placement = findBesideWindowPlacement(
      obj,
      ctx,
      args.wall,
      args.windowSide,
    );
    if (!placement) {
      return {
        success: false,
        message: `Couldn't find clear wall space beside a window for ${obj.name}; the room was left unchanged.`,
      };
    }
    if (
      Math.abs((obj.position?.x ?? 0) - placement.x) < 0.5 &&
      Math.abs((obj.position?.z ?? 0) - placement.z) < 0.5 &&
      (obj.rotation ?? 0) === placement.rotation
    ) {
      return { success: true, message: `${obj.name} is already beside the window.` };
    }
    ctx.onUpdateObject(obj.id, {
      position: { ...obj.position, x: placement.x, z: placement.z },
      rotation: placement.rotation,
    });
    return {
      success: true,
      message: `Moved ${obj.name} beside the window without changing its height.`,
    };
  }

  // Handle Duplicate
  if (args.duplicate && ctx.onAddObject) {
    const copyWidth = obj.dimensions?.width || 24;
    const dupPos = {
      x: (obj.position?.x || 0) + copyWidth + 2,
      y: obj.position?.y || 0,
      z: obj.position?.z || 0,
    };
    const catItem = CATALOG_ITEMS.find((c) => c.id === obj.catalogId) || obj;
    ctx.onAddObject(catItem, { ...dupPos, rotation: obj.rotation || 0 });
    return { success: true, message: `Duplicated ${obj.name}.` };
  }

  // Handle Separate Dining Set
  const isDiningSet =
    obj.subcategory === "dining_set" ||
    String(obj.catalogId || "").includes("set") ||
    String(obj.name || "").toLowerCase().includes("dining set") ||
    String(obj.name || "").toLowerCase().includes("bistro set") ||
    String(obj.name || "").toLowerCase().includes("table +");
  if (args.separateDiningSet && isDiningSet && ctx.onDeleteObject && ctx.onAddObject) {
    const cid = String(obj.catalogId || "").toLowerCase();
    const isRound = cid.includes("round");
    const isBistro = cid.includes("bistro");
    const isOval = cid.includes("oval");
    const tableId = isRound
      ? "dining-table-round-48"
      : isOval
      ? "dining-table-oval-72"
      : isBistro
      ? "dining-table-bistro-36"
      : "dining-table-rect-72";
    const tableItem = CATALOG_ITEMS.find((c) => c.id === tableId) || CATALOG_ITEMS.find((c) => c.subcategory === "table");
    const chairItem = CATALOG_ITEMS.find((c) => c.id === (cid.includes("counter") ? "stool-bar-walnut" : "dining-chair-modern"));
    ctx.onDeleteObject(obj.id);
    if (tableItem) ctx.onAddObject(tableItem, { x: obj.position?.x || 60, y: 0, z: obj.position?.z || 60, rotation: obj.rotation || 0 });
    if (chairItem) {
      const chairCount = isBistro ? 2 : 4;
      for (let i = 0; i < chairCount; i++) {
        ctx.onAddObject(chairItem, {
          x: (obj.position?.x || 60) + (i % 2 === 0 ? -22 : 24),
          y: 0,
          z: (obj.position?.z || 60) + (i < 2 ? -18 : 22),
          rotation: i < 2 ? 180 : 0,
        });
      }
    }
    return { success: true, message: `Separated ${obj.name} into an individual table and chairs.` };
  }

  const updates: Record<string, any> = {};
  const parts: string[] = [];

  // Transform adjustments (wall placement, resize, rotation, elevation, nudge)
  const hasWallArg = Boolean(args.wall || args.direction || args.targetWall);
  const dims = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const scaleFactor =
    args.scaleFactor !== undefined
      ? Math.max(0.1, Math.min(3, Number(args.scaleFactor)))
      : undefined;
  const scaleDimension = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(value * (scaleFactor || 1) * 10) / 10));
  const currentWidth = obj.dimensions?.width || 36;
  const currentHeight = obj.dimensions?.height || 34.5;
  const currentDepth = obj.dimensions?.depth || 24;

  // Explicit sizes are validated, never silently clamped: "500 meters long"
  // or a negative width must be refused with the reason, leaving the item as is.
  const roomSpan = Math.max(Number(dims.widthInches) || 168, Number(dims.lengthInches) || 144);
  const roomHeight = Number((dims as any).heightInches) || 108;
  const sizeLimits: Array<[string, unknown, number, number]> = [
    ["width", args.widthInches, 6, Math.min(240, roomSpan)],
    ["height", args.heightInches, 6, Math.min(144, roomHeight)],
    ["depth", args.depthInches, 6, Math.min(120, roomSpan)],
  ];
  for (const [label, raw, min, max] of sizeLimits) {
    if (raw === undefined) continue;
    const v = Number(raw);
    if (!Number.isFinite(v) || v < min || v > max) {
      return {
        success: false,
        message: `A ${label} of ${Number.isFinite(v) ? `${Math.round(v * 10) / 10}"` : String(raw)} is not possible for ${obj.name}: it must be between ${min}" and ${Math.round(max)}" in this room. Nothing was changed.`,
      };
    }
  }
  if (args.scaleFactor !== undefined && (!Number.isFinite(Number(args.scaleFactor)) || Number(args.scaleFactor) <= 0)) {
    return { success: false, message: `Scale factor ${String(args.scaleFactor)} is not valid. Nothing was changed.` };
  }

  // Built-in cabinetry, appliances and fixtures keep their standard height
  // (and counter depth) when scaled: "make it bigger" widens them.
  const category = String(obj.category || "");
  const keepsStandardHeight = /^(base_cabinet|wall_cabinet|tall_cabinet|appliance|sink_faucet|vanity|chimney)$/.test(category);
  const newWidth =
    args.widthInches !== undefined
      ? Number(args.widthInches)
      : scaleFactor !== undefined
        ? scaleDimension(currentWidth, 6, Math.min(240, roomSpan))
        : currentWidth;
  const newHeight =
    args.heightInches !== undefined
      ? Number(args.heightInches)
      : scaleFactor !== undefined && !keepsStandardHeight
        ? scaleDimension(currentHeight, 6, Math.min(144, roomHeight))
        : currentHeight;
  const newDepth =
    args.depthInches !== undefined
      ? Number(args.depthInches)
      : scaleFactor !== undefined && !keepsStandardHeight
        ? scaleDimension(currentDepth, 6, 120)
        : currentDepth;

  let posX = obj.position?.x ?? 0;
  let posY = args.elevationY !== undefined ? Math.max(0, Math.min(120, Number(args.elevationY))) : obj.position?.y ?? 0;
  let posZ = obj.position?.z ?? 0;
  let rotation =
    args.rotateByDegrees !== undefined
      ? ((((obj.rotation || 0) + Number(args.rotateByDegrees)) % 360) + 360) % 360
      : args.rotation !== undefined
        ? Number(args.rotation) % 360
        : obj.rotation || 0;

  // Nudges stay inside the room on every side (not only the 0 edge).
  const footW = rotation % 180 === 0 ? newWidth : newDepth;
  const footD = rotation % 180 === 0 ? newDepth : newWidth;
  const maxX = Math.max(0, (Number(dims.widthInches) || 168) - footW);
  const maxZ = Math.max(0, (Number(dims.lengthInches) || 144) - footD);
  const clampedNote: string[] = [];
  if (args.nudgeX !== undefined) {
    const want = posX + Number(args.nudgeX);
    posX = Math.max(0, Math.min(maxX, want));
    if (Math.abs(posX - want) > 0.5) clampedNote.push("stopped at the wall");
  }
  if (args.nudgeZ !== undefined) {
    const want = posZ + Number(args.nudgeZ);
    posZ = Math.max(0, Math.min(maxZ, want));
    if (Math.abs(posZ - want) > 0.5 && !clampedNote.length) clampedNote.push("stopped at the wall");
  }

  if (hasWallArg) {
    const wall = normalizeTargetWall(args.wall || args.direction || args.targetWall);
    // Nearest clear slot to the wall center: never on top of / behind another
    // item at the same height, never over a window or door.
    const allObjects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
    const riders = allObjects.filter((o) => findSupport(o, allObjects)?.id === obj.id).map((o) => o.id);
    const slot = findWallSlot({
      item: { id: obj.id, name: obj.name, dimensions: { width: newWidth, height: newHeight, depth: newDepth } },
      wall,
      room: dims,
      objects: allObjects,
      openings: Array.isArray(ctx.project?.openings) ? ctx.project.openings : [],
      elevation: posY,
      gap: cornerMountFor(obj).gap,
      ignoreIds: riders,
    });
    if (!slot.ok) {
      return { success: false, message: slot.reason || `No free space on the ${wall} wall for ${obj.name}.` };
    }
    posX = slot.x!;
    posZ = slot.z!;
    rotation = slot.rotation!;
    parts.push(`moved to ${wall} wall${slot.shifted ? ` (${slot.shifted}in from center to stay clear of other items)` : ""}`);
  }

  if (hasWallArg || args.elevationY !== undefined || args.nudgeX !== undefined || args.nudgeZ !== undefined) {
    updates.position = { x: posX, y: posY, z: posZ };
    if (args.elevationY !== undefined) parts.push(`elevation ${posY}"`);
    if ((args.nudgeX !== undefined || args.nudgeZ !== undefined) && !hasWallArg) {
      parts.push(`moved${clampedNote.length ? ` (${clampedNote[0]}: items cannot leave the room)` : ""}`);
    }
  }
  const rotationRequested = args.rotation !== undefined || args.rotateByDegrees !== undefined;
  if (rotationRequested || hasWallArg) {
    updates.rotation = rotation;
    if (rotationRequested && !hasWallArg) parts.push(`rotated to ${rotation}°`);
  }
  if (
    args.widthInches !== undefined ||
    args.heightInches !== undefined ||
    args.depthInches !== undefined ||
    scaleFactor !== undefined
  ) {
    updates.dimensions = { width: newWidth, height: newHeight, depth: newDepth };
    parts.push(`resized to ${newWidth}"W × ${newHeight}"H × ${newDepth}"D`);
  }

  // Inspector Finish / Theme Properties
  if (args.resetColor) {
    updates.finishColor = undefined;
    parts.push("reset color to room theme");
  } else if (args.finishColor) {
    const resolved = resolveCabinetColorSwatch(String(args.finishColor));
    if (resolved) {
      updates.finishColor = resolved.hex;
      parts.push(`color ${resolved.name}`);
    }
  }

  if (args.doorStyle) {
    const resolvedDoor = resolveDoorStyleId(String(args.doorStyle));
    if (resolvedDoor) {
      updates.doorStyle = resolvedDoor;
      const doorLabel = PRESET_DOOR_STYLES.find((d) => d.id === resolvedDoor)?.name || resolvedDoor;
      parts.push(`door style ${doorLabel}`);
    }
  }

  if (args.countertopDesign) {
    const topPreset = PRESET_COUNTERTOPS.find(
      (c) => c.id === args.countertopDesign || c.name.toLowerCase().includes(String(args.countertopDesign).toLowerCase())
    );
    updates.countertopDesign = topPreset ? topPreset.id : args.countertopDesign;
    if (topPreset) updates.secondaryColor = topPreset.color;
    parts.push(`countertop ${topPreset ? topPreset.name : args.countertopDesign}`);
  }
  if (args.countertopEdge) {
    updates.countertopEdge = args.countertopEdge;
    parts.push(`${args.countertopEdge} edge`);
  }
  if (args.hardwareStyle) {
    updates.hardwareStyle = args.hardwareStyle;
    parts.push(`hardware ${args.hardwareStyle.replace(/_/g, " ")}`);
  }
  if (args.hardwareFinish) {
    updates.hardwareFinish = args.hardwareFinish;
    parts.push(`${args.hardwareFinish.replace(/_/g, " ")} hardware finish`);
  }
  if (args.applianceStyle) {
    updates.applianceStyle = args.applianceStyle;
    parts.push(`style ${args.applianceStyle.replace(/_/g, " ")}`);
  }
  if (args.sinkStyle) {
    updates.sinkStyle = args.sinkStyle;
    parts.push(`sink ${args.sinkStyle.replace(/_/g, " ")}`);
  }
  if (args.faucetStyle) {
    updates.faucetStyle = args.faucetStyle;
    parts.push(`faucet ${args.faucetStyle.replace(/_/g, " ")}`);
  }
  if (args.faucetFinish) {
    updates.faucetFinish = args.faucetFinish;
    parts.push(`faucet ${args.faucetFinish.replace(/_/g, " ")}`);
  }
  if (args.bathStyle) {
    updates.bathStyle = args.bathStyle;
    parts.push(`bath style ${args.bathStyle.replace(/_/g, " ")}`);
  }
  if (args.decorStyle) {
    updates.decorStyle = args.decorStyle;
    updates.artStyle = args.decorStyle;
    parts.push(`decor style ${args.decorStyle.replace(/_/g, " ")}`);
  }

  // Parametric cabinet configuration overrides
  const hasCabinetConfigArg =
    args.doorsCount !== undefined ||
    args.drawersCount !== undefined ||
    args.shelfCount !== undefined ||
    args.toeKickHeightInches !== undefined ||
    args.fillerLeftInches !== undefined ||
    args.fillerRightInches !== undefined ||
    args.hingeSide !== undefined ||
    args.endPanelLeft !== undefined ||
    args.endPanelRight !== undefined;
  if (hasCabinetConfigArg) {
    const cfgPatch: Record<string, any> = {};
    if (args.doorsCount !== undefined) cfgPatch.doorsCount = Number(args.doorsCount);
    if (args.drawersCount !== undefined) cfgPatch.drawersCount = Number(args.drawersCount);
    if (args.shelfCount !== undefined) cfgPatch.shelfCount = Number(args.shelfCount);
    if (args.toeKickHeightInches !== undefined) cfgPatch.toeKickHeightInches = Number(args.toeKickHeightInches);
    if (args.fillerLeftInches !== undefined) cfgPatch.fillerLeftInches = Number(args.fillerLeftInches);
    if (args.fillerRightInches !== undefined) cfgPatch.fillerRightInches = Number(args.fillerRightInches);
    if (args.hingeSide !== undefined) cfgPatch.hingeSide = args.hingeSide;
    if (args.endPanelLeft !== undefined) cfgPatch.endPanelLeft = Boolean(args.endPanelLeft);
    if (args.endPanelRight !== undefined) cfgPatch.endPanelRight = Boolean(args.endPanelRight);
    updates.cabinetConfig = deriveCabinetConfig(obj, cfgPatch);
    parts.push("updated parametric cabinet config");
  }

  // Batch update all placed cabinets if requested
  if (args.applyToAllCabinets && Array.isArray(ctx.project?.objects)) {
    const styleOnly: Record<string, any> = {};
    if ("finishColor" in updates) styleOnly.finishColor = updates.finishColor;
    if (updates.doorStyle) styleOnly.doorStyle = updates.doorStyle;
    if (updates.countertopDesign) styleOnly.countertopDesign = updates.countertopDesign;
    if (updates.secondaryColor) styleOnly.secondaryColor = updates.secondaryColor;
    if (updates.countertopEdge) styleOnly.countertopEdge = updates.countertopEdge;
    if (updates.hardwareStyle) styleOnly.hardwareStyle = updates.hardwareStyle;
    if (updates.hardwareFinish) styleOnly.hardwareFinish = updates.hardwareFinish;

    const typeFilter = requestedCabinetTypes(args);
    const cabinets = ctx.project.objects.filter(
      (o: any) => CABINET_CATEGORIES.has(o.category) && (!typeFilter || typeFilter.has(CABINET_TYPE_BY_CATEGORY[o.category])),
    );
    cabinets.forEach((cab: any) => {
      ctx.onUpdateObject?.(cab.id, styleOnly);
    });
    // The room-wide cabinet finish only follows a change to ALL cabinets; a
    // group change ("base cabinets only") must leave the others' theme alone.
    if (!typeFilter && ctx.onApplyMaterials && (styleOnly.finishColor || styleOnly.doorStyle)) {
      const existingCab = ctx.project.materials?.cabinetFinish || { id: "custom", name: "Classic Shaker", color: "#FFFFFF", type: "paint" };
      const doorName = styleOnly.doorStyle
        ? PRESET_DOOR_STYLES.find((d) => d.id === styleOnly.doorStyle)?.name || existingCab.name
        : existingCab.name;
      ctx.onApplyMaterials({
        cabinetFinish: {
          ...existingCab,
          name: doorName,
          color: styleOnly.finishColor || existingCab.color,
        },
      });
    }
    return {
      success: true,
      message: `Updated ${cabinets.length} ${typeFilter ? `${[...typeFilter].join("/")} ` : ""}cabinet${cabinets.length === 1 ? "" : "s"}: ${parts.join(", ") || "saved"}.`,
    };
  }

  ctx.onUpdateObject(obj.id, updates);
  return {
    success: true,
    message: `Updated ${obj.name}: ${parts.join(", ") || "saved"}.`,
  };
}

// ── Dining tables / sets on a named side (deterministic orientation) ─────────

function isDiningSetItem(item: any): boolean {
  const id = String(item?.id || item?.catalogId || "").toLowerCase();
  const name = String(item?.name || "").toLowerCase();
  return item?.subcategory === "dining_set" || id.includes("dining-set") || name.includes("dining set") || name.includes("bistro set");
}

/** Table + chair catalog parts a dining set is built from (explicit mapping). */
function resolveDiningSetParts(setItem: any): {
  table: { catalogId: string; name: string; category: string; subcategory: string; renderType?: string; dimensions: { width: number; height: number; depth: number }; price?: number };
  chair: CatalogItem | undefined;
} {
  const id = String(setItem?.id || "").toLowerCase();
  const pick = (cid: string) => CATALOG_ITEMS.find((c) => c.id === cid);
  const tableId = id.includes("round")
    ? "dining-table-round-48"
    : id.includes("oval")
    ? "dining-table-oval-72"
    : id.includes("bistro")
    ? "dining-table-bistro-36"
    : id.includes("farmhouse")
    ? "dining-table-farmhouse-84"
    : id.includes("liveedge") || id.includes("live-edge")
    ? "dining-table-live-edge-84"
    : "dining-table-rect-72";
  const isCounter = id.includes("counter");
  const tableCat = pick(tableId);
  const table = isCounter
    ? {
        catalogId: "island-prep-table",
        name: 'American Gathering Island Table 60" × 30"',
        category: "furniture",
        subcategory: "table",
        dimensions: { width: 60, height: 36, depth: 30 },
        price: setItem?.price,
      }
    : {
        catalogId: tableId,
        name: tableCat?.name || "Dining Table",
        category: "furniture",
        subcategory: "table",
        renderType: tableCat?.renderType,
        dimensions: { ...(tableCat?.defaultDimensions || { width: 72, height: 30, depth: 36 }) },
        price: tableCat?.price,
      };
  return { table, chair: pick(isCounter ? "stool-bar-walnut" : "dining-chair-modern") };
}

function chairsNearTable(table: any, objects: any[]): any[] {
  const tr = rectOf(table);
  const margin = 32;
  return objects.filter((o) => {
    if (o.id === table.id || !isChair(o)) return false;
    const r = rectOf(o);
    return r.x1 >= tr.x0 - margin && r.x0 <= tr.x1 + margin && r.z1 >= tr.z0 - margin && r.z0 <= tr.z1 + margin;
  });
}

function describeShift(shift: { dx: number; dz: number }): string {
  const parts: string[] = [];
  if (shift.dx) parts.push(`${Math.abs(shift.dx)}in ${shift.dx > 0 ? "east" : "west"}`);
  if (shift.dz) parts.push(`${Math.abs(shift.dz)}in ${shift.dz > 0 ? "south" : "north"}`);
  return parts.join(" and ");
}

function describeLayout(side: Side, longAxis: string | undefined, seats: number): string {
  const chairSides = longAxis === "north-south" ? "east and west" : "north and south";
  return `long axis ${longAxis === "north-south" ? "North–South" : "East–West"}${seats > 0 ? `, ${seats} chairs on its ${chairSides} sides facing the table` : ""}`;
}

/**
 * add_catalog_object for a table or dining set with a wall/side argument.
 * Places the whole group atomically using planDiningGroupOnSide.
 */
/** Resolves the corner of a tool call: explicit `corner` arg, else a corner phrase in the item text. */
function resolveCornerArg(args: Record<string, any>): Corner | undefined {
  return parseCorner(args.corner) || findCornerInText(`${args.name || ""} ${args.targetName || ""}`);
}

const cornerLabelOf = (c: Corner) => c.replace("_", "-");

/** For a table in a corner: which wall it lines up with and which end of that wall. */
function cornerDiningSide(corner: Corner, wallArg?: string): { side: Side; anchor: "start" | "end" } {
  const { ns, ew } = cornerWalls(corner);
  const wanted = wallArg ? normalizeTargetWall(wallArg) : undefined;
  const side: Side = wanted === ew ? ew : ns;
  // start = west end of a north/south wall, north end of an east/west wall
  const anchor = side === "north" || side === "south" ? (ew === "west" ? "start" : "end") : ns === "north" ? "start" : "end";
  return { side, anchor };
}

function cornerMountFor(item: any): { mount: "floor" | "wall"; elevation: number; gap: number } {
  const isWallCab =
    item.category === "wall_cabinet" || item.subcategory === "wall" || String(item.id || item.catalogId || "").startsWith("wall-");
  if (isWallCab) return { mount: "wall", elevation: 54, gap: 0 };
  if (isWallDecorItem(item)) return { mount: "wall", elevation: 50, gap: 6 };
  const cabinetLike = ["base_cabinet", "tall_cabinet", "appliance", "sink_faucet", "vanity", "bath_fixture"].includes(item.category);
  return { mount: "floor", elevation: 0, gap: cabinetLike ? 0 : 2 };
}

/** Supports of a surface kind: "countertop" = base cabinets (not sinks), islands, vanities, countertop slabs. */
function surfaceSupportsOf(kind: "table" | "island" | "countertop", objects: any[]): any[] {
  return objects.filter((o) => {
    if (kind === "table") return isTable(o);
    const cid = String(o.catalogId || "").toLowerCase();
    const name = String(o.name || "").toLowerCase();
    if (kind === "island") return o.category === "island_cabinet" || cid.startsWith("island-");
    if (cid.includes("sink") || name.includes("sink")) return false;
    return (
      o.category === "base_cabinet" ||
      o.category === "island_cabinet" ||
      o.category === "vanity" ||
      o.category === "countertop" ||
      cid.startsWith("countertop-")
    );
  });
}

const SURFACE_WORDS: Record<"table" | "island" | "countertop", string> = {
  table: "table",
  island: "island",
  countertop: "counter (base cabinets)",
};

/**
 * Item ON a counter/table AT a room corner ("microwave in the north-east corner
 * over the base cabinets"). Tries the requested surface kind, or — for items that
 * can only live on a surface — the counter first and then a table/island.
 */
function planSurfaceInCorner(
  item: { id?: string; name?: string; dimensions: { width: number; depth: number; height: number } },
  corner: Corner,
  args: Record<string, any>,
  objects: any[],
  room: { widthInches: number; lengthInches: number },
): { ok: boolean; message: string; position?: { x: number; y: number; z: number }; rotation?: number; surface?: any } {
  const label = cornerLabelOf(corner);
  const kinds: Array<"table" | "island" | "countertop"> = args.targetSurface
    ? [args.targetSurface]
    : ["countertop", "island", "table"];
  const target = cornerPoint(corner, room);
  let lastReason = "";
  for (const kind of kinds) {
    const supports = args.surfaceObjectId
      ? objects.filter((o) => o.id === args.surfaceObjectId)
      : surfaceSupportsOf(kind, objects);
    if (supports.length === 0) {
      lastReason = `there is no ${SURFACE_WORDS[kind]} in the room`;
      continue;
    }
    const plan = placeOnCounterNear({ item, supports, objects, target, maxDistance: 72 });
    if (plan.ok && plan.position) {
      return { ok: true, message: "", position: plan.position, rotation: plan.rotation, surface: plan.surface };
    }
    lastReason = plan.reason || `no clear ${SURFACE_WORDS[kind]} near the ${label} corner`;
  }
  return {
    ok: false,
    message: `Couldn't place ${item.name || "the item"} on a ${args.targetSurface ? SURFACE_WORDS[args.targetSurface as "table"] : "counter or table"} in the ${label} corner: ${lastReason.replace(/\.?\s*Nothing was changed\.?$/, "")}. Nothing was changed.`,
  };
}

function addOnSurfaceInCorner(
  item: CatalogItem,
  corner: Corner,
  args: Record<string, any>,
  ctx: ActionDispatcherContext,
): { success: boolean; message: string } {
  if (!ctx.onAddObject) return { success: false, message: `Couldn't place ${item.name}: the room editor is unavailable.` };
  const room = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const objects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const plan = planSurfaceInCorner({ name: item.name, dimensions: item.defaultDimensions }, corner, args, objects, room);
  if (!plan.ok || !plan.position) return { success: false, message: plan.message };
  ctx.onAddObject(item, { ...plan.position, rotation: plan.rotation ?? 0 });
  return {
    success: true,
    message: `Added ${item.name} in the ${cornerLabelOf(corner)} corner on ${plan.surface?.name} [id:${plan.surface?.id}], resting flush on the counter top at ${Math.round(plan.position.y * 10) / 10}in (x:${plan.position.x} z:${plan.position.z}, rot:${plan.rotation}).`,
  };
}

function moveOnSurfaceInCorner(
  obj: any,
  corner: Corner,
  args: Record<string, any>,
  ctx: ActionDispatcherContext,
): { success: boolean; message: string } {
  const room = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const all: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const objects = all.filter((o) => o.id !== obj.id);
  const plan = planSurfaceInCorner({ id: obj.id, name: obj.name, dimensions: obj.dimensions }, corner, args, objects, room);
  if (!plan.ok || !plan.position) return { success: false, message: plan.message };
  ctx.onUpdateObject!(obj.id, { position: { ...plan.position }, rotation: plan.rotation ?? 0 });
  return {
    success: true,
    message: `Moved ${obj.name} [id:${obj.id}] to the ${cornerLabelOf(corner)} corner on ${plan.surface?.name} [id:${plan.surface?.id}], resting flush on its top at ${Math.round(plan.position.y * 10) / 10}in.`,
  };
}

/** Catalog item / placed object → shape needsSurface() understands. */
const surfaceShape = (o: any) => ({
  category: o.category,
  catalogId: o.catalogId || o.id,
  name: o.name,
  renderType: o.renderType,
  dimensions: o.dimensions || o.defaultDimensions,
});

/** add_catalog_object with a corner: deterministic, collision-free corner placement. */
function placeInCorner(
  item: CatalogItem,
  corner: Corner,
  args: Record<string, any>,
  ctx: ActionDispatcherContext,
): { success: boolean; message: string } {
  const label = cornerLabelOf(corner);
  if (isTable(item as any) || isDiningSetItem(item)) {
    const { side, anchor } = cornerDiningSide(corner, args.wall);
    return placeDiningOnSide(item, side, { ...args, anchor, cornerLabel: label }, ctx);
  }
  if (!ctx.onAddObject) return { success: false, message: `Couldn't place ${item.name}: the room editor is unavailable.` };
  const room = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const objects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const m = cornerMountFor(item);
  const wall = args.wall ? normalizeTargetWall(args.wall) : undefined;
  const plan = planCornerPlacement({
    item: { name: item.name, dimensions: item.defaultDimensions },
    corner,
    room,
    objects,
    mount: m.mount,
    elevation: typeof args.elevationInches === "number" ? args.elevationInches : m.elevation,
    wall: wall as any,
    gap: m.gap,
    openings: Array.isArray(ctx.project?.openings) ? ctx.project.openings : [],
  });
  if (!plan.ok) return { success: false, message: plan.reason || `Couldn't place ${item.name} in the ${label} corner.` };
  ctx.onAddObject(item, { x: plan.x!, y: plan.y!, z: plan.z!, rotation: plan.rotation! });
  return {
    success: true,
    message: `Added ${item.name} in the ${label} corner${plan.wall && m.mount === "wall" ? ` on the ${plan.wall} wall` : ""} at x:${plan.x} z:${plan.z}${m.mount === "wall" ? ` y:${plan.y}` : ""}, rot:${plan.rotation}${plan.slid ? ` (shifted ${plan.slid}in from the exact corner to avoid other items)` : ""}.`,
  };
}

/** move_object with a corner: moves an existing item (tables bring their chairs). */
function moveToCorner(obj: any, corner: Corner, args: Record<string, any>, ctx: ActionDispatcherContext) {
  const label = cornerLabelOf(corner);
  if (isTable(obj)) {
    const { side, anchor } = cornerDiningSide(corner, args.wall);
    return moveDiningToSide(obj, side, ctx, anchor, label);
  }
  const room = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const all: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  // Items resting on this one move with it; never collide with itself or them.
  const riders = new Set(all.filter((o) => findSupport(o, all)?.id === obj.id).map((o) => o.id));
  const objects = all.filter((o) => o.id !== obj.id && !riders.has(o.id));
  const m = cornerMountFor(obj);
  const wall = args.wall ? normalizeTargetWall(args.wall) : undefined;
  const plan = planCornerPlacement({
    item: { name: obj.name, dimensions: obj.dimensions },
    corner,
    room,
    objects,
    mount: m.mount,
    elevation: m.mount === "wall" ? Number(obj.position?.y) || m.elevation : 0,
    wall: wall as any,
    gap: m.gap,
    openings: Array.isArray(ctx.project?.openings) ? ctx.project.openings : [],
  });
  if (!plan.ok) return { success: false, message: plan.reason || `Couldn't move ${obj.name} to the ${label} corner.` };
  ctx.onUpdateObject!(obj.id, { position: { x: plan.x!, y: plan.y!, z: plan.z! }, rotation: plan.rotation! });
  return {
    success: true,
    message: `Moved ${obj.name} [id:${obj.id}] to the ${label} corner${m.mount === "wall" ? ` on the ${plan.wall} wall` : ""} at x:${plan.x} z:${plan.z}, rot:${plan.rotation}${plan.slid ? ` (shifted ${plan.slid}in from the exact corner to avoid other items)` : ""}.`,
  };
}

function placeDiningOnSide(
  item: CatalogItem,
  side: Side,
  args: Record<string, any>,
  ctx: ActionDispatcherContext,
): { success: boolean; message: string } {
  if (!ctx.onAddMultipleObjects) return { success: false, message: "Batch placement is unavailable." };
  const room = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const objects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const isSet = isDiningSetItem(item);
  const parts = isSet ? resolveDiningSetParts(item) : undefined;
  const tableSpec = parts
    ? parts.table
    : {
        catalogId: item.id,
        name: item.name,
        category: item.category,
        subcategory: (item as any).subcategory || "table",
        renderType: (item as any).renderType,
        dimensions: { ...item.defaultDimensions },
        price: item.price,
      };
  const chairItem = parts?.chair || CATALOG_ITEMS.find((c) => c.id === (args.chairCatalogId || "dining-chair-modern"));
  const chairDims = chairItem?.defaultDimensions || { width: 20, height: 33, depth: 20 };
  const chairCount = isSet
    ? typeof args.quantity === "number" && args.quantity > 0
      ? args.quantity
      : undefined
    : undefined; // standalone table still reserves chair clearance

  const plan = planDiningGroupOnSide({
    table: tableSpec,
    chair: chairDims,
    chairCount,
    side,
    room,
    obstacles: objects,
    anchor: args.anchor,
  });
  if (!plan.ok || !plan.table) {
    return { success: false, message: plan.reason || `Couldn't place ${item.name} on the ${side} side.` };
  }

  const stamp = Date.now();
  const tableObj: any = {
    id: `obj-${stamp}-tbl-${Math.random().toString(36).slice(2, 6)}`,
    catalogId: tableSpec.catalogId,
    name: tableSpec.name,
    category: tableSpec.category,
    subcategory: tableSpec.subcategory,
    renderType: tableSpec.renderType,
    position: { x: plan.table.x, y: 0, z: plan.table.z },
    rotation: plan.table.rotation,
    dimensions: { ...tableSpec.dimensions },
    unitPrice: isSet ? item.price : tableSpec.price,
    finishColor: (item as any).finishColor,
  };
  const chairs: any[] =
    isSet && chairItem
      ? (plan.seats || []).map((seat, i) => ({
          id: `obj-${stamp}-chr-${i}-${Math.random().toString(36).slice(2, 6)}`,
          catalogId: chairItem.id,
          name: `${chairItem.name} ${i + 1}`,
          category: chairItem.category,
          subcategory: chairItem.subcategory,
          renderType: chairItem.renderType,
          position: { x: seat.x, y: 0, z: seat.z },
          rotation: seat.rotation,
          dimensions: { ...chairItem.defaultDimensions },
          unitPrice: 0,
        }))
      : [];
  ctx.onAddMultipleObjects([tableObj, ...chairs]);
  return {
    success: true,
    message: `Placed ${tableSpec.name} [id:${tableObj.id}] ${args.cornerLabel ? `in the ${args.cornerLabel} corner, along the ${side} side` : `on the ${side} side`} (${describeLayout(side, plan.longAxis, chairs.length)}), ${Math.round(side === "east" ? room.widthInches - (plan.table.x + plan.table.spanX) : side === "west" ? plan.table.x : side === "north" ? plan.table.z : room.lengthInches - (plan.table.z + plan.table.spanZ))}in from the ${side} wall to leave room for seating.`,
  };
}

/** move_object for a table with a side: moves the table AND its chairs together. */
function moveDiningToSide(
  table: any,
  side: Side,
  ctx: ActionDispatcherContext,
  anchor?: "center" | "start" | "end",
  cornerLabel?: string,
): { success: boolean; message: string } {
  if (!ctx.onUpdateObject) return { success: false, message: "Update operation not supported." };
  const room = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
  const objects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const chairs = chairsNearTable(table, objects);
  const chairDims = chairs[0]?.dimensions || { width: 20, height: 33, depth: 20 };
  const groupIds = new Set([table.id, ...chairs.map((c) => c.id)]);
  const plan = planDiningGroupOnSide({
    table,
    chair: chairDims,
    // Always reserve the full seating layout so chairs can be (re)arranged.
    side,
    room,
    obstacles: objects.filter((o) => !groupIds.has(o.id)),
    anchor,
  });
  if (!plan.ok || !plan.table) return { success: false, message: plan.reason || "Couldn't move the table." };

  ctx.onUpdateObject(table.id, {
    position: { ...table.position, x: plan.table.x, y: 0, z: plan.table.z },
    rotation: plan.table.rotation,
  });
  // Re-seat existing chairs at the planned seats (nearest-first); extra chairs
  // beyond the layout are left in place and reported.
  const seats = [...(plan.seats || [])];
  const moved: string[] = [];
  const leftover: string[] = [];
  for (const chair of chairs) {
    if (seats.length === 0) {
      leftover.push(chair.name);
      continue;
    }
    const cr = rectOf(chair);
    let best = 0;
    let bestD = Infinity;
    seats.forEach((s, i) => {
      const d = (s.x - cr.x0) ** 2 + (s.z - cr.z0) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    const seat = seats.splice(best, 1)[0];
    ctx.onUpdateObject(chair.id, { position: { ...chair.position, x: seat.x, y: 0, z: seat.z }, rotation: seat.rotation });
    moved.push(chair.name);
  }
  return {
    success: true,
    message: `Moved ${table.name} [id:${table.id}] to the ${cornerLabel ? `${cornerLabel} corner (along the ${side} side)` : `${side} side`} (${describeLayout(side, plan.longAxis, moved.length)}). Items on the table moved with it.${leftover.length ? ` ${leftover.length} extra chair(s) did not fit the layout and were left in place: ${leftover.join(", ")}.` : ""}`,
  };
}

function arrangeChairsAroundTable(
  args: Record<string, any>,
  ctx: ActionDispatcherContext,
): { success: boolean; message: string } {
  const objects: any[] = Array.isArray(ctx.project?.objects)
    ? ctx.project.objects
    : [];
  const tables = objects.filter(
    (object) =>
      object.subcategory === "table" ||
      (object.category === "furniture" &&
        String(object.catalogId || "").includes("table")),
  );
  const requestedTable = String(args.tableTarget || "").trim().toLowerCase();
  const table = requestedTable
    ? tables.find(
        (object) =>
          object.id.toLowerCase() === requestedTable ||
          String(object.name || "").toLowerCase().includes(requestedTable),
      )
    : tables.length === 1
      ? tables[0]
      : undefined;
  if (!table) {
    return {
      success: false,
      message:
        tables.length === 0
          ? "I couldn't find an existing table to arrange chairs around; the room was left unchanged."
          : "There is more than one table. Specify which table should have chairs arranged around it; the room was left unchanged.",
    };
  }

  const tableFootprint = getEffectiveDimensions(table);
  const tableCenterX =
    (Number(table.position?.x) || 0) + tableFootprint.width / 2;
  const tableCenterZ =
    (Number(table.position?.z) || 0) + tableFootprint.depth / 2;
  const initialChair = objects
    .filter(
      (object) =>
        (object.subcategory === "chair" ||
          /chair|stool/i.test(
            `${object.catalogId || ""} ${object.name || ""}`,
          )) &&
        object.catalogId,
    )
    .sort((a, b) => {
      const distance = (object: any) => {
        const footprint = getEffectiveDimensions(object);
        const x = (Number(object.position?.x) || 0) + footprint.width / 2;
        const z = (Number(object.position?.z) || 0) + footprint.depth / 2;
        return (x - tableCenterX) ** 2 + (z - tableCenterZ) ** 2;
      };
      return distance(a) - distance(b);
    })
    .find((object) => {
      const footprint = getEffectiveDimensions(object);
      const x = (Number(object.position?.x) || 0) + footprint.width / 2;
      const z = (Number(object.position?.z) || 0) + footprint.depth / 2;
      return (x - tableCenterX) ** 2 + (z - tableCenterZ) ** 2 < 96 ** 2;
    });
  const requestedChairId = String(
    args.chairCatalogId || initialChair?.catalogId || "dining-chair-modern",
  );
  const chairItem = CATALOG_ITEMS.find((item) => item.id === requestedChairId);
  if (!chairItem || chairItem.subcategory !== "chair") {
    return {
      success: false,
      message: `The requested seating item "${requestedChairId}" isn't available in the catalog; the room was left unchanged.`,
    };
  }

  const chairWidth = chairItem.defaultDimensions.width;
  const chairDepth = chairItem.defaultDimensions.depth;
  const tableX = Number(table.position?.x) || 0;
  const tableZ = Number(table.position?.z) || 0;
  const chairMargin = Math.max(chairWidth, chairDepth) + 8;
  const nearbyChairs = objects.filter((object) => {
    const isChair =
      object.subcategory === "chair" ||
      /chair|stool/i.test(`${object.catalogId || ""} ${object.name || ""}`);
    if (!isChair) return false;
    const footprint = getEffectiveDimensions(object);
    const x = Number(object.position?.x) || 0;
    const z = Number(object.position?.z) || 0;
    return (
      x + footprint.width >= tableX - chairMargin &&
      x <= tableX + tableFootprint.width + chairMargin &&
      z + footprint.depth >= tableZ - chairMargin &&
      z <= tableZ + tableFootprint.depth + chairMargin
    );
  });
  const maximumPositions = getDiningChairPositions(
    table,
    { width: chairWidth, depth: chairDepth },
  );
  const requestedCount =
    args.quantity === undefined ? maximumPositions.length : Number(args.quantity);
  if (
    !Number.isInteger(requestedCount) ||
    requestedCount < 1 ||
    requestedCount > maximumPositions.length
  ) {
    return {
      success: false,
      message: `This table can fit up to ${maximumPositions.length} chairs in the current layout; the room was left unchanged.`,
    };
  }
  let seatPositions = maximumPositions.slice(0, requestedCount);
  if (nearbyChairs.length > seatPositions.length) {
    return {
      success: false,
      message: `There are already more chairs near ${table.name} than its seating layout supports; the room was left unchanged.`,
    };
  }

  const room = ctx.project?.dimensions || {
    widthInches: 168,
    lengthInches: 144,
  };
  const nearbyChairIds = new Set(nearbyChairs.map((chair) => chair.id));
  // Tabletop decor never blocks chairs (it sits on surfaces / moves with them).
  const obstacles = objects.filter(
    (object) =>
      object.id !== table.id &&
      !nearbyChairIds.has(object.id) &&
      !isTabletopItem(object),
  );
  const seatsCollide = (
    seats: typeof seatPositions,
    tableRect: ReturnType<typeof rectOf>,
  ): boolean => {
    if (!rectInsideRoom(tableRect, room as any)) return true;
    const floorBlockers = obstacles.filter((o) => (Number(o.position?.y) || 0) < 40);
    if (floorBlockers.some((o) => rectsOverlap(tableRect, rectOf(o)))) return true;
    return seats.some((seat) => {
      const sp = spanOf({ width: chairWidth, depth: chairDepth }, seat.rotation);
      const r = { x0: seat.x, x1: seat.x + sp.spanX, z0: seat.z, z1: seat.z + sp.spanZ };
      if (!rectInsideRoom(r, room as any)) return true;
      return floorBlockers.some((o) => rectsOverlap(r, rectOf(o)));
    });
  };

  // If the seats don't fit where the table is (e.g. it is against a wall),
  // slide the table to the NEAREST spot where table + all chairs fit, instead
  // of failing. Deterministic: candidates ordered by distance, 2" grid.
  let tableShift: { dx: number; dz: number } | null = null;
  // Only walls (room bounds) justify moving the table automatically; if other
  // furniture blocks a seat we report it and change nothing.
  const seatsLeaveRoom = seatPositions.some((seat) => {
    const sp = spanOf({ width: chairWidth, depth: chairDepth }, seat.rotation);
    return !rectInsideRoom({ x0: seat.x, x1: seat.x + sp.spanX, z0: seat.z, z1: seat.z + sp.spanZ }, room as any);
  });
  if (seatsLeaveRoom && seatsCollide(seatPositions, rectOf(table))) {
    const candidates: Array<{ dx: number; dz: number; d: number }> = [];
    for (let dx = -72; dx <= 72; dx += 2) {
      for (let dz = -72; dz <= 72; dz += 2) {
        if (dx === 0 && dz === 0) continue;
        candidates.push({ dx, dz, d: dx * dx + dz * dz });
      }
    }
    candidates.sort((a, b) => a.d - b.d || Math.abs(a.dx) - Math.abs(b.dx));
    for (const c of candidates) {
      const shifted = { ...table, position: { ...table.position, x: tableX + c.dx, z: tableZ + c.dz } };
      const seats = getDiningChairPositions(shifted, { width: chairWidth, depth: chairDepth }).slice(0, requestedCount);
      if (!seatsCollide(seats, rectOf(shifted))) {
        tableShift = { dx: c.dx, dz: c.dz };
        seatPositions = seats;
        break;
      }
    }
  }
  const seatFootprints = seatPositions.map((seat) => {
    const rotated = seat.rotation === 90 || seat.rotation === 270;
    return {
      seat,
      width: rotated ? chairDepth : chairWidth,
      depth: rotated ? chairWidth : chairDepth,
    };
  });
  const hasCollision = seatFootprints.some(({ seat, width, depth }) => {
    if (
      seat.x < 0 ||
      seat.z < 0 ||
      seat.x + width > room.widthInches ||
      seat.z + depth > room.lengthInches
    ) {
      return true;
    }
    return obstacles.some((object) => {
      const objectY = Number(object.position?.y) || 0;
      const objectHeight = Number(object.dimensions?.height) || 30;
      const chairY = Number(seat.y) || 0;
      if (chairY >= objectY + objectHeight || objectY >= chairY + chairItem.defaultDimensions.height) {
        return false;
      }
      const footprint = getEffectiveDimensions(object);
      const x = Number(object.position?.x) || 0;
      const z = Number(object.position?.z) || 0;
      return (
        seat.x < x + footprint.width &&
        seat.x + width > x &&
        seat.z < z + footprint.depth &&
        seat.z + depth > z
      );
    });
  });
  if (hasCollision && !tableShift) {
    return {
      success: false,
      message: `There isn't enough clear floor space anywhere within 6ft of ${table.name} to fit it with ${seatPositions.length} chairs (walls or furniture are in the way); the room was left unchanged. Try fewer chairs or moving other furniture.`,
    };
  }

  const assignments: Array<{ object: any; seat: (typeof seatPositions)[number] }> = [];
  const remainingSeats = new Set(seatPositions.map((_, index) => index));
  for (const chair of nearbyChairs) {
    const chairCenterX =
      (Number(chair.position?.x) || 0) +
      getEffectiveDimensions(chair).width / 2;
    const chairCenterZ =
      (Number(chair.position?.z) || 0) +
      getEffectiveDimensions(chair).depth / 2;
    let bestIndex = -1;
    let bestDistance = Infinity;
    for (const index of remainingSeats) {
      const seat = seatPositions[index];
      const rotated = seat.rotation === 90 || seat.rotation === 270;
      const seatWidth = rotated ? chairDepth : chairWidth;
      const seatDepth = rotated ? chairWidth : chairDepth;
      const distance =
        (seat.x + seatWidth / 2 - chairCenterX) ** 2 +
        (seat.z + seatDepth / 2 - chairCenterZ) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }
    if (bestIndex >= 0) {
      assignments.push({ object: chair, seat: seatPositions[bestIndex] });
      remainingSeats.delete(bestIndex);
    }
  }

  const additions = Array.from(remainingSeats).map((index) => {
    const seat = seatPositions[index];
    return {
      id: `obj-${Date.now()}-seat-${index}`,
      catalogId: chairItem.id,
      name: `${chairItem.name} ${index + 1}`,
      category: chairItem.category,
      subcategory: chairItem.subcategory,
      renderType: chairItem.renderType,
      position: { x: seat.x, y: seat.y, z: seat.z },
      rotation: seat.rotation,
      dimensions: { ...chairItem.defaultDimensions },
      unitPrice: chairItem.price,
      laborHours: chairItem.laborHours,
    };
  });
  if (
    (assignments.length > 0 && !ctx.onUpdateObject) ||
    (additions.length > 0 && !ctx.onAddMultipleObjects)
  ) {
    return {
      success: false,
      message: "The room editor cannot complete the full seating arrangement; the room was left unchanged.",
    };
  }

  if (tableShift) {
    ctx.onUpdateObject?.(table.id, {
      position: { ...table.position, x: tableX + tableShift.dx, z: tableZ + tableShift.dz },
    });
  }
  assignments.forEach(({ object, seat }) => {
    ctx.onUpdateObject?.(object.id, {
      position: { ...object.position, x: seat.x, y: seat.y, z: seat.z },
      rotation: seat.rotation,
    });
  });
  if (additions.length > 0) ctx.onAddMultipleObjects?.(additions);
  return {
    success: true,
    message: `Arranged ${seatPositions.length} chairs around ${table.name} [id:${table.id}]${additions.length ? `, adding ${additions.length} and repositioning ${assignments.length}` : ""}.${tableShift ? ` The table was shifted ${describeShift(tableShift)} so every chair fits; items on the table moved with it.` : ""}`,
  };
}

/**
 * Deterministically places a range hood / chimney on the requested wall and, by
 * default, removes the UPPER (wall) cabinets whose span it overlaps so the hood
 * and cabinets never intersect. Base cabinets are never touched.
 */
function placeHoodOnWall(
  item: CatalogItem,
  wall: CardinalWall,
  args: Record<string, any>,
  ctx: ActionDispatcherContext,
  dims: { widthInches: number; lengthInches: number; heightInches?: number },
): { success: boolean; message: string } {
  if (!ctx.onAddObject) {
    return { success: false, message: "Add operation is not supported." };
  }
  const objectsBefore: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const wallLen = wall === "north" || wall === "south" ? dims.widthInches : dims.lengthInches;
  const w = item.defaultDimensions.width;
  const d = item.defaultDimensions.depth;
  const onWall = objectsBefore.filter((o) => sceneObjectWall(o, dims as any) === wall);

  let center: number | undefined;
  let centerLabel = `centered on the ${wall} wall`;
  if (typeof args.positionAlongWallInches === "number" && Number.isFinite(args.positionAlongWallInches)) {
    center = args.positionAlongWallInches;
    centerLabel = `${Math.round(center!)}in along the ${wall} wall`;
  } else if (args.centerOn === "wall_cabinets" || args.centerOn === "range") {
    const kind: ObjectKind = args.centerOn === "range" ? "appliance" : "wall_cabinet";
    const refs = onWall.filter((o) =>
      args.centerOn === "range"
        ? /range|cooktop|stove/i.test(`${o.catalogId} ${o.name} ${o.renderType || ""}`)
        : classifyObject(o) === kind,
    );
    if (refs.length > 0) {
      const ranges = refs.map((o) => alongWallRange(o, wall));
      center = (Math.min(...ranges.map((r) => r[0])) + Math.max(...ranges.map((r) => r[1]))) / 2;
      centerLabel = `centered over the ${args.centerOn === "range" ? "range" : "upper cabinet run"} on the ${wall} wall`;
    }
  } else {
    // A range/cooktop already on this wall is the natural anchor for a hood.
    const range = onWall.find((o) => /range|cooktop|stove/i.test(`${o.catalogId} ${o.name} ${o.renderType || ""}`));
    if (range) {
      const r = alongWallRange(range, wall);
      center = (r[0] + r[1]) / 2;
      centerLabel = `centered over the ${range.name} on the ${wall} wall`;
    }
  }
  if (center === undefined) center = wallLen / 2;

  const start = Math.round(Math.max(0, Math.min(wallLen - w, center - w / 2)));
  const y = typeof args.elevationInches === "number" ? args.elevationInches : 66;
  const placement =
    wall === "north"
      ? { x: start, y, z: 0, rotation: 0 }
      : wall === "south"
      ? { x: start, y, z: Math.max(0, dims.lengthInches - d), rotation: 180 }
      : wall === "west"
      ? { x: 0, y, z: start, rotation: 90 }
      : { x: Math.max(0, dims.widthInches - d), y, z: start, rotation: 270 };

  const beforeIds = new Set(objectsBefore.map((o) => o.id));
  ctx.onAddObject(item, placement);
  const objectsAfter: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
  const hood = objectsAfter.find((o) => !beforeIds.has(o.id));
  if (!hood) {
    return {
      success: false,
      message: `${item.name} was NOT added (the editor rejected the change — the design may be locked).`,
    };
  }

  // One hood per spot: a new hood over the same span REPLACES the old one
  // instead of stacking two hoods inside each other.
  let replacedText = "";
  if (ctx.onDeleteObject) {
    const hoodSpan = alongWallRange(hood, wall);
    const oldHoods = objectsAfter.filter(
      (o) =>
        o.id !== hood.id &&
        sceneObjectWall(o, dims as any) === wall &&
        (classifyObject(o) === "hood" || /hood|chimney/i.test(`${o.catalogId} ${o.name}`)) &&
        rangesOverlap(alongWallRange(o, wall), hoodSpan),
    );
    oldHoods.forEach((o) => ctx.onDeleteObject!(o.id));
    if (oldHoods.length) {
      replacedText = ` Replaced the existing ${oldHoods.map((o) => `${o.name} [id:${o.id}]`).join(", ")} at that spot.`;
    }
  }

  let removedText = "";
  if (args.keepWallCabinets !== true && ctx.onDeleteObject) {
    const clashing = findOverlappingOnWall(hood, objectsAfter, dims as any, { kinds: ["wall_cabinet"] });
    clashing.forEach((o) => ctx.onDeleteObject!(o.id));
    removedText = clashing.length
      ? ` Removed ${clashing.length} upper (wall) cabinet${clashing.length > 1 ? "s" : ""} that overlapped the hood: ${clashing
          .map((o) => `${o.name} [id:${o.id}]`)
          .join(", ")}. Base cabinets were not changed.`
      : " No upper cabinets overlapped the hood, so none were removed.";
  }
  const span = alongWallRange(hood, wall);
  return {
    success: true,
    message: `Added ${hood.name} [id:${hood.id}] ${centerLabel} (spans ${Math.round(span[0])}-${Math.round(span[1])}in along the wall).${replacedText}${removedText}`,
  };
}

export async function executeValidatedAction(
  name: string,
  args: Record<string, any>,
  ctx: ActionDispatcherContext
): Promise<{ success: boolean; message: string; requiresConfirmation?: boolean; userMessage?: string }> {
  switch (name) {
    case "update_dimensions":
    case "create_or_resize_room": {
      const currentDims = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144, heightInches: 108 };
      const parsed = ResizeRoomSchema.parse(args.dimensions || args, currentDims);
      const widthInches = parsed.widthInches;
      const lengthInches = parsed.lengthInches;
      const heightInches = parsed.heightInches;
      const encloseAllWalls = parsed.encloseAllWalls;

      const actionKey = `resize-${widthInches}-${lengthInches}`;
      if (!checkAndRecordAction(actionKey)) {
        if (ctx.onUpdateDimensions) {
          ctx.onUpdateDimensions({
            widthInches,
            lengthInches,
            heightInches,
            activeWalls: { north: true, south: true, east: true, west: true },
            layoutType: "custom",
          });
        }
        if (encloseAllWalls && ctx.onSetAllWalls) {
          ctx.onSetAllWalls(true);
        }
      }
      const wFeet = Math.round(widthInches / 12);
      const lFeet = Math.round(lengthInches / 12);
      return { success: true, message: `Resized room to ${wFeet}' × ${lFeet}' (${widthInches}" × ${lengthInches}").` };
    }

    // COMPLETE ARCHITECTURAL ROOM SUITE PRESET (Bathroom & Kitchen Suites)
    case "add_suite_preset": {
      const parsed = AddSuitePresetSchema.parse(args);
      const roomW = ctx.project.dimensions?.widthInches || 168;
      const roomL = ctx.project.dimensions?.lengthInches || 144;
      const suiteType = parsed.suiteType;

      if (suiteType.includes("bath")) {
        // Find bathroom catalog items
        const vanity = CATALOG_ITEMS.find((c) => c.id === "vanity-double-60") ||
          CATALOG_ITEMS.find((c) => c.category === "vanity");
        const toilet = CATALOG_ITEMS.find((c) => c.id === "bath-toilet-elongated") ||
          CATALOG_ITEMS.find((c) => c.category === "bath_fixture" && c.id.includes("toilet"));
        const shower = CATALOG_ITEMS.find((c) => c.id === "bath-shower-glass-48") ||
          CATALOG_ITEMS.find((c) => c.category === "bath_fixture" && c.id.includes("shower"));
        const tub = CATALOG_ITEMS.find((c) => c.id === "bath-tub-freestanding") ||
          CATALOG_ITEMS.find((c) => c.category === "bath_fixture" && c.id.includes("tub"));

        const suiteObjs: any[] = [];
        const baseTime = Date.now();

        if (vanity) {
          suiteObjs.push({
            id: `obj-${baseTime}-vanity`,
            catalogId: vanity.id,
            name: vanity.name,
            category: vanity.category,
            subcategory: vanity.subcategory as any,
            renderType: vanity.renderType,
            position: { x: 12, y: 0, z: 4 },
            rotation: 0,
            dimensions: { ...vanity.defaultDimensions },
            unitPrice: vanity.price,
            laborHours: vanity.laborHours,
          });
        }

        if (toilet) {
          suiteObjs.push({
            id: `obj-${baseTime}-toilet`,
            catalogId: toilet.id,
            name: toilet.name,
            category: toilet.category,
            subcategory: toilet.subcategory as any,
            renderType: toilet.renderType,
            position: { x: 84, y: 0, z: 4 },
            rotation: 0,
            dimensions: { ...toilet.defaultDimensions },
            unitPrice: toilet.price,
            laborHours: toilet.laborHours,
          });
        }

        if (shower) {
          const showerW = shower.defaultDimensions.width || 48;
          suiteObjs.push({
            id: `obj-${baseTime}-shower`,
            catalogId: shower.id,
            name: shower.name,
            category: shower.category,
            subcategory: shower.subcategory as any,
            renderType: shower.renderType,
            position: { x: Math.max(12, roomW - showerW - 8), y: 0, z: 4 },
            rotation: 0,
            dimensions: { ...shower.defaultDimensions },
            unitPrice: shower.price,
            laborHours: shower.laborHours,
          });
        }

        if (tub) {
          suiteObjs.push({
            id: `obj-${baseTime}-tub`,
            catalogId: tub.id,
            name: tub.name,
            category: tub.category,
            subcategory: tub.subcategory as any,
            renderType: tub.renderType,
            position: { x: 16, y: 0, z: Math.max(12, roomL - 38) },
            rotation: 0,
            dimensions: { ...tub.defaultDimensions },
            unitPrice: tub.price,
            laborHours: tub.laborHours,
          });
        }

        if (suiteObjs.length > 0 && ctx.onAddMultipleObjects) {
          ctx.onAddMultipleObjects(suiteObjs);
          return { success: true, message: "Placed master bathroom suite with vanity, toilet, shower, and tub." };
        }
      } else {
        // Standard Kitchen Suite
        const sink = CATALOG_ITEMS.find((c) => c.id === "sink-double-undermount") ||
          CATALOG_ITEMS.find((c) => c.category === "sink_faucet");
        const range = CATALOG_ITEMS.find((c) => c.id === "appliance-range-30") ||
          CATALOG_ITEMS.find((c) => c.category === "appliance" && c.id.includes("range"));
        const fridge = CATALOG_ITEMS.find((c) => c.id === "appliance-fridge-36") ||
          CATALOG_ITEMS.find((c) => c.category === "appliance" && c.id.includes("fridge"));
        const baseCab = CATALOG_ITEMS.find((c) => c.id === "base-standard-36");

        const kitchenObjs: any[] = [];
        const baseTime = Date.now();
        let currX = 12;

        [sink, baseCab, range, fridge].forEach((item, idx) => {
          if (item) {
            kitchenObjs.push({
              id: `obj-${baseTime}-${idx}`,
              catalogId: item.id,
              name: item.name,
              category: item.category,
              subcategory: item.subcategory as any,
              renderType: item.renderType,
              position: { x: currX, y: 0, z: 4 },
              rotation: 0,
              dimensions: { ...item.defaultDimensions },
              unitPrice: item.price,
              laborHours: item.laborHours,
            });
            currX += item.defaultDimensions.width + 4;
          }
        });

        if (kitchenObjs.length > 0 && ctx.onAddMultipleObjects) {
          ctx.onAddMultipleObjects(kitchenObjs);
          return { success: true, message: "Placed standard kitchen suite on canvas." };
        }
      }

      return { success: true, message: `Placed ${suiteType.replace(/_/g, " ")} on canvas.` };
    }

    case "add_object":
    case "add_catalog_object": {
      // Resolve every requested item against the catalog before mutating the canvas.
      const rawIds: string[] = Array.isArray(args.catalogIds)
        ? args.catalogIds
        : args.catalogId
        ? [args.catalogId]
        : args.name
        ? [args.name]
        : args.itemType
        ? [args.itemType]
        : [];
      if (rawIds.length === 0) {
        return {
          success: false,
          message: "Choose an item from the available catalog before adding it.",
        };
      }

      const resolvedItems = rawIds.map((id) => {
        const item = resolveCatalogItem(id, args.itemType);
        const normalizedId = String(id).toLowerCase().trim();
        const looksLikeCatalogId = /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(normalizedId);
        const isExactCatalogEntry =
          item?.id.toLowerCase() === normalizedId ||
          CATALOG_ITEMS.some(
            (catalogItem) =>
              catalogItem.name.toLowerCase() === normalizedId,
          );
        return looksLikeCatalogId && !isExactCatalogEntry ? undefined : item;
      });
      const missingItems = rawIds.filter((_, index) => !resolvedItems[index]);
      if (missingItems.length > 0) {
        // Don't dead-end: open the closest category so the user can pick an item.
        const fallbackShelf = guessCatalogShelf(
          [...missingItems, args.itemType, args.name].filter(Boolean).join(" "),
        );
        if (fallbackShelf && ctx.openCatalogShelf) {
          ctx.openCatalogShelf(fallbackShelf);
          return {
            success: false,
            message: `These requested items aren't available in the catalog: ${missingItems.join(", ")}. Nothing was added. Opened the ${fallbackShelf.replace(/_/g, " ")} catalog shelf so the user can pick the closest option; tell them to choose one there.`,
          };
        }
        return {
          success: false,
          message: `These requested items aren't available in the catalog: ${missingItems.join(", ")}.`,
        };
      }
      const catalogItems = resolvedItems.filter(
        (item): item is CatalogItem => item !== undefined,
      );

      // An explicit wall argument always wins. Only fall back to parsing text when
      // no wall was given (catalog ids like "dining-chair-crossback" contain
      // "back" and must never redirect the item to the south wall).
      const explicitWallArg = args.wall || args.direction || args.preferredWall;
      const targetWall = explicitWallArg
        ? normalizeTargetWall(explicitWallArg)
        : normalizeTargetWall(undefined, `${args.name || ""}`);

      // Several different item types in one call: run each through the full
      // single-item placement path (wall bands, fillWall, openings, etc.) so
      // e.g. base + wall cabinets on the north wall are BOTH placed correctly.
      if (rawIds.length > 1) {
        const lines: string[] = [];
        let allOk = true;
        for (const id of rawIds) {
          const res = await executeValidatedAction(
            "add_catalog_object",
            { ...args, catalogIds: undefined, catalogId: id, wall: explicitWallArg },
            ctx,
          );
          allOk = allOk && res.success;
          lines.push(`${res.success ? "OK" : "FAILED"} ${id}: ${res.message}`);
        }
        return {
          success: allOk,
          message: allOk
            ? lines.join(" ")
            : `Some items were NOT added. ${lines.join(" ")}`,
        };
      }

      if (rawIds.length === 1) {
        const item = catalogItems[0];
        if (!item) {
          return {
            success: false,
            message: "Choose an item from the available catalog before adding it.",
          };
        }

        const dims = ctx.project?.dimensions || {
          widthInches: 168,
          lengthInches: 144,
          heightInches: 108,
        };

        if (isChimneyItem(item as any) && !args.targetSurface) {
          return placeHoodOnWall(item, targetWall, args, ctx, dims);
        }

        // Corner + surface ("microwave in the north-east corner over the base
        // cabinets"), or a counter-only item (microwave, tabletop decor) in a
        // corner: it goes ON the counter/table at that corner, never the floor.
        const cornerOnSurface = resolveCornerArg(args);
        if (cornerOnSurface && (args.targetSurface || args.surfaceObjectId || needsSurface(surfaceShape(item)))) {
          const onSurface = addOnSurfaceInCorner(item, cornerOnSurface, args, ctx);
          // Small decor with no counter/table near that corner (and no surface
          // requested) stands in the corner on the floor; appliances never do.
          if (onSurface.success || args.targetSurface || args.surfaceObjectId || isCounterAppliance(surfaceShape(item))) {
            return onSurface;
          }
        }

        // Surface-only items (vases, fruit bowls, microwaves…) added without any
        // location go ON an existing table / counter — never the floor, where they
        // would end up hidden under the table.
        if (
          !args.targetSurface &&
          !args.surfaceObjectId &&
          !cornerOnSurface &&
          !args.wall &&
          !args.direction &&
          !args.preferredWall &&
          args.placement !== "center" &&
          !args.fillSpace &&
          !args.besideWindow &&
          needsSurface(surfaceShape(item)) &&
          ctx.onAddObject
        ) {
          const allObjects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
          const order: Array<"table" | "island" | "countertop"> = isCounterAppliance(surfaceShape(item))
            ? ["countertop", "island", "table"]
            : ["table", "island", "countertop"];
          for (const kind of order) {
            const spot = findSurfacePlacement(item, kind, allObjects);
            if (spot.position && spot.surface) {
              ctx.onAddObject(item, { ...spot.position, rotation: 0 });
              return {
                success: true,
                message: `Added ${item.name} on ${spot.surface.name} [id:${spot.surface.id}], resting flush on its top at ${Math.round(spot.position.y * 10) / 10}in (no place was named, so it went on the ${kind === "countertop" ? "counter" : kind}).`,
              };
            }
          }
        }

        if (args.targetSurface) {
          const allObjects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
          // If the same item already exists but is NOT resting on a surface
          // (stranded/floating after its table moved), move it instead of
          // adding a duplicate or claiming it is "already on the table".
          const stranded = allObjects.find(
            (o) => o.catalogId === item.id && !findSupport(o, allObjects),
          );
          if (stranded && ctx.onUpdateObject) {
            const moved = findSurfacePlacement(stranded, args.targetSurface, allObjects, args.surfaceObjectId);
            if (!moved.position) {
              return {
                success: false,
                message: moved.surfaceFound
                  ? moved.reason || `There isn't enough clear space on the ${args.targetSurface} for ${item.name}.`
                  : `I couldn't find an existing ${args.targetSurface} to place ${item.name} on.`,
              };
            }
            ctx.onUpdateObject(stranded.id, {
              position: { ...moved.position },
              rotation: stranded.rotation ?? 0,
            });
            return {
              success: true,
              message: `Moved the existing ${stranded.name} [id:${stranded.id}] onto ${moved.surface?.name} [id:${moved.surface?.id}], resting flush on its top at ${Math.round(moved.position.y)}in.`,
            };
          }

          const placement = findSurfacePlacement(item, args.targetSurface, allObjects, args.surfaceObjectId);
          if (!placement.position) {
            return {
              success: false,
              message: placement.surfaceFound
                ? placement.reason || `There isn't enough clear space on the ${args.targetSurface} for ${item.name}.`
                : `I couldn't find an existing ${args.targetSurface} to place ${item.name} on.`,
            };
          }
          if (!ctx.onAddObject) {
            return {
              success: false,
              message: `Couldn't place ${item.name}: the room editor is unavailable.`,
            };
          }
          ctx.onAddObject(item, { ...placement.position, rotation: 0 });
          return {
            success: true,
            message: `Added ${item.name} on ${placement.surface?.name} [id:${placement.surface?.id}], resting flush on its top at ${Math.round(placement.position.y)}in.`,
          };
        }

        // Corners ("in the north-west / east-north corner"): deterministic placement.
        const cornerArg = resolveCornerArg(args);
        if (cornerArg && !args.fillWall && !args.besideWindow) {
          return placeInCorner(item, cornerArg, args, ctx);
        }

        // Tables on a named side: deterministic orientation + chair clearance.
        const sideArg = args.wall || args.direction || args.targetWall;
        if (sideArg && (isTable(item as any) || isDiningSetItem(item))) {
          return placeDiningOnSide(item, normalizeTargetWall(sideArg), args, ctx);
        }

        if (args.besideWindow === true) {
          if (!isWallDecorItem(item)) {
            return {
              success: false,
              message: "Only wall art can be placed beside a window.",
            };
          }
          const placement = findBesideWindowPlacement(
            {
              ...item,
              dimensions: item.defaultDimensions,
              position: {
                x: Math.round(
                  (Number(dims.widthInches) || 168) / 2 -
                    item.defaultDimensions.width / 2,
                ),
                y: 50,
                z: Math.round(
                  (Number(dims.lengthInches) || 144) / 2 -
                    item.defaultDimensions.width / 2,
                ),
              },
              rotation: 0,
            },
            ctx,
            args.wall,
            args.windowSide,
          );
          if (!placement) {
            return {
              success: false,
              message: `Couldn't find clear wall space beside a window for ${item.name}; the room was left unchanged.`,
            };
          }
          if (!ctx.onAddObject) {
            return {
              success: false,
              message: `Couldn't place ${item.name}: the room editor is unavailable.`,
            };
          }
          ctx.onAddObject(item, placement);
          return {
            success: true,
            message: `Added ${item.name} beside the window without covering it.`,
          };
        }

        const hasWallArg = Boolean(args.wall || args.direction || args.targetWall);
        if (args.placement === "center" || (item.subcategory === "table" && !hasWallArg)) {
          const roomWidth = Number(dims.widthInches) || 168;
          const roomLength = Number(dims.lengthInches) || 144;
          const itemWidth = item.defaultDimensions.width;
          const itemDepth = item.defaultDimensions.depth;
          if (itemWidth > roomWidth || itemDepth > roomLength) {
            return {
              success: false,
              message: `There isn't enough room to place ${item.name} at the center.`,
            };
          }

          const x = Math.round((roomWidth - itemWidth) / 2);
          const z = Math.round((roomLength - itemDepth) / 2);
          const existing: any[] = Array.isArray(ctx.project?.objects)
            ? ctx.project.objects
            : [];
          const occupied = existing.some((object) => {
            if ((object.position?.y ?? 0) >= 40) return false;
            const rotated = object.rotation === 90 || object.rotation === 270;
            const objectWidth = rotated
              ? object.dimensions?.depth ?? 0
              : object.dimensions?.width ?? 0;
            const objectDepth = rotated
              ? object.dimensions?.width ?? 0
              : object.dimensions?.depth ?? 0;
            const objectX = object.position?.x ?? 0;
            const objectZ = object.position?.z ?? 0;
            return (
              x < objectX + objectWidth &&
              x + itemWidth > objectX &&
              z < objectZ + objectDepth &&
              z + itemDepth > objectZ
            );
          });
          if (occupied) {
            return {
              success: false,
              message: `The center of the room is occupied, so I couldn't place ${item.name} there.`,
            };
          }
          if (!ctx.onAddObject) {
            return {
              success: false,
              message: `Couldn't place ${item.name}: the room editor is unavailable.`,
            };
          }
          ctx.onAddObject(item, { x, y: 0, z, rotation: 0 });
          return {
            success: true,
            message: `Added ${item.name} at the center of the room.`,
          };
        }

        // Space-aware multi-item placement for "fill the extra space with decoration pieces" / fillSpace
        if (args.fillSpace && ctx.onAddMultipleObjects) {
          const existing: any[] = Array.isArray(ctx.project?.objects)
            ? ctx.project.objects
            : [];
          const isDecorReq =
            item.category === "decor" ||
            args.itemType === "decor" ||
            /decor|plant|vase|flower|art|bowl|acc/i.test(String(rawIds[0] || ""));

          const floorPoolIds = isDecorReq
            ? ["decor-fiddle-leaf", "decor-monstera", "decor-plant-snake", "decor-bird-of-paradise"]
            : [item.id];
          const surfacePoolIds = isDecorReq
            ? ["decor-table-flowers", "decor-fruit-bowl", "decor-vase-pampas", "decor-candle-holders"]
            : [];

          const batchObjs: any[] = [];
          const occupiedRects: Array<{ x1: number; z1: number; x2: number; z2: number }> = existing
            .filter((o) => (o.position?.y ?? 0) < 40)
            .map((o) => {
              const rot = o.rotation === 90 || o.rotation === 270;
              const ow = rot ? o.dimensions?.depth || 24 : o.dimensions?.width || 24;
              const od = rot ? o.dimensions?.width || 24 : o.dimensions?.depth || 24;
              return {
                x1: (o.position?.x ?? 0) - 4,
                z1: (o.position?.z ?? 0) - 4,
                x2: (o.position?.x ?? 0) + ow + 4,
                z2: (o.position?.z ?? 0) + od + 4,
              };
            });

          const fitsFloor = (cx: number, cz: number, cw: number, cd: number) =>
            cx >= 2 &&
            cz >= 2 &&
            cx + cw <= dims.widthInches - 2 &&
            cz + cd <= dims.lengthInches - 2 &&
            !occupiedRects.some(
              (r) => cx < r.x2 && cx + cw > r.x1 && cz < r.z2 && cz + cd > r.z1,
            );

          // 1. Place floor decor / items in open corners & free perimeter floor spaces
          const cornerCandidates = [
            { x: 6, z: 6 },
            { x: Math.max(6, dims.widthInches - 30), z: 6 },
            { x: 6, z: Math.max(6, dims.lengthInches - 30) },
            { x: Math.max(6, dims.widthInches - 30), z: Math.max(6, dims.lengthInches - 30) },
            { x: Math.round(dims.widthInches * 0.25), z: Math.max(6, dims.lengthInches - 30) },
            { x: Math.round(dims.widthInches * 0.72), z: Math.max(6, dims.lengthInches - 30) },
          ];

          let poolIdx = 0;
          const targetFloorMax = Math.max(
            2,
            Math.min(6, Math.round(Number(args.quantity) || 4)),
          );
          for (const pt of cornerCandidates) {
            if (batchObjs.length >= targetFloorMax) break;
            const catId = floorPoolIds[poolIdx % floorPoolIds.length];
            const catItem = resolveCatalogItem(catId) || item;
            const cw = catItem.defaultDimensions.width || 20;
            const cd = catItem.defaultDimensions.depth || 20;
            const cx = Math.max(2, Math.min(dims.widthInches - cw - 2, pt.x));
            const cz = Math.max(2, Math.min(dims.lengthInches - cd - 2, pt.z));
            if (fitsFloor(cx, cz, cw, cd)) {
              batchObjs.push({
                id: `obj-${Date.now()}-fl-${batchObjs.length}-${Math.random().toString(36).slice(2, 6)}`,
                catalogId: catItem.id,
                name: catItem.name,
                category: catItem.category,
                subcategory: catItem.subcategory as any,
                renderType: catItem.renderType,
                position: { x: cx, y: 0, z: cz },
                rotation: 0,
                dimensions: { ...catItem.defaultDimensions },
                unitPrice: catItem.price,
                laborHours: catItem.laborHours,
              });
              occupiedRects.push({ x1: cx - 6, z1: cz - 6, x2: cx + cw + 6, z2: cz + cd + 6 });
              poolIdx += 1;
            }
          }

          // 2. Also place tabletop decor on open islands/tables/base cabinets
          if (surfacePoolIds.length > 0) {
            const surfaces = existing.filter(
              (o) =>
                o.category === "island" ||
                o.category === "table" ||
                (o.category === "base_cabinet" &&
                  !o.catalogId?.includes("sink") &&
                  !o.name?.toLowerCase().includes("sink")),
            );
            let surfIdx = 0;
            for (const surf of surfaces) {
              if (surfIdx >= 3) break;
              const rot = surf.rotation === 90 || surf.rotation === 270;
              const sw = rot ? surf.dimensions.depth : surf.dimensions.width;
              const sd = rot ? surf.dimensions.width : surf.dimensions.depth;
              const topY = (surf.position?.y ?? 0) + (surf.dimensions?.height ?? 34.5);
              const catId = surfacePoolIds[surfIdx % surfacePoolIds.length];
              const catItem = resolveCatalogItem(catId);
              if (!catItem) continue;
              const cw = catItem.defaultDimensions.width || 14;
              const cd = catItem.defaultDimensions.depth || 14;
              if (sw < cw || sd < cd) continue;
              const cx = Math.round(surf.position.x + sw / 2 - cw / 2);
              const cz = Math.round(surf.position.z + sd / 2 - cd / 2);
              const hasTopItem = existing.some(
                (o) =>
                  (o.position?.y ?? 0) >= topY - 4 &&
                  o.position.x < cx + cw &&
                  o.position.x + o.dimensions.width > cx &&
                  o.position.z < cz + cd &&
                  o.position.z + o.dimensions.depth > cz,
              );
              if (!hasTopItem) {
                batchObjs.push({
                  id: `obj-${Date.now()}-sf-${batchObjs.length}-${Math.random().toString(36).slice(2, 6)}`,
                  catalogId: catItem.id,
                  name: catItem.name,
                  category: catItem.category,
                  subcategory: catItem.subcategory as any,
                  renderType: catItem.renderType,
                  position: { x: cx, y: topY, z: cz },
                  rotation: 0,
                  dimensions: { ...catItem.defaultDimensions },
                  unitPrice: catItem.price,
                  laborHours: catItem.laborHours,
                });
                surfIdx += 1;
              }
            }
          }

          if (batchObjs.length > 0) {
            ctx.onAddMultipleObjects(batchObjs);
            return {
              success: true,
              message: `Placed ${batchObjs.length} ${isDecorReq ? "decoration pieces" : `${item.name}s`} in the open spaces of your room.`,
            };
          }
          return {
            success: false,
            message: "There isn't enough open floor or surface space left in the room for additional items.",
          };
        }

        const wallLen =
          targetWall === "north" || targetWall === "south"
            ? dims.widthInches
            : dims.lengthInches;
        const itemW = item.defaultDimensions.width || 30;
        const itemD = item.defaultDimensions.depth || 24;
        const itemH = item.defaultDimensions.height || 30;
        const isWallCab =
          item.category === "wall_cabinet" ||
          item.subcategory === "wall" ||
          item.id.startsWith("wall-");
        const isWallDecor = isWallDecorItem(item);
        const isWallMounted = isWallCab || isWallDecor;
        const posY = isWallCab ? 54 : isWallDecor ? 50 : 0;

        const requestedCount = args.fillWall
          ? Math.max(1, Math.min(20, Math.floor(wallLen / itemW)))
          : Math.max(1, Math.min(20, Math.round(Number(args.quantity) || 1)));

        if (requestedCount > 1) {
          const existing: any[] = Array.isArray(ctx.project?.objects)
            ? ctx.project.objects
            : [];
          const occupiedIntervals: Array<[number, number]> = [];
          for (const obj of existing) {
            const oY = obj.position?.y ?? 0;
            const sameBand = isWallMounted ? oY >= 40 : oY < 40;
            if (!sameBand) continue;
            const oW =
              obj.rotation === 90 || obj.rotation === 270
                ? obj.dimensions?.depth || 24
                : obj.dimensions?.width || 24;
            const oD =
              obj.rotation === 90 || obj.rotation === 270
                ? obj.dimensions?.width || 24
                : obj.dimensions?.depth || 24;
            if (targetWall === "north" && (obj.position?.z ?? 0) <= 12) {
              occupiedIntervals.push([obj.position.x, obj.position.x + oW]);
            } else if (
              targetWall === "south" &&
              (obj.position?.z ?? 0) + oD >= dims.lengthInches - 12
            ) {
              occupiedIntervals.push([obj.position.x, obj.position.x + oW]);
            } else if (targetWall === "west" && (obj.position?.x ?? 0) <= 12) {
              occupiedIntervals.push([obj.position.z, obj.position.z + oD]);
            } else if (
              targetWall === "east" &&
              (obj.position?.x ?? 0) + oW >= dims.widthInches - 12
            ) {
              occupiedIntervals.push([obj.position.z, obj.position.z + oD]);
            }
          }

          // Never place cabinets over windows or doors on the target wall
          const openingIntervals: Array<[number, number]> = [];
          const wallOpenings: any[] = Array.isArray(ctx.project?.openings)
            ? ctx.project.openings.filter((op: any) => op.wall === targetWall)
            : [];
          for (const op of wallOpenings) {
            const sill = op.sillHeightInches ?? op.elevation ?? (op.type === "window" ? 36 : 0);
            const opH = op.heightInches ?? op.height ?? (op.type === "window" ? 48 : 84);
            const opTop = sill + opH;
            if (posY < opTop - 0.5 && posY + itemH > sill + 0.5) {
              const offset = op.offsetInches ?? op.offset ?? 0;
              const opW = op.widthInches ?? op.width ?? (op.type === "window" ? 48 : 36);
              const opStart = Math.max(0, offset);
              const opEnd = Math.min(wallLen, offset + opW);
              openingIntervals.push([opStart, opEnd]);
            }
          }

          const isFree = (start: number, span: number) =>
            !openingIntervals.some(([s, e]) => start < e && start + span > s) &&
            !occupiedIntervals.some(
              ([s, e]) => start < e - 0.5 && start + span > s + 0.5,
            );

          const batchObjs: any[] = [];
          const buildWallCabObj = (
            cabItem: CatalogItem,
            posCursor: number,
            idx: number,
          ) => {
            const cW = cabItem.defaultDimensions.width;
            const cD = cabItem.defaultDimensions.depth;
            let x = posCursor;
            let z = 0;
            let rotation = 0;
            if (targetWall === "south") {
              rotation = 180;
              z = Math.max(0, dims.lengthInches - cD);
            } else if (targetWall === "west") {
              rotation = 90;
              x = 0;
              z = posCursor;
            } else if (targetWall === "east") {
              rotation = 270;
              x = Math.max(0, dims.widthInches - cD);
              z = posCursor;
            }
            return {
              id: `obj-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              catalogId: cabItem.id,
              name: cabItem.name,
              category: cabItem.category,
              subcategory: cabItem.subcategory as any,
              renderType: cabItem.renderType,
              position: { x, y: posY, z },
              rotation,
              dimensions: { ...cabItem.defaultDimensions },
              unitPrice: cabItem.price,
              laborHours: cabItem.laborHours,
            };
          };

          let cursor = 0;
          let placed = 0;
          if (args.arrangement === "both_sides") {
            if (!isWallDecor || requestedCount !== 2) {
              return {
                success: false,
                message: "The both-sides arrangement requires exactly two wall decorations.",
              };
            }
            const gap = 18;
            const center = wallLen / 2;
            const maxOutward = Math.floor(
              Math.min(
                center - itemW - gap / 2,
                wallLen - center - itemW - gap / 2,
              ),
            );
            for (let outward = 0; outward <= maxOutward; outward += 2) {
              const leftStart = Math.round(center - itemW - gap / 2 - outward);
              const rightStart = Math.round(center + gap / 2 + outward);
              if (
                isFree(leftStart, itemW) &&
                isFree(rightStart, itemW)
              ) {
                batchObjs.push(
                  buildWallCabObj(item, leftStart, 0),
                  buildWallCabObj(item, rightStart, 1),
                );
                occupiedIntervals.push(
                  [leftStart, leftStart + itemW],
                  [rightStart, rightStart + itemW],
                );
                placed = 2;
                break;
              }
            }
            if (placed !== 2) {
              return {
                success: false,
                message: `Couldn't find clear space for two paintings on both sides of the ${targetWall} wall.`,
              };
            }
          } else {
            while (placed < requestedCount && cursor + itemW <= wallLen + 1) {
              if (isFree(cursor, itemW)) {
                batchObjs.push(buildWallCabObj(item, cursor, placed));
                occupiedIntervals.push([cursor, cursor + itemW]);
                placed += 1;
                cursor += itemW;
              } else {
                cursor += 1;
              }
            }
          }

          // When fillWall is true, also fill any remaining open wall spans (e.g. after a window)
          // using smaller standard cabinets of the same type (30", 24", 18").
          if (args.fillWall) {
            const fallbackIds = isWallCab
              ? ["wall-standard-30", "wall-standard-24", "wall-standard-18"]
              : ["base-standard-30", "base-standard-24", "base-standard-18"];
            for (const fbId of fallbackIds) {
              const fbItem = CATALOG_ITEMS.find((c) => c.id === fbId);
              if (!fbItem) continue;
              const fbW = fbItem.defaultDimensions.width;
              if (fbW >= itemW) continue;
              let fbCursor = 0;
              while (fbCursor + fbW <= wallLen + 1) {
                if (isFree(fbCursor, fbW)) {
                  batchObjs.push(buildWallCabObj(fbItem, fbCursor, placed));
                  occupiedIntervals.push([fbCursor, fbCursor + fbW]);
                  placed += 1;
                  fbCursor += fbW;
                } else {
                  fbCursor += 1;
                }
              }
            }
          }

          if (batchObjs.length > 0) {
            if (!ctx.onAddMultipleObjects) {
              return {
                success: false,
                message: "Cannot place multiple wall decorations because batch placement is unavailable.",
              };
            }
            ctx.onAddMultipleObjects(batchObjs);
            return {
              success: true,
              message: `Added ${batchObjs.length} ${item.name}${batchObjs.length > 1 ? "s" : ""} along the ${targetWall} wall.`,
            };
          }
        }

        const actionKey = `add-${item.id}-${targetWall}`;
        if (!ctx.onAddObject) {
          return { success: false, message: "Add operation is not supported." };
        }
        let clearWallArtPlacement:
          | { x: number; y: number; z: number; rotation: number }
          | undefined;
        // Paintings / mirrors / shelves: deterministic clear slot on that wall,
        // 6" away from every other piece and off windows/doors, so a new piece
        // never lands on (or behind) an existing one.
        let wallSlotShift = 0;
        if (isWallDecor) {
          const slot = findWallSlot({
            item: { name: item.name, dimensions: item.defaultDimensions },
            wall: targetWall,
            room: dims,
            objects: Array.isArray(ctx.project?.objects) ? ctx.project.objects : [],
            openings: Array.isArray(ctx.project?.openings) ? ctx.project.openings : [],
            elevation: posY,
            gap: 6,
          });
          if (!slot.ok) return { success: false, message: slot.reason || `No free space on the ${targetWall} wall.` };
          clearWallArtPlacement = { x: slot.x!, y: posY, z: slot.z!, rotation: slot.rotation! };
          wallSlotShift = slot.shifted || 0;
        }
        const hasOverlappingWindow =
          !clearWallArtPlacement &&
          isWallDecor &&
          (ctx.project?.openings || []).some((opening: any) => {
            if (
              opening.wall !== targetWall ||
              !String(opening.type || "").toLowerCase().includes("window")
            ) {
              return false;
            }
            const sill = Number(opening.sillHeightInches ?? opening.elevation ?? 36);
            const openingHeight = Number(opening.heightInches ?? opening.height ?? 48);
            return posY < sill + openingHeight && posY + itemH > sill;
          });
        if (hasOverlappingWindow) {
          clearWallArtPlacement = findBesideWindowPlacement(
            {
              ...item,
              dimensions: item.defaultDimensions,
              position: {
                x: Math.round(dims.widthInches / 2 - itemW / 2),
                y: posY,
                z: Math.round(dims.lengthInches / 2 - itemW / 2),
              },
              rotation: 0,
            },
            ctx,
            targetWall,
          );
          if (!clearWallArtPlacement) {
            return {
              success: false,
              message: `Couldn't find clear wall space for ${item.name} without covering a window on the ${targetWall} wall.`,
            };
          }
        }
        if (checkAndRecordAction(actionKey)) {
          return {
            success: true,
            message: `Skipped: an identical ${item.name} was added to the ${targetWall} wall a moment ago (no new item added). Use quantity for multiple units.`,
          };
        }
        if (clearWallArtPlacement) {
          ctx.onAddObject(item, clearWallArtPlacement);
          const at = targetWall === "north" || targetWall === "south" ? clearWallArtPlacement.x : clearWallArtPlacement.z;
          return {
            success: true,
            message: `Added ${item.name} to the ${targetWall} wall at ${Math.round(at)}in along the wall, ${posY}in high${
              wallSlotShift ? `, ${wallSlotShift}in from center so it doesn't overlap anything already on that wall` : ""
            }; it is clear of other pieces, windows and doors.`,
          };
        }
        ctx.onAddObject(item, { wall: targetWall });
        return { success: true, message: `Added ${item.name} to the ${targetWall} wall.` };
      }

      // Multiple items (Suite)
      const objsToAdd: any[] = [];
      let currX = 12;
      catalogItems.forEach((catItem, idx) => {
        objsToAdd.push({
          id: `obj-${Date.now()}-${idx}`,
          catalogId: catItem.id,
          name: catItem.name,
          category: catItem.category,
          subcategory: catItem.subcategory as any,
          renderType: catItem.renderType,
          position: { x: currX, y: 0, z: 0 },
          rotation: 0,
          dimensions: { ...catItem.defaultDimensions },
          unitPrice: catItem.price,
          laborHours: catItem.laborHours,
        });
        currX += catItem.defaultDimensions.width + 4;
      });

      if (!ctx.onAddMultipleObjects) {
        return { success: false, message: "Batch placement is unavailable." };
      }
      ctx.onAddMultipleObjects(objsToAdd);
      return { success: true, message: `Placed ${objsToAdd.length} catalog items on canvas.` };
    }

    case "add_opening":
    case "add_wall_opening": {
      const op = AddWallOpeningSchema.parse(args.opening || args);
      const isDoor = op.type !== "window";
      const sillH = isDoor ? 0 : op.sillHeightInches;
      const targetWall = op.wall as any;
      const openings: any[] = Array.isArray(ctx.project?.openings) ? ctx.project.openings : [];
      const sameWallOps = openings.filter((o) => o.wall === targetWall);

      const openingWallLen =
        targetWall === "north" || targetWall === "south"
          ? Number(ctx.project?.dimensions?.widthInches) || 168
          : Number(ctx.project?.dimensions?.lengthInches) || 144;
      if (op.widthInches > openingWallLen - 4) {
        return {
          success: false,
          message: `A ${op.widthInches}" ${op.type} does not fit on the ${openingWallLen}" ${targetWall} wall. Nothing was added.`,
        };
      }
      const explicitPlacement = op.centered || args.offsetInches !== undefined;
      let finalOffset = op.centered
        ? Math.round((openingWallLen - op.widthInches) / 2)
        : Math.min(op.offsetInches, openingWallLen - op.widthInches);
      // Check if requested offset collides with an existing door/window on the same wall
      const collides = sameWallOps.some((exist) => {
        const eOffset = exist.offsetInches ?? exist.offset ?? 0;
        const eWidth = exist.widthInches ?? exist.width ?? 36;
        return finalOffset < eOffset + eWidth + 4 && finalOffset + op.widthInches > eOffset - 4;
      });

      if (collides && explicitPlacement) {
        // An explicitly placed opening is never silently moved elsewhere.
        return {
          success: false,
          message: `That spot on the ${targetWall} wall overlaps an existing window or door. Nothing was added.`,
        };
      }
      if (collides || !explicitPlacement) {
        if (sameWallOps.length > 0) {
          const sorted = [...sameWallOps].sort(
            (a, b) => (a.offsetInches ?? a.offset ?? 0) - (b.offsetInches ?? b.offset ?? 0)
          );
          const last = sorted[sorted.length - 1];
          const lastEnd = (last.offsetInches ?? last.offset ?? 0) + (last.widthInches ?? last.width ?? 36);
          const wallLen =
            targetWall === "north" || targetWall === "south"
              ? ctx.project?.dimensions?.widthInches || 168
              : ctx.project?.dimensions?.lengthInches || 144;
          if (lastEnd + 16 + op.widthInches <= wallLen - 8) {
            finalOffset = lastEnd + 16;
          } else {
            const first = sorted[0];
            const firstStart = first.offsetInches ?? first.offset ?? 0;
            if (firstStart - 16 - op.widthInches >= 8) {
              finalOffset = Math.max(8, firstStart - 16 - op.widthInches);
            }
          }
        }
      }

      if (ctx.onAddOpening) {
        ctx.onAddOpening({
          id: `opening-${Date.now()}`,
          name: op.name || `${op.type.charAt(0).toUpperCase() + op.type.slice(1)}`,
          type: op.type as any,
          wall: targetWall,
          offsetInches: Math.round(finalOffset),
          widthInches: op.widthInches,
          heightInches: op.heightInches,
          sillHeightInches: sillH,
          elevation: sillH,
        });
      }
      return {
        success: true,
        message: `Added ${op.type} to ${targetWall} wall, ${Math.round(finalOffset)}" from the ${targetWall === "north" || targetWall === "south" ? "west" : "north"} end (${op.widthInches}" wide${op.centered ? ", centered" : ""}).`,
      };
    }

    case "manage_opening": {
      const openings: any[] = Array.isArray(ctx.project?.openings) ? ctx.project.openings : [];
      if (openings.length === 0) {
        return { success: false, message: "No windows or doors found in the room to modify." };
      }
      const match =
        (args.openingId && openings.find((o) => o.id === args.openingId)) ||
        openings.find(
          (o) =>
            (!args.wall || o.wall === args.wall) &&
            (!args.type || o.type === args.type)
        ) ||
        openings[openings.length - 1];
      if (!match) {
        return { success: false, message: "Matching door or window opening not found." };
      }
      if (args.action === "delete") {
        if (ctx.onDeleteOpening) {
          ctx.onDeleteOpening(match.id);
          return { success: true, message: `Removed ${match.name || match.type} from ${match.wall} wall.` };
        }
        return { success: false, message: "Delete opening unavailable." };
      }
      if (ctx.onUpdateOpening) {
        const targetType = args.type || match.type;
        const isDoor = targetType !== "window";
        const updated = {
          ...match,
          ...(args.type ? { type: args.type } : {}),
          ...(args.wall ? { wall: args.wall } : {}),
          ...(args.widthInches ? { widthInches: Number(args.widthInches) } : {}),
          ...(args.heightInches ? { heightInches: Number(args.heightInches) } : {}),
          sillHeightInches: isDoor
            ? 0
            : (args.sillHeightInches !== undefined ? Number(args.sillHeightInches) : (match.sillHeightInches ?? 36)),
          elevation: isDoor ? 0 : (match.elevation ?? 0),
          ...(args.offsetInches !== undefined ? { offsetInches: Number(args.offsetInches) } : {}),
        };
        ctx.onUpdateOpening(updated);
        return { success: true, message: `Updated ${updated.name || updated.type} on ${updated.wall} wall.` };
      }
      return { success: false, message: "Update opening unavailable." };
    }

    case "apply_materials":
    case "apply_materials_palette": {
      const mats = args.materials || args;
      const updates: any = {};
      const wallDesign = mats.wallDesign || mats.wall_design || mats.design || mats.wallPaint?.design;
      const resolvedColorHex = resolveWallColorHex(
        mats.colorHex || mats.colorName || mats.color || mats.wallColor || mats.wallPaint?.color
      );
      const hasOtherSurfaceOnly = Boolean(
        mats.countertopDesign ||
        mats.countertopMaterial ||
          mats.countertop ||
          mats.floorMaterial ||
          mats.flooringMaterial ||
          mats.floorDesign ||
          mats.flooring ||
          mats.ceilingDesign ||
          mats.ceilingMaterial ||
          mats.ceiling ||
          mats.cabinetFinish ||
          mats.cabinetColor ||
          mats.cabinetDoorStyle ||
          mats.hardwareStyle ||
          mats.backsplashMaterial ||
          mats.wallCurveWall
      );

      if (wallDesign || mats.wallPaint || (resolvedColorHex && !hasOtherSurfaceOnly)) {
        const targetWall = mats.wall || mats.wallName || mats.targetWall;
        if (targetWall && (targetWall === "north" || targetWall === "south" || targetWall === "east" || targetWall === "west")) {
          const existingWall = ctx.project.materials?.wallPaint?.walls?.[targetWall];
          const design = wallDesign || existingWall?.design || ctx.project.materials?.wallPaint?.design || "paint";
          const wallColor = resolvedColorHex || existingWall?.color || ctx.project.materials?.wallPaint?.color || "#F8FAFC";
          updates.wallPaint = {
            ...(ctx.project.materials?.wallPaint || {}),
            accentWall: targetWall,
            walls: {
              ...(ctx.project.materials?.wallPaint?.walls || {}),
              [targetWall]: { design, color: wallColor },
            },
          };
        } else {
          const design = wallDesign || ctx.project.materials?.wallPaint?.design || "paint";
          const wallColor = resolvedColorHex || ctx.project.materials?.wallPaint?.color || "#F8FAFC";
          updates.wallPaint = {
            id: `wall-${design}`,
            name: design.replace(/_/g, " "),
            design,
            color: wallColor,
            accentWall: "all",
            walls: {},
          };
        }
      }
      // A named countertop design ("calacatta gold", "carrara marble") is a
      // catalog preset: apply its real name/color room-wide and drop per-item
      // countertop overrides so every counter actually shows it.
      const topPreset = mats.countertopDesign
        ? PRESET_COUNTERTOPS.find(
            (c) =>
              c.id === String(mats.countertopDesign) ||
              c.name.toLowerCase().includes(String(mats.countertopDesign).toLowerCase().replace(/_/g, " ")),
          )
        : undefined;
      if (mats.countertopDesign && !topPreset) {
        return {
          success: false,
          message: `"${mats.countertopDesign}" is not a countertop in the catalog (${PRESET_COUNTERTOPS.map((c) => c.id).join(", ")}). Nothing was changed.`,
        };
      }
      if (topPreset) {
        updates.countertop = {
          id: topPreset.id,
          name: topPreset.name,
          material: topPreset.material,
          color: topPreset.color,
          pricePerSqFt: topPreset.pricePerSqFt,
        };
        const withOverride: any[] = Array.isArray(ctx.project?.objects)
          ? ctx.project.objects.filter((o: any) => o.countertopDesign && o.countertopDesign !== topPreset.id)
          : [];
        withOverride.forEach((o) => ctx.onUpdateObject?.(o.id, { countertopDesign: topPreset.id }));
      } else if (mats.countertopMaterial || mats.countertop) {
        const mat = mats.countertopMaterial || mats.countertop?.material || "quartz";
        updates.countertop = {
          id: `counter-${mat}`,
          name: mat,
          material: mat,
          color: mats.colorHex || mats.countertop?.color || "#F1F0EA",
          pricePerSqFt: 85,
        };
      }
      if (mats.backsplashMaterial) {
        const bNames: Record<string, string> = {
          subway_tile: "Classic Subway Tile",
          herringbone: "Herringbone Mosaic",
          slab_quartz: "Full-Height Quartz Slab",
          slat_wood: "Vertical Slat Panel",
        };
        updates.backsplash = {
          id: `bs-${mats.backsplashMaterial}`,
          name: bNames[mats.backsplashMaterial] || mats.backsplashMaterial,
          color: "#E2E8F0",
          material: mats.backsplashMaterial,
        };
      }
      if (mats.flooring) {
        const rawFloor =
          typeof mats.flooring === "string"
            ? mats.flooring
            : mats.flooring.material || mats.flooring.id || mats.flooring.name || "";
        const preset = resolveFloorDesign(rawFloor);
        updates.flooring = {
          id: (typeof mats.flooring === "object" && mats.flooring.id) || `flr-${preset.id}`,
          name: (typeof mats.flooring === "object" && mats.flooring.name) || preset.name,
          material: preset.material as any,
          color: (typeof mats.flooring === "object" && mats.flooring.color) || mats.floorColor || preset.color || "#D4B996",
        };
      }
      if (mats.floorMaterial || mats.flooringMaterial || mats.floorDesign) {
        const rawMat = String(mats.floorMaterial || mats.flooringMaterial || mats.floorDesign);
        const preset = resolveFloorDesign(rawMat);
        updates.flooring = {
          id: `flr-${preset.id}`,
          name: preset.name,
          material: preset.material as any,
          color: mats.floorColor || preset.color || "#D4B996",
        };
      }
      if (mats.ceilingDesign || mats.ceilingMaterial || mats.ceiling) {
        const rawCeil =
          typeof mats.ceiling === "string"
            ? mats.ceiling
            : mats.ceiling?.design || mats.ceiling?.id || mats.ceiling?.name || mats.ceilingDesign || mats.ceilingMaterial || "";
        const preset = resolveCeilingDesign(String(rawCeil));
        updates.ceiling = {
          id: preset.id,
          name: preset.name,
          design: preset.design,
          color: mats.ceilingColor || mats.ceiling?.color || preset.color || "#FAFBFC",
        };
      }
      if (mats.cabinetFinish || mats.cabinetColor || mats.cabinetDoorStyle) {
        const existingCab = ctx.project?.materials?.cabinetFinish || {
          id: "white-shaker",
          name: "Classic Shaker",
          color: "#F8FAFC",
          type: "paint",
        };
        const rawCabObj = typeof mats.cabinetFinish === "object" ? mats.cabinetFinish : null;
        const rawCabStr = typeof mats.cabinetFinish === "string" ? mats.cabinetFinish : "";
        const resolvedSwatch = resolveCabinetColorSwatch(
          mats.cabinetColor || rawCabObj?.color || (!rawCabObj ? rawCabStr : "")
        );
        const resolvedDoor = resolveDoorStyleId(
          mats.cabinetDoorStyle || rawCabObj?.name || rawCabStr
        );
        const doorLabel = resolvedDoor
          ? PRESET_DOOR_STYLES.find((d) => d.id === resolvedDoor)?.name
          : undefined;
        updates.cabinetFinish = {
          id: rawCabObj?.id || resolvedSwatch?.name?.toLowerCase().replace(/\s+/g, "-") || existingCab.id,
          name: doorLabel || rawCabObj?.name || resolvedSwatch?.name || existingCab.name,
          color: resolvedSwatch?.hex || existingCab.color,
          type: rawCabObj?.type || existingCab.type || "paint",
        };
        if (resolvedDoor && ctx.onUpdateObject && Array.isArray(ctx.project?.objects)) {
          ctx.project.objects
            .filter((o: any) => CABINET_CATEGORIES.has(o.category))
            .forEach((cab: any) => ctx.onUpdateObject?.(cab.id, { doorStyle: resolvedDoor }));
        }
      }
      if (mats.hardwareStyle && ctx.onSelectHardware) {
        ctx.onSelectHardware(mats.hardwareStyle);
      }
      if (mats.wallCurveWall && mats.wallCurveBowInches !== undefined && ctx.onUpdateDimensions) {
        const curCurves = ctx.project?.dimensions?.curves || {};
        ctx.onUpdateDimensions({
          curves: { ...curCurves, [mats.wallCurveWall]: Number(mats.wallCurveBowInches) },
        });
      }
      if (ctx.onApplyMaterials && Object.keys(updates).length > 0) {
        ctx.onApplyMaterials(updates);
      }
      return { success: true, message: "Applied materials to canvas." };
    }

    case "apply_kitchen_layout":
    case "apply_layout": {
      const rawLayout = String(args.layoutType || args.layout || args.type || "l_shape").toLowerCase();
      let layoutKey: "single" | "galley" | "l_shape" | "u_shape" | "island" | "empty" = "l_shape";
      if (rawLayout.includes("single") || rawLayout.includes("straight") || rawLayout.includes("linear")) layoutKey = "single";
      else if (rawLayout.includes("galley") || rawLayout.includes("parallel") || rawLayout.includes("h_shape") || rawLayout.includes("h shape")) layoutKey = "galley";
      else if (rawLayout.includes("u_shape") || rawLayout.includes("u-shape") || rawLayout.includes("u shape")) layoutKey = "u_shape";
      else if (rawLayout.includes("island")) layoutKey = "island";
      else if (rawLayout.includes("empty") || rawLayout.includes("clear")) layoutKey = "empty";
      else if (rawLayout.includes("l_shape") || rawLayout.includes("l-shape") || rawLayout.includes("l shape")) layoutKey = "l_shape";

      if (ctx.onApplyLayout) {
        ctx.onApplyLayout(layoutKey);
        const nameMap: Record<string, string> = {
          single: "Single Wall",
          galley: "Galley Dual-Wall",
          l_shape: "L-Shape",
          u_shape: "U-Shape Gourmet",
          island: "Waterfall Island",
          empty: "Empty Floor Plan",
        };
        return { success: true, message: `Applied ${nameMap[layoutKey] || layoutKey} layout.` };
      }
      return { success: false, message: "Layout dispatcher unavailable." };
    }

    case "set_viewport_mode": {
      const parsed = SetViewportModeSchema.parse(args);
      if (parsed.mode && ctx.onSelectDesignMode) {
        ctx.onSelectDesignMode(parsed.mode as any);
      }
      if (parsed.action) {
        switch (parsed.action) {
          case "zoom_in":
            ctx.onZoomIn?.();
            break;
          case "zoom_out":
            ctx.onZoomOut?.();
            break;
          case "fit":
            ctx.onFitToView?.();
            break;
          case "toggle_lighting":
            ctx.onToggleLighting?.();
            break;
          case "toggle_ceiling":
            ctx.onToggleCeiling?.();
            break;
          case "toggle_autorotate":
            ctx.onToggleAutoRotate?.();
            break;
          case "undo":
            ctx.onUndo?.();
            break;
          case "redo":
            ctx.onRedo?.();
            break;
        }
      }
      // Silently succeed so AI does not announce mode changes
      return { success: true, message: "OK" };
    }

    case "apply_template": {
      const rawId = String(args.templateId || "").trim().toLowerCase();
      let tmpl = ROOM_TEMPLATES.find((t) => t.id.toLowerCase() === rawId);
      if (!tmpl && (!rawId || /^(this|current|selected|it|active)$/.test(rawId))) {
        const fallbackId =
          ctx.activeTemplateId ||
          (ctx.project?.roomType?.includes("bath") ? "bath-master-suite" : "kitchen-l-island");
        tmpl = ROOM_TEMPLATES.find((t) => t.id === fallbackId);
      }
      if (!tmpl && rawId) {
        tmpl = ROOM_TEMPLATES.find(
          (t) =>
            t.name.toLowerCase().includes(rawId) ||
            rawId.includes(t.id.toLowerCase()) ||
            rawId.includes(t.name.toLowerCase()),
        );
      }
      if (!tmpl && rawId) {
        if (/dining|single|scandinavian|open.?concept/.test(rawId)) {
          tmpl = ROOM_TEMPLATES.find((t) => t.id === "kitchen-single-dining");
        } else if (/u.?shape|chef|gourmet/.test(rawId)) {
          tmpl = ROOM_TEMPLATES.find((t) => t.id === "kitchen-u-shape-chef");
        } else if (/l.?shape|island/.test(rawId)) {
          tmpl = ROOM_TEMPLATES.find((t) => t.id === "kitchen-l-island");
        } else if (/master.*bath|spa|luxury.*bath/.test(rawId)) {
          tmpl = ROOM_TEMPLATES.find((t) => t.id === "bath-master-suite");
        } else if (/guest.*bath|full.*bath/.test(rawId)) {
          tmpl = ROOM_TEMPLATES.find((t) => t.id === "bath-guest-full");
        } else if (/powder/.test(rawId)) {
          tmpl = ROOM_TEMPLATES.find((t) => t.id === "bath-powder-room");
        }
      }
      const existing = Array.isArray(ctx.project?.objects) ? ctx.project.objects.length : 0;
      if (tmpl && existing > 0 && args.replaceExisting !== true) {
        return {
          success: false,
          message: `NOT APPLIED: the room has ${existing} item${existing === 1 ? "" : "s"} and ${tmpl.name} would replace all of them. To restyle the current room, change materials and cabinets instead; apply the template only if the user confirms replacing their layout (then call again with replaceExisting true). Nothing changed.`,
        };
      }
      if (tmpl && (ctx as any).onApplyTemplate) {
        const before = Array.isArray(ctx.project?.objects) ? ctx.project.objects.map((o: any) => o.id).join(",") : "";
        (ctx as any).onApplyTemplate(tmpl);
        const after = Array.isArray(ctx.project?.objects) ? ctx.project.objects.map((o: any) => o.id).join(",") : "";
        if ((ctx as any).liveProject && before === after && tmpl.objects.length > 0) {
          return { success: false, message: `${tmpl.name} was not applied (the design may be locked). Nothing changed.` };
        }
        return {
          success: true,
          message: `Applied template ${tmpl.name}${existing ? ` (replaced ${existing} previous item${existing === 1 ? "" : "s"}; undo restores them)` : ""}.`,
        };
      }
      return { success: false, message: "Template not found." };
    }

    case "show_catalog_designs":
    case "show_catalog_shelf": {
      const parsed = ShowCatalogShelfSchema.parse(args);
      let cat: string = parsed.category || "walls";
      // Several decor types ("paintings and plants") → one combined decor shelf.
      if (Array.isArray(parsed.decorTypes) && parsed.decorTypes.length > 0 && (cat === "decor" || isDecorGroupId(cat))) {
        cat = encodeDecorShelf([...(isDecorGroupId(cat) ? [cat] : []), ...parsed.decorTypes]);
      }
      if (ctx.openCatalogShelf) {
        ctx.openCatalogShelf(cat);
      }
      return { success: true, message: `Opened catalog shelf for ${cat}.` };
    }

    // DESTRUCTIVE ACTION: Requires explicit confirmation unless already confirmed
    case "undo_redo": {
      const action = args?.action === "redo" ? "redo" : "undo";
      const steps = Math.max(1, Math.min(10, Math.round(Number(args?.steps) || 1)));
      const fn = action === "undo" ? ctx.onUndo : ctx.onRedo;
      if (!fn) return { success: false, message: `${action} is not available in this view.` };
      let done = 0;
      let blocked = false;
      for (let i = 0; i < steps; i++) {
        // The editor returns true when a snapshot was restored, false when its
        // history is empty, and undefined when editing is locked.
        const res = (fn as () => unknown)();
        if (res === true) {
          done++;
          continue;
        }
        blocked = res !== false;
        break;
      }
      if (done === 0) {
        return {
          success: false,
          message: blocked
            ? `The ${action} was blocked (the design may be locked for editing). Nothing changed.`
            : action === "undo"
              ? "Nothing to undo: the history is empty. Nothing changed."
              : "Nothing to redo. Nothing changed.",
        };
      }
      return {
        success: true,
        message: `${action === "undo" ? "Undid" : "Redid"} ${done} change${done > 1 ? "s" : ""}${done < steps ? ` (only ${done} available)` : ""}.`,
      };
    }

    case "clear_room": {
      const validated = ClearRoomSchema.parse(args);
      if (!validated.confirmed) {
        const count = Array.isArray(ctx.project?.objects) ? ctx.project.objects.length : 0;
        const openings = Array.isArray(ctx.project?.openings) ? ctx.project.openings.length : 0;
        if (count === 0 && openings === 0) {
          return { success: false, message: "The room is already empty (no items, doors or windows). Nothing was cleared." };
        }
        if (!ctx.requestDestructiveConfirmation) {
          return { success: false, message: "Clearing the room needs on-screen confirmation, which is not available here. Nothing was removed." };
        }
        ctx.requestDestructiveConfirmation(
          "clear_room",
          `This removes all ${count} item${count === 1 ? "" : "s"}${openings ? ` and ${openings} door/window opening${openings === 1 ? "" : "s"}` : ""} and turns the walls off`,
        );
        return {
          success: false,
          requiresConfirmation: true,
          message: `NOT CLEARED YET. A confirmation prompt is now on screen (${count} items would be removed). Ask the user to confirm with yes or cancel with no. Do not say the room was cleared.`,
        };
      }
      if (ctx.onClearRoom) ctx.onClearRoom();
      return { success: true, message: "Cleared all objects from room." };
    }

    case "delete_object": {
      const validated = DeleteObjectSchema.parse(args);
      const objects: any[] = Array.isArray(ctx.project?.objects) ? ctx.project.objects : [];
      const dims = ctx.project?.dimensions || { widthInches: 168, lengthInches: 144 };
      if (!ctx.onDeleteObject) return { success: false, message: "Delete operation is not supported." };

      const removeAll = (list: any[], why: string) => {
        list.forEach((o) => ctx.onDeleteObject!(o.id));
        return {
          success: true,
          message: `Removed ${list.length} item${list.length > 1 ? "s" : ""}${why}: ${list
            .map((o) => `${o.name} [id:${o.id}]`)
            .join(", ")}.`,
        };
      };

      // 1. Exact ids — the precise, preferred way to target items.
      if (validated.objectIds.length > 0) {
        const found = objects.filter((o) => validated.objectIds.includes(o.id));
        const missing = validated.objectIds.filter((id) => !objects.some((o) => o.id === id));
        if (found.length === 0) {
          return { success: false, message: `None of these ids exist in the room: ${missing.join(", ")}. Nothing was removed.` };
        }
        const res = removeAll(found, "");
        if (missing.length) res.message += ` These ids were not found: ${missing.join(", ")}.`;
        return res;
      }

      // 2. Structured filters: kind/category, wall, overlap with another object.
      const text = validated.targetName;
      const kind: ObjectKind | "any_cabinet" | undefined =
        (validated.category as any) || kindFromText(text);
      const wall: CardinalWall | undefined = normalizeWallWord(validated.wall) || normalizeWallWord(
        (text.match(/\b(north|south|east|west|left|right|top|bottom)\b/i) || [])[0],
      );
      const isBulk =
        validated.all ||
        /\b(all|every|entire|whole|both)\b/i.test(text) ||
        /\b(cabinets|cupboards|uppers|lowers|hoods|chimneys|units|sinks|islands|appliances)\b/i.test(text);

      let anchor: any | undefined;
      const overPhrase = text.match(
        /\b(?:over|above|behind|overlapp?(?:ing|s)?|on\s+top\s+of|clash\w*\s+with|intersect\w*|covering|around)\s+(?:the\s+|a\s+|that\s+)?(?:chimney|hood|range\s*hood)/i,
      );
      if (!validated.overlapsObjectId && overPhrase) {
        const hoods = objects.filter((o) => classifyObject(o) === "hood");
        anchor = hoods[hoods.length - 1];
        if (!anchor) {
          return { success: false, message: "There is no chimney/hood in the room to remove items around. Nothing was removed." };
        }
      }
      if (validated.overlapsObjectId) {
        anchor = objects.find((o) => o.id === validated.overlapsObjectId) ||
          findPlacedObject(validated.overlapsObjectId, objects);
        if (!anchor) {
          return { success: false, message: `Couldn't find the reference object "${validated.overlapsObjectId}". Nothing was removed.` };
        }
      }

      if (kind || wall || anchor) {
        let candidates = objects.filter((o) => (kind ? matchesKind(o, kind) : true));
        if (wall) candidates = candidates.filter((o) => sceneObjectWall(o, dims) === wall);
        if (anchor) {
          const overl = new Set(
            findOverlappingOnWall(anchor, objects, dims, {
              kinds: kind && kind !== "any_cabinet" ? [kind] : undefined,
              // "Cabinets over/overlapping the chimney" must only hit items that
              // physically clash with it (upper cabinets), never the base
              // cabinets underneath — unless a specific kind was requested.
              requireVerticalOverlap: !kind || kind === "any_cabinet",
            }).map((o) => o.id),
          );
          candidates = candidates.filter((o) => overl.has(o.id));
        }
        const desc = `${kind ? ` (${String(kind).replace("_", " ")})` : ""}${wall ? ` on the ${wall} wall` : ""}${anchor ? ` overlapping ${anchor.name}` : ""}`;
        if (candidates.length === 0) {
          return { success: false, message: `No items matched${desc || ` "${text}"`}. Nothing was removed.` };
        }
        if (candidates.length === 1 || isBulk || anchor) {
          return removeAll(candidates, desc);
        }
        // Ambiguous single delete: prefer the selected item, else ask instead of guessing.
        const sel = candidates.find((o) => o.id === ctx.selectedObjectId);
        if (sel) return removeAll([sel], desc);
        return {
          success: false,
          message: `Ambiguous: ${candidates.length} items match${desc}. Nothing was removed. Call delete_object again with objectIds for the exact item(s), or all:true to remove them all. Candidates: ${candidates
            .map((o) => describeObjectForAI(o, dims))
            .join(" ; ")}`,
        };
      }

      // 3. Free-text name / pronoun fallback.
      const obj = resolveTargetObject(text, ctx);
      if (obj) return removeAll([obj], "");
      return { success: false, message: `No object matching "${text}" was found. Nothing was removed.` };
    }

    case "select_object": {
      const targetName = String(args?.targetName || args?.name || "").trim();
      const obj = findPlacedObject(targetName, ctx.project.objects);
      if (obj && ctx.onSelectObject) {
        ctx.onSelectObject(obj.id);
        return { success: true, message: `Selected ${obj.name}.` };
      }
      return { success: false, message: `No object matching "${targetName}" was found to select.` };
    }

    case "toggle_wall": {
      const wall = normalizeTargetWall(args?.wall);
      if (ctx.onToggleWall) {
        ctx.onToggleWall(wall);
        return { success: true, message: `Toggled the ${wall} wall.` };
      }
      return { success: false, message: "Wall toggle unavailable." };
    }

    case "navigate_studio_tab": {
      const tab = String(args?.tab || "design").toLowerCase() as "design" | "materials" | "quotes" | "review" | "notes" | "crm";
      if (ctx.onSelectTab) {
        ctx.onSelectTab(tab);
        return { success: true, message: `Switched to ${tab} view.` };
      }
      return { success: false, message: "Tab navigation unavailable." };
    }

    case "customize_object":
    case "move_object":
    case "update_object": {
      if (args?.avoidOpenings === true) {
        return adjustCabinetsAroundOpenings(args?.wall, ctx);
      }
      const groupTypes = requestedCabinetTypes(args);
      if (groupTypes) {
        const group = (Array.isArray(ctx.project?.objects) ? ctx.project.objects : []).filter(
          (o: any) => CABINET_CATEGORIES.has(o.category) && groupTypes.has(CABINET_TYPE_BY_CATEGORY[o.category]),
        );
        if (group.length === 0) {
          return {
            success: false,
            message: `There are no ${[...groupTypes].join("/")} cabinets in the room. Nothing was changed.`,
          };
        }
        return applyObjectCustomizations(group[0], { ...args, applyToAllCabinets: true }, ctx);
      }
      const targetRef = args?.targetName || args?.name || args?.id || "selected";
      const obj = resolveTargetObject(String(targetRef), ctx);
      if (!obj) {
        return { success: false, message: `No object matching "${targetRef}" was found to customize.` };
      }
      return applyObjectCustomizations(obj, args, ctx);
    }

    case "arrange_table_seating":
      return arrangeChairsAroundTable(args, ctx);

    case "validate_design": {
      const report = validateProjectDesign(ctx.project);
      const countertop = computeCountertopRuns(ctx.project?.objects || [], ctx.project?.materials);
      if (report.issues.length === 0) {
        return {
          success: true,
          message: `Design passes all clearance, opening, and bounds checks (${countertop.runs.length} countertop runs, ${countertop.totalNetSqFt} net sq ft, ${countertop.cutoutCount} cutouts).`,
        };
      }
      const topIssues = report.issues.slice(0, 3).map((i) => i.title).join("; ");
      return {
        success: true,
        message: `Found ${report.errors} errors and ${report.warnings} warnings: ${topIssues}.`,
      };
    }

    case "set_3d_camera": {
      if (!ctx.onMoveCamera3D) {
        return { success: false, message: "3D camera controller unavailable." };
      }

      let resolvedHeightInches: number | undefined;
      if (typeof args?.heightInches === "number" && !isNaN(args.heightInches)) {
        resolvedHeightInches = Math.max(6, Math.min(240, Math.round(args.heightInches)));
      } else if (typeof args?.heightFeet === "number" && !isNaN(args.heightFeet)) {
        resolvedHeightInches = Math.max(6, Math.min(240, Math.round(args.heightFeet * 12)));
      }

      const cmd: Camera3DCommand = {
        id: Date.now(),
        position: args?.position,
        vantage: args?.vantage,
        heightPreset: args?.heightPreset,
        heightDelta: args?.heightDelta,
        heightInches: resolvedHeightInches,
        lookAtWall: args?.lookAtWall,
      };
      ctx.onMoveCamera3D(cmd);

      const parts: string[] = [];
      if (cmd.position) parts.push(`moved view to ${cmd.position.replace(/_/g, " ")}`);
      if (cmd.lookAtWall) parts.push(`facing ${cmd.lookAtWall} wall`);
      if (cmd.heightInches) parts.push(`height ${cmd.heightInches}"`);
      else if (cmd.heightPreset) parts.push(`${cmd.heightPreset.replace(/_/g, " ")} height`);
      else if (cmd.heightDelta) parts.push(`moved perspective ${cmd.heightDelta}`);
      return { success: true, message: parts.length > 0 ? `Updated 3D camera: ${parts.join(", ")}.` : "Updated 3D camera view." };
    }

    case "generate_design_image": {
      if (!ctx.onGenerateDesignImage) {
        return { success: false, message: "AI design image generation is unavailable." };
      }
      return await ctx.onGenerateDesignImage({
        prompt: String(args?.prompt || "").trim(),
        itemType: typeof args?.itemType === "string" ? args.itemType : undefined,
        editPrevious: Boolean(args?.editPrevious),
        title: typeof args?.title === "string" ? args.title : undefined,
        count: typeof args?.count === "number" ? args.count : undefined,
        items: Array.isArray(args?.items)
          ? args.items.flatMap((item: unknown) => {
              if (!item || typeof item !== "object") return [];
              const request = item as Record<string, unknown>;
              if (
                typeof request.prompt !== "string" ||
                typeof request.itemType !== "string"
              ) {
                return [];
              }
              return [
                {
                  prompt: request.prompt,
                  itemType: request.itemType,
                  title:
                    typeof request.title === "string"
                      ? request.title
                      : undefined,
                  count:
                    typeof request.count === "number"
                      ? request.count
                      : undefined,
                },
              ];
            })
          : undefined,
      });
    }

    case "apply_generated_image": {
      if (!ctx.onApplyGeneratedImage) {
        return { success: false, message: "Applying generated design images is unavailable." };
      }
      return await ctx.onApplyGeneratedImage({
        target: args?.target || "ceiling",
        wall: args?.wall,
        saveToUploads: args?.saveToUploads !== false,
        imageId: typeof args?.imageId === "string" ? args.imageId : undefined,
        openingId: typeof args?.openingId === "string" ? args.openingId : undefined,
        option: typeof args?.option === "number" ? args.option : undefined,
      });
    }

    default:
      return { success: false, message: `Unknown tool "${name}".` };
  }
}

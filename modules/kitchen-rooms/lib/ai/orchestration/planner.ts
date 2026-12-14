/**
 * Multi-Step Command Planner
 *
 * Parses a compound voice command into an ordered list of tool call steps,
 * resolves dependencies, and executes them in sequence via the execution engine.
 *
 * Example:
 *   "Create a room 10 by 12, add a refrigerator to the north wall, and show flooring"
 *   → [create_or_resize_room, add_catalog_object, show_catalog_shelf]
 */

import { executeToolCall, type ExecutionEngineOptions, type EngineResult } from "../execution/engine";
import { traceCommand } from "../tracing/logger";

export interface PlannedStep {
  tool: string;
  args: Record<string, unknown>;
  description: string;
  dependsOnStep?: number; // index of step this depends on
}

export interface PlanExecutionResult {
  steps: Array<PlannedStep & { result: EngineResult }>;
  allSucceeded: boolean;
  summary: string;
}

// ---------------------------------------------------------------------------
// Compound command patterns — ordered from most-specific to least-specific
// ---------------------------------------------------------------------------

interface CompoundPattern {
  /** Regex segments that identify individual operations in a compound command */
  pattern: RegExp;
  /** Tool to call */
  tool: string;
  /** Extract args from the matched text */
  extractArgs: (match: RegExpMatchArray, fullText: string) => Record<string, unknown>;
  /** Human-readable step description */
  describe: (args: Record<string, unknown>) => string;
}

const COMPOUND_PATTERNS: CompoundPattern[] = [
  // ── Room resizing ──────────────────────────────────────────────────────
  {
    pattern: /(?:make|create|set|resize).*?room.*?(\d+(?:\.\d+)?)\s*(?:by|x|×)\s*(\d+(?:\.\d+)?)/i,
    tool: "create_or_resize_room",
    extractArgs: (m) => ({
      widthFeet: parseFloat(m[1]),
      lengthFeet: parseFloat(m[2]),
      encloseAllWalls: true,
    }),
    describe: (a) => `Create/resize room to ${a.widthFeet}′ × ${a.lengthFeet}′`,
  },
  {
    pattern: /(?:set|change|make).*?(?:width|wide)\s+(?:to\s+)?(\d+(?:\.\d+)?)/i,
    tool: "create_or_resize_room",
    extractArgs: (m) => ({ widthFeet: parseFloat(m[1]) }),
    describe: (a) => `Set room width to ${a.widthFeet}′`,
  },
  {
    pattern: /(?:set|change|make).*?(?:length|depth|long)\s+(?:to\s+)?(\d+(?:\.\d+)?)/i,
    tool: "create_or_resize_room",
    extractArgs: (m) => ({ lengthFeet: parseFloat(m[1]) }),
    describe: (a) => `Set room length to ${a.lengthFeet}′`,
  },

  // ── Wall enclosure ─────────────────────────────────────────────────────
  {
    pattern: /(?:(?:add|build)\s+(?:all\s+)?(?:4|four|perimeter|boundary)\s+walls?|enclose\s+(?:the\s+)?(?:room|all\s+walls))/i,
    tool: "create_or_resize_room",
    extractArgs: () => ({ encloseAllWalls: true }),
    describe: () => "Enclose all walls",
  },

  // ── Show catalog shelf ─────────────────────────────────────────────────
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(kitchen\s+(?:designs?|templates?|rooms?))/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "kitchen_templates" }),
    describe: () => "Show kitchen room templates",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(bath(?:room)?\s+(?:designs?|templates?|rooms?))/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "bathroom_templates" }),
    describe: () => "Show bathroom room templates",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(room\s+(?:designs?|templates?|presets?)|(?:full\s+)?templates?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "templates" }),
    describe: () => "Show room design templates",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(floor(?:ing)?|floor designs?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "flooring" }),
    describe: () => "Show flooring catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(ceiling(?:\s+designs?)?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "ceiling" }),
    describe: () => "Show ceiling catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(wall\s+(?:designs?|textures?|finishes?))/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "wall_designs" }),
    describe: () => "Show architectural wall designs",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(wall\s+colors?|paint\s+colors?|wall\s+paints?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "wall_colors" }),
    describe: () => "Show wall paint colors",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(?:dining\s+)?(chairs?|stools?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "chairs" }),
    describe: () => "Show chairs & stools catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(?:dining\s+)?(dining\s+sets?|table\s+sets?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "dining_sets" }),
    describe: () => "Show dining sets catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(?:dining\s+)?(tables?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "tables" }),
    describe: () => "Show dining tables catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(wall(?:\s+options?)?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "walls" }),
    describe: () => "Show wall catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(appliances?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "appliances" }),
    describe: () => "Show appliances catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(?:kitchen\s+)?(layouts?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "layouts" }),
    describe: () => "Show layouts catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(bathroom(?:\s+options?)?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "bathroom" }),
    describe: () => "Show bathroom catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(cabinets?|base\s+cabinets?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "base_cabinets" }),
    describe: () => "Show base cabinets catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(upper\s+cabinets?|wall\s+cabinets?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "wall_cabinets" }),
    describe: () => "Show wall cabinets catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(sinks?)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "sinks" }),
    describe: () => "Show sinks catalog",
  },
  {
    pattern: /show\s+(?:me\s+)?(?:the\s+)?(?:available\s+)?(chimneys?|hood)/i,
    tool: "show_catalog_shelf",
    extractArgs: () => ({ category: "chimneys" }),
    describe: () => "Show chimneys catalog",
  },

  // ── Apply layout ───────────────────────────────────────────────────────
  {
    pattern: /(?:apply|use|set|switch\s+to)\s+(?:an?\s+)?(l\s*(?:shape|shaped?)|l-shape)/i,
    tool: "apply_kitchen_layout",
    extractArgs: () => ({ layoutType: "l_shape" }),
    describe: () => "Apply L-Shape layout",
  },
  {
    pattern: /(?:apply|use|set|switch\s+to)\s+(?:an?\s+)?(u\s*(?:shape|shaped?)|u-shape)/i,
    tool: "apply_kitchen_layout",
    extractArgs: () => ({ layoutType: "u_shape" }),
    describe: () => "Apply U-Shape layout",
  },
  {
    pattern: /(?:apply|use|set|switch\s+to)\s+(?:an?\s+)?(galley|parallel|h\s*shape)/i,
    tool: "apply_kitchen_layout",
    extractArgs: () => ({ layoutType: "galley" }),
    describe: () => "Apply Galley layout",
  },
  {
    pattern: /(?:apply|use|set|switch\s+to)\s+(?:an?\s+)?(island)/i,
    tool: "apply_kitchen_layout",
    extractArgs: () => ({ layoutType: "island" }),
    describe: () => "Apply Island layout",
  },
  {
    pattern: /(?:apply|use|set|switch\s+to)\s+(?:an?\s+)?(single\s+wall)/i,
    tool: "apply_kitchen_layout",
    extractArgs: () => ({ layoutType: "single" }),
    describe: () => "Apply Single Wall layout",
  },

  // ── Add specific appliances (must come before generic cabinet) ─────────
  {
    pattern: /(?:add|place|put|i want(?:\s+that)?(?:\s+to)?(?:\s+(?:place|put|add))?)\s+(?:a\s+)?(?:french\s+door\s+)?(fridge|refrigerator)(?:\s+(?:to|on|in)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "appliance-fridge-36", wall: normalizeWall(m[2]) }),
    describe: (a) => `Add refrigerator to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:pro\s+)?(?:gas\s+)?(?:range|stove|oven)(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "appliance-range-30", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add range to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:built-?in\s+)?dishwasher(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "appliance-dishwasher-24", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add dishwasher to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:over-?range\s+)?microwave(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "appliance-microwave-30", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add microwave to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:chimney\s+)?(?:range\s+)?hood(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "appliance-hood-36", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add range hood to ${a.wall ?? "north"} wall`,
  },

  // ── Add bathroom fixtures ──────────────────────────────────────────────
  {
    pattern: /add\s+(?:a\s+)?toilet(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "bath-toilet-elongated", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add toilet to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:freestanding\s+)?tub(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "bath-tub-freestanding", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add bathtub to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:glass\s+)?shower(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "bath-shower-glass-48", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add shower to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:double\s+)?(?:sink\s+)?vanity(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({ catalogId: "vanity-double-60", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add vanity to ${a.wall ?? "north"} wall`,
  },

  // ── Add door / window (compound: "cabinets and a door as well as a window")
  {
    pattern: /^(?:(?:add|place|put)\s+)?(?:a\s+)?(?<!cabinet\s)doors?\b(?:\s+(?:to|on|in)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_wall_opening",
    extractArgs: (m) => ({ type: "door", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add a door to the ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /^(?:(?:add|place|put)\s+)?(?:a\s+)?windows?\b(?:\s+(?:to|on|in)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_wall_opening",
    extractArgs: (m) => ({ type: "window", wall: normalizeWall(m[1]) }),
    describe: (a) => `Add a window to the ${a.wall ?? "north"} wall`,
  },

  // ── Add generic cabinet ────────────────────────────────────────────────
  {
    pattern: /add\s+(?:a\s+)?(?:(\d+)(?:"|inch|in)?\s+)?(?:upper|wall)\s+cabinet(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({
      catalogId: `wall-standard-${normSize(m[1], "36")}`,
      wall: normalizeWall(m[2]),
      itemType: "wall_cabinet",
    }),
    describe: (a) => `Add upper cabinet to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:(\d+)(?:"|inch|in)?\s+)?base\s+cabinet(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({
      catalogId: `base-standard-${normSize(m[1], "36")}`,
      wall: normalizeWall(m[2]),
      itemType: "base_cabinet",
    }),
    describe: (a) => `Add base cabinet to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /add\s+(?:a\s+)?(?:(\d+)(?:"|inch|in)?\s+)?pantry(?:\s+(?:to|on)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({
      catalogId: `tall-pantry-${normSize(m[1], "30")}`,
      wall: normalizeWall(m[2]),
      itemType: "cabinet",
    }),
    describe: (a) => `Add pantry cabinet to ${a.wall ?? "north"} wall`,
  },
  {
    pattern: /^(?:(?:add|place|put)\s+)?(?:(\d+)\s+)?(?:the\s+)?cabinets?\b(?:\s+(?:to|on|in)\s+(?:the\s+)?(north|south|east|west|left|right))?/i,
    tool: "add_catalog_object",
    extractArgs: (m) => ({
      catalogId: "base-standard-36",
      wall: normalizeWall(m[2]),
      fillWall: !m[1],
      itemType: "base_cabinet",
    }),
    describe: (a) => `Add cabinets to ${a.wall ?? "north"} wall`,
  },

  // ── Viewport mode ──────────────────────────────────────────────────────
  {
    pattern: /(?:switch|go|change)\s+to\s+(?:3d|three\s*d|3-?d)(?:\s+view)?/i,
    tool: "set_viewport_mode",
    extractArgs: () => ({ mode: "3d" }),
    describe: () => "Switch to 3D view",
  },
  {
    pattern: /(?:switch|go|change)\s+to\s+(?:2d|two\s*d|2-?d|floor\s*plan)(?:\s+view)?/i,
    tool: "set_viewport_mode",
    extractArgs: () => ({ mode: "2d" }),
    describe: () => "Switch to 2D view",
  },
  {
    pattern: /(?:zoom|zoom\s*in)/i,
    tool: "set_viewport_mode",
    extractArgs: () => ({ action: "zoom_in" }),
    describe: () => "Zoom in",
  },
  {
    pattern: /zoom\s*out/i,
    tool: "set_viewport_mode",
    extractArgs: () => ({ action: "zoom_out" }),
    describe: () => "Zoom out",
  },
  {
    pattern: /\b(?:redo)\b/i,
    tool: "undo_redo",
    extractArgs: () => ({ action: "redo" }),
    describe: () => "Redo last undone action",
  },
  {
    pattern: /\b(?:undo|revert\s+(?:the\s+)?last)\b/i,
    tool: "undo_redo",
    extractArgs: () => ({ action: "undo" }),
    describe: () => "Undo last action",
  },

  // ── Clear room ─────────────────────────────────────────────────────────
  {
    pattern: /(?:clear|reset|empty)\s+(?:the\s+)?(?:room|canvas|floor plan)/i,
    tool: "clear_room",
    extractArgs: () => ({ confirmed: false }),
    describe: () => "Clear room (requires confirmation)",
  },
];

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

function normalizeWall(raw?: string): string {
  if (!raw) return "north";
  const r = raw.toLowerCase();
  if (r === "left") return "west";
  if (r === "right") return "east";
  if (r === "top" || r === "front") return "north";
  if (r === "bottom" || r === "back") return "south";
  return r;
}

function normSize(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const n = parseInt(raw, 10);
  if ([12, 18, 24, 30, 36, 60, 72].includes(n)) return String(n);
  return fallback;
}

// Conjunctions that split compound commands
const SPLIT_PATTERN =
  /\b(?:and\s+(?:also\s+)?|as well as|then\s+(?:also\s+)?|also\s+|after\s+that\s+|next\s+|,\s+(?:and\s+)?)\b/i;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Determine if a command is compound (contains multiple operations).
 */
export function isCompoundCommand(text: string): boolean {
  if (!SPLIT_PATTERN.test(text)) return false;
  const segments = text.split(SPLIT_PATTERN).filter((s) => s.trim().length > 3);
  return segments.length >= 2;
}

/**
 * Parse natural-language 3D camera movement, corner/side framing, or perspective height commands.
 * Returns null if the phrase is not clearly a 3D camera command.
 */
export function parseCamera3DArgs(text: string): Record<string, unknown> | null {
  const t = (text || "").toLowerCase().trim();
  if (!t) return null;

  // Reject clear cabinet/object/room resize commands so we never steal them
  if (/\b(cabinet|fridge|refrigerator|stove|range|dishwasher|sink|toilet|tub|shower|vanity|pantry|island|flooring|ceiling\s+design|wall\s+design|width|length|dimensions?)\b/i.test(t) &&
      !/\b(camera|perspective|eye\s*level|bird'?s?\s*eye|corner|inside\s+the\s+room|center\s+of\s+the\s+room|middle\s+of\s+the\s+room)\b/i.test(t)) {
    return null;
  }

  const args: Record<string, unknown> = {};

  // 1. Corners (NE, NW, SE, SW, or generic corner / next corner)
  const hasNorth = /\b(north|front|top)\b/i.test(t);
  const hasSouth = /\b(south|back|bottom)\b/i.test(t);
  const hasEast = /\b(east|right)\b/i.test(t);
  const hasWest = /\b(west|left)\b/i.test(t);

  if (/\b(?:next|another|other|rotate)\s+corner\b/i.test(t)) {
    args.position = "next_corner";
  } else if (t.includes("corner")) {
    if (hasNorth && hasEast) args.position = "north_east";
    else if (hasNorth && hasWest) args.position = "north_west";
    else if (hasSouth && hasEast) args.position = "south_east";
    else if (hasSouth && hasWest) args.position = "south_west";
    else args.position = "south_east";
  } else if (/\b(center|middle)\b/i.test(t) && /\b(room|inside|move|stand|go|walk|camera|view|me)\b/i.test(t)) {
    args.position = "center";
    args.vantage = "inside";
  } else if (/\b(go|step|walk|stand|move|put\s+me)\s+inside\b|\binside\s+(?:the\s+)?room\b|\bfirst\s+person\b/i.test(t)) {
    args.position = "inside";
    args.vantage = "inside";
  } else if (/\b(go|step|move)\s+outside\b|\boutside\s+(?:the\s+)?room\b|\bexterior\s+view\b/i.test(t)) {
    args.position = "outside";
    args.vantage = "outside";
  } else if (/\b(top\s*-?down|overhead|from\s+above|plan\s+camera)\b/i.test(t)) {
    args.position = "top_down";
  } else if (/\b(side|wall|from\s+(?:the\s+)?(?:north|south|east|west|left|right|front|back))\b/i.test(t) &&
             /\b(view|look|move|camera|go|show|face|see|side)\b/i.test(t)) {
    if (hasNorth) args.position = "north";
    else if (hasSouth) args.position = "south";
    else if (hasEast) args.position = "east";
    else if (hasWest) args.position = "west";
  }

  // Explicit vantage override ("inside corner" vs "from outside")
  if (/\binside\b/i.test(t) && !args.vantage) args.vantage = "inside";
  else if (/\boutside|cutaway\b/i.test(t) && !args.vantage) args.vantage = "outside";

  // 2. Facing direction when moving around inside
  const faceMatch = t.match(/\b(?:face|facing|look\s+(?:at|toward|towards))\s+(?:the\s+)?(north|south|east|west|left|right|front|back)\b/i);
  if (faceMatch) {
    args.lookAtWall = normalizeWall(faceMatch[1]);
  }

  // 3. Perspective Height (exact inches/feet, presets, or delta)
  const ftHeightMatch = t.match(/\b(?:height|camera|perspective|elevation|eye|level|at|to)\s+(?:is\s+|of\s+|to\s+)?(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')\b/i);
  const inHeightMatch = t.match(/\b(?:height|camera|perspective|elevation|eye|level|at|to)\s+(?:is\s+|of\s+|to\s+)?(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")\b/i);

  if (ftHeightMatch) {
    args.heightFeet = parseFloat(ftHeightMatch[1]);
  } else if (inHeightMatch) {
    args.heightInches = parseFloat(inHeightMatch[1]);
  } else if (/\bbird'?s?\s*eye\b/i.test(t)) {
    args.heightPreset = "bird_eye";
  } else if (/\beye\s*level\b|\bstanding\s+height\b/i.test(t)) {
    args.heightPreset = "eye_level";
  } else if (/\bcounter\s*(?:top)?\s*(?:height|level)\b/i.test(t)) {
    args.heightPreset = "counter";
  } else if (/\bfloor\s*(?:height|level)\b/i.test(t)) {
    args.heightPreset = "floor";
  } else if (/\bceiling\s*(?:height|level)\b/i.test(t)) {
    args.heightPreset = "ceiling";
  } else if (/\b(raise|higher|move\s+up|camera\s+up|look\s+higher|increase.*?(?:height|perspective)|perspective\s+up)\b/i.test(t)) {
    args.heightDelta = "higher";
  } else if (/\b(lower|down|move\s+down|camera\s+down|look\s+lower|decrease.*?(?:height|perspective)|perspective\s+down)\b/i.test(t)) {
    args.heightDelta = "lower";
  }

  return Object.keys(args).length > 0 ? args : null;
}

/**
 * Parse a command (simple or compound) into an ordered list of planned steps.
 * Returns an empty array if no patterns match (command should go to AI).
 */
export function parsePlan(text: string): PlannedStep[] {
  const steps: PlannedStep[] = [];
  const segments = isCompoundCommand(text)
    ? text.split(SPLIT_PATTERN).map((s) => s.trim()).filter(Boolean)
    : [text.trim()];

  for (const seg of segments) {
    let matched = false;
    for (const cp of COMPOUND_PATTERNS) {
      const match = seg.match(cp.pattern);
      if (match) {
        const args = cp.extractArgs(match, text);
        steps.push({ tool: cp.tool, args, description: cp.describe(args) });
        matched = true;
        break; // only first matching pattern per segment
      }
    }
    if (!matched) {
      const camArgs = parseCamera3DArgs(seg);
      if (camArgs) {
        steps.push({
          tool: "set_3d_camera",
          args: camArgs,
          description: `Adjust 3D camera (${String(camArgs.position || camArgs.heightPreset || camArgs.heightDelta || camArgs.heightFeet || "custom")})`,
        });
      }
    }
  }

  // Dependency resolution: create_or_resize_room must come before add_catalog_object
  const resizeIdx = steps.findIndex((s) => s.tool === "create_or_resize_room");
  const addIdx = steps.findIndex((s) => s.tool === "add_catalog_object");
  if (resizeIdx !== -1 && addIdx !== -1 && addIdx < resizeIdx) {
    // Swap so resize happens first
    [steps[resizeIdx], steps[addIdx]] = [steps[addIdx], steps[resizeIdx]];
  }

  return steps;
}

/**
 * Execute all steps in a plan sequentially using the execution engine.
 * Stops on first destructive confirmation request.
 */
export async function executePlan(
  plan: PlannedStep[],
  options: ExecutionEngineOptions
): Promise<PlanExecutionResult> {
  const results: Array<PlannedStep & { result: EngineResult }> = [];
  let allSucceeded = true;

  for (const step of plan) {
    traceCommand({
      tool: step.tool,
      rawArgs: step.args,
      intent: step.description,
      timestamp: Date.now(),
    });

    const result = await executeToolCall(step.tool, step.args, options);
    results.push({ ...step, result });

    if (result.requiresConfirmation) {
      allSucceeded = false;
      break; // Pause for user confirmation
    }
    if (!result.success && !result.skipped) {
      allSucceeded = false;
      // Continue remaining steps (partial execution)
    }
  }

  const doneCount = results.filter((r) => r.result.success && !r.result.skipped).length;
  const totalCount = plan.length;
  const summary =
    doneCount === totalCount
      ? `Completed all ${totalCount} step${totalCount > 1 ? "s" : ""}.`
      : `Completed ${doneCount} of ${totalCount} steps.`;

  return { steps: results, allSucceeded, summary };
}


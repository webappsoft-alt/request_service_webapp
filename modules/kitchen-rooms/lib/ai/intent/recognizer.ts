/**
 * Intent Recognition & Context-Aware Follow-Up Resolver
 *
 * Resolves:
 *   1. Pending multi-turn operations (e.g. "Which wall?" → "North")
 *   2. Context-aware object follow-ups ("make it 30 inches", "move it to south wall", "delete it")
 *   3. Shelf selection follow-ups ("choose option 2", "apply the third one")
 *   4. Studio navigation commands ("go to quotes", "open materials tab")
 *   5. Multi-step compound commands (delegated to planner.ts)
 */

import { type AgentContextManager } from "../context/agent-context";
import { decorGroupsInText } from "../../catalog/decor-groups";
import { isCompoundCommand, parseCamera3DArgs, parsePlan, type PlannedStep } from "../orchestration/planner";
import {
  findExplicitWallInText,
  isChairArrangementRequest,
  isMoveWindowSideWallArtRequest,
  isStandaloneTableRequest,
  isWindowSideWallArtRequest,
  resolveCatalogItem,
  resolveWallColorHex,
} from "../action-registry";
import {
  PRESET_CEILING_DESIGNS,
  PRESET_FLOOR_DESIGNS,
} from "@/modules/kitchen-rooms/types/catalog";

export interface ResolvedIntent {
  type: "tool_plan" | "fallback_ai";
  steps: PlannedStep[];
  reason: string;
}

const DIRECTION_MAP: Record<string, "north" | "south" | "east" | "west"> = {
  north: "north",
  south: "south",
  east: "east",
  west: "west",
  top: "north",
  front: "north",
  bottom: "south",
  back: "south",
  left: "west",
  right: "east",
};

function extractDirection(text: string): "north" | "south" | "east" | "west" | null {
  const m = text.toLowerCase().match(/\b(north|south|east|west|left|right|top|bottom|front|back)\b/);
  return m ? DIRECTION_MAP[m[1]] ?? null : null;
}

function extractOrdinalIndex(text: string): number | null {
  const clean = text.toLowerCase().trim();
  const wordMap: Record<string, number> = {
    first: 0,
    "1st": 0,
    second: 1,
    "2nd": 1,
    third: 2,
    "3rd": 2,
    fourth: 3,
    "4th": 3,
    fifth: 4,
    "5th": 4,
    sixth: 5,
    "6th": 5,
    seventh: 6,
    "7th": 6,
    eighth: 7,
    "8th": 7,
  };
  for (const [k, idx] of Object.entries(wordMap)) {
    if (new RegExp(`\\b${k}\\b`).test(clean)) return idx;
  }
  const numMatch = clean.match(/\b(?:option|number|no\.?|card|#)\s*(\d+)\b/);
  if (numMatch) {
    const n = parseInt(numMatch[1], 10);
    if (n >= 1 && n <= 12) return n - 1;
  }
  return null;
}

/**
 * Recognize intent from normalized transcript + context + active workspace state.
 */
export function recognizeIntent(
  normalizedText: string,
  ctxManager: AgentContextManager,
  placedObjects: Array<{ id: string; name: string; category?: string }>,
  activeShelf?: string | null
): ResolvedIntent {
  const text = normalizedText.trim();
  const lower = text.toLowerCase();
  const ctx = ctxManager.getContext();

  // ── 1. Resolve Pending Operation if waiting for missing fields ─────────
  if (ctx.pendingOperation) {
    const { tool, partialArgs, missingFields } = ctx.pendingOperation;

    // Direction reply (e.g. "north", "on the south wall", "left")
    if (missingFields.includes("wall")) {
      const dir = extractDirection(lower);
      if (dir) {
        ctxManager.clearPendingOperation();
        return {
          type: "tool_plan",
          steps: [
            {
              tool,
              args: { ...partialArgs, wall: dir },
              description: `Complete ${tool} on ${dir} wall`,
            },
          ],
          reason: "resolved_pending_wall",
        };
      }
    }
  }

  if (isChairArrangementRequest(lower)) {
    const tables = placedObjects.filter(
      (object) =>
        object.category === "table" ||
        /\btable\b/i.test(object.name),
    );
    const tableStyle = lower.match(/\b(round|oval|bistro|farmhouse|glass)\b/)?.[1];
    const matchingTable =
      tables.length === 1
        ? tables[0]
        : tableStyle
          ? tables.find((object) =>
              object.name.toLowerCase().includes(tableStyle),
            )
          : undefined;
    const chairText = lower
      .replace(
        /\b(?:tables?|chairs?|seats?|around|surround(?:ing)?|each|side|both|sides|all|add|place|put|arrange|set|move|position|please|the|a|an|in|on|to|with|for)\b/g,
        " ",
      )
      .trim();
    const chair = chairText ? resolveCatalogItem(chairText) : undefined;
    const quantityText = lower.match(
      /\b(1|2|3|4|5|6|7|8|9|10|11|12|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:chairs?|seats?)\b/,
    )?.[1];
    const quantityWords: Record<string, number> = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
    };
    return {
      type: "tool_plan",
      steps: [
        {
          tool: "arrange_table_seating",
          args: {
            ...(matchingTable ? { tableTarget: matchingTable.id } : {}),
            ...(chair?.subcategory === "chair"
              ? { chairCatalogId: chair.id }
              : {}),
            ...(quantityText
              ? { quantity: Number(quantityText) || quantityWords[quantityText] }
              : {}),
          },
          description: matchingTable
            ? `Arrange catalog chairs around ${matchingTable.name}`
            : "Arrange catalog chairs around the requested table",
        },
      ],
      reason: "arrange_chairs_around_table",
    };
  }

  if (isWindowSideWallArtRequest(lower)) {
    const explicitWall =
      lower.match(/\b(north|south|east|west)\s+(?:wall|side)\b/)?.[1] as
        | "north"
        | "south"
        | "east"
        | "west"
        | undefined;
    const windowSide = /\bright(?:\s+side)?\b/.test(lower)
      ? "after"
      : /\bleft(?:\s+side)?\b/.test(lower)
        ? "before"
        : undefined;
    if (isMoveWindowSideWallArtRequest(lower)) {
      const artObjects = placedObjects.filter((object) =>
        /\b(paintings?|pictures?|wall\s+art|framed\s+art|artwork|canvases?|art)\b/i.test(
          object.name,
        ),
      );
      if (artObjects.length === 1) {
        return {
          type: "tool_plan",
          steps: [
            {
              tool: "move_object",
              args: {
                targetName: artObjects[0].id,
                besideWindow: true,
                ...(explicitWall ? { wall: explicitWall } : {}),
                ...(windowSide ? { windowSide } : {}),
              },
              description: `Move ${artObjects[0].name} beside the window without changing its height`,
            },
          ],
          reason: "move_wall_art_beside_window",
        };
      }
      return {
        type: "fallback_ai",
        steps: [],
        reason:
          artObjects.length === 0
            ? "no_existing_wall_art_to_move"
            : "ambiguous_wall_art_to_move",
      };
    }

    if (/\b(add|place|put|hang|install)\b/.test(lower)) {
      const catalogId = /\bbauhaus|geometric\b/.test(lower)
        ? "decor-wall-art-bauhaus"
        : /\b(landscape|botanical|nature)\b/.test(lower)
          ? "decor-wall-art-landscape"
          : "decor-wall-art-abstract";
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "add_catalog_object",
            args: {
              catalogId,
              besideWindow: true,
              ...(explicitWall ? { wall: explicitWall } : {}),
              ...(windowSide ? { windowSide } : {}),
            },
            description: `Place wall art beside the window`,
          },
        ],
        reason: "add_wall_art_beside_window",
      };
    }
  }

  if (isStandaloneTableRequest(lower)) {
    const table = resolveCatalogItem(lower);
    if (table?.subcategory === "table") {
      const wall = findExplicitWallInText(lower);
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "add_catalog_object",
            args: {
              catalogId: table.id,
              ...(wall ? { wall } : { placement: "center" }),
            },
            description: wall
              ? `Place ${table.name} on the ${wall} wall`
              : `Place ${table.name} at the center of the room`,
          },
        ],
        reason: "place_standalone_table",
      };
    }
    return {
      type: "fallback_ai",
      steps: [],
      reason: "unresolved_standalone_table_request",
    };
  }

  const wallArtItem = lower.match(
    /\b(paintings?|pictures?|wall\s+art|artwork|canvases?)\b/,
  );
  const wallArtWall = extractDirection(lower);
  if (
    wallArtItem &&
    wallArtWall &&
    /\b(add|place|put|hang|install)\b/.test(lower)
  ) {
    const wantsBothSides = /\b(both sides|either side|pair|two|2)\b/.test(lower);
    const quantityMatch = lower.match(/\b(1|2|3|4|one|two|three|four)\b/);
    const countByWord: Record<string, number> = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
    };
    const quantity = wantsBothSides
      ? 2
      : quantityMatch
        ? Number(quantityMatch[1]) || countByWord[quantityMatch[1]] || 1
        : wallArtItem[1].endsWith("s")
          ? 2
          : 1;
    const catalogId = /\bbauhaus|geometric\b/.test(lower)
      ? "decor-wall-art-bauhaus"
      : /\b(landscape|botanical|nature)\b/.test(lower)
        ? "decor-wall-art-landscape"
        : "decor-wall-art-abstract";

    return {
      type: "tool_plan",
      steps: [
        {
          tool: "add_catalog_object",
          args: {
            catalogId,
            wall: wallArtWall,
            quantity,
            ...(wantsBothSides || quantity === 2
              ? { arrangement: "both_sides" }
              : {}),
          },
          description: `Place ${quantity} wall painting${quantity === 1 ? "" : "s"} on the ${wallArtWall} wall`,
        },
      ],
      reason: "place_wall_art",
    };
  }

  const decorItem = lower.match(
    /\b(fruit\s+(?:bowl|ball)|bowl|flower\s+vase|flowers?|vase|centerpiece)\b/,
  );
  const targetSurfaceMatch = lower.match(
    /\b(?:on|onto|to)\s+(?:the\s+)?(?:dining\s+)?(tables?|islands?|countertops?|counters?)\b/,
  );
  if (
    decorItem &&
    targetSurfaceMatch &&
    /\b(add|place|put|set)\b/.test(lower)
  ) {
    const target = targetSurfaceMatch[1].replace(/s$/, "");
    const targetSurface =
      target === "counter" || target === "countertop" ? "countertop" : target;
    const catalogId = /\b(fruit|bowl|ball)\b/.test(decorItem[1])
      ? "decor-fruit-bowl"
      : "decor-table-flowers";
    return {
      type: "tool_plan",
      steps: [
        {
          tool: "add_catalog_object",
          args: { catalogId, targetSurface },
          description: `Place ${decorItem[1]} on the ${targetSurface}`,
        },
      ],
      reason: "place_decor_on_surface",
    };
  }

  // ── 2. Context-aware follow-up on recently modified / selected object ──
  // e.g. "move it to south wall", "make it 30 inches", "rotate it 90 degrees", "delete it"
  const hasPronoun = /\b(it|that|this|the last one|that one|this one)\b/.test(lower);
  const resolvedRef = ctxManager.resolveObjectReference(lower, placedObjects);

  if (hasPronoun && resolvedRef) {
    // Move follow-up: "move it to the east wall" / "put it on south"
    const dir = extractDirection(lower);
    if (dir && /\b(move|put|place|shift|relocate)\b/.test(lower)) {
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "move_object",
            args: { targetName: resolvedRef.id, wall: dir },
            description: `Move ${resolvedRef.name} to ${dir} wall`,
          },
        ],
        reason: "context_move_pronoun",
      };
    }

    // Resize follow-up: "make it 30 inches" / "change width to 24"
    const sizeMatch = lower.match(/\b(?:make\s+it|set\s+(?:it|width)\s+to|resize\s+it\s+to)\s+(\d+(?:\.\d+)?)\s*(inches|inch|in|"|ft|feet|m|meters?)?\b/);
    if (sizeMatch && !lower.includes("room")) {
      let val = parseFloat(sizeMatch[1]);
      const unit = sizeMatch[2] || "";
      if (unit.startsWith("f")) val = Math.round(val * 12);
      else if (unit.startsWith("m")) val = Math.round(val * 39.37);
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "update_object",
            args: { targetName: resolvedRef.id, widthInches: Math.max(6, Math.min(240, Math.round(val))) },
            description: `Resize ${resolvedRef.name} to ${Math.round(val)}"`,
          },
        ],
        reason: "context_resize_pronoun",
      };
    }

    // Rotate follow-up: "rotate it 90 degrees" / "turn it 180"
    const rotMatch = lower.match(/\b(?:rotate|turn)\s+it\s+(?:to\s+|by\s+)?(\d+)/);
    if (rotMatch) {
      const deg = parseInt(rotMatch[1], 10) % 360;
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "update_object",
            args: { targetName: resolvedRef.id, rotation: deg },
            description: `Rotate ${resolvedRef.name} to ${deg}°`,
          },
        ],
        reason: "context_rotate_pronoun",
      };
    }

    // Delete follow-up: "delete it" / "remove that"
    if (/\b(delete|remove)\b/.test(lower) && !lower.includes("all")) {
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "delete_object",
            args: { targetName: resolvedRef.id },
            description: `Delete ${resolvedRef.name}`,
          },
        ],
        reason: "context_delete_pronoun",
      };
    }
  }

  const sizeAction =
    /\b(smaller|shrink|shrinkage|reduce|decrease|downsize|bigger|larger|increase|enlarge|grow|upsize)\b/.test(
      lower,
    );
  const sizeContext =
    /\b(size|sized|smaller|larger|bigger|little|bit|slightly|width|height|depth|dimensions?)\b/.test(
      lower,
    );
  if (
    sizeAction &&
    (sizeContext || /\b(shrink|downsize|upsize|enlarge|grow)\b/.test(lower)) &&
    !/\broom\b/.test(lower) &&
    resolvedRef
  ) {
    const percentMatch = lower.match(/\bby\s+(\d+(?:\.\d+)?)\s*%/);
    const amount = percentMatch
      ? Math.min(Number(percentMatch[1]) / 100, 0.9)
      : 0.1;
    const wantsSmaller =
      /\b(smaller|shrink|shrinkage|reduce|decrease|downsize)\b/.test(lower);
    const scaleFactor = Math.max(
      0.1,
      Math.min(3, 1 + (wantsSmaller ? -amount : amount)),
    );
    return {
      type: "tool_plan",
      steps: [
        {
          tool: "update_object",
          args: { targetName: resolvedRef.id, scaleFactor },
          description: `${wantsSmaller ? "Reduce" : "Increase"} the size of ${resolvedRef.name}`,
        },
      ],
      reason: "context_resize_relative",
    };
  }

  // ── 2.5 Bulk delete: "remove all base cabinets from south wall" ──────────
  if (
    /\b(remove|delete|clear)\b/i.test(lower) &&
    /\b(all|every|entire|whole)\b/i.test(lower)
  ) {
    const wall = extractDirection(lower);
    const targetName = lower
      .replace(/\b(remove|delete|clear|all|every|entire|whole|from|the|on)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim() || "cabinet";
    return {
      type: "tool_plan",
      steps: [
        {
          tool: "delete_object",
          args: {
            targetName: targetName.trim() || "cabinet",
            ...(wall ? { wall } : {}),
          },
          description: `Bulk delete ${targetName} from ${wall || "room"}`,
        },
      ],
      reason: "bulk_delete",
    };
  }

  // ── 3. Shelf ordinal selection ("option 2", "the third one") ───────────
  if (activeShelf) {
    const idx = extractOrdinalIndex(lower);
    if (idx !== null) {
      if (activeShelf === "flooring" && PRESET_FLOOR_DESIGNS[idx]) {
        const chosen = PRESET_FLOOR_DESIGNS[idx];
        return {
          type: "tool_plan",
          steps: [
            {
              tool: "apply_materials_palette",
              args: { floorMaterial: chosen.material },
              description: `Apply ${chosen.name} flooring`,
            },
          ],
          reason: "shelf_ordinal_flooring",
        };
      }
      if (activeShelf === "ceiling" && PRESET_CEILING_DESIGNS[idx]) {
        const chosen = PRESET_CEILING_DESIGNS[idx];
        return {
          type: "tool_plan",
          steps: [
            {
              tool: "apply_materials_palette",
              args: { ceilingDesign: chosen.design },
              description: `Apply ${chosen.name} ceiling`,
            },
          ],
          reason: "shelf_ordinal_ceiling",
        };
      }
    }
  }

  // ── 4. Studio Tab Navigation ───────────────────────────────────────────
  const navMatch = lower.match(
    /\b(?:go\s+to|open|show|switch\s+to)\s+(?:the\s+)?(quotes?|estimate|materials?\s+tab|client\s+review|review|crm|notes|design\s+(?:studio|tab|canvas))\b/
  );
  if (navMatch) {
    const target = navMatch[1];
    let tab: "design" | "materials" | "quotes" | "review" | "notes" | "crm" = "design";
    if (target.startsWith("quote") || target === "estimate") tab = "quotes";
    else if (target.startsWith("material")) tab = "materials";
    else if (target.includes("review")) tab = "review";
    else if (target === "crm") tab = "crm";
    else if (target === "notes") tab = "notes";
    return {
      type: "tool_plan",
      steps: [{ tool: "navigate_studio_tab", args: { tab }, description: `Navigate to ${tab} tab` }],
      reason: "studio_tab_navigation",
    };
  }

  // ── 4.5 Template Application ("add this template", "apply Open-Concept with Dining Suite") ──
  if (
    !isCompoundCommand(text) &&
    /\b(add|apply|use|load|select|open)\b/i.test(lower) &&
    (/\btemplate\b/i.test(lower) ||
      /\b(open[- ]concept|dining\s+suite|gourmet\s+chef|master\s+bathroom\s+luxury|guest\s+full\s+bath|powder\s+room)\b/i.test(lower)) &&
    !/\b(show|see|view|display|browse|list)\b/i.test(lower)
  ) {
    let templateId = "this";
    if (/dining|open[- ]concept|scandinavian/i.test(lower)) templateId = "kitchen-single-dining";
    else if (/u[- ]?shape|chef|gourmet/i.test(lower)) templateId = "kitchen-u-shape-chef";
    else if (/l[- ]?shape|island/i.test(lower)) templateId = "kitchen-l-island";
    else if (/master\s*bath|luxury\s*suite/i.test(lower)) templateId = "bath-master-suite";
    else if (/guest\s*bath/i.test(lower)) templateId = "bath-guest-full";
    else if (/powder\s*room/i.test(lower)) templateId = "bath-powder-room";
    return {
      type: "tool_plan",
      // The user explicitly asked for this template, which is consent to
      // replace the current layout (undo restores it).
      steps: [{ tool: "apply_template", args: { templateId, replaceExisting: true }, description: `Apply template (${templateId})` }],
      reason: "apply_template_intent",
    };
  }

  // Requests for more options must browse the existing catalog, never generate products.
  if (
    !isCompoundCommand(text) &&
    /\b(more|other|different|another)\b/i.test(lower) &&
    /\b(designs?|options?|styles?|models?|refrigerators?|fridges?|appliances?|cabinets?|sinks?|vanit(?:y|ies)|hoods?|chairs?|tables?|colors?|finishes?|textures?|layouts?|floor(?:ing)?|ceilings?|doors?|windows?|decor|furniture|templates?|hardware|handles?|knobs?|paintings?|wall\s+art)\b/i.test(lower) &&
    /\b(show|give|want|see|find)\b/i.test(lower)
  ) {
    let category = activeShelf || "";
    if (/\bkitchen\b.*\b(templates?|designs?|rooms?)\b/i.test(lower)) category = "kitchen_templates";
    else if (/\b(bathroom|bath)\b.*\b(templates?|designs?|rooms?)\b/i.test(lower)) category = "bathroom_templates";
    else if (/\b(room\s+)?(templates?|room\s+designs?)\b/i.test(lower)) category = "templates";
    else if (/\bdoors?\b.*\bwindows?\b|\bwindows?\b.*\bdoors?\b/i.test(lower)) category = "doors_windows";
    else if (/\bwindows?\b/i.test(lower)) category = "windows";
    else if (/\bdoors?\b/i.test(lower)) category = "doors";
    else if (/\bcabinet\b.*\b(colors?|swatches?)\b/i.test(lower)) category = "cabinet_colors";
    else if (/\bcabinet\b.*\b(themes?|door\s+(styles?|designs?))\b/i.test(lower)) category = "cabinet_themes";
    else if (/\bcabinet\b.*\b(finishes?)\b/i.test(lower)) category = "cabinet_finishes";
    else if (/\bwall\b.*\b(colors?)\b/i.test(lower)) category = "wall_colors";
    else if (/\bwall\b.*\b(designs?|textures?)\b/i.test(lower)) category = "wall_designs";
    else if (/\b(countertops?|counter\s*tops?)\b/i.test(lower)) category = "countertops";
    else if (/\b(hardware|handles?|knobs?)\b/i.test(lower)) category = "hardware";
    else if (decorGroupsInText(lower).length > 0) category = decorGroupsInText(lower)[0];
    else if (/\b(decor|decorations?)\b/i.test(lower)) category = "decor";
    else if (/\b(floor(?:ing)?)\b/i.test(lower)) category = "flooring";
    else if (/\bceilings?\b/i.test(lower)) category = "ceiling";
    else if (/\blayouts?\b/i.test(lower)) category = "layouts";
    else if (/\b(refrigerators?|fridges?|appliances?)\b/i.test(lower)) category = "appliances";
    else if (/\b(chimneys?|hoods?)\b/i.test(lower)) category = "chimneys";
    else if (/\b(upper|wall)\s+cabinets?\b/i.test(lower)) category = "wall_cabinets";
    else if (/\b(base|lower)\s+cabinets?\b/i.test(lower)) category = "base_cabinets";
    else if (/\bcabinets?\b/i.test(lower)) category = "base_cabinets";
    else if (/\b(sinks?)\b/i.test(lower)) category = "sinks";
    else if (/\b(vanities|bathroom)\b/i.test(lower)) category = "bathroom";
    else if (/\bdining\s+sets?\b/i.test(lower)) category = "dining_sets";
    else if (/\b(chairs?|stools?)\b/i.test(lower)) category = "chairs";
    else if (/\btables?\b/i.test(lower)) category = "tables";

    if (!category) {
      return {
        type: "fallback_ai",
        steps: [],
        reason: "more_catalog_options_need_category",
      };
    }

    return {
      type: "tool_plan",
      steps: [
        {
          tool: "show_catalog_shelf",
          args: { category },
          description: `Show existing ${category.replace(/_/g, " ")} catalog options`,
        },
      ],
      reason: "browse_existing_catalog_options",
    };
  }

  // ── 4.85 Fill Wall with Cabinets (even when user also says "avoid window") ──
  const isFillWallIntent =
    (/\bfill\b/i.test(lower) || /\b(?:whole|entire|full)\s+wall\b/i.test(lower) || /\bline\s+the\s+.*\bwall\b/i.test(lower)) &&
    /\bcabinets?\b/i.test(lower);
  if (isFillWallIntent) {
    const wall = extractDirection(lower) || "north";
    const wantsBase = /\b(base|lower|floor)\b/i.test(lower);
    // "wall" alone is ambiguous ("fill the north wall"), so only count it as an
    // upper-cabinet request when it directly precedes "cabinet(s)".
    const wantsUpper =
      /\b(upper|uppers|hanging|overhead)\b/i.test(lower) ||
      /\bwall\s+cabinets?\b/i.test(lower.replace(/\b(north|south|east|west|left|right|top|bottom)\s+wall\b/g, "$1"));
    const catalogIds =
      wantsBase && wantsUpper
        ? ["base-standard-36", "wall-standard-36"]
        : wantsBase
        ? ["base-standard-36"]
        : ["wall-standard-36"];
    return {
      type: "tool_plan",
      steps: [
        {
          tool: "add_catalog_object",
          args:
            catalogIds.length > 1
              ? { catalogIds, wall, fillWall: true }
              : { catalogId: catalogIds[0], wall, fillWall: true },
          description: `Fill ${wall} wall with ${catalogIds.length > 1 ? "base and upper" : wantsBase ? "base" : "upper"} cabinets avoiding openings`,
        },
      ],
      reason: "fill_wall_cabinets",
    };
  }

  // ── 4.9 Adjust Cabinets Around Windows/Doors ("adjust cabinets so they don't cover window") ──
  if (
    !isFillWallIntent &&
    /\b(adjust|move|shift|align|reposition|clear|remove|avoid|no\s+cabinet|without|overlay|cover|top\s+of)\b/i.test(lower) &&
    /\bcabinets?\b/i.test(lower) &&
    /\b(window|windows|door|doors|opening|openings)\b/i.test(lower)
  ) {
    const wall = extractDirection(lower);
    return {
      type: "tool_plan",
      steps: [
        {
          tool: "customize_object",
          args: {
            targetName: "wall_cabinet",
            avoidOpenings: true,
            ...(wall ? { wall } : {}),
          },
          description: "Adjust cabinets around windows and doors",
        },
      ],
      reason: "adjust_cabinets_around_openings",
    };
  }

  // ── 5. Precise Catalog Shelf Filtering (No coarse sidebar bundling!) ───
  if (/\b(show|see|view|display|open|browse|list)\b/i.test(lower) && !/\b(add|place|put|insert)\b/i.test(lower)) {
    // Decor sub-shelves first: "show me the paintings" → ONLY paintings,
    // "show plants and vases" → exactly those two groups (never all decor).
    const decorGroups = decorGroupsInText(lower);
    const mentionsOtherShelf = /\b(chairs?|stools?|tables?|dining|cabinets?|doors?|windows?|floor(?:ing)?|ceilings?|countertops?|appliances?|sinks?|layouts?|templates?|colou?rs?|textures?)\b/i.test(
      lower.replace(/\b(cutting|serving)\s+boards?\b|\btable\s*top\b|\btable\s+decor\b/g, ""),
    );
    if (decorGroups.length > 0 && !mentionsOtherShelf) {
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "show_catalog_shelf",
            args: decorGroups.length === 1 ? { category: decorGroups[0] } : { category: decorGroups[0], decorTypes: decorGroups },
            description: `Show ${decorGroups.join(" + ")}`,
          },
        ],
        reason: "precise_shelf_decor_group",
      };
    }
  }
  if (!isCompoundCommand(text) && /\b(show|see|view|display|open|browse|list)\b/i.test(lower) && !/\b(add|place|put|insert)\b/i.test(lower)) {
    const isChairsOnly = /\b(chairs?|stools?|seating)\b/i.test(lower) && !/\b(tables?|dining\s+sets?|sets?)\b/i.test(lower);
    if (isChairsOnly) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "chairs" }, description: "Show chairs & stools" }],
        reason: "precise_shelf_chairs",
      };
    }

    const isDiningSets = /\b(dining\s+sets?|table\s+sets?|sets?\s+of\s+(?:table|chair))\b/i.test(lower);
    if (isDiningSets) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "dining_sets" }, description: "Show dining sets" }],
        reason: "precise_shelf_dining_sets",
      };
    }

    const isTablesOnly = /\btables?\b/i.test(lower) && !/\b(chairs?|sets?)\b/i.test(lower);
    if (isTablesOnly) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "tables" }, description: "Show dining tables" }],
        reason: "precise_shelf_tables",
      };
    }

    const wantsWallColors = /\b(wall\s+colors?|paint\s+colors?|wall\s+paints?|colors?\s+(?:for|of)\s+(?:the\s+)?walls?|color\s+swatches?)\b/i.test(lower);
    const wantsWallDesigns = /\b(wall\s+designs?|wall\s+textures?|wall\s+finishes?|wall\s+patterns?)\b/i.test(lower);
    if (wantsWallColors && !wantsWallDesigns) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "wall_colors" }, description: "Show wall paint colors" }],
        reason: "precise_shelf_wall_colors",
      };
    }
    if (wantsWallDesigns && !wantsWallColors) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "wall_designs" }, description: "Show wall designs" }],
        reason: "precise_shelf_wall_designs",
      };
    }

    if (/\b(kitchen\s+(?:designs?|templates?|rooms?))\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "kitchen_templates" }, description: "Show kitchen room templates" }],
        reason: "precise_shelf_kitchen_templates",
      };
    }
    if (/\b(bath(?:room)?\s+(?:designs?|templates?|rooms?))\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "bathroom_templates" }, description: "Show bathroom room templates" }],
        reason: "precise_shelf_bathroom_templates",
      };
    }
    if (/\b(room\s+(?:designs?|templates?|presets?)|(?:full\s+)?templates?)\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "templates" }, description: "Show room design templates" }],
        reason: "precise_shelf_templates",
      };
    }
    if (/\b(?:entry|interior|exterior|front|patio|french|barn|pocket)?\s*doors?\b/i.test(lower) && !/\b(?:cabinet|room)\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "doors" }, description: "Show door designs" }],
        reason: "precise_shelf_doors",
      };
    }
    if (/\bwindows?\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "windows" }, description: "Show window designs" }],
        reason: "precise_shelf_windows",
      };
    }

    if (/\b(floor|flooring)\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "flooring" }, description: "Show flooring options" }],
        reason: "precise_shelf_flooring",
      };
    }
    if (/\bceiling\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "ceiling" }, description: "Show ceiling designs" }],
        reason: "precise_shelf_ceiling",
      };
    }
    if (/\blayouts?\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "layouts" }, description: "Show kitchen layouts" }],
        reason: "precise_shelf_layouts",
      };
    }
    if (/\b(appliances?|fridges?|refrigerators?|ranges?|stoves?|dishwashers?)\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "appliances" }, description: "Show appliances" }],
        reason: "precise_shelf_appliances",
      };
    }
    if (/\b(chimneys?|hoods?)\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "chimneys" }, description: "Show range hoods" }],
        reason: "precise_shelf_chimneys",
      };
    }
    if (/\bsinks?\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "sinks" }, description: "Show sinks" }],
        reason: "precise_shelf_sinks",
      };
    }
    if (/\b(bathroom|vanit(?:y|ies)|toilets?|tubs?|showers?)\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "bathroom" }, description: "Show bathroom fixtures" }],
        reason: "precise_shelf_bathroom",
      };
    }
    if (/\b(?:upper|wall)\s+cabinets?\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "wall_cabinets" }, description: "Show upper cabinets" }],
        reason: "precise_shelf_wall_cabinets",
      };
    }
    if (/\b(?:base\s+)?cabinets?\b/i.test(lower)) {
      return {
        type: "tool_plan",
        steps: [{ tool: "show_catalog_shelf", args: { category: "base_cabinets" }, description: "Show base cabinets" }],
        reason: "precise_shelf_base_cabinets",
      };
    }
  }

  // ── 6. Color Applied Onto Active Wall Design ("apply sage color on the design") ──
  if (
    /\b(apply|set|put|use|change|make)\b/i.test(lower) &&
    /\b(color|colour|tint|shade|paint)\b/i.test(lower) &&
    !/\b(cabinet|floor|flooring|ceiling|counter|countertop)\b/i.test(lower)
  ) {
    const hex = resolveWallColorHex(lower);
    if (hex) {
      const targetWall = extractDirection(lower);
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "apply_materials_palette",
            args: {
              colorHex: hex,
              ...(targetWall ? { targetWall } : {}),
            },
            description: "Apply color onto wall design",
          },
        ],
        reason: "apply_color_on_wall_design",
      };
    }
  }

  // ── 7. 3D Camera Position, Corners, Sides & Perspective Height ─────────
  if (!isCompoundCommand(text)) {
    const camArgs = parseCamera3DArgs(text);
    if (camArgs) {
      return {
        type: "tool_plan",
        steps: [
          {
            tool: "set_3d_camera",
            args: camArgs,
            description: "Move 3D camera",
          },
        ],
        reason: "camera_3d_navigation",
      };
    }
  }

  // ── 6. Compound / Multi-step plans ─────────────────────────────────────
  if (isCompoundCommand(text)) {
    const steps = parsePlan(text);
    if (steps.length >= 2) {
      return {
        type: "tool_plan",
        steps,
        reason: "compound_multi_step",
      };
    }
  }

  return {
    type: "fallback_ai",
    steps: [],
    reason: "delegate_to_nlu",
  };
}


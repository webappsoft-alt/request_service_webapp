/**
 * Deterministic Execution Engine
 *
 * Single execution path for ALL Luma AI tool calls — Realtime and fallback.
 * Lifecycle:
 *   Intent / Tool Call
 *   → Context Resolution (resolve pronouns / selected object)
 *   → Zod Validation
 *   → Permission / Confirmation Check
 *   → Duplicate Action Suppression
 *   → Centralized Tool Registry Execution (via ProjectProvider callbacks)
 *   → State Verification
 *   → Agent Context Update + Structured Tracing
 */

import { safeValidateToolArgs } from "../tools/schemas";
import { getTool, capturePreSnapshot } from "../tools/registry";
import {
  findExplicitWallInText,
  isChairArrangementRequest,
  isMoveWindowSideWallArtRequest,
  isStandaloneTableRequest,
  isWindowSideWallArtRequest,
  resolveCatalogItem,
  findPlacedObject,
  clearRecentActionCache,
  type ActionDispatcherContext,
} from "../action-registry";
import { type AgentContextManager } from "../context/agent-context";
import { kindFromText, matchesKind } from "../scene-geometry";
import { findCornerInText } from "../../spatial/placement";
import { decorGroupsInText } from "../../catalog/decor-groups";
import { traceCommand, type TraceEntry } from "../tracing/logger";

export interface EngineResult {
  success: boolean;
  message: string;
  requiresConfirmation?: boolean;
  skipped?: boolean; // true when dedup prevented a double-execute
  /** Short text for the user (toasts); `message` is written for the model. */
  userMessage?: string;
  verified?: boolean;
  validationError?: string;
  /** Object ids that exist only after this call (read from the live room). */
  addedIds?: string[];
  /** Object ids that existed before this call and are gone now. */
  removedIds?: string[];
}

export interface ExecutionEngineOptions {
  /** Context manager to update after each successful execution. */
  contextManager?: AgentContextManager;
  /** Dispatcher context (ProjectProvider callbacks). */
  dispatcherContext: ActionDispatcherContext;
  /** Dedup cooldown in ms (default: 2500). */
  dedupCooldownMs?: number;
  /**
   * Only the explicit confirmation UI/turn may set this. The model can never
   * confirm a destructive action on the user's behalf.
   */
  confirmedDestructive?: boolean;
}

// ---------------------------------------------------------------------------
// Alias map — normalises variant names the LLM sometimes emits
// ---------------------------------------------------------------------------
const TOOL_ALIASES: Record<string, string> = {
  add_object: "add_catalog_object",
  add_item: "add_catalog_object",
  place_object: "add_catalog_object",
  update_dimensions: "create_or_resize_room",
  resize_room: "create_or_resize_room",
  apply_materials: "apply_materials_palette",
  apply_finish: "apply_materials_palette",
  apply_layout: "apply_kitchen_layout",
  set_layout: "apply_kitchen_layout",
  show_catalog_designs: "show_catalog_shelf",
  open_catalog: "show_catalog_shelf",
  show_shelf: "show_catalog_shelf",
  customize_item: "customize_object",
  style_object: "customize_object",
  edit_object: "customize_object",
  update_opening: "manage_opening",
  edit_opening: "manage_opening",
  delete_opening: "manage_opening",
  add_opening: "add_wall_opening",
  add_door: "add_wall_opening",
  add_window: "add_wall_opening",
  viewport: "set_viewport_mode",
  move_camera_3d: "set_3d_camera",
  move_camera: "set_3d_camera",
  camera_3d: "set_3d_camera",
  generate_image: "generate_design_image",
  create_design_image: "generate_design_image",
  edit_design_image: "generate_design_image",
  place_generated_image: "apply_generated_image",
  apply_image: "apply_generated_image",
  save_generated_image: "apply_generated_image",
};

function canonicalToolName(raw: string): string {
  const lower = raw.toLowerCase().trim();
  return TOOL_ALIASES[lower] ?? lower;
}

// ---------------------------------------------------------------------------
// Dedup cache (module-level, persists across renders in the same process)
// ---------------------------------------------------------------------------
const _dedupCache = new Map<string, number>();

function isDuplicateExecution(key: string, cooldownMs: number): boolean {
  const now = Date.now();
  const last = _dedupCache.get(key);
  if (last && now - last < cooldownMs) return true;
  _dedupCache.set(key, now);
  if (_dedupCache.size > 100) {
    for (const [k, t] of _dedupCache.entries()) {
      if (now - t > 30_000) _dedupCache.delete(k);
    }
  }
  return false;
}

function buildDedupKey(toolName: string, args: Record<string, unknown>): string {
  if (toolName === "delete_object") {
    return `${toolName}:${JSON.stringify(args.objectIds ?? [])}:${args.category ?? ""}:${args.wall ?? ""}:${args.overlapsObjectId ?? ""}:${Boolean(args.all)}:${args.targetName ?? ""}`;
  }
  if (toolName === "add_catalog_object") {
    return `${toolName}:${args.catalogId ?? ""}:${JSON.stringify(args.catalogIds ?? [])}:${args.centerOn ?? ""}:${args.positionAlongWallInches ?? ""}:${args.wall ?? "north"}:${args.targetSurface ?? ""}:${args.quantity ?? 1}:${args.arrangement ?? ""}:${Boolean(args.fillWall)}:${Boolean(args.fillSpace)}:${Boolean(args.besideWindow)}:${args.windowSide ?? ""}`;
  }
  if (toolName === "arrange_table_seating") {
    return `${toolName}:${args.tableTarget ?? ""}:${args.chairCatalogId ?? ""}:${args.quantity ?? ""}`;
  }
  if (toolName === "create_or_resize_room") {
    return `${toolName}:${args.widthInches ?? args.widthFeet ?? ""}:${args.lengthInches ?? args.lengthFeet ?? ""}:${args.encloseAllWalls ?? ""}`;
  }
  if (
    toolName === "delete_object" ||
    toolName === "move_object" ||
    toolName === "update_object" ||
    toolName === "customize_object"
  ) {
    return `${toolName}:${args.targetName ?? ""}:${args.wall ?? ""}:${args.widthInches ?? ""}:${args.heightInches ?? ""}:${args.depthInches ?? ""}:${args.scaleFactor ?? ""}:${args.rotation ?? ""}:${args.elevationY ?? ""}:${args.nudgeX ?? ""}:${args.nudgeZ ?? ""}:${args.finishColor ?? ""}:${args.doorStyle ?? ""}:${args.countertopDesign ?? ""}:${args.countertopEdge ?? ""}:${args.hardwareStyle ?? ""}:${args.applianceStyle ?? ""}:${Boolean(args.besideWindow)}:${args.windowSide ?? ""}`;
  }
  if (toolName === "apply_materials_palette") {
    return `${toolName}:${args.wallDesign ?? ""}:${args.floorMaterial ?? args.flooringMaterial ?? ""}:${args.ceilingDesign ?? ""}:${args.colorHex ?? ""}`;
  }
  if (toolName === "set_3d_camera") {
    // Allow repeated incremental height steps or "next_corner" cycling smoothly
    if (args.heightDelta || args.position === "next_corner") {
      return `${toolName}:step:${Math.floor(Date.now() / 400)}`;
    }
    return `${toolName}:${args.position ?? ""}:${args.vantage ?? ""}:${args.heightPreset ?? ""}:${args.heightInches ?? ""}:${args.lookAtWall ?? ""}`;
  }
  if (toolName === "generate_design_image") {
    return `${toolName}:${args.prompt ?? ""}:${args.itemType ?? ""}:${Boolean(args.editPrevious)}`;
  }
  if (toolName === "apply_generated_image") {
    return `${toolName}:${args.target ?? ""}:${args.wall ?? ""}:${args.imageId ?? ""}`;
  }
  const firstVal = Object.values(args)[0] ?? "";
  return `${toolName}:${String(firstVal)}`;
}

// ---------------------------------------------------------------------------
// Main execution entry point
// ---------------------------------------------------------------------------

function inferBrowseShelfFromText(text: string): string {
  const t = text.toLowerCase();
  const isCabinetContext = /\b(cabinet|cabinets|cupboard)\b/.test(t);

  if (/\b(american\s*(?:kitchen|bath|bathroom|collection|style|items?)|american)\b/i.test(t)) return "american_collection";
  if (/\b(doors?\s*(?:and|&)\s*windows?|windows?\s*(?:and|&)\s*doors?|openings?)\b/.test(t)) return "doors_windows";
  if (/\b(windows?)\b/.test(t) && !isCabinetContext) return "windows";
  if (/\b(doors?)\b/.test(t) && !isCabinetContext && !/\bcabinet\b/.test(t)) return "doors";

  const hasCab = /\b(cabinet|cabinets|cupboard)\b/.test(t);
  const hasColor = /\b(colors?|swatch(?:es)?|finishes?|finish)\b/.test(t);
  const hasTheme = /\b(themes?|styles?|designs?)\b/.test(t);
  if ((hasCab && hasColor && hasTheme) || /\bcabinet\s+finish(?:es)?\b/.test(t)) return "cabinet_finishes";
  if (hasCab && hasColor) return "cabinet_colors";
  if (hasCab && /\b(themes?|door\s*(?:designs?|styles?))\b/.test(t)) return "cabinet_themes";
  if (/\b(countertops?|counter\s*tops?)\b/.test(t)) return "countertops";
  if (/\b(hardware|pulls?|knobs?|handles?)\b/.test(t)) return "hardware";
  if (/\b(decor|vases?|plants?|wall\s*art)\b/.test(t)) return "decor";
  if (/\b(chairs?|stools?|seating)\b/.test(t) && !/\b(tables?|sets?)\b/.test(t)) return "chairs";
  if (/\b(dining\s*sets?|table\s*sets?)\b/.test(t)) return "dining_sets";
  if (/\btables?\b/.test(t)) return "tables";
  if (/\b(upper|wall)\s*cabinets?/.test(t)) return "wall_cabinets";
  if (/\b(base|lower|cabinet|cabinets|cupboards?)\b/.test(t)) return "base_cabinets";
  if (/\b(chimneys?|hoods?|vents?)\b/.test(t)) return "chimneys";
  if (/\b(appliances?|fridge|refrigerator|range|stove|oven|dishwasher|microwave)\b/.test(t)) return "appliances";
  if (/\b(sinks?|faucets?)\b/.test(t)) return "sinks";
  if (/\b(bath|vanit(?:y|ies)|toilets?|tubs?|showers?)\b/.test(t)) return "bathroom";
  if (/\b(floor|flooring)\b/.test(t)) return "flooring";
  if (/\bceilings?\b/.test(t)) return "ceiling";
  if (/\blayouts?\b/.test(t)) return "layouts";
  return "furniture";
}

export async function executeToolCall(
  rawToolName: string,
  rawArgs: unknown,
  options: ExecutionEngineOptions
): Promise<EngineResult> {
  let toolName = canonicalToolName(rawToolName);
  const rawObj: Record<string, unknown> =
    rawArgs && typeof rawArgs === "object" ? { ...(rawArgs as Record<string, unknown>) } : {};

  // Normalize door/window opening types from tool alias or parameters
  if (rawToolName === "add_door" || rawToolName.toLowerCase().includes("door")) {
    if (!rawObj.type) rawObj.type = "door";
  } else if (rawToolName === "add_window" || rawToolName.toLowerCase().includes("window")) {
    if (!rawObj.type) rawObj.type = "window";
  }

  // Undo/redo used to hide behind set_viewport_mode; route it to the real,
  // verified history tool.
  if (
    toolName === "set_viewport_mode" &&
    (rawObj.action === "undo" || rawObj.action === "redo") &&
    !rawObj.mode
  ) {
    toolName = "undo_redo";
  }

  // ── Destructive confirmation gate ──────────────────────────────────────
  // A model-supplied `confirmed: true` is ignored: the user must confirm in the
  // UI (or answer the confirmation prompt) before the room is cleared.
  if (toolName === "clear_room") {
    rawObj.confirmed = options.confirmedDestructive === true;
  }

  // ── 0. Browse-vs-Add Guardrail ─────────────────────────────────────────
  // Never place an object or opening onto the canvas if the user only asked to show/browse options.
  if ((toolName === "add_catalog_object" || toolName === "add_wall_opening") && options.contextManager) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 8000) {
      const uText = latestUserTurn.content;
      const isBrowsePhrase = /\b(show|see|display|browse|list|what\s+.*\bhave)\b/i.test(uText);
      const isPlacePhrase = /\b(add|place|put|insert|create|apply|buy|pick|select|choose|use)\b/i.test(uText);
      if (isBrowsePhrase && !isPlacePhrase) {
        const inferredCategory = inferBrowseShelfFromText(
          `${uText} ${String(rawObj.catalogId ?? "")} ${String(rawObj.itemType ?? "")} ${String(rawObj.type ?? "")}`
        );
        toolName = "show_catalog_shelf";
        Object.keys(rawObj).forEach((k) => delete rawObj[k]);
        rawObj.category = inferredCategory;
      }
    }
  }

  // ── 0.1 Precise Decor Shelf Guardrail ──────────────────────────────────
  // "Show me the paintings" must open ONLY paintings, never the whole decor
  // shelf. If the user named specific decor types, narrow a generic decor shelf.
  if (toolName === "show_catalog_shelf" && options.contextManager) {
    const cat = String(rawObj.category || "");
    if (cat === "decor" || cat === "furniture" || cat.startsWith("decor_")) {
      const history = options.contextManager.getContext().conversationHistory;
      const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
      if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 15000) {
        const groups = decorGroupsInText(String(latestUserTurn.content || ""));
        const uText = String(latestUserTurn.content || "");
        // A real furniture request ("show chairs and rugs") keeps its furniture shelf.
        const keepFurniture = cat === "furniture" && /\b(furniture|chairs?|stools?|tables?|sofas?|benches?)\b/i.test(uText);
        if (groups.length > 0 && !keepFurniture) {
          rawObj.category = groups[0];
          if (groups.length > 1) rawObj.decorTypes = groups;
          else delete rawObj.decorTypes;
        }
      }
    }
  }

  // ── 0.25 Corner Guardrail ──────────────────────────────────────────────
  // "Put a plant in the east north corner": if the model dropped the corner,
  // recover it from the user's latest words (only when exactly ONE corner is
  // named and the call has no other placement target, so it is unambiguous).
  if (
    (toolName === "add_catalog_object" || toolName === "move_object") &&
    !rawObj.corner &&
    !rawObj.fillWall &&
    !rawObj.besideWindow &&
    rawObj.placement !== "center" &&
    options.contextManager
  ) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 15000) {
      const uText = String(latestUserTurn.content || "");
      const cornerMentions = uText.match(/\bcorners?\b/gi) || [];
      const corner = cornerMentions.length === 1 ? findCornerInText(uText) : undefined;
      // With a surface target ("microwave in the NE corner on the counter") the
      // corner applies only to a single-command sentence; in "a plant in the NE
      // corner and a vase on the table" the vase must not inherit the corner.
      const hasSurface = Boolean(rawObj.targetSurface || rawObj.surfaceObjectId);
      const isCompound = /\b(and|then|also)\b|,/i.test(uText);
      // In "a shower in the NW corner and a tub on the south wall" the tub call
      // names its own wall: it must not inherit the shower's corner.
      const explicitWall = typeof rawObj.wall === "string" ? String(rawObj.wall).toLowerCase() : "";
      const wallConflicts = Boolean(explicitWall) && (isCompound || !String(corner || "").includes(explicitWall));
      if (corner && !wallConflicts && !/\bcorner\s+(cabinet|unit|shelf|sink)/i.test(uText) && (!hasSurface || !isCompound)) {
        rawObj.corner = corner;
      }
    }
  }

  // ── 0.3 Counter Guardrail ──────────────────────────────────────────────
  // "Place the microwave over / on the base cabinets (counter)": counter-type
  // items go ON the counter. Wall-mounted things said to be "over the base
  // cabinets" (upper cabinets, art, hoods, shelves) are left alone.
  if (
    (toolName === "add_catalog_object" || toolName === "move_object") &&
    !rawObj.targetSurface &&
    !rawObj.surfaceObjectId &&
    !rawObj.fillWall &&
    options.contextManager
  ) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 15000) {
      const uText = String(latestUserTurn.content || "");
      const saysOnTable =
        /\b(on|onto|upon|on\s+top\s+of|over)\s+(?:the\s+|a\s+|that\s+|this\s+)?(?:dining\s+|kitchen\s+|coffee\s+)?tables?\b/i.test(uText);
      const itemRef = `${rawObj.catalogId || ""} ${rawObj.name || ""} ${rawObj.targetName || ""}`.toLowerCase();
      const isDecorRef = /decor|flower|vase|bowl|plant|candle|fruit|board|herb|cookware|spice|canister|crock|micro|toaster|coffee/.test(itemRef);
      const itemIsFurniture = !isDecorRef && /\b(chairs?|stools?|tables?|sets?)\b|dining-|table-|stool-|chair/.test(itemRef);
      if (saysOnTable && !itemIsFurniture && !/\b(and|then|also)\b|,/i.test(uText)) {
        rawObj.targetSurface = "table";
      }
    }
  }
  if (
    (toolName === "add_catalog_object" || toolName === "move_object") &&
    !rawObj.targetSurface &&
    !rawObj.surfaceObjectId &&
    !rawObj.fillWall &&
    options.contextManager
  ) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 15000) {
      const uText = String(latestUserTurn.content || "");
      const saysOnCounter =
        /\b(on|onto|over|above|upon|on\s+top\s+of)\s+(?:the\s+|a\s+|these\s+|those\s+)?(?:base\s+cabinets?|lower\s+cabinets?|counter\s*tops?|counters?|kitchen\s+counters?|cabinets?)\b/i.test(uText);
      const itemText = `${rawObj.catalogId || ""} ${rawObj.name || ""} ${rawObj.targetName || ""} ${rawObj.itemType || ""}`.toLowerCase();
      const wallMountedOrCabinet = /\b(wall|art|painting|mirror|shel(?:f|ves)|hood|chimney|vent|cabinets?|base|tall|island|upper)\b|^wall-|^base-|^tall-|^island-/.test(itemText);
      if (saysOnCounter && !wallMountedOrCabinet && !/\b(and|then|also)\b|,/i.test(uText)) {
        rawObj.targetSurface = "countertop";
      }
    }
  }

  // ── 0.5 Window/Door Clearance Guardrail for Cabinet Adjustments ────────
  if (
    (toolName === "customize_object" || toolName === "move_object" || toolName === "update_object") &&
    options.contextManager
  ) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 12000) {
      const uText = latestUserTurn.content;
      if (
        /\bcabinets?\b/i.test(uText) &&
        /\b(window|windows|door|doors|opening|openings)\b/i.test(uText) &&
        /\b(adjust|move|shift|clear|avoid|no\s+cabinet|without|not\s+come|overlay|cover|top\s+of|remove)\b/i.test(uText)
      ) {
        rawObj.avoidOpenings = true;
        if (!rawObj.wall) {
          const wMatch = uText.match(/\b(north|south|east|west)\b/i);
          if (wMatch) rawObj.wall = wMatch[1].toLowerCase();
        }
      }
    }
  }

  // ── 0.6 Fill-Wall Guardrail for Cabinet Placement ─────────────────────
  if (toolName === "add_catalog_object" && options.contextManager) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 12000) {
      const uText = latestUserTurn.content;
      if (
        (/\bfill\b/i.test(uText) || /\b(?:whole|entire|full)\s+wall\b/i.test(uText)) &&
        /\bcabinets?\b/i.test(uText)
      ) {
        rawObj.fillWall = true;
      }
    }
  }

  const cooldown = options.dedupCooldownMs ?? 2500;
  const traceEntry: Partial<TraceEntry> = {
    tool: toolName,
    rawArgs: rawObj,
    timestamp: Date.now(),
  };

  if (
    (toolName === "move_object" ||
      toolName === "update_object" ||
      toolName === "customize_object") &&
    options.contextManager
  ) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((turn) => turn.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 12000) {
      const requestText = latestUserTurn.content.replace(
        /\b(?:i\s+)?(?:have\s+)?(?:selected|select|clicked|chose)\b[^.!?]{0,60}\bbut\b/i,
        " ",
      );
      const objects = options.dispatcherContext.project?.objects ?? [];
      const requestedKind = kindFromText(requestText);

      if (!requestedKind) {
        const applianceTargets = [
          {
            label: "refrigerator",
            request: /\b(?:fridges?|refrigerators?)\b/i,
            item: /\b(?:fridge|refrigerator)\b/i,
          },
          {
            label: "freezer",
            request: /\bfreezers?\b/i,
            item: /\bfreezer\b/i,
          },
          {
            label: "range",
            request: /\b(?:stoves?|ovens?|range(?!\s*hood))\b/i,
            item: /\b(?:stove|oven|range)\b/i,
          },
          {
            label: "dishwasher",
            request: /\bdishwashers?\b/i,
            item: /\bdishwasher\b/i,
          },
          {
            label: "microwave",
            request: /\bmicrowaves?\b/i,
            item: /\bmicrowave\b/i,
          },
        ];
        const mentionedAppliances = applianceTargets.filter((target) =>
          target.request.test(requestText),
        );
        if (mentionedAppliances.length === 1) {
          const target = mentionedAppliances[0];
          const candidates = objects.filter((object) =>
            target.item.test(
              `${object.name || ""} ${object.catalogId || ""}`.replace(/[-_]/g, " "),
            ),
          );
          const selectedObject = objects.find(
            (object) =>
              object.id === options.dispatcherContext.selectedObjectId &&
              candidates.some((candidate) => candidate.id === object.id),
          );
          const resolved = candidates.length === 1 ? candidates[0] : selectedObject;

          if (resolved) {
            rawObj.targetName = resolved.id;
            rawObj.applyToAllCabinets = false;
            delete rawObj.cabinetTypes;
          } else {
            traceEntry.executionResult =
              candidates.length === 0
                ? "blocked_named_appliance_not_found"
                : "blocked_ambiguous_named_appliance";
            traceCommand(traceEntry as TraceEntry);
            return {
              success: false,
              message:
                candidates.length === 0
                  ? `I couldn't find a ${target.label} in the room. No changes were made.`
                  : `I found ${candidates.length} ${target.label}s. Please tell me which one's location to change (for example, left or right). No changes were made.`,
              verified: false,
            };
          }
        }
      }

      if (requestedKind && requestedKind !== "any_cabinet") {
        const explicitGroupRequest =
          /\b(?:all|every|each|both)\b|\b(?:cabinets|cupboards|uppers|lowers)\b/i.test(
            requestText,
          );
        const cabinetGroupType: Record<string, string> = {
          wall_cabinet: "upper",
          base_cabinet: "base",
          tall_cabinet: "tall",
          island: "island",
        };
        const categoryStyleRequest =
          (toolName === "customize_object" || toolName === "update_object") &&
          Boolean(cabinetGroupType[requestedKind]) &&
          /\b(?:design|style|finish|color|colour|modern|contemporary|shaker|slab)\b/i.test(
            requestText,
          ) &&
          !/\b(?:this|that|selected|current)\s+(?:(?:upper|wall|hanging|overhead|base|lower|floor|tall|pantry)\s+)?(?:cabinet|one|item)\b|\b(?:left|right|middle|center|corner|north|south|east|west|near|beside|next to)\b/i.test(
            requestText,
          );
        const singularTargetRequested =
          !explicitGroupRequest &&
          !categoryStyleRequest &&
          /\b(?:(?:a|an|the|this|that|selected|current)\s+)?(?:(?:upper|wall|hanging|overhead|base|lower|floor|tall|pantry)\s+)?(?:cabinet|chimney|range hood|hood|sink|island)\b/i.test(
            requestText,
          );
        if (categoryStyleRequest) {
          rawObj.applyToAllCabinets = true;
          rawObj.cabinetTypes = [cabinetGroupType[requestedKind]];
          delete rawObj.targetName;
        }
        const explicitGroupToolCall =
          (explicitGroupRequest || categoryStyleRequest) &&
          (Boolean(rawObj.applyToAllCabinets) || Array.isArray(rawObj.cabinetTypes));
        if (singularTargetRequested) {
          rawObj.applyToAllCabinets = false;
          delete rawObj.cabinetTypes;
        }
        const remainingText = requestText.replace(
          /\b(?:upper|wall|hanging|overhead)[\s-]*(?:cabinets?|cupboards?|units?)\b|\buppers\b|\b(?:base|lower|floor)[\s-]*(?:cabinets?|cupboards?|units?)\b|\blowers\b|\b(?:tall|pantry)[\s-]*(?:cabinets?|units?)?\b|\bislands?\b|\bsinks?\b|\b(?:hoods?|chimneys?|range\s*hoods?|vents?)\b/gi,
          " ",
        );
        const mentionsAnotherTarget =
          kindFromText(remainingText) !== undefined ||
          /\b(?:fridges?|refrigerators?|appliances?|ovens?|stoves?|dishwashers?|microwaves?)\b/i.test(
            remainingText,
          );
        if (!mentionsAnotherTarget && !explicitGroupToolCall) {
          const candidates = objects.filter((object) => matchesKind(object, requestedKind));
          const selectedObject = objects.find(
            (object) => object.id === options.dispatcherContext.selectedObjectId,
          );
          if (
            singularTargetRequested &&
            selectedObject &&
            matchesKind(selectedObject, requestedKind)
          ) {
            rawObj.targetName = selectedObject.id;
          }
          const targetRef = String(rawObj.targetName ?? rawObj.name ?? "").trim();
          const isDeicticTarget =
            !targetRef ||
            /^(?:it|that|this|(?:the\s+)?last(?:\s+one)?|the\s+one|that\s+one|this\s+one|previous|recent|the\s+recent|item|the\s+item|selected|current|selected\s+item|the\s+selected(?:\s+item|\s+object)?|active\s+item)$/i.test(
              targetRef,
            );
          const currentTarget = isDeicticTarget
            ? objects.find((object) => object.id === options.dispatcherContext.selectedObjectId)
            : findPlacedObject(targetRef, objects);
          const exactTargetMatches = isDeicticTarget
            ? []
            : candidates.filter(
                (object) =>
                  object.id.toLowerCase() === targetRef.toLowerCase() ||
                  String(object.name || "").trim().toLowerCase() === targetRef.toLowerCase(),
              );

          if (candidates.length === 1) {
            if (!currentTarget || !matchesKind(currentTarget, requestedKind)) {
              rawObj.targetName = candidates[0].id;
            }
          } else {
            const targetIsUnambiguous =
              currentTarget &&
              matchesKind(currentTarget, requestedKind) &&
              (isDeicticTarget
                ? currentTarget.id === options.dispatcherContext.selectedObjectId
                : exactTargetMatches.length === 1 &&
                  exactTargetMatches[0].id === currentTarget.id);
            if (!targetIsUnambiguous) {
              traceEntry.executionResult =
                candidates.length === 0
                  ? "blocked_named_target_not_found"
                  : "blocked_ambiguous_named_target";
              traceCommand(traceEntry as TraceEntry);
              return {
                success: false,
                message:
                  candidates.length === 0
                    ? `I couldn't find a placed ${requestedKind.replace(/_/g, " ")} in the room. No changes were made.`
                    : `I found ${candidates.length} objects matching "${requestedKind.replace(/_/g, " ")}", but your request doesn't identify one. Please tell me its location (for example, left, middle, or right). No changes were made.`,
                verified: false,
              };
            }
          }
        }
      }
    }
  }

  // Keep table actions faithful to the latest explicit request, not the model's guessed arguments.
  if (toolName === "add_catalog_object" && options.contextManager) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((t) => t.role === "user");
    if (
      latestUserTurn &&
      Date.now() - latestUserTurn.timestamp < 12000 &&
      isStandaloneTableRequest(latestUserTurn.content)
    ) {
      const userText = latestUserTurn.content;
      const table = resolveCatalogItem(userText);
      if (table?.subcategory !== "table") {
        traceEntry.executionResult = "blocked_unresolved_standalone_table_request";
        traceCommand(traceEntry as TraceEntry);
        return {
          success: false,
          message:
            "I couldn't match that request to a standalone table in the catalog, so I left the room unchanged.",
          verified: false,
        };
      }

      rawObj.catalogId = table.id;
      delete rawObj.catalogIds;
      delete rawObj.itemType;
      delete rawObj.name;
      delete rawObj.quantity;
      delete rawObj.arrangement;
      delete rawObj.fillSpace;
      delete rawObj.fillWall;
      delete rawObj.targetSurface;
      delete rawObj.widthInches;
      delete rawObj.depthInches;
      delete rawObj.heightInches;
      delete rawObj.scaleFactor;
      delete rawObj.rotation;
      delete rawObj.direction;
      delete rawObj.targetWall;
      delete rawObj.preferredWall;

      const wall = findExplicitWallInText(userText);
      if (wall) {
        rawObj.wall = wall;
        delete rawObj.placement;
      } else {
        delete rawObj.wall;
        rawObj.placement = "center";
      }
    }
  }

  if (options.contextManager) {
    const history = options.contextManager.getContext().conversationHistory;
    const latestUserTurn = [...history].reverse().find((turn) => turn.role === "user");
    if (latestUserTurn && Date.now() - latestUserTurn.timestamp < 12000) {
      const userText = latestUserTurn.content;
      const mutationTools = new Set([
        "add_catalog_object",
        "move_object",
        "update_object",
        "customize_object",
      ]);
      if (
        isChairArrangementRequest(userText) &&
        mutationTools.has(toolName)
      ) {
        const objects = options.dispatcherContext.project?.objects || [];
        const tables = objects.filter(
          (object: any) =>
            object.subcategory === "table" ||
            (object.category === "furniture" &&
              /\btable\b/i.test(String(object.name || ""))),
        );
        const tableStyle = userText
          .toLowerCase()
          .match(/\b(round|oval|bistro|farmhouse|glass)\b/)?.[1];
        const matchingTable =
          tables.length === 1
            ? tables[0]
            : tableStyle
              ? tables.find((object: any) =>
                  String(object.name || "")
                    .toLowerCase()
                    .includes(tableStyle),
                )
              : undefined;
        const countMatch = userText
          .toLowerCase()
          .match(/\b(1|2|3|4|5|6|7|8|9|10|11|12|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:chairs?|seats?)\b/);
        const countWords: Record<string, number> = {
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
        toolName = "arrange_table_seating";
        for (const key of Object.keys(rawObj)) delete rawObj[key];
        if (matchingTable) rawObj.tableTarget = matchingTable.id;
        if (countMatch) {
          rawObj.quantity =
            Number(countMatch[1]) || countWords[countMatch[1]];
        }
      } else if (
        isWindowSideWallArtRequest(userText) &&
        mutationTools.has(toolName)
      ) {
        const objects = options.dispatcherContext.project?.objects || [];
        const artObjects = objects.filter((object: any) =>
          /\b(paintings?|pictures?|wall\s+art|framed\s+art|artwork|canvases?|art)\b/i.test(
            String(object.name || ""),
          ),
        );
        const moveExisting = isMoveWindowSideWallArtRequest(userText);
        const explicitWall =
          userText
            .toLowerCase()
            .match(/\b(north|south|east|west)\s+(?:wall|side)\b/)?.[1];
        const windowSide = /\bright(?:\s+side)?\b/i.test(userText)
          ? "after"
          : /\bleft(?:\s+side)?\b/i.test(userText)
            ? "before"
            : undefined;
        if (moveExisting && artObjects.length !== 1) {
          traceEntry.executionResult = "blocked_ambiguous_wall_art";
          traceCommand(traceEntry as TraceEntry);
          return {
            success: false,
            message:
              artObjects.length === 0
                ? "I couldn't find an existing painting to move; the room was left unchanged."
                : "I found multiple paintings. Select or name the one to move; the room was left unchanged.",
            verified: false,
          };
        }
        for (const key of Object.keys(rawObj)) delete rawObj[key];
        if (moveExisting) {
          toolName = "move_object";
          rawObj.targetName = artObjects[0].id;
          rawObj.besideWindow = true;
        } else {
          toolName = "add_catalog_object";
          rawObj.catalogId = /\bbauhaus|geometric\b/i.test(userText)
            ? "decor-wall-art-bauhaus"
            : /\b(landscape|botanical|nature)\b/i.test(userText)
              ? "decor-wall-art-landscape"
              : "decor-wall-art-abstract";
          rawObj.besideWindow = true;
        }
        if (explicitWall) rawObj.wall = explicitWall;
        if (windowSide) rawObj.windowSide = windowSide;
      }
    }
  }
  traceEntry.tool = toolName;
  traceEntry.rawArgs = rawObj;

  // ── 1. Context Resolution (Pronoun & Deictic Target Enrichment) ────────
  if (
    (toolName === "move_object" || toolName === "update_object" || toolName === "customize_object" || toolName === "delete_object" || toolName === "select_object") &&
    typeof rawObj.targetName === "string" &&
    options.contextManager
  ) {
    const tLower = rawObj.targetName.toLowerCase().trim();
    if (/^(?:it|that|this|last|the last|that one|this one|previous|the previous(?: one| object| item)?|the last one|last one|the last (?:object|item)|the one you (?:just )?added|the new one)$/.test(tLower)) {
      const placed = Array.isArray(options.dispatcherContext.project?.objects)
        ? options.dispatcherContext.project.objects
        : [];
      const resolved = options.contextManager.resolveObjectReference(tLower, placed);
      if (resolved) {
        rawObj.targetName = resolved.id;
      }
    }
  }

  // ── 2. Zod Validation ──────────────────────────────────────────────────
  const validation = safeValidateToolArgs(toolName, rawObj);
  traceEntry.validationResult = validation.success ? "pass" : `fail: ${(validation as any).error}`;

  if (!validation.success) {
    // Some tools have rich fuzzy resolution in the registry; only block hard unknown/invalid tools
    const lenientTools = new Set([
      "add_catalog_object",
      "apply_materials_palette",
      "create_or_resize_room",
      "set_viewport_mode",
    ]);
    if (!lenientTools.has(toolName)) {
      traceCommand({ ...(traceEntry as TraceEntry), executionResult: "blocked_validation_error" });
      return {
        success: false,
        message: `Invalid arguments: ${(validation as any).error}`,
        validationError: (validation as any).error,
        verified: false,
      };
    }
  }

  const validatedArgs = validation.success ? (validation.data as Record<string, unknown>) : rawObj;

  // ── 3. Registry Lookup & Pre-State Check ───────────────────────────────
  const registeredTool = getTool(toolName);
  if (!registeredTool) {
    traceCommand({ ...(traceEntry as TraceEntry), executionResult: "unknown_tool" });
    return { success: false, message: `Unknown tool "${toolName}".`, verified: false };
  }

  const preSnapshot = capturePreSnapshot(options.dispatcherContext.project);

  // ── 4. Dedup Check ─────────────────────────────────────────────────────
  const dedupKey = buildDedupKey(toolName, validatedArgs);
  if (cooldown > 0 && isDuplicateExecution(dedupKey, cooldown)) {
    traceEntry.executionResult = "skipped_dedup";
    traceCommand(traceEntry as TraceEntry);
    return {
      success: true,
      message: "Skipped duplicate: this exact call already succeeded a moment ago, so nothing new was changed.",
      skipped: true,
      verified: true,
    };
  }

  // ── 5. Execute via Centralized Tool Registry ───────────────────────────
  let result: EngineResult;
  try {
    const toolRes = await registeredTool.execute(validatedArgs, options.dispatcherContext);
    const verified = registeredTool.verify
      ? registeredTool.verify(preSnapshot, validatedArgs, options.dispatcherContext, toolRes)
      : toolRes.success;

    // For object add/delete the verify hook inspects the real room state, so a
    // handler that "succeeded" without changing anything is reported as failed
    // instead of letting the assistant claim work that never happened.
    const strictlyVerified =
      Boolean((options.dispatcherContext as any)?.liveProject) &&
      (toolName === "add_catalog_object" || toolName === "delete_object");
    const verificationFailed = strictlyVerified && toolRes.success && !verified;
    result = {
      success: verificationFailed ? false : toolRes.success,
      message: verificationFailed
        ? `FAILED: the room did not change (the editor may be locked or the item could not be placed). Nothing was ${toolName === "delete_object" ? "removed" : "added"}. Handler said: ${toolRes.message}`
        : toolRes.message,
      requiresConfirmation: toolRes.requiresConfirmation,
      userMessage: verificationFailed ? undefined : toolRes.userMessage,
      verified,
    };
  } catch (err: any) {
    if (cooldown > 0) _dedupCache.delete(dedupKey);
    traceEntry.executionResult = `error: ${err?.message ?? "unknown"}`;
    traceEntry.errorInfo = err?.message;
    traceCommand(traceEntry as TraceEntry);
    return {
      success: false,
      message: `Execution error: ${err?.message ?? "unexpected error"}`,
      verified: false,
    };
  }

  if (!result.success && cooldown > 0) _dedupCache.delete(dedupKey);

  // Exact identity changes from the real room state, so later turns can
  // resolve "the last one you added" / "the one you just removed".
  const postObjects: any[] = Array.isArray(options.dispatcherContext.project?.objects)
    ? options.dispatcherContext.project.objects
    : [];
  const preIds = new Set(preSnapshot.objectIds);
  const postIds = new Set(postObjects.map((o: any) => o.id));
  const addedObjects = postObjects.filter((o: any) => !preIds.has(o.id));
  const removedIds = preSnapshot.objectIds.filter((id) => !postIds.has(id));
  result.addedIds = addedObjects.map((o: any) => o.id);
  result.removedIds = removedIds;

  traceEntry.executionResult = result.success
    ? `success (verified=${Boolean(result.verified)})`
    : `fail: ${result.message}`;
  traceCommand(traceEntry as TraceEntry);

  // ── 6. Update Agent Context ────────────────────────────────────────────
  if (result.success && options.contextManager) {
    const ctxMgr = options.contextManager;
    ctxMgr.recordAction(toolName, validatedArgs, {
      ...result,
      message:
        result.message +
        (addedObjects.length ? ` [added ids: ${addedObjects.map((o: any) => o.id).join(", ")}]` : "") +
        (removedIds.length ? ` [removed ids: ${removedIds.join(", ")}]` : ""),
    });

    if (addedObjects.length > 0) {
      // The real newest object, not a guess parsed from the reply text.
      const latestObj = addedObjects[addedObjects.length - 1];
      ctxMgr.setLastCreatedObject(latestObj.id, latestObj.name, String(latestObj.category ?? ""));
      ctxMgr.setEditingContext("object");
    } else if (toolName === "add_catalog_object") {
      ctxMgr.setEditingContext("object");
    } else if (toolName === "select_object") {
      const objects = options.dispatcherContext.project?.objects;
      const selId = options.dispatcherContext.selectedObjectId;
      const matched = Array.isArray(objects) ? objects.find((o: any) => o.id === selId || o.name === validatedArgs.targetName) : null;
      if (matched) ctxMgr.setSelectedObject(matched.id, matched.name);
      ctxMgr.setEditingContext("object");
    } else if (toolName === "create_or_resize_room" || toolName === "toggle_wall") {
      ctxMgr.setEditingContext("room");
    } else if (toolName === "apply_materials_palette") {
      ctxMgr.setEditingContext("materials");
    } else if (toolName === "apply_kitchen_layout") {
      ctxMgr.setEditingContext("layout");
    } else if (
      toolName === "move_object" ||
      toolName === "update_object" ||
      toolName === "customize_object" ||
      toolName === "delete_object"
    ) {
      ctxMgr.setEditingContext("object");
    } else if (toolName === "set_viewport_mode") {
      ctxMgr.setEditingContext("viewport");
    }
  }

  return result;
}

/** Clear the dedup cache (call on session end / room reset). */
export function clearExecutionCache(): void {
  _dedupCache.clear();
  clearRecentActionCache();
}

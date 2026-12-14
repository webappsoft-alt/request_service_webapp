/**
 * Per-turn guards for the chat agent, derived only from the user's own words.
 * They stop the model from changing the room when the user merely asked a
 * question, from undoing more than asked, and make "clear the room" always
 * reach the on-screen confirmation.
 */

const QUESTION_START =
  /^(?:what|why|how|which|where|who|when|is|are|was|were|did|does|do|has|have|can\s+you\s+tell|could\s+you\s+tell|tell\s+me)\b/i;
const ACTION_VERB =
  /\b(?:add|place|put|insert|remove|delete|change|make|move|set|apply|resize|rotate|turn|undo|redo|clear|fill|replace|swap|paint|show|open|zoom|switch|enclose|build)\b/i;
const CATALOG_VERBS = /^(?:show|display|view|browse|list|open)\b/i;
const GENERATION_VERBS = /^(?:generate|create|render|design|make)\b/i;
const IMAGE_EDIT_VERBS =
  /^(?:change|modify|edit|refine|darken|lighten|warm|cool|make)\b/i;
const REQUEST_PREFIX =
  /^(?:(?:please|hey|hi|okay|ok|now|then|also|and|just|so|well|like|go ahead and)\s+)*/i;
/** Words that often sit between "I want" and the verb in spoken / ESL English. */
const INTENT_BRIDGE =
  /(?:\s+(?:you\s+to|to|that(?:\s+you(?:\s+to)?)?|for\s+(?:you|me)\s+to|me\s+to|please|just|like|wanna))*\s*/i;
const AMBIGUOUS_TRANSCRIPT =
  /\b(?:for boys|world designs?|run design|close (?:the\s+)?room)\b/i;
const PLACEABLE_OBJECT =
  /\b(?:refrigerators?|fridges?|cabinets?|cupboards?|doors?|windows?|sinks?|islands?|microwaves?|dishwashers?|ovens?|ranges?|stoves?|hoods?|chimneys?|vanit(?:y|ies)|toilets?|tubs?|bathtubs?|showers?|tables?|chairs?|stools?|plants?|paintings?|mirrors?|rugs?|faucets?|countertops?|hoods?)\b/i;
const WANT_PHRASE =
  /\b(?:i want|i need|i would like|i'd like|i wanna|id like)\b/i;

const MUTATION_VERBS_BY_TOOL: Record<string, RegExp> = {
  add_catalog_object: /^(?:add|place|put|insert|create|build)\b/i,
  add_suite_preset: /^(?:add|place|put|insert|create|build)\b/i,
  add_wall_opening: /^(?:add|place|put|insert|create|build)\b/i,
  apply_generated_image: /^(?:apply|use|place|put|save)\b/i,
  apply_kitchen_layout: /^(?:apply|use|switch|change|replace|create|build|make)\b/i,
  apply_materials_palette: /^(?:apply|change|make|set|paint|replace|restyle)\b/i,
  apply_template: /^(?:apply|use|load|replace|create|build|start)\b/i,
  arrange_table_seating: /^(?:arrange|place|add|move|put|set)\b/i,
  clear_room: /^(?:clear|reset|empty|wipe)\b/i,
  create_or_resize_room: /^(?:create|resize|change|make|set|enclose|build)\b/i,
  customize_object: /^(?:adjust|change|make|set|apply|paint|restyle|keep|leave|move|shift|reposition|customize)\b/i,
  delete_object: /^(?:remove|delete|erase|clear|take|replace)\b/i,
  duplicate_object: /^(?:duplicate|copy|add)\b/i,
  manage_opening: /^(?:add|update|change|resize|move|delete|remove|open|close|set)\b/i,
  move_object: /^(?:move|put|place|adjust|shift|relocate|reposition)\b/i,
  toggle_wall: /^(?:open|close|toggle|remove|add|hide|show|make|turn)\b/i,
  undo_redo: /^(?:undo|redo|revert|go back)\b/i,
  update_object: /^(?:change|make|set|resize|rotate|turn|increase|decrease|update|keep|leave)\b/i,
};
const UI_ACTION_VERBS: Record<string, RegExp> = {
  navigate_studio_tab: /^(?:open|navigate|switch|go)\b/i,
  select_object: /^select\b/i,
  set_3d_camera: /^(?:show|set|change|move|rotate|zoom|switch)\b/i,
  set_viewport_mode: /^(?:show|set|switch|change|open|zoom|toggle|fit|turn)\b/i,
};
const CATALOG_CATEGORY_TERMS: Record<string, RegExp> = {
  templates: /\b(?:room|kitchen|bathroom)\s+(?:design|template|layout)|\btemplates?\b/i,
  kitchen_templates: /\bkitchen\b/i,
  bathroom_templates: /\bbathroom\b/i,
  layouts: /\blayouts?\b/i,
  walls: /\bwalls?\b/i,
  wall_designs: /\bwalls?\b.*\b(?:design|texture|finish|pattern|tile)s?\b|\b(?:design|texture|finish|pattern|tile)s?\b.*\bwalls?\b/i,
  wall_colors: /\bwalls?\b.*\b(?:color|paint|swatch)s?\b|\b(?:color|paint|swatch)s?\b.*\bwalls?\b/i,
  wall_suites: /\bwalls?\b/i,
  flooring: /\b(?:floor|flooring)\b.*\b(?:design|finish|color|material|option)s?\b|\b(?:design|finish|color|material|option)s?\b.*\b(?:floor|flooring)\b|\bshow\b.*\bflooring\b/i,
  ceiling: /\bceiling\b/i,
  chimneys: /\b(?:chimney|hood)\b/i,
  wall_cabinets: /\b(?:upper|wall|overhead)\s+cabinets?\b/i,
  base_cabinets: /\b(?:(?:base|lower)\s+)?cabinets?\b/i,
  cabinet_finishes: /\b(?:cabinet|door)\b.*\b(?:finish|color|theme|style|swatch)s?\b|\b(?:finish|color|theme|style|swatch)s?\b.*\b(?:cabinet|door)\b/i,
  cabinet_colors: /\bcabinet\b.*\b(?:color|swatch)s?\b|\b(?:color|swatch)s?\b.*\bcabinet\b/i,
  cabinet_themes: /\b(?:cabinet|door)\b.*\b(?:theme|style|design)s?\b|\b(?:theme|style|design)s?\b.*\b(?:cabinet|door)\b/i,
  countertops: /\bcounter\s*tops?\b/i,
  hardware: /\b(?:hardware|handles?|pulls?)\b/i,
  appliances: /\b(?:appliance|refrigerator|fridge|microwave|range|oven|stove|dishwasher)\b/i,
  sinks: /\b(?:sink|faucet)\b/i,
  bathroom: /\b(?:bathroom|vanit(?:y|ies)|toilet|tub|shower)\b/i,
  chairs: /\b(?:chair|stool|seating)\b/i,
  tables: /\btable\b/i,
  dining_sets: /\b(?:dining|table|chair|set)\b/i,
  furniture: /\bfurniture\b/i,
  decor: /\b(?:decor(?:ation)?s?|plant|tree|bonsai|herb|greenery|vase|flower|urn|painting|picture|canvas|wall\s*art|print|artwork|fruit\s*bowl|centerpiece|candle|serving\s*board|cutting\s*board|cookware|pot\s*rack|spice|canister|utensil|mirror|shelf|shelves|rug|runner)\b/i,
  decor_wall_art: /\b(?:painting|picture|canvas|wall\s*art|print|artwork)\b/i,
  decor_plants: /\b(?:plant|tree|bonsai|herb|greenery)\b/i,
  decor_vases: /\b(?:vase|flower|urn)\b/i,
  decor_tabletop: /\b(?:fruit\s*bowl|centerpiece|candle|serving\s*board|cutting\s*board)\b/i,
  decor_kitchen: /\b(?:cookware|pot\s*rack|spice|canister|utensil)\b/i,
  decor_mirrors: /\bmirror\b/i,
  decor_shelves: /\b(?:wall|display)\s+shel(?:f|ves)\b/i,
  decor_rugs: /\b(?:rug|runner)\b/i,
  doors: /\bdoor\b/i,
  windows: /\bwindow\b/i,
  doors_windows: /\b(?:door|window)\b/i,
  item_customizer: /\b(?:customiz|options?\s+for|selected\s+item)\b/i,
};

function hasDirectRequest(
  text: string,
  verbPattern: RegExp,
): boolean {
  const clauses = text
    .split(/(?<=[.!?])\s+|\s+(?:and then|then)\s+/i)
    .map((clause) => clause.trim())
    .filter(Boolean);

  return clauses.some((clause) => {
    if (/^(?:what if|suppose|imagine|do you think|should (?:i|we)|i(?:'m| am) thinking|i(?:'m| am) considering|i wonder)\b/i.test(clause)) {
      return false;
    }

    const request = clause.replace(REQUEST_PREFIX, "");
    if (/^(?:don't|do not|never|not)\b/i.test(request)) return false;
    if (verbPattern.test(request)) return true;

    const askedDirectly = new RegExp(
      `\\b(?:can|could|would|will)\\s+you(?:\\s+please)?\\s+${verbPattern.source.slice(1, -2)}`,
      "i",
    );
    if (askedDirectly.test(clause)) return true;

    const statedIntent = new RegExp(
      `\\b(?:i want|i need|i would like|i'd like|i wanna|id like)${INTENT_BRIDGE.source}${verbPattern.source.slice(1, -2)}`,
      "i",
    );
    if (statedIntent.test(clause)) return true;

    const verbAnywhere = new RegExp(`\\b${verbPattern.source.slice(1, -2)}\\b`, "i");
    if (WANT_PHRASE.test(clause) && verbAnywhere.test(clause)) return true;

    return false;
  });
}

function hasWantedPlacement(text: string): boolean {
  if (!WANT_PHRASE.test(text) || !PLACEABLE_OBJECT.test(text)) return false;
  if (/^(?:what|why|how|which|where|who|when|do you think|should (?:i|we)|i(?:'m| am) thinking)\b/i.test(text.trim())) {
    return false;
  }
  return true;
}

/** True when a tool result is an internal gate, not a user-facing error. */
export function isInternalAgentRefusal(message: string | null | undefined): boolean {
  return /^NOT EXECUTED\b/i.test(String(message || "").trim());
}

/**
 * Voice/chat must never speak or display the internal "NOT EXECUTED" text.
 * The model still gets a clear instruction to ask a short question instead.
 */
export function sanitizeToolResultForModel(
  output: Record<string, unknown>,
): Record<string, unknown> {
  if (!isInternalAgentRefusal(String(output?.message || ""))) return output;
  return {
    ...output,
    success: false,
    skipped: true,
    message:
      "This action did not run. Ask one short friendly clarifying question about what they want. Never mention internal refusals or policies, and do not claim the room changed.",
  };
}

/**
 * Refuse voice tool calls unless the current user turn directly asks for the
 * corresponding operation. Questions and hypothetical discussion are not
 * authorization to mutate the room.
 */
export function voiceToolNotAuthorized(
  toolName: string,
  userText: string | null | undefined,
  args?: Record<string, unknown>,
): string | null {
  const text = String(userText || "").trim();
  if (!text) {
    return "NOT EXECUTED: the user's current request is unavailable. Ask what action they want before changing the room.";
  }
  if (AMBIGUOUS_TRANSCRIPT.test(text)) {
    return "NOT EXECUTED: the transcript is ambiguous. Ask the user to repeat or clarify the object or action before proceeding.";
  }

  if (toolName === "show_catalog_shelf") {
    const category = String(args?.category || "");
    const categoryTerms = CATALOG_CATEGORY_TERMS[category];
    const asksUpperCabinets = /\b(?:upper|wall|overhead)\s+cabinets?\b/i.test(text);
    const asksBaseCabinets = /\b(?:base|lower)\s+cabinets?\b/i.test(text);
    const cabinetTypeMismatch =
      (category === "wall_cabinets" && asksBaseCabinets && !asksUpperCabinets) ||
      (category === "base_cabinets" && asksUpperCabinets && !asksBaseCabinets);
    if (!categoryTerms || !categoryTerms.test(text) || cabinetTypeMismatch) {
      return "NOT EXECUTED: the requested catalog category does not match the user's words. Ask which category they meant instead of showing a different one.";
    }
    const browseRequest =
      hasDirectRequest(text, CATALOG_VERBS) ||
      /^(?:what|which)\b.*\b(?:available|do you have|options?|designs?|styles?)\b/i.test(
        text,
      );
    return browseRequest
      ? null
      : "NOT EXECUTED: the user did not ask to browse a catalog. Answer their question or clarify what they want to see.";
  }

  if (toolName === "generate_design_image") {
    const requestedGeneration =
      hasDirectRequest(text, GENERATION_VERBS) ||
      (args?.editPrevious === true && hasDirectRequest(text, IMAGE_EDIT_VERBS));
    return requestedGeneration
      ? null
      : "NOT EXECUTED: the user did not explicitly ask to generate an image. Ask what design they want generated.";
  }

  const uiVerbPattern = UI_ACTION_VERBS[toolName];
  if (uiVerbPattern) {
    return hasDirectRequest(text, uiVerbPattern)
      ? null
      : "NOT EXECUTED: the user did not request this interface action.";
  }

  if (toolName === "validate_design") {
    return /\b(?:check|validate|review|inspect|is there|are there|how much|how many|how wide|how large|what is the)\b/i.test(
      text,
    )
      ? null
      : "NOT EXECUTED: the user did not ask for a design check.";
  }

  const mutationVerbPattern = MUTATION_VERBS_BY_TOOL[toolName];
  const placementTool =
    toolName === "add_catalog_object" ||
    toolName === "add_suite_preset" ||
    toolName === "add_wall_opening";
  const authorized =
    (mutationVerbPattern && hasDirectRequest(text, mutationVerbPattern)) ||
    (placementTool && hasWantedPlacement(text));
  if (!authorized) {
    const quoted = JSON.stringify(text.length > 120 ? `${text.slice(0, 117)}...` : text);
    return `NOT EXECUTED: the user's words ${quoted} do not explicitly request this room change. Answer the question or ask for clear instructions before acting.`;
  }

  return null;
}

/** "What did you just change?" — a question with no requested action. */
export function isPureQuestion(text: string): boolean {
  const t = String(text || "").trim();
  // "Did you add the sink? If not, add it." contains a real request.
  const sentences = t.split(/(?<=[.?!])\s+/).filter(Boolean);
  if (sentences.length > 1) return sentences.every((x) => isPureQuestion(x));
  if (!QUESTION_START.test(t)) return false;
  // "What did you just change?" / "Did you add the sink?" ask about the past.
  if (/\b(?:did|have|has)\s+(?:you|it|we|i|luma)\b/i.test(t)) return true;
  return !ACTION_VERB.test(t);
}

/** How many undo/redo steps the user asked for ("undo" = 1, "undo twice" = 2). */
export function requestedHistorySteps(text: string): number {
  const m = String(text || "")
    .toLowerCase()
    .match(/\b(?:undo|redo|go\s+back)\b.*?\b(\d+|two|three|four|five|twice|thrice)\b/);
  const words: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, twice: 2, thrice: 3 };
  if (!m) return 1;
  return Math.min(10, Number(m[1]) || words[m[1]] || 1);
}

const REMOVAL_INTENT =
  /\b(?:remove|removing|delete|deleting|erase|get\s+rid|rid\s+of|take\s+(?:\w+\s+){0,4}?(?:out|away|off|down)|clear|empty|discard|eliminate|drop|replace|swap|switch\s+out|instead\s+of|no\s+more|(?:don'?t|do\s+not)\s+(?:want|need|like)|without|start\s+over|from\s+scratch|reset|wipe|trash|scrap|lose\s+the|undo|fewer|less\s+cabinets?)\b/i;
const TEMPLATE_INTENT =
  /\b(?:template|layout|start\s+over|from\s+scratch|replace|reset|scrap|fresh|new\s+(?:kitchen|bathroom|bath|room|design|plan)|redo\s+(?:the\s+)?(?:whole\s+)?(?:room|kitchen|bathroom|design))\b/i;

/**
 * Tool calls that would remove items the user placed are only allowed when the
 * user's own words ask for a removal / replacement. Returns the refusal
 * message for the model, or null when the call may run.
 * ("create some wall designs" once made the model delete the wall cabinets.)
 */
export function removalNotRequested(
  toolName: string,
  args: Record<string, unknown> | undefined,
  userText: string | null | undefined,
): string | null {
  const text = String(userText || "").trim();
  if (!text) return null;
  const quoted = JSON.stringify(text.length > 160 ? `${text.slice(0, 157)}...` : text);
  if (toolName === "delete_object" && !REMOVAL_INTENT.test(text)) {
    return `NOT EXECUTED: the user said ${quoted}, which does not ask to remove anything, so nothing was removed. Do exactly what they asked instead (e.g. "wall designs" means the wall surface finish: apply_materials_palette wallDesign or show_catalog_shelf "wall_designs", never wall cabinets). If you are unsure, show the closest catalog shelf.`;
  }
  if (toolName === "apply_template" && args?.replaceExisting === true && !TEMPLATE_INTENT.test(text)) {
    return `NOT EXECUTED: the user said ${quoted}, which does not ask to replace their layout, so the room was kept as is. Restyle with apply_materials_palette / customize_object, or do exactly what they asked.`;
  }
  return null;
}

/** "Clear the room", "please reset my kitchen", "empty the canvas". */
export function asksToClearRoom(text: string): boolean {
  return /^(?:please\s+|can\s+you\s+|could\s+you\s+)?(?:clear|reset|empty|wipe)\s+(?:out\s+)?(?:the\s+|my\s+|this\s+)?(?:whole\s+|entire\s+)?(?:room|canvas|design|floor\s*plan|kitchen|bathroom|layout)\b/i.test(
    String(text || "").trim(),
  );
}

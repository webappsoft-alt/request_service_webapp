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
  args: Record<string, any> | undefined,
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

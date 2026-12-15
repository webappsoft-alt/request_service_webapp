/**
 * Per-turn safety backstops for the agent, derived only from the user's own words.
 *
 * Understanding WHAT the user wants is the model's job: people phrase requests
 * in endless ways, so no word list can authorize them. These guards only catch
 * the few cases where a room change is clearly NOT what the user asked for:
 *   - the turn is a question, hypothetical or advice request ("what if we move
 *     it?", "which sink should I add?") or an explicit "don't ...";
 *   - something would be deleted although the user never asked to remove,
 *     replace or clear anything (the costliest mistake: lost work);
 *   - a whole layout would be replaced when the user only asked to restyle.
 * Everything else is left to the model, so normal requests are never refused.
 */

/** Read-only tools: browsing, camera and checks never change the room. */
const READ_ONLY_TOOLS = new Set([
  "show_catalog_shelf",
  "set_viewport_mode",
  "set_3d_camera",
  "navigate_studio_tab",
  "select_object",
  "validate_design",
]);

const QUESTION_START =
  /^(?:what|why|how|which|where|who|when|is|are|was|were|did|does|do|has|have|can\s+you\s+tell|could\s+you\s+tell|tell\s+me)\b/i;
const CAPABILITY_QUESTION_START =
  /^(?:(?:can|could|would)\s+you(?:\s+please)?\s+(?:be\s+)?able\s+to|are\s+you(?:\s+please)?\s+able\s+to|(?:can|could)\s+you\s+(?:tell|explain|describe)\s+me\s+(?:what|which|whether)|what\s+(?:can|could)\s+you\s+(?:generate|create|design)|what\s+(?:types?|kinds?)\b.*\bcan\s+you\b)/i;
const POLITE_QUESTION_START =
  /^(?:can|could|would)\s+you(?:\s+please)?\s+(?=(?:what|why|how|which|where|who|when|is|are|was|were|did|does|do|has|have)\b)/i;
const ACTION_VERB =
  /\b(?:add|place|put|insert|remove|delete|change|make|move|set|apply|resize|rotate|turn|undo|redo|clear|fill|replace|swap|paint|show|open|zoom|switch|enclose|build|increase|decrease|reduce|enlarge|shrink|extend|expand|widen|lengthen|shorten|raise|lower|flip|mirror|center|align)\b/i;

/**
 * Typo tolerance for the keyword backstops below. Users type fast ("increaeee
 * the lenght", "delte the fridge", "chnage the flor"); the model understands
 * those, so these guards must not refuse them either. A word matches a
 * keyword when it is within one typo (two for long words), counting a swap of
 * neighbouring letters as one typo. Short keywords (add, put, set) only match
 * exactly: one typo away from them is a different common word.
 */
const FUZZY_ACTION_WORDS = [
  "change", "place", "insert", "remove", "delete", "resize", "rotate", "replace",
  "increase", "decrease", "reduce", "enlarge", "shrink", "extend", "expand",
  "widen", "lengthen", "shorten", "paint", "apply", "switch", "build", "enclose",
];
const FUZZY_REMOVAL_WORDS = ["remove", "delete", "erase", "discard", "eliminate", "replace"];
/** Real words one typo away from a keyword, which must not count as it. */
const FUZZY_NOT_A_TYPO = new Set(["clean", "plate", "plane", "peace", "apple", "guild", "point", "remote", "related", "relate", "length", "lengths", "shorter", "wider", "widest", "ranges", "orange", "branch", "stretch", "widely", "insect", "insects"]);

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** True when some word in `text` is a likely misspelling of one of `keywords`. */
export function hasFuzzyWord(text: string, keywords: readonly string[]): boolean {
  const words = String(text || "")
    .toLowerCase()
    .replace(/(\p{L})\1{2,}/gu, "$1$1") // "increaeee" -> "increaee"
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 4 && !FUZZY_NOT_A_TYPO.has(w));
  return words.some((w) =>
    keywords.some((k) => {
      const max = k.length >= 7 ? 2 : 1;
      // Allow inflections: "deleting", "changed", "increased".
      const stem = w.replace(/(?:ing|ed|es|s)$/, "");
      return editDistance(w, k, max) <= max || (stem.length >= 4 && editDistance(stem, k, max) <= max);
    }),
  );
}

const hasActionVerb = (text: string) => ACTION_VERB.test(text) || hasFuzzyWord(text, FUZZY_ACTION_WORDS);
const GENERATION_VERBS = /^(?:generate|create|render|design|make)\b/i;
const IMAGE_EDIT_VERBS =
  /^(?:change|modify|edit|refine|darken|lighten|warm|cool|make)\b/i;
/** Filler before the real request: "please, ", "okay so ", "Luma, ". */
const REQUEST_PREFIX =
  /^(?:(?:please|hey|hi|okay|ok|now|then|also|and|just|so|well|like|go ahead and|luma)[\s,.;:!-]+)*/i;

/** Grammatical forms of "this is not a request" (a closed set, not phrasings). */
const HYPOTHETICAL_START =
  /^(?:what\s+if|suppose|supposing|imagine|hypothetically|do\s+you\s+think|should\s+(?:i|we)|would\s+it|i(?:'m|\s+am)\s+(?:thinking|considering|wondering|not\s+sure)|i\s+wonder|i\s+was\s+wondering|maybe\s+(?:later|someday))\b/i;
const ADVICE_IN_QUESTION = /\b(?:should\s+(?:i|we)|would\s+(?:it|that|this|they)\s+(?:look|fit|work)|is\s+it\s+(?:better|ok|okay)|do\s+you\s+(?:think|recommend|suggest))\b/i;
/** Polite request forms that look like questions but ask for an action. */
const POLITE_REQUEST =
  /\b(?:can|could|would|will)\s+you\b|\bplease\b|^(?:how\s+about|why\s+don'?t\s+you|why\s+not)\b|\b(?:i\s+want|i\s+need|i'?d\s+like|i\s+would\s+like|i\s+wanna|let'?s)\b/i;
const NEGATED_START = /^(?:don'?t|do\s+not|never|no\s+need\s+to|not\s+yet|wait|hold\s+on)\b/i;

function stripFiller(text: string): string {
  return text.trim().replace(REQUEST_PREFIX, "");
}

/** Split "don't add the sink yet, just tell me ..." into its clauses. */
function clausesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?;])\s+|,\s*|\s+(?:and then|then|but|instead)\s+/i)
    .map((c) => stripFiller(c))
    .filter(Boolean);
}

export function isCapabilityQuestion(text: string | null | undefined): boolean {
  const clauses = clausesOf(String(text || ""));
  return clauses.length > 0 && clauses.every((clause) => CAPABILITY_QUESTION_START.test(clause));
}

/**
 * True when no part of the utterance asks for a change: questions, advice,
 * hypotheticals and negations. Anything with a direct or polite request in it
 * ("could you move it?", "which one? add the first") is NOT a non-request.
 */
export function isNonRequest(text: string): boolean {
  const clauses = clausesOf(text);
  if (clauses.length === 0) return true;
  return clauses.every((clause) => {
    if (HYPOTHETICAL_START.test(clause)) return true;
    if (NEGATED_START.test(clause)) return true;
    if (CAPABILITY_QUESTION_START.test(clause)) return true;
    if (/^(?:can|could)\s+you\s+(?:tell|explain|describe|remind)\b/i.test(clause)) return true;
    if (POLITE_QUESTION_START.test(clause)) return true;
    if (/^(?:can|could|would|will)\s+you\b/i.test(clause) && !ADVICE_IN_QUESTION.test(clause)) return false;
    if (QUESTION_START.test(clause) || /\?\s*$/.test(clause)) {
      if (POLITE_REQUEST.test(clause) && !ADVICE_IN_QUESTION.test(clause)) return false;
      if (ADVICE_IN_QUESTION.test(clause)) return true;
      // "what did you add?" asks about the past; "what's the price?" has no action.
      if (/\b(?:did|have|has)\s+(?:you|it|we|i|luma)\b/i.test(clause)) return true;
      return QUESTION_START.test(clause) || !hasActionVerb(clause);
    }
    // Statements without any request ("ok", "thanks") are filtered upstream;
    // every other statement is treated as a possible request.
    return false;
  });
}

/**
 * "Change it to a darker blue" while a generated image is being edited: a
 * direct generation / edit instruction (not a question, not a placement).
 */
export function isImageEditRequest(text: string | null | undefined): boolean {
  const clauses = clausesOf(String(text || ""));
  return clauses.some(
    (c) =>
      !NEGATED_START.test(c) &&
      !HYPOTHETICAL_START.test(c) &&
      (GENERATION_VERBS.test(c) ||
        IMAGE_EDIT_VERBS.test(c) ||
        /^(?:can|could|would|will)\s+you(?:\s+please)?\s+(?:generate|create|render|design|make|change|modify|edit|refine|darken|lighten)\b/i.test(c) ||
        /\b(?:i\s+want|i\s+need|i'?d\s+like|i\s+would\s+like)\s+(?:you\s+to\s+|to\s+)?(?:generate|create|render|design|make|change|modify|edit|refine)\b/i.test(c)),
  );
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
 * Backstop for tool calls: returns a refusal for the model, or null when the
 * call may run. Read-only tools always run; a room change is refused only when
 * the user's turn is clearly not a request, or would delete / replace work the
 * user never asked to remove.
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
  if (READ_ONLY_TOOLS.has(toolName)) return null;
  if (isNonRequest(text)) {
    return "NOT EXECUTED: the user asked a question or talked about an idea; they did not ask for a change. Answer them, or ask whether they want it done.";
  }
  return removalNotRequested(toolName, args, text);
}

/** "What did you just change?" — a question with no requested action. */
export function isPureQuestion(text: string): boolean {
  const t = String(text || "").trim();
  // "Did you add the sink? If not, add it." contains a real request.
  const sentences = t.split(/(?<=[.?!])\s+/).filter(Boolean);
  if (sentences.length > 1) return sentences.every((x) => isPureQuestion(x));
  if (isCapabilityQuestion(t)) return true;
  if (!QUESTION_START.test(t) && !POLITE_QUESTION_START.test(t)) return false;
  // "What did you just change?" / "Did you add the sink?" ask about the past.
  if (/\b(?:did|have|has)\s+(?:you|it|we|i|luma)\b/i.test(t)) return true;
  return !hasActionVerb(t.replace(POLITE_QUESTION_START, ""));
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
  /\b(?:remove|removing|removed|delete|deleting|erase|get\s+rid|rid\s+of|ditch|toss|nix|dump|bin|axe|kill|lose|cut|pull\s+out|take\s+out|no\s+longer|don'?t\s+need|not\s+needed|without\s+the|take\s+(?:\w+\s+){0,4}?(?:out|away|off|down)|clear|empty|discard|eliminate|drop|replace|swap|switch\s+out|instead\s+of|no\s+more|(?:don'?t|do\s+not)\s+(?:want|need|like)|without|start\s+over|from\s+scratch|reset|wipe|trash|scrap|lose\s+the|undo|fewer|less\s+cabinets?)\b/i;
// Removal words in other languages the assistant speaks, so "fridge hata do"
// or "quita la nevera" count as removal requests too.
const REMOVAL_INTENT_OTHER =
  /\b(?:hata|hatao|hatado|hatain|nikal|nikalo|nikaal|nikaalo|khatam|mita|mitao|quita|quitar|qu[ií]talo|elimina|eliminar|borra|borrar|saca|sacar|supprime[rz]?|enl[eè]ve[rz]?|retire[rz]?|entfern\w*|l[öo]sch\w*|rimuovi|togli|cancella|remova|remover|apague)\b/i;
// Words in a non-Latin script (Urdu, Hindi, Arabic, Chinese...): the English
// word checks cannot read them, so the model's understanding decides.
const NON_LATIN_LETTER = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;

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
  if (NON_LATIN_LETTER.test(text)) return null;
  if (toolName === "delete_object" && !REMOVAL_INTENT.test(text) && !REMOVAL_INTENT_OTHER.test(text) && !hasFuzzyWord(text, FUZZY_REMOVAL_WORDS)) {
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

import { isCapabilityQuestion } from "./turn-guards";

/**
 * How many design images a request asks for.
 *
 * - An explicit number ("generate 2 door designs", "show me four options")
 *   gives that many, capped at MAX_DESIGN_IMAGES.
 * - A plural request without a number ("generate ceiling designs", "some
 *   door ideas") gives DEFAULT_PLURAL_IMAGES.
 * - Anything else is a single image.
 */
export const MAX_DESIGN_IMAGES = 4;
export const DEFAULT_PLURAL_IMAGES = 3;

export interface ImageCountResult {
  count: number;
  /** "explicit" number, "plural" wording, "singular" wording, or "none" when the text is not an image request. */
  source: "explicit" | "plural" | "singular" | "none";
  /** The number the user asked for before the cap, when explicit. */
  requested?: number;
}

export interface ImageGenerationRequest {
  prompt: string;
  itemType?: string;
  title?: string;
  count?: number;
}

export interface NormalizedImageGenerationRequest extends ImageGenerationRequest {
  count: number;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, single: 1, two: 2, pair: 2, couple: 2, three: 3, few: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12,
};

// Words after a number that make it a measurement, not a count.
const UNIT = /^(?:"|''|'|inch(?:es)?|in\.?|ft\.?|feet|foot|cm|mm|m|meters?|metres?|x|×|by|panels?|lite|light|drawers?|%|percent|degrees?|tone|seater|burner|bulb|tier)$/i;

const VERB = /\b(?:generate|create|design|render|draw|make|show(?:\s+me)?|give\s+me|produce|imagine|come\s+up\s+with|suggest|visuali[sz]e)\b/i;

// Plural endings that are not plurals.
const NOT_PLURAL = new Set([
  "glass", "gas", "canvas", "lens", "chassis", "series", "species", "this", "its", "is", "was", "has",
  "us", "plus", "bus", "always", "across", "brass", "moss", "gloss", "matte", "less", "boss", "dress",
  "access", "process", "mattress", "stainless", "seamless", "timeless", "minimalist", "rustic", "class",
]);

// Head noun ends at the first word that starts a modifier clause.
const CLAUSE_BREAK = /\b(?:with|for|in|on|at|that|which|to|using|like|matching|inspired|featuring|where|so|but|and|or|from|made)\b|[,.;:!?]/i;

function clampCount(n: number): number {
  return Math.max(1, Math.min(MAX_DESIGN_IMAGES, Math.round(n)));
}

function isPluralWord(word: string): boolean {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length < 3 || NOT_PLURAL.has(w)) return false;
  if (w.endsWith("ss") || w.endsWith("us") || w.endsWith("is")) return false;
  return w.endsWith("s");
}

export function resolveImageCount(text: string | undefined | null): ImageCountResult {
  const raw = (text || "").replace(/\s+/g, " ").trim();
  if (!raw) return { count: 1, source: "none" };
  const verb = VERB.exec(raw);
  if (!verb) return { count: 1, source: "none" };

  // What follows the verb up to the first modifier clause: "generate
  // [3 modern door designs] for the hallway".
  let head = raw.slice(verb.index + verb[0].length).trim();
  // "a couple of designs", "a few of them": keep the quantifier phrase whole.
  head = head.replace(/\b(couple|few|pair|dozen|set)\s+of\b/i, "$1");
  const brk = CLAUSE_BREAK.exec(head);
  if (brk) head = head.slice(0, brk.index);
  const words = head.split(" ").filter(Boolean);
  if (words.length === 0) return { count: 1, source: "none" };

  for (let i = 0; i < words.length; i++) {
    const w = words[i].toLowerCase().replace(/[^a-z0-9]/g, "");
    const n = /^\d+$/.test(w) ? Number(w) : NUMBER_WORDS[w];
    if (n === undefined || n < 1) continue;
    const next = words[i + 1] || "";
    if (UNIT.test(next) || /^\d/.test(next) || /["']$/.test(words[i])) continue; // 36" door, 2 x 4
    // "one door" / "a single door" is singular; any count followed by the
    // item within a few words is the number of images.
    const rest = words.slice(i + 1, i + 5);
    if (n === 1) return { count: 1, source: "singular", requested: 1 };
    if (rest.length === 0 || rest.some(isPluralWord) || /^(?:options?|versions?|variations?|designs?|images?|ideas?|concepts?)$/i.test(rest[0] || "")) {
      return { count: clampCount(n), source: "explicit", requested: n };
    }
  }

  if (/\b(?:some|several|multiple|various|different|few|couple|options|variations|alternatives)\b/i.test(head)) {
    return { count: DEFAULT_PLURAL_IMAGES, source: "plural" };
  }
  const last = words[words.length - 1];
  if (isPluralWord(last)) return { count: DEFAULT_PLURAL_IMAGES, source: "plural" };
  return { count: 1, source: "singular" };
}

// "3 door designs", "several images of", "two different options": a count
// (or quantifier) followed within a few words by an image/design noun.
const MULTIPLE_PHRASE =
  /\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten|twelve|dozen|several|multiple|various|a\s+few|few|a\s+couple\s+of|a\s+couple|couple\s+of|a\s+pair\s+of|some)\s+((?:[a-z-]+\s+){0,5}?)(images|pictures|photos|renders|renderings|designs|options|variations|versions|ideas|concepts|alternatives|looks)\b/gi;

/**
 * The prompt for ONE image of a multi-image request. Wording that asks for
 * several designs ("3 door designs") is rewritten to a single design, so the
 * image model does not draw a grid of variations inside one picture.
 */
export function toSingleDesignPrompt(prompt: string): string {
  return prompt
    .replace(MULTIPLE_PHRASE, (_m, middle: string, noun: string) => {
      const singular = noun.toLowerCase().replace(/s$/, "");
      return `one ${middle || ""}${singular}`;
    })
    // "backsplash design options", "door design ideas": no count, still a set.
    .replace(/\bdesign\s+(?:options|variations|alternatives|concepts|ideas|versions)\b/gi, "design")
    .replace(/\b(?:each|every one|all)\s+(?:of\s+)?(?:them|the\s+(?:images|designs|options))\b/gi, "it")
    .replace(/\bside[\s-]+by[\s-]+side\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Direction for each option of a set, without mentioning the others. Each one
 * changes things that show in the picture (colour, pattern, material, form),
 * so options of a surface or artwork do not come out near-identical.
 */
export const DESIGN_OPTION_DIRECTIONS = [
  "classic and light: a traditional take in pale, soft colours with simple, regular forms or pattern",
  "bold and contemporary: a deep or saturated contrasting colour palette with a modern, graphic form or pattern",
  "warm and natural: earthy tones with natural materials and visible texture (wood, stone, clay, linen), organic forms",
  "minimal and refined: monochrome or two-tone, fine detailing, slim proportions, a sleek modern form or pattern",
];

export function resolveImageOptionIndex(text: string, count: number): number | null {
  if (count < 1) return null;
  const t = (text || "").toLowerCase();
  if (/\b(?:bottom|lowest|last)\s+(?:design|image|picture|option|one)\b/.test(t)) {
    return count - 1;
  }
  if (/\b(?:top|uppermost|upper|first)\s+(?:design|image|picture|option|one)\b/.test(t)) {
    return 0;
  }

  const words: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    first: 1,
    second: 2,
    third: 3,
    fourth: 4,
    "1st": 1,
    "2nd": 2,
    "3rd": 3,
    "4th": 4,
  };
  const match =
    /\b(?:option|design|image|picture|version|number|no\.?|#)\s*#?\s*(\d|one|two|three|four)\b/.exec(t) ||
    /\b(first|second|third|fourth|1st|2nd|3rd|4th)\b/.exec(t);
  if (match) {
    const option = /^\d$/.test(match[1]) ? Number(match[1]) : words[match[1]];
    if (option >= 1 && option <= count) return option - 1;
  }
  if (/\blast\s+(?:one|option|design|image)\b/.test(t)) return count - 1;
  return null;
}

/** One option's prompt: the direction goes first so a long request cannot drown it out. */
export function designOptionPrompt(prompt: string, index: number, maxLength = 1000): string {
  const direction = DESIGN_OPTION_DIRECTIONS[index % DESIGN_OPTION_DIRECTIONS.length];
  const single = toSingleDesignPrompt(prompt) || prompt;
  return `Style direction: ${direction}. ${single}`.slice(0, maxLength);
}

/**
 * Final image count: the user's own wording wins; the model's `count` is
 * used only when the text is not a recognisable image request (e.g. a
 * paraphrased voice turn). Edits are always one image.
 */
export function decideImageCount(opts: {
  userText?: string | null;
  modelCount?: number;
  isEdit?: boolean;
}): ImageCountResult {
  if (opts.isEdit) return { count: 1, source: "singular" };
  const fromText = resolveImageCount(opts.userText);
  if (fromText.source !== "none") return fromText;
  if (typeof opts.modelCount === "number" && Number.isFinite(opts.modelCount) && opts.modelCount >= 1) {
    return {
      count: clampCount(opts.modelCount),
      source: opts.modelCount > 1 ? "explicit" : "singular",
      requested: Math.round(opts.modelCount),
    };
  }
  return { count: 1, source: "none" };
}

export function normalizeImageGenerationRequests(
  requests: readonly ImageGenerationRequest[],
): {
  requests: NormalizedImageGenerationRequest[];
  requestedTotal: number;
  omittedTotal: number;
} {
  let remaining = MAX_DESIGN_IMAGES;
  let requestedTotal = 0;
  const normalized: NormalizedImageGenerationRequest[] = [];

  for (const request of requests) {
    const fromText = resolveImageCount(request.prompt);
    const explicitTextCount =
      fromText.source === "explicit" || fromText.requested !== undefined;
    const requestedCount = explicitTextCount
      ? fromText.requested ?? fromText.count
      : request.count ?? fromText.count;
    const requested = Math.max(1, Math.round(requestedCount));
    requestedTotal += requested;
    const count = Math.min(clampCount(requestedCount), remaining);
    if (count > 0) normalized.push({ ...request, count });
    remaining -= count;
  }

  return {
    requests: normalized,
    requestedTotal,
    omittedTotal: Math.max(0, requestedTotal - (MAX_DESIGN_IMAGES - remaining)),
  };
}

// "generate/render/draw/imagine ..." always means a new image.
const GEN_ONLY_VERB = /\b(?:generate|regenerate|render|draw|sketch|imagine|visuali[sz]e)\b/i;
// "create/make/design/come up with ..." means an image only with a design noun.
const GEN_SOFT_VERB = /\b(?:create|make|design|come\s+up\s+with|give\s+me|produce)\b/i;
const DESIGN_NOUN = /\b(?:designs?|images?|pictures?|renders?|renderings?|concepts?|ideas?|variations?|mock-?ups?|visuals?)\b/i;
const IMAGE_EDIT_REFERENCE =
  /\b(?:make|change|modify|edit|refine|adjust|update)\b[\s\S]*\b(?:it|this|that|the\s+(?:same|previous|last|current|existing)\s+(?:design|image|picture|one)|the\s+(?:design|image|picture|one))\b/i;
// Artwork is itself a design: "create some paintings", "make 2 wall art
// pieces" ask for new images. "Make the painting bigger" (an existing one,
// named with the/this/that/it) does not.
const NEW_ARTWORK = /\b(?:create|make|design|come\s+up\s+with|give\s+me|produce|paint)\s+(?:me\s+|us\s+)?(?!the\b|this\b|that\b|these\b|those\b|it\b|them\b|my\b|our\b)(?:[\w'-]+\s+){0,4}?(?:paintings?|artworks?|art\s*pieces?|pieces?\s+of\s+art|wall\s*art|canvas(?:es)?|murals?|posters?|art\s*prints?)\b/i;
// A subject the user can name for a new image: rooms, surfaces, fixtures,
// furniture, decor and appliances. A style or material alone ("something
// modern", "marble") is not a subject.
const DESIGN_TARGET =
  /\b(?:kitchens?|bathrooms?|baths?|rooms?|ceilings?|walls?|wall\s+finishes?|countertops?|counters?|floors?|flooring|cabinets?|cabinetry|uppers?|furniture|decor(?:ations?)?|doors?|windows?|appliances?|sinks?|faucets?|backsplashes?|tiles?|vanit(?:y|ies)|islands?|tables?|chairs?|stools?|benches?|sofas?|couch(?:es)?|banquettes?|paintings?|murals?|artworks?|wall\s+art|art\s*pieces?|posters?|prints?|lighting|lights?|lamps?|pendants?|chandeliers?|sconces?|range\s+hoods?|hoods?|chimneys?|ranges?|stoves?|ovens?|cooktops?|refrigerators?|fridges?|freezers?|dishwashers?|microwaves?|toilets?|(?:bath)?tubs?|showers?|vases?|flowers?|bouquets?|plants?|planters?|rugs?|runners?|mirrors?|shelves|shelf|shelving|bookcases?|sideboards?|pantr(?:y|ies)|beams?|moldings?|mouldings?|handles?|knobs?|pulls?|hardware|fixtures?|curtains?|blinds?|dining\s+sets?|bars?|layouts?|interiors?|spaces?)\b/i;
// Free-form subjects: "an image of a cozy reading nook", "a picture showing
// open shelving". Vague fillers ("an image of something") do not count.
const SUBJECT_PHRASE =
  /\b(?:images?|pictures?|photos?|renders?|renderings?|designs?|concepts?|ideas?|mock-?ups?|visuals?|drawings?|sketch(?:es)?)\s+(?:of|for|with|showing)\s+(?:an?\s+|the\s+|my\s+|our\s+|some\s+|this\s+)?(?!(?:something|anything|whatever|it|this|that|me|us|you|them|one|stuff|things?)\b)[a-z]{3,}/i;
// "more", "another one", "other options" while a generated image is active
// ask for more of THAT subject.
const MORE_OF_ACTIVE = /\b(?:more|another|other|different|similar|again|variations?|versions?|options?|alternatives?)\b/i;
// A short yes to an assistant suggestion ("Want me to generate a marble
// countertop?" -> "yes please").
const AFFIRMATION =
  /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|alright|please|go\s+ahead|do\s+it|let'?s\s+do\s+it|sounds\s+good|perfect|great|that'?s\s+(?:it|right)|exactly|correct|that\s+one)\b[\s,.!]*)+(?:please|thanks?(?:\s+you)?)?[\s.!]*$/i;

export function hasSpecificDesignTarget(text: string | undefined | null): boolean {
  const t = String(text || "");
  // Typed fast, letters get stretched ("sofaa", "doooor"): also try the text
  // with repeated letters collapsed. The original is checked first, so real
  // double letters ("door", "stool") still match.
  return DESIGN_TARGET.test(t) || DESIGN_TARGET.test(t.replace(/(\p{L})\1+/gu, "$1"));
}

export interface ImageSubjectCheck {
  /** The user's own words for this turn (never the model's tool prompt). */
  userText: string | null | undefined;
  /** Recent chat turns, oldest first; the current user turn may be last. */
  recentTurns?: readonly { sender: "user" | "assistant"; text: string }[];
  /** A generated image is open, so "more options" refers to it. */
  hasActiveImage?: boolean;
}

/**
 * True only when the USER has said what the new image should show. The
 * model's own prompt is not evidence: for "can you generate an image?" it
 * invents a subject, and generating that is exactly the bug this blocks.
 * Accepted: a subject in this turn; "more/another" while an image is
 * active; or a short "yes" to an assistant turn that named a subject.
 */
export function userNamedImageSubject({ userText, recentTurns = [], hasActiveImage }: ImageSubjectCheck): boolean {
  const text = String(userText || "").replace(/\s+/g, " ").trim();
  if (!text) return false;
  if (hasSpecificDesignTarget(text) || SUBJECT_PHRASE.test(text)) return true;
  if (hasActiveImage && MORE_OF_ACTIVE.test(text)) return true;
  if (!AFFIRMATION.test(text)) return false;
  // The assistant turn just before this one.
  const turns = [...recentTurns];
  while (turns.length && turns[turns.length - 1].sender === "user") turns.pop();
  const lastAssistant = turns[turns.length - 1]?.text || "";
  // "Which item would you like: a ceiling, a door...?" lists examples; a
  // "yes" to that question still names nothing.
  if (/\b(?:what|which)\b[^?]*\?/i.test(lastAssistant)) return false;
  return hasSpecificDesignTarget(lastAssistant);
}

// Applying, placing, editing the room or browsing is never a new image.
const NOT_GENERATION = /\b(?:apply|place|put|install|use|save|undo|redo|remove|delete|clear|show\s+me|open|browse|see|catalog|shelf)\b/i;

/**
 * True when the words ask for a NEW AI design image ("create some door
 * designs", "generate an American style ceiling", "design 2 kitchen
 * islands"). Used as a safety net when the voice model answers without
 * calling generate_design_image.
 */
export function isDesignGenerationRequest(text: string | undefined | null): boolean {
  const raw = (text || "").replace(/\s+/g, " ").trim();
  if (!raw || isCapabilityQuestion(raw) || NOT_GENERATION.test(raw)) return false;
  if (IMAGE_EDIT_REFERENCE.test(raw)) return false;
  if (GEN_ONLY_VERB.test(raw)) return true;
  if (/^(?:(?:can|could|would)\s+you\s+|please\s+|let'?s\s+)*design\s+(?:an?\s+|some\s+|me\s+|\d+\s+|two\s+|three\s+|four\s+)?\w/i.test(raw)) return true;
  if (NEW_ARTWORK.test(raw)) return true;
  return GEN_SOFT_VERB.test(raw) && DESIGN_NOUN.test(raw);
}

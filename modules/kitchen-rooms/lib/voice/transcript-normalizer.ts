/**
 * Conservative spelling normalizer for architectural speech transcripts.
 * It avoids changing ambiguous words into new design actions or categories.
 */

const PHONETIC_REPLACEMENTS: [RegExp, string][] = [
  // "Wall" heard as "all/hall/ball/fall/war": only where "all" can't be meant
  // ("the north all", "on the all", "upper all cabinets"). Plain "all cabinets"
  // ("remove all cabinets") is never touched.
  [/\b(north|south|east|west|left|right|back|front|side|opposite)\s+(?:all|hall|ball|fall|war|wal)s?\b(?!\s+(?:of|the|my|your|these|those)\b)/gi, "$1 wall"],
  [/\b(on|to|along|against|across|of|onto|cover|covering)\s+the\s+(?:all|hall|ball|war|wal)\b(?!\s+(?:of|the|my|your)\b)/gi, "$1 the wall"],
  [/\b(upper|top|overhead|hanging)\s+(?:all|hall|ball|war|wal)\s+(cabinets?|units?)\b/gi, "$1 wall $2"],
  [/\b(?:all|hall|ball|war)\s+(cabinets?|units?)\s+(?:above|over|on top)\b/gi, "wall $1 above"],
  [/\b(?:cabin\s+it|cabin\s+net|cab\s+net|cabbage\s+net|cabinette?)(s?)\b/gi, "cabinet$1"],
  [/\b(?:chim\s*knee|chimmy|chimny|chimley)(s?)\b/gi, "chimney$1"],
  [/\b(?:range\s+hold|range\s+food|ranch\s+hood)\b/gi, "range hood"],
  [/\b(?:counter\s+top|counter\s+tub|counter\s+stop)(s?)\b/gi, "countertop$1"],

  // Spoken / ESL placement phrasing
  [/\b(?:i want|i need|i'd like|i would like)\s+that\s+(?:to\s+)?(place|put|add|insert)\b/gi, "I want to $1"],
  [/\bin\s+the\s+(north|south|east|west)\s+wall\b/gi, "on the $1 wall"],
  [/\b(?:refrijerator|refregerator|refridgerator|frige|frij)\b/gi, "refrigerator"],

  // Clearly spoken architectural phrases
  [/\b(?:four|4)\s+walls?\b/gi, "four walls"],
  [/\bperimeter\s+(?:ball|fall|call|wall)s?\b/gi, "perimeter walls"],

  // Bathroom & Plumbing Fixtures
  [/\b(?:bvathroom|bad\s*room|bath\s*rooms?|wash\s*room|rest\s*room)\b/gi, "bathroom"],
  [/\b(?:vanety|vanitie|vanaty)\b/gi, "vanity"],
  [/\b(?:elongated|long)\s+(?:tolet|toilet|toylat)\b/gi, "elongated toilet"],
  [/\bbath\s+tub\b/gi, "bathtub"],
  [/\bfree\s+standing\s+tub\b/gi, "freestanding tub"],

  // Spoken numbers to digits
  [/\bone\s*hundred\b/gi, "100"],
  [/\bsixty\b/gi, "60"],
  [/\bforty[\s-]eight\b/gi, "48"],
  [/\bforty[\s-]two\b/gi, "42"],
  [/\bforty\b/gi, "40"],
  [/\bthirty[\s-]six\b/gi, "36"],
  [/\bthirty[\s-]two\b/gi, "32"],
  [/\bthirty\b/gi, "30"],
  [/\btwenty[\s-]eight\b/gi, "28"],
  [/\btwenty[\s-]six\b/gi, "26"],
  [/\btwenty[\s-]four\b/gi, "24"],
  [/\btwenty[\s-]two\b/gi, "22"],
  [/\btwenty\b/gi, "20"],
  [/\bnineteen\b/gi, "19"],
  [/\beighteen\b/gi, "18"],
  [/\bseventeen\b/gi, "17"],
  [/\bsixteen\b/gi, "16"],
  [/\bfifteen\b/gi, "15"],
  [/\bfourteen\b/gi, "14"],
  [/\bthirteen\b/gi, "13"],
  [/\btwelve\b/gi, "12"],
  [/\beleven\b/gi, "11"],
  [/\bten\b/gi, "10"],
  [/\bnine\b/gi, "9"],
  [/\beight\b/gi, "8"],
  [/\bseven\b/gi, "7"],
  [/\bsix\b/gi, "6"],
  [/\bfive\b/gi, "5"],

  // Dimension & Resizing speech slips
  [/\b(?:re\s*size|re-size)\b/gi, "resize"],
  [/\bthe\s+(?:with|wit)\s+(from|to|\d+)\b/gi, "the width $1"],
  [/\b(?:resize|change|make|set)\s+(?:the\s+)?(?:with|wit)\b/gi, "resize width"],
  [/\b(?:feet|foot|ft\.?)\b/gi, "feet"],
  [/\b(\d+(?:\.\d+)?)\s*in\.(?=\s|$)/gi, "$1 inches"],
  [/\b(\d+(?:\.\d+)?)\s*in\b(?=\s*(?:$|[,.;!?]|wide|deep|tall|high|long|x\b|by\b))/gi, "$1 inches"],
  [/\b(?:alsing|aksing|askin)\b/gi, "asking"],

  // Cabinet & Sized Items phonetic slips
  [/\b(?:well|ball)\s+(36|30|24|18|12)\b/gi, "upper cabinet $1"],
  [/^(?:at|ad|and)\s+(?:the\s+)?(36|30|24|18|12)\b/gi, "add $1"],
  [/\b(?:twenty\s*for|twenty\s*fore)\b/gi, "24"],
  [/\b(?:thirty\s*sex|dirty\s*six)\b/gi, "36"],

  // Kitchen Cabinetry & Appliances mispronunciations
  [/\b(?:casninet|casinet|cabnet|cabnit|cabinate|cabinats?|capinet|cubboard|cuboard|cupbord)\b/gi, "cabinet"],
  [/\b(?:apper|uppar|upor)\s+(cabinets?|cab)\b/gi, "upper $1"],
  [/\b(?:apper|uppar|upor)\s+(18|24|30|36)\b/gi, "upper cabinet $1"],
  [/\b(?:baze|baes|bace|bass)\s+(cabinets?|cab)\b/gi, "base $1"],
  [/\b(?:baze|baes|bace|bass)\s+(12|18|24|30|36)\b/gi, "base cabinet $1"],
  [/\b(?:drower|dror|drore|drawar|draver)s?\b/gi, "drawer"],
  [/\b(?:glase|glaze|glace|glss)\s+(cabinets?|pantry)\b/gi, "glass $1"],
  [/\b(?:spise|spic)\b/gi, "spice"],
  [/\b(?:tresh|trsh|trassh)\b/gi, "trash"],
  [/\b(?:korner|coner|cornor|corna)\b/gi, "corner"],
  [/\b(?:pentri|pentry|pantri|pantree)\b/gi, "pantry"],
  [/\b(?:apren|aprin)\s*(?:sink)?\b/gi, "apron sink"],
  [/\b(?:gas\s*drain|gas\s*ranch|gas\s*ring|gas\s*stov?e?)\b/gi, "gas range"],
  [/\b(?:chimean|chimny|chimini|chimeny|vent\s*hood|range\s*hood)\b/gi, "chimney"],
  [/\b(?:double\s*sync|under\s*mount\s*sync|sync)\b/gi, "sink"],
  [/\b(?:frij|frige|frijj|refrijerator|refregerator|refrigerater)\b/gi, "fridge"],
  [/\bin the (north|south|east|west) wall\b/gi, "on the $1 wall"],
  // Keep singular vs plural: "a base cabinet" must never become "base cabinets".
  [/\b(?:upper\s+)?(?:wall\s*cupboard|upper\s*cabinet|wall\s*cabinet)(s?)\b/gi, "upper cabinet$1"],
  [/\b(?:base\s*cupboard|lower\s*cabinet|base\s*cabinet)(s?)\b/gi, "base cabinet$1"],

  // Architectural Wall Finishes & Textures
  [/\b(?:slave\s*wood|slot\s*wood|flat\s*wood|wood\s*slat|slatt\s*wood|vertical\s*wood|slat\s*wood|slats|vertical\s*slate\s*wood|vertical\s*slate|slate\s*wood|wood\s*slate)\b/gi, "vertical slat wood"],
  [/\b(?:subway\s*style|subway\s*tales|subway\s*tails|subway\s*tiles?|sub\s*way)\b/gi, "subway tile"],
  [/\b(?:sheep\s*lap|ship\s*lap|shiplapp?)\b/gi, "shiplap"],
  [/\b(?:loft\s*brick|red\s*brick|brick\s*wall|exposed\s*brick)\b/gi, "exposed loft brick"],
  [/\b(?:calacatta\s*slab|calcutta\s*slab|marble\s*stone|marble\s*slab|marble\s*wall)\b/gi, "marble slab"],
  [/\b(?:venetian\s*plaster|venishian\s*plaster|lime\s*plaster|artisan\s*plaster|venetian)\b/gi, "venetian plaster"],
  [/\b(?:smooth\s*matte|matte\s*paint|mat\s*paint)\b/gi, "smooth matte paint"],

  // Perspectives & Viewports
  [/\b(?:three\s*d|3\s*d|3d\s*view|3d\s*perspective)\b/gi, "3D"],
  [/\b(?:two\s*d|2\s*d|2d\s*plan|floor\s*plan)\b/gi, "2D"],

  // Speech slips & misheard design queries
  [/\b(?:tiems?|items?)\s+(?:deisgns?|designs?)\b/gi, "items design"],
  [/\b(?:deisgn|desing|desings)\b/gi, "design"],
  [/\b(?:shwo|sho)\b/gi, "show"],

  // Conversational pleasantries & identity slips
  [/\bhow\s+r\s+u\b/gi, "how are you"],
  [/\bwhats?\s+ur\s+name\b/gi, "what is your name"],
  [/\bm?luma\s*ai\b/gi, "RS Remodeling AI"],

  // Layouts & auto sets phonetic slips
  [/\bauto\s*sets?\b/gi, "auto set"],
  [/\b(?:h\s*shape|h\s*shaped)\b/gi, "H shape"],
  [/\b(?:l\s*shape|l\s*shapre|l\s*shaped)\b/gi, "L shape"],
  [/\b(?:u\s*shape|u\s*shapre|u\s*shaped)\b/gi, "U shape"],
  [/\bshow\s+(?:me\s+)?colors?\s+(?:of\s+the\s+)?wall\b/gi, "show wall colors"],
  [/\b(?:spectifc|spectific|specfic)\b/gi, "specific"],
  [/\bremain\s+same\b/gi, "remain same"],

  // Flooring & Floor design speech slips
  [/\b(?:flor|floring|floorin|floar)\b/gi, "flooring"],

  // Flooring phonetic slips & mispronunciations
  [/\b(?:hair|hare|hear|hare|hairing|hering|hareing)\s*(?:ring|ing)?\s*bones?\b/gi, "herringbone"],
  [/\b(?:par\s*quette?|parque|parket|parqueted)\b/gi, "parquet"],
  [/\b(?:chev\s*ron|shevron)\b/gi, "chevron"],
  [/\b(?:kala\s*katta|cala\s*catta|cal\s*cutta|cala\s*cata|kalakatta)\b/gi, "calacatta"],
  [/\b(?:marble\s*tiles?)\b/gi, "marble"],
  [/\b(?:slate\s*hexagon|slate\s*hexagonal|hex\s*slate|slate\s*hecks?)\b/gi, "slate hex"],
  [/\b(?:hex\s*tiles?|hexagon\s*tiles?)\b/gi, "slate hex"],
  [/\b(?:terra\s*zo|terazzo|terrazo|tirazo|tarrazo|venetian\s*stone)\b/gi, "terrazzo"],
  [/\b(?:chekered|checkerd|chekerboard|chequered|chess\s*board|chess\s*pattern)\b/gi, "checkerboard"],
  [/\b(?:wall\s*nut|varnut|warnut|valnut|dark\s*walnut)\b/gi, "walnut"],
  [/\b(?:polised|polshied)\s*concrete\b/gi, "polished concrete"],
  [/\b(?:cement\s*floor|industrial\s*concrete)\b/gi, "polished concrete"],
  [/\b(?:nature\s*oak|lite\s*oak|light\s*oak|wood\s*planks?|oak\s*planks?)\b/gi, "natural oak"],

  // Ceiling design phonetic slips & mispronunciations
  [/\b(?:celling|sealing|silling|cealing|ceeling|cilings?)\b/gi, "ceiling"],
  [/\b(?:cofferd|coffred|coffered)\s*(?:beams?|ceiling|grid)?\b/gi, "coffered beams"],
  [/\bcovered\s+(?:beams?|ceiling)\b/gi, "coffered beams"],
  [/\b(?:tray\s*cover|tray\s*cove|cove\s*led|led\s*cove)\b/gi, "tray cove"],
  [/\b(?:exposed\s*timber|rustic\s*timber|timber\s*beam)s?\b/gi, "timber beams"],

  // Decor, Plants, Vases, Art & Table accessories mispronunciations
  [/\b(?:palnt|plnt|plantt|plande)\b/gi, "plant"],
  [/\bfiddle\s*tree\b/gi, "fiddle leaf fig"],
  [/\b(?:monster|monstera|monstira)\b/gi, "monstera"],
  [/\b(?:waze|vasee|vaze|veze|flower\s*pot|fluted\s*vase)\b/gi, "vase"],
  [/\b(?:peoni|peonie)\b/gi, "peonies"],
  [/\b(?:frute|fruite|froot)\s*(?:bowl|dish)?\b/gi, "fruit bowl"],
  [/\b(?:miror|mirer|mirrer|mirrorr)\b/gi, "mirror"],
  [/\bpaiting(s?)\b/gi, "painting$1"],
  [/\bshelfs\b/gi, "shelves"],
  [/\b(?:candels?|candls?|candel\s*trio|candle\s*trio)\b/gi, "candle trio"],
  [/\bcook\s+ware\b/gi, "cookware"],
  [/\b(?:wine\s*set|wine\s*decanter|decanter)\b/gi, "wine decanter set"],
  [/\b(?:bonsai|bonsi|bonzai)\b/gi, "bonsai tree"],

  // Furniture & Appliance mispronunciations
  [/\b(?:tabul|tabil|tablee)\b/gi, "table"],
  [/\bdinning\b/gi, "dining"],
  [/\b(?:chaire|chare)\b/gi, "chair"],
  [/\b(?:boucl|bouclee|bucle)\b/gi, "boucle"],
  [/\b(?:wish\s*bone|wishbon)\b/gi, "wishbone"],
  [/\b(?:bar\s*stol|bar\s*stoole|stooles?)\b/gi, "bar stool"],
  [/\b(?:mikrowave|micro\s*wave|microwav|microwve)\b/gi, "microwave"],
  [/\b(?:induktion|inductin)\b/gi, "induction"],
  [/\b(?:dish\s*washer|dishwaser|dish\s*wash|dishw)\b/gi, "dishwasher"],
  [/\b(?:chikney|chikni|chimean|chimini|chimeny|vent\s*hood|chimney\s*hood)\b/gi, "chimney hood"],
  [/\b(?:cabnit|cabnet|cabinate|cabinats?)\b/gi, "cabinet"],
  [/\b(?:islnad|iseland|eyeland)\b/gi, "island"],
];

const WHISPER_HALLUCINATION_EXACT = new Set([
  "bye",
  "bye bye",
  "goodbye",
  "good bye",
  "see you",
  "see you later",
  "see you soon",
  "see you next time",
  "to be continued",
  "tell me you're not",
  "tell me you are not",
  "please subscribe",
  "like and subscribe",
  "subscribe",
  "you",
  "uh",
  "um",
  "hmm",
  "hm",
  "mm",
  "ah",
  "oh",
  "okay",
  "ok",
  "music",
  "applause",
  "silence",
  "inaudible",
  "amara.org",
]);

const WHISPER_HALLUCINATION_PATTERNS: RegExp[] = [
  /^\[.*\]$/,
  /^\(.*\)$/,
  /^subtitles?\s+by\b/i,
  /^translated\s+by\b/i,
  /^captions?\s+by\b/i,
  /^transcribed\s+by\b/i,
  /thank\s+you\s+for\s+watching/i,
  /thanks\s+for\s+watching/i,
  /amara\.org/i,
  // The same silence/outro hallucinations in other languages (transcription
  // auto-detects the language now).
  /subt[ií]tulos\s+(?:realizados|por|hechos)/i,
  /sous-titr(?:es|age)/i,
  /untertitel/i,
  /legendas?\s+(?:pela|por)/i,
  /sottotitoli/i,
  /продолжение\s+следует/i,
  /субтитры/i,
  /ご視聴ありがとうございました/,
  /チャンネル登録/,
  /字幕/,
  /请不吝点赞|訂閱|订阅/,
  /시청해\s*주셔서\s*감사합니다/,
  /اشتركوا\s+في\s+القناة/,
];

/**
 * Returns true when an STT transcript is empty, noise-only, or a known Whisper
 * silence/outro hallucination (e.g. "Bye.", "To be continued!", "Tell me you're not.").
 */
export function isWhisperHallucination(rawText: string): boolean {
  if (!rawText || typeof rawText !== "string") return true;
  const trimmed = rawText.trim();
  if (trimmed.length < 2) return true;

  for (const pat of WHISPER_HALLUCINATION_PATTERNS) {
    if (pat.test(trimmed)) return true;
  }

  const normalized = trimmed
    .toLowerCase()
    .replace(/[.!?,;:'"…]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized || normalized.length < 2) return true;
  return WHISPER_HALLUCINATION_EXACT.has(normalized);
}

export function normalizeArchitecturalTranscript(rawText: string): string {
  if (!rawText || isWhisperHallucination(rawText)) return "";
  let text = rawText.trim();

  for (const [pattern, replacement] of PHONETIC_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  return text;
}


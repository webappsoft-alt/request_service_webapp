export interface UploadTypeOption {
  value: string;
  label: string;
}

/**
 * Full set of studio material and catalog item types available when uploading
 * a custom reference image, plus "Other" for custom user-entered types.
 */
export const UPLOAD_ITEM_TYPES: UploadTypeOption[] = [
  { value: "Countertop", label: "Countertop" },
  { value: "Backsplash", label: "Backsplash" },
  { value: "Tile", label: "Tile" },
  { value: "Flooring", label: "Flooring" },
  { value: "Wall finish", label: "Wall finish" },
  { value: "Ceiling", label: "Ceiling" },
  { value: "Base cabinet", label: "Base cabinet" },
  { value: "Wall cabinet", label: "Wall cabinet" },
  { value: "Tall cabinet", label: "Tall cabinet" },
  { value: "Island cabinet", label: "Island cabinet" },
  { value: "Sink", label: "Sink" },
  { value: "Faucet", label: "Faucet" },
  { value: "Vanity", label: "Vanity" },
  { value: "Bath fixture", label: "Bath fixture" },
  { value: "Appliance", label: "Appliance" },
  { value: "Range hood", label: "Range hood / Chimney" },
  { value: "Hardware", label: "Hardware" },
  { value: "Door", label: "Door" },
  { value: "Window", label: "Window" },
  { value: "Furniture", label: "Table / Chair / Furniture" },
  { value: "Decor", label: "Decor" },
  { value: "Other", label: "Other" },
];

/**
 * Strict 1-to-1 category mapping so uploaded items ONLY appear in their
 * directly corresponding category/option list (plus the Uploads tab).
 */
export const SHELF_TYPE_MAPPING: Record<string, string[]> = {
  cabinets: [
    "base cabinet",
    "wall cabinet",
    "tall cabinet",
    "island cabinet",
  ],
  "cabinets:base": ["base cabinet"],
  "cabinets:wall": ["wall cabinet"],
  "cabinets:tall": ["tall cabinet"],
  "cabinets:island": ["island cabinet"],
  "all_items:countertops": ["countertop"],
  "all_items:cabinets": [
    "base cabinet",
    "wall cabinet",
    "tall cabinet",
    "island cabinet",
  ],
  "all_items:bathroom": ["vanity", "bath fixture"],
  "all_items:sinks": ["sink", "faucet"],
  "all_items:chimneys": ["range hood", "chimney"],
  "all_items:appliances": ["appliance"],
  "all_items:furniture": ["furniture"],
  "all_items:decor": ["decor"],
  bathroom: ["vanity", "bath fixture"],
  sinks: ["sink", "faucet"],
  chimneys: ["range hood", "chimney"],
  appliances: ["appliance"],
  doors: ["door"],
  windows: ["window"],
  countertops: ["countertop"],
  base_cabinets: ["base cabinet"],
  wall_cabinets: ["wall cabinet"],
  flooring: ["tile", "flooring"],
  walls: ["tile", "wall finish", "wall", "backsplash"],
  wall_designs: ["tile", "wall finish", "wall", "backsplash"],
  wall_colors: ["wall finish", "wall"],
  ceilings: ["ceiling"],
  decor: ["decor"],
  furniture: ["furniture"],
  hardware: ["hardware"],
  backsplash: ["backsplash", "tile"],
};

const KEYWORD_CATEGORY_HINTS: Array<{ keywords: RegExp; categories: string[] }> = [
  { keywords: /\b(counter|countertop|quartz|granite|marble|slab|butcher)\b/i, categories: ["countertops", "all_items:countertops"] },
  { keywords: /\b(backsplash|mosaic|subway)\b/i, categories: ["walls", "wall_designs", "backsplash"] },
  { keywords: /\b(tile|porcelain|ceramic|terrazzo|slate)\b/i, categories: ["walls", "wall_designs", "flooring", "backsplash"] },
  { keywords: /\b(floor|flooring|hardwood|oak|walnut|vinyl|plank|parquet)\b/i, categories: ["flooring"] },
  { keywords: /\b(wall|paint|shiplap|plaster|brick|panel)\b/i, categories: ["walls", "wall_designs", "wall_colors"] },
  { keywords: /\b(ceiling|beam|coffer)\b/i, categories: ["ceilings"] },
  { keywords: /\b(base\s*cab|lower\s*cab)\b/i, categories: ["cabinets", "cabinets:base", "all_items:cabinets"] },
  { keywords: /\b(wall\s*cab|upper\s*cab)\b/i, categories: ["cabinets", "cabinets:wall", "all_items:cabinets"] },
  { keywords: /\b(tall\s*cab|pantry|linen)\b/i, categories: ["cabinets", "cabinets:tall", "all_items:cabinets"] },
  { keywords: /\b(island)\b/i, categories: ["cabinets", "cabinets:island", "all_items:cabinets"] },
  { keywords: /\b(cabinet)\b/i, categories: ["cabinets", "all_items:cabinets"] },
  { keywords: /\b(sink|basin|faucet|tap)\b/i, categories: ["sinks", "all_items:sinks"] },
  { keywords: /\b(vanity|tub|bathtub|shower|toilet|bath)\b/i, categories: ["bathroom", "all_items:bathroom"] },
  { keywords: /\b(hood|chimney|vent)\b/i, categories: ["chimneys", "all_items:chimneys"] },
  { keywords: /\b(fridge|refrigerator|range|oven|stove|cooktop|dishwasher|microwave|appliance)\b/i, categories: ["appliances", "all_items:appliances"] },
  { keywords: /\b(door)\b/i, categories: ["doors"] },
  { keywords: /\b(window|glass)\b/i, categories: ["windows"] },
  { keywords: /\b(table|chair|stool|bench|furniture)\b/i, categories: ["furniture", "all_items:furniture"] },
  { keywords: /\b(decor|plant|vase|art|mirror|lamp|lighting|pendant)\b/i, categories: ["decor", "all_items:decor"] },
  { keywords: /\b(hardware|pull|knob|handle)\b/i, categories: ["hardware"] },
];

export function doesUploadMatchCategory(
  upload: { itemType: string; typeKey?: string },
  categoryKey: string,
  subTab?: string,
): boolean {
  if (!categoryKey || categoryKey === "custom_uploads" || categoryKey === "layouts") {
    return false;
  }

  // Only show uploads in "all_items" when a specific item filter (like "countertops") is active
  if (categoryKey === "all_items" && (!subTab || subTab === "all")) {
    return false;
  }

  const normType = upload.itemType.trim().toLowerCase();
  const compositeKey = subTab ? `${categoryKey}:${subTab}` : categoryKey;
  const hasCompositeMapping = Boolean(SHELF_TYPE_MAPPING[compositeKey]);
  const targetList = hasCompositeMapping
    ? SHELF_TYPE_MAPPING[compositeKey]
    : subTab
      ? []
      : SHELF_TYPE_MAPPING[categoryKey] || [];

  if (targetList.includes(normType)) {
    return true;
  }

  // Handle legacy "wall" typeKey mapped to "Wall finish"
  if (normType === "wall" && targetList.includes("wall finish")) {
    return true;
  }

  // Known standard itemTypes (when typeKey !== "Other") are governed strictly by SHELF_TYPE_MAPPING
  const isCustomOther =
    upload.typeKey === "Other" ||
    !UPLOAD_ITEM_TYPES.some(
      (t) => t.value !== "Other" && t.value.toLowerCase() === normType,
    );
  if (!isCustomOther) {
    return false;
  }

  // Allow "Other" / custom itemType names to match relevant categories by keyword
  for (const hint of KEYWORD_CATEGORY_HINTS) {
    if (hint.keywords.test(normType)) {
      if (subTab) {
        if (hint.categories.includes(compositeKey)) return true;
      } else if (hint.categories.includes(categoryKey)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Assets shown in the studio are images Luma generated. Entries saved before
 * `source` existed are recognised by the `ai-gen-` id that saving a chat image
 * always used. User uploads stay in storage (never deleted) but are hidden.
 */
export function isAiGeneratedAsset(upload: { id: string; source?: string }): boolean {
  return upload.source === "ai_generated" || upload.id.startsWith("ai-gen-");
}

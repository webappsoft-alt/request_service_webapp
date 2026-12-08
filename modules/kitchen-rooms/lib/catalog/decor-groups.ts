/**
 * Decor taxonomy: the single source of truth for decor sub-shelves.
 *
 * "Show me paintings" must show ONLY paintings, "show plants" ONLY plants. The
 * tool schema, the local intent recognizer, the engine's browse guardrail and
 * the catalog shelf UI all import from here, so they can never disagree.
 *
 * Every decor catalog item belongs to exactly one group (decorGroupOf), with
 * one deliberate exception: the Mirrors shelf also lists the bathroom vanity
 * mirror, because users asking for mirrors expect to see it.
 */
import type { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";

export type DecorGroupId =
  | "decor_wall_art"
  | "decor_plants"
  | "decor_vases"
  | "decor_tabletop"
  | "decor_kitchen"
  | "decor_mirrors"
  | "decor_shelves"
  | "decor_rugs";

export interface DecorGroup {
  id: DecorGroupId;
  /** Shelf title shown above the grid. */
  title: string;
  /** Short chip label. */
  label: string;
  /** Words a user would say for this group ("show me the paintings"). */
  keywords: RegExp;
}

export const DECOR_GROUPS: DecorGroup[] = [
  {
    id: "decor_wall_art",
    title: "Paintings & Wall Art",
    label: "Paintings",
    keywords:
      /\b(paintings?|pictures?|wall\s*art|art\s*works?|artworks?|canvas(?:es)?|framed\s+art|frames?|posters?|art\s*prints?|prints)\b/,
  },
  {
    id: "decor_plants",
    title: "Plants & Greenery",
    label: "Plants",
    keywords:
      /\b(plants?|greenery|indoor\s+trees?|trees?|bonsai|herbs?|planters?|monstera|fig\s+trees?|snake\s+plants?|succulents?|potted)\b/,
  },
  {
    id: "decor_vases",
    title: "Vases & Flowers",
    label: "Vases & Flowers",
    keywords: /\b(vases?|flowers?|floral|bouquets?|urns?|pampas|olive\s+branch(?:es)?)\b/,
  },
  {
    id: "decor_tabletop",
    title: "Tabletop & Centerpieces",
    label: "Tabletop",
    keywords:
      /\b(fruit\s*bowls?|bowls?|centerpieces?|centrepieces?|candles?|candle\s*holders?|table\s*top\s*decor|tabletop|table\s+decor|serving\s*boards?|cutting\s*boards?|charcuterie)\b/,
  },
  {
    id: "decor_kitchen",
    title: "Kitchen Accessories",
    label: "Kitchen",
    keywords:
      /\b(cookware|pots?\s*(?:and|&)\s*pans?|pans?|pot\s*racks?|spices?|spice\s*racks?|canisters?|utensils?|crocks?|kitchen\s*accessor(?:y|ies))\b/,
  },
  {
    id: "decor_mirrors",
    title: "Mirrors",
    label: "Mirrors",
    keywords: /\bmirrors?\b/,
  },
  {
    id: "decor_shelves",
    title: "Wall & Display Shelves",
    label: "Shelves",
    // Only explicit shelf furniture: "catalog shelf" / "open the shelf" are UI words.
    keywords: /\b((?:wall|display|floating|open)\s+shel(?:f|ves))\b/,
  },
  {
    id: "decor_rugs",
    title: "Rugs & Runners",
    label: "Rugs",
    keywords: /\b(rugs?|runners?|carpets?|mats?)\b/,
  },
];

const GROUP_BY_ID = new Map(DECOR_GROUPS.map((g) => [g.id, g]));

export function isDecorGroupId(v: unknown): v is DecorGroupId {
  return typeof v === "string" && GROUP_BY_ID.has(v as DecorGroupId);
}

/** The decor group of a catalog item, or undefined if it is not decor. */
export function decorGroupOf(item: Pick<CatalogItem, "id" | "name" | "category" | "renderType">): DecorGroupId | undefined {
  const rt = String(item.renderType || "");
  const text = `${item.id} ${item.name}`.toLowerCase();
  if (rt === "bath_mirror" || /\bmirror\b/.test(text)) return "decor_mirrors";
  if (item.category !== "decor") return undefined;
  if (rt === "decor_wall_art") return "decor_wall_art";
  if (rt === "decor_plant" || rt === "decor_herbs") return "decor_plants";
  if (rt === "decor_wall_shelf") return "decor_shelves";
  if (/\b(rug|runner|carpet|mat)\b/.test(text)) return "decor_rugs";
  if (rt === "decor_cookware" || rt === "decor_spice_carousel" || /\b(crock|canisters?|utensil)\b/.test(text))
    return "decor_kitchen";
  if (rt === "decor_vase") return "decor_vases";
  if (rt === "decor_fruit_bowl" || rt === "decor_candles" || rt === "decor_board") return "decor_tabletop";
  return "decor_tabletop";
}

/**
 * Decor groups named in free text, in the order of the DECOR_GROUPS list.
 * "show me paintings and plants" → ["decor_wall_art", "decor_plants"].
 */
export function decorGroupsInText(text: string): DecorGroupId[] {
  const t = String(text || "").toLowerCase();
  const found = DECOR_GROUPS.filter((g) => g.keywords.test(t)).map((g) => g.id);
  // "flower vase" / "plant in a vase": a vase request is about vases.
  if (found.includes("decor_vases") && found.includes("decor_plants") && /\bvases?\b/.test(t) && !/\bplants?\b/.test(t)) {
    return found.filter((g) => g !== "decor_plants");
  }
  return found;
}

/** Encodes one or more decor groups as a shelf category ("decor_plants+decor_vases"). */
export function encodeDecorShelf(groups: DecorGroupId[]): string {
  const uniq = Array.from(new Set(groups.filter(isDecorGroupId)));
  return uniq.length ? uniq.join("+") : "decor";
}

/** Decodes a shelf category into decor groups; [] for "decor" (= all) or non-decor shelves. */
export function parseDecorShelf(category: string): DecorGroupId[] {
  return String(category || "")
    .split("+")
    .map((s) => s.trim())
    .filter(isDecorGroupId);
}

export function isDecorShelf(category: string): boolean {
  return category === "decor" || parseDecorShelf(category).length > 0;
}

/** Catalog items for a decor shelf ("decor" = every decor item). */
export function itemsForDecorShelf<T extends Pick<CatalogItem, "id" | "name" | "category" | "renderType">>(
  category: string,
  catalog: T[],
): T[] {
  const groups = parseDecorShelf(category);
  if (groups.length === 0) return catalog.filter((i) => i.category === "decor");
  return catalog.filter((i) => {
    const g = decorGroupOf(i);
    return g !== undefined && groups.includes(g);
  });
}

export function decorShelfTitle(category: string): string {
  const groups = parseDecorShelf(category);
  if (groups.length === 0) return "Decor & Styling Accents";
  return groups.map((g) => GROUP_BY_ID.get(g)!.title).join(" · ");
}

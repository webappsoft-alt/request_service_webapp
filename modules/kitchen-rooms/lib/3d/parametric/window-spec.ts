/**
 * Spec for an AI-generated window. The LLM fills it, the image is drawn from
 * it, a vision pass corrects it against the image, and build-window.ts builds
 * frames, sashes, meeting rails, grilles, mulled units, arched heads,
 * transoms, casing, stool and hardware.
 */
import { B, E, I, N, S, bool, hex, int, num, pick, str, strict } from "./architectural-spec";

export const WINDOW_TYPES = ["double_hung", "single_hung", "casement", "awning", "sliding", "picture"] as const;
export const WINDOW_TOPS = ["square", "arched", "eyebrow"] as const;
export const GRILLE_PATTERNS = ["none", "colonial", "prairie"] as const;
export const WINDOW_MATERIALS = ["painted", "stained_wood", "metal"] as const;
export const WINDOW_CASINGS = ["none", "flat", "colonial", "craftsman"] as const;
export const WINDOW_GLASS = ["clear", "frosted", "tinted"] as const;

export interface WindowSpec {
  version: 1;
  name: string;
  description: string;
  /** Rough opening, inches. */
  width: number;
  height: number;
  /** Floor to the bottom of the opening, inches. */
  sillHeight: number;
  windowType: (typeof WINDOW_TYPES)[number];
  /** Identical units mulled side by side. */
  unitCount: number;
  topShape: (typeof WINDOW_TOPS)[number];
  /** Rectangular transom across the top, inches (0 = none). */
  transomHeight: number;
  grillePattern: (typeof GRILLE_PATTERNS)[number];
  /** Colonial grid per sash (for double/single hung: the upper sash). */
  grilleCols: number;
  grilleRows: number;
  /** Double/single hung: whether the lower sash has the grid too. */
  grilleLowerSash: boolean;
  frameColor: string;
  frameMaterial: (typeof WINDOW_MATERIALS)[number];
  /** Sash stile/rail width, inches. */
  frameWidth: number;
  mullionWidth: number;
  trimColor: string;
  casing: (typeof WINDOW_CASINGS)[number];
  casingWidth: number;
  /** Interior stool and apron under the window. */
  stool: boolean;
  glassType: (typeof WINDOW_GLASS)[number];
  hardwareColor: string;
}

export function sanitizeWindowSpec(input: unknown, fallbackName?: string): WindowSpec {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const windowType = pick(r.windowType, WINDOW_TYPES, "double_hung");
  const height = num(r.height, 12, 48, 108);
  return {
    version: 1,
    name: str(r.name, fallbackName || "Custom Window", 60),
    description: str(r.description, "", 400),
    width: num(r.width, 12, 36, 192),
    height,
    sillHeight: num(r.sillHeight, 0, 36, 84),
    windowType,
    unitCount: int(r.unitCount, 1, 1, 4),
    topShape: pick(r.topShape, WINDOW_TOPS, "square"),
    transomHeight: num(r.transomHeight, 0, 0, Math.min(30, height / 2)),
    grillePattern: pick(r.grillePattern, GRILLE_PATTERNS, "none"),
    grilleCols: int(r.grilleCols, 1, 2, 6),
    grilleRows: int(r.grilleRows, 1, 2, 6),
    grilleLowerSash: bool(r.grilleLowerSash, true),
    frameColor: hex(r.frameColor, "#f7f7f4"),
    frameMaterial: pick(r.frameMaterial, WINDOW_MATERIALS, "painted"),
    frameWidth: num(r.frameWidth, 1, 2, 4.5),
    mullionWidth: num(r.mullionWidth, 1, 3, 8),
    trimColor: hex(r.trimColor, hex(r.frameColor, "#f7f7f4")),
    casing: pick(r.casing, WINDOW_CASINGS, "flat"),
    casingWidth: num(r.casingWidth, 2, 3.5, 7),
    stool: bool(r.stool, true),
    glassType: pick(r.glassType, WINDOW_GLASS, "clear"),
    hardwareColor: hex(r.hardwareColor, "#b08d57"),
  };
}

export function windowSpecJsonSchema(): Record<string, unknown> {
  return strict({
    name: S,
    description: S,
    width: N,
    height: N,
    sillHeight: N,
    windowType: E(WINDOW_TYPES),
    unitCount: I,
    topShape: E(WINDOW_TOPS),
    transomHeight: N,
    grillePattern: E(GRILLE_PATTERNS),
    grilleCols: I,
    grilleRows: I,
    grilleLowerSash: B,
    frameColor: S,
    frameMaterial: E(WINDOW_MATERIALS),
    frameWidth: N,
    mullionWidth: N,
    trimColor: S,
    casing: E(WINDOW_CASINGS),
    casingWidth: N,
    stool: B,
    glassType: E(WINDOW_GLASS),
    hardwareColor: S,
  });
}

const q = (n: number) => `${Math.round(n)}"`;
const H = (c: string) => c.toUpperCase();

export function describeWindowForImage(s: WindowSpec): string {
  const type = s.windowType.replace(/_/g, "-");
  const parts = [
    `${s.unitCount > 1 ? `${s.unitCount} ${type} units mulled side by side` : `${type} window`}, overall ${q(s.width)} wide x ${q(s.height)} tall`,
    `${s.frameMaterial === "stained_wood" ? "stained wood" : s.frameMaterial === "metal" ? "slim metal" : "painted"} frames and sashes in ${H(s.frameColor)}, sash rails ${q(s.frameWidth)}`,
    s.unitCount > 1 ? `${q(s.mullionWidth)} mullions between units` : "",
    s.grillePattern === "colonial"
      ? `colonial grilles ${s.grilleCols}x${s.grilleRows} per ${s.windowType === "double_hung" || s.windowType === "single_hung" ? (s.grilleLowerSash ? "sash (both sashes)" : "upper sash only, plain lower sash") : "sash"}`
      : s.grillePattern === "prairie"
        ? "prairie grilles (narrow border panes around a large centre pane)"
        : "no grilles",
    s.topShape !== "square" ? `${s.topShape === "arched" ? "half-round arched" : "shallow eyebrow arched"} top` : "",
    s.transomHeight > 0 ? `${q(s.transomHeight)} fixed transom across the top` : "",
    `${s.glassType} glass`,
    s.casing === "none" ? "no casing" : `${s.casing} casing ${q(s.casingWidth)} wide in ${H(s.trimColor)}`,
    s.stool ? "interior sill stool with apron" : "",
  ].filter(Boolean);
  return `${s.name}: ${parts.join("; ")}.${s.description ? ` ${s.description}` : ""}`;
}

/**
 * Architectural specs for AI-generated ceilings and doors.
 *
 * Same spec-first contract as spec.ts: the LLM fills one of these schemas,
 * the image is drawn from the spec, a vision pass corrects the spec against
 * the finished image, and build-ceiling.ts / build-door.ts turn it into real
 * Three.js geometry (beams, coffers, mouldings, fixtures, door panels) instead
 * of pasting the photo onto a flat plane.
 *
 * Every enum value here must be handled by the builders.
 */

export const CEILING_STYLES = [
  "coffered",
  "tray",
  "beamed",
  "slatted",
  "panel_molding",
  "flat",
] as const;
export const COFFER_INSETS = ["none", "stepped", "raised", "molding_frame"] as const;
export const INTERSECTION_DETAILS = ["none", "square_block", "diamond_block", "rosette"] as const;
export const CEILING_MATERIALS = ["painted", "stained_wood", "plaster"] as const;
export const RECESSED_LAYOUTS = ["none", "per_coffer", "grid", "perimeter"] as const;
export const CEILING_FIXTURES = [
  "none",
  "chandelier",
  "lantern",
  "drum",
  "pendant_cluster",
  "linear",
  "medallion_only",
] as const;
export const BEAM_DIRECTIONS = ["across_width", "across_length"] as const;

export interface CeilingSpec {
  version: 1;
  name: string;
  description: string;
  style: (typeof CEILING_STYLES)[number];
  /** Main ceiling plane (coffer fields, tray field, slat backing). */
  fieldColor: string;
  /** Beams, slats, tray soffit. */
  beamColor: string;
  beamMaterial: (typeof CEILING_MATERIALS)[number];
  /** Crown, coffer mouldings, intersection blocks. */
  trimColor: string;
  /** Inches: centre-to-centre beam spacing / coffer bay size. */
  cofferSize: number;
  beamWidth: number;
  beamDepth: number;
  /** Flat band between the walls and the first beam, inches. */
  perimeterBorder: number;
  cofferInset: (typeof COFFER_INSETS)[number];
  intersectionDetail: (typeof INTERSECTION_DETAILS)[number];
  crownMolding: boolean;
  crownHeight: number;
  /** Tray: how far the soffit drops and how wide it is, inches. */
  trayDepth: number;
  trayInset: number;
  coveLighting: boolean;
  coveLightColor: string;
  beamDirection: (typeof BEAM_DIRECTIONS)[number];
  slatWidth: number;
  slatGap: number;
  recessedLights: (typeof RECESSED_LAYOUTS)[number];
  recessedTrimColor: string;
  centerFixture: (typeof CEILING_FIXTURES)[number];
  fixtureCount: number;
  fixtureArmCount: number;
  fixtureDiameter: number;
  fixtureHeight: number;
  /** Chain / rod length from the ceiling to the top of the fixture body. */
  fixtureDrop: number;
  fixtureMetalColor: string;
  fixtureShadeColor: string;
  candleSleeves: boolean;
  medallion: boolean;
  medallionDiameter: number;
}

export const DOOR_SLAB_STYLES = ["panel", "flush", "plank", "louvered"] as const;
export const DOOR_PANEL_PROFILES = ["shaker_flat", "raised", "recessed_molded"] as const;
export const DOOR_TOP_SHAPES = ["square", "arched", "eyebrow"] as const;
export const DOOR_MOUNTS = ["hinged", "sliding_barn", "pocket"] as const;
export const DOOR_GROOVES = ["none", "vertical", "horizontal"] as const;
export const DOOR_BRACES = ["none", "z", "x", "k"] as const;
export const DOOR_MATERIALS = ["painted", "stained_wood", "metal"] as const;
export const DOOR_GLASS = ["clear", "frosted", "reeded"] as const;
export const DOOR_HARDWARE = ["lever", "knob", "pull_bar", "barn_handle"] as const;
export const DOOR_CASINGS = ["flat", "colonial", "craftsman"] as const;
export const DOOR_TRANSOMS = ["none", "glass"] as const;

export interface DoorSpec {
  version: 1;
  name: string;
  description: string;
  /** Overall opening size, inches. */
  width: number;
  height: number;
  leafCount: 1 | 2;
  mount: (typeof DOOR_MOUNTS)[number];
  slabStyle: (typeof DOOR_SLAB_STYLES)[number];
  panelProfile: (typeof DOOR_PANEL_PROFILES)[number];
  /** Relative heights of the panel rows, top to bottom (1-6 entries). */
  panelRowRatios: number[];
  panelCols: number;
  /** How many panel rows, counted from the top, are glass instead of solid. */
  glassRowsFromTop: number;
  glassType: (typeof DOOR_GLASS)[number];
  /** Muntin grid inside each glass panel. */
  muntinCols: number;
  muntinRows: number;
  grooves: (typeof DOOR_GROOVES)[number];
  grooveCount: number;
  brace: (typeof DOOR_BRACES)[number];
  topShape: (typeof DOOR_TOP_SHAPES)[number];
  transom: (typeof DOOR_TRANSOMS)[number];
  stileWidth: number;
  railWidth: number;
  leafThickness: number;
  leafColor: string;
  leafMaterial: (typeof DOOR_MATERIALS)[number];
  frameColor: string;
  casing: (typeof DOOR_CASINGS)[number];
  casingWidth: number;
  hardware: (typeof DOOR_HARDWARE)[number];
  hardwareColor: string;
}

// ---------------------------------------------------------------------------
// Sanitizers (never throw; clamp to buildable, real-world values)
// ---------------------------------------------------------------------------

export function num(v: unknown, min: number, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : def;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
}

export function int(v: unknown, min: number, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : def;
  return Math.min(max, Math.max(min, n));
}

export function pick<T extends readonly string[]>(v: unknown, allowed: T, def: T[number]): T[number] {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T[number]) : def;
}

export function bool(v: unknown, def: boolean): boolean {
  return typeof v === "boolean" ? v : def;
}

export function hex(v: unknown, def: string): string {
  if (typeof v !== "string") return def;
  const s = v.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return ("#" + s.slice(1).split("").map((c) => c + c).join("")).toLowerCase();
  }
  return def;
}

export function str(v: unknown, def: string, max: number): string {
  if (typeof v !== "string") return def;
  const s = v.replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : def;
}

export function sanitizeCeilingSpec(input: unknown, fallbackName?: string): CeilingSpec {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const style = pick(r.style, CEILING_STYLES, "coffered");
  const beamWidth = num(r.beamWidth, 2, style === "slatted" ? 3 : 6, 14);
  const cofferSize = num(r.cofferSize, Math.max(18, beamWidth * 2.5), 42, 96);
  const fixture = pick(r.centerFixture, CEILING_FIXTURES, "none");
  const fixtureHeight = num(r.fixtureHeight, 6, 24, 48);
  return {
    version: 1,
    name: str(r.name, fallbackName || "Custom Ceiling", 60),
    description: str(r.description, "", 400),
    style,
    fieldColor: hex(r.fieldColor, "#f4f1ea"),
    beamColor: hex(r.beamColor, "#f8f6f0"),
    beamMaterial: pick(r.beamMaterial, CEILING_MATERIALS, "painted"),
    trimColor: hex(r.trimColor, "#fbfaf6"),
    cofferSize,
    beamWidth,
    beamDepth: num(r.beamDepth, 1, style === "slatted" ? 1.5 : 6, 14),
    perimeterBorder: num(r.perimeterBorder, 0, 6, 30),
    cofferInset: pick(r.cofferInset, COFFER_INSETS, style === "coffered" ? "stepped" : "none"),
    intersectionDetail: pick(r.intersectionDetail, INTERSECTION_DETAILS, "none"),
    crownMolding: bool(r.crownMolding, true),
    crownHeight: num(r.crownHeight, 2, 5, 10),
    trayDepth: num(r.trayDepth, 3, 10, 24),
    trayInset: num(r.trayInset, 8, 24, 60),
    coveLighting: bool(r.coveLighting, style === "tray"),
    coveLightColor: hex(r.coveLightColor, "#ffe2b0"),
    beamDirection: pick(r.beamDirection, BEAM_DIRECTIONS, "across_width"),
    slatWidth: num(r.slatWidth, 1.5, 3.5, 8),
    slatGap: num(r.slatGap, 0.25, 0.75, 3),
    recessedLights: pick(r.recessedLights, RECESSED_LAYOUTS, "none"),
    recessedTrimColor: hex(r.recessedTrimColor, "#f5f5f2"),
    centerFixture: fixture,
    fixtureCount: int(r.fixtureCount, 1, 1, 3),
    fixtureArmCount: int(r.fixtureArmCount, 1, 6, 12),
    fixtureDiameter: num(r.fixtureDiameter, 8, 28, 60),
    fixtureHeight,
    fixtureDrop: num(r.fixtureDrop, 2, 12, 48),
    fixtureMetalColor: hex(r.fixtureMetalColor, "#b08d57"),
    fixtureShadeColor: hex(r.fixtureShadeColor, "#f3ead8"),
    candleSleeves: bool(r.candleSleeves, fixture === "chandelier" || fixture === "lantern"),
    medallion: bool(r.medallion, false),
    medallionDiameter: num(r.medallionDiameter, 8, 24, 48),
  };
}

export function sanitizeDoorSpec(input: unknown, fallbackName?: string): DoorSpec {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const leafCount = int(r.leafCount, 1, 1, 2) as 1 | 2;
  const mount = pick(r.mount, DOOR_MOUNTS, "hinged");
  const width = num(r.width, leafCount === 2 ? 48 : 24, leafCount === 2 ? 60 : 36, leafCount === 2 ? 96 : 48);
  const slabStyle = pick(r.slabStyle, DOOR_SLAB_STYLES, "panel");
  const ratiosRaw = Array.isArray(r.panelRowRatios) ? r.panelRowRatios : [1, 1];
  const panelRowRatios = ratiosRaw
    .filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x > 0)
    .slice(0, 6)
    .map((x) => Math.round(Math.min(6, Math.max(0.2, x)) * 100) / 100);
  if (!panelRowRatios.length) panelRowRatios.push(1, 1);
  return {
    version: 1,
    name: str(r.name, fallbackName || "Custom Door", 60),
    description: str(r.description, "", 400),
    width,
    height: num(r.height, 78, 80, 108),
    leafCount,
    mount,
    slabStyle,
    panelProfile: pick(r.panelProfile, DOOR_PANEL_PROFILES, "shaker_flat"),
    panelRowRatios,
    panelCols: int(r.panelCols, 1, 1, 3),
    glassRowsFromTop: int(r.glassRowsFromTop, 0, 0, panelRowRatios.length),
    glassType: pick(r.glassType, DOOR_GLASS, "clear"),
    muntinCols: int(r.muntinCols, 1, 1, 4),
    muntinRows: int(r.muntinRows, 1, 1, 6),
    grooves: pick(r.grooves, DOOR_GROOVES, "none"),
    grooveCount: int(r.grooveCount, 0, 0, 16),
    brace: pick(r.brace, DOOR_BRACES, "none"),
    topShape: pick(r.topShape, DOOR_TOP_SHAPES, "square"),
    transom: pick(r.transom, DOOR_TRANSOMS, "none"),
    stileWidth: num(r.stileWidth, 2, 4.5, 8),
    railWidth: num(r.railWidth, 2, 4.5, 10),
    leafThickness: num(r.leafThickness, 1.25, 1.75, 2.5),
    leafColor: hex(r.leafColor, "#f7f7f4"),
    leafMaterial: pick(r.leafMaterial, DOOR_MATERIALS, "painted"),
    frameColor: hex(r.frameColor, "#f7f7f4"),
    casing: pick(r.casing, DOOR_CASINGS, "flat"),
    casingWidth: num(r.casingWidth, 2.5, 3.5, 7),
    hardware: pick(r.hardware, DOOR_HARDWARE, mount === "sliding_barn" ? "barn_handle" : "lever"),
    hardwareColor: hex(r.hardwareColor, "#b08d57"),
  };
}

// ---------------------------------------------------------------------------
// OpenAI strict JSON schemas
// ---------------------------------------------------------------------------

export const S = { type: "string" };
export const N = { type: "number" };
export const I = { type: "integer" };
export const B = { type: "boolean" };
export const E = (v: readonly string[]) => ({ type: "string", enum: [...v] });

export function strict(properties: Record<string, unknown>): Record<string, unknown> {
  return { type: "object", additionalProperties: false, properties, required: Object.keys(properties) };
}

export function ceilingSpecJsonSchema(): Record<string, unknown> {
  return strict({
    name: S,
    description: S,
    style: E(CEILING_STYLES),
    fieldColor: S,
    beamColor: S,
    beamMaterial: E(CEILING_MATERIALS),
    trimColor: S,
    cofferSize: N,
    beamWidth: N,
    beamDepth: N,
    perimeterBorder: N,
    cofferInset: E(COFFER_INSETS),
    intersectionDetail: E(INTERSECTION_DETAILS),
    crownMolding: B,
    crownHeight: N,
    trayDepth: N,
    trayInset: N,
    coveLighting: B,
    coveLightColor: S,
    beamDirection: E(BEAM_DIRECTIONS),
    slatWidth: N,
    slatGap: N,
    recessedLights: E(RECESSED_LAYOUTS),
    recessedTrimColor: S,
    centerFixture: E(CEILING_FIXTURES),
    fixtureCount: I,
    fixtureArmCount: I,
    fixtureDiameter: N,
    fixtureHeight: N,
    fixtureDrop: N,
    fixtureMetalColor: S,
    fixtureShadeColor: S,
    candleSleeves: B,
    medallion: B,
    medallionDiameter: N,
  });
}

export function doorSpecJsonSchema(): Record<string, unknown> {
  return strict({
    name: S,
    description: S,
    width: N,
    height: N,
    leafCount: I,
    mount: E(DOOR_MOUNTS),
    slabStyle: E(DOOR_SLAB_STYLES),
    panelProfile: E(DOOR_PANEL_PROFILES),
    panelRowRatios: { type: "array", items: N },
    panelCols: I,
    glassRowsFromTop: I,
    glassType: E(DOOR_GLASS),
    muntinCols: I,
    muntinRows: I,
    grooves: E(DOOR_GROOVES),
    grooveCount: I,
    brace: E(DOOR_BRACES),
    topShape: E(DOOR_TOP_SHAPES),
    transom: E(DOOR_TRANSOMS),
    stileWidth: N,
    railWidth: N,
    leafThickness: N,
    leafColor: S,
    leafMaterial: E(DOOR_MATERIALS),
    frameColor: S,
    casing: E(DOOR_CASINGS),
    casingWidth: N,
    hardware: E(DOOR_HARDWARE),
    hardwareColor: S,
  });
}

// ---------------------------------------------------------------------------
// Image prompt text, written from the spec only
// ---------------------------------------------------------------------------

const q = (n: number) => `${Math.round(n)}"`;
const H = (c: string) => c.toUpperCase();

export function describeCeilingForImage(s: CeilingSpec): string {
  const parts: string[] = [];
  const beamMat = s.beamMaterial === "stained_wood" ? "stained wood" : s.beamMaterial === "plaster" ? "plaster" : "painted";
  switch (s.style) {
    case "coffered":
      parts.push(
        `coffered ceiling: a square grid of ${beamMat} beams ${q(s.beamWidth)} wide and ${q(s.beamDepth)} deep in ${H(s.beamColor)}, bays about ${q(s.cofferSize)} on centre`,
        `coffer fields in ${H(s.fieldColor)}`,
        s.cofferInset === "stepped"
          ? "each coffer has a stepped recessed tier with a moulding ring around the inner panel"
          : s.cofferInset === "raised"
            ? "each coffer holds a raised bevelled centre panel"
            : s.cofferInset === "molding_frame"
              ? "each coffer has a thin picture-frame moulding inset from the beams"
              : "plain flat coffer fields",
        s.intersectionDetail === "none"
          ? "plain beam crossings"
          : `${s.intersectionDetail.replace(/_/g, " ")} at every beam crossing`,
      );
      if (s.perimeterBorder > 2) parts.push(`a flat ${q(s.perimeterBorder)} border between the walls and the grid`);
      break;
    case "tray":
      parts.push(
        `tray ceiling: a ${q(s.trayInset)} wide perimeter soffit dropped ${q(s.trayDepth)} in ${H(s.beamColor)}, raised centre field in ${H(s.fieldColor)}`,
        s.coveLighting ? `warm hidden LED cove light (${H(s.coveLightColor)}) washing the raised field` : "no cove lighting",
      );
      break;
    case "beamed":
      parts.push(
        `exposed ${beamMat} beams ${q(s.beamWidth)} wide x ${q(s.beamDepth)} deep in ${H(s.beamColor)} running in one direction every ${q(s.cofferSize)}`,
        `flat ceiling between the beams in ${H(s.fieldColor)}`,
      );
      break;
    case "slatted":
      parts.push(
        `linear slat ceiling: ${q(s.slatWidth)} ${beamMat} slats in ${H(s.beamColor)} with ${s.slatGap.toFixed(2)}" shadow gaps over a ${H(s.fieldColor)} backing`,
      );
      break;
    case "panel_molding":
      parts.push(
        `flat ceiling in ${H(s.fieldColor)} with applied rectangular moulding panels about ${q(s.cofferSize)} wide in ${H(s.trimColor)}`,
      );
      break;
    case "flat":
      parts.push(`smooth flat ceiling in ${H(s.fieldColor)}`);
      break;
  }
  if (s.crownMolding) parts.push(`${q(s.crownHeight)} crown moulding in ${H(s.trimColor)} where walls meet the ceiling`);
  if (s.recessedLights !== "none") {
    parts.push(
      `round recessed downlights with ${H(s.recessedTrimColor)} trims ${s.recessedLights === "per_coffer" ? "centred in the coffers" : s.recessedLights === "perimeter" ? "in a ring near the walls" : "in an even grid"}`,
    );
  }
  if (s.centerFixture !== "none") {
    const count = s.fixtureCount > 1 ? `${s.fixtureCount} matching ` : "a ";
    const fx: Record<CeilingSpec["centerFixture"], string> = {
      none: "",
      chandelier: `${s.fixtureArmCount}-arm candle chandelier`,
      lantern: `square open lantern-cage chandelier with X-braced sides and ${s.fixtureArmCount} candle lights inside`,
      drum: `drum-shade chandelier with a ${H(s.fixtureShadeColor)} shade`,
      pendant_cluster: `cluster of ${s.fixtureArmCount} dome pendants with ${H(s.fixtureShadeColor)} shades`,
      linear: `linear bar chandelier with ${s.fixtureArmCount} lights`,
      medallion_only: "decorative ceiling medallion",
    };
    parts.push(
      `${count}${fx[s.centerFixture]} about ${q(s.fixtureDiameter)} across in ${H(s.fixtureMetalColor)} metal, hanging ${q(s.fixtureDrop)} below the ceiling at the room centre`,
    );
  }
  if (s.medallion) parts.push(`round ceiling medallion ${q(s.medallionDiameter)} across above the fixture`);
  return `${s.name}: ${parts.join("; ")}.${s.description ? ` ${s.description}` : ""}`;
}

export function describeDoorForImage(s: DoorSpec): string {
  const parts: string[] = [];
  const mat = s.leafMaterial === "stained_wood" ? "stained wood" : s.leafMaterial === "metal" ? "metal" : "painted wood";
  parts.push(
    `${s.leafCount === 2 ? "double" : "single"} ${s.mount === "sliding_barn" ? "sliding barn" : s.mount === "pocket" ? "pocket" : "hinged"} door, ${q(s.width)} wide x ${q(s.height)} tall, ${mat} in ${H(s.leafColor)}`,
  );
  if (s.slabStyle === "panel") {
    const rows = s.panelRowRatios.length;
    parts.push(
      `${rows} panel row${rows > 1 ? "s" : ""} x ${s.panelCols} column${s.panelCols > 1 ? "s" : ""} per leaf (row heights top to bottom in ratio ${s.panelRowRatios.join(":")}), ${s.panelProfile.replace(/_/g, " ")} panels`,
    );
  } else if (s.slabStyle === "flush") {
    parts.push(s.grooves === "none" ? "flat flush slab" : `flush slab with ${s.grooveCount} ${s.grooves} grooves`);
  } else if (s.slabStyle === "plank") {
    parts.push(`vertical plank boards${s.brace !== "none" ? ` with a ${s.brace.toUpperCase()}-brace` : ""}`);
  } else {
    parts.push("full-height horizontal louvres");
  }
  if (s.glassRowsFromTop > 0 && s.slabStyle === "panel") {
    parts.push(
      `${s.glassRowsFromTop >= s.panelRowRatios.length ? "all" : `top ${s.glassRowsFromTop}`} panel row(s) glazed with ${s.glassType} glass${s.muntinCols * s.muntinRows > 1 ? `, ${s.muntinCols}x${s.muntinRows} muntin grid` : ""}`,
    );
  }
  if (s.topShape !== "square") parts.push(`${s.topShape} top`);
  if (s.transom === "glass") parts.push("glass transom above the door");
  parts.push(
    `${s.casing} casing ${q(s.casingWidth)} wide in ${H(s.frameColor)}`,
    `${s.hardware.replace(/_/g, " ")} hardware in ${H(s.hardwareColor)}`,
  );
  return `${s.name}: ${parts.join("; ")}.${s.description ? ` ${s.description}` : ""}`;
}

/**
 * Item types that get an architectural spec (ceiling, door, window, cabinet)
 * instead of a freestanding-object spec. Cabinet doors are cabinets.
 */
export function architecturalKindForItemType(itemType: string): "ceiling" | "door" | "window" | "cabinet" | null {
  const t = itemType.trim().toLowerCase();
  if (t === "ceiling" || t.includes("ceiling")) return "ceiling";
  if (/cabinet|\bisland\b|\bpantry\b/.test(t)) return "cabinet";
  if (/\bwindows?\b/.test(t)) return "window";
  if (t === "door" || /\bdoors?\b/.test(t)) return "door";
  return null;
}

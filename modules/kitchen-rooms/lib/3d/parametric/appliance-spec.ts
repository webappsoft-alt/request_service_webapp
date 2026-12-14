/**
 * Appliance spec: what a generated appliance image is, in terms the existing
 * parametric appliance builders in the 3D viewer understand (catalog model,
 * body colour, handle finish, style, width). Appliances are not built from a
 * free-form object spec; they reuse the catalog appliance models, styled to
 * match the image.
 */
import type { CatalogItem } from "@/modules/kitchen-rooms/types/catalog";
import type { ApplianceFinishMaterial } from "@/modules/kitchen-rooms/types/design";

export const APPLIANCE_KINDS = [
  "microwave",
  "refrigerator",
  "range",
  "cooktop",
  "dishwasher",
  "range_hood",
] as const;
export type ApplianceKind = (typeof APPLIANCE_KINDS)[number];

export const APPLIANCE_HARDWARE = ["stainless", "brass", "matte_black", "chrome", "nickel"] as const;
export const APPLIANCE_FINISH_MATERIALS: readonly ApplianceFinishMaterial[] = [
  "stainless_steel",
  "black_stainless",
  "matte_black",
  "painted",
];

/** Styles each builder actually renders; "standard" is the builder default. */
export const APPLIANCE_STYLES: Record<ApplianceKind, readonly string[]> = {
  microwave: ["standard"],
  refrigerator: ["french_door", "matte_black", "retro_vintage", "integrated_panel", "beverage_glass"],
  range: ["pro_gas", "commercial_range", "induction_glass"],
  cooktop: ["standard"],
  dishwasher: ["standard"],
  range_hood: ["t_box_hood", "curved_glass_hood", "sloped_pyramid", "rustic_wood_hood", "pro_hood"],
};
const ALL_STYLES = Array.from(new Set(Object.values(APPLIANCE_STYLES).flat()));

/** Catalog model per kind and its allowed width range [min, default, max] in inches. */
const KIND_CATALOG: Record<ApplianceKind, { catalogId: string; width: [number, number, number] }> = {
  microwave: { catalogId: "appliance-micro-30", width: [20, 30, 36] },
  refrigerator: { catalogId: "appliance-fridge-36", width: [24, 36, 48] },
  range: { catalogId: "appliance-range-30", width: [24, 30, 48] },
  cooktop: { catalogId: "appliance-range-36", width: [24, 36, 48] },
  dishwasher: { catalogId: "appliance-dishwasher-24", width: [18, 24, 24] },
  range_hood: { catalogId: "appliance-hood-36", width: [24, 36, 60] },
};

export interface ApplianceSpec {
  appliance: ApplianceKind;
  name: string;
  /** Body / front colour, #rrggbb. */
  finishColor: string;
  hardwareFinish: (typeof APPLIANCE_HARDWARE)[number];
  finishMaterial?: ApplianceFinishMaterial;
  style: string;
  width: number;
  /** Whether a refrigerator has a visible external water/ice dispenser. */
  hasWaterDispenser: boolean;
}

const HEX = /^#[0-9a-f]{6}$/i;

export function hasExplicitWaterDispenserRequest(prompt: string): boolean {
  if (!/\b(?:water|ice)\s+dispenser\b|\bdispenser\b/i.test(prompt)) return false;
  return !/\b(?:no|without|remove|exclude|omit|don't|do not|doesn't|does not)\b[^.!?]{0,40}\bdispenser\b/i.test(prompt);
}

export function applianceSpecJsonSchema(): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      appliance: { type: "string", enum: [...APPLIANCE_KINDS] },
      name: { type: "string" },
      finishColor: { type: "string", description: "#rrggbb of the body/front" },
      hardwareFinish: { type: "string", enum: [...APPLIANCE_HARDWARE] },
      finishMaterial: {
        type: "string",
        enum: [...APPLIANCE_FINISH_MATERIALS],
        description: "Classify the visible body finish; use stainless_steel for neutral brushed silver steel, not a sampled tint.",
      },
      style: { type: "string", enum: ["standard", ...ALL_STYLES] },
      width: { type: "number" },
      hasWaterDispenser: {
        type: "boolean",
        description: "True only when an external water/ice dispenser is visibly present on the refrigerator front.",
      },
    },
    required: ["appliance", "name", "finishColor", "hardwareFinish", "finishMaterial", "style", "width", "hasWaterDispenser"],
  };
}

export function sanitizeApplianceSpec(raw: unknown): ApplianceSpec | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const appliance = (APPLIANCE_KINDS as readonly string[]).includes(r.appliance as string)
    ? (r.appliance as ApplianceKind)
    : undefined;
  if (!appliance) return undefined;
  const allowed = APPLIANCE_STYLES[appliance];
  const style = typeof r.style === "string" && allowed.includes(r.style) ? r.style : allowed[0];
  const finishMaterial = (APPLIANCE_FINISH_MATERIALS as readonly string[]).includes(r.finishMaterial as string)
    ? (r.finishMaterial as ApplianceFinishMaterial)
    : undefined;
  const [min, def, max] = KIND_CATALOG[appliance].width;
  const w = typeof r.width === "number" && Number.isFinite(r.width) ? r.width : def;
  const rawFinishColor =
    typeof r.finishColor === "string" && HEX.test(r.finishColor) ? r.finishColor.toLowerCase() : "#c0c4c8";
  const finishColor =
    finishMaterial === "stainless_steel"
      ? "#dae2ed"
      : finishMaterial === "black_stainless"
        ? "#3a3b3d"
        : finishMaterial === "matte_black"
          ? "#1f2023"
          : rawFinishColor;
  return {
    appliance,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 60) : appliance.replace(/_/g, " "),
    finishColor,
    hardwareFinish: (APPLIANCE_HARDWARE as readonly string[]).includes(r.hardwareFinish as string)
      ? (r.hardwareFinish as ApplianceSpec["hardwareFinish"])
      : "stainless",
    ...(finishMaterial ? { finishMaterial } : {}),
    style,
    width: Math.round(Math.min(max, Math.max(min, w))),
    hasWaterDispenser: r.hasWaterDispenser === true,
  };
}

/**
 * The catalog appliance styled as the spec, ready for addObject(). Returns
 * null when the catalog has no model for the kind.
 */
export function applianceCatalogItem(spec: ApplianceSpec, catalog: CatalogItem[]): CatalogItem | null {
  const base = catalog.find((c) => c.id === KIND_CATALOG[spec.appliance].catalogId);
  if (!base) return null;
  return {
    ...base,
    name: spec.name,
    defaultDimensions: { ...base.defaultDimensions, width: spec.width },
    finishColor: spec.finishColor,
    // "stainless" is the builders' default handle; the others are explicit.
    ...(spec.hardwareFinish !== "stainless" ? { hardwareFinish: spec.hardwareFinish } : {}),
    ...(spec.style !== "standard" ? { applianceStyle: spec.style } : {}),
    hasWaterDispenser: spec.hasWaterDispenser,
    waterDispenserRequested: spec.hasWaterDispenser,
    ...(spec.finishMaterial ? { applianceFinish: spec.finishMaterial } : {}),
  } as CatalogItem;
}

export function describeApplianceSpec(spec: ApplianceSpec): string {
  return `${spec.width}" W · ${spec.appliance.replace(/_/g, " ")}${spec.style !== "standard" ? ` · ${spec.style.replace(/_/g, " ")}` : ""} · ${spec.finishColor}`;
}

/** Item types that are appliances (the image route's and the client's labels). */
export function isApplianceItemType(itemType: string | undefined): boolean {
  return /\b(appliance|range hood|chimney|microwave|refrigerator|fridge|dishwasher|cooktop|oven|stove)\b/i.test(itemType || "");
}

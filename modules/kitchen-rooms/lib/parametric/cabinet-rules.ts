import { CabinetConfiguration, DesignObject, DesignValidationIssue } from "@/modules/kitchen-rooms/types/design";

export interface CabinetFamilyBounds {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  minDepth: number;
  maxDepth: number;
  defaultToeKick: number;
}

export const CABINET_FAMILY_RULES: Record<string, CabinetFamilyBounds> = {
  base_cabinet: {
    minWidth: 9,
    maxWidth: 48,
    minHeight: 30,
    maxHeight: 38,
    minDepth: 18,
    maxDepth: 30,
    defaultToeKick: 4.5,
  },
  wall_cabinet: {
    minWidth: 9,
    maxWidth: 48,
    minHeight: 12,
    maxHeight: 48,
    minDepth: 10,
    maxDepth: 24,
    defaultToeKick: 0,
  },
  tall_cabinet: {
    minWidth: 15,
    maxWidth: 42,
    minHeight: 72,
    maxHeight: 108,
    minDepth: 18,
    maxDepth: 30,
    defaultToeKick: 4.5,
  },
  island_cabinet: {
    minWidth: 36,
    maxWidth: 120,
    minHeight: 30,
    maxHeight: 42,
    minDepth: 24,
    maxDepth: 54,
    defaultToeKick: 4.5,
  },
  vanity: {
    minWidth: 18,
    maxWidth: 84,
    minHeight: 28,
    maxHeight: 38,
    minDepth: 16,
    maxDepth: 26,
    defaultToeKick: 4.5,
  },
};

export function isParametricCabinet(obj: Pick<DesignObject, "category">): boolean {
  return obj.category in CABINET_FAMILY_RULES;
}

/**
 * Computes dependent cabinet parts (doors, drawers, shelves, toe kick, fillers, hinge)
 * from the cabinet's dimensions and catalog family, preserving explicit user overrides.
 */
export function deriveCabinetConfig(
  obj: Pick<DesignObject, "category" | "catalogId" | "name" | "dimensions" | "cabinetConfig">,
  overrides?: Partial<CabinetConfiguration>
): CabinetConfiguration {
  const w = obj.dimensions?.width || 24;
  const h = obj.dimensions?.height || 34.5;
  const cid = (obj.catalogId || "").toLowerCase();
  const name = (obj.name || "").toLowerCase();
  const bounds = CABINET_FAMILY_RULES[obj.category] || CABINET_FAMILY_RULES.base_cabinet;

  const isDrawerBank = cid.includes("drawer") || name.includes("drawer");
  const isSinkBase = cid.includes("sink") || name.includes("sink");
  const isOpenShelf = cid.includes("open") || name.includes("open shelf");

  let defaultDoors = w <= 21 ? 1 : w >= 60 ? 4 : 2;
  if (isDrawerBank || isOpenShelf) defaultDoors = 0;

  let defaultDrawers = 1;
  if (isDrawerBank) defaultDrawers = 3;
  else if (obj.category === "wall_cabinet" || obj.category === "tall_cabinet" || isSinkBase || isOpenShelf) {
    defaultDrawers = 0;
  } else if (w >= 48 && obj.category === "vanity") {
    defaultDrawers = 2;
  }

  let defaultShelves = 1;
  if (obj.category === "tall_cabinet") {
    defaultShelves = h >= 84 ? 5 : 4;
  } else if (obj.category === "wall_cabinet") {
    defaultShelves = h >= 36 ? 3 : h >= 24 ? 2 : 1;
  } else if (isDrawerBank) {
    defaultShelves = 0;
  }

  const base: CabinetConfiguration = {
    doorsCount: defaultDoors,
    drawersCount: defaultDrawers,
    shelfCount: defaultShelves,
    toeKickHeightInches: bounds.defaultToeKick,
    fillerLeftInches: 0,
    fillerRightInches: 0,
    hingeSide: defaultDoors === 1 ? "left" : "double",
    endPanelLeft: false,
    endPanelRight: false,
  };

  const merged: CabinetConfiguration = {
    ...base,
    ...(obj.cabinetConfig || {}),
    ...(overrides || {}),
  };

  if (merged.doorsCount === 1 && merged.hingeSide === "double") {
    merged.hingeSide = "left";
  } else if (merged.doorsCount >= 2 && !overrides?.hingeSide && !obj.cabinetConfig?.hingeSide) {
    merged.hingeSide = "double";
  }

  return merged;
}

/**
 * Validates that a cabinet's width, height, and depth fall within allowable family bounds.
 */
export function validateCabinetBounds(obj: DesignObject): DesignValidationIssue[] {
  const rules = CABINET_FAMILY_RULES[obj.category];
  if (!rules) return [];

  const issues: DesignValidationIssue[] = [];
  const { width, height, depth } = obj.dimensions;

  const isRot = obj.rotation === 90 || obj.rotation === 270;
  const effW = isRot ? depth : width;
  const effD = isRot ? width : depth;
  const centerPoint = {
    x: Math.round(obj.position.x + effW / 2),
    y: Math.round((obj.position.y || 0) + height / 2),
    z: Math.round(obj.position.z + effD / 2),
  };

  if (width < rules.minWidth || width > rules.maxWidth) {
    issues.push({
      id: `bounds-w-${obj.id}`,
      severity: "warning",
      code: "PARAMETRIC_BOUNDS",
      title: `${obj.name}: Unusual width (${width}")`,
      message: `${obj.category.replace("_", " ")} width should be between ${rules.minWidth}" and ${rules.maxWidth}".`,
      objectId: obj.id,
      suggestion: `Resize width within ${rules.minWidth}"–${rules.maxWidth}".`,
      point: centerPoint,
    });
  }
  if (height < rules.minHeight || height > rules.maxHeight) {
    issues.push({
      id: `bounds-h-${obj.id}`,
      severity: "warning",
      code: "PARAMETRIC_BOUNDS",
      title: `${obj.name}: Unusual height (${height}")`,
      message: `${obj.category.replace("_", " ")} height should be between ${rules.minHeight}" and ${rules.maxHeight}".`,
      objectId: obj.id,
      suggestion: `Resize height within ${rules.minHeight}"–${rules.maxHeight}".`,
      point: centerPoint,
    });
  }
  if (depth < rules.minDepth || depth > rules.maxDepth) {
    issues.push({
      id: `bounds-d-${obj.id}`,
      severity: "warning",
      code: "PARAMETRIC_BOUNDS",
      title: `${obj.name}: Unusual depth (${depth}")`,
      message: `${obj.category.replace("_", " ")} depth should be between ${rules.minDepth}" and ${rules.maxDepth}".`,
      objectId: obj.id,
      suggestion: `Resize depth within ${rules.minDepth}"–${rules.maxDepth}".`,
      point: centerPoint,
    });
  }

  return issues;
}


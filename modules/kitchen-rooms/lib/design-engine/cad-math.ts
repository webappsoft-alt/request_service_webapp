import { RoomDimensions, DesignObject } from "@/modules/kitchen-rooms/types/design";

/**
 * 2D Bounding Box in inches.
 */
export interface BoundingBox2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
}

/**
 * Calculates floor area in square feet.
 */
export function calculateRoomAreaSqFt(dims: RoomDimensions): number {
  if (!dims || dims.widthInches <= 0 || dims.lengthInches <= 0) return 0;
  return Number(((dims.widthInches * dims.lengthInches) / 144).toFixed(2));
}

/**
 * Calculates floor perimeter in linear feet.
 */
export function calculateRoomPerimeterLF(dims: RoomDimensions): number {
  if (!dims || dims.widthInches <= 0 || dims.lengthInches <= 0) return 0;
  return Number(((2 * (dims.widthInches + dims.lengthInches)) / 12).toFixed(2));
}

/**
 * Formats inches to standard architectural foot-and-inch string.
 * e.g., 168 -> 14'-0", 34.5 -> 2'-10 1/2", 36 -> 3'-0"
 */
export function formatFeetInches(totalInches: number, precision: "fraction" | "decimal" = "fraction"): string {
  if (isNaN(totalInches) || totalInches === null || totalInches === undefined) return '0"';
  const isNegative = totalInches < 0;
  const absInches = Math.abs(totalInches);

  const feet = Math.floor(absInches / 12);
  const remainingInches = absInches % 12;

  let inchStr = "";
  if (precision === "decimal") {
    inchStr = `${remainingInches.toFixed(1)}"`;
  } else {
    const wholeInch = Math.floor(remainingInches);
    const fraction = remainingInches - wholeInch;

    let fracStr = "";
    if (Math.abs(fraction - 0.5) < 0.05) fracStr = " 1/2";
    else if (Math.abs(fraction - 0.25) < 0.05) fracStr = " 1/4";
    else if (Math.abs(fraction - 0.75) < 0.05) fracStr = " 3/4";
    else if (Math.abs(fraction - 0.125) < 0.05) fracStr = " 1/8";
    else if (Math.abs(fraction - 0.375) < 0.05) fracStr = " 3/8";
    else if (Math.abs(fraction - 0.625) < 0.05) fracStr = " 5/8";
    else if (Math.abs(fraction - 0.875) < 0.05) fracStr = " 7/8";
    else if (fraction > 0.05) fracStr = `.${Math.round(fraction * 10)}`;

    inchStr = `${wholeInch}${fracStr}"`;
  }

  const prefix = isNegative ? "-" : "";
  if (feet === 0) return `${prefix}${inchStr}`;
  if (remainingInches === 0) return `${prefix}${feet}'-0"`;
  return `${prefix}${feet}'-${inchStr}`;
}

/**
 * Parses user input string (e.g. "14'", "14'6\"", "168", "14 ft") into total inches.
 */
export function parseDimensionString(input: string): number | null {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim().toLowerCase();

  // Pattern: feet and inches like 14' 6" or 14'-6" or 14'6
  const ftInchMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*[-]?\s*(\d+(?:\.\d+)?)?\s*(?:"|in|inches)?$/);
  if (ftInchMatch) {
    const feet = parseFloat(ftInchMatch[1]) || 0;
    const inches = ftInchMatch[2] ? parseFloat(ftInchMatch[2]) : 0;
    return feet * 12 + inches;
  }

  // Pattern: pure feet like 14' or 14ft
  const pureFtMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)$/);
  if (pureFtMatch) {
    return parseFloat(pureFtMatch[1]) * 12;
  }

  // Pattern: pure inches or raw number
  const pureInchMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:"|in|inches)?$/);
  if (pureInchMatch) {
    return parseFloat(pureInchMatch[1]);
  }

  return null;
}

/**
 * Calculates effective 2D bounding box considering 90-degree rotations.
 */
export function getObject2DBounds(obj: DesignObject): BoundingBox2D {
  const rot = ((obj.rotation % 360) + 360) % 360;
  const isRotated90 = rot === 90 || rot === 270;

  const rawW = obj.dimensions?.width ?? 24;
  const rawD = obj.dimensions?.depth ?? 24;

  const effW = isRotated90 ? rawD : rawW;
  const effD = isRotated90 ? rawW : rawD;

  const minX = obj.position.x;
  const maxX = minX + effW;
  const minZ = obj.position.z;
  const maxZ = minZ + effD;

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width: effW,
    depth: effD,
    centerX: minX + effW / 2,
    centerZ: minZ + effD / 2,
  };
}

/**
 * Checks if two bounding boxes overlap in 2D with optional clearance tolerance.
 */
export function isBoundingBoxOverlap(boxA: BoundingBox2D, boxB: BoundingBox2D, tolerance: number = 0.05): boolean {
  return !(
    boxA.maxX <= boxB.minX + tolerance ||
    boxA.minX >= boxB.maxX - tolerance ||
    boxA.maxZ <= boxB.minZ + tolerance ||
    boxA.minZ >= boxB.maxZ - tolerance
  );
}

/**
 * Checks whether an object is completely inside the room boundaries.
 */
export function isObjectInsideRoom(obj: DesignObject, dims: RoomDimensions, margin: number = 0): boolean {
  const bounds = getObject2DBounds(obj);
  return (
    bounds.minX >= -margin &&
    bounds.maxX <= dims.widthInches + margin &&
    bounds.minZ >= -margin &&
    bounds.maxZ <= dims.lengthInches + margin
  );
}

/**
 * Clamps an object's position so it remains completely within room boundaries.
 */
export function clampObjectToRoom(obj: DesignObject, dims: RoomDimensions): { x: number; z: number } {
  const bounds = getObject2DBounds(obj);
  const maxX = Math.max(0, dims.widthInches - bounds.width);
  const maxZ = Math.max(0, dims.lengthInches - bounds.depth);

  const clampedX = Math.max(0, Math.min(maxX, obj.position.x));
  const clampedZ = Math.max(0, Math.min(maxZ, obj.position.z));

  return { x: clampedX, z: clampedZ };
}

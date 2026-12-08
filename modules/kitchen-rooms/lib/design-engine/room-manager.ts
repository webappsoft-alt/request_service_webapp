import { ProjectDesign, RoomDimensions, DesignObject, WallOpening } from "@/modules/kitchen-rooms/types/design";
import { ROOM_TEMPLATES, RoomTemplate } from "@/modules/kitchen-rooms/types/templates";
import { calculateRoomAreaSqFt, calculateRoomPerimeterLF, isObjectInsideRoom } from "./cad-math";

export interface RoomStatistics {
  areaSqFt: number;
  perimeterLF: number;
  totalObjects: number;
  cabinetCount: number;
  applianceCount: number;
  fixtureCount: number;
  openingCount: number;
  doorCount: number;
  windowCount: number;
}

/**
 * Calculates comprehensive architectural room statistics.
 */
export function getRoomStatistics(
  dims: RoomDimensions,
  objects: DesignObject[] = [],
  openings: WallOpening[] = []
): RoomStatistics {
  let cabinetCount = 0;
  let applianceCount = 0;
  let fixtureCount = 0;
  let doorCount = 0;
  let windowCount = 0;

  for (const obj of objects) {
    const cat = obj.category?.toLowerCase() || "";
    if (cat.includes("cabinet") || cat.includes("island") || cat.includes("vanity")) {
      cabinetCount++;
    } else if (cat.includes("appliance")) {
      applianceCount++;
    } else if (cat.includes("fixture") || cat.includes("bath")) {
      fixtureCount++;
    }
  }

  for (const op of openings) {
    if (op.type === "door") doorCount++;
    else if (op.type === "window") windowCount++;
  }

  return {
    areaSqFt: calculateRoomAreaSqFt(dims),
    perimeterLF: calculateRoomPerimeterLF(dims),
    totalObjects: objects.length,
    cabinetCount,
    applianceCount,
    fixtureCount,
    openingCount: openings.length,
    doorCount,
    windowCount,
  };
}

/**
 * Validates whether all objects and openings in a design are valid and inside room bounds.
 */
export function validateRoomDesign(design: Partial<ProjectDesign>): {
  isValid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  const dims = design.dimensions;
  if (!dims) {
    errors.push("Missing room dimensions.");
    return { isValid: false, errors, warnings };
  }

  if (dims.widthInches < 48 || dims.lengthInches < 48) {
    errors.push("Room dimensions must be at least 48 inches (4 feet) in width and length.");
  }
  if (dims.heightInches < 72) {
    errors.push("Ceiling height must be at least 72 inches (6 feet).");
  }

  // Check objects
  const objects = design.objects || [];
  for (const obj of objects) {
    if (!isObjectInsideRoom(obj, dims)) {
      warnings.push(`Object "${obj.name}" (${obj.id}) extends beyond the room perimeter.`);
    }
  }

  // Check openings
  const openings = design.openings || [];
  for (const op of openings) {
    const wallLen = op.wall === "north" || op.wall === "south" ? dims.widthInches : dims.lengthInches;
    const opW = op.widthInches || op.width || 36;
    const offset = op.offsetInches ?? op.offset ?? 0;
    if (offset + opW > wallLen) {
      warnings.push(`Opening "${op.name}" (${op.id}) extends past the end of the ${op.wall} wall.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Instantiates a starter room template into a full project design.
 */
export function instantiateRoomTemplate(templateId: string, customTitle?: string): ProjectDesign | null {
  const tmpl = ROOM_TEMPLATES.find((t) => t.id === templateId);
  if (!tmpl) return null;

  const now = new Date().toISOString();
  return {
    id: `proj-${Date.now()}`,
    name: customTitle || tmpl.name,
    clientName: "Client Project",
    clientEmail: "client@example.com",
    revision: 1,
    status: "draft",
    roomType: tmpl.roomType,
    dimensions: { ...tmpl.dimensions },
    openings: tmpl.openings.map((op) => ({ ...op, id: `op-${Math.random().toString(36).substring(2, 9)}` })),
    objects: tmpl.objects.map((obj) => ({ ...obj, id: `obj-${Math.random().toString(36).substring(2, 9)}` })),
    materials: { ...tmpl.materials },
    createdAt: now,
    updatedAt: now,
  };
}

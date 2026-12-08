import { DesignObject, RoomDimensions } from "@/modules/kitchen-rooms/types/design";
import { getObject2DBounds, BoundingBox2D } from "./cad-math";

export interface SnapResult {
  x: number;
  z: number;
  snappedWall?: "north" | "south" | "east" | "west" | null;
  snappedAdjacentId?: string | null;
  guides?: AlignmentGuide[];
}

export interface AlignmentGuide {
  type: "vertical" | "horizontal";
  coordinate: number; // x for vertical, z for horizontal
  start: number;
  end: number;
  sourceObjectId: string;
}

/**
 * Snaps a coordinate value to the nearest grid increment.
 */
export function snapToGrid(value: number, gridSize: number = 1): number {
  if (gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

/**
 * High-performance 2D snapping engine:
 * 1. Checks magnetic wall snap (within threshold)
 * 2. Checks adjacent modular cabinet edge snap (within threshold)
 * 3. Checks center and edge alignment guides
 * 4. Snaps to grid as fallback
 */
export function calculateObjectSnap(
  targetObj: DesignObject,
  proposedX: number,
  proposedZ: number,
  allObjects: DesignObject[],
  roomDims: RoomDimensions,
  options: {
    wallSnapThreshold?: number;
    objectSnapThreshold?: number;
    gridSize?: number;
    enableAlignmentGuides?: boolean;
  } = {}
): SnapResult {
  const {
    wallSnapThreshold = 3,
    objectSnapThreshold = 3,
    gridSize = 1,
    enableAlignmentGuides = true,
  } = options;

  let finalX = snapToGrid(proposedX, gridSize);
  let finalZ = snapToGrid(proposedZ, gridSize);

  // Compute test bounds with proposed position
  const testObj: DesignObject = {
    ...targetObj,
    position: { ...targetObj.position, x: finalX, z: finalZ },
  };
  const targetBounds = getObject2DBounds(testObj);

  let snappedWall: "north" | "south" | "east" | "west" | null = null;
  let snappedAdjacentId: string | null = null;
  const guides: AlignmentGuide[] = [];

  // --- 1. WALL SNAPPING ---
  // North Wall (Z = 0)
  if (Math.abs(targetBounds.minZ) <= wallSnapThreshold) {
    finalZ = 0;
    snappedWall = "north";
  }
  // South Wall (Z = roomDims.lengthInches)
  else if (Math.abs(roomDims.lengthInches - targetBounds.maxZ) <= wallSnapThreshold) {
    finalZ = roomDims.lengthInches - targetBounds.depth;
    snappedWall = "south";
  }

  // West Wall (X = 0)
  if (Math.abs(targetBounds.minX) <= wallSnapThreshold) {
    finalX = 0;
    snappedWall = "west";
  }
  // East Wall (X = roomDims.widthInches)
  else if (Math.abs(roomDims.widthInches - targetBounds.maxX) <= wallSnapThreshold) {
    finalX = roomDims.widthInches - targetBounds.width;
    snappedWall = "east";
  }

  // Re-update target bounds after wall snap
  const currentBounds: BoundingBox2D = {
    ...targetBounds,
    minX: finalX,
    maxX: finalX + targetBounds.width,
    minZ: finalZ,
    maxZ: finalZ + targetBounds.depth,
    centerX: finalX + targetBounds.width / 2,
    centerZ: finalZ + targetBounds.depth / 2,
  };

  // --- 2. ADJACENT OBJECT MODULAR SNAPPING ---
  for (const other of allObjects) {
    if (other.id === targetObj.id) continue;
    const otherBounds = getObject2DBounds(other);

    // Check if objects share a coordinate band (Z-band for left/right snap, X-band for front/back snap)
    const zOverlap = !(currentBounds.maxZ <= otherBounds.minZ || currentBounds.minZ >= otherBounds.maxZ);
    const xOverlap = !(currentBounds.maxX <= otherBounds.minX || currentBounds.minX >= otherBounds.maxX);

    // Magnetic Left-to-Right Edge Snap (Target's left edge to Other's right edge)
    if (zOverlap && Math.abs(currentBounds.minX - otherBounds.maxX) <= objectSnapThreshold) {
      finalX = otherBounds.maxX;
      snappedAdjacentId = other.id;
    }
    // Magnetic Right-to-Left Edge Snap (Target's right edge to Other's left edge)
    else if (zOverlap && Math.abs(currentBounds.maxX - otherBounds.minX) <= objectSnapThreshold) {
      finalX = otherBounds.minX - currentBounds.width;
      snappedAdjacentId = other.id;
    }

    // Magnetic Front-to-Back Edge Snap (Target's top/north edge to Other's bottom/south edge)
    if (xOverlap && Math.abs(currentBounds.minZ - otherBounds.maxZ) <= objectSnapThreshold) {
      finalZ = otherBounds.maxZ;
      snappedAdjacentId = other.id;
    }
    // Magnetic Back-to-Front Edge Snap (Target's bottom/south edge to Other's top/north edge)
    else if (xOverlap && Math.abs(currentBounds.maxZ - otherBounds.minZ) <= objectSnapThreshold) {
      finalZ = otherBounds.minZ - currentBounds.depth;
      snappedAdjacentId = other.id;
    }

    // --- 3. DYNAMIC ALIGNMENT GUIDES ---
    if (enableAlignmentGuides) {
      // Horizontal alignment (Z-axis centers or edges)
      if (Math.abs(currentBounds.centerZ - otherBounds.centerZ) <= 1.5) {
        guides.push({
          type: "horizontal",
          coordinate: otherBounds.centerZ,
          start: Math.min(currentBounds.minX, otherBounds.minX) - 12,
          end: Math.max(currentBounds.maxX, otherBounds.maxX) + 12,
          sourceObjectId: other.id,
        });
      }

      // Vertical alignment (X-axis centers or edges)
      if (Math.abs(currentBounds.centerX - otherBounds.centerX) <= 1.5) {
        guides.push({
          type: "vertical",
          coordinate: otherBounds.centerX,
          start: Math.min(currentBounds.minZ, otherBounds.minZ) - 12,
          end: Math.max(currentBounds.maxZ, otherBounds.maxZ) + 12,
          sourceObjectId: other.id,
        });
      }
    }
  }

  // Final room clamp
  const maxX = Math.max(0, roomDims.widthInches - targetBounds.width);
  const maxZ = Math.max(0, roomDims.lengthInches - targetBounds.depth);
  finalX = Math.max(0, Math.min(maxX, finalX));
  finalZ = Math.max(0, Math.min(maxZ, finalZ));

  return {
    x: finalX,
    z: finalZ,
    snappedWall,
    snappedAdjacentId,
    guides,
  };
}

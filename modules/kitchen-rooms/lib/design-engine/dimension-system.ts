import { DesignObject, RoomDimensions } from "@/modules/kitchen-rooms/types/design";
import { getObject2DBounds, formatFeetInches } from "./cad-math";

export interface WallClearance {
  north: number;
  south: number;
  east: number;
  west: number;
  formatted: {
    north: string;
    south: string;
    east: string;
    west: string;
  };
}

export interface WalkwayClearance {
  sourceObjectId: string;
  targetObjectId: string;
  distanceInches: number;
  formatted: string;
  isCompliantNKBA: boolean; // NKBA standard minimum recommended 36" (cook/clean zone 42")
}

/**
 * Calculates clearance distances from an object's 4 sides to the room perimeter walls.
 */
export function calculateWallClearances(obj: DesignObject, roomDims: RoomDimensions): WallClearance {
  const bounds = getObject2DBounds(obj);

  const north = Math.max(0, bounds.minZ);
  const south = Math.max(0, roomDims.lengthInches - bounds.maxZ);
  const west = Math.max(0, bounds.minX);
  const east = Math.max(0, roomDims.widthInches - bounds.maxX);

  return {
    north: Number(north.toFixed(2)),
    south: Number(south.toFixed(2)),
    east: Number(east.toFixed(2)),
    west: Number(west.toFixed(2)),
    formatted: {
      north: formatFeetInches(north),
      south: formatFeetInches(south),
      east: formatFeetInches(east),
      west: formatFeetInches(west),
    },
  };
}

/**
 * Calculates facing walkway clearances between a target object (e.g. Island) and surrounding objects.
 */
export function calculateFacingWalkways(
  targetObj: DesignObject,
  allObjects: DesignObject[],
  maxDetectionDistance: number = 72
): WalkwayClearance[] {
  const targetBounds = getObject2DBounds(targetObj);
  const results: WalkwayClearance[] = [];

  for (const other of allObjects) {
    if (other.id === targetObj.id) continue;
    const otherBounds = getObject2DBounds(other);

    // Check North/South facing clearance (X overlaps)
    const xOverlap = !(targetBounds.maxX <= otherBounds.minX || targetBounds.minX >= otherBounds.maxX);
    if (xOverlap) {
      if (otherBounds.minZ >= targetBounds.maxZ) {
        const gap = otherBounds.minZ - targetBounds.maxZ;
        if (gap <= maxDetectionDistance) {
          results.push({
            sourceObjectId: targetObj.id,
            targetObjectId: other.id,
            distanceInches: Number(gap.toFixed(2)),
            formatted: formatFeetInches(gap),
            isCompliantNKBA: gap >= 36,
          });
        }
      } else if (targetBounds.minZ >= otherBounds.maxZ) {
        const gap = targetBounds.minZ - otherBounds.maxZ;
        if (gap <= maxDetectionDistance) {
          results.push({
            sourceObjectId: targetObj.id,
            targetObjectId: other.id,
            distanceInches: Number(gap.toFixed(2)),
            formatted: formatFeetInches(gap),
            isCompliantNKBA: gap >= 36,
          });
        }
      }
    }

    // Check East/West facing clearance (Z overlaps)
    const zOverlap = !(targetBounds.maxZ <= otherBounds.minZ || targetBounds.minZ >= otherBounds.maxZ);
    if (zOverlap) {
      if (otherBounds.minX >= targetBounds.maxX) {
        const gap = otherBounds.minX - targetBounds.maxX;
        if (gap <= maxDetectionDistance) {
          results.push({
            sourceObjectId: targetObj.id,
            targetObjectId: other.id,
            distanceInches: Number(gap.toFixed(2)),
            formatted: formatFeetInches(gap),
            isCompliantNKBA: gap >= 36,
          });
        }
      } else if (targetBounds.minX >= otherBounds.maxX) {
        const gap = targetBounds.minX - otherBounds.maxX;
        if (gap <= maxDetectionDistance) {
          results.push({
            sourceObjectId: targetObj.id,
            targetObjectId: other.id,
            distanceInches: Number(gap.toFixed(2)),
            formatted: formatFeetInches(gap),
            isCompliantNKBA: gap >= 36,
          });
        }
      }
    }
  }

  return results.sort((a, b) => a.distanceInches - b.distanceInches);
}

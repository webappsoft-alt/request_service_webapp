import { RoomDimensions, WallOpening } from "@/modules/kitchen-rooms/types/design";

export type WallName = "north" | "south" | "east" | "west";

/**
 * Calculates the maximum allowed offset on a wall for a given opening.
 */
export function getMaxWallOffset(wall: WallName, opW: number, dims: RoomDimensions): number {
  const wallLen = wall === "north" || wall === "south" ? dims.widthInches : dims.lengthInches;
  return Math.max(0, wallLen - opW);
}

/**
 * Steps an opening smoothly forward or backward along walls around the perimeter.
 * Forward (+): South -> East -> North -> West -> South (and across corners smoothly)
 * Backward (-): South -> West -> North -> East -> South
 */
export function stepOpeningAlongWalls(
  op: WallOpening,
  stepInches: number,
  dims: RoomDimensions
): { wall: WallName; offsetInches: number } {
  const opW = op.widthInches || op.width || 36;
  const curOffset = typeof op.offsetInches === "number" ? op.offsetInches : (op.offset ?? 0);

  let currentWall: WallName = op.wall;
  let offset = curOffset;
  let remaining = stepInches;

  // Protect against infinite loop in pathological cases
  let iterations = 0;
  while (Math.abs(remaining) > 0.001 && iterations < 16) {
    iterations++;
    const minOff = 0;
    const maxOff = getMaxWallOffset(currentWall, opW, dims);

    // On South & West: "forward" (+step) increases offset.
    // On East & North: "forward" (+step) decreases offset (moving towards North/West).
    const isForwardIncreasing = currentWall === "south" || currentWall === "west";
    const delta = remaining * (isForwardIncreasing ? 1 : -1);
    const proposed = offset + delta;

    if (proposed > maxOff) {
      const overshoot = proposed - maxOff;
      remaining = remaining > 0 ? overshoot : -overshoot;

      // Transition across the max-offset corner
      if (currentWall === "south") {
        // South-East corner -> transitions to East wall (at South end)
        currentWall = "east";
        offset = getMaxWallOffset("east", opW, dims);
      } else if (currentWall === "west") {
        // South-West corner -> transitions to South wall (at West end)
        currentWall = "south";
        offset = minOff;
      } else if (currentWall === "north") {
        // North-East corner -> transitions to East wall (at North end)
        currentWall = "east";
        offset = minOff;
      } else if (currentWall === "east") {
        // South-East corner -> transitions to South wall (at East end)
        currentWall = "south";
        offset = getMaxWallOffset("south", opW, dims);
      }
    } else if (proposed < minOff) {
      const undershoot = minOff - proposed;
      remaining = remaining > 0 ? undershoot : -undershoot;

      // Transition across the min-offset corner
      if (currentWall === "south") {
        // South-West corner -> transitions to West wall (at South end)
        currentWall = "west";
        offset = getMaxWallOffset("west", opW, dims);
      } else if (currentWall === "east") {
        // North-East corner -> transitions to North wall (at East end)
        currentWall = "north";
        offset = getMaxWallOffset("north", opW, dims);
      } else if (currentWall === "north") {
        // North-West corner -> transitions to West wall (at North end)
        currentWall = "west";
        offset = minOff;
      } else if (currentWall === "west") {
        // North-West corner -> transitions to North wall (at West end)
        currentWall = "north";
        offset = minOff;
      }
    } else {
      offset = proposed;
      remaining = 0;
    }
  }

  const finalMax = getMaxWallOffset(currentWall, opW, dims);
  const finalOffset = Math.max(0, Math.min(finalMax, Math.round(offset)));

  return { wall: currentWall, offsetInches: finalOffset };
}

/**
 * Projects an arbitrary (roomX, roomZ) position onto room walls with fluid dragging,
 * taking into account opening width, mouse grab offset, corner wrapping, and wall stickiness.
 * roomX: 0 = West, dims.widthInches = East
 * roomZ: 0 = North, dims.lengthInches = South
 */
export function projectPointToRoomWalls(
  roomX: number,
  roomZ: number,
  dims: RoomDimensions,
  opW: number,
  currentWall?: WallName,
  dragOffsetAlongWall?: number
): { wall: WallName; offsetInches: number } {
  const roomW = dims.widthInches;
  const roomL = dims.lengthInches;
  const offsetBias =
    typeof dragOffsetAlongWall === "number" && !isNaN(dragOffsetAlongWall)
      ? Math.max(0, Math.min(opW, dragOffsetAlongWall))
      : opW / 2;

  // If no current wall specified, pick closest wall
  if (!currentWall) {
    const distN = Math.abs(roomZ);
    const distS = Math.abs(roomL - roomZ);
    const distW = Math.abs(roomX);
    const distE = Math.abs(roomW - roomX);
    const minDist = Math.min(distN, distS, distW, distE);

    if (minDist === distN) currentWall = "north";
    else if (minDist === distS) currentWall = "south";
    else if (minDist === distE) currentWall = "east";
    else currentWall = "west";
  }

  let wall: WallName = currentWall;
  let rawOffset = 0;

  // Seamless wall navigation & corner wrapping
  if (currentWall === "south") {
    rawOffset = roomX - offsetBias;

    // Past SW corner -> wraps to West wall
    if (roomX < -6 || (roomX < 24 && roomZ < roomL - 48 && roomX < roomL - roomZ)) {
      wall = "west";
      rawOffset = roomZ - offsetBias;
    }
    // Past SE corner -> wraps to East wall
    else if (roomX > roomW + 6 || (roomX > roomW - 24 && roomZ < roomL - 48 && (roomW - roomX) < roomL - roomZ)) {
      wall = "east";
      rawOffset = roomZ - offsetBias;
    }
    // Across room towards North wall
    else if (roomZ < roomL * 0.35) {
      wall = "north";
      rawOffset = roomX - offsetBias;
    }
  } else if (currentWall === "north") {
    rawOffset = roomX - offsetBias;

    // Past NW corner -> wraps to West wall
    if (roomX < -6 || (roomX < 24 && roomZ > 48 && roomX < roomZ)) {
      wall = "west";
      rawOffset = roomZ - offsetBias;
    }
    // Past NE corner -> wraps to East wall
    else if (roomX > roomW + 6 || (roomX > roomW - 24 && roomZ > 48 && (roomW - roomX) < roomZ)) {
      wall = "east";
      rawOffset = roomZ - offsetBias;
    }
    // Across room towards South wall
    else if (roomZ > roomL * 0.65) {
      wall = "south";
      rawOffset = roomX - offsetBias;
    }
  } else if (currentWall === "west") {
    rawOffset = roomZ - offsetBias;

    // Past NW corner -> wraps to North wall
    if (roomZ < -6 || (roomZ < 24 && roomX > 48 && roomZ < roomX)) {
      wall = "north";
      rawOffset = roomX - offsetBias;
    }
    // Past SW corner -> wraps to South wall
    else if (roomZ > roomL + 6 || (roomZ > roomL - 24 && roomX > 48 && (roomL - roomZ) < roomX)) {
      wall = "south";
      rawOffset = roomX - offsetBias;
    }
    // Across room towards East wall
    else if (roomX > roomW * 0.65) {
      wall = "east";
      rawOffset = roomZ - offsetBias;
    }
  } else if (currentWall === "east") {
    rawOffset = roomZ - offsetBias;

    // Past NE corner -> wraps to North wall
    if (roomZ < -6 || (roomZ < 24 && roomX < roomW - 48 && roomZ < (roomW - roomX))) {
      wall = "north";
      rawOffset = roomX - offsetBias;
    }
    // Past SE corner -> wraps to South wall
    else if (roomZ > roomL + 6 || (roomZ > roomL - 24 && roomX < roomW - 48 && (roomL - roomZ) < (roomW - roomX))) {
      wall = "south";
      rawOffset = roomX - offsetBias;
    }
    // Across room towards West wall
    else if (roomX < roomW * 0.35) {
      wall = "west";
      rawOffset = roomZ - offsetBias;
    }
  }

  const maxOff = getMaxWallOffset(wall, opW, dims);
  const clampedOffset = Math.max(0, Math.min(maxOff, Math.round(rawOffset)));

  return { wall, offsetInches: clampedOffset };
}

/**
 * Calculates wall placement and inward rotation for items (wall cabinets, hoods, art, or perimeter cabinets).
 * Smoothly transitions from wall to wall around room corners:
 * - North: rotation 0, Z = 0, X in [0, roomW - effW]
 * - East: rotation 270, X = roomW - effW, Z in [0, roomL - effD]
 * - South: rotation 180, Z = roomL - effD, X in [0, roomW - effW]
 * - West: rotation 90, X = 0, Z in [0, roomL - effD]
 */
export function calculateWallAlignment(
  centerRoomX: number,
  centerRoomZ: number,
  origW: number,
  origD: number,
  roomW: number,
  roomL: number,
  currentWall?: WallName
): {
  wall: WallName;
  newX: number;
  newZ: number;
  rotation: number;
  effW: number;
  effD: number;
} {
  let distN = Math.abs(centerRoomZ);
  let distS = Math.abs(roomL - centerRoomZ);
  let distW = Math.abs(centerRoomX);
  let distE = Math.abs(roomW - centerRoomX);

  // Hysteresis bias to active wall (8 inches) to prevent rapid flickering near corners
  if (currentWall === "north") distN -= 8;
  else if (currentWall === "south") distS -= 8;
  else if (currentWall === "west") distW -= 8;
  else if (currentWall === "east") distE -= 8;

  const minDist = Math.min(distN, distS, distW, distE);

  if (minDist === distN) {
    const effW = origW;
    const effD = origD;
    const maxX = Math.max(0, roomW - effW);
    const newX = Math.round(Math.max(0, Math.min(maxX, centerRoomX - effW / 2)));
    const newZ = 0;
    return { wall: "north", newX, newZ, rotation: 0, effW, effD };
  } else if (minDist === distE) {
    // East wall: Rotated 270° -> effW is along Z (origW), effD is out from wall along X (origD)
    const effW = origD;
    const effD = origW;
    const maxZ = Math.max(0, roomL - effD);
    const newX = Math.max(0, roomW - effW);
    const newZ = Math.round(Math.max(0, Math.min(maxZ, centerRoomZ - effD / 2)));
    return { wall: "east", newX, newZ, rotation: 270, effW, effD };
  } else if (minDist === distS) {
    const effW = origW;
    const effD = origD;
    const maxX = Math.max(0, roomW - effW);
    const newX = Math.round(Math.max(0, Math.min(maxX, centerRoomX - effW / 2)));
    const newZ = Math.max(0, roomL - effD);
    return { wall: "south", newX, newZ, rotation: 180, effW, effD };
  } else {
    // West wall: Rotated 90° -> effW is along Z (origW), effD is out from wall along X (origD)
    const effW = origD;
    const effD = origW;
    const maxZ = Math.max(0, roomL - effD);
    const newX = 0;
    const newZ = Math.round(Math.max(0, Math.min(maxZ, centerRoomZ - effD / 2)));
    return { wall: "west", newX, newZ, rotation: 90, effW, effD };
  }
}

/**
 * Converts wall name and offset into 3D world positioning & orientation for Three.js.
 */
export function getOpening3DTransform(
  wall: WallName,
  offsetInches: number,
  opW: number,
  elev: number,
  roomW: number,
  roomL: number
): { posX: number; posZ: number; rotY: number; elev: number } {
  let posX = 0;
  let posZ = 0;
  let rotY = 0;
  const wallCenter = 2.75; // 5.5" wall center line

  if (wall === "north") {
    posX = -roomW / 2 + offsetInches + opW / 2;
    posZ = -roomL / 2 - wallCenter;
    rotY = 0;
  } else if (wall === "south") {
    posX = -roomW / 2 + offsetInches + opW / 2;
    posZ = roomL / 2 + wallCenter;
    rotY = Math.PI;
  } else if (wall === "east") {
    posX = roomW / 2 + wallCenter;
    posZ = -roomL / 2 + offsetInches + opW / 2;
    rotY = -Math.PI / 2;
  } else if (wall === "west") {
    posX = -roomW / 2 - wallCenter;
    posZ = -roomL / 2 + offsetInches + opW / 2;
    rotY = Math.PI / 2;
  }

  return { posX, posZ, rotY, elev };
}

/**
 * Rotates an opening to the next perpendicular wall (90 degrees).
 * CW: North -> East -> South -> West -> North
 * CCW: North -> West -> South -> East -> North
 */
export function rotateOpeningToNextWall(
  op: WallOpening,
  dims: RoomDimensions,
  direction: "cw" | "ccw" = "cw"
): { wall: WallName; offsetInches: number } {
  const cwMap: Record<WallName, WallName> = {
    north: "east",
    east: "south",
    south: "west",
    west: "north",
  };
  const ccwMap: Record<WallName, WallName> = {
    north: "west",
    west: "south",
    south: "east",
    east: "north",
  };
  const nextWall = direction === "cw" ? cwMap[op.wall] : ccwMap[op.wall];
  const opW = op.widthInches || op.width || 36;
  const curOffset = typeof op.offsetInches === "number" ? op.offsetInches : (op.offset ?? 4);
  const maxOff = getMaxWallOffset(nextWall, opW, dims);
  const newOffset = Math.max(4, Math.min(maxOff, Math.round(curOffset)));
  return { wall: nextWall, offsetInches: newOffset };
}

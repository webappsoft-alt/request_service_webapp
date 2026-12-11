import { DesignObject } from "@/modules/kitchen-rooms/types/design";
import { isTabletopItem } from "@/modules/kitchen-rooms/lib/spatial/placement";

/**
 * Checks whether an item is wall decoration (wall canvas art, framed prints,
 * floating wall shelves, wall mirrors, or hanging wall decor).
 * Wall decoration items MUST ALWAYS be set directly on the wall at eye-level mounting elevation.
 */
export function isWallDecorItem(
  item: DesignObject | { category?: string; catalogId?: string; name?: string; renderType?: string }
): boolean {
  if (!item) return false;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const name = (item.name || "").toLowerCase();
  const rt = ((item as any).renderType || "").toLowerCase();

  
  return (
    rt === "decor_wall_art" ||
    rt === "decor_wall_shelf" ||
    rt === "bath_mirror" ||
    cid.includes("wall-art") ||
    cid.includes("wall-shelf") ||
    cid.includes("wall-mirror") ||
    cid.includes("art-abs") ||
    cid.includes("art-bot") ||
    cid.includes("art-bau") ||
    cid.includes("shlf-flt") ||
    cid.includes("mirr-rnd") ||
    cid.includes("mirror-led") ||
    (cid.includes("decor") && (cid.includes("art") || cid.includes("shelf") || cid.includes("mirror"))) ||
    name.includes("canvas art") ||
    name.includes("framed art") ||
    name.includes("wall shelf") ||
    name.includes("wall mirror") ||
    name.includes("vanity mirror")
  );
}

/**
 * Checks whether an item is specifically a chimney or range hood.
 */
export function isChimneyItem(
  item: DesignObject | { category?: string; catalogId?: string; name?: string; renderType?: string; applianceStyle?: string }
): boolean {
  if (!item) return false;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const name = (item.name || "").toLowerCase();
  const rt = ((item as any).renderType || "").toLowerCase();
  const style = ((item as any).applianceStyle || "").toLowerCase();

  return (
    rt === "appliance_hood" ||
    cid.includes("hood") ||
    cid.includes("chimney") ||
    name.includes("hood") ||
    name.includes("chimney") ||
    style.includes("hood") ||
    style === "sloped_pyramid" ||
    style === "t_box_hood" ||
    style === "curved_glass_hood" ||
    style === "rustic_wood_hood"
  );
}

/**
 * Checks whether an item is wall-mounted (wall cabinet, range hood, wall decor, wall shelf, wall mirror).
 */
export function isWallMountedItem(
  item: DesignObject | { category?: string; catalogId?: string; name?: string }
): boolean {
  if (!item) return false;
  if (isWallDecorItem(item)) return true;
  if (isChimneyItem(item)) return true;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const name = (item.name || "").toLowerCase();
  return (
    cat === "wall_cabinet" ||
    cid.startsWith("wall-") ||
    cid.includes("hood") ||
    cid.includes("wall-cab") ||
    cid.includes("upper-cab") ||
    cid.includes("sconce") ||
    cid.includes("mirror") ||
    cid.includes("shelf") ||
    cid.includes("art") ||
    name.includes("wall cabinet") ||
    name.includes("upper cabinet") ||
    name.includes("glass cabinet") ||
    name.includes("shelf cabinet") ||
    name.includes("fridge cabinet") ||
    name.includes("display cabinet") ||
    name.includes("bridge cabinet") ||
    name.includes("mirror") ||
    name.includes("shelf") ||
    name.includes("art") ||
    name.includes("hood") ||
    name.includes("sconce")
  );
}

/**
 * Checks whether an item is specifically a wall cabinet.
 */
export function isWallCabinetItem(
  item: DesignObject | { category?: string; catalogId?: string; name?: string }
): boolean {
  if (!item) return false;
  // Wall decor and range hoods may have wall-prefixed catalog IDs, but are not cabinets.
  if (isChimneyItem(item as any) || isWallDecorItem(item)) return false;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const name = (item.name || "").toLowerCase();
  if (cid.includes("sconce") || name.includes("sconce")) return false;
  return (
    cat === "wall_cabinet" ||
    cid.startsWith("wall-") ||
    cid.includes("wall-cab") ||
    cid.includes("upper-cab") ||
    name.includes("wall cabinet") ||
    name.includes("upper cabinet") ||
    name.includes("glass cabinet") ||
    name.includes("shelf cabinet") ||
    name.includes("fridge cabinet") ||
    name.includes("display cabinet") ||
    name.includes("bridge cabinet")
  );
}

export interface WallSnapResult {
  x: number;
  z: number;
  rotation: number;
  y: number;
  wall: "north" | "south" | "east" | "west";
}

/**
 * Snaps a wall-mounted item to an active perimeter wall.
 * In an open canvas without perimeter walls, wall cabinets use a clean row without boundary clamping.
 */
export function snapWallCabinetToWall(
  item: DesignObject | {
    id?: string;
    category?: string;
    catalogId?: string;
    name?: string;
    dimensions: { width: number; depth: number; height: number };
    rotation?: number;
    position?: { x: number; y?: number; z: number };
  },
  rawX: number,
  rawZ: number,
  roomW: number,
  roomL: number,
  allObjects?: DesignObject[],
  activeWalls?: { north?: boolean; south?: boolean; east?: boolean; west?: boolean },
  currentWall?: "north" | "south" | "east" | "west",
  grabRatio?: number
): WallSnapResult {
  const origW = item.dimensions.width;
  const origD = item.dimensions.depth;

  const hasActiveWalls = activeWalls ? Object.values(activeWalls).some(Boolean) : true;
  const isWallActive = (w: "north" | "south" | "east" | "west") => activeWalls ? Boolean(activeWalls[w]) : true;

  // Clamp inside room boundaries even when perimeter walls are toggled off
  if (!hasActiveWalls) {
    const otherWallCabs = (allObjects || []).filter(
      (o) => o.id !== item.id && isWallCabinetItem(o)
    );
    let finalX = rawX;
    let finalZ = rawZ;
    if (otherWallCabs.length > 0) {
      const sortedByX = [...otherWallCabs].sort((a, b) => a.position.x - b.position.x);
      const rightmost = sortedByX[sortedByX.length - 1];
      const rW = rightmost.rotation === 90 || rightmost.rotation === 270 ? rightmost.dimensions.depth : rightmost.dimensions.width;
      finalX = rightmost.position.x + rW + 1;
      finalZ = rightmost.position.z;
    }
    return {
      x: Math.max(0, Math.min(Math.max(0, roomW - origW), finalX)),
      z: Math.max(0, Math.min(Math.max(0, roomL - origD), finalZ)),
      rotation: 0,
      y: 54,
      wall: "north",
    };
  }

  // Active perimeter walls exist: only consider active walls
  const isDirectCursor = typeof grabRatio === "number";
  // The footprint centre depends on rotation: an item on the west/east wall
  // spans its depth along x and its width along z. Using the unrotated
  // footprint made a west-wall item in the north-west corner tie with the
  // north wall and flip to face north.
  const rotNorm = (((item.rotation || 0) % 360) + 360) % 360;
  const sideways = rotNorm === 90 || rotNorm === 270;
  const cursorX = isDirectCursor ? rawX : rawX + (sideways ? origD : origW) / 2;
  const cursorZ = isDirectCursor ? rawZ : rawZ + (sideways ? origW : origD) / 2;
  const effectiveGrabRatio = typeof grabRatio === "number" ? Math.max(0, Math.min(1, grabRatio)) : 0.5;
  const grabOffset = effectiveGrabRatio * origW;

  let distNorth = isWallActive("north") ? Math.abs(cursorZ) : Infinity;
  let distSouth = isWallActive("south") ? Math.abs(roomL - cursorZ) : Infinity;
  let distWest = isWallActive("west") ? Math.abs(cursorX) : Infinity;
  let distEast = isWallActive("east") ? Math.abs(roomW - cursorX) : Infinity;

  const HYSTERESIS = 12;
  if (currentWall === "north") distNorth -= HYSTERESIS;
  else if (currentWall === "south") distSouth -= HYSTERESIS;
  else if (currentWall === "west") distWest -= HYSTERESIS;
  else if (currentWall === "east") distEast -= HYSTERESIS;
// Wall distance check



  const minDist = Math.min(distNorth, distSouth, distWest, distEast);

  let finalX = 0;
  let finalZ = 0;
  let finalRot = 0;
  let wall: "north" | "south" | "east" | "west" = "north";

  if (minDist === distNorth && distNorth !== Infinity) {
    wall = "north";
    finalRot = 0;
    const maxX = Math.max(0, roomW - origW);
    finalX = Math.max(0, Math.min(maxX, isDirectCursor ? cursorX - grabOffset : rawX));
    finalZ = 0;
  } else if (minDist === distSouth && distSouth !== Infinity) {
    wall = "south";
    finalRot = 180;
    const maxX = Math.max(0, roomW - origW);
    finalX = Math.max(0, Math.min(maxX, isDirectCursor ? cursorX - grabOffset : rawX));
    finalZ = Math.max(0, roomL - origD);
  } else if (minDist === distWest && distWest !== Infinity) {
    wall = "west";
    finalRot = 90;
    finalX = 0;
    const maxL = Math.max(0, roomL - origW);
    finalZ = Math.max(0, Math.min(maxL, isDirectCursor ? cursorZ - grabOffset : rawZ));
  } else if (minDist === distEast && distEast !== Infinity) {
    wall = "east";
    finalRot = 270;
    finalX = Math.max(0, roomW - origD);
    const maxL = Math.max(0, roomL - origW);
    finalZ = Math.max(0, Math.min(maxL, isDirectCursor ? cursorZ - grabOffset : rawZ));
  } else {
    wall = "north";
    finalRot = 0;
    finalX = Math.round(rawX);
    finalZ = 0;
  }

  let finalY = 54;
  if (isChimneyItem(item)) {
    finalY = 66;
  } else if (isWallCabinetItem(item)) {
    finalY = typeof item.position?.y === "number" && item.position.y >= 54 ? item.position.y : 54;
  } else if (isWallDecorItem(item)) {
    finalY = typeof item.position?.y === "number" && item.position.y > 0 ? item.position.y : 50;
  } else {
    finalY = typeof item.position?.y === "number" && item.position.y > 0 ? item.position.y : 54;
  }
  if (allObjects && allObjects.length > 0) {
    const otherObjects = allObjects.filter((o) => o.id !== item.id);
    const stackY = calculateStackedElevation(
      {
        ...item,
        rotation: finalRot,
        position: item.position
          ? { x: item.position.x, y: undefined, z: item.position.z }
          : undefined,
      },
      finalX,
      finalZ,
      otherObjects
    );
    finalY = Math.max(isWallDecorItem(item) ? 50 : 54, stackY);
  }

  return {
    x: finalX,
    z: finalZ,
    rotation: finalRot,
    y: finalY,
    wall,
  };
}

export const snapWallItemToWall = snapWallCabinetToWall;

export interface ChimneySnapResult {
  x: number;
  z: number;
  rotation: number;
  y: number;
  wall: "north" | "south" | "east" | "west";
  snappedToRange?: boolean;
}

/**
 * Strictly snaps a chimney range hood above an unoccupied range/cooktop,
 * or places it side-by-side in a single row with matching rotation (just like cabinets).
 * In an open canvas without perimeter walls, chimneys NEVER teleport to imaginary South/East/West walls!
 */
export function snapChimneyToWallOrRange(
  item: DesignObject | {
    id?: string;
    category?: string;
    catalogId?: string;
    name?: string;
    dimensions: { width: number; depth: number; height: number };
    rotation?: number;
    position?: { x: number; y?: number; z: number };
  },
  rawX: number,
  rawZ: number,
  roomW: number,
  roomL: number,
  allObjects?: DesignObject[],
  preferSnapToExistingRange: boolean = true,
  activeWalls?: { north?: boolean; south?: boolean; east?: boolean; west?: boolean },
  currentWall?: "north" | "south" | "east" | "west",
  grabRatio?: number
): ChimneySnapResult {
  const origW = item.dimensions.width;
  const origD = item.dimensions.depth;

  // Find all other chimneys currently in the room (to avoid stacking/overlapping)
  const otherChimneys = (allObjects || []).filter(
    (o) => o.id !== item.id && (isChimneyItem(o) || (o.catalogId || "").toLowerCase().includes("hood"))
  );

  // 1. Check if there is an UNOCCUPIED cooktop / range in the room to mount directly above
  if (allObjects && allObjects.length > 0) {
    const rangeObjs = allObjects.filter((o) => {
      if (o.id && item.id && o.id === item.id) return false;
      const cid = (o.catalogId || "").toLowerCase();
      const rt = ((o as any).renderType || "").toLowerCase();
      const name = (o.name || "").toLowerCase();
      return (
        rt === "appliance_range" ||
        rt === "appliance_cooktop" ||
        cid.includes("range") ||
        cid.includes("cooktop") ||
        cid.includes("stove") ||
        name.includes("range") ||
        name.includes("cooktop")
      );
    });

    if (rangeObjs.length > 0) {
      let bestRange: DesignObject | null = null;
      let bestDist = Infinity;

      for (const r of rangeObjs) {
        const isRot = r.rotation === 90 || r.rotation === 270;
        const rW = isRot ? r.dimensions.depth : r.dimensions.width;
        const rD = isRot ? r.dimensions.width : r.dimensions.depth;
        const rCenterX = r.position.x + rW / 2;
        const rCenterZ = r.position.z + rD / 2;

        // Check if another chimney is already sitting above this range
        const isOccupiedByAnother = otherChimneys.some((ch) => {
          const chRot = ch.rotation || 0;
          const chIsRot = chRot === 90 || chRot === 270;
          const chW = chIsRot ? ch.dimensions.depth : ch.dimensions.width;
          const chD = chIsRot ? ch.dimensions.width : ch.dimensions.depth;
          const chCenterX = ch.position.x + chW / 2;
          const chCenterZ = ch.position.z + chD / 2;
          return Math.hypot(chCenterX - rCenterX, chCenterZ - rCenterZ) < 18;
        });

        if (isOccupiedByAnother) {
          continue; // Do NOT snap a second chimney onto an already occupied range!
        }

        const candidateCenterX = rawX + origW / 2;
        const candidateCenterZ = rawZ + origD / 2;

        const dist = Math.hypot(candidateCenterX - rCenterX, candidateCenterZ - rCenterZ);
        if (dist < bestDist) {
          bestDist = dist;
          bestRange = r;
        }
      }

      // If close to an unoccupied range (within 48" radius) or initial placement with preferSnapToExistingRange
      if (bestRange && (preferSnapToExistingRange || bestDist < 48)) {
        const rRot = bestRange.rotation || 0;
        const isRot = rRot === 90 || rRot === 270;
        const rW = isRot ? bestRange.dimensions.depth : bestRange.dimensions.width;
        const rD = isRot ? bestRange.dimensions.width : bestRange.dimensions.depth;

        const hoodW = isRot ? origD : origW;
        const hoodD = isRot ? origW : origD;

        // Center hood horizontally over cooktop / range
        const snappedX = Math.round(bestRange.position.x + (rW - hoodW) / 2);
        const snappedZ = Math.round(bestRange.position.z + (rD - hoodD) / 2);

        let wall: "north" | "south" | "east" | "west" = "north";
        if (rRot === 0) wall = "north";
        else if (rRot === 180) wall = "south";
        else if (rRot === 90) wall = "west";
        else if (rRot === 270) wall = "east";

        const maxX = Math.max(0, roomW - hoodW);
        const maxZ = Math.max(0, roomL - hoodD);

        return {
          x: Math.max(0, Math.min(maxX, snappedX)),
          z: Math.max(0, Math.min(maxZ, snappedZ)),
          rotation: rRot,
          y: 66,
          wall,
          snappedToRange: true,
        };
      }
    }
  }

  // Check if perimeter walls are actually configured and active
  const hasActiveWalls = activeWalls ? Object.values(activeWalls).some(Boolean) : true;
  const isWallActive = (w: "north" | "south" | "east" | "west") => activeWalls ? Boolean(activeWalls[w]) : true;

  // 2. OPEN CANVAS / NO BOUNDARY WALLS SET:
  // Place side-by-side next to the existing chimney in the SAME row with SAME rotation!
  // NEVER teleport to West, East, or South imaginary walls!
  if (!hasActiveWalls) {
    if (preferSnapToExistingRange && otherChimneys.length > 0) {
      // Find the rightmost chimney
      const sortedByX = [...otherChimneys].sort((a, b) => a.position.x - b.position.x);
      const rightmost = sortedByX[sortedByX.length - 1];
      const rRot = rightmost.rotation || 0;
      const rIsRot = rRot === 90 || rRot === 270;
      const rW = rIsRot ? rightmost.dimensions.depth : rightmost.dimensions.width;

      return {
        x: rightmost.position.x + rW + 2, // Immediately on the right side!
        z: rightmost.position.z,          // Same row!
        rotation: rRot,                   // Same rotation!
        y: 66,
        wall: "north",
        snappedToRange: false,
      };
    }

    // First chimney placed on open canvas:
    return {
      x: rawX,
      z: rawZ,
      rotation: 0,
      y: 66,
      wall: "north",
      snappedToRange: false,
    };
  }

  // 3. BOUNDARY WALLS ARE ACTIVE:
  // Strictly snap ONLY to active walls
  const isDirectCursor = typeof grabRatio === "number";
  // The footprint centre depends on rotation: an item on the west/east wall
  // spans its depth along x and its width along z. Using the unrotated
  // footprint made a west-wall item in the north-west corner tie with the
  // north wall and flip to face north.
  const rotNorm = (((item.rotation || 0) % 360) + 360) % 360;
  const sideways = rotNorm === 90 || rotNorm === 270;
  const cursorX = isDirectCursor ? rawX : rawX + (sideways ? origD : origW) / 2;
  const cursorZ = isDirectCursor ? rawZ : rawZ + (sideways ? origW : origD) / 2;
  const effectiveGrabRatio = typeof grabRatio === "number" ? Math.max(0, Math.min(1, grabRatio)) : 0.5;
  const grabOffset = effectiveGrabRatio * origW;

  let distNorth = isWallActive("north") ? Math.abs(cursorZ) : Infinity;
  let distSouth = isWallActive("south") ? Math.abs(roomL - cursorZ) : Infinity;
  let distWest = isWallActive("west") ? Math.abs(cursorX) : Infinity;
  let distEast = isWallActive("east") ? Math.abs(roomW - cursorX) : Infinity;

  const HYSTERESIS = 12;
  if (currentWall === "north") distNorth -= HYSTERESIS;
  else if (currentWall === "south") distSouth -= HYSTERESIS;
  else if (currentWall === "west") distWest -= HYSTERESIS;
  else if (currentWall === "east") distEast -= HYSTERESIS;
// Wall distance check



  const minDist = Math.min(distNorth, distSouth, distWest, distEast);

  let finalX = 0;
  let finalZ = 0;
  let finalRot = 0;
  let wall: "north" | "south" | "east" | "west" = "north";

  if (minDist === distNorth && distNorth !== Infinity) {
    wall = "north";
    finalRot = 0;
    const maxX = Math.max(0, roomW - origW);
    finalX = Math.round(Math.max(0, Math.min(maxX, isDirectCursor ? cursorX - grabOffset : rawX)));
    finalZ = 0;
  } else if (minDist === distSouth && distSouth !== Infinity) {
    wall = "south";
    finalRot = 180;
    const maxX = Math.max(0, roomW - origW);
    finalX = Math.round(Math.max(0, Math.min(maxX, isDirectCursor ? cursorX - grabOffset : rawX)));
    finalZ = Math.max(0, roomL - origD);
  } else if (minDist === distWest && distWest !== Infinity) {
    wall = "west";
    finalRot = 90;
    finalX = 0;
    const maxL = Math.max(0, roomL - origW);
    finalZ = Math.round(Math.max(0, Math.min(maxL, isDirectCursor ? cursorZ - grabOffset : rawZ)));
  } else if (minDist === distEast && distEast !== Infinity) {
    wall = "east";
    finalRot = 270;
    finalX = Math.max(0, roomW - origD);
    const maxL = Math.max(0, roomL - origW);
    finalZ = Math.round(Math.max(0, Math.min(maxL, isDirectCursor ? cursorZ - grabOffset : rawZ)));
  } else {
    wall = "north";
    finalRot = 0;
    finalX = Math.round(rawX);
    finalZ = 0;
  }

  // 4. Side-by-side positioning along the active wall run:
  if (preferSnapToExistingRange && otherChimneys.length > 0) {
    const spacing = 2.0; // 2" gap between adjacent chimneys
    if (wall === "north" || wall === "south") {
      const colliding = otherChimneys.filter((ch) => {
        const chRot = ch.rotation || 0;
        const chIsRot = chRot === 90 || chRot === 270;
        const chW = chIsRot ? ch.dimensions.depth : ch.dimensions.width;
        const chD = chIsRot ? ch.dimensions.width : ch.dimensions.depth;
        const zMatch = Math.abs(ch.position.z - finalZ) < chD + 10;
        const xOverlap = Math.min(finalX + origW, ch.position.x + chW) - Math.max(finalX, ch.position.x);
        return zMatch && xOverlap > 0;
      });

      if (colliding.length > 0) {
        // Place to the right of the rightmost chimney along this wall
        const rightmost = Math.max(...colliding.map((c) => {
          const cRot = c.rotation || 0;
          const cW = (cRot === 90 || cRot === 270) ? c.dimensions.depth : c.dimensions.width;
          return c.position.x + cW;
        }));
        finalX = rightmost + spacing;
      }
    } else if (wall === "west" || wall === "east") {
      const colliding = otherChimneys.filter((ch) => {
        const chRot = ch.rotation || 0;
        const chIsRot = chRot === 90 || chRot === 270;
        const chW = chIsRot ? ch.dimensions.depth : ch.dimensions.width;
        const chD = chIsRot ? ch.dimensions.width : ch.dimensions.depth;
        const xMatch = Math.abs(ch.position.x - finalX) < chW + 10;
        const zOverlap = Math.min(finalZ + origW, ch.position.z + chD) - Math.max(finalZ, ch.position.z);
        return xMatch && zOverlap > 0;
      });

      if (colliding.length > 0) {
        const bottommost = Math.max(...colliding.map((c) => {
          const cRot = c.rotation || 0;
          const cD = (cRot === 90 || cRot === 270) ? c.dimensions.width : c.dimensions.depth;
          return c.position.z + cD;
        }));
        finalZ = bottommost + spacing;
      }
    }
  }

  return {
    x: finalX,
    z: finalZ,
    rotation: finalRot,
    y: 66,
    wall,
    snappedToRange: false,
  };
}

/**
 * Checks whether an object is a wall, pillar, column, or architectural partition.
 * Walls must NEVER stack or elevate on top of other objects.
 */
export function isWallObject(
  item: DesignObject | { category?: string; catalogId?: string; name?: string }
): boolean {
  if (!item) return false;
  if (isWallDecorItem(item)) return false;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const name = (item.name || "").toLowerCase();

  return (
    cat === "wall" ||
    cid.includes("wall-solid") ||
    cid.includes("wall-half") ||
    cid.includes("island-wall") ||
    cid.includes("bumpout") ||
    cid.includes("pillar") ||
    cid.includes("column") ||
    (name.includes("wall") &&
      !name.includes("wall cabinet") &&
      !name.includes("shelf") &&
      !name.includes("art") &&
      !name.includes("mirror") &&
      !name.includes("decor"))
  );
}

/**
 * Gets effective horizontal dimensions taking 90° or 270° rotation into account.
 */
export function getEffectiveFootprint(
  obj: { dimensions: { width: number; depth: number; height: number }; rotation?: number }
): { effW: number; effD: number; effH: number } {
  const isRot = obj.rotation === 90 || obj.rotation === 270;
  return {
    effW: isRot ? obj.dimensions.depth : obj.dimensions.width,
    effD: isRot ? obj.dimensions.width : obj.dimensions.depth,
    effH: obj.dimensions.height || 36,
  };
}

/**
 * Nearest position to (x, z) where a floor item of size width × depth does not
 * overlap any other floor item and stays inside the room. Searches square
 * rings outward in `step` inches. Returns null when the floor has no room.
 */
export function findNearestFreeFloorSpot(
  size: { width: number; depth: number },
  x: number,
  z: number,
  room: { widthInches: number; lengthInches: number },
  objects: DesignObject[],
  step = 2
): { x: number; z: number } | null {
  const maxX = Math.max(0, room.widthInches - size.width);
  const maxZ = Math.max(0, room.lengthInches - size.depth);
  const blockers = objects
    .filter((o) => isFloorItem(o))
    .map((o) => ({ ...getEffectiveFootprint(o), x: o.position.x, z: o.position.z }));
  const free = (cx: number, cz: number) =>
    !blockers.some(
      (b) => cx < b.x + b.effW && cx + size.width > b.x && cz < b.z + b.effD && cz + size.depth > b.z
    );
  const clampX = (v: number) => Math.max(0, Math.min(maxX, v));
  const clampZ = (v: number) => Math.max(0, Math.min(maxZ, v));
  const x0 = clampX(Math.round(x));
  const z0 = clampZ(Math.round(z));
  if (free(x0, z0)) return { x: x0, z: z0 };
  const maxRing = Math.ceil(Math.max(room.widthInches, room.lengthInches) / step);
  for (let ring = 1; ring <= maxRing; ring++) {
    let best: { x: number; z: number; d: number } | null = null;
    for (let i = -ring; i <= ring; i++) {
      for (const [dx, dz] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
        const cx = x0 + dx * step;
        const cz = z0 + dz * step;
        if (cx < 0 || cz < 0 || cx > maxX || cz > maxZ) continue;
        if (!free(cx, cz)) continue;
        const d = (cx - x0) ** 2 + (cz - z0) ** 2;
        if (!best || d < best.d) best = { x: cx, z: cz, d };
      }
    }
    if (best) return { x: best.x, z: best.z };
  }
  return null;
}

/**
 * Checks whether an item is specifically a countertop accessory, tabletop decor,
 * or pre-cut countertop slab that is designed to sit ON TOP of a cabinet or table surface.
 */
export function isCountertopItem(
  item: DesignObject | { category?: string; catalogId?: string; name?: string }
): boolean {
  if (!item) return false;
  if (isWallDecorItem(item)) return false;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const name = (item.name || "").toLowerCase();

  if (cat === "appliance" || cid.includes("appliance-micro") || (item as any)?.renderType === "appliance_microwave") {
    return false;
  }
  // Cabinets stand on the floor or hang on the wall even when their id names
  // what they hold ("microwave drawer base", "wine cabinet").
  if (cat.includes("cabinet")) return false;

  return (
    cat === "decor" ||
    cat === "countertop" ||
    cid.includes("countertop") ||
    cid.includes("fruit") ||
    cid.includes("bowl") ||
    cid.includes("flower") ||
    cid.includes("vase") ||
    cid.includes("plant") ||
    cid.includes("pampas") ||
    cid.includes("micro") ||
    cid.includes("toaster") ||
    cid.includes("coffee") ||
    cid.includes("wine") ||
    cid.includes("dish") ||
    name.includes("countertop") ||
    name.includes("fruit") ||
    name.includes("bowl") ||
    name.includes("flower") ||
    name.includes("vase") ||
    name.includes("microwave") ||
    name.includes("toaster") ||
    name.includes("coffee")
  );
}

/**
 * Checks whether an item is a floor-standing object (base cabinet, tall pantry,
 * island cabinet, appliance, dining table, chair, bath fixture, etc.).
 * Floor items are permanently grounded on the floor (y=0) and NEVER elevate on top of other items.
 */
export function isFloorItem(
  item: DesignObject | { category?: string; catalogId?: string; name?: string }
): boolean {
  if (!item) return true;
  if (isWallDecorItem(item)) return false;
  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();

  if (isWallObject(item)) return true;
  if (
    cat === "wall_cabinet" ||
    isChimneyItem(item) ||
    cid.includes("hood") ||
    cid.includes("art") ||
    cid.includes("shelf") ||
    cid.includes("mirror")
  ) {
    return false;
  }
  if (isCountertopItem(item)) {
    return false;
  }
  return true;
}

/**
 * Checks whether an item can serve as a horizontal supporting surface
 * that other items can sit on top of (base cabinets, island cabinets, vanities, dining tables, countertop slabs).
 */
export function isSupportingSurface(
  other: DesignObject | { category?: string; catalogId?: string; name?: string }
): boolean {
  if (!other) return false;
  const cat = (other.category || "").toLowerCase();
  const cid = (other.catalogId || "").toLowerCase();
  const name = (other.name || "").toLowerCase();

  // Walls, ceiling, upper pendants, range hoods CANNOT support items
  if (isWallObject(other)) return false;
  if (
    cat === "ceiling" ||
    cat === "pendant" ||
    cat === "decor" ||
    cat === "tall_cabinet" ||
    cat === "bath_fixture" ||
    cid.includes("ceiling") ||
    cid.includes("pendant") ||
    cid.includes("chandelier") ||
    cid.includes("hood") ||
    cid.includes("chair") ||
    cid.includes("stool") ||
    cid.includes("dining-set") ||
    cid.includes("flower") ||
    cid.includes("vase") ||
    cid.includes("plant") ||
    cid.includes("tree") ||
    cid.includes("fruit") ||
    cid.includes("bowl") ||
    cid.includes("fridge") ||
    cid.includes("toilet") ||
    cid.includes("tub") ||
    cid.includes("shower")
  ) {
    return false;
  }

  // Pure flat wall art does not have horizontal surface
  if ((cid.includes("wall-art") || cid.includes("art-abs") || cid.includes("art-bot") || cid.includes("art-bau")) && !cid.includes("shelf")) {
    return false;
  }

  // Only true horizontal counter/table surfaces can support tabletop items
  return (
    cat === "base_cabinet" ||
    cat === "island_cabinet" ||
    cat === "vanity" ||
    cid.includes("table") ||
    cid.includes("island") ||
    cid.includes("base-") ||
    cid.includes("vanity") ||
    cid.includes("dishwasher") ||
    name.includes("table") ||
    name.includes("island") ||
    name.includes("cabinet") ||
    name.includes("vanity")
  );
}

/**
 * Calculates the exact stacking elevation (Y position) for an object at candidate coordinates (posX, posZ).
 * Whenever an object is moved over any other object, it moves OVER the item, sitting on its top surface.
 * When dragged into open space, it drops cleanly back down to floor level (Y = 0) or default wall elevation.
 */
export function calculateStackedElevation(
  item: DesignObject | {
    id?: string;
    category?: string;
    catalogId?: string;
    name?: string;
    dimensions: { width: number; depth: number; height: number };
    rotation?: number;
    position?: { x: number; y?: number; z: number };
  },
  posX: number,
  posZ: number,
  allObjects: DesignObject[],
  options?: { defaultY?: number; currentRotation?: number }
): number {
  // Architectural perimeter room walls and floor-grounded furniture/appliances must NEVER float onto other items
  if (isWallObject(item)) {
    return 0;
  }

  const cat = (item.category || "").toLowerCase();
  const cid = (item.catalogId || "").toLowerCase();
  const isFloorFurnitureOrFixture =
    cat === "furniture" ||
    cat === "island_cabinet" ||
    cat === "base_cabinet" ||
    cat === "tall_cabinet" ||
    cat === "vanity" ||
    cat === "bath_fixture" ||
    cid.includes("dining") ||
    cid.includes("table") ||
    cid.includes("chair") ||
    cid.includes("stool") ||
    cid.includes("fridge") ||
    cid.includes("dishwasher") ||
    cid.includes("cooktop") ||
    cid.includes("range") ||
    cid.includes("toilet") ||
    cid.includes("tub") ||
    cid.includes("shower");
  // Decor is never floor furniture, even when its id contains a furniture word
  // ("decor-table-flowers" is a flower vase that sits ON a table).
  if (
    isFloorFurnitureOrFixture &&
    cat !== "decor" &&
    !isWallDecorItem(item) &&
    !isChimneyItem(item) &&
    !isWallCabinetItem(item)
  ) {
    return 0;
  }

  const rot = options?.currentRotation !== undefined ? options.currentRotation : (item.rotation || 0);
  const isRot = rot === 90 || rot === 270;
  const effW = isRot ? item.dimensions.depth : item.dimensions.width;
  const effD = isRot ? item.dimensions.width : item.dimensions.depth;

  const itemMinX = posX;
  const itemMaxX = posX + effW;
  const itemMinZ = posZ;
  const itemMaxZ = posZ + effD;

  const naturalItemY =
    options?.defaultY !== undefined
      ? options.defaultY
      : isWallCabinetItem(item)
      ? 54
      : isChimneyItem(item) || cid.includes("hood")
      ? 66
      : isWallDecorItem(item)
      ? 50
      : 0;

  const itemBaseY =
    typeof item.position?.y === "number" ? item.position.y : naturalItemY;
  const itemH = item.dimensions?.height || 34.5;
  const itemTop = itemBaseY + itemH;

  let highestSurface = 0;

  for (const other of allObjects) {
    // Cannot stack on itself
    if (other.id && item.id && other.id === item.id) continue;

    // Must be a valid surface
    if (!isSupportingSurface(other)) continue;

    const otherBaseY = typeof other.position?.y === "number" ? other.position.y : 0;
    const otherH = other.dimensions?.height || 34.5;
    const otherTop = otherBaseY + otherH;

    // If other is completely above item's top (e.g. wall cabinet above a base cabinet),
    // item slides cleanly underneath without elevating
    if (otherBaseY >= itemTop - 0.5) {
      continue;
    }

    const otherRot = other.rotation === 90 || other.rotation === 270;
    const otherW = otherRot ? other.dimensions.depth : other.dimensions.width;
    const otherD = otherRot ? other.dimensions.width : other.dimensions.depth;

    const otherMinX = other.position.x;
    const otherMaxX = other.position.x + otherW;
    const otherMinZ = other.position.z;
    const otherMaxZ = other.position.z + otherD;

    // Check horizontal 2D AABB intersection (at least 0.1" overlap)
    const overlapX = Math.min(itemMaxX, otherMaxX) - Math.max(itemMinX, otherMinX);
    const overlapZ = Math.min(itemMaxZ, otherMaxZ) - Math.max(itemMinZ, otherMinZ);

    if (overlapX > 0.1 && overlapZ > 0.1) {
      // Tabletop items obey gravity: they rest on the highest supporting top
      // under them, including when their stored base already equals that top
      // (the old strict ">" check missed exact contact and let stale y float).
      // Other items only elevate when they would collide vertically.
      const restsHere = isTabletopItem(item as any)
        ? otherTop > highestSurface
        : otherTop > highestSurface && otherTop > itemBaseY;
      if (restsHere) {
        highestSurface = otherTop;
      }
    }
  }

  if (highestSurface > 0) {
    if (cat === "wall_cabinet") {
      return Math.max(54, highestSurface);
    }
    if (isChimneyItem(item) || cid.includes("hood")) {
      return Math.max(66, highestSurface);
    }
    return highestSurface;
  }

  // Default elevations when no underlying item exists
  if (cat === "wall_cabinet") {
    return 54;
  }
  if (isChimneyItem(item) || cid.includes("hood")) {
    return 66;
  }
  if (isWallDecorItem(item) || cid.includes("art") || cid.includes("shelf") || cid.includes("mirror")) {
    return item.position && typeof item.position.y === "number" && item.position.y > 0
      ? item.position.y
      : 50;
  }

  // Non-wall items drop to the floor (0) if there is no supporting object underneath
  return 0;
}

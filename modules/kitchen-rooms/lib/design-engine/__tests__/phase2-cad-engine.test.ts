import { describe, it, expect } from "vitest";
import {
  calculateRoomAreaSqFt,
  calculateRoomPerimeterLF,
  formatFeetInches,
  parseDimensionString,
  getObject2DBounds,
  isBoundingBoxOverlap,
  isObjectInsideRoom,
  clampObjectToRoom,
} from "../cad-math";
import { snapToGrid, calculateObjectSnap } from "../snap-engine";
import { calculateWallClearances, calculateFacingWalkways } from "../dimension-system";
import { getRoomStatistics, validateRoomDesign, instantiateRoomTemplate } from "../room-manager";
import { stepOpeningAlongWalls, rotateOpeningToNextWall, getMaxWallOffset } from "../../wall-navigation";
import { DesignObject, RoomDimensions, WallOpening, ProjectDesign } from "@/modules/kitchen-rooms/types/design";
import { ROOM_TEMPLATES } from "@/modules/kitchen-rooms/types/templates";

describe("Phase 2 CAD Design Engine - Architectural Math & Dimensions", () => {
  const sampleRoom: RoomDimensions = {
    widthInches: 168, // 14 ft
    lengthInches: 144, // 12 ft
    heightInches: 108, // 9 ft
  };

  it("calculates accurate floor area in square feet", () => {
    // 14 * 12 = 168 sq ft
    const area = calculateRoomAreaSqFt(sampleRoom);
    expect(area).toBe(168);
  });

  it("calculates accurate room perimeter in linear feet", () => {
    // 2 * (14 + 12) = 52 LF
    const perimeter = calculateRoomPerimeterLF(sampleRoom);
    expect(perimeter).toBe(52);
  });

  it("formats inch values into standard architectural foot-and-inch strings", () => {
    expect(formatFeetInches(168)).toBe('14\'-0"');
    expect(formatFeetInches(144)).toBe('12\'-0"');
    expect(formatFeetInches(36)).toBe('3\'-0"');
    expect(formatFeetInches(24)).toBe('2\'-0"');
    expect(formatFeetInches(34.5)).toBe('2\'-10 1/2"');
    expect(formatFeetInches(8.25)).toBe('8 1/4"');
  });

  it("parses user-entered dimension strings into total inches", () => {
    expect(parseDimensionString("14'")).toBe(168);
    expect(parseDimensionString("14ft")).toBe(168);
    expect(parseDimensionString("14' 6\"")).toBe(174);
    expect(parseDimensionString("14'-6\"")).toBe(174);
    expect(parseDimensionString("168")).toBe(168);
    expect(parseDimensionString("36\"")).toBe(36);
  });
});

describe("Phase 2 CAD Design Engine - 2D Bounding Boxes & Rotations", () => {
  const baseCabinet: DesignObject = {
    id: "b1",
    catalogId: "base-36",
    name: "Base Cabinet 36\"",
    category: "base_cabinet",
    position: { x: 20, y: 0, z: 10 },
    rotation: 0,
    dimensions: { width: 36, height: 34.5, depth: 24 },
  };

  it("computes accurate 2D bounds for unrotated objects", () => {
    const bounds = getObject2DBounds(baseCabinet);
    expect(bounds.minX).toBe(20);
    expect(bounds.maxX).toBe(56);
    expect(bounds.minZ).toBe(10);
    expect(bounds.maxZ).toBe(34);
    expect(bounds.width).toBe(36);
    expect(bounds.depth).toBe(24);
  });

  it("computes accurate 2D bounds for 90-degree rotated objects", () => {
    const rotatedObj = { ...baseCabinet, rotation: 90 };
    const bounds = getObject2DBounds(rotatedObj);
    // At 90 degrees, width is 24, depth is 36
    expect(bounds.width).toBe(24);
    expect(bounds.depth).toBe(36);
    expect(bounds.maxX).toBe(44);
    expect(bounds.maxZ).toBe(46);
  });

  it("detects 2D overlaps between colliding cabinets", () => {
    const boxA = getObject2DBounds(baseCabinet);
    // Overlapping object
    const boxB = getObject2DBounds({
      ...baseCabinet,
      id: "b2",
      position: { x: 40, y: 0, z: 15 },
    });
    expect(isBoundingBoxOverlap(boxA, boxB)).toBe(true);

    // Non-overlapping adjacent object
    const boxC = getObject2DBounds({
      ...baseCabinet,
      id: "b3",
      position: { x: 56, y: 0, z: 10 },
    });
    expect(isBoundingBoxOverlap(boxA, boxC)).toBe(false);
  });

  it("clamps objects strictly inside room boundaries", () => {
    const room: RoomDimensions = { widthInches: 100, lengthInches: 100, heightInches: 96 };
    // Object pushed beyond east and south boundaries
    const outsideObj: DesignObject = {
      ...baseCabinet,
      position: { x: 80, y: 0, z: 90 }, // width 36, depth 24 -> maxX 116, maxZ 114
    };

    expect(isObjectInsideRoom(outsideObj, room)).toBe(false);

    const clamped = clampObjectToRoom(outsideObj, room);
    expect(clamped.x).toBe(100 - 36); // 64
    expect(clamped.z).toBe(100 - 24); // 76
  });
});

describe("Phase 2 CAD Design Engine - Snapping & Alignment", () => {
  const room: RoomDimensions = { widthInches: 168, lengthInches: 144, heightInches: 108 };

  it("snaps coordinates to grid increments", () => {
    expect(snapToGrid(14.3, 1)).toBe(14);
    expect(snapToGrid(14.7, 1)).toBe(15);
    expect(snapToGrid(25.4, 3)).toBe(24);
    expect(snapToGrid(26.1, 3)).toBe(27);
  });

  it("magnetically snaps cabinets to room walls within snap threshold", () => {
    const cab: DesignObject = {
      id: "c1",
      catalogId: "base-36",
      name: "Base Cabinet 36\"",
      category: "base_cabinet",
      position: { x: 24, y: 0, z: 1.8 }, // 1.8" from North wall -> should snap to 0
      rotation: 0,
      dimensions: { width: 36, height: 34.5, depth: 24 },
    };

    const snap = calculateObjectSnap(cab, 24, 1.8, [cab], room, { wallSnapThreshold: 3 });
    expect(snap.snappedWall).toBe("north");
    expect(snap.z).toBe(0);
  });

  it("magnetically locks adjacent modular cabinets side-by-side with 0 gap", () => {
    const leftCabinet: DesignObject = {
      id: "c1",
      catalogId: "base-36",
      name: "Base Cabinet 1",
      category: "base_cabinet",
      position: { x: 0, y: 0, z: 0 },
      rotation: 0,
      dimensions: { width: 36, height: 34.5, depth: 24 },
    };

    const movingCabinet: DesignObject = {
      id: "c2",
      catalogId: "base-24",
      name: "Base Cabinet 2",
      category: "base_cabinet",
      position: { x: 37.5, y: 0, z: 0 }, // 1.5" gap from left cabinet -> within 3" snap threshold
      rotation: 0,
      dimensions: { width: 24, height: 34.5, depth: 24 },
    };

    const snap = calculateObjectSnap(movingCabinet, 37.5, 0, [leftCabinet, movingCabinet], room, {
      objectSnapThreshold: 3,
    });

    expect(snap.snappedAdjacentId).toBe("c1");
    expect(snap.x).toBe(36); // Snapped right against c1's right edge
  });
});

describe("Phase 2 CAD Design Engine - Wall Navigation & Openings", () => {
  const room: RoomDimensions = { widthInches: 168, lengthInches: 144, heightInches: 108 };

  const testDoor: WallOpening = {
    id: "d1",
    name: "Entry Door 36\"",
    type: "door",
    wall: "south",
    offsetInches: 50,
    widthInches: 36,
    heightInches: 84,
    swingSide: "inswing",
    swingDirection: "right",
  };

  it("calculates maximum allowed offset on walls", () => {
    // South wall is 168" wide, opening is 36" -> max offset is 132"
    expect(getMaxWallOffset("south", 36, room)).toBe(132);
    // East wall is 144" long, opening is 36" -> max offset is 108"
    expect(getMaxWallOffset("east", 36, room)).toBe(108);
  });

  it("steps openings along the wall perimeter seamlessly", () => {
    const stepped = stepOpeningAlongWalls(testDoor, 10, room);
    expect(stepped.wall).toBe("south");
    expect(stepped.offsetInches).toBe(60);
  });

  it("rotates openings around walls clockwise and counter-clockwise", () => {
    // South -> West -> North -> East
    const rotCW = rotateOpeningToNextWall(testDoor, room, "cw");
    expect(rotCW.wall).toBe("west");

    const rotCCW = rotateOpeningToNextWall(testDoor, room, "ccw");
    expect(rotCCW.wall).toBe("east");
  });
});

describe("Phase 2 CAD Design Engine - Dimension Callouts & Walkway Clearances", () => {
  const room: RoomDimensions = { widthInches: 168, lengthInches: 144, heightInches: 108 };

  const island: DesignObject = {
    id: "island-1",
    catalogId: "island-72",
    name: "Kitchen Island",
    category: "island_cabinet",
    position: { x: 48, y: 0, z: 60 },
    rotation: 0,
    dimensions: { width: 72, height: 36, depth: 36 },
  };

  const perimeterRun: DesignObject = {
    id: "base-run",
    catalogId: "base-36",
    name: "North Base Run",
    category: "base_cabinet",
    position: { x: 48, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 72, height: 34.5, depth: 24 },
  };

  it("calculates clearances to all 4 room perimeter walls", () => {
    const clearances = calculateWallClearances(island, room);
    expect(clearances.north).toBe(60); // z is 60
    expect(clearances.west).toBe(48); // x is 48
    expect(clearances.east).toBe(168 - (48 + 72)); // 48
    expect(clearances.south).toBe(144 - (60 + 36)); // 48
    expect(clearances.formatted.north).toBe('5\'-0"');
    expect(clearances.formatted.west).toBe('4\'-0"');
  });

  it("calculates walkway clearances between facing island and perimeter run", () => {
    // Perimeter run ends at Z = 24. Island begins at Z = 60. Walkway is 36"
    const walkways = calculateFacingWalkways(island, [island, perimeterRun]);
    expect(walkways.length).toBeGreaterThan(0);
    const walkway = walkways[0];
    expect(walkway.distanceInches).toBe(36);
    expect(walkway.formatted).toBe('3\'-0"');
    expect(walkway.isCompliantNKBA).toBe(true); // >= 36"
  });
});

describe("Phase 2 CAD Design Engine - Room Templates & Persistence Verification", () => {
  it("verifies all built-in starter templates are valid and structurally sound", () => {
    expect(ROOM_TEMPLATES.length).toBeGreaterThanOrEqual(4);

    for (const tmpl of ROOM_TEMPLATES) {
      const validation = validateRoomDesign({
        dimensions: tmpl.dimensions,
        objects: tmpl.objects,
        openings: tmpl.openings,
      });

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    }
  });

  it("instantiates templates with unique IDs and preserves geometry", () => {
    const design = instantiateRoomTemplate("kitchen-l-island", "My Custom Kitchen");
    expect(design).not.toBeNull();
    expect(design?.name).toBe("My Custom Kitchen");
    expect(design?.objects.length).toBeGreaterThan(0);
    expect(design?.dimensions.widthInches).toBe(168);
    expect(design?.dimensions.lengthInches).toBe(144);
  });

  it("verifies roundtrip project design serialization without loss of attributes", () => {
    const original = instantiateRoomTemplate("kitchen-l-island", "Persistence Test")!;
    const serialized = JSON.stringify(original);
    const restored: ProjectDesign = JSON.parse(serialized);

    expect(restored.id).toBe(original.id);
    expect(restored.dimensions).toEqual(original.dimensions);
    expect(restored.objects.length).toBe(original.objects.length);
    expect(restored.openings.length).toBe(original.openings.length);
    expect(restored.materials).toEqual(original.materials);

    // Verify statistics match
    const originalStats = getRoomStatistics(original.dimensions, original.objects, original.openings);
    const restoredStats = getRoomStatistics(restored.dimensions, restored.objects, restored.openings);
    expect(restoredStats).toEqual(originalStats);
  });
});

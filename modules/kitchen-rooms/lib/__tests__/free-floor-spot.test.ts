import { describe, expect, it } from "vitest";
import { findNearestFreeFloorSpot } from "@/modules/kitchen-rooms/lib/object-stacking";

const room = { widthInches: 168, lengthInches: 144 };
const fridge = (x: number, z: number, rotation = 0) =>
  ({
    id: `f-${x}-${z}`,
    catalogId: "appliance-fridge-36",
    name: "Refrigerator 36\"",
    category: "appliance",
    position: { x, y: 0, z },
    rotation,
    dimensions: { width: 36, height: 70, depth: 30 },
  }) as any;

const overlaps = (s: { x: number; z: number }, w: number, d: number, o: any) =>
  s.x < o.position.x + o.dimensions.width && s.x + w > o.position.x && s.z < o.position.z + o.dimensions.depth && s.z + d > o.position.z;

describe("findNearestFreeFloorSpot", () => {
  it("keeps the drop point when it is free", () => {
    expect(findNearestFreeFloorSpot({ width: 30, depth: 16 }, 50, 40, room, [])).toEqual({ x: 50, z: 40 });
  });

  it("moves a drop off an occupied spot to the nearest free one", () => {
    const objs = [fridge(66, 57)];
    const spot = findNearestFreeFloorSpot({ width: 30, depth: 16 }, 70, 60, room, objs)!;
    expect(overlaps(spot, 30, 16, objs[0])).toBe(false);
    expect(Math.hypot(spot.x - 70, spot.z - 60)).toBeLessThan(40);
  });

  it("clamps inside the room", () => {
    expect(findNearestFreeFloorSpot({ width: 36, depth: 30 }, 200, -10, room, [])).toEqual({ x: 132, z: 0 });
  });

  it("ignores wall-mounted items and returns null when the floor is full", () => {
    const art = { ...fridge(0, 0), catalogId: "decor-wall-art", name: "Wall Art", category: "decor" };
    expect(findNearestFreeFloorSpot({ width: 30, depth: 16 }, 0, 0, room, [art])).toEqual({ x: 0, z: 0 });
    const slab = { ...fridge(0, 0), dimensions: { width: 168, height: 1, depth: 144 } };
    expect(findNearestFreeFloorSpot({ width: 30, depth: 16 }, 10, 10, room, [slab])).toBeNull();
  });
});

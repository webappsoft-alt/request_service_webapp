import { describe, expect, it } from "vitest";
import type { DesignObject, RoomDimensions, WallOpening } from "@/modules/kitchen-rooms/types/design";
import { WALK_KEYS, resolveWalkPosition, walkObstacles, walkStartPose } from "@/modules/kitchen-rooms/lib/3d/walkthrough";

// 14' x 12' kitchen; world origin at the room centre (x -84..84, z -72..72).
const dims = { widthInches: 168, lengthInches: 144, heightInches: 108 } as RoomDimensions;
const obj = (o: Partial<DesignObject>): DesignObject =>
  ({ id: "x", catalogId: "", name: "", category: "base_cabinet", position: { x: 0, y: 0, z: 0 }, rotation: 0, dimensions: { width: 36, height: 34.5, depth: 24 }, ...o }) as DesignObject;

// A 72" x 36" island in the middle of the room: world x -36..36, z -18..18.
const island = obj({ id: "i1", category: "island_cabinet", name: "Island", position: { x: 48, y: 0, z: 54 }, dimensions: { width: 72, height: 36, depth: 36 } });

describe("walkthrough walking rules", () => {
  it("cannot walk through the island", () => {
    const p = resolveWalkPosition({ x: 0, z: 40 }, { x: 0, z: 20 }, dims, [island]);
    expect(p).toEqual({ x: 0, z: 40 });
  });

  it("slides along the island when walking into it at an angle", () => {
    const p = resolveWalkPosition({ x: 0, z: 30 }, { x: 5, z: 26 }, dims, [island]);
    expect(p).toEqual({ x: 5, z: 30 });
  });

  it("stays inside the walls", () => {
    const p = resolveWalkPosition({ x: 70, z: 0 }, { x: 200, z: -300 }, dims, []);
    expect(p.x).toBeLessThan(84);
    expect(p.z).toBeGreaterThan(-72);
  });

  it("steps off an item when standing inside it", () => {
    const p = resolveWalkPosition({ x: 0, z: 0 }, { x: 0, z: 0 }, dims, [island]);
    expect(walkObstacles(dims, [island]).some((r) => p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ)).toBe(false);
  });

  it("walks past chairs, rugs and wall art, but not tables or head-height uppers", () => {
    const chair = obj({ category: "furniture", name: "Modern Dining Chair", catalogId: "dining-chair-modern" });
    const rug = obj({ category: "decor", name: "Runner", dimensions: { width: 60, height: 0.5, depth: 30 } });
    const art = obj({ category: "decor", name: "Abstract Art", position: { x: 0, y: 50, z: 0 }, dimensions: { width: 30, height: 24, depth: 1.5 } });
    const table = obj({ category: "furniture", name: "Dining Table 72", catalogId: "dining-table-rect-72" });
    const upper = obj({ category: "wall_cabinet", position: { x: 0, y: 54, z: 0 }, dimensions: { width: 36, height: 30, depth: 12 } });
    const highShelf = obj({ category: "wall_cabinet", position: { x: 0, y: 84, z: 0 }, dimensions: { width: 36, height: 12, depth: 12 } });
    expect(walkObstacles(dims, [chair, rug, art, highShelf])).toHaveLength(0);
    expect(walkObstacles(dims, [table])).toHaveLength(1);
    expect(walkObstacles(dims, [upper])).toHaveLength(1);
  });

  it("starts just inside the door, facing into the room", () => {
    const door = { id: "d", type: "door", wall: "south", offsetInches: 24, widthInches: 36, heightInches: 80 } as WallOpening;
    const pose = walkStartPose(dims, [island], [door]);
    expect(pose.x).toBeCloseTo(24 + 18 - 84);
    expect(pose.z).toBeCloseTo(72 - 30);
    // Looking north-east towards the centre: forward = (-sin yaw, -cos yaw).
    expect(-Math.cos(pose.yaw)).toBeLessThan(0);
    expect(-Math.sin(pose.yaw)).toBeGreaterThan(0);
  });

  it("only movement keys are used", () => {
    expect(WALK_KEYS.has("KeyW")).toBe(true);
    expect(WALK_KEYS.has("Delete")).toBe(false);
    expect(WALK_KEYS.has("KeyR")).toBe(false);
  });
});

describe("walkthrough start without a usable door", () => {
  it("starts on open floor, away from the cabinets, looking across the room", () => {
    // Base cabinets along the whole north wall and an island in the middle.
    const run = obj({ id: "run", category: "base_cabinet", position: { x: 0, y: 0, z: 0 }, dimensions: { width: 168, height: 34.5, depth: 24 } });
    const pose = walkStartPose(dims, [run, island], []);
    const rects = walkObstacles(dims, [run, island]);
    expect(rects.some((r) => pose.x > r.minX && pose.x < r.maxX && pose.z > r.minZ && pose.z < r.maxZ)).toBe(false);
    // Far from the north cabinets: in the southern half of the room.
    expect(pose.z).toBeGreaterThan(20);
    // Facing towards the centre (northwards from the south side).
    expect(-Math.cos(pose.yaw)).toBeLessThan(0);
  });
});

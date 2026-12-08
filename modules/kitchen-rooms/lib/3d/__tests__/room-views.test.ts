import { describe, expect, it } from "vitest";
import { designSignature, roomViewPose, roomViewPoses } from "@/modules/kitchen-rooms/lib/3d/room-views";
import type { DesignObject, RoomDimensions } from "@/modules/kitchen-rooms/types/design";

const dims = { widthInches: 180, lengthInches: 144, heightInches: 108 } as RoomDimensions;

describe("room photo views", () => {
  it("makes one view per wall, each looking at that wall from inside the room", () => {
    const poses = roomViewPoses(dims, []);
    expect(poses.map((p) => p.side)).toEqual(["north", "east", "south", "west"]);
    const north = poses[0];
    expect(north.position.z).toBeGreaterThan(50); // standing by the south wall
    expect(north.target.z).toBe(-72); // looking at the north wall
    const east = poses[1];
    expect(east.position.x).toBeLessThan(-60);
    expect(east.target.x).toBe(90);
    for (const p of poses) {
      expect(Math.abs(p.position.x)).toBeLessThan(90);
      expect(Math.abs(p.position.z)).toBeLessThan(72);
      expect(p.position.y).toBeLessThan(108);
      expect(p.fov).toBeGreaterThanOrEqual(48);
      expect(p.fov).toBeLessThanOrEqual(66);
    }
  });

  it("steps out from behind cabinets on the back wall", () => {
    // Base + upper cabinets along the whole south wall (z from 120 to 144).
    const cabinets = [
      { id: "b", category: "base_cabinet", name: "Base", position: { x: 0, y: 0, z: 120 }, dimensions: { width: 180, depth: 24, height: 34.5 }, rotation: 0 },
    ] as unknown as DesignObject[];
    const free = roomViewPose("north", dims, []);
    const blocked = roomViewPose("north", dims, cabinets);
    expect(blocked.position.z).toBeLessThan(free.position.z);
    // In room coordinates the camera is in front of the cabinets (z < 120 - body clearance).
    expect(blocked.position.z + 72).toBeLessThanOrEqual(110);
  });

  it("changes the design signature only when the design changes", () => {
    const a = designSignature({ d: dims, o: [] });
    expect(designSignature({ d: dims, o: [] })).toBe(a);
    expect(designSignature({ d: { ...dims, heightInches: 96 }, o: [] })).not.toBe(a);
  });
});

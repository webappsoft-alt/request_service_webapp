import { describe, expect, it } from "vitest";
import {
  isWallCabinetItem,
  snapWallCabinetToWall,
} from "../object-stacking";

const upper = (rotation: number) => ({
  id: "u1",
  catalogId: "wall-standard-36",
  category: "wall_cabinet",
  name: "Upper Cabinet 36\"",
  rotation,
  dimensions: { width: 36, depth: 12, height: 30 },
  position: { x: 0, y: 54, z: 0 },
});
const walls = { north: true, south: true, east: true, west: true };

describe("snapWallCabinetToWall in corners", () => {
  it("keeps a west-wall cabinet in the north-west corner on the west wall", () => {
    const r = snapWallCabinetToWall(upper(90), 0, 0, 168, 144, [], walls, "west");
    expect(r).toMatchObject({ wall: "west", rotation: 90, x: 0, z: 0 });
  });

  it("keeps an east-wall cabinet in the north-east corner on the east wall", () => {
    const r = snapWallCabinetToWall(upper(270), 156, 0, 168, 144, [], walls, "east");
    expect(r).toMatchObject({ wall: "east", rotation: 270, x: 156, z: 0 });
  });

  it("keeps a north-wall cabinet in the north-west corner on the north wall", () => {
    const r = snapWallCabinetToWall(upper(0), 0, 0, 168, 144, [], walls, "north");
    expect(r).toMatchObject({ wall: "north", rotation: 0, x: 0, z: 0 });
  });

  it("still snaps a mid-room north cabinet to the north wall", () => {
    const r = snapWallCabinetToWall(upper(0), 60, 4, 168, 144, [], walls);
    expect(r).toMatchObject({ wall: "north", rotation: 0 });
  });

  it("preserves fractional movement for wall-mounted decor", () => {
    const art = {
      id: "art-1",
      catalogId: "wall-art-canvas",
      category: "decor" as const,
      name: "Canvas Art",
      rotation: 0,
      dimensions: { width: 30, depth: 2, height: 24 },
      position: { x: 60, y: 50, z: 0 },
    };
    const otherCabinet = { ...upper(0), category: "wall_cabinet" as const };

    const r = snapWallCabinetToWall(
      art,
      74.25,
      0,
      168,
      144,
      [otherCabinet],
      walls,
      "north",
      0.475,
    );

    expect(isWallCabinetItem(art)).toBe(false);
    expect(r).toMatchObject({
      wall: "north",
      rotation: 0,
      x: 60,
      z: 0,
      y: 50,
    });
  });
});

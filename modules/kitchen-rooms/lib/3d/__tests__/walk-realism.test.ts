import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  addCeilingBounce,
  addDownlightPools,
  downlightIntensity,
  applySurfaceFinish,
  CEILING_BUMP,
  finishNoise,
  WALL_BUMP,
} from "@/modules/kitchen-rooms/lib/3d/walk-realism";

describe("walkthrough realism", () => {
  it("makes a tileable, varied finish texture", () => {
    const n = finishNoise(64);
    const min = Math.min(...n);
    const max = Math.max(...n);
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(1);
    expect(max - min).toBeGreaterThan(0.2);
    expect(finishNoise(64)).toEqual(n);
  });

  it("adds a paint finish to walls and ceiling only, and keeps fixtures glowing", () => {
    const room = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ roughness: 0.3 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(120, 96, 5.5), wallMat);
    wall.userData = { surfaceType: "wall" };
    const ceiling = new THREE.Group();
    ceiling.userData = { surfaceType: "ceiling" };
    const ceilMat = new THREE.MeshStandardMaterial({ emissive: 0x888888 });
    ceiling.add(new THREE.Mesh(new THREE.PlaneGeometry(180, 144), ceilMat));
    const lamp = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 1.8 });
    ceiling.add(new THREE.Mesh(new THREE.SphereGeometry(2), lamp));
    const cabinetMat = new THREE.MeshStandardMaterial();
    room.add(wall, ceiling, new THREE.Mesh(new THREE.BoxGeometry(30, 34, 24), cabinetMat));

    applySurfaceFinish(room);
    expect(wallMat.bumpMap).toBeTruthy();
    expect(wallMat.bumpScale).toBe(WALL_BUMP);
    expect(wallMat.roughness).toBe(0.9);
    expect(ceilMat.bumpScale).toBe(CEILING_BUMP);
    expect(ceilMat.emissive.r).toBeLessThan(0.3);
    expect(lamp.emissive.r).toBe(1);
    expect(cabinetMat.bumpMap).toBeNull();
    // Tiles scale with the surface (about 30" each).
    expect(ceilMat.bumpMap!.repeat.x).toBeCloseTo(6, 1);
  });

  it("adds one upward bounce light, replaced on rebuild", () => {
    const room = new THREE.Group();
    addCeilingBounce(room, 180, 144, 108);
    addCeilingBounce(room, 180, 144, 108);
    const lights = room.children.filter((c) => (c as THREE.SpotLight).isSpotLight) as THREE.SpotLight[];
    expect(lights).toHaveLength(1);
    expect(lights[0].target.position.y).toBeGreaterThan(lights[0].position.y);
    expect(room.children).toHaveLength(2);
  });
});

describe("downlight pools", () => {
  const lensMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 1.6 });

  it("finds each recessed lens, also when lenses are merged into one mesh", async () => {
    const { mergeGeometries } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
    const room = new THREE.Group();
    const ceiling = new THREE.Group();
    ceiling.name = "ceilingGroup";
    room.add(ceiling);
    const discs = [-40, 0, 40].map((x) => {
      const g = new THREE.CircleGeometry(2, 24);
      g.rotateX(Math.PI / 2);
      g.translate(x, 107.9, 20);
      return g;
    });
    ceiling.add(new THREE.Mesh(mergeGeometries(discs), lensMat()));
    // A long glowing cove strip is not a downlight.
    const cove = new THREE.Mesh(new THREE.BoxGeometry(120, 1, 1), lensMat());
    cove.position.set(0, 106, -60);
    ceiling.add(cove);
    // A hanging pendant bulb is not a recessed light.
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.5), lensMat());
    bulb.position.set(0, 80, 0);
    ceiling.add(bulb);

    expect(addDownlightPools(room, 108)).toBe(3);
    const spots = room.children.filter((c) => c.name === "walkDownlight") as THREE.SpotLight[];
    expect(spots.map((s) => Math.round(s.position.x)).sort((a, b) => a - b)).toEqual([-40, 0, 40]);
    expect(spots[0].target.position.y).toBe(0);
    // Rebuilding replaces the lights instead of stacking them.
    addDownlightPools(room, 108);
    expect(room.children.filter((c) => c.name === "walkDownlight")).toHaveLength(3);
  });

  it("dims each light when there are many", () => {
    expect(downlightIntensity(108, 16)).toBeLessThan(downlightIntensity(108, 4));
    expect(downlightIntensity(108, 2)).toBe(downlightIntensity(108, 4));
  });
});

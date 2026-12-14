import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createBrushedMetalTextures } from "@/modules/kitchen-rooms/lib/textures-3d";

describe("brushed metal textures", () => {
  it("creates cached, subtle directional surface maps", () => {
    const first = createBrushedMetalTextures();
    const second = createBrushedMetalTextures();
    const bumpPixels = first.bumpMap.image.data as Uint8Array;
    const roughnessPixels = first.roughnessMap.image.data as Uint8Array;

    expect(second).toBe(first);
    expect(first.bumpMap).not.toBe(first.roughnessMap);
    expect(first.bumpMap.wrapS).toBe(THREE.RepeatWrapping);
    expect(first.bumpMap.wrapT).toBe(THREE.RepeatWrapping);
    expect(new Set(bumpPixels.filter((_, index) => index % 4 === 0)).size).toBeGreaterThan(8);
    expect(new Set(roughnessPixels.filter((_, index) => index % 4 === 0)).size).toBeGreaterThan(8);
  });
});

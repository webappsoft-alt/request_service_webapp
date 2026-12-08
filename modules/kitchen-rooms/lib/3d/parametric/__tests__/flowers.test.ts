import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildParametricObject } from "../build-object";
import {
  ARRANGEMENT_SHAPES,
  FLOWER_FORMS,
  FOLIAGE_STYLES,
  describeSpecForImage,
  objectSpecJsonSchema,
  sanitizeObjectSpec,
} from "../spec";

function assertFinite(g: THREE.Object3D) {
  g.updateMatrixWorld(true);
  let meshes = 0;
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    meshes++;
    const pos = m.geometry.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i += 7) expect(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))).toBe(true);
  });
  return meshes;
}

describe("flower arrangements", () => {
  it("sanitizes bloom groups, vessel size and greenery", () => {
    const s = sanitizeObjectSpec({
      kind: "vase",
      plantStyle: "flowers",
      width: 15,
      height: 31,
      vesselWidth: 40,
      vesselHeight: 30,
      blooms: [
        { form: "cluster", color: "#EFE3C8", count: 5 },
        { form: "tulip", color: "#ff0000", count: 3 },
        { form: "spike", color: "blue", count: 400 },
      ],
      foliage: "eucalyptus",
      foliageColor: "#7f9c8c",
      arrangement: "loose",
    });
    expect(s.vesselWidth).toBe(15);
    expect(s.vesselHeight).toBeCloseTo(26.35, 2);
    expect(s.blooms).toEqual([
      { form: "cluster", color: "#efe3c8", count: 5 },
      { form: "spike", color: s.accentColor, count: 40 },
    ]);
    expect(s.foliage).toBe("eucalyptus");
    expect(s.arrangement).toBe("loose");
    expect(describeSpecForImage(s)).toMatch(/hydrangea-like cluster heads/);
  });

  it("keeps older specs without the new fields valid", () => {
    const s = sanitizeObjectSpec({ kind: "vase", plantStyle: "flowers", accentColor: "#cc3355" });
    expect(s.vesselWidth).toBeUndefined();
    expect(s.blooms?.[0].color).toBe("#cc3355");
    const chair = sanitizeObjectSpec({ kind: "chair", blooms: [{ form: "rose", color: "#fff", count: 2 }] });
    expect(chair.blooms).toBeUndefined();
    expect(Object.keys((objectSpecJsonSchema().properties as Record<string, unknown>))).toContain("blooms");
  });

  it("builds every form, foliage and arrangement inside the box", () => {
    FLOWER_FORMS.forEach((form, i) => {
      const foliage = FOLIAGE_STYLES[i % FOLIAGE_STYLES.length];
      const arrangement = ARRANGEMENT_SHAPES[i % ARRANGEMENT_SHAPES.length];
      for (const kind of ["vase", "planter"] as const) {
        const spec = sanitizeObjectSpec({
          kind,
          name: `t-${form}`,
          plantStyle: "flowers",
          primaryMaterial: i % 2 ? "glass" : "ceramic",
          width: 16,
          depth: 16,
          height: 28,
          vesselWidth: 7,
          vesselHeight: 12,
          blooms: [
            { form, color: "#e0a0b0", count: 8 },
            { form: "spray", color: "#ffffff", count: 6 },
          ],
          foliage,
          arrangement,
        });
        const g = buildParametricObject(spec);
        expect(assertFinite(g)).toBeGreaterThan(3);
        const box = new THREE.Box3().setFromObject(g);
        // The arrangement is fitted to the spec box (small overhang allowed
        // for petals and trailing leaves).
        expect(box.max.y).toBeLessThanOrEqual(spec.height / 2 + 1.5);
        expect(box.max.x - box.min.x).toBeLessThanOrEqual(spec.width + 3);
      }
    });
  });
});

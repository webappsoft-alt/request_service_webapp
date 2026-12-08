import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  OBJECT_KINDS,
  KIND_DIMENSIONS,
  sanitizeObjectSpec,
  describeSpecForImage,
  objectSpecJsonSchema,
  itemTypeSupportsObjectSpec,
  inferKindFromText,
  defaultElevationForSpec,
} from "../spec";
import { buildParametricObject } from "../build-object";

describe("sanitizeObjectSpec", () => {
  it("clamps dimensions to real-world ranges and repairs bad enums/colors", () => {
    const s = sanitizeObjectSpec({
      kind: "chair",
      width: 500,
      depth: -3,
      height: "tall",
      primaryColor: "red",
      secondaryColor: "#abc",
      legStyle: "tentacles",
      seatHeight: 80,
    });
    expect(s.width).toBe(KIND_DIMENSIONS.chair.width[2]);
    expect(s.depth).toBe(KIND_DIMENSIONS.chair.depth[0]);
    expect(s.height).toBe(KIND_DIMENSIONS.chair.height[1]);
    expect(s.primaryColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(s.secondaryColor).toBe("#aabbcc");
    expect(s.legStyle).toBe("tapered");
    expect(s.seatHeight).toBeLessThan(s.height);
  });

  it("forces leg counts consistent with leg style", () => {
    expect(sanitizeObjectSpec({ kind: "table", legStyle: "pedestal", legCount: 4 }).legCount).toBe(1);
    expect(sanitizeObjectSpec({ kind: "table", legStyle: "tapered", legCount: 1 }).legCount).toBe(4);
    expect(sanitizeObjectSpec({ kind: "vase", legStyle: "none", legCount: 4 }).legCount).toBe(0);
  });

  it("falls back to the given kind for garbage input", () => {
    expect(sanitizeObjectSpec(null, { kind: "sofa" }).kind).toBe("sofa");
  });
});

describe("schema and prompt", () => {
  it("strict schema requires every property", () => {
    const schema = objectSpecJsonSchema() as { properties: Record<string, unknown>; required: string[] };
    expect(schema.required.sort()).toEqual(Object.keys(schema.properties).sort());
  });

  it("image prompt states the parts the builder makes", () => {
    const s = sanitizeObjectSpec({
      kind: "chair",
      name: "Walnut Slat Chair",
      legStyle: "tapered",
      backStyle: "vertical_slats",
      slatCount: 5,
    });
    const p = describeSpecForImage(s);
    expect(p).toContain("Walnut Slat Chair");
    expect(p).toContain("4 tapered legs");
    expect(p).toContain("vertical slats backrest with 5 pieces");
  });

  it("routes item types: objects get specs, surfaces and catalog-built types do not", () => {
    expect(itemTypeSupportsObjectSpec("Furniture")).toBe(true);
    expect(itemTypeSupportsObjectSpec("Decor")).toBe(true);
    expect(itemTypeSupportsObjectSpec("Ceiling")).toBe(false);
    expect(itemTypeSupportsObjectSpec("Base cabinet")).toBe(false);
    expect(itemTypeSupportsObjectSpec("Appliance")).toBe(false);
  });

  it("infers kinds from text", () => {
    expect(inferKindFromText("velvet bar stool")).toBe("stool");
    expect(inferKindFromText("brass dome pendant light")).toBe("pendant");
    expect(inferKindFromText("tall fiddle leaf fig in a pot")).toBe("planter");
    expect(inferKindFromText("granite slab")).toBeNull();
  });

  it("pendants hang from the ceiling, wall art at eye level", () => {
    const p = sanitizeObjectSpec({ kind: "pendant", height: 30 });
    expect(defaultElevationForSpec(p, 108)).toBe(78);
    const a = sanitizeObjectSpec({ kind: "wall_art", height: 24 });
    expect(defaultElevationForSpec(a, 108)).toBe(45);
  });
});

describe("buildParametricObject", () => {
  const variants: Array<Record<string, unknown>> = [
    {},
    { legStyle: "pedestal", topShape: "round", seatShape: "round" },
    { legStyle: "hairpin", backStyle: "spindles", hasArms: true },
    { legStyle: "x_base", backStyle: "cross_x", storageStyle: "glass_doors", shadeShape: "cage", vesselShape: "cube", plantStyle: "tree", frameShape: "arch" },
    { legStyle: "sled", backStyle: "curved_shell", storageStyle: "open_shelves", shadeShape: "globe", vesselShape: "amphora", plantStyle: "tall_grass", frameShape: "round", rugPattern: "medallion" },
    { legStyle: "turned", backStyle: "ladder", storageStyle: "doors_and_drawers", shadeShape: "linear", plantStyle: "flowers", topShape: "oval", baseStyle: "plinth" },
  ];

  for (const kind of OBJECT_KINDS) {
    it(`builds ${kind} within its spec bounding box`, () => {
      for (const v of variants) {
        const spec = sanitizeObjectSpec({ kind, ...v });
        const group = buildParametricObject(spec);
        group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(group);
        const size = box.getSize(new THREE.Vector3());
        let meshes = 0;
        group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) meshes++;
        });
        expect(meshes).toBeGreaterThan(0);
        // Tolerance covers bevels, plant spread and splayed legs.
        const tol = (n: number) => Math.max(3, n * 0.2);
        expect(size.x).toBeLessThanOrEqual(spec.width + tol(spec.width));
        expect(size.z).toBeLessThanOrEqual(spec.depth + tol(spec.depth));
        expect(size.y).toBeLessThanOrEqual(spec.height + tol(spec.height));
        expect(size.y).toBeGreaterThan(spec.height * 0.6);
        // Centred on the origin like every other viewer object.
        expect(Math.abs(box.min.y + spec.height / 2)).toBeLessThan(1.5);
        for (const n of [box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z]) {
          expect(Number.isFinite(n)).toBe(true);
        }
      }
    });
  }
});

import { planSpecPlacement, designObjectFromSpec } from "../placement";

describe("planSpecPlacement", () => {
  const room = { widthInches: 168, lengthInches: 144, heightInches: 108, activeWalls: { north: true, south: true, east: true, west: true } };

  it("hangs a pendant from the ceiling above the table", () => {
    const table = designObjectFromSpec(sanitizeObjectSpec({ kind: "table", width: 60, depth: 36, height: 30 }), { position: { x: 20, y: 0, z: 30 }, rotation: 0 });
    const p = planSpecPlacement({ spec: sanitizeObjectSpec({ kind: "pendant", width: 16, depth: 16, height: 30 }), room, objects: [table] });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.position.y).toBe(78);
    expect(p.position.x + 8).toBeCloseTo(50, 0);
    expect(p.position.z + 8).toBeCloseTo(48, 0);
  });

  it("puts a sofa against a wall and avoids existing objects", () => {
    const blocker = designObjectFromSpec(sanitizeObjectSpec({ kind: "storage", width: 80, depth: 18, height: 34 }), { position: { x: 44, y: 0, z: 0 }, rotation: 0 });
    const p = planSpecPlacement({ spec: sanitizeObjectSpec({ kind: "sofa", width: 80, depth: 36, height: 32 }), room, objects: [blocker] });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.where).not.toBe("on the north wall");
  });

  it("places a vase on a table top, flush with its surface", () => {
    const table = { ...designObjectFromSpec(sanitizeObjectSpec({ kind: "table", width: 60, depth: 36, height: 30 }), { position: { x: 40, y: 0, z: 40 }, rotation: 0 }), catalogId: "table-dining-60" };
    const p = planSpecPlacement({ spec: sanitizeObjectSpec({ kind: "vase", height: 12 }), room, objects: [table as any] });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.position.y).toBe(30);
  });

  it("refuses objects taller than the ceiling with a reason", () => {
    const p = planSpecPlacement({ spec: sanitizeObjectSpec({ kind: "planter", height: 90 }), room: { ...room, heightInches: 84 }, objects: [] });
    expect(p.ok).toBe(false);
  });

  it("builds a DesignObject carrying the spec and real dimensions", () => {
    const spec = sanitizeObjectSpec({ kind: "chair", width: 20, depth: 22, height: 34 });
    const o = designObjectFromSpec(spec, { position: { x: 1, y: 0, z: 2 }, rotation: 90 });
    expect(o.dimensions).toEqual({ width: 20, height: 34, depth: 22 });
    expect(o.parametricSpec?.kind).toBe("chair");
    expect(o.category).toBe("furniture");
  });
});

import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  CEILING_FIXTURES,
  CEILING_STYLES,
  architecturalKindForItemType,
  ceilingSpecJsonSchema,
  describeCeilingForImage,
  describeDoorForImage,
  doorSpecJsonSchema,
  sanitizeCeilingSpec,
  sanitizeDoorSpec,
} from "../architectural-spec";
import { buildSpecCeiling } from "../build-ceiling";
import { buildSpecDoor } from "../build-door";
import { applyDoorSpec, ceilingMaterialFromSpec } from "../apply-architectural";
import type { RoomDimensions, WallOpening } from "@/modules/kitchen-rooms/types/design";

const ROOM = { roomW: 168, roomL: 144, roomH: 108, outerW: 179, outerL: 155 };

function worldBox(group: THREE.Object3D, skipNames: string[] = []): THREE.Box3 {
  const box = new THREE.Box3();
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || skipNames.includes(mesh.name)) return;
    const arr = mesh.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length; i++) {
      if (!Number.isFinite(arr[i])) throw new Error(`non-finite vertex in ${mesh.name}`);
    }
    mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
  });
  return box;
}

const LANTERN_COFFERED = sanitizeCeilingSpec({
  name: "Coffered Lantern Ceiling",
  style: "coffered",
  fieldColor: "#e9e3d8",
  beamColor: "#f4f1ea",
  trimColor: "#f7f5ef",
  cofferSize: 42,
  beamWidth: 6,
  beamDepth: 6,
  perimeterBorder: 6,
  cofferInset: "stepped",
  intersectionDetail: "diamond_block",
  recessedLights: "per_coffer",
  centerFixture: "lantern",
  fixtureArmCount: 6,
  fixtureDiameter: 26,
  fixtureHeight: 30,
  fixtureDrop: 20,
  fixtureMetalColor: "#b08d57",
});

describe("ceiling spec", () => {
  it("repairs garbage into a buildable spec", () => {
    const s = sanitizeCeilingSpec({ style: "nope", cofferSize: -4, beamWidth: 99, fieldColor: "red", fixtureArmCount: 40 });
    expect(CEILING_STYLES).toContain(s.style);
    expect(s.cofferSize).toBeGreaterThanOrEqual(18);
    expect(s.beamWidth).toBeLessThanOrEqual(14);
    expect(s.fieldColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(s.fixtureArmCount).toBeLessThanOrEqual(12);
  });

  it("schema lists every field the sanitizer produces", () => {
    const schema = ceilingSpecJsonSchema() as { required: string[] };
    const keys = Object.keys(sanitizeCeilingSpec({})).filter((k) => k !== "version");
    expect(new Set(schema.required)).toEqual(new Set(keys));
    const dschema = doorSpecJsonSchema() as { required: string[] };
    const dkeys = Object.keys(sanitizeDoorSpec({})).filter((k) => k !== "version");
    expect(new Set(dschema.required)).toEqual(new Set(dkeys));
  });

  it("image description carries the counts the builder uses", () => {
    const text = describeCeilingForImage(LANTERN_COFFERED);
    expect(text).toMatch(/coffered/);
    expect(text).toMatch(/lantern/);
    expect(text).toMatch(/6 candle/);
    expect(text).toMatch(/#B08D57/);
  });
});

describe("buildSpecCeiling", () => {
  it("builds a coffered grid sized to the room with a lantern above head height", () => {
    const { group, stats } = buildSpecCeiling(LANTERN_COFFERED, ROOM);
    // (168 - 2*6 - 6) / 42 -> 4 columns, (144 - 2*6 - 6) / 42 -> 3 rows.
    expect(stats.cols).toBe(4);
    expect(stats.rows).toBe(3);
    expect(stats.beams).toBe(5 + 4);
    expect(stats.fixtures).toBe(1);
    expect(stats.fixtureBottom).not.toBeNull();
    expect(stats.fixtureBottom!).toBeGreaterThanOrEqual(80);
    // 12 coffers; the centre lies on a beam crossing so all get a light.
    expect(stats.recessedLights).toBe(12);
    // Merged per material: a few draw calls, not hundreds.
    let meshes = 0;
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes++;
    });
    expect(meshes).toBeLessThan(16);
    const box = worldBox(group, ["roofCapMesh"]);
    expect(box.min.x).toBeGreaterThanOrEqual(-84 - 0.01);
    expect(box.max.x).toBeLessThanOrEqual(84 + 0.01);
    expect(box.min.z).toBeGreaterThanOrEqual(-72 - 0.01);
    expect(box.max.z).toBeLessThanOrEqual(72 + 0.01);
    expect(box.max.y).toBeLessThanOrEqual(108.05);
    expect(box.min.y).toBeGreaterThanOrEqual(80 - 0.01);
  });

  it("builds every style and fixture without invalid geometry", { timeout: 60_000 }, () => {
    for (const style of CEILING_STYLES) {
      for (const centerFixture of CEILING_FIXTURES) {
        const spec = sanitizeCeilingSpec({
          style,
          centerFixture,
          recessedLights: style === "coffered" ? "per_coffer" : "grid",
          coveLighting: style === "tray",
          medallion: centerFixture === "chandelier",
          fixtureCount: centerFixture === "pendant_cluster" ? 1 : 2,
        });
        const { group, stats } = buildSpecCeiling(spec, ROOM);
        const box = worldBox(group, ["roofCapMesh"]);
        expect(box.isEmpty()).toBe(false);
        if (centerFixture !== "none") expect(stats.fixtures).toBeGreaterThan(0);
        if (stats.fixtureBottom !== null && centerFixture !== "medallion_only") {
          expect(stats.fixtureBottom).toBeGreaterThanOrEqual(80);
        }
      }
    }
  });

  it("keeps head room under a low ceiling", () => {
    const spec = sanitizeCeilingSpec({ ...LANTERN_COFFERED, fixtureDrop: 40, fixtureHeight: 40 });
    const { stats } = buildSpecCeiling(spec, { ...ROOM, roomH: 96 });
    expect(stats.fixtureBottom!).toBeGreaterThanOrEqual(80);
  });

  it("hangs the fixture over the given anchor", () => {
    const { group } = buildSpecCeiling(LANTERN_COFFERED, { ...ROOM, fixtureCenter: { x: 20, z: 18 } });
    const lights: THREE.PointLight[] = [];
    group.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight) lights.push(o as THREE.PointLight);
    });
    expect(lights.length).toBeGreaterThan(0);
    expect(lights[0].position.x).toBeCloseTo(20, 0);
    expect(lights[0].position.z).toBeCloseTo(18, 0);
  });
});

const OP = { opW: 36, opH: 84, jambThick: 0.75, swingDir: "left" as const };

describe("buildSpecDoor", () => {
  it("builds a half-lite two-panel door with glass in the top row", () => {
    const spec = sanitizeDoorSpec({ slabStyle: "panel", panelRowRatios: [1, 1.2], panelCols: 1, glassRowsFromTop: 1, muntinCols: 2, muntinRows: 3 });
    const { group, stats } = buildSpecDoor(spec, OP);
    expect(stats.leaves).toBe(1);
    expect(stats.glassPanels).toBe(1);
    expect(stats.solidPanels).toBe(1);
    const box = worldBox(group);
    // Leaf, casing and hardware stay around the opening.
    expect(box.max.x - box.min.x).toBeLessThan(36 + 2 * spec.casingWidth + 2);
    expect(box.max.y).toBeLessThan(84 + spec.casingWidth + 1);
  });

  it("builds a six-panel colonial door", () => {
    const spec = sanitizeDoorSpec({ panelRowRatios: [0.45, 1.1, 0.75], panelCols: 2, panelProfile: "raised", casing: "colonial" });
    const { stats } = buildSpecDoor(spec, OP);
    expect(stats.solidPanels).toBe(6);
  });

  it("builds double French doors with two leaves", () => {
    const spec = sanitizeDoorSpec({ leafCount: 2, width: 60, panelRowRatios: [1], glassRowsFromTop: 1, muntinCols: 3, muntinRows: 5 });
    const { stats } = buildSpecDoor(spec, { ...OP, opW: 60 });
    expect(stats.leaves).toBe(2);
    expect(stats.glassPanels).toBe(2);
    expect(stats.leafWidth).toBeLessThan(30);
  });

  it("builds arched, barn, pocket, flush, plank and louvered doors", () => {
    const variants = [
      { topShape: "arched", glassRowsFromTop: 1 },
      { topShape: "eyebrow", casing: "craftsman" },
      { mount: "sliding_barn", slabStyle: "plank", brace: "z" },
      { mount: "sliding_barn", leafCount: 2, width: 64, slabStyle: "plank", brace: "x" },
      { mount: "pocket", slabStyle: "flush", grooves: "horizontal", grooveCount: 5 },
      { slabStyle: "louvered" },
      { slabStyle: "plank", brace: "k" },
      { transom: "glass" },
    ];
    for (const v of variants) {
      const spec = sanitizeDoorSpec(v);
      const { group, stats } = buildSpecDoor(spec, { ...OP, opW: spec.width });
      expect(stats.leaves).toBeGreaterThan(0);
      expect(worldBox(group).isEmpty()).toBe(false);
      if (spec.mount === "sliding_barn") {
        // Barn leaves cover the whole opening from the room side.
        expect(stats.leafWidth * spec.leafCount).toBeGreaterThan(spec.width - 2);
      }
    }
  });
});

describe("applyDoorSpec", () => {
  const dims: RoomDimensions = { widthInches: 168, lengthInches: 144, heightInches: 108 };
  const door: WallOpening = { id: "d1", type: "door", wall: "south", offsetInches: 60, widthInches: 36, heightInches: 84 };
  const win: WallOpening = { id: "w1", type: "window", wall: "south", offsetInches: 110, widthInches: 36, heightInches: 48 };

  it("puts the design on the existing door and resizes it around its centre", () => {
    const spec = sanitizeDoorSpec({ width: 40, height: 90, name: "Oak Door" });
    const r = applyDoorSpec(spec, { openings: [door, win], dimensions: dims });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.created).toBe(false);
    expect(r.opening.id).toBe("d1");
    expect(r.opening.widthInches).toBe(40);
    expect(r.opening.offsetInches).toBe(58);
    expect(r.opening.heightInches).toBe(90);
    expect(r.opening.doorSpec?.name).toBe("Oak Door");
    expect(r.opening.style).toBe("ai_spec");
  });

  it("keeps the old width when the new one would hit a window", () => {
    const spec = sanitizeDoorSpec({ leafCount: 2, width: 72 });
    const r = applyDoorSpec(spec, { openings: [door, win], dimensions: dims });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.opening.widthInches).toBe(36);
    expect(r.note).toMatch(/kept the existing/);
    expect(r.opening.type).toBe("double_door");
  });

  it("adds a door when the room has none and rejects windows as targets", () => {
    const spec = sanitizeDoorSpec({ width: 34 });
    const r = applyDoorSpec(spec, { openings: [win], dimensions: dims });
    expect(r.ok && r.created).toBe(true);
    const bad = applyDoorSpec(spec, { openings: [win], dimensions: dims }, "w1");
    expect(bad.ok).toBe(false);
  });

  it("caps the height below the ceiling", () => {
    const spec = sanitizeDoorSpec({ height: 108 });
    const r = applyDoorSpec(spec, { openings: [door], dimensions: { ...dims, heightInches: 96 } });
    expect(r.ok && r.opening.heightInches).toBe(90);
  });
});

describe("routing", () => {
  it("maps item types to architectural kinds", () => {
    expect(architecturalKindForItemType("Ceiling")).toBe("ceiling");
    expect(architecturalKindForItemType("Door")).toBe("door");
    expect(architecturalKindForItemType("Base cabinet")).toBe("cabinet");
    expect(architecturalKindForItemType("cabinet door")).toBe("cabinet");
    expect(architecturalKindForItemType("Island cabinet")).toBe("cabinet");
    expect(architecturalKindForItemType("Window")).toBe("window");
    expect(architecturalKindForItemType("Vanity")).toBeNull();
    expect(architecturalKindForItemType("Decor")).toBeNull();
  });

  it("ceiling material keeps the upload link and the spec", () => {
    const m = ceilingMaterialFromSpec(LANTERN_COFFERED, "ai-gen-1");
    expect(m.customUploadId).toBe("ai-gen-1");
    expect(m.ceilingSpec?.style).toBe("coffered");
  });

  it("door description names layout and glass", () => {
    const text = describeDoorForImage(sanitizeDoorSpec({ panelRowRatios: [1, 1], glassRowsFromTop: 1, muntinCols: 2, muntinRows: 2 }));
    expect(text).toMatch(/2 panel rows/);
    expect(text).toMatch(/glass/);
  });
});

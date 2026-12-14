import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  CABINET_CATEGORIES,
  CABINET_FRONT_STYLES,
  CABINET_HARDWARE,
  cabinetCategoryForItemType,
  cabinetSpecJsonSchema,
  describeCabinetForImage,
  sanitizeCabinetSpec,
} from "../cabinet-spec";
import {
  WINDOW_TOPS,
  WINDOW_TYPES,
  describeWindowForImage,
  sanitizeWindowSpec,
  windowSpecJsonSchema,
} from "../window-spec";
import { buildSpecCabinet } from "../build-cabinet";
import { buildSpecWindow } from "../build-window";

function worldBox(group: THREE.Object3D, skip: string[] = []): THREE.Box3 {
  const box = new THREE.Box3();
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || skip.includes(mesh.name)) return;
    const arr = mesh.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length; i++) {
      if (!Number.isFinite(arr[i])) throw new Error(`non-finite vertex in ${mesh.name}`);
    }
    mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
  });
  return box;
}

function meshCount(g: THREE.Object3D): number {
  let n = 0;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n++;
  });
  return n;
}

const DRAWER_BASE = sanitizeCabinetSpec({
  name: "Navy Shaker Base",
  category: "base",
  width: 36,
  height: 34.5,
  depth: 24,
  zones: [
    { kind: "drawer", heightRatio: 0.2, columns: 2, shelves: 0 },
    { kind: "door", heightRatio: 0.8, columns: 2, shelves: 0 },
  ],
  frontStyle: "shaker",
  overlay: "full",
  finishColor: "#1f2a44",
  finishMaterial: "painted",
  hardware: "bar_pull",
  hardwareColor: "#b08d57",
  pullLength: 6,
  base: "toe_kick",
  baseHeight: 4,
  countertop: true,
  countertopColor: "#f2f2ee",
  countertopMaterial: "stone",
  countertopThickness: 1.25,
});

describe("cabinet spec", () => {
  it("repairs garbage into a buildable spec", () => {
    const s = sanitizeCabinetSpec({ category: "nope", width: -4, zones: "x", hardware: "rope", finishColor: "blue" });
    expect(s.category).toBe("base");
    expect(s.width).toBe(9);
    expect(s.zones.length).toBeGreaterThan(0);
    expect(s.hardware).toBe("bar_pull");
    expect(s.finishColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("drops the countertop and toe kick on wall cabinets", () => {
    const s = sanitizeCabinetSpec({ category: "wall", countertop: true, base: "toe_kick" });
    expect(s.countertop).toBe(false);
    expect(s.base).toBe("none");
    expect(s.baseHeight).toBe(0);
  });

  it("only keeps sinks on countertop base cabinets wide enough to fit them", () => {
    expect(sanitizeCabinetSpec({ category: "wall", sinkBasins: 1 }).sinkBasins).toBe(0);
    expect(sanitizeCabinetSpec({ category: "base", width: 17, sinkBasins: 1 }).sinkBasins).toBe(0);
    expect(sanitizeCabinetSpec({ category: "base", width: 30, sinkBasins: 2 }).sinkBasins).toBe(2);
  });

  it("schema lists every field the sanitizer produces", () => {
    const schema = cabinetSpecJsonSchema() as { properties: Record<string, unknown>; required: string[] };
    const keys = Object.keys(DRAWER_BASE).filter((k) => k !== "version").sort();
    expect([...schema.required].sort()).toEqual(keys);
  });

  it("image description carries the layout the builder uses", () => {
    const d = describeCabinetForImage(DRAWER_BASE);
    expect(d).toContain("2 drawers side by side");
    expect(d).toContain("2 doors side by side");
    expect(d).toContain("#1F2A44");
    expect(d).toContain("36\" wide");
  });

  it("routes item types", () => {
    expect(cabinetCategoryForItemType("Base cabinet")).toBe("base");
    expect(cabinetCategoryForItemType("Wall cabinet")).toBe("wall");
    expect(cabinetCategoryForItemType("Tall cabinet")).toBe("tall");
    expect(cabinetCategoryForItemType("Island cabinet")).toBe("island");
    expect(cabinetCategoryForItemType("Door")).toBeNull();
    expect(cabinetCategoryForItemType("Vanity")).toBeNull();
  });
});

describe("buildSpecCabinet", () => {
  it("builds the drawer base at its size with fronts and pulls", () => {
    const { group, stats } = buildSpecCabinet(DRAWER_BASE);
    expect(stats.drawers).toBe(2);
    expect(stats.doors).toBe(2);
    expect(stats.pulls).toBe(4);
    expect(stats.sinkBasins).toBe(0);
    expect(stats.faucets).toBe(0);
    const box = worldBox(group);
    expect(box.min.x).toBeCloseTo(-18, 1);
    expect(box.max.x).toBeCloseTo(18, 1);
    expect(box.min.y).toBeCloseTo(-17.25, 1);
    // Countertop sits on top of the box.
    expect(box.max.y).toBeCloseTo(17.25 + 1.25, 1);
    // Pulls stand proud of the front face.
    expect(box.max.z).toBeGreaterThan(12.5);
    expect(meshCount(group)).toBeLessThan(10);
  });

  it("builds sink bowls and a faucet instead of a solid countertop", () => {
    const { group, stats } = buildSpecCabinet(
      sanitizeCabinetSpec({
        ...DRAWER_BASE,
        sinkBasins: 2,
        sinkMaterial: "stainless_steel",
        faucet: true,
      }),
    );
    expect(stats.sinkBasins).toBe(2);
    expect(stats.faucets).toBe(1);
    expect(meshCount(group)).toBeGreaterThan(meshCount(buildSpecCabinet(DRAWER_BASE).group));
    expect(worldBox(group).max.y).toBeGreaterThan(DRAWER_BASE.height / 2 + DRAWER_BASE.countertopThickness + 4);
  });

  it("builds glass uppers with shelves and crown", () => {
    const { group, stats } = buildSpecCabinet(
      sanitizeCabinetSpec({
        category: "wall",
        width: 30,
        height: 36,
        depth: 12,
        zones: [{ kind: "glass_door", heightRatio: 1, columns: 2, shelves: 2 }],
        glassMuntinCols: 2,
        glassMuntinRows: 3,
        crown: true,
      }),
    );
    expect(stats.glassDoors).toBe(2);
    expect(stats.shelves).toBe(2);
    expect(worldBox(group).max.y).toBeGreaterThan(18 + 3);
  });

  it("builds every category, front style and hardware without invalid geometry", { timeout: 60_000 }, () => {
    for (const category of CABINET_CATEGORIES) {
      for (const frontStyle of CABINET_FRONT_STYLES) {
        for (const hardware of CABINET_HARDWARE) {
          const s = sanitizeCabinetSpec({
            category,
            frontStyle,
            hardware,
            overlay: frontStyle === "beaded_shaker" ? "inset" : "full",
            base: category === "island" ? "legs" : "toe_kick",
            seatingOverhang: 12,
            zones: [
              { kind: "drawer", heightRatio: 0.2, columns: 3, shelves: 0 },
              { kind: "open", heightRatio: 0.3, columns: 2, shelves: 1 },
              { kind: "door", heightRatio: 0.5, columns: 1, shelves: 0 },
            ],
          });
          const { group, stats } = buildSpecCabinet(s);
          const box = worldBox(group);
          expect(box.max.x - box.min.x).toBeGreaterThanOrEqual(s.width - 0.01);
          expect(stats.drawers).toBe(3);
          expect(stats.openBays).toBe(2);
        }
      }
    }
  });
});

const DH = sanitizeWindowSpec({
  name: "Colonial Double Hung",
  width: 36,
  height: 60,
  sillHeight: 36,
  windowType: "double_hung",
  unitCount: 1,
  grillePattern: "colonial",
  grilleCols: 3,
  grilleRows: 2,
  grilleLowerSash: true,
  casing: "colonial",
  stool: true,
});

describe("window spec", () => {
  it("repairs garbage", () => {
    const s = sanitizeWindowSpec({ windowType: "porthole", unitCount: 9, height: 5 });
    expect(s.windowType).toBe("double_hung");
    expect(s.unitCount).toBe(4);
    expect(s.height).toBe(12);
  });

  it("schema lists every field the sanitizer produces", () => {
    const schema = windowSpecJsonSchema() as { required: string[] };
    const keys = Object.keys(DH).filter((k) => k !== "version").sort();
    expect([...schema.required].sort()).toEqual(keys);
  });

  it("description names type, grid and size", () => {
    const d = describeWindowForImage(DH);
    expect(d).toContain("double-hung window");
    expect(d).toContain("3x2");
    expect(d).toContain("36\" wide x 60\" tall");
  });
});

describe("buildSpecWindow", () => {
  const P = { opW: 36, opH: 60, jambThick: 0.75 };

  it("builds a double hung with two gridded sashes inside the opening", () => {
    const { group, stats } = buildSpecWindow(DH, P);
    expect(stats.sashes).toBe(2);
    expect(stats.lites).toBe(12);
    const box = worldBox(group);
    // Casing covers the wall around the opening but nothing floats away.
    expect(box.max.x).toBeLessThan(18 + DH.casingWidth + 1.5);
    expect(box.max.y).toBeLessThan(60 + DH.casingWidth + 2);
  });

  it("builds every type and top with mulled units", () => {
    for (const windowType of WINDOW_TYPES) {
      for (const topShape of WINDOW_TOPS) {
        const s = sanitizeWindowSpec({ windowType, topShape, unitCount: 3, width: 96, height: 60, grillePattern: "prairie", transomHeight: 12 });
        const { group, stats } = buildSpecWindow(s, { opW: 96, opH: 60, jambThick: 0.75 });
        worldBox(group);
        expect(stats.units).toBe(3);
        const perUnit = windowType === "double_hung" || windowType === "single_hung" || windowType === "sliding" ? 2 : 1;
        expect(stats.sashes).toBe(3 * perUnit + (topShape === "square" ? 1 : 0));
      }
    }
  });
});

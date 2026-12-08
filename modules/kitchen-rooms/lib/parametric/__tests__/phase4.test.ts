import { describe, it, expect } from "vitest";
import { deriveCabinetConfig, validateCabinetBounds } from "@/modules/kitchen-rooms/lib/parametric/cabinet-rules";
import { computeCountertopRuns } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";
import { validateProjectDesign } from "@/modules/kitchen-rooms/lib/validation/design-validator";
import { executeToolCall } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { DesignObject, ProjectDesign } from "@/modules/kitchen-rooms/types/design";

function makeBaseProject(objects: DesignObject[] = [], openings: ProjectDesign["openings"] = []): ProjectDesign {
  return {
    id: "proj-test",
    name: "Phase 4 Test Kitchen",
    clientName: "Test Client",
    clientEmail: "test@example.com",
    roomType: "kitchen",
    dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
    openings,
    objects,
    materials: {
      cabinetFinish: { id: "w", name: "Warm White", color: "#FFFFFF", type: "paint" },
      countertop: { id: "q", name: "Calacatta Quartz", color: "#F1F0EA", material: "quartz", pricePerSqFt: 85 },
      backsplash: { id: "b", name: "Subway", color: "#E2E8F0", material: "subway_tile" },
      flooring: { id: "f", name: "Oak", color: "#D4B996", material: "hardwood_oak" },
      wallPaint: { id: "wp", name: "White", color: "#F8FAFC" },
    },
    revision: 1,
    status: "draft",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

describe("Phase 4: Parametric Cabinets, Countertops & Validation", () => {
  it("derives dependent cabinet parts from width, height, and family", () => {
    const slimBase = deriveCabinetConfig({
      category: "base_cabinet",
      catalogId: "base-standard-18",
      name: 'Base Cabinet 18"',
      dimensions: { width: 18, height: 34.5, depth: 24 },
    });
    expect(slimBase.doorsCount).toBe(1);
    expect(slimBase.drawersCount).toBe(1);
    expect(slimBase.toeKickHeightInches).toBe(4.5);
    expect(slimBase.hingeSide).toBe("left");

    const drawerBank = deriveCabinetConfig({
      category: "base_cabinet",
      catalogId: "base-drawer-30",
      name: 'Drawer Cabinet 30"',
      dimensions: { width: 30, height: 34.5, depth: 24 },
    });
    expect(drawerBank.doorsCount).toBe(0);
    expect(drawerBank.drawersCount).toBe(3);

    const wallCab = deriveCabinetConfig({
      category: "wall_cabinet",
      catalogId: "wall-standard-36",
      name: 'Upper Cabinet 36"',
      dimensions: { width: 36, height: 36, depth: 12 },
    });
    expect(wallCab.toeKickHeightInches).toBe(0);
    expect(wallCab.shelfCount).toBe(3);
    expect(wallCab.doorsCount).toBe(2);
  });

  it("flags cabinet dimensions outside allowable family bounds", () => {
    const oversizedBase: DesignObject = {
      id: "cab-big",
      catalogId: "base-standard-36",
      name: 'Oversized Base 72"',
      category: "base_cabinet",
      position: { x: 0, y: 0, z: 0 },
      rotation: 0,
      dimensions: { width: 72, height: 34.5, depth: 24 },
    };
    const issues = validateCabinetBounds(oversizedBase);
    expect(issues.some((i) => i.code === "PARAMETRIC_BOUNDS")).toBe(true);
  });

  it("merges adjacent base cabinets into continuous runs and deducts sink/cooktop cutouts", () => {
    const objects: DesignObject[] = [
      {
        id: "b1",
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        position: { x: 0, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
      },
      {
        id: "b2",
        catalogId: "base-sink-36",
        name: 'Sink Cabinet 36"',
        category: "base_cabinet",
        position: { x: 36, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
      },
      {
        id: "b3",
        catalogId: "base-standard-24",
        name: 'Base Cabinet 24"',
        category: "base_cabinet",
        position: { x: 72, y: 0, z: 0 },
        rotation: 90,
        dimensions: { width: 24, height: 34.5, depth: 24 },
      },
    ];

    const summary = computeCountertopRuns(objects);
    expect(summary.runs).toHaveLength(1);
    expect(summary.runs[0].runType).toBe("l_shape");
    expect(summary.cutoutCount).toBe(1);
    expect(summary.totalCutoutSqFt).toBeGreaterThan(0);
    expect(summary.totalNetSqFt).toBeLessThan(summary.totalGrossSqFt);
  });

  it("validates collisions, door conflicts, tight aisles, and allows valid upper-over-base stacking", () => {
    const validUpperOverBase = makeBaseProject([
      {
        id: "base-1",
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        position: { x: 0, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
      },
      {
        id: "wall-1",
        catalogId: "wall-standard-36",
        name: 'Upper Cabinet 36"',
        category: "wall_cabinet",
        position: { x: 0, y: 54, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 30, depth: 12 },
      },
    ]);
    const cleanReport = validateProjectDesign(validUpperOverBase);
    expect(cleanReport.errors).toBe(0);

    const problematic = makeBaseProject(
      [
        {
          id: "base-door",
          catalogId: "base-standard-36",
          name: 'Base Cabinet 36"',
          category: "base_cabinet",
          position: { x: 18, y: 0, z: 0 },
          rotation: 0,
          dimensions: { width: 36, height: 34.5, depth: 24 },
        },
        {
          id: "isl-tight",
          catalogId: "island-unit-72",
          name: 'Seating Island 72"',
          category: "island_cabinet",
          position: { x: 18, y: 0, z: 46 }, // 22" walkway gap (< 28" error)
          rotation: 0,
          dimensions: { width: 72, height: 36, depth: 36 },
        },
      ],
      [
        {
          id: "door-1",
          name: "Entry Door",
          type: "door",
          wall: "north",
          offsetInches: 18,
          widthInches: 36,
          heightInches: 84,
        },
      ]
    );
    const badReport = validateProjectDesign(problematic);
    expect(badReport.issues.some((i) => i.code === "OPENING_CONFLICT")).toBe(true);
    expect(badReport.issues.some((i) => i.code === "AISLE_CLEARANCE")).toBe(true);
  });

  it("executes validate_design tool cleanly", async () => {
    const project = makeBaseProject([
      {
        id: "b1",
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        position: { x: 0, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
      },
    ]);
    const res = await executeToolCall(
      "validate_design",
      {},
      { dispatcherContext: { project }, dedupCooldownMs: 0 }
    );
    expect(res.success).toBe(true);
    expect(res.message).toContain("passes all clearance");
  });
});


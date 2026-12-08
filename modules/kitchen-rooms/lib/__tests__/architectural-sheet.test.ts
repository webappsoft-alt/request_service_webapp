import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DesignObject, WallOpening } from "@/modules/kitchen-rooms/types/design";

// A sample L-shaped kitchen: base + upper run on the north wall with a range
// and hood, a fridge and tall pantry on the east wall, an island, a door and
// a window.
const sampleProject = {
  id: "p1",
  name: "Smith Kitchen",
  clientName: "Jane Smith",
  clientEmail: "",
  clientAddress: "12 Oak Street",
  roomType: "kitchen",
  dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
  openings: [
    { id: "o1", type: "window", wall: "north", offsetInches: 120, widthInches: 36, heightInches: 40, sillHeightInches: 42 },
    { id: "o2", type: "door", wall: "south", offsetInches: 24, widthInches: 36, heightInches: 80, swingDirection: "left" },
  ],
  objects: [
    { id: "b1", catalogId: "base-standard-36", name: "Base Cabinet 36", category: "base_cabinet", position: { x: 0, y: 0, z: 0 }, rotation: 0, dimensions: { width: 36, height: 34.5, depth: 24 } },
    { id: "r1", catalogId: "appliance-range-30", name: "Gas Range 30", category: "appliance", position: { x: 36, y: 0, z: 0 }, rotation: 0, dimensions: { width: 30, height: 36, depth: 26 } },
    { id: "b2", catalogId: "base-standard-36", name: "Base Cabinet 36", category: "base_cabinet", position: { x: 66, y: 0, z: 0 }, rotation: 0, dimensions: { width: 36, height: 34.5, depth: 24 } },
    { id: "s1", catalogId: "base-sink-36", name: "Sink Base 36", category: "base_cabinet", position: { x: 102, y: 0, z: 0 }, rotation: 0, dimensions: { width: 36, height: 34.5, depth: 24 } },
    { id: "w1", catalogId: "wall-standard-36", name: "Wall Cabinet 36", category: "wall_cabinet", position: { x: 0, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
    { id: "h1", catalogId: "appliance-hood-30", name: "Chimney Hood 30", category: "appliance", position: { x: 36, y: 60, z: 0 }, rotation: 0, dimensions: { width: 30, height: 24, depth: 20 } },
    { id: "w2", catalogId: "wall-standard-36", name: "Wall Cabinet 36", category: "wall_cabinet", position: { x: 66, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
    { id: "f1", catalogId: "appliance-fridge-36", name: "French Door Refrigerator", category: "appliance", position: { x: 138, y: 0, z: 30 }, rotation: 270, dimensions: { width: 36, height: 70, depth: 30 } },
    { id: "t1", catalogId: "tall-pantry-24", name: "Tall Pantry 24", category: "tall_cabinet", position: { x: 144, y: 0, z: 66 }, rotation: 270, dimensions: { width: 24, height: 84, depth: 24 } },
    { id: "i1", catalogId: "island-72", name: "Kitchen Island 72", category: "island_cabinet", position: { x: 48, y: 0, z: 66 }, rotation: 0, dimensions: { width: 72, height: 36, depth: 36 } },
  ],
  materials: {},
  revision: 2,
  status: "draft",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-08T00:00:00.000Z",
};

vi.mock("@/modules/kitchen-rooms/context/project-context", () => ({
  useProject: () => ({ project: sampleProject }),
}));

const mod = await import("@/modules/kitchen-rooms/components/studio/architectural-sheet-view");

describe("architectural sheet helpers", () => {
  it("formats feet and inches like a drawing", () => {
    expect(mod.formatFeetInches(168)).toBe(`14'-0"`);
    expect(mod.formatFeetInches(41.5)).toBe(`3'-5 1/2"`);
    expect(mod.formatFeetInches(34.5)).toBe(`2'-10 1/2"`);
    expect(mod.formatFeetInches(6)).toBe(`0'-6"`);
  });

  it("picks the largest standard scale that fits", () => {
    const quarter = (0.25 * (1600 / 17)) / 12;
    expect(mod.pickArchitecturalScale(quarter + 0.01).label).toBe(`1/4" = 1'-0"`);
    expect(mod.pickArchitecturalScale(quarter - 0.01).label).toBe(`3/16" = 1'-0"`);
    expect(mod.pickArchitecturalScale(0.0001).label).toBe("NTS");
  });

  it("tags items and groups identical ones in the schedule", () => {
    const { tagById, rows } = mod.buildSchedule(sampleProject.objects as unknown as DesignObject[], sampleProject.openings as unknown as WallOpening[]);
    expect(tagById.get("b1")).toBe(tagById.get("b2"));
    expect(tagById.get("b1")).toMatch(/^B\d$/);
    expect(tagById.get("w1")).toMatch(/^W\d$/);
    expect(tagById.get("o1")).toBe("WN1");
    expect(tagById.get("o2")).toBe("DR1");
    const base36 = rows.find((r) => r.tag === tagById.get("b1"));
    expect(base36?.qty).toBe(2);
    expect(base36?.size).toBe("36 x 24 x 34.5");
  });
});

describe("ArchitecturalSheetView", () => {
  it("renders the plan and four elevations only", async () => {
    const svg = renderToStaticMarkup(React.createElement(mod.ArchitecturalSheetView, {}));
    for (const text of [
      "FLOOR PLAN",
      "NORTH ELEVATION",
      "EAST ELEVATION",
      "SOUTH ELEVATION",
      "WEST ELEVATION",
      `14&#x27;-0&quot;`,
    ]) {
      expect(svg, text).toContain(text);
    }
    expect(svg).not.toContain("ITEM SCHEDULE");
    expect(svg).not.toContain("GENERAL NOTES");
    expect(svg).not.toContain("NaN");
    const out = process.env.ARCH_SHEET_OUT;
    if (out) {
      const fs = await import("node:fs");
      const start = svg.lastIndexOf("<svg", svg.indexOf('viewBox="0 0 1600'));
      const markup = svg.slice(start, svg.lastIndexOf("</svg>") + 6);
      fs.writeFileSync(out, markup);
    }
  });
});

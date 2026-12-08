import { describe, it, expect } from "vitest";
import { generateEstimateCSV, generateFloorPlanSVG } from "@/modules/kitchen-rooms/lib/export/project-exporter";
import { ProjectDesign } from "@/modules/kitchen-rooms/types/design";

const sampleProject: ProjectDesign = {
  id: "exp-1",
  name: "Export Test Kitchen",
  clientName: "Jane Doe",
  clientEmail: "jane@example.com",
  roomType: "kitchen",
  dimensions: { widthInches: 144, lengthInches: 120, heightInches: 108 },
  openings: [
    { id: "w1", type: "window", wall: "north", offsetInches: 36, widthInches: 48, heightInches: 42 },
  ],
  objects: [
    {
      id: "o1",
      catalogId: "base-standard-36",
      name: 'Base Cabinet 36"',
      category: "base_cabinet",
      position: { x: 0, y: 0, z: 0 },
      rotation: 0,
      dimensions: { width: 36, height: 34.5, depth: 24 },
      unitPrice: 460,
      laborHours: 2,
    },
  ],
  materials: {
    cabinetFinish: { id: "w", name: "Warm White", color: "#FFFFFF", type: "paint" },
    countertop: { id: "q", name: "Calacatta Quartz", color: "#F1F0EA", material: "quartz", pricePerSqFt: 85 },
    backsplash: { id: "b", name: "Subway Tile", color: "#E2E8F0", material: "subway_tile" },
    flooring: { id: "f", name: "Light Oak", color: "#D4B996", material: "hardwood_oak" },
    wallPaint: { id: "wp", name: "White", color: "#F8FAFC" },
  },
  revision: 1,
  status: "draft",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("Project Export Helpers (Feature 14)", () => {
  it("generates scaled 2D floor plan SVG with dimensions and compact object codes", () => {
    const svg = generateFloorPlanSVG(sampleProject);
    expect(svg).toContain("<svg");
    expect(svg).toContain(`B36`);
    expect(svg).toContain(`36&quot;×24&quot;`);
    expect(svg).toContain(`144`);
    expect(svg).toContain(`120`);
  });

  it("generates itemized BOM & estimate CSV with grand total and change orders", () => {
    const withCo: ProjectDesign = {
      ...sampleProject,
      changeOrders: [
        {
          id: "co-1",
          number: "CO-001",
          title: "Upgrade Finish",
          reason: "Client choice",
          designImpact: "Custom lacquer",
          costDelta: 200,
          amountDelta: 400,
          status: "approved",
          createdAt: "2026-01-02T00:00:00Z",
        },
      ],
    };
    const csv = generateEstimateCSV(withCo);
    expect(csv).toContain("SKU,Item Name,Category");
    expect(csv).toContain("base-standard-36");
    expect(csv).toContain("GRAND TOTAL");
    expect(csv).toContain("REVISED CONTRACT TOTAL");
  });
});

